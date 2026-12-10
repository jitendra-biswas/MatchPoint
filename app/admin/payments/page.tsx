import { redirect } from "next/navigation";
import Link from "next/link";
import { LuClock3, LuSearch, LuWallet } from "react-icons/lu";
import { formatTimeLabel } from "@/lib/booking-time";
import { prisma } from "@/lib/prisma";
import { requireAppRolePage } from "@/lib/app-authorization";
import { Prisma } from "@/app/generated/prisma/client";
import AdminSidebar from "../components/AdminSidebar";
import {
  calculateCashBalance,
  sumCompletedEsewaPayments,
} from "@/lib/payment-amounts";

export const instant = false;

const PAYMENTS_PER_PAGE = 25;
const BOOKING_STATUSES = ["ALL", "PENDING", "CONFIRMED", "CANCELLED"] as const;
type BookingStatus = Exclude<(typeof BOOKING_STATUSES)[number], "ALL">;
const PAYMENT_METHODS = ["ALL", "ESEWA", "CASH", "REWARD"] as const;

const STATUS_STYLES: Record<BookingStatus, string> = {
  PENDING: "border-amber-400/20 bg-amber-400/10 text-amber-300",
  CONFIRMED: "border-emerald-500/20 bg-emerald-500/10 text-emerald-300",
  CANCELLED: "border-zinc-700 bg-zinc-800 text-zinc-400",
};

function getSafeOffset(value?: string) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return 0;
  return Math.floor(parsed / PAYMENTS_PER_PAGE) * PAYMENTS_PER_PAGE;
}

function formatAmount(value: Prisma.Decimal | number) {
  return `NPR ${Number(value).toLocaleString("en-NP", { maximumFractionDigits: 2 })}`;
}

function formatBookingDate(value: string) {
  return new Date(`${value}T12:00:00+05:45`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });
}

function getStatusLabel(status: BookingStatus) {
  if (status === "PENDING") return "Awaiting payment";
  return status === "CONFIRMED" ? "Confirmed" : "Cancelled";
}

