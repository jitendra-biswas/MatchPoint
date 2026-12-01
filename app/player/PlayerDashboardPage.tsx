import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { IconType } from "react-icons";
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
import PlayerDashboardShell from "./PlayerDashboardShell";

export type PlayerDashboardSection =
  | "overview"
  | "bookings"
  | "teams"
  | "match-pool"
  | "payments";

interface PlayerDashboardPageProps {
  section: PlayerDashboardSection;
}

const sectionDetails: Record<
  Exclude<PlayerDashboardSection, "overview">,
  { title: string; description: string; message: string; icon: IconType }
> = {
  bookings: {
    title: "My Bookings",
    description: "View your upcoming reservations and booking history.",
    message: "Your booking requests and history are loaded from your MatchPoint account.",
    icon: LuCalendarDays,
  },
  teams: {
    title: "My Teams",
    description: "Manage your team memberships and match groups.",
    message: "Team creation and memberships are not available yet.",
    icon: LuUsers,
  },
  "match-pool": {
    title: "Match Pool",
    description: "Find open games and players looking to join a match.",
    message: "Open match discovery is not available yet.",
    icon: SlTrophy,
  },
  payments: {
    title: "Payments & Splits",
    description: "Review payments and shared match costs.",
    message: "Payment history and split tracking are not connected yet.",
    icon: LuCreditCard,
  },
};

const summaryCards = [
  {
    label: "Upcoming Bookings",
    icon: LuCalendarCheck,
    detail: "Your upcoming court reservations",
  },
  {
    label: "Matches Played",
    icon: SlTrophy,
    detail: "Your completed matches",
  },
  {
    label: "Total Spending",
    icon: LuCreditCard,
    detail: "Payments for your games",
  },
  {
    label: "Active Teams",
    icon: LuUsers,
    detail: "Teams you play with",
  },
];

export default async function PlayerDashboardPage({
  section,
}: PlayerDashboardPageProps) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");

  const playerName = user.fullName || user.firstName || "Player";
  const pageTitle = section === "overview" ? "Player Overview" : sectionDetails[section].title;
  const pageDescription = section === "overview"
    ? "Ready for your next game?"
    : sectionDetails[section].description;

  return (
    <PlayerDashboardShell
      playerName={playerName}
      email={user.emailAddresses[0]?.emailAddress || ""}
      pageTitle={pageTitle}
      pageDescription={pageDescription}
      showExploreVenues={section === "overview"}
    >
      {section === "overview" ? (
        <PlayerOverview playerName={playerName} />
      ) : (
        <PlayerSectionEmptyState section={section} />
      )}
    </PlayerDashboardShell>
  );
}

function PlayerOverview({ playerName }: { playerName: string }) {
  return (
    <>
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
            Browse venues to plan your next match.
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
        {summaryCards.map((card) => {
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
                  <p className="mt-2 text-2xl font-extrabold text-zinc-100">—</p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#B7F34A]/10 text-[#B7F34A]">
                  <Icon size={17} />
                </span>
              </div>
              <p className="mt-1 text-[10px] text-zinc-500">{card.detail} · Coming soon</p>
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
                  Next confirmed slot
                </p>
                <h2 className="mt-1 text-sm font-bold text-zinc-100">Upcoming Booking</h2>
              </div>
              <span className="rounded-full bg-zinc-800 px-2.5 py-1 text-[9px] font-bold uppercase text-zinc-400">
                No booking data
              </span>
            </div>
            <div className="py-8 text-center">
              <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#1D2935] text-zinc-400">
                <LuMapPin size={19} />
              </span>
              <h3 className="mt-3 text-sm font-bold text-zinc-200">Your next match starts here</h3>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-zinc-500">
                Player booking details will appear here when they are available.
                For now, explore local venues and find a court.
              </p>
              <Link
                href="/allvenues"
                className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#B7F34A] hover:text-[#c9ff65]"
              >
                Explore venues <LuArrowUpRight size={14} />
              </Link>
            </div>
          </section>

          <section className="rounded-xl border border-zinc-800 bg-[#141D26] p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h2 className="text-sm font-bold text-zinc-100">Recent Activity</h2>
              <span className="text-[10px] text-zinc-500">Latest updates</span>
            </div>
            <p className="py-8 text-center text-xs text-zinc-500">
              Your recent bookings and match activity will appear here.
            </p>
          </section>
        </div>

        <div className="space-y-5">
          <section className="rounded-xl border border-zinc-800 bg-[#141D26] p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h2 className="text-sm font-bold text-zinc-100">Matches to Join</h2>
              <span className="text-[10px] font-semibold text-zinc-500">Coming soon</span>
            </div>
            <div className="py-8 text-center">
              <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#1D2935] text-zinc-400">
                <SlTrophy size={18} />
              </span>
              <p className="mt-3 text-xs font-semibold text-zinc-300">
                Open matches will show up here.
              </p>
              <p className="mt-1 text-[10px] text-zinc-500">Match Pool is coming soon.</p>
            </div>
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
                Find venues and plan your next game from your player dashboard.
              </p>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

function PlayerSectionEmptyState({
  section,
}: {
  section: Exclude<PlayerDashboardSection, "overview">;
}) {
  const details = sectionDetails[section];
  const Icon = details.icon;

  return (
    <section className="mx-auto flex min-h-[420px] max-w-3xl flex-col items-center justify-center rounded-2xl border border-zinc-800 bg-[#141D26] px-6 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#B7F34A]/20 bg-[#B7F34A]/10 text-[#B7F34A]">
        <Icon size={24} />
      </span>
      <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#B7F34A]">
        Player dashboard
      </p>
      <h2 className="mt-2 text-2xl font-extrabold text-zinc-100">{details.title}</h2>
      <p className="mt-2 max-w-lg text-sm leading-6 text-zinc-400">
        {details.description}
      </p>
      <p className="mt-6 max-w-lg rounded-xl border border-zinc-800 bg-[#10171E] px-5 py-4 text-xs leading-5 text-zinc-500">
        {details.message}
      </p>
      <Link
        href="/player"
        className="mt-6 inline-flex items-center gap-2 text-xs font-bold text-[#B7F34A] transition hover:text-white"
      >
        Back to Overview <LuArrowUpRight size={14} />
      </Link>
    </section>
  );
}
