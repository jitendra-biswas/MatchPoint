CREATE TYPE "BookingPaymentMethod" AS ENUM ('ESEWA', 'CASH');

CREATE TYPE "CashPaymentStatus" AS ENUM ('DUE', 'PAID');

ALTER TABLE "Booking"
ADD COLUMN "paymentMethod" "BookingPaymentMethod",
ADD COLUMN "cashPaymentStatus" "CashPaymentStatus",
ADD COLUMN "cashCollectedAt" TIMESTAMP(3),
ADD COLUMN "cashCollectedByClerkId" TEXT;
