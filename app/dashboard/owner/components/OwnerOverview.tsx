"use client";

import {
  LuArrowRight,
  LuBuilding2,
  LuCalendarCheck,
  LuCalendarDays,
  LuClock3,
  LuDollarSign,
  LuSettings2,
  LuTrendingUp,
} from "react-icons/lu";
import type {
  ActiveTab,
  BookingRecord,
  OwnerUserProps,
  VenueRecord,
} from "../ownerDashboardTypes";
import { OwnerRevenueTrendChart } from "./OwnerRevenueCharts";

interface OwnerOverviewProps {
  user: OwnerUserProps;
  venues: VenueRecord[];
  bookings: BookingRecord[];
  verifiedBookingValueToday: number;
  totalCourts: number;
  pendingCount: number;
  onTabChange: (tab: ActiveTab) => void;
  onRegister: () => void;
}

const statusStyles: Record<BookingRecord["status"], string> = {
  CONFIRMED: "border-emerald-500/20 bg-emerald-500/10 text-emerald-400",
  PENDING: "border-amber-500/20 bg-amber-500/10 text-amber-400",
  CANCELLED: "border-red-500/20 bg-red-500/10 text-red-400",
};

export default function OwnerOverview({
  user,
  venues,
  bookings,
  verifiedBookingValueToday,
  totalCourts,
  pendingCount,
  onTabChange,
  onRegister,
}: OwnerOverviewProps) {
  const todaysBookings = bookings.filter(
    (booking) => booking.date === "Today" && booking.status !== "CANCELLED",
  ).length;
  const recentBookings = bookings
    .filter((booking) => booking.status !== "CANCELLED")
    .slice(0, 4);
  const cashDueBookings = bookings.filter(
    (booking) =>
      booking.status === "CONFIRMED" &&
      booking.paymentMethod === "CASH" &&
      booking.cashPaymentStatus === "DUE",
  );
  const cashDueValue = cashDueBookings.reduce(
    (total, booking) => total + booking.amount,
    0,
  );

  const metrics = [
    {
      label: "Verified booking value today",
      value: `NPR ${verifiedBookingValueToday.toLocaleString()}`,
      detail: "Confirmed eSewa sandbox only",
      icon: LuDollarSign,
      iconTone: "text-[#B7F34A] bg-[#B7F34A]/10",
    },
    {
      label: "Cash due at venue",
      value: `NPR ${cashDueValue.toLocaleString()}`,
      detail: `${cashDueBookings.length} bookings awaiting collection`,
      icon: LuDollarSign,
      iconTone: cashDueBookings.length > 0
        ? "text-amber-400 bg-amber-400/10"
        : "text-emerald-400 bg-emerald-400/10",
    },
    {
      label: "Bookings today",
      value: todaysBookings.toString(),
      detail: "Confirmed and pending",
      icon: LuCalendarDays,
      iconTone: "text-sky-400 bg-sky-400/10",
    },
    {
      label: "Payment pending",
      value: pendingCount.toString(),
      detail: pendingCount === 1
        ? "Booking awaiting payment choice or eSewa verification"
        : "Bookings awaiting payment choice or eSewa verification",
      icon: LuClock3,
      iconTone: pendingCount > 0
        ? "text-amber-400 bg-amber-400/10"
        : "text-emerald-400 bg-emerald-400/10",
    },
    {
      label: "Courts",
      value: totalCourts.toString(),
      detail: `Across ${venues.length} venues`,
      icon: LuBuilding2,
      iconTone: "text-violet-400 bg-violet-400/10",
    },
  ];

  const shortcuts: {
    label: string;
    description: string;
    icon: typeof LuCalendarCheck;
    tab: ActiveTab;
  }[] = [
    {
      label: "Slots availability",
      description: "Review court schedules",
      icon: LuCalendarCheck,
      tab: "slots-availability",
    },
    {
      label: "Revenue analytics",
      description: "Explore booking revenue",
      icon: LuTrendingUp,
      tab: "revenue-analytics",
    },
    {
      label: "Arena settings",
      description: "Update venue details",
      icon: LuSettings2,
      tab: "arena-settings",
    },
  ];

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-5 rounded-2xl border border-zinc-800 bg-gradient-to-br from-[#18242E] via-[#141D26] to-[#111820] p-5 sm:p-7 lg:flex-row lg:items-center">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#B7F34A]">
            Owner overview
          </p>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">
            Welcome back, {user.name || "Arena Manager"}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-400">
            Here&apos;s the latest across your venues. Review bookings and keep your courts running smoothly.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            onClick={() => onTabChange("booking-desk")}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-zinc-700 bg-[#10171E] px-4 text-xs font-bold text-zinc-200 transition hover:border-[#B7F34A]/50 hover:text-white"
          >
            <LuCalendarDays className="text-[#B7F34A]" size={16} />
            Booking desk
          </button>
          <button
            onClick={onRegister}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#B7F34A] px-4 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65]"
          >
            <LuBuilding2 size={16} />
            Add venue
          </button>
        </div>
      </section>

      <section aria-label="Venue performance" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <article
              key={metric.label}
              className="rounded-xl border border-zinc-800 bg-[#141D26] p-4 sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-zinc-400">{metric.label}</p>
                  <p className="mt-3 text-2xl font-black tracking-tight text-zinc-100">
                    {metric.value}
                  </p>
                </div>
                <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${metric.iconTone}`}>
                  <Icon size={17} />
                </span>
              </div>
              <p className="mt-2 text-[11px] text-zinc-500">{metric.detail}</p>
            </article>
          );
        })}
      </section>

      <OwnerRevenueTrendChart bookings={bookings} />

      <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1.55fr)_minmax(340px,0.9fr)]">
        <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#141D26]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-zinc-100">Latest reservations</h2>
              <p className="mt-1 text-xs text-zinc-500">Recent bookings across your venues</p>
            </div>
            <button
              onClick={() => onTabChange("booking-desk")}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#B7F34A] transition hover:text-white"
            >
              View booking desk <LuArrowRight size={14} />
            </button>
          </div>

          {pendingCount > 0 && (
            <button
              onClick={() => onTabChange("booking-desk")}
              className="mx-4 mt-4 flex w-[calc(100%-2rem)] items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 text-left transition hover:bg-amber-500/10"
            >
              <span>
                <span className="block text-xs font-bold text-amber-300">
                  {pendingCount} {pendingCount === 1 ? "booking is" : "bookings are"} awaiting payment
                </span>
                <span className="mt-1 block text-[11px] text-zinc-500">
                  Payments are verified automatically; reject bookings you cannot accommodate.
                </span>
              </span>
              <LuArrowRight className="shrink-0 text-amber-300" size={16} />
            </button>
          )}

          {recentBookings.length > 0 ? (
            <div className="divide-y divide-zinc-800/80 px-5">
              {recentBookings.map((booking) => (
                <article
                  key={booking.id}
                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-xs font-bold text-zinc-100">
                        {booking.customerName}
                      </h3>
                      <span className="font-mono text-[10px] text-zinc-600">{booking.id}</span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-zinc-400">
                      {booking.venueName} <span className="text-zinc-600">/</span> {booking.courtName}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <p className="text-xs font-bold text-zinc-200">
                        NPR {booking.amount.toLocaleString()}
                      </p>
                      <p className="mt-1 text-[10px] text-zinc-500">
                        {booking.date} · {booking.timeSlot}
                      </p>
                    </div>
                    <span className={`rounded-full border px-2 py-1 text-[9px] font-bold uppercase tracking-wide ${statusStyles[booking.status]}`}>
                      {booking.status}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="px-5 py-12 text-center text-xs text-zinc-500">
              No reservations to show yet.
            </p>
          )}
        </section>

        <div className="space-y-5">
          <section className="rounded-2xl border border-zinc-800 bg-[#141D26] p-5">
            <h2 className="text-sm font-bold text-zinc-100">Quick access</h2>
            <div className="mt-3 divide-y divide-zinc-800">
              {shortcuts.map((shortcut) => {
                const Icon = shortcut.icon;
                return (
                  <button
                    key={shortcut.tab}
                    onClick={() => onTabChange(shortcut.tab)}
                    className="group flex w-full items-center gap-3 py-3 text-left"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1D2935] text-zinc-400 transition group-hover:text-[#B7F34A]">
                      <Icon size={17} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-zinc-200">
                        {shortcut.label}
                      </span>
                      <span className="mt-0.5 block text-[10px] text-zinc-500">
                        {shortcut.description}
                      </span>
                    </span>
                    <LuArrowRight
                      size={15}
                      className="text-zinc-600 transition group-hover:translate-x-0.5 group-hover:text-[#B7F34A]"
                    />
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
