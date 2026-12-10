import { prisma } from "@/lib/prisma";
import type { PublicVenue, PublicVenueReview } from "@/lib/venue-types";

const publicReviewSelect = {
  id: true,
  rating: true,
  comment: true,
  createdAt: true,
  user: { select: { name: true } },
  venue: { select: { name: true, city: true } },
} as const;

function toPublicVenueReview(review: {
  id: string;
  rating: number;
  comment: string;
  createdAt: Date;
  user: { name: string | null };
  venue: { name: string; city: string };
}): PublicVenueReview {
  return {
    id: review.id,
    rating: review.rating,
    comment: review.comment,
    playerName: review.user.name?.trim() || "Player",
    venueName: review.venue.name,
    city: review.venue.city,
    date: new Intl.DateTimeFormat("en-NP", {
      dateStyle: "medium",
      timeZone: "Asia/Kathmandu",
    }).format(review.createdAt),
  };
}

export async function getPublicVenueReviews(
  venueId: string,
  take = 20,
): Promise<PublicVenueReview[]> {
  const reviews = await prisma.venueReview.findMany({
    where: {
      venueId,
      venue: { verificationStatus: "APPROVED", isArchived: false },
    },
    orderBy: { createdAt: "desc" },
    take,
    select: publicReviewSelect,
  });

  return reviews.map(toPublicVenueReview);
}

export async function getRecentPublicVenueReviews(
  take = 3,
): Promise<PublicVenueReview[]> {
  const reviews = await prisma.venueReview.findMany({
    where: { venue: { verificationStatus: "APPROVED", isArchived: false } },
    orderBy: { createdAt: "desc" },
    take,
    select: publicReviewSelect,
  });

  return reviews.map(toPublicVenueReview);
}

export async function getPublicVenues(): Promise<PublicVenue[]> {
  const venues = await prisma.venue.findMany({
    where: { verificationStatus: "APPROVED", isArchived: false },
    orderBy: [{ rating: "desc" }, { reviewsCount: "desc" }, { name: "asc" }],
  });

  return venues.map((venue) => ({
    id: venue.id,
    name: venue.name,
    location: venue.location,
    address: venue.address,
    image: venue.image || "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=800",
    description: venue.description,
    availableCourts: venue.availableCourts,
    facilities: venue.facilities,
    startingPrice: Number(venue.startingPrice),
    city: venue.city,
    rating: venue.rating,
    reviewsCount: venue.reviewsCount,
    courtType: venue.courtType,
    timing: venue.timing,
    contactPhone: venue.contactPhone,
    contactEmail: venue.contactEmail,
  }));
}

export async function getPublicVenueById(id: string): Promise<PublicVenue | null> {
  const venue = await prisma.venue.findFirst({
    where: { id, verificationStatus: "APPROVED", isArchived: false },
  });

  if (!venue) return null;

  return {
    id: venue.id,
    name: venue.name,
    location: venue.location,
    address: venue.address,
    image: venue.image || "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=800",
    description: venue.description,
    availableCourts: venue.availableCourts,
    facilities: venue.facilities,
    startingPrice: Number(venue.startingPrice),
    city: venue.city,
    rating: venue.rating,
    reviewsCount: venue.reviewsCount,
    courtType: venue.courtType,
    timing: venue.timing,
    contactPhone: venue.contactPhone,
    contactEmail: venue.contactEmail,
  };
}
