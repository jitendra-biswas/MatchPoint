import { NextRequest } from "next/server";
import {
  getPlayerPaymentReturnUrl,
  parseEsewaCallbackData,
} from "@/lib/esewa-payment";
import {
  verifyEsewaCheckout,
  verifyEsewaPaymentAttempt,
} from "@/lib/esewa-payment-service";
import { prisma } from "@/lib/prisma";

function redirectToPaymentResult(status: string, checkoutId?: string) {
  return Response.redirect(
    getPlayerPaymentReturnUrl(status, checkoutId),
    303,
  );
}

export async function GET(request: NextRequest) {
  const callback = parseEsewaCallbackData(
    request.nextUrl.searchParams.get("data"),
  );
  const transactionUuid =
    callback?.transaction_uuid ??
    request.nextUrl.searchParams.get("transaction_uuid");

  if (
    !transactionUuid ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      transactionUuid,
    )
  ) {
    return redirectToPaymentResult("verification-pending");
  }

  const bookingCheckout = await prisma.bookingCheckout.findUnique({
    where: { transactionUuid },
    select: { id: true, productCode: true, amount: true },
  });
  if (bookingCheckout) {
    if (callback) {
      const callbackAmount = Number(
        callback.total_amount.replaceAll(",", ""),
      );
      if (
        callback.product_code !== bookingCheckout.productCode ||
        !Number.isFinite(callbackAmount) ||
        callbackAmount.toFixed(2) !== bookingCheckout.amount.toFixed(2)
      ) {
        return redirectToPaymentResult(
          "verification-pending",
          bookingCheckout.id,
        );
      }
    } else if (request.nextUrl.searchParams.get("outcome") !== "failure") {
      return redirectToPaymentResult(
        "verification-pending",
        bookingCheckout.id,
      );
    }

    try {
      const result = await verifyEsewaCheckout(bookingCheckout.id);
      if (result.status === "COMPLETE") {
        return redirectToPaymentResult("success");
      }
      if (result.status === "FAILED") {
        return redirectToPaymentResult("failed", bookingCheckout.id);
      }
      if (result.status === "BOOKING_INACTIVE") {
        return redirectToPaymentResult("booking-inactive");
      }
      return redirectToPaymentResult(
        "verification-pending",
        bookingCheckout.id,
      );
    } catch (error) {
      console.error("Could not verify an eSewa checkout return.", error);
      return redirectToPaymentResult(
        "verification-pending",
        bookingCheckout.id,
      );
    }
  }

  const attempt = await prisma.paymentAttempt.findUnique({
    where: { transactionUuid },
    select: { id: true, productCode: true, amount: true },
  });
  if (!attempt) return redirectToPaymentResult("verification-failed");

  if (callback) {
    const callbackAmount = Number(
      callback.total_amount.replaceAll(",", ""),
    );
    if (
      callback.product_code !== attempt.productCode ||
      !Number.isFinite(callbackAmount) ||
      callbackAmount.toFixed(2) !== attempt.amount.toFixed(2)
    ) {
      return redirectToPaymentResult("verification-pending");
    }
  } else if (request.nextUrl.searchParams.get("outcome") !== "failure") {
    return redirectToPaymentResult("verification-pending");
  }

  try {
    const result = await verifyEsewaPaymentAttempt(attempt.id);
    if (result.status === "COMPLETE") {
      return redirectToPaymentResult("success");
    }
    if (result.status === "FAILED") {
      return redirectToPaymentResult("failed");
    }
    if (result.status === "BOOKING_INACTIVE") {
      return redirectToPaymentResult("booking-inactive");
    }
    return redirectToPaymentResult("verification-pending");
  } catch (error) {
    console.error("Could not verify an eSewa return.", error);
    return redirectToPaymentResult("verification-pending");
  }
}
