export interface OwnerPaymentRecord {
  status: string;
  paymentStatus: "INITIATED" | "COMPLETE" | "FAILED" | null;
}

export function isVerifiedEsewaBooking(booking: OwnerPaymentRecord) {
  return booking.status === "CONFIRMED" && booking.paymentStatus === "COMPLETE";
}

export function getOwnerPaymentLabel(
  paymentStatus: OwnerPaymentRecord["paymentStatus"],
) {
  if (paymentStatus === "COMPLETE") return "eSewa verified (sandbox)";
  if (paymentStatus === "INITIATED") return "eSewa processing";
  if (paymentStatus === "FAILED") return "eSewa failed";
  return "Not recorded";
}
