import { redirect } from "next/navigation";
import { OWNER_TAB_ROUTES } from "../ownerDashboardTypes";

export const instant = false;

export default function ArenaSettingsPage() {
  redirect(OWNER_TAB_ROUTES["arena-settings"]);
}
