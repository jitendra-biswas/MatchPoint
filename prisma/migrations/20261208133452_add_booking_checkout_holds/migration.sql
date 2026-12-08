CREATE TYPE "BookingCheckoutStatus" AS ENUM (
    'PENDING',
    'COMPLETE',
    'FAILED',
    'BOOKING_INACTIVE'
);

CREATE TABLE "BookingCheckout" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "bookingDate" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "duration" INTEGER NOT NULL,
    "courtNumber" INTEGER NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "transactionUuid" TEXT NOT NULL,
    "productCode" TEXT NOT NULL,
    "status" "BookingCheckoutStatus" NOT NULL DEFAULT 'PENDING',
    "referenceId" TEXT,
    "lastCheckedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "bookingId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookingCheckout_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BookingCheckout_transactionUuid_key"
ON "BookingCheckout"("transactionUuid");

CREATE UNIQUE INDEX "BookingCheckout_bookingId_key"
ON "BookingCheckout"("bookingId");

CREATE INDEX "BookingCheckout_venueId_bookingDate_courtNumber_expiresAt_idx"
ON "BookingCheckout"("venueId", "bookingDate", "courtNumber", "expiresAt");

CREATE INDEX "BookingCheckout_userId_createdAt_idx"
ON "BookingCheckout"("userId", "createdAt");

ALTER TABLE "BookingCheckout"
ADD CONSTRAINT "BookingCheckout_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BookingCheckout"
ADD CONSTRAINT "BookingCheckout_venueId_fkey"
FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BookingCheckout"
ADD CONSTRAINT "BookingCheckout_bookingId_fkey"
FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;
