import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Prisma } from "@/app/generated/prisma/client";
import {
  calculateCashBalance,
  calculateEsewaAdvance,
  calculateEsewaCharge,
  sumCompletedEsewaPayments,
} from "./payment-amounts";

describe("booking payment amounts", () => {
  it("splits the booking total into a 50% online advance and cash balance", () => {
    const total = new Prisma.Decimal("1600.01");
    const advance = calculateEsewaAdvance(total);

    assert.equal(advance.toFixed(2), "800.01");
    assert.equal(calculateCashBalance(total, advance).toFixed(2), "800.00");
  });

  it("uses the full amount as the advance when rounding leaves no cash balance", () => {
    assert.equal(
      calculateEsewaAdvance(new Prisma.Decimal("0.01")).toFixed(2),
      "0.01",
    );
  });

  it("charges the complete booking total when full eSewa payment is selected", () => {
    const total = new Prisma.Decimal("1600.25");

    assert.equal(calculateEsewaCharge(total, "FULL").toFixed(2), "1600.25");
    assert.equal(calculateEsewaCharge(total, "ADVANCE").toFixed(2), "800.13");
  });

  it("sums only completed eSewa attempts and never returns a negative cash balance", () => {
    const paid = sumCompletedEsewaPayments([
      { amount: new Prisma.Decimal("50.00"), status: "COMPLETE" },
      { amount: new Prisma.Decimal("50.00"), status: "INITIATED" },
    ]);

    assert.equal(paid.toFixed(2), "50.00");
    assert.equal(
      calculateCashBalance(new Prisma.Decimal("40.00"), paid).toFixed(2),
      "0.00",
    );
  });
});
