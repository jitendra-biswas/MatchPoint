"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { Prisma } from "@/app/generated/prisma/client";
import { ensurePlayerAccount } from "@/lib/player-account";
import { multiplyNprAmount } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import {
  createEsewaCheckout,
  ESEWA_SESSION_DURATION_MS,
} from "@/lib/esewa-payment";
import { assertBookingPaymentAttemptsFailed } from "@/lib/esewa-payment-service";
import { requirePlayerUser } from "@/lib/player-authorization";
import {
  getPlayerVenueLoyaltyProgress,
  restoreRewardForCancelledBooking,
} from "@/lib/venue-loyalty-service";
import {
  isWithinOperatingHours,
  isValidDateKey,
  makeBookableStartTimes,
  nepalNow,
  overlapsBookingInterval,
  overlapsMaintenance,
  parseTime,
  parseVenueTiming,
} from "@/lib/booking-time";

interface CreateBookingInput {
  venueId: string;
  bookingDate: string;
  startTime: string;
  duration: number;
  courtNumber: number;
}

export async function getStartTimeAvailability(
  venueId: string,
  bookingDate: string,
  courtNumber: number,
  duration: number,
) {
  await requirePlayerUser();
  if (
    typeof venueId !== "string" ||
    !venueId ||
    typeof bookingDate !== "string" ||
    !isValidDateKey(bookingDate)
  ) {
    throw new Error("Choose a valid venue and booking date.");
  }
  if (
    !Number.isInteger(courtNumber) ||
    courtNumber < 1 ||
    !Number.isInteger(duration) ||
    duration < 1 ||
    duration > 4
  ) {
    throw new Error("Choose a valid court and duration.");
  }
  const now = nepalNow();
  const today = new Date(`${now.date}T00:00:00.000Z`);
  const selectedDate = new Date(`${bookingDate}T00:00:00.000Z`);
  const daysAhead = (selectedDate.getTime() - today.getTime()) / 86_400_000;
  if (daysAhead < 0 || daysAhead > 7) {
    throw new Error("Choose a booking date within the next seven days.");
  }

  const venue = await prisma.venue.findFirst({
    where: { id: venueId, verificationStatus: "APPROVED", isArchived: false },
    select: { id: true, availableCourts: true, timing: true },
  });
  if (!venue) throw new Error("This venue is not available for bookings.");
  if (courtNumber > venue.availableCourts) throw new Error("That court does not exist.");

  const hours = parseVenueTiming(venue.timing);
  if (!hours) throw new Error("This venue's operating hours need to be updated.");
  const starts = makeBookableStartTimes(duration, bookingDate, hours);
  if (starts.length === 0) return [];

  const [existingBookings, maintenanceBlocks, activeCheckouts] = await Promise.all([
    prisma.booking.findMany({
      where: {
        venueId,
        bookingDate,
        courtNumber,
        status: { in: ["PENDING", "CONFIRMED"] },
      },
      select: { startTime: true, duration: true },
    }),
    prisma.maintenanceBlock.findMany({
      where: { venueId, bookingDate },
      select: { courtNumber: true, startTime: true, endTime: true },
    }),
    prisma.bookingCheckout.findMany({
      where: {
        venueId,
        bookingDate,
        courtNumber,
        status: "PENDING",
        expiresAt: { gt: new Date() },
      },
      select: { startTime: true, duration: true },
    }),
  ]);

  return starts.map((startTime) => {
    const start = parseTime(startTime);
    if (start === null) return { time: startTime, available: false };
    const end = start + duration * 60;
    const isBooked = existingBookings.some((booking) =>
      overlapsBookingInterval(start, end, booking),
    );
    const isHeldForCheckout = activeCheckouts.some((checkout) =>
      overlapsBookingInterval(start, end, checkout),
    );
    const isUnderMaintenance = overlapsMaintenance(
      start,
      end,
      courtNumber,
      maintenanceBlocks,
    );
    return {
      time: startTime,
      available: !isBooked && !isHeldForCheckout && !isUnderMaintenance,
    };
  });
}

export async function getVenueLoyaltyProgress(venueId: string) {
  const user = await requirePlayerUser();
  if (typeof venueId !== "string" || !venueId.trim()) {
    throw new Error("Choose a valid venue.");
  }
  const venue = await prisma.venue.findFirst({
    where: {
      id: venueId,
      verificationStatus: "APPROVED",
      isArchived: false,
    },
    select: { id: true },
  });
  if (!venue) throw new Error("This venue is not available for bookings.");

  const player = await ensurePlayerAccount(user);
  return getPlayerVenueLoyaltyProgress(player.id, venue.id);
}

