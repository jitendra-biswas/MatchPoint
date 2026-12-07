import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getOwnerPaymentLabel,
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
});
