import type { ReactNode } from "react";
import PlayerSidebar from "./PlayerSidebar";

interface PlayerDashboardShellProps {
  playerName: string;
  email: string;
  children: ReactNode;
}

export default function PlayerDashboardShell({
  playerName,
  email,
  children,
}: PlayerDashboardShellProps) {
  return (
    <div className="min-h-screen bg-[#0C1114] text-white lg:pl-[260px]">
      <PlayerSidebar name={playerName} email={email} />

      <div className="mx-auto min-h-screen max-w-[1600px]">
        <main className="space-y-5 px-4 pb-5 pt-20 sm:px-7 lg:pt-5">{children}</main>
      </div>
    </div>
  );
}
