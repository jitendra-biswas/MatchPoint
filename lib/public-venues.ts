import { prisma } from "@/lib/prisma";
import type { PublicVenue } from "@/lib/venue-types";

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
