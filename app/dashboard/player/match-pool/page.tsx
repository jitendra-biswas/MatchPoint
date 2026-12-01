import { redirect } from "next/navigation";

export const instant = false;

export default function LegacyPlayerMatchPoolPage() {
  redirect("/player/match-pool");
}
