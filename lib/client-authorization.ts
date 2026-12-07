import {
  canAccessPlayerArea,
  normalizeAppRole,
  normalizeOnboardingRole,
} from "@/lib/user-role";

interface ClientRoleUser {
  publicMetadata?: { role?: unknown } | null;
  unsafeMetadata?: { role?: unknown } | null;
  primaryEmailAddress?: {
    verification?: { status?: string | null } | null;
  } | null;
}

export function canUsePlayerFeatures(user: ClientRoleUser | null | undefined) {
  if (user?.primaryEmailAddress?.verification?.status !== "verified") {
    return false;
  }

  const role =
    normalizeAppRole(user.publicMetadata?.role) ??
    normalizeOnboardingRole(user.unsafeMetadata?.role);

  return canAccessPlayerArea(role);
}
