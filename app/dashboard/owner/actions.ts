"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";
import { assertBookingPaymentAttemptsFailed } from "@/lib/esewa-payment-service";
import {
  grantLoyaltyRewardForBooking,
  restoreRewardForCancelledBooking,
} from "@/lib/venue-loyalty-service";
import { requireAppRoleAction } from "@/lib/app-authorization";
import { parseNprAmount } from "@/lib/money";
import {
  calculateCashBalance,
  sumCompletedEsewaPayments,
} from "@/lib/payment-amounts";
import {
  isBookingStarted,
  isValidDateKey,
  isWithinOperatingHours,
  nepalNow,
  overlapsBookingInterval,
  overlapsMaintenance,
  parse12HourTime,
  parseTime,
  parseVenueTiming,
} from "@/lib/booking-time";
import type { MaintenanceBlockInput } from "./ownerDashboardTypes";

interface VenueRegistrationInput {
  name: string;
  city: string;
  address: string;
  description: string;
  contactPhone: string;
  contactEmail: string;
  courtsCount: number;
  startingPrice: number;
  openTime: string;
  closeTime: string;
  panNumber: string;
  image: string;
  facilities: string[];
}

type VenueUpdateInput = VenueRegistrationInput;

interface OwnerWalkinInput {
  venueId: string;
  bookingDate: string;
  startTime: string;
  courtNumber: number;
  customerName: string;
  customerPhone: string;
  amount: number;
}

