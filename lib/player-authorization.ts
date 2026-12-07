import "server-only";

import { requireAppRoleAction } from "@/lib/app-authorization";

export async function requirePlayerUser() {
  return requireAppRoleAction("player");
}
