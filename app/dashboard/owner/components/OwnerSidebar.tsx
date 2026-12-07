"use client";

import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { motion } from "motion/react";
import { SlTrophy } from "react-icons/sl";
import { OWNER_TAB_ROUTES } from "../ownerDashboardTypes";
import {
  LuCalendarDays,
  LuLayoutDashboard,
  LuPlus,
  LuSettings,
  LuTrendingUp,
  LuX,
  LuClock,
} from "react-icons/lu";
import type { ActiveTab, OwnerUserProps } from "../ownerDashboardTypes";

interface OwnerSidebarProps {
  user: OwnerUserProps;
  activeTab: ActiveTab;
  sidebarOpen: boolean;
  pendingCount: number;
  onClose: () => void;
  onRegister: () => void;
}

export default function OwnerSidebar({
  user,
  activeTab,
  sidebarOpen,
  pendingCount,
  onClose,
  onRegister,
}: OwnerSidebarProps) {
  const tabs = [
    { id: "overview" as const, label: "Overview", icon: LuLayoutDashboard, badge: null },
    { id: "booking-desk" as const, label: "Booking Desk", icon: LuCalendarDays, badge: pendingCount || null },
    { id: "slots-availability" as const, label: "Slots Availability", icon: LuClock, badge: null },
    { id: "revenue-analytics" as const, label: "Revenue Analytics", icon: LuTrendingUp, badge: null },
    { id: "arena-settings" as const, label: "Arena Settings", icon: LuSettings, badge: null },
  ];

  return (
    <aside
      className={`fixed left-0 top-0 z-50 h-screen w-72 border-r border-zinc-800 bg-[#111820] flex flex-col justify-between transition-transform duration-300 md:sticky ${
        sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      }`}
    >
      <div className="flex h-full flex-col overflow-y-auto p-5">
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-6">
          <Link href="/" aria-label="Match Point home" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-700 bg-[#161F29]">
              <SlTrophy className="text-lg text-[#B7F34A]" />
            </div>
            <div>
              <h1 className="text-base font-extrabold uppercase tracking-tight">
                Match <span className="text-[#B7F34A]">Point</span>
              </h1>
              <span className="rounded-full border border-zinc-700/60 bg-[#1D2935] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Owner Portal
              </span>
            </div>
          </Link>
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-200 md:hidden" aria-label="Close sidebar">
            <LuX size={20} />
          </button>
        </div>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={onRegister}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#B7F34A] px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65]"
        >
          <LuPlus size={16} />
          Register New Futsal
        </motion.button>

        <nav className="mt-6 flex flex-1 flex-col gap-1.5">
          <span className="mb-1 px-3 text-[10px] font-bold uppercase tracking-widest text-zinc-500">Main Menu</span>
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <Link
                key={item.id}
                href={OWNER_TAB_ROUTES[item.id]}
                onClick={onClose}
                aria-current={active ? "page" : undefined}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-[14px] font-semibold transition ${
                  active
                    ? "border border-[#B7F34A]/40 bg-[#161F29] font-bold text-[#B7F34A]"
                    : "border border-transparent text-zinc-400 hover:bg-zinc-800/40 hover:text-zinc-200"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={active ? "text-[#B7F34A]" : "text-zinc-400"} />
                  {item.label}
                </span>
                {item.badge !== null && (
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${active ? "bg-[#B7F34A] text-zinc-950" : "bg-amber-500 text-zinc-950"}`}>
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto flex items-center justify-between border-t border-zinc-800/80 pt-4">
          <div className="flex min-w-0 items-center gap-3">
            <UserButton />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-zinc-200">{user.name || "Futsal Owner"}</p>
              <p className="truncate text-[10px] text-zinc-500">{user.email}</p>
            </div>
          </div>
          <span className="rounded border border-[#B7F34A]/30 bg-[#B7F34A]/10 px-1.5 py-0.5 text-[9px] font-black uppercase text-[#B7F34A]">
            Owner
          </span>
        </div>
      </div>
    </aside>
  );
}
