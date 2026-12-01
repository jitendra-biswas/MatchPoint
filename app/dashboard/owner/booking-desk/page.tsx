import { redirect } from "next/navigation";
import { OWNER_TAB_ROUTES } from "../ownerDashboardTypes";

export const instant = false;

export default function BookingDeskPage() {
  redirect(OWNER_TAB_ROUTES["booking-desk"]);
}
