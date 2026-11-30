"use client";

import {
  LuBuilding2,
  LuCalendarCheck,
  LuCalendarDays,
  LuDollarSign,
  LuPlus,
  LuSparkles,
  LuClock,
} from "react-icons/lu";
import type { ActiveTab, BookingRecord, OwnerUserProps, VenueRecord } from "../ownerDashboardTypes";

interface OwnerOverviewProps {
  user: OwnerUserProps;
  venues: VenueRecord[];
  bookings: BookingRecord[];
  totalRevenueToday: number;
  totalCourts: number;
  pendingCount: number;
  onTabChange: (tab: ActiveTab) => void;
  onRegister: () => void;
}

export default function OwnerOverview({
  user,
  venues,
  bookings,
  totalRevenueToday,
  totalCourts,
  pendingCount,
  onTabChange,
  onRegister,
}: OwnerOverviewProps) {
  const metrics = [
    { label: "Today's Revenue", icon: LuDollarSign, value: `NPR ${totalRevenueToday.toLocaleString()}`, detail: "+18.4% vs last week", accent: "text-emerald-400" },
    { label: "Slot Occupancy", icon: LuClock, value: "82.5%", detail: "Peak hours (5pm-9pm) full", accent: "text-[#B7F34A]" },
    { label: "Active Courts", icon: LuBuilding2, value: `${totalCourts} Courts`, detail: `Across ${venues.length} Arenas`, accent: "text-zinc-200" },
    { label: "Pending Approvals", icon: LuCalendarCheck, value: `${pendingCount} Bookings`, detail: "Requires confirmation", accent: "text-zinc-200" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-6 rounded-2xl border border-zinc-800 bg-[#161F29] p-6 shadow-xl md:flex-row md:items-center md:p-8">
        <div>
          <span className="mb-2 inline-flex items-center gap-1 rounded-md border border-[#B7F34A]/30 bg-[#B7F34A]/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#B7F34A]">
            <LuSparkles /> Owner Operations Center
          </span>
          <h1 className="text-2xl font-black text-zinc-200 md:text-3xl">
            Welcome back, {user.name || "Arena Manager"}!
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={() => onTabChange("booking-desk")} className="flex items-center gap-2 rounded-xl border border-zinc-700 bg-[#111820] px-4 py-2.5 text-xs font-bold transition hover:border-[#B7F34A]">
            <LuCalendarDays className="text-[#B7F34A]" /> Booking Desk
          </button>
          <button onClick={onRegister} className="flex items-center gap-2 rounded-xl bg-[#B7F34A] px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65]">
            <LuPlus /> Register Futsal
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <div key={metric.label} className="rounded-2xl border border-zinc-800 bg-[#161F29] p-6 shadow-md transition hover:border-zinc-700">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">{metric.label}</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-[#111820] text-[#B7F34A]">
                  <Icon size={16} />
                </div>
              </div>
              <h2 className={`mt-3 text-2xl font-black ${metric.accent}`}>{metric.value}</h2>
              <p className="mt-2 text-xs text-zinc-400">{metric.detail}</p>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-zinc-800 bg-[#161F29] p-6">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div>
            <h2 className="text-base font-bold text-zinc-200">Today&apos;s Match Fixtures</h2>
            <p className="text-xs text-zinc-400">Live court booking status for today</p>
          </div>
          <button onClick={() => onTabChange("booking-desk")} className="text-xs font-bold text-[#B7F34A] hover:underline">
            Open Booking Desk →
          </button>
        </div>
        <div className="mt-2 divide-y divide-zinc-800">
          {bookings.slice(0, 4).map((booking) => (
            <div key={booking.id} className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-xs font-bold text-zinc-200">{booking.customerName}</h3>
                <p className="mt-0.5 text-[11px] text-zinc-400">{booking.courtName} • {booking.timeSlot}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-black text-zinc-200">NPR {booking.amount}</span>
                <span className="rounded-full border border-zinc-700 px-2 py-0.5 text-[10px] font-bold text-zinc-400">{booking.status}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
