import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { nepalNow, parseTime } from "@/lib/booking-time";
import { ensurePlayerAccount } from "@/lib/player-account";
import { prisma } from "@/lib/prisma";
import PlayerDashboardShell from "../PlayerDashboardShell";
import PlayerMatchPoolPanel, {
  type PlayerMatchView,
  type PublishableBookingView,
} from "./PlayerMatchPoolPanel";

export const instant = false;

function isUpcoming(booking: {
  bookingDate: string;
  startTime: string;
}, now: ReturnType<typeof nepalNow>) {
  const start = parseTime(booking.startTime);
  return (
    start !== null &&
    (booking.bookingDate > now.date ||
      (booking.bookingDate === now.date && start > now.minutes))
  );
}

export default async function PlayerMatchPoolPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  await connection();

  const player = await ensurePlayerAccount(user);
  const now = nepalNow();
  const [bookings, myOpenMatches, availableOpenMatches] = await Promise.all([
    prisma.booking.findMany({
      where: {
        userId: player.id,
        status: "CONFIRMED",
        bookingDate: { gte: now.date },
      },
      include: {
        venue: { select: { name: true, city: true } },
        openMatch: { select: { id: true } },
      },
      orderBy: [{ bookingDate: "asc" }, { startTime: "asc" }],
    }),
    prisma.openMatch.findMany({
      where: {
        booking: {
          status: "CONFIRMED",
          bookingDate: { gte: now.date },
        },
        OR: [
          { organizerId: player.id },
          { participants: { some: { userId: player.id } } },
        ],
      },
      include: {
        organizer: { select: { id: true, name: true } },
        booking: {
          include: {
            venue: { select: { name: true, city: true, address: true } },
          },
        },
        participants: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { joinedAt: "asc" },
        },
      },
      orderBy: [{ booking: { bookingDate: "asc" } }, { createdAt: "asc" }],
    }),
    prisma.openMatch.findMany({
      where: {
        booking: {
          status: "CONFIRMED",
          bookingDate: { gte: now.date },
        },
        organizerId: { not: player.id },
        participants: { none: { userId: player.id } },
      },
      include: {
        organizer: { select: { id: true, name: true } },
        booking: {
          include: {
            venue: { select: { name: true, city: true, address: true } },
          },
        },
        participants: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { joinedAt: "asc" },
        },
      },
      orderBy: [{ booking: { bookingDate: "asc" } }, { createdAt: "asc" }],
      take: 100,
    }),
  ]);

  const upcomingBookings = bookings.filter((booking) => isUpcoming(booking, now));
  const publishableBookings: PublishableBookingView[] = upcomingBookings.map(
    (booking) => ({
      id: booking.id,
      venueName: booking.venue.name,
      city: booking.venue.city,
      bookingDate: booking.bookingDate,
      startTime: booking.startTime,
      courtNumber: booking.courtNumber,
      openMatchId: booking.openMatch?.id ?? null,
    }),
  );

  const mapMatchView = (
    match: (typeof myOpenMatches)[number],
  ): PlayerMatchView => ({
    id: match.id,
    isOrganizer: match.organizer.id === player.id,
    isParticipant: match.participants.some(
      (participant) => participant.user.id === player.id,
    ),
    maxPlayers: match.maxPlayers,
    organizerName: match.organizer.name || "Player",
    participantNames: match.participants.map(
      ({ user: participant }) =>
        participant.name || "Player",
    ),
    venueName: match.booking.venue.name,
    city: match.booking.venue.city,
    address: match.booking.venue.address,
    bookingDate: match.booking.bookingDate,
    startTime: match.booking.startTime,
    duration: match.booking.duration,
    courtNumber: match.booking.courtNumber,
  });
  const myMatches = myOpenMatches
    .filter((match) => isUpcoming(match.booking, now))
    .map(mapMatchView);
  const availableMatches = availableOpenMatches
    .filter(
      (match) =>
        isUpcoming(match.booking, now) &&
        match.participants.length + 1 < match.maxPlayers,
    )
    .map(mapMatchView);

  return (
    <PlayerDashboardShell
      playerName={user.fullName || user.firstName || "Player"}
      email={user.emailAddresses[0]?.emailAddress || ""}
      pageTitle="Match Pool"
      pageDescription="Share confirmed court bookings and find players for an upcoming game."
    >
      <PlayerMatchPoolPanel
        bookings={publishableBookings}
        availableMatches={availableMatches}
        myMatches={myMatches}
      />
    </PlayerDashboardShell>
  );
}
