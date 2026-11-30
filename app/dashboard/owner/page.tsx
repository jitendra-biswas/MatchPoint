import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import OwnerDashboardClient from "./OwnerDashboardClient";

export const instant = false;

export default async function OwnerDashboard() {
  const user = await currentUser();
  if (!user) {
    redirect("/sign-in?redirect_url=/dashboard/owner");
  }

  const role =
    (user.publicMetadata?.role as string) ??
    (user.unsafeMetadata?.role as string) ??
    "owner";

  const ownerUser = {
    id: user.id,
    name: user.firstName ? `${user.firstName} ${user.lastName || ""}`.trim() : "Futsal Owner",
    email: user.emailAddresses[0]?.emailAddress || "",
    avatarUrl: user.imageUrl,
    role,
  };

  return <OwnerDashboardClient user={ownerUser} />;
}
