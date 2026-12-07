import "server-only";

import { clerkClient } from "@clerk/nextjs/server";
import {
  normalizeAppRole,
  normalizeOnboardingRole,
  type AppRole,
} from "@/lib/user-role";

interface RoleBearingClerkUser {
  id: string;
  publicMetadata?: { role?: unknown } | null;
  unsafeMetadata?: { role?: unknown } | null;
  primaryEmailAddressId?: string | null;
  emailAddresses?: Array<{
    id: string;
    verification?: { status?: string } | null;
  }>;
}

function hasVerifiedPrimaryEmail(user: RoleBearingClerkUser) {
  if (!user.primaryEmailAddressId) return false;
  const primaryEmail = user.emailAddresses?.find(
    (email) => email.id === user.primaryEmailAddressId,
  );
  return primaryEmail?.verification?.status === "verified";
}

export async function syncClerkUserRole(
  user: RoleBearingClerkUser,
): Promise<AppRole | null> {
  if (!hasVerifiedPrimaryEmail(user)) return null;

  const publicRole = normalizeAppRole(user.publicMetadata?.role);
  if (publicRole) return publicRole;

  const onboardingRole = normalizeOnboardingRole(user.unsafeMetadata?.role);
  if (!onboardingRole) return null;

  const clerk = await clerkClient();
  await clerk.users.updateUserMetadata(user.id, {
    publicMetadata: { role: onboardingRole },
  });

  return onboardingRole;
}
