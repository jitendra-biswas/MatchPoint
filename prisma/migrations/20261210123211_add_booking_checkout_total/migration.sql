ALTER TABLE "BookingCheckout"
ADD COLUMN "bookingAmount" DECIMAL(12,2);

UPDATE "BookingCheckout"
SET "bookingAmount" = "amount";

ALTER TABLE "BookingCheckout"
ALTER COLUMN "bookingAmount" SET NOT NULL;
