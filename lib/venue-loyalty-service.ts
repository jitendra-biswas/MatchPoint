import "server-only";

import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  getVenueLoyaltyProgress,
  isLoyaltyRewardMilestone,
} from "@/lib/loyalty";

function qualifyingPaidBookingWhere(userId: string, venueId: string) {
  return {
    userId,
    venueId,
    loyaltyEligible: true,
    status: "CONFIRMED" as const,
    OR: [
      {
        paymentMethod: "ESEWA" as const,
        paymentAttempts: { some: { status: "COMPLETE" as const } },
        OR: [
          { cashPaymentStatus: null },
          { cashPaymentStatus: "PAID" as const },
        ],
      },
      {
        paymentMethod: "CASH" as const,
        cashPaymentStatus: "PAID" as const,
      },
    ],
  };
}

export async function getPlayerVenueLoyaltyProgress(
  userId: string,
  venueId: string,
) {
  const where = qualifyingPaidBookingWhere(userId, venueId);
  const [paidBookingCount, availableRewards] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.loyaltyReward.count({
      where: { userId, venueId, status: "AVAILABLE" },
    }),
  ]);
  return getVenueLoyaltyProgress(paidBookingCount, availableRewards);
}

export async function grantLoyaltyRewardForBooking(
  transaction: Prisma.TransactionClient,
  bookingId: string,
) {
  const booking = await transaction.booking.findUnique({
    where: { id: bookingId },
    include: {
      user: { select: { clerkId: true } },
      paymentAttempts: {
        where: { status: "COMPLETE" },
        select: { id: true },
      },
    },
  });
  if (
    !booking ||
    !booking.loyaltyEligible ||
    booking.status !== "CONFIRMED" ||
    booking.user.clerkId.startsWith("walkin:")
  ) {
    return false;
  }

  const isPaid =
    (booking.paymentMethod === "ESEWA" &&
      booking.paymentAttempts.length > 0 &&
      (booking.cashPaymentStatus === null ||
        booking.cashPaymentStatus === "PAID")) ||
    (booking.paymentMethod === "CASH" &&
      booking.cashPaymentStatus === "PAID");
  if (!isPaid) return false;

  const existingReward = await transaction.loyaltyReward.findUnique({
    where: { earnedFromBookingId: booking.id },
    select: { id: true },
  });
  if (existingReward) return false;

  const paidBookingCount = await transaction.booking.count({
    where: qualifyingPaidBookingWhere(booking.userId, booking.venueId),
  });
  if (!isLoyaltyRewardMilestone(paidBookingCount)) {
    return false;
  }

  await transaction.loyaltyReward.create({
    data: {
      userId: booking.userId,
      venueId: booking.venueId,
      earnedFromBookingId: booking.id,
    },
  });
  return true;
}

export async function restoreRewardForCancelledBooking(
  transaction: Prisma.TransactionClient,
  bookingId: string,
) {
  await transaction.loyaltyReward.updateMany({
    where: {
      redeemedByBookingId: bookingId,
      status: "REDEEMED",
    },
    data: {
      status: "AVAILABLE",
      redeemedByBookingId: null,
      redeemedAt: null,
    },
  });
}
