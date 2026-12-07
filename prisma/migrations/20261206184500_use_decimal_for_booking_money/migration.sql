ALTER TABLE "Venue"
  ALTER COLUMN "startingPrice" TYPE DECIMAL(12, 2)
  USING ROUND("startingPrice"::numeric, 2);

ALTER TABLE "Booking"
  ALTER COLUMN "amount" TYPE DECIMAL(12, 2)
  USING ROUND("amount"::numeric, 2);
