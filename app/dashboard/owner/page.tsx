import { redirect } from "next/navigation";
import { requireAppRolePage } from "@/lib/app-authorization";
import { OWNER_TAB_ROUTES } from "./ownerDashboardTypes";

export const instant = false;

export default async function OwnerDashboard() {
  await requireAppRolePage("owner");
  redirect(OWNER_TAB_ROUTES.overview);
}
