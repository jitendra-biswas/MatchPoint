import { notFound } from "next/navigation";
import {
  getPublicVenueById,
  getPublicVenueReviews,
} from "@/lib/public-venues";
import VenueDetailsClient from "./VenueDetailsClient";

export const instant = false;

export default async function VenueDetailsPage({
  params,
}: {
  params: Promise<{ venueId: string }>;
}) {
  const { venueId } = await params;
  const venue = await getPublicVenueById(venueId);

  if (!venue) notFound();

  const reviews = await getPublicVenueReviews(venueId);

  return <VenueDetailsClient venue={venue} reviews={reviews} />;
}
