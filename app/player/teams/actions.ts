"use server";

import { randomUUID } from "node:crypto";
import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { Prisma } from "@/app/generated/prisma/client";
import { ensurePlayerAccount } from "@/lib/player-account";
import { prisma } from "@/lib/prisma";

export async function createPlayerTeam(name: string) {
  const user = await currentUser();
  if (!user) throw new Error("Sign in to create a team.");

  const cleanName = typeof name === "string" ? name.trim() : "";
  if (cleanName.length < 2 || cleanName.length > 40) {
    throw new Error("Team names must be between 2 and 40 characters.");
  }

  const player = await ensurePlayerAccount(user);
  try {
    await prisma.team.create({
      data: {
        name: cleanName,
        joinCode: randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase(),
        creatorId: player.id,
        members: { create: { userId: player.id } },
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new Error("Could not create a team right now. Please try again.");
    }
    throw error;
  }

  revalidatePath("/player/teams");
  revalidatePath("/player");
}

export async function joinPlayerTeam(joinCode: string) {
  const user = await currentUser();
  if (!user) throw new Error("Sign in to join a team.");

  const cleanCode =
    typeof joinCode === "string" ? joinCode.trim().toUpperCase() : "";
  if (!/^[A-F0-9]{10}$/.test(cleanCode)) {
    throw new Error("Enter a valid 10-character team invite code.");
  }

  const player = await ensurePlayerAccount(user);
  const team = await prisma.team.findUnique({
    where: { joinCode: cleanCode },
    select: { id: true },
  });
  if (!team) throw new Error("No team was found for that invite code.");

  try {
    await prisma.teamMember.create({
      data: { teamId: team.id, userId: player.id },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new Error("You are already a member of this team.");
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      throw new Error("This team no longer exists. Refresh and try again.");
    }
    throw error;
  }

  revalidatePath("/player/teams");
  revalidatePath("/player");
}

export async function leavePlayerTeam(teamId: string) {
  const user = await currentUser();
  if (!user) throw new Error("Sign in to manage your teams.");
  if (typeof teamId !== "string" || !teamId.trim()) {
    throw new Error("Choose a valid team.");
  }

  const player = await ensurePlayerAccount(user);
  const team = await prisma.team.findUnique({
    where: { id: teamId },
    select: { creatorId: true },
  });
  if (!team) throw new Error("This team no longer exists.");
  if (team.creatorId === player.id) {
    throw new Error("Team creators must disband their team instead of leaving.");
  }

  const result = await prisma.teamMember.deleteMany({
    where: { teamId, userId: player.id },
  });
  if (result.count !== 1) throw new Error("You are not a member of this team.");

  revalidatePath("/player/teams");
  revalidatePath("/player");
}

export async function disbandPlayerTeam(teamId: string) {
  const user = await currentUser();
  if (!user) throw new Error("Sign in to manage your teams.");
  if (typeof teamId !== "string" || !teamId.trim()) {
    throw new Error("Choose a valid team.");
  }

  const player = await ensurePlayerAccount(user);
  const result = await prisma.team.deleteMany({
    where: { id: teamId, creatorId: player.id },
  });
  if (result.count !== 1) {
    throw new Error("Only the team creator can disband this team.");
  }

  revalidatePath("/player/teams");
  revalidatePath("/player");
}
