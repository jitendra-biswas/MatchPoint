import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

const ESEWA_CHECKOUT_URL = "https://rc-epay.esewa.com.np/api/epay/main/v2/form";
const ESEWA_STATUS_URL = "https://rc.esewa.com.np/api/epay/transaction/status/";
export const ESEWA_SESSION_DURATION_MS = 15 * 60 * 1000;

export interface EsewaCheckout {
  actionUrl: string;
  fields: Record<string, string>;
}

export interface EsewaCallbackData {
  transaction_uuid: string;
  product_code: string;
  total_amount: string;
  status: string;
}

export type EsewaStatus =
  | { status: "COMPLETE"; referenceId: string }
  | { status: "FAILED" }
  | { status: "PENDING" };

function getEsewaConfig() {
  const productCode = process.env.ESEWA_PRODUCT_CODE?.trim();
  const secretKey = process.env.ESEWA_SECRET_KEY?.trim();
  const appUrlValue = process.env.APP_URL?.trim();

  if (!productCode || !secretKey || !appUrlValue) {
    throw new Error(
      "eSewa is not configured. Set ESEWA_PRODUCT_CODE, ESEWA_SECRET_KEY, and APP_URL.",
    );
  }
  if (productCode !== "EPAYTEST") {
    throw new Error(
      "The eSewa sandbox requires ESEWA_PRODUCT_CODE=EPAYTEST.",
    );
  }

  let appUrl: URL;
  try {
    appUrl = new URL(appUrlValue);
  } catch {
    throw new Error("APP_URL must be an absolute URL.");
  }

  const isLocalHttp =
    appUrl.protocol === "http:" &&
    (appUrl.hostname === "localhost" || appUrl.hostname === "127.0.0.1");
  if (
    (appUrl.protocol !== "https:" && !isLocalHttp) ||
    appUrl.pathname !== "/" ||
    appUrl.username ||
    appUrl.password ||
    appUrl.search ||
    appUrl.hash
  ) {
    throw new Error(
      "APP_URL must be an HTTPS origin, except for localhost development.",
    );
  }

  return {
    productCode,
    secretKey,
    appOrigin: appUrl.origin,
  };
}

function sign(message: string, secretKey: string) {
  return createHmac("sha256", secretKey).update(message).digest("base64");
}

function formatAmount(value: number | string | { toString(): string }) {
  const amount = Number(value.toString());
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("This booking has an invalid payment amount.");
  }
  return amount.toFixed(2);
}

export function createEsewaCheckout(
  amount: number | string | { toString(): string },
  transactionUuid: string,
): EsewaCheckout {
  const { productCode, secretKey, appOrigin } = getEsewaConfig();
  const amountText = formatAmount(amount);
  const fields: Record<string, string> = {
    amount: amountText,
    tax_amount: "0",
    total_amount: amountText,
    transaction_uuid: transactionUuid,
    product_code: productCode,
    product_service_charge: "0",
    product_delivery_charge: "0",
    success_url: `${appOrigin}/api/payments/esewa/return`,
    failure_url: `${appOrigin}/api/payments/esewa/return?outcome=failure&transaction_uuid=${encodeURIComponent(transactionUuid)}`,
    signed_field_names: "total_amount,transaction_uuid,product_code",
  };
  fields.signature = sign(
    `total_amount=${fields.total_amount},transaction_uuid=${transactionUuid},product_code=${productCode}`,
    secretKey,
  );
  return { actionUrl: ESEWA_CHECKOUT_URL, fields };
}

