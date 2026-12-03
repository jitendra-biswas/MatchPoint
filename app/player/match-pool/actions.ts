"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { Prisma } from "@/app/generated/prisma/client";
import { ensurePlayerAccount } from "@/lib/player-account";
import { nepalNow, parseTime } from "@/lib/booking-time";
import { prisma } from "@/lib/prisma";

function isUpcoming(booking: {
  bookingDate: string;
  startTime: string;
}) {
  const now = nepalNow();
  const start = parseTime(booking.startTime);
  return (
    start !== null &&
    (booking.bookingDate > now.date ||
      (booking.bookingDate === now.date && start > now.minutes))
  );
}

function refreshPlayerMatchPages() {
  revalidatePath("/player/match-pool");
  revalidatePath("/player");
  revalidatePath("/player/bookings");
  revalidatePath("/player/payments");
}

export async function publishOpenMatch(bookingId: string, maxPlayers: number) {
  const user = await currentUser();
  if (!user) throw new Error("Sign in to publish an open match.");
  if (typeof bookingId !== "string" || !bookingId.trim()) {
    throw new Error("Choose a valid booking.");
  }
  if (!Number.isInteger(maxPlayers) || maxPlayers < 2 || maxPlayers > 22) {
    throw new Error("Choose a player limit between 2 and 22.");
  }

  const player = await ensurePlayerAccount(user);
  try {
    await prisma.$transaction(
      async (transaction) => {
        const booking = await transaction.booking.findFirst({
          where: { id: bookingId, userId: player.id, status: "CONFIRMED" },
          select: { id: true, bookingDate: true, startTime: true },
        });
        if (!booking || !isUpcoming(booking)) {
          throw new Error("Only your upcoming confirmed bookings can be shared.");
        }

        await transaction.openMatch.create({
          data: { bookingId: booking.id, organizerId: player.id, maxPlayers },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new Error("This booking already has an open match.");
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      throw new Error("This booking changed before the match could be published.");
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new Error("This booking changed before the match could be published.");
    }
    throw error;
  }

  refreshPlayerMatchPages();
}

export async function joinOpenMatch(matchId: string) {
  const user = await currentUser();
  if (!user) throw new Error("Sign in to join a match.");
  if (typeof matchId !== "string" || !matchId.trim()) {
    throw new Error("Choose a valid match.");
  }

  const player = await ensurePlayerAccount(user);
  try {
    await prisma.$transaction(
      async (transaction) => {
        const match = await transaction.openMatch.findUnique({
          where: { id: matchId },
          include: {
            booking: {
              select: {
                status: true,
                bookingDate: true,
                startTime: true,
                duration: true,
              },
            },
          },
        });
        if (!match) throw new Error("This match is no longer available.");
        if (match.organizerId === player.id) {
          throw new Error("You cannot join a match you organized.");
        }
        if (match.booking.status !== "CONFIRMED" || !isUpcoming(match.booking)) {
          throw new Error("This booking is no longer available to join.");
        }

        const participantCount = await transaction.matchParticipant.count({
          where: { matchId },
        });
        if (participantCount + 1 >= match.maxPlayers) {
          throw new Error("This match is full.");
        }

        await transaction.matchParticipant.create({
          data: { matchId, userId: player.id },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new Error("You have already joined this match.");
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new Error("The match changed while you were joining. Refresh and try again.");
    }
    throw error;
  }

  refreshPlayerMatchPages();
}

export async function leaveOpenMatch(matchId: string) {
  const user = await currentUser();
  if (!user) throw new Error("Sign in to manage your matches.");
  if (typeof matchId !== "string" || !matchId.trim()) {
    throw new Error("Choose a valid match.");
  }

  const player = await ensurePlayerAccount(user);
  const result = await prisma.matchParticipant.deleteMany({
    where: { matchId, userId: player.id },
  });
  if (result.count !== 1) throw new Error("You have not joined this match.");

  refreshPlayerMatchPages();
}

export async function closeOpenMatch(matchId: string) {
  const user = await currentUser();
  if (!user) throw new Error("Sign in to manage your matches.");
  if (typeof matchId !== "string" || !matchId.trim()) {
    throw new Error("Choose a valid match.");
  }

  const player = await ensurePlayerAccount(user);
  const result = await prisma.openMatch.deleteMany({
    where: { id: matchId, organizerId: player.id },
  });
  if (result.count !== 1) {
    throw new Error("Only the match organizer can close this match.");
  }

  refreshPlayerMatchPages();
}
