import "server-only";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/app/generated/prisma/client";
import { checkEsewaTransaction } from "@/lib/esewa-payment";
import { prisma } from "@/lib/prisma";
import {
  nepalNow,
  overlapsMaintenance,
  parseTime,
  parseVenueTiming,
  isWithinOperatingHours,
  overlapsBookingInterval,
} from "@/lib/booking-time";
import { grantLoyaltyRewardForBooking } from "@/lib/venue-loyalty-service";
import { calculateCashBalance } from "@/lib/payment-amounts";

export type PaymentCheckResult =
  | { status: "COMPLETE" }
  | { status: "FAILED" }
  | { status: "PENDING" }
  | { status: "BOOKING_INACTIVE" };

function revalidateBookingPages() {
  revalidatePath("/player/bookings");
  revalidatePath("/player");
  revalidatePath("/player/payments");
  revalidatePath("/owner");
  revalidatePath("/owner/booking-desk");
  revalidatePath("/owner/revenue-analytics");
  revalidatePath("/admin/bookings");
  revalidatePath("/admin/payments");
  revalidatePath("/admin/analytics");
}

async function getCurrentAttemptResult(
  paymentAttemptId: string,
): Promise<PaymentCheckResult> {
  const attempt = await prisma.paymentAttempt.findUnique({
    where: { id: paymentAttemptId },
    include: { booking: { select: { status: true } } },
  });
  if (!attempt) throw new Error("Payment attempt not found.");
  if (attempt.status === "COMPLETE") {
    return {
      status:
        attempt.booking.status === "CONFIRMED" ? "COMPLETE" : "BOOKING_INACTIVE",
    };
  }
  if (attempt.status === "FAILED") return { status: "FAILED" };
  return { status: "PENDING" };
}

