ALTER TYPE "BookingPaymentMethod" ADD VALUE 'REWARD';

CREATE TYPE "LoyaltyRewardStatus" AS ENUM (
    'AVAILABLE',
    'REDEEMED'
);

ALTER TABLE "Booking"
ADD COLUMN "loyaltyEligible" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "LoyaltyReward" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "earnedFromBookingId" TEXT NOT NULL,
    "redeemedByBookingId" TEXT,
    "status" "LoyaltyRewardStatus" NOT NULL DEFAULT 'AVAILABLE',
    "redeemedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LoyaltyReward_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LoyaltyReward_earnedFromBookingId_key"
ON "LoyaltyReward"("earnedFromBookingId");

CREATE UNIQUE INDEX "LoyaltyReward_redeemedByBookingId_key"
ON "LoyaltyReward"("redeemedByBookingId");

CREATE INDEX "LoyaltyReward_userId_venueId_status_createdAt_idx"
ON "LoyaltyReward"("userId", "venueId", "status", "createdAt");

ALTER TABLE "LoyaltyReward"
ADD CONSTRAINT "LoyaltyReward_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LoyaltyReward"
ADD CONSTRAINT "LoyaltyReward_venueId_fkey"
FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LoyaltyReward"
ADD CONSTRAINT "LoyaltyReward_earnedFromBookingId_fkey"
FOREIGN KEY ("earnedFromBookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LoyaltyReward"
ADD CONSTRAINT "LoyaltyReward_redeemedByBookingId_fkey"
FOREIGN KEY ("redeemedByBookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;
