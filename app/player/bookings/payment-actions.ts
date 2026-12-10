"use server";

import { randomUUID } from "node:crypto";
import { Prisma } from "@/app/generated/prisma/client";
import { ensurePlayerAccount } from "@/lib/player-account";
import { calculateEsewaAdvance } from "@/lib/payment-amounts";
import {
  createEsewaCheckout,
} from "@/lib/esewa-payment";
import {
  type PaymentCheckResult,
  verifyEsewaCheckout,
  verifyEsewaPaymentAttempt,
} from "@/lib/esewa-payment-service";
import { prisma } from "@/lib/prisma";
import { requirePlayerUser } from "@/lib/player-authorization";

export async function startEsewaPayment(bookingId: string) {
  const user = await requirePlayerUser();
  if (typeof bookingId !== "string" || !bookingId.trim()) {
    throw new Error("Choose a valid booking.");
  }

  const player = await ensurePlayerAccount(user);
  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, userId: player.id },
    select: { id: true, amount: true, status: true, paymentMethod: true },
  });
  if (!booking) throw new Error("Booking not found.");
  if (booking.status === "CONFIRMED") {
    throw new Error("This booking is already confirmed.");
  }
  if (booking.status !== "PENDING") {
    throw new Error("Only pending bookings can be paid.");
  }
  if (booking.paymentMethod === "CASH") {
    throw new Error("This booking is set to pay by cash at the venue.");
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
  const amount = calculateEsewaAdvance(booking.amount);
  const checkout = createEsewaCheckout(amount, transactionUuid);

  try {
    await prisma.$transaction(
      async (transaction) => {
        const stillPending = await transaction.booking.updateMany({
          where: {
            id: booking.id,
            userId: player.id,
            status: "PENDING",
            OR: [{ paymentMethod: null }, { paymentMethod: "ESEWA" }],
          },
          data: {
            updatedAt: new Date(),
            paymentMethod: "ESEWA",
            cashPaymentStatus: null,
            cashCollectedAt: null,
            cashCollectedByClerkId: null,
          },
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
            amount: amount.toFixed(2),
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
  const user = await requirePlayerUser();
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

export async function checkEsewaCheckout(
  checkoutId: string,
): Promise<PaymentCheckResult> {
  const user = await requirePlayerUser();
  if (typeof checkoutId !== "string" || !checkoutId.trim()) {
    throw new Error("Choose a valid payment checkout.");
  }

  const checkout = await prisma.bookingCheckout.findFirst({
    where: { id: checkoutId, user: { clerkId: user.id } },
    select: { id: true },
  });
  if (!checkout) throw new Error("Payment checkout not found.");

  return verifyEsewaCheckout(checkout.id);
}
