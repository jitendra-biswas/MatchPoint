import { Prisma } from "@/app/generated/prisma/client";

const MAX_NPR_AMOUNT = new Prisma.Decimal("9999999999.99");

export function parseNprAmount(value: unknown) {
  const text =
    typeof value === "number" && Number.isFinite(value)
      ? String(value)
      : typeof value === "string"
        ? value.trim()
        : "";
  if (!/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(text)) return null;

  const amount = new Prisma.Decimal(text);
  return amount.lessThanOrEqualTo(MAX_NPR_AMOUNT) ? amount : null;
}

export function multiplyNprAmount(
  amount: Prisma.Decimal,
  multiplier: number,
) {
  if (!Number.isSafeInteger(multiplier) || multiplier < 0) {
    throw new Error("The amount multiplier must be a non-negative integer.");
  }
  const total = amount.mul(multiplier);
  if (total.greaterThan(MAX_NPR_AMOUNT)) {
    throw new Error("The calculated amount exceeds the supported NPR limit.");
  }
  return total;
}

export function nprAmountToNumber(value: number | string | { toString(): string }) {
  const amount = Number(value.toString());
  if (!Number.isFinite(amount)) {
    throw new Error("Stored monetary amount is invalid.");
  }
  return amount;
}