export async function createOwnerWalkin(input: OwnerWalkinInput) {
  const user = await requireAppRoleAction("owner");
  if (!input || typeof input !== "object") {
    throw new Error("Walk-in booking details are required.");
  }

  const venueId = typeof input.venueId === "string" ? input.venueId.trim() : "";
  const bookingDate =
    typeof input.bookingDate === "string" ? input.bookingDate.trim() : "";
  const startTime =
    typeof input.startTime === "string" ? input.startTime.trim() : "";
  const customerName =
    typeof input.customerName === "string" ? input.customerName.trim() : "";
  const customerPhone =
    typeof input.customerPhone === "string" ? input.customerPhone.trim() : "";
  const courtNumber = Number(input.courtNumber);
  const amount = parseNprAmount(input.amount);

  if (
    !venueId ||
    !isValidDateKey(bookingDate) ||
    parseTime(startTime) === null ||
    !customerName ||
    !customerPhone ||
    !Number.isInteger(courtNumber) ||
    courtNumber < 1 ||
    amount === null
  ) {
    throw new Error("Review the venue, court, date, time, and customer details.");
  }

  const venue = await prisma.venue.findFirst({
    where: { id: venueId, owner: { clerkId: user.id } },
    select: {
      id: true,
      availableCourts: true,
      startingPrice: true,
      timing: true,
      isArchived: true,
    },
  });
  if (!venue) throw new Error("Venue not found for your account.");
  if (venue.isArchived) {
    throw new Error("This venue is archived and cannot accept new bookings.");
  }
  if (courtNumber > venue.availableCourts) {
    throw new Error("That court does not exist.");
  }
  const start = parseTime(startTime);
  const hours = parseVenueTiming(venue.timing);
  if (!hours) throw new Error("This venue's operating hours need to be updated.");
  if (start === null || !isWithinOperatingHours(start, start + 60, hours)) {
    throw new Error("Choose a one-hour slot within this venue's operating hours.");
  }
  const now = nepalNow();
  const today = new Date(`${now.date}T00:00:00.000Z`);
  const selectedDate = new Date(`${bookingDate}T00:00:00.000Z`);
  const daysAhead = (selectedDate.getTime() - today.getTime()) / 86_400_000;
  if (
    daysAhead < 0 ||
    daysAhead > 7 ||
    (bookingDate === now.date && start <= now.minutes)
  ) {
    throw new Error("Choose a future walk-in slot within the next seven days.");
  }

  const booking = await prisma.$transaction(
    async (transaction) => {
      const existing = await transaction.booking.findMany({
        where: {
          venueId,
          bookingDate,
          courtNumber,
          status: { in: ["PENDING", "CONFIRMED"] },
        },
        select: { startTime: true, duration: true },
      });
      const overlaps = existing.some((item) => {
        const bookedStart = parseTime(item.startTime);
        return (
          bookedStart === null ||
          (start < bookedStart + item.duration * 60 &&
            start + 60 > bookedStart)
        );
      });
      if (overlaps) {
        throw new Error("That court and time are no longer available.");
      }
      const activeCheckouts = await transaction.bookingCheckout.findMany({
        where: {
          venueId,
          bookingDate,
          courtNumber,
          status: "PENDING",
          expiresAt: { gt: new Date() },
        },
        select: { startTime: true, duration: true },
      });
      const overlapsCheckout = activeCheckouts.some((checkout) =>
        overlapsBookingInterval(start, start + 60, checkout),
      );
      if (overlapsCheckout) {
        throw new Error("That court is temporarily held for an online payment.");
      }
      const maintenanceBlocks = await transaction.maintenanceBlock.findMany({
        where: { venueId, bookingDate },
        select: { courtNumber: true, startTime: true, endTime: true },
      });
      if (overlapsMaintenance(start, start + 60, courtNumber, maintenanceBlocks)) {
        throw new Error("That court is unavailable for maintenance during this time.");
      }

      const storedCustomer = await transaction.user.upsert({
        where: { clerkId: `walkin:${customerPhone}:${customerName}` },
        update: { name: customerName, phone: customerPhone },
        create: {
          clerkId: `walkin:${customerPhone}:${customerName}`,
          name: customerName,
          phone: customerPhone,
        },
      });

      return transaction.booking.create({
        data: {
          userId: storedCustomer.id,
          venueId,
          bookingDate,
          startTime,
          duration: 1,
          courtNumber,
          amount: amount.isZero() ? venue.startingPrice : amount,
          status: "CONFIRMED",
          paymentMethod: "CASH",
          cashPaymentStatus: "DUE",
        },
        select: { id: true, bookingDate: true, startTime: true, courtNumber: true },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  revalidatePath("/owner");
  revalidatePath("/owner/booking-desk");
  revalidatePath("/owner/slots-availability");
  revalidatePath("/owner/revenue-analytics");
  revalidatePath("/player/bookings");
  return booking;
}

export async function markBookingCashCollected(bookingId: string) {
  const user = await requireAppRoleAction("owner");
  if (typeof bookingId !== "string" || !bookingId.trim()) {
    throw new Error("Choose a valid booking.");
  }

  const cashCollectedAt = new Date();
  try {
    await prisma.$transaction(
      async (transaction) => {
        const booking = await transaction.booking.findFirst({
          where: {
            id: bookingId,
            venue: { owner: { clerkId: user.id } },
            ownerHiddenAt: null,
          },
          select: {
            id: true,
            status: true,
            amount: true,
            paymentMethod: true,
            cashPaymentStatus: true,
            paymentAttempts: {
              where: { status: "COMPLETE" },
              select: { amount: true, status: true },
            },
          },
        });
        if (!booking) {
          throw new Error("Booking not found for one of your venues.");
        }
        if (
          booking.status !== "CONFIRMED" ||
          (booking.paymentMethod !== "CASH" &&
            booking.paymentMethod !== "ESEWA") ||
          booking.cashPaymentStatus !== "DUE"
        ) {
          throw new Error(
            "Only confirmed bookings with a cash balance due can be marked collected.",
          );
        }
        if (
          booking.paymentMethod === "ESEWA" &&
          booking.paymentAttempts.length === 0
        ) {
          throw new Error("Verify the eSewa advance before recording the cash balance.");
        }
        const cashAmount = calculateCashBalance(
          booking.amount,
          sumCompletedEsewaPayments(booking.paymentAttempts),
        );
        if (!cashAmount.greaterThan(0)) {
          throw new Error("This booking has no cash balance due.");
        }

        const updated = await transaction.booking.updateMany({
          where: {
            id: booking.id,
            status: "CONFIRMED",
            paymentMethod: { in: ["CASH", "ESEWA"] },
            cashPaymentStatus: "DUE",
            venue: { owner: { clerkId: user.id } },
            ownerHiddenAt: null,
          },
          data: {
            cashPaymentStatus: "PAID",
            cashCollectedAt,
            cashCollectedByClerkId: user.id,
          },
        });
        if (updated.count !== 1) {
          throw new Error(
            "This cash payment changed while being recorded. Refresh and try again.",
          );
        }

        await grantLoyaltyRewardForBooking(transaction, booking.id);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new Error(
        "This cash payment changed while being recorded. Refresh and try again.",
      );
    }
    throw error;
  }

  revalidatePath("/owner");
  revalidatePath("/owner/booking-desk");
  revalidatePath("/owner/revenue-analytics");
  revalidatePath("/player");
  revalidatePath("/player/bookings");
  revalidatePath("/player/payments");
  revalidatePath("/player/match-pool");
  revalidatePath("/admin/payments");
  revalidatePath("/admin/analytics");
  return { cashCollectedAt: cashCollectedAt.toISOString() };
}

export async function createMaintenanceBlock(input: MaintenanceBlockInput) {
  const user = await requireAppRoleAction("owner");
  if (!input || typeof input !== "object") {
    throw new Error("Maintenance details are required.");
  }

  const venueId = typeof input.venueId === "string" ? input.venueId.trim() : "";
  const bookingDate =
    typeof input.bookingDate === "string" ? input.bookingDate.trim() : "";
  const startTime =
    typeof input.startTime === "string" ? input.startTime.trim() : "";
  const endTime =
    typeof input.endTime === "string" ? input.endTime.trim() : "";
  const reason = typeof input.reason === "string" ? input.reason.trim() : "";
  const courtNumber =
    input.courtNumber === null ? null : Number(input.courtNumber);
  if (
    !venueId ||
    !isValidDateKey(bookingDate) ||
    parseTime(startTime) === null ||
    parseTime(endTime) === null ||
    (courtNumber !== null &&
      (!Number.isInteger(courtNumber) || courtNumber < 1)) ||
    reason.length > 200
  ) {
    throw new Error("Review the venue, date, time range, court, and reason.");
  }

  const now = nepalNow();
  const today = new Date(`${now.date}T00:00:00.000Z`);
  const selectedDate = new Date(`${bookingDate}T00:00:00.000Z`);
  const daysAhead = (selectedDate.getTime() - today.getTime()) / 86_400_000;
  if (daysAhead < 0 || daysAhead > 7) {
    throw new Error("Choose a maintenance date within the next seven days.");
  }

  const venue = await prisma.venue.findFirst({
    where: { id: venueId, owner: { clerkId: user.id } },
    select: { id: true, availableCourts: true, timing: true, isArchived: true },
  });
  if (!venue) throw new Error("Venue not found for your account.");
  if (venue.isArchived) {
    throw new Error("This venue is archived and cannot accept new maintenance blocks.");
  }
  if (courtNumber !== null && courtNumber > venue.availableCourts) {
    throw new Error("That court does not exist.");
  }

  const hours = parseVenueTiming(venue.timing);
  const start = parseTime(startTime);
  const end = parseTime(endTime);
  if (
    !hours ||
    start === null ||
    end === null ||
    !isWithinOperatingHours(start, end, hours)
  ) {
    throw new Error("Choose a maintenance range within this venue's operating hours.");
  }
  if (bookingDate === now.date && start <= now.minutes) {
    throw new Error("Maintenance must start in the future.");
  }

  try {
    const block = await prisma.$transaction(
      async (transaction) => {
        const existingBookings = await transaction.booking.findMany({
          where: {
            venueId,
            bookingDate,
            status: { in: ["PENDING", "CONFIRMED"] },
            ...(courtNumber === null ? {} : { courtNumber }),
          },
          select: { startTime: true, duration: true },
        });
        const overlapsBooking = existingBookings.some((booking) => {
          const bookingStart = parseTime(booking.startTime);
          if (bookingStart === null) return true;
          const bookingEnd = bookingStart + booking.duration * 60;
          return start < bookingEnd && end > bookingStart;
        });
        if (overlapsBooking) {
          throw new Error("Maintenance cannot overlap an existing booking.");
        }

        const activeCheckouts = await transaction.bookingCheckout.findMany({
          where: {
            venueId,
            bookingDate,
            status: "PENDING",
            expiresAt: { gt: new Date() },
            ...(courtNumber === null ? {} : { courtNumber }),
          },
          select: { courtNumber: true, startTime: true, duration: true },
        });
        const overlapsCheckout = activeCheckouts.some((checkout) => {
          return (
            overlapsBookingInterval(start, end, checkout) &&
            (courtNumber === null || courtNumber === checkout.courtNumber)
          );
        });
        if (overlapsCheckout) {
          throw new Error(
            "Maintenance cannot overlap a slot held for an online payment.",
          );
        }

        const existingBlocks = await transaction.maintenanceBlock.findMany({
          where: { venueId, bookingDate },
          select: { courtNumber: true, startTime: true, endTime: true },
        });
        if (overlapsMaintenance(start, end, courtNumber, existingBlocks)) {
          throw new Error("This maintenance range overlaps an existing block.");
        }

        return transaction.maintenanceBlock.create({
          data: {
            venueId,
            bookingDate,
            startTime,
            endTime,
            courtNumber,
            reason: reason || null,
          },
          select: { id: true },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    revalidatePath("/owner");
    revalidatePath("/owner/slots-availability");
    revalidatePath("/player");
    revalidatePath("/player/bookings");
    return block;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new Error(
        "The schedule changed while saving maintenance. Refresh and try again.",
      );
    }
    throw error;
  }
}

export async function deleteMaintenanceBlock(blockId: string) {
  const user = await requireAppRoleAction("owner");
  if (typeof blockId !== "string" || !blockId.trim()) {
    throw new Error("Choose a valid maintenance block.");
  }
  const deleted = await prisma.maintenanceBlock.deleteMany({
    where: {
      id: blockId,
      venue: { owner: { clerkId: user.id } },
    },
  });
  if (deleted.count !== 1) {
    throw new Error("Maintenance block not found for your account.");
  }
  revalidatePath("/owner");
  revalidatePath("/owner/slots-availability");
  revalidatePath("/player");
  revalidatePath("/player/bookings");
}

export async function createVenueRegistration(input: VenueRegistrationInput) {
  const user = await requireAppRoleAction("owner");
  if (!input || typeof input !== "object") {
    throw new Error("Venue registration details are required.");
  }

  const clean = (value: unknown) =>
    typeof value === "string" ? value.trim() : "";
  const name = clean(input?.name);
  const city = clean(input?.city);
  const address = clean(input?.address);
  const description = clean(input?.description);
  if (description.length > 1000) {
    throw new Error("Venue description must be 1,000 characters or fewer.");
  }
  const phone =
    clean(input?.contactPhone) || user.primaryPhoneNumber?.phoneNumber || "";
  const courtsCount = Number(input.courtsCount);
  const startingPrice = parseNprAmount(input.startingPrice);
  const openTime = clean(input?.openTime);
  const closeTime = clean(input?.closeTime);
  const openingMinutes = parse12HourTime(openTime);
  const closingMinutes = parse12HourTime(closeTime);
  if (!name || !city || !address || !phone || !openTime || !closeTime) {
    throw new Error(
      "Venue name, city, address, contact phone, and operating hours are required.",
    );
  }
  if (
    openingMinutes === null ||
    closingMinutes === null ||
    closingMinutes <= openingMinutes
  ) {
    throw new Error("Provide valid operating hours with closing time after opening time.");
  }
  if (!Number.isInteger(courtsCount) || courtsCount < 1 || courtsCount > 10) {
    throw new Error("The number of courts must be between 1 and 10.");
  }
  if (!startingPrice || startingPrice.lessThan(500)) {
    throw new Error(
      "The starting rate must be at least NPR 500 with at most two decimal places.",
    );
  }

  const email =
    clean(input?.contactEmail) ||
    user.primaryEmailAddress?.emailAddress ||
    null;
  const image = clean(input?.image);
  const panNumber = clean(input?.panNumber);
  const facilities = Array.isArray(input.facilities)
    ? input.facilities
        .filter((facility): facility is string => typeof facility === "string")
        .map((facility) => facility.trim().slice(0, 100))
        .filter(Boolean)
        .slice(0, 20)
    : [];
  const venue = await prisma.$transaction(async (transaction) => {
    const owner = await transaction.user.upsert({
      where: { clerkId: user.id },
      update: {
        email,
        name: user.fullName || user.username || name,
        phone,
        imageUrl: user.imageUrl,
        role: "FUTSAL_OWNER",
      },
      create: {
        clerkId: user.id,
        email,
        name: user.fullName || user.username || name,
        phone,
        imageUrl: user.imageUrl,
        role: "FUTSAL_OWNER",
      },
    });

    return transaction.venue.create({
      data: {
        name,
        city,
        location: address,
        address,
        image: image || null,
        description: description || null,
        contactEmail: email,
        panNumber: panNumber || null,
        availableCourts: courtsCount,
        courtType: "5A-Side",
        facilities,
        startingPrice,
        timing: `${openTime} - ${closeTime}`,
        contactPhone: phone,
        ownerId: owner.id,
      },
      select: { id: true },
    });
  });

  revalidatePath("/admin/verification");
  revalidatePath("/admin/venues");
  return venue;
}

export async function updateOwnerVenue(
  venueId: string,
  input: VenueUpdateInput,
) {
  const user = await requireAppRoleAction("owner");
  if (typeof venueId !== "string" || !venueId.trim()) {
    throw new Error("Choose a valid venue.");
  }
  if (!input || typeof input !== "object") {
    throw new Error("Venue details are required.");
  }

  const clean = (value: unknown) =>
    typeof value === "string" ? value.trim() : "";
  const name = clean(input.name);
  const city = clean(input.city);
  const address = clean(input.address);
  const description = clean(input.description);
  const contactPhone = clean(input.contactPhone);
  const contactEmail = clean(input.contactEmail);
  const panNumber = clean(input.panNumber);
  const image = clean(input.image);
  const openTime = clean(input.openTime);
  const closeTime = clean(input.closeTime);
  const courtsCount = Number(input.courtsCount);
  const startingPrice = parseNprAmount(input.startingPrice);
  const openingMinutes = parse12HourTime(openTime);
  const closingMinutes = parse12HourTime(closeTime);

  if (
    !name ||
    !city ||
    !address ||
    !contactPhone ||
    openingMinutes === null ||
    closingMinutes === null ||
    closingMinutes <= openingMinutes
  ) {
    throw new Error("Provide valid venue details and operating hours.");
  }
  if (description.length > 1000) {
    throw new Error("Venue description must be 1,000 characters or fewer.");
  }
  if (!Number.isInteger(courtsCount) || courtsCount < 1 || courtsCount > 10) {
    throw new Error("The number of courts must be between 1 and 10.");
  }
  if (!startingPrice || startingPrice.lessThan(500)) {
    throw new Error(
      "The starting rate must be at least NPR 500 with at most two decimal places.",
    );
  }
  if (image.length > 2048) {
    throw new Error("Venue image URL must be 2,048 characters or fewer.");
  }

  const venue = await prisma.venue.findFirst({
    where: { id: venueId, owner: { clerkId: user.id } },
    select: { id: true, timing: true },
  });
  if (!venue) throw new Error("Venue not found for your account.");

  const updatedTiming = `${openTime} - ${closeTime}`;
  if (venue.timing !== updatedTiming) {
    const now = nepalNow();
    const activeBookings = await prisma.booking.findMany({
      where: {
        venueId,
        bookingDate: { gte: now.date },
        status: { in: ["PENDING", "CONFIRMED"] },
      },
      select: { bookingDate: true, startTime: true, duration: true },
    });
    const hours = { open: openingMinutes, close: closingMinutes };
    const invalidatesBooking = activeBookings.some((booking) => {
      const start = parseTime(booking.startTime);
      if (
        booking.bookingDate === now.date &&
        start !== null &&
        start + booking.duration * 60 <= now.minutes
      ) {
        return false;
      }
      return (
        start === null ||
        !isWithinOperatingHours(
          start,
          start + booking.duration * 60,
          hours,
        )
      );
    });
    const activeCheckouts = await prisma.bookingCheckout.findMany({
      where: {
        venueId,
        bookingDate: { gte: now.date },
        status: "PENDING",
        expiresAt: { gt: new Date() },
      },
      select: { bookingDate: true, startTime: true, duration: true },
    });
    const invalidatesCheckout = activeCheckouts.some((checkout) => {
      const start = parseTime(checkout.startTime);
      return (
        start === null ||
        !isWithinOperatingHours(
          start,
          start + checkout.duration * 60,
          hours,
        )
      );
    });
    if (invalidatesBooking || invalidatesCheckout) {
      throw new Error(
        "Operating hours cannot exclude an existing booking or active eSewa hold.",
      );
    }
  }

  const courtConflict = await prisma.booking.findFirst({
    where: { venueId, courtNumber: { gt: courtsCount } },
    select: { id: true },
  });
  if (courtConflict) {
    throw new Error(
      "Court count cannot be reduced below courts with existing booking history.",
    );
  }
  const checkoutCourtConflict = await prisma.bookingCheckout.findFirst({
    where: {
      venueId,
      courtNumber: { gt: courtsCount },
      status: "PENDING",
      expiresAt: { gt: new Date() },
    },
    select: { id: true },
  });
  if (checkoutCourtConflict) {
    throw new Error(
      "Court count cannot be reduced below a court with an active eSewa hold.",
    );
  }

  const facilities = Array.isArray(input.facilities)
    ? input.facilities
        .filter((facility): facility is string => typeof facility === "string")
        .map((facility) => facility.trim().slice(0, 100))
        .filter(Boolean)
        .slice(0, 20)
    : [];
  const updated = await prisma.venue.updateMany({
    where: { id: venueId, owner: { clerkId: user.id } },
    data: {
      name,
      city,
      address,
      location: address,
      description: description || null,
      contactPhone,
      contactEmail: contactEmail || null,
      panNumber: panNumber || null,
      image: image || null,
      availableCourts: courtsCount,
      startingPrice,
      timing: updatedTiming,
      facilities,
    },
  });
  if (updated.count !== 1) throw new Error("Venue not found for your account.");

  revalidatePath("/owner");
  revalidatePath("/owner/arena-settings");
  revalidatePath("/owner/slots-availability");
  revalidatePath("/allvenues");
  revalidatePath("/allvenues/[venueId]", "page");
  revalidatePath("/admin/venues");
  revalidatePath("/admin/verification");
}

export async function deleteOwnerVenue(venueId: string) {
  const user = await requireAppRoleAction("owner");
  if (typeof venueId !== "string" || !venueId.trim()) {
    throw new Error("Choose a valid venue.");
  }

  try {
    await prisma.$transaction(
      async (transaction) => {
        const venue = await transaction.venue.findFirst({
          where: { id: venueId, owner: { clerkId: user.id } },
          select: { id: true },
        });
        if (!venue) throw new Error("Venue not found for your account.");

        const hasBookings = await transaction.booking.findFirst({
          where: { venueId },
          select: { id: true },
        });
        if (hasBookings) {
          throw new Error(
            "This venue has booking history and cannot be deleted. Booking records are preserved.",
          );
        }

        const activeCheckout = await transaction.bookingCheckout.findFirst({
          where: {
            venueId,
            status: "PENDING",
            expiresAt: { gt: new Date() },
          },
          select: { id: true },
        });
        if (activeCheckout) {
          throw new Error(
            "This venue has an active online payment checkout. Try again after it completes or expires.",
          );
        }

        const deleted = await transaction.venue.deleteMany({
          where: { id: venueId, owner: { clerkId: user.id } },
        });
        if (deleted.count !== 1) {
          throw new Error("Venue not found for your account.");
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      throw new Error(
        "This venue now has booking history and cannot be deleted.",
      );
    }
    throw error;
  }

  revalidatePath("/owner");
  revalidatePath("/owner/arena-settings");
  revalidatePath("/owner/slots-availability");
  revalidatePath("/allvenues");
  revalidatePath("/admin/venues");
  revalidatePath("/admin/verification");
}

export async function setOwnerVenueArchived(
  venueId: string,
  isArchived: boolean,
) {
  const user = await requireAppRoleAction("owner");
  if (
    typeof venueId !== "string" ||
    !venueId.trim() ||
    typeof isArchived !== "boolean"
  ) {
    throw new Error("Choose a valid venue and archive state.");
  }

  const updated = await prisma.venue.updateMany({
    where: { id: venueId, owner: { clerkId: user.id } },
    data: { isArchived },
  });
  if (updated.count !== 1) throw new Error("Venue not found for your account.");

  revalidatePath("/owner");
  revalidatePath("/owner/arena-settings");
  revalidatePath("/owner/slots-availability");
  revalidatePath("/allvenues");
  revalidatePath("/allvenues/[venueId]", "page");
  revalidatePath("/admin/venues");
  revalidatePath("/");
}

export async function updateOwnerBookingStatus(
  bookingId: string,
  status: "CANCELLED",
) {
  const user = await requireAppRoleAction("owner");
  if (typeof bookingId !== "string" || !bookingId.trim()) {
    throw new Error("Choose a valid booking.");
  }
  if (status !== "CANCELLED") {
    throw new Error("Unsupported booking status.");
  }
  const booking = await prisma.booking.findFirst({
    where: {
      id: bookingId,
      venue: { owner: { clerkId: user.id } },
      ownerHiddenAt: null,
    },
    select: {
      id: true,
      venueId: true,
      userId: true,
      bookingDate: true,
      startTime: true,
      duration: true,
      courtNumber: true,
      status: true,
    },
  });
  if (!booking) throw new Error("Booking not found for one of your venues.");

  if (booking.status !== "PENDING" && booking.status !== "CONFIRMED") {
    throw new Error("This booking can no longer be cancelled.");
  }

  try {
    await prisma.$transaction(
      async (transaction) => {
        const completedPayment = await transaction.paymentAttempt.findFirst({
          where: { bookingId: booking.id, status: "COMPLETE" },
          select: { id: true },
        });
        if (completedPayment) {
          throw new Error(
            "This booking has been paid online. MatchPoint does not process refunds yet.",
          );
        }
        const currentBooking = await transaction.booking.findUnique({
          where: { id: booking.id },
          select: {
            cashPaymentStatus: true,
            paymentMethod: true,
            bookingDate: true,
            startTime: true,
          },
        });
        if (!currentBooking) {
          throw new Error("This booking no longer exists.");
        }
        if (
          isBookingStarted(
            currentBooking.bookingDate,
            currentBooking.startTime,
            nepalNow(),
          )
        ) {
          throw new Error(
            "Bookings that have already started can no longer be cancelled.",
          );
        }
        if (currentBooking.cashPaymentStatus === "PAID") {
          throw new Error(
            "This booking has a cash payment recorded. Arrange any refund directly with the player.",
          );
        }

        const pendingPayment = await transaction.paymentAttempt.findFirst({
          where: { bookingId: booking.id, status: "INITIATED" },
          select: { id: true },
        });
        if (pendingPayment) {
          throw new Error(
            "Check the eSewa payment status before cancelling this booking.",
          );
        }

        const updated = await transaction.booking.updateMany({
          where: {
            id: booking.id,
            status: booking.status,
            ownerHiddenAt: null,
          },
          data: { status },
        });
        if (updated.count !== 1) {
          throw new Error(
            "This booking changed while you were updating it. Refresh and try again.",
          );
        }
        if (status === "CANCELLED") {
          await transaction.openMatch.deleteMany({
            where: { bookingId: booking.id },
          });
          if (currentBooking?.paymentMethod === "REWARD") {
            await restoreRewardForCancelledBooking(transaction, booking.id);
          }
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new Error(
        "The booking changed while you were updating it. Refresh and try again.",
      );
    }
    throw error;
  }

  revalidatePath("/owner");
  revalidatePath("/owner/booking-desk");
  revalidatePath("/owner/revenue-analytics");
  revalidatePath("/player/bookings");
  revalidatePath("/player");
  revalidatePath("/player/payments");
  revalidatePath("/player/match-pool");
}

export async function hideOwnerBookingHistory(bookingId: string) {
  const user = await requireAppRoleAction("owner");
  if (typeof bookingId !== "string" || !bookingId.trim()) {
    throw new Error("Choose a valid booking.");
  }

  const booking = await prisma.booking.findFirst({
    where: {
      id: bookingId,
      venue: { owner: { clerkId: user.id } },
      ownerHiddenAt: null,
    },
    select: {
      id: true,
      venueId: true,
      bookingDate: true,
      startTime: true,
      duration: true,
      status: true,
      paymentMethod: true,
      cashPaymentStatus: true,
    },
  });
  if (!booking) throw new Error("Booking not found for one of your venues.");

  const isCancelled = booking.status === "CANCELLED";
  if (!isCancelled && booking.paymentMethod === "CASH") {
    throw new Error("Cash bookings must be cancelled before their history can be hidden.");
  }
  if (booking.cashPaymentStatus === "PAID") {
    throw new Error("Bookings with a recorded cash payment cannot be hidden.");
  }
  if (isCancelled) {
    await assertBookingPaymentAttemptsFailed(booking.id);
  }

  const start = parseTime(booking.startTime);
  if (!isCancelled && start === null) {
    throw new Error("The stored booking time is invalid.");
  }
  const now = nepalNow();
  const hasEnded =
    booking.bookingDate < now.date ||
    (booking.bookingDate === now.date &&
      start !== null &&
      start + booking.duration * 60 <= now.minutes);
  if (!isCancelled && !hasEnded) {
    throw new Error("Upcoming bookings cannot be hidden. Cancel the booking instead.");
  }

  try {
    await prisma.$transaction(
      async (transaction) => {
        if (isCancelled) {
          const currentBooking = await transaction.booking.findUnique({
            where: { id: booking.id },
            select: { cashPaymentStatus: true },
          });
          if (currentBooking?.cashPaymentStatus === "PAID") {
            throw new Error("Bookings with a recorded cash payment cannot be hidden.");
          }
          const unresolvedAttempt = await transaction.paymentAttempt.findFirst({
            where: {
              bookingId: booking.id,
              status: { in: ["INITIATED", "COMPLETE"] },
            },
            select: { status: true },
          });
          if (unresolvedAttempt?.status === "COMPLETE") {
            throw new Error(
              "This booking has a completed eSewa payment and cannot be hidden.",
            );
          }
          if (unresolvedAttempt) {
            throw new Error(
              "eSewa is still processing this payment. Try hiding the history again after it has a final status.",
            );
          }
        } else {
          const paymentAttempt = await transaction.paymentAttempt.findFirst({
            where: { bookingId: booking.id },
            select: { id: true },
          });
          if (paymentAttempt) {
            throw new Error("Bookings with payment history cannot be hidden.");
          }
        }

        const hidden = await transaction.booking.updateMany({
          where: {
            id: booking.id,
            venueId: booking.venueId,
            bookingDate: booking.bookingDate,
            startTime: booking.startTime,
            status: booking.status,
            ownerHiddenAt: null,
          },
          data: { ownerHiddenAt: new Date() },
        });
        if (hidden.count !== 1) {
          throw new Error(
            "This booking changed while you were hiding it. Refresh and try again.",
          );
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new Error(
        "This booking changed while you were hiding it. Refresh and try again.",
      );
    }
    throw error;
  }

  revalidatePath("/owner");
  revalidatePath("/owner/booking-desk");
  revalidatePath("/owner/revenue-analytics");
  revalidatePath("/admin/bookings");
}
