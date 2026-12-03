"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";
import { nepalNow, parseTime } from "@/lib/booking-time";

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
  if (!name || !city || !address || !phone || !openTime || !closeTime) {
    throw new Error(
      "Venue name, city, address, contact phone, and operating hours are required.",
    );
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

export async function updateOwnerBookingStatus(
  bookingId: string,
  status: "CONFIRMED" | "CANCELLED",
) {
  const user = await currentUser();
  if (!user) throw new Error("You must be signed in to manage bookings.");
  if (typeof bookingId !== "string" || !bookingId.trim()) {
    throw new Error("Choose a valid booking.");
  }
  if (status !== "CONFIRMED" && status !== "CANCELLED") {
    throw new Error("Choose a valid booking status.");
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

  if (status === "CONFIRMED" && booking.status !== "PENDING") {
    throw new Error("Only pending booking requests can be confirmed.");
  }
  if (
    status === "CANCELLED" &&
    booking.status !== "PENDING" &&
    booking.status !== "CONFIRMED"
  ) {
    throw new Error("This booking can no longer be cancelled.");
  }

  try {
    await prisma.$transaction(
      async (transaction) => {
        if (status === "CONFIRMED") {
          const existingBookings = await transaction.booking.findMany({
            where: {
              id: { not: booking.id },
              venueId: booking.venueId,
              bookingDate: booking.bookingDate,
              courtNumber: booking.courtNumber,
              status: { in: ["PENDING", "CONFIRMED"] },
            },
            select: { startTime: true, duration: true },
          });
          const start = parseTime(booking.startTime);
          if (start === null)
            throw new Error("The stored booking time is invalid.");
          const overlaps = existingBookings.some((existing) => {
            const existingStart = parseTime(existing.startTime);
            if (existingStart === null) return true;
            return (
              start < existingStart + existing.duration * 60 &&
              start + booking.duration * 60 > existingStart
            );
          });
          if (overlaps) {
            throw new Error(
              "Another booking now overlaps this request. Cancel it instead.",
            );
          }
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

  const deleted = await prisma.booking.deleteMany({
    where: {
      id: booking.id,
      venueId: booking.venueId,
      bookingDate: booking.bookingDate,
      startTime: booking.startTime,
      status: booking.status,
    },
  });
  if (deleted.count !== 1) {
    throw new Error("This booking changed while you were deleting it. Refresh and try again.");
  }

  revalidatePath("/owner");
  revalidatePath("/owner/booking-desk");
  revalidatePath("/owner/revenue-analytics");
  revalidatePath("/player/bookings");
  revalidatePath("/player");
  revalidatePath("/player/payments");
  revalidatePath("/player/match-pool");
}
