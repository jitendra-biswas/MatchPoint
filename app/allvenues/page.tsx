import { connection } from "next/server";
import AllVenuesClient from "./AllVenuesClient";
import { getPublicVenues } from "@/lib/public-venues";

export const instant = false;

export default async function AllVenuesPage() {
  await connection();
  const venues = await getPublicVenues();
  return <AllVenuesClient venues={venues} />;
}
