"use server";

import { currentUser } from "@clerk/nextjs/server";
import { randomUUID } from "node:crypto";
import { Prisma } from "@/app/generated/prisma/client";
import { ensurePlayerAccount } from "@/lib/player-account";
import {
  createEsewaCheckout,
} from "@/lib/esewa-payment";
import {
  type PaymentCheckResult,
  verifyEsewaPaymentAttempt,
} from "@/lib/esewa-payment-service";
import { prisma } from "@/lib/prisma";

export async function startEsewaPayment(bookingId: string) {
  const user = await currentUser();
  if (!user) throw new Error("Sign in before paying for a booking.");
  if (typeof bookingId !== "string" || !bookingId.trim()) {
    throw new Error("Choose a valid booking.");
  }

  const player = await ensurePlayerAccount(user);
  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, userId: player.id },
    select: { id: true, amount: true, status: true },
  });
  if (!booking) throw new Error("Booking not found.");
  if (booking.status === "CONFIRMED") {
    throw new Error("This booking is already confirmed.");
  }
  if (booking.status !== "PENDING") {
    throw new Error("Only pending bookings can be paid.");
  }

  const latestAttempt = await prisma.paymentAttempt.findFirst({
    where: { bookingId: booking.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, status: true },
  });
  if (latestAttempt?.status === "INITIATED") {
    const result = await verifyEsewaPaymentAttempt(latestAttempt.id);
    if (result.status === "COMPLETE") return { status: "COMPLETE" as const };
    if (result.status === "BOOKING_INACTIVE") {
      throw new Error("This booking is no longer available for payment.");
    }
    if (result.status === "PENDING") {
      throw new Error(
        "The previous payment is still processing. Check its status before trying again.",
      );
    }
  }

  const transactionUuid = randomUUID();
  const checkout = createEsewaCheckout(booking.amount, transactionUuid);

  try {
    await prisma.$transaction(
      async (transaction) => {
        const stillPending = await transaction.booking.updateMany({
          where: {
            id: booking.id,
            userId: player.id,
            status: "PENDING",
          },
          data: { updatedAt: new Date() },
        });
        if (stillPending.count !== 1) {
          throw new Error("This booking is no longer available for payment.");
        }

        const inFlightAttempt = await transaction.paymentAttempt.findFirst({
          where: { bookingId: booking.id, status: "INITIATED" },
          select: { id: true },
        });
        if (inFlightAttempt) {
          throw new Error(
            "A payment is already processing for this booking. Check its status before retrying.",
          );
        }

        await transaction.paymentAttempt.create({
          data: {
            bookingId: booking.id,
            transactionUuid,
            productCode: checkout.fields.product_code,
            amount: booking.amount.toFixed(2),
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new Error(
        "The booking payment changed while being started. Refresh and try again.",
      );
    }
    throw error;
  }

  return { status: "READY" as const, checkout };
}

export async function checkEsewaBookingPayment(
  bookingId: string,
): Promise<PaymentCheckResult | { status: "NO_ATTEMPT" }> {
  const user = await currentUser();
  if (!user) throw new Error("Sign in to check your payment.");
  if (typeof bookingId !== "string" || !bookingId.trim()) {
    throw new Error("Choose a valid booking.");
  }

  const attempt = await prisma.paymentAttempt.findFirst({
    where: { bookingId, booking: { user: { clerkId: user.id } } },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (!attempt) return { status: "NO_ATTEMPT" };

  return verifyEsewaPaymentAttempt(attempt.id);
}
