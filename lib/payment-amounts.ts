import { Prisma } from "@/app/generated/prisma/client";
import { ESEWA_ADVANCE_PERCENT } from "./payment-constants";

export function calculateEsewaAdvance(total: Prisma.Decimal) {
  const advance = total
    .mul(ESEWA_ADVANCE_PERCENT)
    .div(100)
    .toDecimalPlaces(2);
  return advance.greaterThan(0) ? advance : total;
}

export function calculateEsewaCharge(
  total: Prisma.Decimal,
  paymentOption: "ADVANCE" | "FULL",
) {
  return paymentOption === "FULL" ? total : calculateEsewaAdvance(total);
}

export function sumCompletedEsewaPayments(
  attempts: { amount: Prisma.Decimal; status: string }[],
) {
  return attempts.reduce(
    (total, attempt) =>
      attempt.status === "COMPLETE" ? total.plus(attempt.amount) : total,
    new Prisma.Decimal(0),
  );
}

export function calculateCashBalance(
  bookingAmount: Prisma.Decimal,
  completedEsewaAmount: Prisma.Decimal,
) {
  const balance = bookingAmount.minus(completedEsewaAmount);
  return balance.greaterThan(0) ? balance : new Prisma.Decimal(0);
}
