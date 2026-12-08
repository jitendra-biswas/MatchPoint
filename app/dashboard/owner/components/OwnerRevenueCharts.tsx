"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BookingRecord } from "../ownerDashboardTypes";
import {
  isCashPaymentCollected,
  isRecordedPayment,
} from "@/lib/owner-payments";

interface OwnerRevenueChartsProps {
  bookings: BookingRecord[];
}

const tooltipStyle = {
  backgroundColor: "#111820",
  border: "1px solid #27272A",
  borderRadius: "12px",
  color: "#FAFAFA",
  fontSize: "12px",
};

const statusColors: Record<BookingRecord["status"], string> = {
  CONFIRMED: "#B7F34A",
  PENDING: "#F59E0B",
  CANCELLED: "#F87171",
};

function isRecordedBooking(booking: BookingRecord) {
  return isRecordedPayment(booking);
}

function revenueByDate(bookings: BookingRecord[]) {
  const revenue = new Map<string, number>();
  const today = new Date();

  bookings
    .filter(isRecordedBooking)
    .forEach((booking) => {
      const collectedDate =
        isCashPaymentCollected(booking) && booking.cashCollectedAt
          ? new Date(booking.cashCollectedAt)
          : bookingCreatedDate(booking.createdAt, today);
      if (!collectedDate) return;
      const date = new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "Asia/Kathmandu",
      }).format(collectedDate);
      revenue.set(
        date,
        (revenue.get(date) || 0) + booking.amount,
      );
    });

  return Array.from(revenue, ([date, amount]) => ({ date, amount }));
}

function revenueByPaymentMethod(bookings: BookingRecord[]) {
  const revenue = new Map<string, number>();

  bookings
    .filter(isRecordedBooking)
    .forEach((booking) => {
      const method = isCashPaymentCollected(booking)
        ? "Cash collected"
        : "eSewa sandbox";
      revenue.set(
        method,
        (revenue.get(method) || 0) + booking.amount,
      );
    });

  return Array.from(revenue, ([method, amount]) => ({ method, amount }));
}

function bookingsByStatus(bookings: BookingRecord[]) {
  return (Object.keys(statusColors) as BookingRecord["status"][]).map((status) => ({
    status,
    count: bookings.filter((booking) => booking.status === status).length,
    color: statusColors[status],
  }));
}

function ChartEmptyState({ message = "No booking data available for this chart." }: { message?: string }) {
  return (
    <div className="flex h-full items-center justify-center text-center text-xs text-zinc-500">
      {message}
    </div>
  );
}

type RevenuePeriod = "7d" | "30d" | "3m";

const periodDays: Record<RevenuePeriod, number> = {
  "7d": 7,
  "30d": 30,
  "3m": 90,
};

function bookingCreatedDate(createdAt: string, today: Date) {
  const relativeDays = createdAt.match(/^(\d+)\s+days?\s+ago$/i);
  if (relativeDays) {
    const date = new Date(today);
    date.setDate(date.getDate() - Number(relativeDays[1]));
    return date;
  }
  if (/^yesterday$/i.test(createdAt)) {
    const date = new Date(today);
    date.setDate(date.getDate() - 1);
    return date;
  }
  if (/^(just now|today|\d+\s+(minutes?|mins?|hours?|hrs?)\s+ago)$/i.test(createdAt)) {
    return new Date(today);
  }

  const parsedDate = new Date(createdAt);
  if (Number.isNaN(parsedDate.getTime())) return null;
  return parsedDate;
}

function dailyRevenue(bookings: BookingRecord[], period: RevenuePeriod) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = periodDays[period];
  const firstDay = new Date(today);
  firstDay.setDate(today.getDate() - days + 1);

  const dailyTotals = new Map<string, number>();
  bookings
    .filter(isRecordedBooking)
    .forEach((booking) => {
      const date =
        isCashPaymentCollected(booking) && booking.cashCollectedAt
          ? new Date(booking.cashCollectedAt)
          : bookingCreatedDate(booking.createdAt, today);
      if (!date) return;

      const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      if (day < firstDay || day > today) return;

      const key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
      dailyTotals.set(key, (dailyTotals.get(key) || 0) + booking.amount);
    });

  return Array.from({ length: days }, (_, index) => {
    const date = new Date(firstDay);
    date.setDate(firstDay.getDate() + index);
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    const label = period === "7d"
      ? new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(date)
      : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date);

    return { label, revenue: dailyTotals.get(key) || 0 };
  });
}

function formatCompactNpr(value: number) {
  if (value >= 1000) {
    const thousands = value / 1000;
    return `NPR ${Number.isInteger(thousands) ? thousands : thousands.toFixed(1)}k`;
  }
  return `NPR ${value}`;
}

