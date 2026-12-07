CREATE TABLE "MaintenanceBlock" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "bookingDate" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "courtNumber" INTEGER,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MaintenanceBlock_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MaintenanceBlock_venueId_bookingDate_idx" ON "MaintenanceBlock"("venueId", "bookingDate");

ALTER TABLE "MaintenanceBlock" ADD CONSTRAINT "MaintenanceBlock_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
