export type AppRole = "admin" | "owner" | "player";
export type OnboardingRole = Exclude<AppRole, "admin">;

export function canAccessPlayerArea(role: AppRole | null) {
  return role === "player";
}

export function normalizeAppRole(value: unknown): AppRole | null {
  if (typeof value !== "string") return null;

  switch (value.trim().toLowerCase()) {
    case "admin":
      return "admin";
    case "owner":
    case "futsal_owner":
      return "owner";
    case "player":
    case "futsal_player":
      return "player";
    default:
      return null;
  }
}

export function normalizeOnboardingRole(value: unknown): OnboardingRole | null {
  const role = normalizeAppRole(value);
  return role === "player" || role === "owner" ? role : null;
}