export async function createPlayerBooking(
  input: CreateBookingInput,
  paymentMethod: "ESEWA" | "CASH" | "REWARD",
) {
  const user = await requirePlayerUser();
  if (
    !input ||
    typeof input !== "object" ||
    (paymentMethod !== "ESEWA" &&
      paymentMethod !== "CASH" &&
      paymentMethod !== "REWARD")
  ) {
    throw new Error("Booking details are required.");
  }

  const { venueId, bookingDate, startTime, duration, courtNumber } = input;
  if (
    typeof venueId !== "string" ||
    !venueId.trim() ||
    typeof bookingDate !== "string" ||
    typeof startTime !== "string" ||
    !isValidDateKey(bookingDate) ||
    !Number.isInteger(duration) ||
    duration < 1 ||
    duration > 4 ||
    !Number.isInteger(courtNumber) ||
    courtNumber < 1
  ) {
    throw new Error("Review the booking details and try again.");
  }
  if (paymentMethod === "REWARD" && duration !== 1) {
    throw new Error("A loyalty reward covers one hour. Select a one-hour booking.");
  }

  const start = parseTime(startTime);
  if (start === null) throw new Error("Choose a valid start time.");

  const now = nepalNow();
  if (bookingDate < now.date || (bookingDate === now.date && start <= now.minutes)) {
    throw new Error("Choose a booking time in the future.");
  }
  const today = new Date(`${now.date}T00:00:00.000Z`);
  const selectedDate = new Date(`${bookingDate}T00:00:00.000Z`);
  const daysAhead = (selectedDate.getTime() - today.getTime()) / 86_400_000;
  if (daysAhead > 7) throw new Error("Bookings can be made up to seven days ahead.");

  const venue = await prisma.venue.findFirst({
    where: { id: venueId, verificationStatus: "APPROVED", isArchived: false },
    select: {
      id: true,
      name: true,
      availableCourts: true,
      startingPrice: true,
      timing: true,
    },
  });
  if (!venue) throw new Error("This venue is no longer available for bookings.");
  if (courtNumber > venue.availableCourts) throw new Error("That court does not exist.");

  const hours = parseVenueTiming(venue.timing);
  if (!hours) throw new Error("This venue's operating hours need to be updated.");
  if (!isWithinOperatingHours(start, start + duration * 60, hours)) {
    throw new Error("Choose a start time and duration within this venue's operating hours.");
  }

  const storedUser = await ensurePlayerAccount(user);
  const amount =
    paymentMethod === "REWARD"
      ? new Prisma.Decimal(0)
      : multiplyNprAmount(venue.startingPrice, duration);
  const checkout =
    paymentMethod === "ESEWA"
      ? createEsewaCheckout(amount, randomUUID())
      : null;
  const transactionUuid = checkout?.fields.transaction_uuid;
  const expiresAt = new Date(Date.now() + ESEWA_SESSION_DURATION_MS);

  try {
    const result = await prisma.$transaction(
      async (transaction) => {
        const existingBookings = await transaction.booking.findMany({
          where: {
            venueId,
            bookingDate,
            courtNumber,
            status: { in: ["PENDING", "CONFIRMED"] },
          },
          select: { startTime: true, duration: true },
        });
        const overlaps = existingBookings.some((booking) =>
          overlapsBookingInterval(start, start + duration * 60, booking),
        );
        if (overlaps) {
          throw new Error("This court and time were just booked. Please choose another slot.");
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
        const overlapsCheckout = activeCheckouts.some((activeCheckout) =>
          overlapsBookingInterval(start, start + duration * 60, activeCheckout),
        );
        if (overlapsCheckout) {
          throw new Error(
            "This court and time are being held for another payment. Please choose another slot.",
          );
        }

        const maintenanceBlocks = await transaction.maintenanceBlock.findMany({
          where: { venueId, bookingDate },
          select: { courtNumber: true, startTime: true, endTime: true },
        });
        if (
          overlapsMaintenance(
            start,
            start + duration * 60,
            courtNumber,
            maintenanceBlocks,
          )
        ) {
          throw new Error("This court is unavailable for maintenance during that time.");
        }

        if (paymentMethod === "CASH") {
          const booking = await transaction.booking.create({
            data: {
              userId: storedUser.id,
              venueId,
              bookingDate,
              startTime,
              duration,
              courtNumber,
              amount,
              status: "CONFIRMED",
              paymentMethod: "CASH",
              cashPaymentStatus: "DUE",
              loyaltyEligible: true,
            },
            select: { id: true, status: true, amount: true },
          });
          return {
            type: "CASH" as const,
            booking,
          };
        }

        if (paymentMethod === "REWARD") {
          const reward = await transaction.loyaltyReward.findFirst({
            where: {
              userId: storedUser.id,
              venueId,
              status: "AVAILABLE",
            },
            orderBy: { createdAt: "asc" },
            select: { id: true },
          });
          if (!reward) {
            throw new Error("No free-hour reward is available for this venue.");
          }

          const booking = await transaction.booking.create({
            data: {
              userId: storedUser.id,
              venueId,
              bookingDate,
              startTime,
              duration: 1,
              courtNumber,
              amount,
              status: "CONFIRMED",
              paymentMethod: "REWARD",
            },
            select: { id: true, status: true, amount: true },
          });
          const redeemed = await transaction.loyaltyReward.updateMany({
            where: { id: reward.id, status: "AVAILABLE" },
            data: {
              status: "REDEEMED",
              redeemedByBookingId: booking.id,
              redeemedAt: new Date(),
            },
          });
          if (redeemed.count !== 1) {
            throw new Error("This reward was just redeemed. Refresh and try again.");
          }
          return {
            type: "REWARD" as const,
            booking,
          };
        }

        if (!checkout || !transactionUuid) {
          throw new Error("Could not prepare the eSewa checkout.");
        }

        const bookingCheckout = await transaction.bookingCheckout.create({
          data: {
            userId: storedUser.id,
            venueId,
            bookingDate,
            startTime,
            duration,
            courtNumber,
            amount,
            transactionUuid,
            productCode: checkout.fields.product_code,
            expiresAt,
          },
          select: { id: true },
        });
        return {
          type: "ESEWA" as const,
          checkoutId: bookingCheckout.id,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    revalidatePath("/player/bookings");
    revalidatePath("/player");
    revalidatePath("/player/payments");
    revalidatePath("/owner/booking-desk");
    if (result.type === "CASH" || result.type === "REWARD") {
      return {
        type: result.type,
        booking: {
          ...result.booking,
          amount: Number(result.booking.amount),
        },
      };
    }
    if (!checkout) {
      throw new Error("Could not prepare the eSewa checkout.");
    }
    return { ...result, checkout };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      throw new Error("This court and time were just booked. Please choose another slot.");
    }
    throw error;
  }
}

export async function chooseCashPayment(bookingId: string) {
  const user = await requirePlayerUser();
  if (typeof bookingId !== "string" || !bookingId.trim()) {
    throw new Error("Choose a valid booking.");
  }

  const player = await ensurePlayerAccount(user);
  try {
    await prisma.$transaction(
      async (transaction) => {
        const booking = await transaction.booking.findFirst({
          where: { id: bookingId, userId: player.id },
          select: {
            id: true,
            status: true,
            paymentMethod: true,
            cashPaymentStatus: true,
          },
        });
        if (!booking) throw new Error("Booking not found.");
        if (
          booking.status === "CONFIRMED" &&
          booking.paymentMethod === "CASH" &&
          booking.cashPaymentStatus === "DUE"
        ) {
          return;
        }
        if (booking.status !== "PENDING") {
          throw new Error("Only pending bookings can be changed to cash payment.");
        }

        const inFlightAttempt = await transaction.paymentAttempt.findFirst({
          where: { bookingId: booking.id, status: "INITIATED" },
          select: { id: true },
        });
        if (inFlightAttempt) {
          throw new Error(
            "Check the eSewa payment status before choosing cash payment.",
          );
        }
        const completedAttempt = await transaction.paymentAttempt.findFirst({
          where: { bookingId: booking.id, status: "COMPLETE" },
          select: { id: true },
        });
        if (completedAttempt) {
          throw new Error("This booking has already been paid online.");
        }

        const updated = await transaction.booking.updateMany({
          where: {
            id: booking.id,
            userId: player.id,
            status: "PENDING",
          },
          data: {
            status: "CONFIRMED",
            paymentMethod: "CASH",
            cashPaymentStatus: "DUE",
            cashCollectedAt: null,
            cashCollectedByClerkId: null,
          },
        });
        if (updated.count !== 1) {
          throw new Error(
            "This booking changed while choosing cash payment. Refresh and try again.",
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
        "The booking payment changed while choosing cash. Refresh and check its status.",
      );
    }
    throw error;
  }

  revalidatePath("/player/bookings");
  revalidatePath("/player");
  revalidatePath("/player/payments");
  revalidatePath("/player/match-pool");
  revalidatePath("/owner");
  revalidatePath("/owner/booking-desk");
  revalidatePath("/owner/revenue-analytics");
}

export async function cancelPlayerBooking(bookingId: string) {
  const user = await requirePlayerUser();
  if (typeof bookingId !== "string" || !bookingId.trim()) {
    throw new Error("Choose a valid booking.");
  }

  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, user: { clerkId: user.id } },
    select: {
      id: true,
      userId: true,
      bookingDate: true,
      startTime: true,
      status: true,
    },
  });
  if (!booking) throw new Error("Booking not found.");
  if (booking.status === "CANCELLED") return;
  if (booking.status !== "PENDING" && booking.status !== "CONFIRMED") {
    throw new Error("This booking can no longer be cancelled.");
  }

  const now = nepalNow();
  const start = parseTime(booking.startTime);
  if (start === null) throw new Error("The stored booking time is invalid.");
  if (booking.bookingDate < now.date || (booking.bookingDate === now.date && start <= now.minutes)) {
    throw new Error("Bookings that have already started can no longer be cancelled.");
  }

  let updatedCount = 0;
  try {
    const updated = await prisma.$transaction(async (transaction) => {
      const completedPayment = await transaction.paymentAttempt.findFirst({
        where: { bookingId: booking.id, status: "COMPLETE" },
        select: { id: true },
      });
      if (completedPayment) {
        throw new Error(
          "This booking has been paid online. Contact the venue to arrange cancellation; MatchPoint does not process refunds yet.",
        );
      }
      const currentBooking = await transaction.booking.findUnique({
        where: { id: booking.id },
        select: { cashPaymentStatus: true, paymentMethod: true },
      });
      if (currentBooking?.cashPaymentStatus === "PAID") {
        throw new Error(
          "This booking has a cash payment recorded. Contact the venue to arrange cancellation or a refund.",
        );
      }

      const result = await transaction.booking.updateMany({
        where: { id: booking.id, userId: booking.userId, status: booking.status },
        data: { status: "CANCELLED" },
      });
      if (result.count === 1) {
        await transaction.openMatch.deleteMany({
          where: { bookingId: booking.id },
        });
        if (currentBooking?.paymentMethod === "REWARD") {
          await restoreRewardForCancelledBooking(transaction, booking.id);
        }
      }
      return result;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    updatedCount = updated.count;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new Error(
        "This booking changed while you were cancelling it. Refresh and try again.",
      );
    }
    throw error;
  }
  if (updatedCount !== 1) {
    throw new Error("This booking changed while you were cancelling it. Refresh and try again.");
  }

  revalidatePath("/player/bookings");
  revalidatePath("/player");
  revalidatePath("/player/payments");
  revalidatePath("/player/match-pool");
  revalidatePath("/owner/booking-desk");
}

export async function deletePlayerBooking(bookingId: string) {
  const user = await requirePlayerUser();
  if (typeof bookingId !== "string" || !bookingId.trim()) {
    throw new Error("Choose a valid booking.");
  }

  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, user: { clerkId: user.id } },
    select: {
      id: true,
      userId: true,
      bookingDate: true,
      startTime: true,
      duration: true,
      status: true,
      paymentMethod: true,
      cashPaymentStatus: true,
    },
  });
  if (!booking) throw new Error("Booking not found.");
  const isCancelled = booking.status === "CANCELLED";
  if (!isCancelled && booking.paymentMethod === "CASH") {
    throw new Error("Cash bookings must be cancelled before their history can be deleted.");
  }
  if (booking.cashPaymentStatus === "PAID") {
    throw new Error("Bookings with a recorded cash payment cannot be deleted.");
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

  if (isCancelled) {
    await assertBookingPaymentAttemptsFailed(booking.id);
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
            throw new Error("Bookings with a recorded cash payment cannot be deleted.");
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
            userId: booking.userId,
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

  revalidatePath("/player/bookings");
  revalidatePath("/player");
  revalidatePath("/player/payments");
  revalidatePath("/player/match-pool");
  revalidatePath("/owner/booking-desk");
}
