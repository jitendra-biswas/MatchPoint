"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import {
  checkEsewaBookingPayment,
  startEsewaPayment,
} from "./payment-actions";
import { ESEWA_ADVANCE_PERCENT } from "@/lib/payment-constants";

export default function EsewaPaymentButton({
  bookingId,
  checking,
  className,
}: {
  bookingId: string;
  checking: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const submitCheckout = async () => {
    setBusy(true);
    try {
      const result = await startEsewaPayment(bookingId);
      if (result.status === "COMPLETE") {
        toast.success("eSewa payment verified and booking confirmed.");
        router.refresh();
        return;
      }

      const form = document.createElement("form");
      form.method = "POST";
      form.action = result.checkout.actionUrl;
      form.hidden = true;
      for (const [name, value] of Object.entries(result.checkout.fields)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        input.value = value;
        form.appendChild(input);
      }
      document.body.appendChild(form);
      form.submit();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start eSewa payment.");
      setBusy(false);
    }
  };

  const verifyPayment = async () => {
    setBusy(true);
    try {
      const result = await checkEsewaBookingPayment(bookingId);
      if (result.status === "COMPLETE") {
        toast.success("eSewa payment verified and booking confirmed.");
        router.refresh();
      } else if (result.status === "FAILED") {
        toast.error("The payment was not completed. You can try again.");
        router.refresh();
      } else if (result.status === "BOOKING_INACTIVE") {
        toast.error("Payment completed, but this booking is no longer active. Contact support.");
        router.refresh();
      } else if (result.status === "NO_ATTEMPT") {
        toast.error("No eSewa payment attempt was found.");
      } else {
        toast.info("eSewa is still processing the payment. Check again shortly.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not verify the payment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={checking ? verifyPayment : submitCheckout}
      className={className}
    >
      {busy
        ? checking
          ? "Checking..."
          : "Connecting..."
        : checking
          ? "Check payment status"
          : `Pay ${ESEWA_ADVANCE_PERCENT}% advance with eSewa`}
    </button>
  );
}
