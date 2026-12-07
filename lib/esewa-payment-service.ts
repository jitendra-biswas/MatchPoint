import "server-only";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/app/generated/prisma/client";
import { checkEsewaTransaction } from "@/lib/esewa-payment";
import { prisma } from "@/lib/prisma";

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
          include: { booking: { select: { id: true, status: true } } },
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
          data: { status: "CONFIRMED" },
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
