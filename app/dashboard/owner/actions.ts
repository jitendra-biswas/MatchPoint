"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";
import { assertBookingPaymentAttemptsFailed } from "@/lib/esewa-payment-service";
import {
  BOOKING_HOURS,
  isValidDateKey,
  nepalNow,
  parseTime,
} from "@/lib/booking-time";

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

function parseVenueTime(value: string) {
  const match = value.match(/^(0[1-9]|1[0-2]):([0-5]\d) (AM|PM)$/);
  if (!match) return null;
  const hour = Number(match[1]) % 12 + (match[3] === "PM" ? 12 : 0);
  return hour * 60 + Number(match[2]);
}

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
  const user = await currentUser();
  if (!user) throw new Error("You must be signed in to create a walk-in booking.");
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
  const amount = Number(input.amount);

  if (
    !venueId ||
    !isValidDateKey(bookingDate) ||
    parseTime(startTime) === null ||
    !customerName ||
    !customerPhone ||
    !Number.isInteger(courtNumber) ||
    courtNumber < 1 ||
    !Number.isFinite(amount) ||
    amount < 0
  ) {
    throw new Error("Review the venue, court, date, time, and customer details.");
  }

  const start = parseTime(startTime);
  if (
    start === null ||
    start < BOOKING_HOURS.open ||
    start + 60 > BOOKING_HOURS.close
  ) {
    throw new Error("Choose a valid one-hour slot.");
  }

  const venue = await prisma.venue.findFirst({
    where: { id: venueId, owner: { clerkId: user.id } },
    select: { id: true, availableCourts: true, startingPrice: true },
  });
  if (!venue) throw new Error("Venue not found for your account.");
  if (courtNumber > venue.availableCourts) {
    throw new Error("That court does not exist.");
  }

  const storedCustomer = await prisma.user.upsert({
    where: { clerkId: `walkin:${customerPhone}:${customerName}` },
    update: { name: customerName, phone: customerPhone },
    create: {
      clerkId: `walkin:${customerPhone}:${customerName}`,
      name: customerName,
      phone: customerPhone,
    },
  });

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

      return transaction.booking.create({
        data: {
          userId: storedCustomer.id,
          venueId,
          bookingDate,
          startTime,
          duration: 1,
          courtNumber,
          amount: amount || venue.startingPrice,
          status: "CONFIRMED",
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

export async function createVenueRegistration(input: VenueRegistrationInput) {
  const user = await currentUser();
  if (!user) throw new Error("You must be signed in to register a venue.");
  if (!input || typeof input !== "object") {
    throw new Error("Venue registration details are required.");
  }

  const role = String(
    user.publicMetadata?.role ?? user.unsafeMetadata?.role ?? "",
  ).toLowerCase();
  if (role !== "owner" && role !== "futsal_owner") {
    throw new Error("Only venue owners can register venues.");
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
  const startingPrice = Number(input.startingPrice);
  const openTime = clean(input?.openTime);
  const closeTime = clean(input?.closeTime);
  const openingMinutes = parseVenueTime(openTime);
  const closingMinutes = parseVenueTime(closeTime);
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
  if (!Number.isFinite(startingPrice) || startingPrice < 500) {
    throw new Error("The starting rate must be at least NPR 500 per hour.");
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
  const user = await currentUser();
  if (!user) throw new Error("You must be signed in to update a venue.");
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
  const startingPrice = Number(input.startingPrice);
  const openingMinutes = parseVenueTime(openTime);
  const closingMinutes = parseVenueTime(closeTime);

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
  if (!Number.isFinite(startingPrice) || startingPrice < 500) {
    throw new Error("The starting rate must be at least NPR 500 per hour.");
  }
  if (image.length > 2048) {
    throw new Error("Venue image URL must be 2,048 characters or fewer.");
  }

  const venue = await prisma.venue.findFirst({
    where: { id: venueId, owner: { clerkId: user.id } },
    select: { id: true },
  });
  if (!venue) throw new Error("Venue not found for your account.");

  const courtConflict = await prisma.booking.findFirst({
    where: { venueId, courtNumber: { gt: courtsCount } },
    select: { id: true },
  });
  if (courtConflict) {
    throw new Error(
      "Court count cannot be reduced below courts with existing booking history.",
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
      timing: `${openTime} - ${closeTime}`,
      facilities,
    },
  });
  if (updated.count !== 1) throw new Error("Venue not found for your account.");

  revalidatePath("/owner");
  revalidatePath("/owner/arena-settings");
  revalidatePath("/owner/slots-availability");
  revalidatePath("/allvenues");
  revalidatePath("/admin/venues");
  revalidatePath("/admin/verification");
}

export async function deleteOwnerVenue(venueId: string) {
  const user = await currentUser();
  if (!user) throw new Error("You must be signed in to delete a venue.");
  if (typeof venueId !== "string" || !venueId.trim()) {
    throw new Error("Choose a valid venue.");
  }

  const venue = await prisma.venue.findFirst({
    where: { id: venueId, owner: { clerkId: user.id } },
    select: { id: true },
  });
  if (!venue) throw new Error("Venue not found for your account.");

  const hasBookings = await prisma.booking.findFirst({
    where: { venueId },
    select: { id: true },
  });
  if (hasBookings) {
    throw new Error(
      "This venue has booking history and cannot be deleted. Booking records are preserved.",
    );
  }

  try {
    const deleted = await prisma.venue.deleteMany({
      where: { id: venueId, owner: { clerkId: user.id } },
    });
    if (deleted.count !== 1) throw new Error("Venue not found for your account.");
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

export async function updateOwnerBookingStatus(
  bookingId: string,
  status: "CANCELLED",
) {
  const user = await currentUser();
  if (!user) throw new Error("You must be signed in to manage bookings.");
  if (typeof bookingId !== "string" || !bookingId.trim()) {
    throw new Error("Choose a valid booking.");
  }
  if (status !== "CANCELLED") {
    throw new Error("Bookings are confirmed only after eSewa verifies payment.");
  }
  const booking = await prisma.booking.findFirst({
    where: {
      id: bookingId,
      venue: { owner: { clerkId: user.id } },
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
          where: { id: booking.id, status: booking.status },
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

export async function deleteOwnerBooking(bookingId: string) {
  const user = await currentUser();
  if (!user) throw new Error("You must be signed in to manage bookings.");
  if (typeof bookingId !== "string" || !bookingId.trim()) {
    throw new Error("Choose a valid booking.");
  }

  const booking = await prisma.booking.findFirst({
    where: {
      id: bookingId,
      venue: { owner: { clerkId: user.id } },
    },
    select: {
      id: true,
      venueId: true,
      bookingDate: true,
      startTime: true,
      duration: true,
      status: true,
    },
  });
  if (!booking) throw new Error("Booking not found for one of your venues.");

  const isCancelled = booking.status === "CANCELLED";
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
    throw new Error("Upcoming bookings cannot be deleted. Cancel the booking instead.");
  }

  try {
    await prisma.$transaction(
      async (transaction) => {
        if (isCancelled) {
          const unresolvedAttempt = await transaction.paymentAttempt.findFirst({
            where: {
              bookingId: booking.id,
              status: { in: ["INITIATED", "COMPLETE"] },
            },
            select: { status: true },
          });
          if (unresolvedAttempt?.status === "COMPLETE") {
            throw new Error(
              "This booking has a completed eSewa payment and cannot be deleted.",
            );
          }
          if (unresolvedAttempt) {
            throw new Error(
              "eSewa is still processing this payment. Try deleting the history again after it has a final status.",
            );
          }
          await transaction.paymentAttempt.deleteMany({
            where: { bookingId: booking.id, status: "FAILED" },
          });
        } else {
          const paymentAttempt = await transaction.paymentAttempt.findFirst({
            where: { bookingId: booking.id },
            select: { id: true },
          });
          if (paymentAttempt) {
            throw new Error("Bookings with payment history cannot be deleted.");
          }
        }

        const deleted = await transaction.booking.deleteMany({
          where: {
            id: booking.id,
            venueId: booking.venueId,
            bookingDate: booking.bookingDate,
            startTime: booking.startTime,
            status: booking.status,
          },
        });
        if (deleted.count !== 1) {
          throw new Error(
            "This booking changed while you were deleting it. Refresh and try again.",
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
        "This booking changed while you were deleting it. Refresh and try again.",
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
