CREATE TABLE "PlatformSettings" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "acceptBookings" BOOLEAN NOT NULL DEFAULT true,
    "maxAdvanceBookingDays" INTEGER NOT NULL DEFAULT 7,
    "maxBookingDuration" INTEGER NOT NULL DEFAULT 4,
    "updatedBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformSettings_pkey" PRIMARY KEY ("id")
);
