import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  multiplyNprAmount,
  nprAmountToNumber,
  parseNprAmount,
} from "./money";

describe("NPR money helpers", () => {
  it("parses non-negative amounts with at most two decimal places", () => {
    assert.equal(parseNprAmount(500)?.toFixed(2), "500.00");
    assert.equal(parseNprAmount("500.25")?.toFixed(2), "500.25");
    assert.equal(parseNprAmount(0)?.toFixed(2), "0.00");
  });

  it("rejects malformed, excessive precision, negative, and overflowing values", () => {
    assert.equal(parseNprAmount("500.123"), null);
    assert.equal(parseNprAmount(-1), null);
    assert.equal(parseNprAmount("1e4"), null);
    assert.equal(parseNprAmount("10000000000"), null);
    assert.equal(parseNprAmount(Number.NaN), null);
    assert.equal(parseNprAmount(null), null);
  });

  it("converts stored decimal amounts at UI boundaries", () => {
    assert.equal(nprAmountToNumber(parseNprAmount("1600.25")!), 1600.25);
    assert.throws(() => nprAmountToNumber("not a number"));
  });

  it("keeps multiplied booking totals within the Decimal column range", () => {
    assert.equal(
      multiplyNprAmount(parseNprAmount("9999999999.99")!, 1).toFixed(2),
      "9999999999.99",
    );
    assert.throws(
      () => multiplyNprAmount(parseNprAmount("9999999999.99")!, 2),
      /supported NPR limit/,
    );
  });
});
