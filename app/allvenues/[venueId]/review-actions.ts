"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/app/generated/prisma/client";
import { ensurePlayerAccount } from "@/lib/player-account";
import { prisma } from "@/lib/prisma";
import { isBookingFinished, nepalNow } from "@/lib/booking-time";
import { requirePlayerUser } from "@/lib/player-authorization";

export async function getReviewableBookings(venueId: string) {
  const user = await requirePlayerUser();
  if (typeof venueId !== "string" || !venueId.trim()) {
    throw new Error("Choose a valid venue.");
  }

  const player = await ensurePlayerAccount(user);
  const bookings = await prisma.booking.findMany({
    where: {
      userId: player.id,
      venueId,
      status: "CONFIRMED",
      bookingDate: { lte: nepalNow().date },
      venueReview: null,
    },
    orderBy: [{ bookingDate: "desc" }, { startTime: "desc" }],
    select: { id: true, bookingDate: true, startTime: true, duration: true },
  });

  return bookings
    .filter((booking) =>
      isBookingFinished(
        booking.bookingDate,
        booking.startTime,
        booking.duration,
      ),
    )
    .map(({ id, bookingDate, startTime }) => ({
      id,
      bookingDate,
      startTime,
    }));
}

export async function submitVenueReview(
  venueId: string,
  bookingId: string,
  rating: number,
  comment: string,
) {
  const user = await requirePlayerUser();
  if (
    typeof venueId !== "string" ||
    !venueId.trim() ||
    typeof bookingId !== "string" ||
    !bookingId.trim()
  ) {
    throw new Error("Choose a valid booking to review.");
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error("Choose a rating from 1 to 5 stars.");
  }
  const cleanComment = typeof comment === "string" ? comment.trim() : "";
  const commentLength = Array.from(cleanComment).length;
  if (commentLength < 10 || commentLength > 1000) {
    throw new Error("Reviews must be between 10 and 1,000 characters.");
  }

  const player = await ensurePlayerAccount(user);

  try {
    await prisma.$transaction(
      async (transaction) => {
        const venue = await transaction.venue.findFirst({
          where: {
            id: venueId,
            verificationStatus: "APPROVED",
            isArchived: false,
          },
          select: { id: true },
        });
        if (!venue) throw new Error("This venue is no longer available.");

        const booking = await transaction.booking.findFirst({
          where: {
            id: bookingId,
            userId: player.id,
            venueId,
            status: "CONFIRMED",
            venueReview: null,
          },
          select: { bookingDate: true, startTime: true, duration: true },
        });
        if (
          !booking ||
          !isBookingFinished(
            booking.bookingDate,
            booking.startTime,
            booking.duration,
          )
        ) {
          throw new Error(
            "Only completed confirmed bookings can be reviewed, and each booking can be reviewed once.",
          );
        }

        await transaction.venueReview.create({
          data: {
            venueId,
            userId: player.id,
            bookingId,
            rating,
            comment: cleanComment,
          },
        });

        const aggregate = await transaction.venueReview.aggregate({
          where: { venueId },
          _avg: { rating: true },
          _count: { _all: true },
        });
        await transaction.venue.update({
          where: { id: venueId },
          data: {
            rating: Number((aggregate._avg.rating ?? 0).toFixed(1)),
            reviewsCount: aggregate._count._all,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new Error("This booking already has a review.");
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new Error("Your review could not be saved. Please try again.");
    }
    throw error;
  }

  revalidatePath(`/allvenues/${venueId}`);
  revalidatePath("/allvenues");
  revalidatePath("/");
}