export function OwnerRevenueTrendChart({ bookings }: OwnerRevenueChartsProps) {
  const [period, setPeriod] = useState<RevenuePeriod>("7d");
  const data = useMemo(() => dailyRevenue(bookings, period), [bookings, period]);
  const periodOptions: { id: RevenuePeriod; label: string }[] = [
    { id: "7d", label: "Last 7 Days" },
    { id: "30d", label: "Last 30 Days" },
    { id: "3m", label: "Last 3 Months" },
  ];

  return (
    <section className="rounded-2xl border border-zinc-800 bg-[#161F29] p-5 sm:p-7">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-800 pb-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#B7F34A]">
            Financial analytics
          </p>
          <h2 className="mt-1.5 text-lg font-bold text-white sm:text-xl">
            Recorded Booking Payments
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Cash is counted when marked collected; eSewa sandbox payments do not transfer money.
          </p>
        </div>
        <div
          aria-label="Revenue chart date range"
          className="inline-flex w-fit rounded-xl border border-zinc-700 bg-[#111820] p-1"
          role="group"
        >
          {periodOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={period === option.id}
              onClick={() => setPeriod(option.id)}
              className={`rounded-lg px-3 py-2 text-[10px] font-bold transition sm:px-4 sm:text-xs ${
                period === option.id
                  ? "bg-[#B7F34A] text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-5 h-72 sm:h-[340px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="ownerRevenueTrendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#B7F34A" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#B7F34A" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#2B3540" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              interval={period === "7d" ? 0 : period === "30d" ? 3 : 12}
              axisLine={{ stroke: "#525D68" }}
              tickLine={false}
              tick={{ fill: "#71717A", fontSize: 11 }}
            />
            <YAxis
              width={72}
              axisLine={{ stroke: "#525D68" }}
              tickLine={false}
              tick={{ fill: "#71717A", fontSize: 11 }}
              tickFormatter={formatCompactNpr}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              cursor={{ stroke: "#3F3F46" }}
              formatter={(value) => [`NPR ${Number(value).toLocaleString()}`, "Recorded booking payment"]}
            />
            <Area
              type="monotone"
              dataKey="revenue"
              stroke="#B7F34A"
              strokeWidth={3}
              fill="url(#ownerRevenueTrendFill)"
              activeDot={{ r: 5, fill: "#B7F34A", stroke: "#111820", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export default function OwnerRevenueAnalytics({ bookings }: OwnerRevenueChartsProps) {
  const confirmedBookings = bookings.filter((booking) => booking.status === "CONFIRMED");
  const recordedBookings = confirmedBookings.filter(isRecordedBooking);
  const recordedBookingValue = recordedBookings.reduce((total, booking) => total + booking.amount, 0);
  const averageBooking = recordedBookings.length > 0
    ? Math.round(recordedBookingValue / recordedBookings.length)
    : 0;
  const dateData = revenueByDate(bookings);
  const paymentData = revenueByPaymentMethod(bookings);
  const statusData = bookingsByStatus(bookings);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-zinc-100">Payment Analytics</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Cash appears only after collection is recorded. eSewa sandbox payments are verified for testing but do not transfer money.
        </p>
      </div>

      <section aria-label="Payment summary" className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Recorded payment value", value: `NPR ${recordedBookingValue.toLocaleString()}` },
          { label: "Confirmed Bookings", value: confirmedBookings.length.toString() },
          { label: "Average Booking", value: `NPR ${averageBooking.toLocaleString()}` },
        ].map((metric) => (
          <article
            key={metric.label}
            className="rounded-xl border border-zinc-800 bg-[#161F29] p-5"
          >
            <p className="text-xs font-medium text-zinc-400">{metric.label}</p>
            <p className="mt-3 text-2xl font-black text-[#B7F34A]">{metric.value}</p>
          </article>
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-zinc-800 bg-[#161F29] p-5">
          <div>
            <h2 className="text-base font-bold text-zinc-200">Recorded Value by Date</h2>
            <p className="mt-1 text-xs text-zinc-500">Includes cash marked collected and verified eSewa sandbox bookings</p>
          </div>
          <div className="mt-5 h-72">
            {dateData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dateData} margin={{ top: 5, right: 8, bottom: 0, left: -16 }}>
                  <defs>
                    <linearGradient id="ownerRevenueFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#B7F34A" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#B7F34A" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#27272A" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#A1A1AA", fontSize: 10 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#71717A", fontSize: 10 }}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value) => [`NPR ${Number(value).toLocaleString()}`, "Recorded booking payment"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="#B7F34A"
                    strokeWidth={3}
                    fill="url(#ownerRevenueFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <ChartEmptyState />
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-[#161F29] p-5">
          <div>
            <h2 className="text-base font-bold text-zinc-200">Recorded Value by Payment Method</h2>
            <p className="mt-1 text-xs text-zinc-500">Cash collection and eSewa sandbox amounts shown separately</p>
          </div>
          <div className="mt-5 h-72">
            {paymentData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={paymentData}
                  layout="vertical"
                  margin={{ top: 5, right: 12, bottom: 0, left: 0 }}
                >
                  <CartesianGrid stroke="#27272A" strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#71717A", fontSize: 10 }}
                  />
                  <YAxis
                    type="category"
                    dataKey="method"
                    width={110}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#A1A1AA", fontSize: 10 }}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value) => [`NPR ${Number(value).toLocaleString()}`, "Recorded booking payment"]}
                  />
                  <Bar dataKey="amount" fill="#B7F34A" radius={[0, 6, 6, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ChartEmptyState />
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-[#161F29] p-5 xl:col-span-2">
          <div>
            <h2 className="text-base font-bold text-zinc-200">Bookings by Status</h2>
            <p className="mt-1 text-xs text-zinc-500">All bookings in the booking desk</p>
          </div>
          <div className="mt-5 h-64">
            {bookings.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={90}
                    paddingAngle={3}
                  >
                    {statusData.map((entry) => (
                      <Cell key={entry.status} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <ChartEmptyState />
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-4">
            {statusData.map((entry) => (
              <div key={entry.status} className="flex items-center gap-2 text-xs text-zinc-400">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                {entry.status} <span className="font-bold text-zinc-200">{entry.count}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
