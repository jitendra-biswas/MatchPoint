import { notFound } from "next/navigation";
import { getPublicVenueById } from "@/lib/public-venues";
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

  return <VenueDetailsClient venue={venue} />;
}
