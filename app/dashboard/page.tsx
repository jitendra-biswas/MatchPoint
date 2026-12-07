import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { syncClerkUserRole } from "@/lib/clerk-role";

export const instant = false;

export default async function DashboardRouter() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");

  const role = await syncClerkUserRole(user);
  if (role === "admin") redirect("/admin");
  if (role === "owner") redirect("/owner");
  if (role === "player") redirect("/player");
  redirect("/");
}
