import { clerkClient } from "@clerk/nextjs/server";
import { requireAppRolePage } from "@/lib/app-authorization";
import AdminSidebar from "../components/AdminSidebar";
import AnalyticsCharts from "./analytics-charts";
import { prisma } from "@/lib/prisma";
import { nepalNow } from "@/lib/booking-time";
import {
  calculateCashBalance,
  sumCompletedEsewaPayments,
} from "@/lib/payment-amounts";
import {
  LuBuilding2,
  LuCalendarCheck,
  LuCircleDollarSign,
  LuUsers,
} from "react-icons/lu";

export const instant = false;

function addMonths(dateKey: string, offset: number) {
  const [year, month] = dateKey.slice(0, 7).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 1))
    .toISOString()
    .slice(0, 10);
}

function addDays(dateKey: string, offset: number) {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function nepalMidnight(dateKey: string) {
  return new Date(`${dateKey}T00:00:00+05:45`);
}

function formatAmount(value: number) {
  return `NPR ${value.toLocaleString("en-NP", { maximumFractionDigits: 2 })}`;
}

export default async function AdminAnalyticsPage() {
  await requireAppRolePage("admin");

  const today = nepalNow().date;
  const currentMonthStart = addMonths(today, 0);
  const nextMonthStart = addMonths(today, 1);
  const monthRanges = Array.from({ length: 6 }, (_, index) => {
    const start = addMonths(today, index - 5);
    return { start, end: addMonths(start, 1) };
  });
  const activityStart = addDays(today, -6);
  const activityDates = Array.from({ length: 7 }, (_, index) =>
    addDays(activityStart, index),
  );
  const clerk = await clerkClient();

  const [
    allAccounts,
    newAccounts,
    totalVenues,
    pendingVenues,
    bookingsThisMonth,
    bookingActivityByDate,
    bookingStatusCounts,
    monthlyEsewaTotals,
    unlinkedEsewaPayments,
    cashPaymentRecords,
  ] = await Promise.all([
    clerk.users.getUserList({ limit: 1 }),
    clerk.users.getUserList({
      limit: 1,
      createdAtAfter: nepalMidnight(currentMonthStart).getTime(),
      createdAtBefore: nepalMidnight(nextMonthStart).getTime(),
    }),
    prisma.venue.count(),
    prisma.venue.count({ where: { verificationStatus: "PENDING" } }),
    prisma.booking.count({
      where: {
        bookingDate: { gte: currentMonthStart, lt: nextMonthStart },
      },
    }),
    prisma.booking.groupBy({
      by: ["bookingDate"],
      where: { bookingDate: { gte: activityStart, lte: today } },
      _count: { _all: true },
      orderBy: { bookingDate: "asc" },
    }),
    prisma.booking.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    Promise.all(
      monthRanges.map(({ start, end }) =>
        prisma.paymentAttempt.aggregate({
          where: {
            status: "COMPLETE",
            updatedAt: {
              gte: nepalMidnight(start),
              lt: nepalMidnight(end),
            },
          },
          _sum: { amount: true },
        }),
      ),
    ),
    prisma.bookingCheckout.findMany({
      where: {
        OR: [
          { status: "BOOKING_INACTIVE" },
          { status: "COMPLETE", bookingId: null },
        ],
        updatedAt: {
          gte: nepalMidnight(monthRanges[0].start),
          lt: nepalMidnight(monthRanges[monthRanges.length - 1].end),
        },
      },
      select: { amount: true, updatedAt: true },
    }),
    prisma.booking.findMany({
      where: {
        status: "CONFIRMED",
        cashPaymentStatus: "PAID",
        cashCollectedAt: {
          gte: nepalMidnight(monthRanges[0].start),
          lt: nepalMidnight(monthRanges[monthRanges.length - 1].end),
        },
      },
      select: {
        amount: true,
        cashCollectedAt: true,
        paymentAttempts: {
          where: { status: "COMPLETE" },
          select: { amount: true, status: true },
        },
      },
    }),
  ]);

  const bookingCountsByDate = new Map(
    bookingActivityByDate.map(({ bookingDate, _count }) => [
      bookingDate,
      _count._all,
    ]),
  );
  const bookingActivity = activityDates.map((date) => ({
    day: new Date(`${date}T12:00:00.000Z`).toLocaleDateString("en-US", {
      weekday: "short",
      timeZone: "UTC",
    }),
    bookings: bookingCountsByDate.get(date) ?? 0,
  }));
  const statusLabels = {
    PENDING: "Awaiting payment",
    CONFIRMED: "Confirmed",
    CANCELLED: "Cancelled",
  } as const;
  const statusColors = {
    PENDING: "#FBBF24",
    CONFIRMED: "#34D399",
    CANCELLED: "#71717A",
  } as const;
  const bookingStatuses = bookingStatusCounts.map(({ status, _count }) => ({
    name: statusLabels[status],
    value: _count._all,
    color: statusColors[status],
  }));
  const cashAmountsByMonth = monthRanges.map(() => 0);
  const unlinkedEsewaAmountsByMonth = monthRanges.map(() => 0);
  for (const checkout of unlinkedEsewaPayments) {
    const monthIndex = monthRanges.findIndex(
      ({ start, end }) =>
        checkout.updatedAt >= nepalMidnight(start) &&
        checkout.updatedAt < nepalMidnight(end),
    );
    if (monthIndex >= 0) {
      unlinkedEsewaAmountsByMonth[monthIndex] += Number(checkout.amount);
    }
  }
  for (const booking of cashPaymentRecords) {
    const cashCollectedAt = booking.cashCollectedAt;
    if (!cashCollectedAt) continue;
    const monthIndex = monthRanges.findIndex(
      ({ start, end }) =>
        cashCollectedAt >= nepalMidnight(start) &&
        cashCollectedAt < nepalMidnight(end),
    );
    if (monthIndex < 0) continue;
    const cashBalance = calculateCashBalance(
      booking.amount,
      sumCompletedEsewaPayments(booking.paymentAttempts),
    );
    cashAmountsByMonth[monthIndex] += Number(cashBalance);
  }
  const monthlyPayments = monthRanges.map(({ start }, index) => ({
    month: new Intl.DateTimeFormat("en-US", {
      month: "short",
      year: "2-digit",
      timeZone: "UTC",
    }).format(new Date(`${start}T12:00:00.000Z`)),
    esewaAmount:
      Number(monthlyEsewaTotals[index]._sum.amount ?? 0) +
      unlinkedEsewaAmountsByMonth[index],
    cashAmount: cashAmountsByMonth[index],
  }));
  const currentMonthPayments = monthlyPayments[monthlyPayments.length - 1];
  const paymentsThisMonth = currentMonthPayments?.esewaAmount ?? 0;
  const cashThisMonth = currentMonthPayments?.cashAmount ?? 0;
  const metrics = [
    {
      label: "Bookings scheduled this month",
      value: bookingsThisMonth.toLocaleString(),
      detail: "Based on the selected booking dates",
      icon: LuCalendarCheck,
      accent: "text-[#B7F34A]",
    },
    {
      label: "Verified eSewa payments this month",
      value: formatAmount(paymentsThisMonth),
      detail: "Verified sandbox payments, including unmatched checkouts",
      icon: LuCircleDollarSign,
      accent: "text-emerald-400",
    },
    {
      label: "Cash collected this month",
      value: formatAmount(cashThisMonth),
      detail: "Recorded by venue owners at collection",
      icon: LuCircleDollarSign,
      accent: "text-amber-300",
    },
    {
      label: "Registered accounts",
      value: allAccounts.totalCount.toLocaleString(),
      detail: `${newAccounts.totalCount.toLocaleString()} created this month`,
      icon: LuUsers,
      accent: "text-sky-400",
    },
    {
      label: "Registered venues",
      value: totalVenues.toLocaleString(),
      detail: `${pendingVenues.toLocaleString()} awaiting verification`,
      icon: LuBuilding2,
      accent: "text-violet-400",
    },
  ];

  return (
    <div className="min-h-screen bg-[#0C1114] text-white">
      <AdminSidebar />

      <div className="min-h-screen lg:pl-[260px]">
        <main className="mx-auto max-w-[1600px] space-y-6 p-5 pt-20 lg:p-8">
          <section className="rounded-2xl border border-zinc-800 bg-[#111820] p-6 sm:p-8">
            <span className="mb-3 inline-block rounded-md border border-[#B7F34A]/30 bg-[#B7F34A]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#B7F34A]">
              Performance
            </span>
            <h1 className="text-2xl font-extrabold text-zinc-100 sm:text-3xl">Analytics</h1>
            <p className="mt-2 text-sm text-zinc-400">
              Review live booking, verified payment, account, and venue data.
            </p>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {metrics.map((metric) => {
              const Icon = metric.icon;
              return (
                <div key={metric.label} className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-zinc-400">{metric.label}</p>
                    <Icon className={`text-lg ${metric.accent}`} />
                  </div>
                  <p className="mt-3 text-2xl font-black text-white">{metric.value}</p>
                  <p className="mt-1 text-xs text-zinc-500">{metric.detail}</p>
                </div>
              );
            })}
          </section>

          <AnalyticsCharts
            bookingActivity={bookingActivity}
            bookingStatuses={bookingStatuses}
            monthlyPayments={monthlyPayments}
          />
        </main>
      </div>
    </div>
  );
}
