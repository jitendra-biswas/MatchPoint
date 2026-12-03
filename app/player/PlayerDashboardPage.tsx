import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  LuArrowUpRight,
  LuCalendarCheck,
  LuCalendarDays,
  LuCreditCard,
  LuMapPin,
  LuPlus,
  LuUsers,
} from "react-icons/lu";
import { SlTrophy } from "react-icons/sl";
import { nepalNow, parseTime, formatTimeLabel } from "@/lib/booking-time";
import { ensurePlayerAccount } from "@/lib/player-account";
import { prisma } from "@/lib/prisma";
import PlayerDashboardShell from "./PlayerDashboardShell";

export const instant = false;

const summaryCards = [
  {
    label: "Upcoming Reservations",
    icon: LuCalendarCheck,
    detail: "Confirmed and pending bookings",
  },
  {
    label: "All Reservations",
    icon: LuCalendarDays,
    detail: "Your booking history",
  },
  {
    label: "Estimated Booking Costs",
    icon: LuCreditCard,
    detail: "Booking amounts, not payments",
  },
  {
    label: "Active Teams",
    icon: LuUsers,
    detail: "Teams you belong to",
  },
];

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

function formatBookingDate(value: string) {
  return new Date(`${value}T12:00:00+05:45`).toLocaleDateString("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Kathmandu",
  });
}

function formatPrice(value: number) {
  return `NPR ${value.toLocaleString("en-NP", { maximumFractionDigits: 2 })}`;
}

