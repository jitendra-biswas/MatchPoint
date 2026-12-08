export interface OwnerPaymentRecord {
  status: string;
  paymentStatus: "INITIATED" | "COMPLETE" | "FAILED" | null;
  paymentMethod?: "ESEWA" | "CASH" | "REWARD" | null;
  cashPaymentStatus?: "DUE" | "PAID" | null;
}

export function isVerifiedEsewaBooking(booking: OwnerPaymentRecord) {
  return (
    booking.status === "CONFIRMED" &&
    booking.paymentStatus === "COMPLETE" &&
    booking.paymentMethod !== "CASH" &&
    booking.paymentMethod !== "REWARD"
  );
}

export function isCashPaymentCollected(booking: OwnerPaymentRecord) {
  return (
    booking.status === "CONFIRMED" &&
    booking.paymentMethod === "CASH" &&
    booking.cashPaymentStatus === "PAID"
  );
}

export function isRecordedPayment(booking: OwnerPaymentRecord) {
  return isVerifiedEsewaBooking(booking) || isCashPaymentCollected(booking);
}

export function getOwnerPaymentLabel(
  paymentStatus: OwnerPaymentRecord["paymentStatus"],
  paymentMethod: OwnerPaymentRecord["paymentMethod"] = null,
  cashPaymentStatus: OwnerPaymentRecord["cashPaymentStatus"] = null,
  bookingStatus = "",
) {
  if (paymentMethod === "REWARD") {
    return bookingStatus === "CANCELLED"
      ? "Reward returned"
      : "Free-hour reward";
  }
  if (paymentMethod === "CASH") {
    if (cashPaymentStatus === "PAID") return "Cash collected";
    if (cashPaymentStatus === "DUE") {
      return bookingStatus === "CANCELLED"
        ? "Cash not collected (cancelled)"
        : "Cash due";
    }
    return "Cash status not recorded";
  }
  if (paymentStatus === "COMPLETE") return "eSewa verified (sandbox)";
  if (paymentStatus === "INITIATED") return "eSewa processing";
  if (paymentStatus === "FAILED") return "eSewa failed";
  return "Not recorded";
}
