"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { checkEsewaCheckout } from "./payment-actions";

export default function EsewaCheckoutStatusButton({
  checkoutId,
}: {
  checkoutId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const checkStatus = async () => {
    setBusy(true);
    try {
      const result = await checkEsewaCheckout(checkoutId);
      if (result.status === "COMPLETE") {
        toast.success("Payment verified and booking confirmed.");
        router.refresh();
      } else if (result.status === "FAILED") {
        toast.error("The payment was not completed. The slot hold was released.");
        router.refresh();
      } else if (result.status === "BOOKING_INACTIVE") {
        toast.error(
          "Payment completed, but the slot is no longer available. Contact support.",
        );
        router.refresh();
      } else {
        toast.info("eSewa is still processing the payment. Check again shortly.");
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not verify the payment.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={checkStatus}
      className="mt-3 rounded-lg border border-amber-300/30 px-4 py-2 text-xs font-bold text-amber-100 transition hover:border-amber-200 disabled:opacity-50"
    >
      {busy ? "Checking..." : "Check payment status"}
    </button>
  );
}