export function getPlayerPaymentReturnUrl(status: string, checkoutId?: string) {
  const { appOrigin } = getEsewaConfig();
  const url = new URL("/player/bookings", appOrigin);
  url.searchParams.set("payment", status);
  if (checkoutId) url.searchParams.set("checkoutId", checkoutId);
  return url.toString();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasValidCallbackSignature(
  payload: Record<string, unknown>,
  secretKey: string,
) {
  const namesValue = payload.signed_field_names;
  const signatureValue = payload.signature;
  if (typeof namesValue !== "string" || typeof signatureValue !== "string") {
    return false;
  }

  const names = namesValue.split(",");
  const requiredNames = [
    "transaction_code",
    "status",
    "total_amount",
    "transaction_uuid",
    "product_code",
    "signed_field_names",
  ];
  if (
    names.length !== requiredNames.length ||
    new Set(names).size !== names.length ||
    requiredNames.some((name) => !names.includes(name)) ||
    names.some((name) => typeof payload[name] !== "string")
  ) {
    return false;
  }

  const message = names
    .map((name) => `${name}=${String(payload[name])}`)
    .join(",");
  const expected = Buffer.from(sign(message, secretKey), "base64");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(signatureValue)) return false;
  const received = Buffer.from(signatureValue, "base64");
  return (
    expected.length === received.length &&
    timingSafeEqual(expected, received)
  );
}

export function parseEsewaCallbackData(encoded: string | null) {
  if (!encoded || encoded.length > 10_000) return null;
  encoded = encoded.replaceAll(" ", "+");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return null;

  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
  } catch {
    return null;
  }
  if (!isRecord(payload)) return null;

  const { productCode, secretKey } = getEsewaConfig();
  if (
    !hasValidCallbackSignature(payload, secretKey) ||
    typeof payload.transaction_uuid !== "string" ||
    typeof payload.product_code !== "string" ||
    typeof payload.total_amount !== "string" ||
    typeof payload.status !== "string" ||
    payload.product_code !== productCode
  ) {
    return null;
  }

  return {
    transaction_uuid: payload.transaction_uuid,
    product_code: payload.product_code,
    total_amount: payload.total_amount,
    status: payload.status,
  } satisfies EsewaCallbackData;
}

function normalizeAmount(value: unknown) {
  const amount =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value.replaceAll(",", ""))
        : Number.NaN;
  return Number.isFinite(amount) ? amount.toFixed(2) : null;
}

export async function checkEsewaTransaction(attempt: {
  transactionUuid: string;
  productCode: string;
  amount: number | string | { toString(): string };
  createdAt: Date;
}): Promise<EsewaStatus> {
  getEsewaConfig();
  const url = new URL(ESEWA_STATUS_URL);
  url.searchParams.set("product_code", attempt.productCode);
  url.searchParams.set("total_amount", formatAmount(attempt.amount));
  url.searchParams.set("transaction_uuid", attempt.transactionUuid);

  let response: Response;
  try {
    response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new Error("Could not reach eSewa to verify this payment. Try again.");
  }
  if (!response.ok) {
    throw new Error("eSewa could not verify this payment. Try again.");
  }

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error("eSewa returned an invalid payment verification response.");
  }
  if (!isRecord(result) || typeof result.status !== "string") {
    throw new Error("eSewa returned an invalid payment verification response.");
  }
  if (
    result.transaction_uuid !== attempt.transactionUuid ||
    result.product_code !== attempt.productCode ||
    normalizeAmount(result.total_amount) !== formatAmount(attempt.amount)
  ) {
    throw new Error("The eSewa payment details do not match this booking.");
  }

  if (result.status === "COMPLETE") {
    if (typeof result.ref_id !== "string" || !result.ref_id) {
      throw new Error("eSewa did not return a transaction reference.");
    }
    return { status: "COMPLETE", referenceId: result.ref_id };
  }
  if (result.status === "CANCELED" || result.status === "CANCELLED") {
    return { status: "FAILED" };
  }
  if (result.status === "NOT_FOUND") {
    return Date.now() - attempt.createdAt.getTime() >= ESEWA_SESSION_DURATION_MS
      ? { status: "FAILED" }
      : { status: "PENDING" };
  }
  if (result.status === "PENDING" || result.status === "AMBIGUOUS") {
    return { status: "PENDING" };
  }

  throw new Error(`eSewa returned an unsupported payment status: ${result.status}.`);
}