export default async function PlayerDashboardPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");

  const player = await ensurePlayerAccount(user);
  const now = nepalNow();
  const bookingWhere = { userId: player.id };
  const [upcomingBookings, bookingCount, bookingCost, activeTeamCount, recentBookings, openMatches] =
    await Promise.all([
      prisma.booking.findMany({
        where: {
          ...bookingWhere,
          status: { in: ["PENDING", "CONFIRMED"] },
          bookingDate: { gte: now.date },
        },
        include: {
          venue: { select: { id: true, name: true, city: true, address: true } },
        },
        orderBy: [{ bookingDate: "asc" }, { startTime: "asc" }],
      }),
      prisma.booking.count({ where: bookingWhere }),
      prisma.booking.aggregate({
        where: { ...bookingWhere, status: { in: ["PENDING", "CONFIRMED"] } },
        _sum: { amount: true },
      }),
      prisma.teamMember.count({ where: { userId: player.id } }),
      prisma.booking.findMany({
        where: bookingWhere,
        include: { venue: { select: { name: true, city: true } } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.openMatch.findMany({
        where: {
          booking: {
            status: "CONFIRMED",
            bookingDate: { gte: now.date },
          },
        },
        include: {
          booking: {
            include: { venue: { select: { name: true, city: true } } },
          },
          participants: { select: { userId: true } },
        },
        orderBy: [{ booking: { bookingDate: "asc" } }, { createdAt: "asc" }],
        take: 30,
      }),
    ]);

  const futureBookings = upcomingBookings.filter((booking) =>
    isUpcoming(booking, now),
  );
  const nextBooking = futureBookings[0];
  const joinableMatches = openMatches
    .filter(
      (match) =>
        match.organizerId !== player.id &&
        !match.participants.some(({ userId }) => userId === player.id) &&
        match.participants.length + 1 < match.maxPlayers &&
        isUpcoming(match.booking, now),
    )
    .slice(0, 3);
  const playerName = user.fullName || user.firstName || "Player";
  const summaryValues = [
    futureBookings.length.toLocaleString(),
    bookingCount.toLocaleString(),
    formatPrice(bookingCost._sum.amount ?? 0),
    activeTeamCount.toLocaleString(),
  ];

  return (
    <PlayerDashboardShell
      playerName={playerName}
      email={user.emailAddresses[0]?.emailAddress || ""}
      pageTitle="Player Overview"
      pageDescription="Your bookings, teams, and upcoming games at a glance."
      showExploreVenues
    >
      <section className="relative overflow-hidden rounded-xl border border-zinc-800 bg-[#161F29] p-5 sm:p-7">
        <SlTrophy
          aria-hidden="true"
          className="pointer-events-none absolute -right-3 -top-8 h-48 w-48 text-[#B7F34A]/10 sm:right-6 sm:top-1 sm:h-52 sm:w-52"
        />
        <div className="relative max-w-2xl">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#B7F34A]">
            Ready for your next game?
          </p>
          <h2 className="mt-2 text-2xl font-extrabold text-zinc-100 sm:text-3xl">
            Welcome back, {playerName}
          </h2>
          <p className="mt-2 max-w-xl text-xs leading-5 text-zinc-400 sm:text-sm">
            Find a court, bring your team together, and get back on the pitch.
            Browse venues or share a confirmed booking with players.
          </p>
          <Link
            href="/allvenues"
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-[#B7F34A] px-3 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65]"
          >
            <LuPlus size={15} />
            Explore Venues
          </Link>
        </div>
      </section>

      <section aria-label="Player summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <article
              key={card.label}
              className="rounded-xl border border-zinc-800 bg-[#141D26] p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">
                    {card.label}
                  </p>
                  <p className="mt-2 text-2xl font-extrabold text-zinc-100">
                    {summaryValues[index]}
                  </p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#B7F34A]/10 text-[#B7F34A]">
                  <Icon size={17} />
                </span>
              </div>
              <p className="mt-1 text-[10px] text-zinc-500">{card.detail}</p>
            </article>
          );
        })}
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(260px,0.85fr)]">
        <div className="space-y-5">
          <section className="rounded-xl border border-zinc-800 bg-[#141D26] p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#B7F34A]">
                  Next reservation
                </p>
                <h2 className="mt-1 text-sm font-bold text-zinc-100">Upcoming Booking</h2>
              </div>
              {nextBooking && (
                <span className={`rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase ${
                  nextBooking.status === "CONFIRMED"
                    ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                    : "border-amber-400/20 bg-amber-400/10 text-amber-300"
                }`}>
                  {nextBooking.status === "PENDING" ? "Awaiting confirmation" : "Confirmed"}
                </span>
              )}
            </div>
            {nextBooking ? (
              <div className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-base font-bold text-zinc-100">
                    {nextBooking.venue.name}
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500">
                    <LuMapPin size={13} className="text-[#B7F34A]" />
                    {nextBooking.venue.address}, {nextBooking.venue.city}
                  </p>
                  <p className="mt-3 text-xs text-zinc-300">
                    {formatBookingDate(nextBooking.bookingDate)} ·{" "}
                    {formatTimeLabel(nextBooking.startTime)} · Court {nextBooking.courtNumber}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link
                    href={`/allvenues/${encodeURIComponent(nextBooking.venue.id)}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-[#B7F34A]/50"
                  >
                    Venue <LuArrowUpRight size={13} />
                  </Link>
                  <Link
                    href="/player/bookings"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#B7F34A] px-3 py-2 text-xs font-bold text-zinc-950 hover:bg-[#c9ff65]"
                  >
                    Bookings <LuArrowUpRight size={13} />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center">
                <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#1D2935] text-zinc-400">
                  <LuMapPin size={19} />
                </span>
                <h3 className="mt-3 text-sm font-bold text-zinc-200">No upcoming reservation</h3>
                <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-zinc-500">
                  Explore nearby venues and book a court for your next game.
                </p>
                <Link
                  href="/allvenues"
                  className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#B7F34A] hover:text-[#c9ff65]"
                >
                  Explore venues <LuArrowUpRight size={14} />
                </Link>
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-zinc-800 bg-[#141D26]">
            <div className="flex items-center justify-between border-b border-zinc-800 p-4 sm:p-5">
              <div>
                <h2 className="text-sm font-bold text-zinc-100">Recent Bookings</h2>
                <p className="mt-1 text-[10px] text-zinc-500">Latest reservations on your account</p>
              </div>
              <Link
                href="/player/bookings"
                className="text-[10px] font-bold text-[#B7F34A] hover:text-white"
              >
                View all
              </Link>
            </div>
            {recentBookings.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-500">
                Your booking activity will appear here.
              </p>
            ) : (
              <div className="divide-y divide-zinc-800">
                {recentBookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-zinc-200">
                        {booking.venue.name}
                      </p>
                      <p className="mt-1 text-[10px] text-zinc-500">
                        {booking.venue.city} · {formatBookingDate(booking.bookingDate)} ·{" "}
                        {formatTimeLabel(booking.startTime)}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-1 text-[9px] font-bold uppercase ${
                      booking.status === "CONFIRMED"
                        ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                        : booking.status === "PENDING"
                          ? "border-amber-400/20 bg-amber-400/10 text-amber-300"
                          : "border-zinc-700 bg-zinc-800 text-zinc-400"
                    }`}>
                      {booking.status === "PENDING" ? "Pending" : booking.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-5">
          <section className="overflow-hidden rounded-xl border border-zinc-800 bg-[#141D26]">
            <div className="flex items-center justify-between border-b border-zinc-800 p-4">
              <div>
                <h2 className="text-sm font-bold text-zinc-100">Matches to Join</h2>
                <p className="mt-1 text-[10px] text-zinc-500">Upcoming open games</p>
              </div>
              <Link
                href="/player/match-pool"
                aria-label="View all open matches"
                className="text-[#B7F34A] hover:text-white"
              >
                <LuArrowUpRight size={17} />
              </Link>
            </div>
            {joinableMatches.length === 0 ? (
              <div className="py-8 text-center">
                <SlTrophy className="mx-auto text-zinc-500" size={20} />
                <p className="mt-3 text-xs font-semibold text-zinc-300">
                  No open matches available
                </p>
                <p className="mt-1 text-[10px] text-zinc-500">
                  Share a confirmed booking to invite players.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-zinc-800">
                {joinableMatches.map((match) => (
                  <div key={match.id} className="p-4">
                    <p className="truncate text-xs font-bold text-zinc-200">
                      {match.booking.venue.name}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-[10px] text-zinc-500">
                      <LuCalendarDays size={12} className="text-[#B7F34A]" />
                      {formatBookingDate(match.booking.bookingDate)} ·{" "}
                      {formatTimeLabel(match.booking.startTime)}
                    </p>
                    <p className="mt-2 flex items-center gap-1 text-[10px] text-zinc-400">
                      <LuUsers size={12} /> {match.participants.length + 1}/{match.maxPlayers} players
                    </p>
                  </div>
                ))}
                <Link
                  href="/player/match-pool"
                  className="block p-3 text-center text-[10px] font-bold text-[#B7F34A] hover:bg-white/[0.02]"
                >
                  Browse Match Pool
                </Link>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-zinc-800 bg-[#141D26] p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#B7F34A]/15 text-sm font-extrabold text-[#B7F34A]">
                {playerName.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-zinc-100">{playerName}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#B7F34A]">
                  Player
                </p>
              </div>
            </div>
            <div className="mt-4 rounded-lg border border-zinc-800 bg-[#10171E] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">
                Your MatchPoint account
              </p>
              <p className="mt-1 text-xs text-zinc-300">
                Manage your reservations, teams, and shared games from one place.
              </p>
            </div>
          </section>
        </div>
      </div>
    </PlayerDashboardShell>
  );
}