export async function verifyEsewaPaymentAttempt(
  paymentAttemptId: string,
): Promise<PaymentCheckResult> {
  const attempt = await prisma.paymentAttempt.findUnique({
    where: { id: paymentAttemptId },
    include: { booking: { select: { id: true, status: true } } },
  });
  if (!attempt) throw new Error("Payment attempt not found.");
  if (attempt.status === "COMPLETE") {
    return {
      status:
        attempt.booking.status === "CONFIRMED" ? "COMPLETE" : "BOOKING_INACTIVE",
    };
  }
  if (attempt.status === "FAILED") return { status: "FAILED" };

  const gatewayStatus = await checkEsewaTransaction(attempt);
  if (gatewayStatus.status === "PENDING") {
    const updated = await prisma.paymentAttempt.updateMany({
      where: { id: attempt.id, status: "INITIATED" },
      data: { lastCheckedAt: new Date() },
    });
    if (updated.count === 0) {
      return getCurrentAttemptResult(attempt.id);
    }
    return { status: "PENDING" };
  }

  if (gatewayStatus.status === "FAILED") {
    const updated = await prisma.paymentAttempt.updateMany({
      where: { id: attempt.id, status: "INITIATED" },
      data: { status: "FAILED", lastCheckedAt: new Date() },
    });
    if (updated.count === 0) {
      return getCurrentAttemptResult(attempt.id);
    }
    revalidateBookingPages();
    return { status: "FAILED" };
  }

  let result: "COMPLETE" | "FAILED" | "BOOKING_INACTIVE";
  try {
    result = await prisma.$transaction(
      async (transaction) => {
        const currentAttempt = await transaction.paymentAttempt.findUnique({
          where: { id: attempt.id },
          include: { booking: { select: { id: true, status: true, amount: true } } },
        });
        if (!currentAttempt) throw new Error("Payment attempt not found.");
        if (currentAttempt.status === "COMPLETE") {
          return currentAttempt.booking.status === "CONFIRMED"
            ? ("COMPLETE" as const)
            : ("BOOKING_INACTIVE" as const);
        }
        if (currentAttempt.status === "FAILED") return "FAILED" as const;

        if (currentAttempt.booking.status !== "PENDING") {
          await transaction.paymentAttempt.update({
            where: { id: currentAttempt.id },
            data: {
              status: "COMPLETE",
              referenceId: gatewayStatus.referenceId,
              lastCheckedAt: new Date(),
            },
          });
          return "BOOKING_INACTIVE" as const;
        }

        const bookingUpdate = await transaction.booking.updateMany({
          where: { id: currentAttempt.booking.id, status: "PENDING" },
          data: {
            status: "CONFIRMED",
            paymentMethod: "ESEWA",
            cashPaymentStatus: calculateCashBalance(
              currentAttempt.booking.amount,
              currentAttempt.amount,
            ).greaterThan(0)
              ? "DUE"
              : null,
            cashCollectedAt: null,
            cashCollectedByClerkId: null,
          },
        });
        if (bookingUpdate.count !== 1) {
          throw new Error("The booking changed while payment was being verified.");
        }

        const paymentUpdate = await transaction.paymentAttempt.updateMany({
          where: { id: currentAttempt.id, status: "INITIATED" },
          data: {
            status: "COMPLETE",
            referenceId: gatewayStatus.referenceId,
            lastCheckedAt: new Date(),
          },
        });
        if (paymentUpdate.count !== 1) {
          throw new Error("The payment attempt changed while being verified.");
        }
        await grantLoyaltyRewardForBooking(
          transaction,
          currentAttempt.booking.id,
        );
        return "COMPLETE" as const;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      const currentAttempt = await prisma.paymentAttempt.findUnique({
        where: { id: attempt.id },
        include: { booking: { select: { status: true } } },
      });
      if (currentAttempt?.status === "COMPLETE") {
        const completedStatus =
          currentAttempt.booking.status === "CONFIRMED"
            ? "COMPLETE"
            : "BOOKING_INACTIVE";
        revalidateBookingPages();
        return { status: completedStatus };
      }
    }
    throw error;
  }

  if (result === "COMPLETE" || result === "BOOKING_INACTIVE") {
    revalidateBookingPages();
  }
  return { status: result };
}

async function getCurrentCheckoutResult(
  checkoutId: string,
): Promise<PaymentCheckResult> {
  const checkout = await prisma.bookingCheckout.findUnique({
    where: { id: checkoutId },
    include: { booking: { select: { status: true } } },
  });
  if (!checkout) throw new Error("Payment checkout not found.");
  if (checkout.status === "COMPLETE") {
    return {
      status:
        checkout.booking?.status === "CONFIRMED"
          ? "COMPLETE"
          : "BOOKING_INACTIVE",
    };
  }
  if (checkout.status === "FAILED") return { status: "FAILED" };
  if (checkout.status === "BOOKING_INACTIVE") {
    return { status: "BOOKING_INACTIVE" };
  }
  return { status: "PENDING" };
}

export async function verifyEsewaCheckout(
  checkoutId: string,
): Promise<PaymentCheckResult> {
  const checkout = await prisma.bookingCheckout.findUnique({
    where: { id: checkoutId },
    include: { booking: { select: { status: true } } },
  });
  if (!checkout) throw new Error("Payment checkout not found.");
  if (checkout.status !== "PENDING") {
    return getCurrentCheckoutResult(checkout.id);
  }

  const gatewayStatus = await checkEsewaTransaction(checkout);
  if (gatewayStatus.status === "PENDING") {
    const updated = await prisma.bookingCheckout.updateMany({
      where: { id: checkout.id, status: "PENDING" },
      data: { lastCheckedAt: new Date() },
    });
    if (updated.count === 0) return getCurrentCheckoutResult(checkout.id);
    return { status: "PENDING" };
  }

  if (gatewayStatus.status === "FAILED") {
    const updated = await prisma.bookingCheckout.updateMany({
      where: { id: checkout.id, status: "PENDING" },
      data: { status: "FAILED", lastCheckedAt: new Date() },
    });
    if (updated.count === 0) return getCurrentCheckoutResult(checkout.id);
    revalidateBookingPages();
    return { status: "FAILED" };
  }

  let result: "COMPLETE" | "BOOKING_INACTIVE" | "FAILED";
  try {
    result = await prisma.$transaction(
      async (transaction) => {
        const currentCheckout = await transaction.bookingCheckout.findUnique({
          where: { id: checkout.id },
          include: { booking: { select: { status: true } } },
        });
        if (!currentCheckout) throw new Error("Payment checkout not found.");
        if (currentCheckout.status === "COMPLETE") {
          return currentCheckout.booking?.status === "CONFIRMED"
            ? ("COMPLETE" as const)
            : ("BOOKING_INACTIVE" as const);
        }
        if (currentCheckout.status === "FAILED") return "FAILED" as const;
        if (currentCheckout.status === "BOOKING_INACTIVE") {
          return "BOOKING_INACTIVE" as const;
        }

        const now = nepalNow();
        const start = parseTime(currentCheckout.startTime);
        const end = start === null ? null : start + currentCheckout.duration * 60;
        const today = new Date(`${now.date}T00:00:00.000Z`);
        const bookingDay = new Date(
          `${currentCheckout.bookingDate}T00:00:00.000Z`,
        );
        const daysAhead =
          (bookingDay.getTime() - today.getTime()) / 86_400_000;
        const venue = await transaction.venue.findFirst({
          where: {
            id: currentCheckout.venueId,
            verificationStatus: "APPROVED",
            isArchived: false,
          },
          select: {
            availableCourts: true,
            timing: true,
          },
        });
        const hours = venue ? parseVenueTiming(venue.timing) : null;
        const timeIsValid =
          start !== null &&
          end !== null &&
          !!hours &&
          isWithinOperatingHours(start, end, hours);
        const stillFuture =
          currentCheckout.bookingDate > now.date ||
          (currentCheckout.bookingDate === now.date &&
            start !== null &&
            start > now.minutes);
        let slotUnavailable =
          !venue ||
          currentCheckout.courtNumber > (venue?.availableCourts ?? 0) ||
          !timeIsValid ||
          !stillFuture ||
          daysAhead < 0 ||
          daysAhead > 7;

        if (!slotUnavailable && start !== null && end !== null) {
          const [existingBookings, activeCheckouts, maintenanceBlocks] =
            await Promise.all([
              transaction.booking.findMany({
                where: {
                  venueId: currentCheckout.venueId,
                  bookingDate: currentCheckout.bookingDate,
                  courtNumber: currentCheckout.courtNumber,
                  status: { in: ["PENDING", "CONFIRMED"] },
                },
                select: { startTime: true, duration: true },
              }),
              transaction.bookingCheckout.findMany({
                where: {
                  venueId: currentCheckout.venueId,
                  bookingDate: currentCheckout.bookingDate,
                  courtNumber: currentCheckout.courtNumber,
                  id: { not: currentCheckout.id },
                  status: "PENDING",
                  expiresAt: { gt: new Date() },
                },
                select: { startTime: true, duration: true },
              }),
              transaction.maintenanceBlock.findMany({
                where: {
                  venueId: currentCheckout.venueId,
                  bookingDate: currentCheckout.bookingDate,
                },
                select: { courtNumber: true, startTime: true, endTime: true },
              }),
            ]);
          const overlapsBooking = existingBookings.some((booking) =>
            overlapsBookingInterval(start, end, booking),
          );
          const overlapsCheckout = activeCheckouts.some((activeCheckout) =>
            overlapsBookingInterval(start, end, activeCheckout),
          );
          slotUnavailable =
            overlapsBooking ||
            overlapsCheckout ||
            overlapsMaintenance(
              start,
              end,
              currentCheckout.courtNumber,
              maintenanceBlocks,
            );
        }

        const checkedAt = new Date();
        if (slotUnavailable) {
          await transaction.bookingCheckout.update({
            where: { id: currentCheckout.id },
            data: {
              status: "BOOKING_INACTIVE",
              referenceId: gatewayStatus.referenceId,
              lastCheckedAt: checkedAt,
            },
          });
          return "BOOKING_INACTIVE" as const;
        }

        const booking = await transaction.booking.create({
          data: {
            userId: currentCheckout.userId,
            venueId: currentCheckout.venueId,
            bookingDate: currentCheckout.bookingDate,
            startTime: currentCheckout.startTime,
            duration: currentCheckout.duration,
            courtNumber: currentCheckout.courtNumber,
            amount: currentCheckout.bookingAmount,
            status: "CONFIRMED",
            paymentMethod: "ESEWA",
            cashPaymentStatus: calculateCashBalance(
              currentCheckout.bookingAmount,
              currentCheckout.amount,
            ).greaterThan(0)
              ? "DUE"
              : null,
            loyaltyEligible: true,
          },
          select: { id: true },
        });
        await transaction.paymentAttempt.create({
          data: {
            bookingId: booking.id,
            transactionUuid: currentCheckout.transactionUuid,
            productCode: currentCheckout.productCode,
            amount: currentCheckout.amount.toFixed(2),
            status: "COMPLETE",
            referenceId: gatewayStatus.referenceId,
            lastCheckedAt: checkedAt,
          },
        });
        await transaction.bookingCheckout.update({
          where: { id: currentCheckout.id },
          data: {
            status: "COMPLETE",
            referenceId: gatewayStatus.referenceId,
            lastCheckedAt: checkedAt,
            bookingId: booking.id,
          },
        });
        await grantLoyaltyRewardForBooking(transaction, booking.id);
        return "COMPLETE" as const;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      const currentCheckout = await prisma.bookingCheckout.findUnique({
        where: { id: checkout.id },
        include: { booking: { select: { status: true } } },
      });
      if (currentCheckout?.status !== "PENDING") {
        revalidateBookingPages();
        return getCurrentCheckoutResult(checkout.id);
      }
    }
    throw error;
  }

  revalidateBookingPages();
  return { status: result };
}

export async function assertBookingPaymentAttemptsFailed(bookingId: string) {
  const attempts = await prisma.paymentAttempt.findMany({
    where: { bookingId },
    select: { id: true, status: true },
  });

  for (const attempt of attempts) {
    if (attempt.status === "COMPLETE") {
      throw new Error(
        "This booking has a completed eSewa payment and cannot be deleted.",
      );
    }
    if (attempt.status === "INITIATED") {
      const result = await verifyEsewaPaymentAttempt(attempt.id);
      if (result.status === "PENDING") {
        throw new Error(
          "eSewa is still processing this payment. Try deleting the history again after it has a final status.",
        );
      }
      if (result.status !== "FAILED") {
        throw new Error(
          "This booking has a completed eSewa payment and cannot be deleted.",
        );
      }
    }
  }

  const unresolvedAttempt = await prisma.paymentAttempt.findFirst({
    where: { bookingId, status: { in: ["INITIATED", "COMPLETE"] } },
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
}
