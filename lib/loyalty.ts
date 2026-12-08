export const BOOKINGS_PER_LOYALTY_REWARD = 5;

export interface VenueLoyaltyProgress {
  paidBookingCount: number;
  bookingsTowardNextReward: number;
  bookingsUntilNextReward: number;
  availableRewards: number;
}

export function isLoyaltyRewardMilestone(paidBookingCount: number) {
  return (
    paidBookingCount > 0 &&
    paidBookingCount % BOOKINGS_PER_LOYALTY_REWARD === 0
  );
}

export function getVenueLoyaltyProgress(
  paidBookingCount: number,
  availableRewards: number,
): VenueLoyaltyProgress {
  const bookingsTowardNextReward =
    paidBookingCount % BOOKINGS_PER_LOYALTY_REWARD;
  return {
    paidBookingCount,
    bookingsTowardNextReward,
    bookingsUntilNextReward:
      BOOKINGS_PER_LOYALTY_REWARD - bookingsTowardNextReward,
    availableRewards,
  };
}
