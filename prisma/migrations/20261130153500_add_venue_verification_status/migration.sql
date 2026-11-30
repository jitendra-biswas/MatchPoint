CREATE TYPE "VenueVerificationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

ALTER TABLE "Venue"
ADD COLUMN "verificationStatus" "VenueVerificationStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN "reviewedAt" TIMESTAMP(3),
ADD COLUMN "contactEmail" TEXT,
ADD COLUMN "panNumber" TEXT;

UPDATE "Venue"
SET "verificationStatus" = 'APPROVED';