function buildPaymentsUrl(
  query: string,
  status: string,
  method: string,
  offset?: number,
) {
  const params = new URLSearchParams({
    ...(query ? { query } : {}),
    ...(status !== "ALL" ? { status } : {}),
    ...(method !== "ALL" ? { method } : {}),
    ...(offset ? { offset: String(offset) } : {}),
  });
  return `/admin/payments${params.size ? `?${params}` : ""}`;
}

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    query?: string;
    status?: string;
    method?: string;
    offset?: string;
  }>;
}) {
  await requireAppRolePage("admin");

  const params = await searchParams;
  const query = params.query?.trim().slice(0, 100) ?? "";
  const requestedStatus = params.status?.toUpperCase() ?? "ALL";
  const status =
    BOOKING_STATUSES.find((candidate) => candidate === requestedStatus) ?? "ALL";
  const requestedMethod = params.method?.toUpperCase() ?? "ALL";
  const method =
    PAYMENT_METHODS.find((candidate) => candidate === requestedMethod) ?? "ALL";
  const offset = getSafeOffset(params.offset);
  const where = {
    ...(status !== "ALL" ? { status } : {}),
    ...(method === "CASH"
      ? { cashPaymentStatus: { not: null } }
      : method !== "ALL"
        ? { paymentMethod: method }
        : {}),
    ...(query
      ? {
          OR: [
            { id: { contains: query, mode: "insensitive" as const } },
            {
              user: {
                is: {
                  OR: [
                    { name: { contains: query, mode: "insensitive" as const } },
                    { email: { contains: query, mode: "insensitive" as const } },
                    { phone: { contains: query, mode: "insensitive" as const } },
                  ],
                },
              },
            },
            {
              venue: {
                is: {
                  OR: [
                    { name: { contains: query, mode: "insensitive" as const } },
                    { city: { contains: query, mode: "insensitive" as const } },
                    { address: { contains: query, mode: "insensitive" as const } },
                  ],
                },
              },
            },
          ],
        }
      : {}),
  };

  const [
    amountsByStatus,
    filteredCount,
    bookings,
    esewaTotal,
    unlinkedEsewaPayments,
    cashPaid,
    cashDue,
  ] = await Promise.all([
    prisma.booking.groupBy({
      by: ["status"],
      _count: { _all: true },
      _sum: { amount: true },
    }),
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      include: {
        user: { select: { name: true, email: true, phone: true } },
        venue: { select: { name: true, city: true } },
        paymentAttempts: {
          orderBy: { createdAt: "desc" },
          select: {
            amount: true,
            status: true,
            referenceId: true,
            updatedAt: true,
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: offset,
      take: PAYMENTS_PER_PAGE,
    }),
    prisma.paymentAttempt.aggregate({
      where: { status: "COMPLETE" },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.bookingCheckout.findMany({
      where: {
        OR: [
          { status: "BOOKING_INACTIVE" },
          { status: "COMPLETE", bookingId: null },
        ],
      },
      include: {
        user: { select: { name: true, email: true } },
        venue: { select: { name: true, city: true } },
      },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    }),
    prisma.booking.findMany({
      where: { status: "CONFIRMED", cashPaymentStatus: "PAID" },
      select: {
        amount: true,
        cashCollectedAt: true,
        cashCollectedByClerkId: true,
        paymentAttempts: {
          where: { status: "COMPLETE" },
          select: { amount: true, status: true },
        },
      },
    }),
    prisma.booking.findMany({
      where: { status: "CONFIRMED", cashPaymentStatus: "DUE" },
      select: {
        amount: true,
        paymentAttempts: {
          where: { status: "COMPLETE" },
          select: { amount: true, status: true },
        },
      },
    }),
  ]);

  const totalCount = amountsByStatus.reduce(
    (total, { _count }) => total + _count._all,
    0,
  );
  const totalAmount = amountsByStatus.reduce<Prisma.Decimal>(
    (total, { _sum }) => total.plus(_sum.amount ?? 0),
    new Prisma.Decimal(0),
  );
  const cashCollectedAmount = cashPaid.reduce(
    (total, booking) =>
      total.plus(
        calculateCashBalance(
          booking.amount,
          sumCompletedEsewaPayments(booking.paymentAttempts),
        ),
      ),
    new Prisma.Decimal(0),
  );
  const cashDueAmount = cashDue.reduce(
    (total, booking) =>
      total.plus(
        calculateCashBalance(
          booking.amount,
          sumCompletedEsewaPayments(booking.paymentAttempts),
        ),
      ),
    new Prisma.Decimal(0),
  );
  const unlinkedEsewaAmount = unlinkedEsewaPayments.reduce(
    (total, checkout) => total.plus(checkout.amount),
    new Prisma.Decimal(0),
  );
  const totalEsewaAmount = new Prisma.Decimal(
    esewaTotal._sum.amount ?? 0,
  ).plus(unlinkedEsewaAmount);
  const totalEsewaCount =
    esewaTotal._count._all + unlinkedEsewaPayments.length;

  if (offset > 0 && offset >= filteredCount) {
    const lastOffset =
      filteredCount === 0
        ? 0
        : Math.floor((filteredCount - 1) / PAYMENTS_PER_PAGE) *
          PAYMENTS_PER_PAGE;
    redirect(buildPaymentsUrl(query, status, method, lastOffset));
  }

  const totalPages = Math.ceil(filteredCount / PAYMENTS_PER_PAGE);
  const currentPage = Math.floor(offset / PAYMENTS_PER_PAGE) + 1;
  const firstResult = filteredCount === 0 ? 0 : offset + 1;
  const lastResult = Math.min(offset + bookings.length, filteredCount);

  return (
    <div className="min-h-screen bg-[#0C1114] text-white">
      <AdminSidebar />

      <div className="min-h-screen lg:pl-[260px]">
        <main className="mx-auto max-w-[1600px] space-y-6 p-5 pt-20 lg:p-8">
          <section className="rounded-2xl border border-zinc-800 bg-[#111820] p-6 sm:p-8">
            <span className="mb-3 inline-block rounded-md border border-[#B7F34A]/30 bg-[#B7F34A]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#B7F34A]">
              Financial overview
            </span>
            <h1 className="text-2xl font-extrabold text-zinc-100 sm:text-3xl">
              Payments
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              Review recorded booking amounts and reservation status.
            </p>
          </section>

          <section
            role="note"
            className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-amber-200"
          >
            <p className="font-bold">Collection records are separated by method</p>
            <p className="mt-1 text-xs leading-5 text-amber-100/70">
              eSewa amounts below are verified gateway transactions (the configured eSewa account is currently in sandbox mode). Cash is included only after a venue owner records collection. Refund and payout management are not available.
            </p>
          </section>

          <section aria-label="Payment collection summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "eSewa received",
                total: { count: totalEsewaCount, amount: totalEsewaAmount },
                detail: "Verified eSewa transactions",
                icon: LuWallet,
                valueClass: "text-emerald-300",
              },
              {
                label: "Cash collected",
                total: { count: cashPaid.length, amount: cashCollectedAmount },
                detail: "Recorded at the venue",
                icon: LuWallet,
                valueClass: "text-[#B7F34A]",
              },
              {
                label: "Cash still due",
                total: { count: cashDue.length, amount: cashDueAmount },
                detail: "Confirmed bookings awaiting collection",
                icon: LuClock3,
                valueClass: "text-amber-300",
              },
              {
                label: "Total collected",
                total: {
                  count: totalEsewaCount + cashPaid.length,
                  amount: totalEsewaAmount.plus(
                    cashCollectedAmount,
                  ),
                },
                detail: "Verified eSewa and recorded cash",
                icon: LuWallet,
                valueClass: "text-sky-300",
              },
              {
                label: "Total booking value",
                total: { count: totalCount, amount: totalAmount },
                detail: "All saved reservations",
                icon: LuWallet,
                valueClass: "text-zinc-300",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.label}
                  className="rounded-2xl border border-zinc-800 bg-[#111820] p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs text-zinc-400">{item.label}</p>
                    <Icon className={item.valueClass} size={18} />
                  </div>
                  <p className={`mt-3 text-xl font-black ${item.valueClass}`}>
                    {formatAmount(item.total.amount)}
                  </p>
                  <p className="mt-1 text-[10px] text-zinc-500">
                    {item.total.count.toLocaleString()} {item.detail.toLowerCase()}
                  </p>
                </article>
              );
            })}
          </section>

          {unlinkedEsewaPayments.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-red-500/20 bg-[#111820]">
              <div className="border-b border-red-500/20 bg-red-500/5 p-5">
                <h2 className="text-sm font-bold text-red-200">
                  Verified eSewa payments needing booking support
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  Payment was verified, but a booking could not be created for the held slot. These amounts are included in eSewa totals above.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#0C1114] text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    <tr>
                      <th scope="col" className="px-5 py-4">Checkout</th>
                      <th scope="col" className="px-5 py-4">Player</th>
                      <th scope="col" className="px-5 py-4">Venue</th>
                      <th scope="col" className="px-5 py-4">Verified amount</th>
                      <th scope="col" className="px-5 py-4">Reference / time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800">
                    {unlinkedEsewaPayments.map((checkout) => (
                      <tr key={checkout.id}>
                        <td className="px-5 py-4 font-mono text-[10px] text-zinc-400">
                          {checkout.id}
                        </td>
                        <td className="px-5 py-4 text-xs text-zinc-200">
                          {checkout.user.name || checkout.user.email || "Player"}
                        </td>
                        <td className="px-5 py-4 text-xs text-zinc-200">
                          {checkout.venue.name} · {checkout.venue.city}
                        </td>
                        <td className="px-5 py-4 text-xs font-bold text-emerald-300">
                          {formatAmount(checkout.amount)}
                        </td>
                        <td className="px-5 py-4 text-[10px] text-zinc-400">
                          <p className="font-mono">{checkout.referenceId || "No reference returned"}</p>
                          <p className="mt-1">
                            {checkout.updatedAt.toLocaleString("en-NP", {
                              timeZone: "Asia/Kathmandu",
                            })}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#111820]">
            <div className="flex flex-col justify-between gap-4 border-b border-zinc-800 p-5 lg:flex-row lg:items-center">
              <div>
                <h2 className="text-base font-bold text-white">
                  Payment records by booking
                </h2>
                <p className="mt-1 text-xs text-zinc-500">
                  {firstResult}-{lastResult} of {filteredCount.toLocaleString()} records
                  {query ? ` matching “${query}”` : ""}
                  {status !== "ALL" ? ` · ${getStatusLabel(status)}` : ""}
                  {method !== "ALL" ? ` · ${method}` : ""}
                </p>
              </div>
              <form
                action="/admin/payments"
                method="get"
                className="flex flex-col gap-2 sm:flex-row"
              >
                <label className="sr-only" htmlFor="booking-status">
                  Filter by booking status
                </label>
                <label className="sr-only" htmlFor="payment-method">
                  Filter by payment method
                </label>
                <select
                  id="payment-method"
                  name="method"
                  defaultValue={method}
                  className="rounded-xl border border-zinc-700 bg-[#0C1114] px-3 py-2.5 text-xs text-zinc-200 focus:border-[#B7F34A] focus:outline-none"
                >
                  <option value="ALL">All payment methods</option>
                  <option value="ESEWA">eSewa</option>
                  <option value="CASH">Cash</option>
                  <option value="REWARD">Reward</option>
                </select>
                <select
                  id="booking-status"
                  name="status"
                  defaultValue={status}
                  className="rounded-xl border border-zinc-700 bg-[#0C1114] px-3 py-2.5 text-xs text-zinc-200 focus:border-[#B7F34A] focus:outline-none"
                >
                  <option value="ALL">All booking statuses</option>
                  <option value="PENDING">Awaiting payment</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
                <div className="flex gap-2">
                  <label className="relative min-w-0 flex-1 sm:w-64">
                    <span className="sr-only">Search booking amount records</span>
                    <LuSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="search"
                      name="query"
                      defaultValue={query}
                      placeholder="Search player, venue, or booking ID"
                      className="w-full rounded-xl border border-zinc-700 bg-[#0C1114] py-2.5 pl-9 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-[#B7F34A] focus:outline-none"
                    />
                  </label>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#B7F34A] px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65]"
                  >
                    Filter
                  </button>
                  {(query || status !== "ALL" || method !== "ALL") && (
                    <Link
                      href="/admin/payments"
                      className="inline-flex items-center rounded-xl border border-zinc-700 px-3 py-2.5 text-xs font-semibold text-zinc-300 hover:border-zinc-500"
                    >
                      Clear
                    </Link>
                  )}
                </div>
              </form>
            </div>

            {bookings.length === 0 ? (
              <div className="px-5 py-16 text-center">
                <h3 className="text-sm font-bold text-zinc-200">
                  {totalCount === 0 ? "No booking amounts recorded" : "No records found"}
                </h3>
                <p className="mt-1 text-xs text-zinc-500">
                  {totalCount === 0
                    ? "Saved booking amounts will appear here."
                    : "Try another search term or booking status."}
                </p>
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#0C1114] text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                      <tr>
                        <th scope="col" className="px-5 py-4">Booking</th>
                        <th scope="col" className="px-5 py-4">Player</th>
                        <th scope="col" className="px-5 py-4">Venue</th>
                        <th scope="col" className="px-5 py-4">Date &amp; time</th>
                        <th scope="col" className="px-5 py-4">Booking total</th>
                        <th scope="col" className="px-5 py-4">Received / due</th>
                        <th scope="col" className="px-5 py-4">Payment method</th>
                        <th scope="col" className="px-5 py-4">Booking status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800">
                      {bookings.map((booking) => {
                        const esewaPaid = sumCompletedEsewaPayments(booking.paymentAttempts);
                        const cashBalance = calculateCashBalance(booking.amount, esewaPaid);
                        const cashReceived = booking.cashPaymentStatus === "PAID"
                          ? cashBalance
                          : new Prisma.Decimal(0);
                        const methodLabel = booking.paymentMethod === "ESEWA"
                          ? booking.cashPaymentStatus
                            ? "eSewa advance + venue cash"
                            : "eSewa"
                          : booking.paymentMethod === "CASH"
                            ? "Cash"
                            : booking.paymentMethod === "REWARD"
                              ? "Reward"
                              : "Not selected";
                        return (
                        <tr key={booking.id} className="transition hover:bg-white/[0.02]">
                          <td className="px-5 py-4 font-mono text-[10px] text-zinc-400" title={booking.id}>
                            {booking.id}
                          </td>
                          <td className="px-5 py-4">
                            <p className="font-semibold text-zinc-100">
                              {booking.user.name || booking.user.email || "Player"}
                            </p>
                            <p className="mt-1 text-[10px] text-zinc-500">
                              {booking.user.phone || booking.user.email || "—"}
                            </p>
                          </td>
                          <td className="px-5 py-4">
                            <p className="text-xs text-zinc-200">{booking.venue.name}</p>
                            <p className="mt-1 text-[10px] text-zinc-500">{booking.venue.city}</p>
                          </td>
                          <td className="whitespace-nowrap px-5 py-4">
                            <p className="text-xs text-zinc-200">{formatBookingDate(booking.bookingDate)}</p>
                            <p className="mt-1 flex items-center gap-1 text-[10px] text-zinc-500">
                              <LuClock3 />
                              {formatTimeLabel(booking.startTime)} · {booking.duration}h
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 text-xs font-bold text-zinc-200">
                            {formatAmount(booking.amount)}
                          </td>
                          <td className="px-5 py-4 text-xs">
                            <p className="text-emerald-300">eSewa: {formatAmount(esewaPaid)}</p>
                            {booking.cashPaymentStatus && (
                              <p className={booking.cashPaymentStatus === "PAID" ? "mt-1 text-emerald-300" : booking.status === "CANCELLED" ? "mt-1 text-zinc-500" : "mt-1 text-amber-300"}>
                                Cash {booking.cashPaymentStatus === "PAID" ? "collected" : booking.status === "CANCELLED" ? "not collected" : "due"}: {formatAmount(cashReceived.greaterThan(0) ? cashReceived : cashBalance)}
                              </p>
                            )}
                            {booking.paymentAttempts.map((attempt) => (
                              <p
                                key={attempt.referenceId || `${attempt.status}-${attempt.updatedAt.toISOString()}`}
                                className="mt-1 text-[9px] text-zinc-500"
                              >
                                eSewa {attempt.status.toLowerCase()}: {formatAmount(attempt.amount)}
                                {attempt.referenceId ? ` · Ref ${attempt.referenceId}` : ""}
                                {` · ${attempt.updatedAt.toLocaleString("en-NP", { timeZone: "Asia/Kathmandu" })}`}
                              </p>
                            ))}
                            {booking.cashCollectedAt && (
                              <p className="mt-1 text-[9px] text-zinc-500">
                                Cash recorded {booking.cashCollectedAt.toLocaleString("en-NP", { timeZone: "Asia/Kathmandu" })}
                                {booking.cashCollectedByClerkId
                                  ? ` by ${booking.cashCollectedByClerkId}`
                                  : ""}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-4 text-xs text-zinc-300">{methodLabel}</td>
                          <td className="px-5 py-4">
                            <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${STATUS_STYLES[booking.status]}`}>
                              {getStatusLabel(booking.status)}
                            </span>
                          </td>
                        </tr>
                      )})}
                    </tbody>
                  </table>
                </div>

                <div className="divide-y divide-zinc-800 md:hidden">
                  {bookings.map((booking) => (
                    <article key={booking.id} className="space-y-3 p-5">
                      <div>
                        <p className="font-mono text-[10px] text-zinc-400">{booking.id}</p>
                        <p className="mt-1 text-sm font-semibold text-zinc-100">
                          {booking.user.name || booking.user.email || "Player"}
                        </p>
                        <p className="mt-1 text-xs text-zinc-500">
                          {booking.venue.name} · {booking.venue.city}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-3">
                        <div>
                          <p className="text-xs text-zinc-300">{formatBookingDate(booking.bookingDate)}</p>
                          <p className="mt-1 text-[10px] text-zinc-500">
                            {formatTimeLabel(booking.startTime)} · {booking.duration}h
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-bold text-zinc-100">{formatAmount(booking.amount)}</p>
                          <p className="mt-1 text-[10px] text-emerald-300">
                            eSewa received: {formatAmount(sumCompletedEsewaPayments(booking.paymentAttempts))}
                          </p>
                          {booking.cashPaymentStatus && (
                            <p className="mt-1 text-[10px] text-amber-300">
                              Cash {booking.cashPaymentStatus === "PAID" ? "collected" : booking.status === "CANCELLED" ? "not collected" : "due"}: {formatAmount(calculateCashBalance(
                                booking.amount,
                                sumCompletedEsewaPayments(booking.paymentAttempts),
                              ))}
                            </p>
                          )}
                          {booking.paymentAttempts.map((attempt) => (
                            <p key={attempt.referenceId || `${attempt.status}-${attempt.updatedAt.toISOString()}`} className="mt-1 text-[9px] text-zinc-500">
                              eSewa {attempt.status.toLowerCase()}: {formatAmount(attempt.amount)}
                              {attempt.referenceId ? ` · Ref ${attempt.referenceId}` : ""}
                            </p>
                          ))}
                          {booking.cashCollectedAt && (
                            <p className="mt-1 text-[9px] text-zinc-500">
                              Cash recorded {booking.cashCollectedAt.toLocaleString("en-NP", { timeZone: "Asia/Kathmandu" })}
                              {booking.cashCollectedByClerkId ? ` by ${booking.cashCollectedByClerkId}` : ""}
                            </p>
                          )}
                          <span className={`mt-1 inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${STATUS_STYLES[booking.status]}`}>
                            {getStatusLabel(booking.status)}
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}

            <div className="flex items-center justify-between border-t border-zinc-800 px-5 py-4">
              <p className="text-xs text-zinc-500">
                Page {totalPages ? currentPage : 0} of {totalPages}
              </p>
              <div className="flex gap-2">
                {offset > 0 && (
                  <Link
                    href={buildPaymentsUrl(query, status, method, offset - PAYMENTS_PER_PAGE)}
                    className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-[#B7F34A]/60 hover:text-white"
                  >
                    Previous
                  </Link>
                )}
                {offset + PAYMENTS_PER_PAGE < filteredCount && (
                  <Link
                    href={buildPaymentsUrl(query, status, method, offset + PAYMENTS_PER_PAGE)}
                    className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-[#B7F34A]/60 hover:text-white"
                  >
                    Next
                  </Link>
                )}
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
