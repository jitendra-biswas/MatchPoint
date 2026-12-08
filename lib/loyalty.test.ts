import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BOOKINGS_PER_LOYALTY_REWARD,
  getVenueLoyaltyProgress,
  isLoyaltyRewardMilestone,
} from "./loyalty";

describe("venue loyalty progress", () => {
  it("reports progress toward one free hour after every five paid bookings", () => {
    assert.deepEqual(getVenueLoyaltyProgress(0, 0), {
      paidBookingCount: 0,
      bookingsTowardNextReward: 0,
      bookingsUntilNextReward: BOOKINGS_PER_LOYALTY_REWARD,
      availableRewards: 0,
    });
    assert.deepEqual(getVenueLoyaltyProgress(4, 0), {
      paidBookingCount: 4,
      bookingsTowardNextReward: 4,
      bookingsUntilNextReward: 1,
      availableRewards: 0,
    });
    assert.deepEqual(getVenueLoyaltyProgress(10, 2), {
      paidBookingCount: 10,
      bookingsTowardNextReward: 0,
      bookingsUntilNextReward: BOOKINGS_PER_LOYALTY_REWARD,
      availableRewards: 2,
    });

    it("grants rewards at each five-booking milestone only", () => {
      assert.equal(isLoyaltyRewardMilestone(0), false);
      assert.equal(isLoyaltyRewardMilestone(4), false);
      assert.equal(isLoyaltyRewardMilestone(5), true);
      assert.equal(isLoyaltyRewardMilestone(6), false);
      assert.equal(isLoyaltyRewardMilestone(10), true);
    });
  });
});
