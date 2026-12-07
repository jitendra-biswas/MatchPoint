import "server-only";

import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { syncClerkUserRole } from "@/lib/clerk-role";
import type { AppRole } from "@/lib/user-role";

const ROLE_HOME: Record<AppRole, string> = {
  admin: "/admin",
  owner: "/owner",
  player: "/player",
};

export async function requireAppRolePage(role: AppRole) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");

  const currentRole = await syncClerkUserRole(user);
  if (currentRole !== role) {
    redirect(currentRole ? ROLE_HOME[currentRole] : "/");
  }

  return user;
}

export async function requireAppRoleAction(role: AppRole) {
  const user = await currentUser();
  if (!user) throw new Error("Sign in to continue.");

  const currentRole = await syncClerkUserRole(user);
  if (currentRole !== role) {
    throw new Error(`Only ${role} accounts can perform this action.`);
  }

  return user;
}
