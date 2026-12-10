CREATE TABLE "VenueReview" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VenueReview_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "VenueReview_rating_check" CHECK ("rating" >= 1 AND "rating" <= 5),
    CONSTRAINT "VenueReview_comment_check" CHECK (char_length("comment") >= 10 AND char_length("comment") <= 1000)
);

CREATE UNIQUE INDEX "VenueReview_bookingId_key" ON "VenueReview"("bookingId");
CREATE INDEX "VenueReview_venueId_createdAt_idx" ON "VenueReview"("venueId", "createdAt");

ALTER TABLE "VenueReview"
ADD CONSTRAINT "VenueReview_venueId_fkey"
FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "VenueReview"
ADD CONSTRAINT "VenueReview_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "VenueReview"
ADD CONSTRAINT "VenueReview_bookingId_fkey"
FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
