import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getOwnerPaymentLabel,
  isCashPaymentCollected,
  isRecordedPayment,
  isVerifiedEsewaBooking,
} from "./owner-payments";

describe("owner payment reporting", () => {
  it("counts only confirmed bookings with verified eSewa payments", () => {
    assert.equal(
      isVerifiedEsewaBooking({ status: "CONFIRMED", paymentStatus: "COMPLETE" }),
      true,
    );
    assert.equal(
      isVerifiedEsewaBooking({ status: "CANCELLED", paymentStatus: "COMPLETE" }),
      false,
    );
    assert.equal(
      isVerifiedEsewaBooking({ status: "CONFIRMED", paymentStatus: null }),
      false,
    );
    assert.equal(
      isVerifiedEsewaBooking({ status: "CONFIRMED", paymentStatus: "INITIATED" }),
      false,
    );
  });

  it("labels unrecorded and incomplete payments without claiming a cash method", () => {
    assert.equal(getOwnerPaymentLabel(null), "Not recorded");
    assert.equal(getOwnerPaymentLabel("INITIATED"), "eSewa processing");
    assert.equal(getOwnerPaymentLabel("FAILED"), "eSewa failed");
    assert.equal(
      getOwnerPaymentLabel("COMPLETE"),
      "eSewa verified (sandbox)",
    );
  });

  it("counts cash only after the owner records collection", () => {
    const dueCashBooking = {
      status: "CONFIRMED",
      paymentStatus: null,
      paymentMethod: "CASH" as const,
      cashPaymentStatus: "DUE" as const,
    };
    const paidCashBooking = {
      ...dueCashBooking,
      cashPaymentStatus: "PAID" as const,
    };

    assert.equal(isCashPaymentCollected(dueCashBooking), false);
    assert.equal(isRecordedPayment(dueCashBooking), false);
    assert.equal(isCashPaymentCollected(paidCashBooking), true);
    assert.equal(isRecordedPayment(paidCashBooking), true);
    assert.equal(
      getOwnerPaymentLabel(null, "CASH", "DUE"),
      "Cash due",
    );
    assert.equal(
      getOwnerPaymentLabel(null, "CASH", "PAID"),
      "Cash collected",
    );
    assert.equal(
      getOwnerPaymentLabel(null, "CASH", "DUE", "CANCELLED"),
      "Cash not collected (cancelled)",
    );

    const advanceBooking = {
      status: "CONFIRMED",
      paymentStatus: "COMPLETE" as const,
      paymentMethod: "ESEWA" as const,
      cashPaymentStatus: "PAID" as const,
    };
    assert.equal(isCashPaymentCollected(advanceBooking), true);
    assert.equal(isRecordedPayment(advanceBooking), true);
    assert.equal(
      getOwnerPaymentLabel("COMPLETE", "ESEWA", "DUE"),
      "eSewa advance verified; cash balance due",
    );
  });

  it("labels reward bookings without counting them as collected payments", () => {
    const rewardBooking = {
      status: "CONFIRMED",
      paymentStatus: null,
      paymentMethod: "REWARD" as const,
      cashPaymentStatus: null,
    };
    assert.equal(isRecordedPayment(rewardBooking), false);
    assert.equal(
      getOwnerPaymentLabel(null, "REWARD", null, "CONFIRMED"),
      "Free-hour reward",
    );
    assert.equal(
      getOwnerPaymentLabel(null, "REWARD", null, "CANCELLED"),
      "Reward returned",
    );
  });
});
