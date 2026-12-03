import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensurePlayerAccount } from "@/lib/player-account";
import PlayerDashboardShell from "../PlayerDashboardShell";
import PlayerTeamsPanel, { type PlayerTeamView } from "./PlayerTeamsPanel";

export const instant = false;

export default async function PlayerTeamsPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  await connection();

  const player = await ensurePlayerAccount(user);
  const memberships = await prisma.teamMember.findMany({
    where: { userId: player.id },
    include: {
      team: {
        include: {
          members: {
            orderBy: { joinedAt: "asc" },
            include: { user: { select: { name: true } } },
          },
        },
      },
    },
    orderBy: { joinedAt: "desc" },
  });

  const teams: PlayerTeamView[] = memberships.map(({ team }) => ({
    id: team.id,
    name: team.name,
    joinCode: team.joinCode,
    isCreator: team.creatorId === player.id,
    members: team.members.map(({ user: member }) => ({
      name: member.name || "Player",
    })),
  }));

  return (
    <PlayerDashboardShell
      playerName={user.fullName || user.firstName || "Player"}
      email={user.emailAddresses[0]?.emailAddress || ""}
      pageTitle="My Teams"
      pageDescription="Create a squad, invite players, and manage your team memberships."
    >
      <PlayerTeamsPanel teams={teams} />
    </PlayerDashboardShell>
  );
}
