"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { chooseCashPayment } from "./actions";

export default function CashPaymentButton({
  bookingId,
  amount,
  className,
}: {
  bookingId: string;
  amount: number;
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const chooseCash = async () => {
    const confirmed = window.confirm(
      `Confirm this booking and pay NPR ${amount.toLocaleString("en-NP")} in cash at the venue? The venue will record payment when it collects the cash.`,
    );
    if (!confirmed) return;

    setBusy(true);
    try {
      await chooseCashPayment(bookingId);
      toast.success("Booking confirmed. Pay cash at the venue.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not choose cash payment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={chooseCash}
      className={className}
    >
      {busy ? "Confirming..." : "Pay cash at venue"}
    </button>
  );
}
