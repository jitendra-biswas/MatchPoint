import { redirect } from "next/navigation";
import { OWNER_TAB_ROUTES } from "../ownerDashboardTypes";

export const instant = false;

export default function SlotsAvailabilityPage() {
  redirect(OWNER_TAB_ROUTES["slots-availability"]);
}
