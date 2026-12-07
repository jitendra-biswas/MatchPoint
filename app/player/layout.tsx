import { requireAppRolePage } from "@/lib/app-authorization";

export default async function PlayerLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireAppRolePage("player");

  return children;
}
