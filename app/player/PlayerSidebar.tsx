"use client";

import { useState } from "react";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import type { IconType } from "react-icons";
import { SlTrophy } from "react-icons/sl";
import {
  LuCalendarDays,
  LuCreditCard,
  LuGlobe,
  LuLayoutDashboard,
  LuMapPin,
  LuMenu,
  LuUsers,
  LuX,
} from "react-icons/lu";

interface PlayerSidebarProps {
  name: string;
  email: string;
}

type NavigationItem =
  { label: string; href: string; icon: IconType };

const navigation: NavigationItem[] = [
  { label: "Overview", href: "/player", icon: LuLayoutDashboard },
  { label: "Explore Venues", href: "/allvenues", icon: LuMapPin },
  { label: "My Bookings", href: "/player/bookings", icon: LuCalendarDays },
  { label: "My Teams", href: "/player/teams", icon: LuUsers },
  { label: "Match Pool", href: "/player/match-pool", icon: SlTrophy },
  { label: "Payments & Splits", href: "/player/payments", icon: LuCreditCard },
];

export default function PlayerSidebar({ name, email }: PlayerSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setMobileOpen(true)}
        className="fixed left-4 top-4 z-40 flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-800 bg-[#111820] text-white lg:hidden"
        aria-label="Open sidebar"
        aria-expanded={mobileOpen}
      >
        <LuMenu size={20} />
      </button>

      {mobileOpen && (
        <button
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          aria-label="Close sidebar"
        />
      )}

      <aside
        aria-label="Player dashboard sidebar"
        className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-zinc-800 bg-[#111820] transition-transform duration-300 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex h-20 shrink-0 items-center justify-between border-b border-zinc-800 px-5">
          <Link
            href="/"
            aria-label="Go to MatchPoint home"
            className="flex min-w-0 items-center gap-3"
            onClick={() => setMobileOpen(false)}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-700 bg-[#1A252E]">
              <SlTrophy className="text-xl text-[#B7F34A]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-black uppercase tracking-tight text-white">
                Match<span className="text-[#B7F34A]">Point</span>
              </h1>
              <p className="text-[9px] font-bold uppercase tracking-[2px] text-zinc-500">
                Player Dashboard
              </p>
            </div>
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="text-zinc-400 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <LuX size={20} />
          </button>
        </div>

        <nav aria-label="Player dashboard navigation" className="flex-1 space-y-7 overflow-y-auto px-3 py-7">
          <div>
            <p className="mb-3 px-3 text-[10px] font-extrabold tracking-[1.5px] text-zinc-600">
              MAIN MENU
            </p>
            <div className="space-y-1">
              {navigation.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                const className = `group relative flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-all ${
                  isActive
                    ? "bg-[#B7F34A]/10 text-[#B7F34A]"
                    : "text-zinc-400 hover:bg-[#1A252E] hover:text-white"
                }`;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={className}
                  >
                    {isActive && (
                      <span className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-[#B7F34A]" />
                    )}
                    <Icon size={19} className="shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </nav>

        <div className="shrink-0 border-t border-zinc-800 p-4">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="mb-4 flex h-10 items-center gap-3 rounded-xl px-3 text-xs font-semibold text-zinc-400 transition hover:bg-[#1A252E] hover:text-[#B7F34A]"
          >
            <LuGlobe size={18} />
            <span>Visit Public Site</span>
          </Link>
          <div className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-[#0C1114] p-3">
            <UserButton
              appearance={{
                elements: {
                  avatarBox: "h-9 w-9",
                },
              }}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">{name}</p>
              <p className="truncate text-[10px] text-zinc-500">{email}</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
