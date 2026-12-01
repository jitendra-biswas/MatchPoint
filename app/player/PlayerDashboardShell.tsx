import type { ReactNode } from "react";
import Link from "next/link";
import { LuPlus } from "react-icons/lu";
import PlayerSidebar from "./PlayerSidebar";

interface PlayerDashboardShellProps {
  playerName: string;
  email: string;
  pageTitle: string;
  pageDescription: string;
  showExploreVenues?: boolean;
  children: ReactNode;
}

export default function PlayerDashboardShell({
  playerName,
  email,
  pageTitle,
  pageDescription,
  showExploreVenues = false,
  children,
}: PlayerDashboardShellProps) {
  return (
    <div className="min-h-screen bg-[#0C1114] text-white lg:pl-[260px]">
      <PlayerSidebar name={playerName} email={email} />

      <div className="mx-auto min-h-screen max-w-[1600px]">
        <header className="flex items-center justify-between border-b border-zinc-800/80 px-5 py-3.5 sm:px-7">
          <div className="pl-12 lg:pl-0">
            <h1 className="text-sm font-bold text-zinc-100">{pageTitle}</h1>
            <p className="text-[11px] text-zinc-500">{pageDescription}</p>
          </div>
          {showExploreVenues && (
            <Link
              href="/allvenues"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#B7F34A] px-3 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65]"
            >
              <LuPlus size={15} />
              Explore Venues
            </Link>
          )}
        </header>

        <main className="space-y-5 px-4 py-5 sm:px-7">{children}</main>
      </div>
    </div>
  );
}
