"use client";

import { useState } from "react";
import { LuCalendarDays, LuCreditCard, LuUsers } from "react-icons/lu";
import EsewaPaymentButton from "@/app/player/bookings/EsewaPaymentButton";
import { ESEWA_ADVANCE_PERCENT } from "@/lib/payment-constants";

export interface PlayerPaymentBookingView {
  id: string;
  bookingDate: string;
  startTime: string;
  duration: number;
  amount: number;
  status: "PENDING" | "CONFIRMED" | "CANCELLED";
  paymentAttemptStatus: "INITIATED" | "COMPLETE" | "FAILED" | null;
  esewaAdvanceAmount: number;
  esewaPaidAmount: number;
  cashBalanceAmount: number;
  paymentMethod: "ESEWA" | "CASH" | "REWARD" | null;
  cashPaymentStatus: "DUE" | "PAID" | null;
  venueName: string;
  city: string;
}

function formatPrice(value: number) {
  return `NPR ${value.toLocaleString("en-NP", { maximumFractionDigits: 2 })}`;
}

function formatDate(value: string) {
  return new Date(`${value}T12:00:00+05:45`).toLocaleDateString("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });
}

export default function PlayerPaymentsPanel({
  bookings,
  upcomingBookings,
}: {
  bookings: PlayerPaymentBookingView[];
  upcomingBookings: PlayerPaymentBookingView[];
}) {
  const [players, setPlayers] = useState("2");
  const playerCount = Number(players);
  const isValidPlayerCount =
    Number.isInteger(playerCount) && playerCount >= 2 && playerCount <= 22;
  const estimatedUpcomingTotal = upcomingBookings.reduce(
    (total, booking) => total + booking.amount,
    0,
  );
  const cancelledBookings = bookings.filter(
    (booking) => booking.status === "CANCELLED",
  ).length;

  return (
    <div className="space-y-5">
      <section className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-xl border border-zinc-800 bg-[#141D26] p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">
              Upcoming booking costs
            </p>
            <LuCreditCard className="text-[#B7F34A]" size={17} />
          </div>
          <p className="mt-2 text-xl font-extrabold text-zinc-100">
            {formatPrice(estimatedUpcomingTotal)}
          </p>
          <p className="mt-1 text-[10px] text-zinc-500">
            {upcomingBookings.length} active reservations
          </p>
        </article>
        <article className="rounded-xl border border-zinc-800 bg-[#141D26] p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">
              Total reservations
            </p>
            <LuCalendarDays className="text-[#B7F34A]" size={17} />
          </div>
          <p className="mt-2 text-xl font-extrabold text-zinc-100">{bookings.length}</p>
          <p className="mt-1 text-[10px] text-zinc-500">Across your booking history</p>
        </article>
        <article className="rounded-xl border border-zinc-800 bg-[#141D26] p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">
              Cancelled bookings
            </p>
            <LuUsers className="text-zinc-400" size={17} />
          </div>
          <p className="mt-2 text-xl font-extrabold text-zinc-100">{cancelledBookings}</p>
          <p className="mt-1 text-[10px] text-zinc-500">Reservations not included in estimates</p>
        </article>
      </section>

      <section className="rounded-2xl border border-[#B7F34A]/20 bg-[#B7F34A]/5 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-bold text-zinc-100">Split an upcoming court cost</h2>
            <p className="mt-1 max-w-xl text-xs leading-5 text-zinc-400">
              Estimate an even share across your active bookings. Splits are estimates only;
              choose eSewa or confirm cash payment at the venue from your booking.
            </p>
          </div>
          <label className="flex shrink-0 items-center gap-2 text-xs font-semibold text-zinc-300">
            <LuUsers className="text-[#B7F34A]" size={16} />
            <span>Players</span>
            <input
              type="number"
              min={2}
              max={22}
              value={players}
              onChange={(event) => setPlayers(event.target.value)}
              aria-invalid={!isValidPlayerCount}
              className="w-16 rounded-lg border border-zinc-700 bg-[#0C1114] px-2 py-2 text-center text-xs text-white focus:border-[#B7F34A] focus:outline-none"
            />
          </label>
        </div>

        {upcomingBookings.length === 0 ? (
          <p className="mt-5 rounded-xl border border-zinc-800 bg-[#0C1114] p-4 text-xs text-zinc-500">
            Upcoming booking costs will appear here after you reserve a court.
          </p>
        ) : (
          <div className="mt-5 divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-[#0C1114]">
            {upcomingBookings.map((booking) => (
              <div
                key={booking.id}
                className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-xs font-bold text-zinc-200">{booking.venueName}</p>
                  <p className="mt-1 text-[10px] text-zinc-500">
                    {booking.city} · {formatDate(booking.bookingDate)} · {booking.startTime}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <span className="text-xs font-semibold text-zinc-300">
                    {formatPrice(booking.amount)} total
                  </span>
                  {booking.status === "PENDING" && (
                    <span className="text-[10px] text-zinc-500">
                      eSewa advance: {formatPrice(booking.esewaAdvanceAmount)}
                    </span>
                  )}
                  <span className="min-w-28 text-right text-xs font-bold text-[#B7F34A]">
                    {isValidPlayerCount
                      ? `${formatPrice(booking.amount / playerCount)} each`
                      : "Enter 2–22 players"}
                  </span>
                  {booking.status === "PENDING" && (
                    <>
                      <EsewaPaymentButton
                        bookingId={booking.id}
                        checking={booking.paymentAttemptStatus === "INITIATED"}
                        className="rounded-lg bg-[#B7F34A] px-3 py-2 text-[10px] font-bold text-zinc-950 transition hover:bg-[#c9ff65] disabled:opacity-50"
                      />
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#141D26]">
        <div className="border-b border-zinc-800 p-5">
          <h2 className="text-sm font-bold text-zinc-100">Booking cost history</h2>
          <p className="mt-1 text-xs text-zinc-500">
            eSewa bookings confirm after a {ESEWA_ADVANCE_PERCENT}% advance is verified; the balance is due in cash at the venue. Cash-only bookings are due in full at the venue. Refunds are not currently supported.
          </p>
        </div>
        {bookings.length === 0 ? (
          <p className="px-5 py-12 text-center text-xs text-zinc-500">
            Your booking history is empty.
          </p>
        ) : (
          <div className="divide-y divide-zinc-800">
            {bookings.map((booking) => (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:px-5"
              >
                <div>
                  <p className="text-xs font-bold text-zinc-200">{booking.venueName}</p>
                  <p className="mt-1 text-[10px] text-zinc-500">
                    {booking.city} · {formatDate(booking.bookingDate)} · {booking.startTime} ·{" "}
                    {booking.duration} {booking.duration === 1 ? "hour" : "hours"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase ${
                    booking.status === "CONFIRMED"
                      ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                      : booking.status === "PENDING"
                        ? "border-amber-400/20 bg-amber-400/10 text-amber-300"
                        : "border-zinc-700 bg-zinc-800 text-zinc-400"
                  }`}>
                    {booking.status === "PENDING" ? "Awaiting payment" : booking.status}
                  </span>
                  <span className="text-xs font-bold text-zinc-200">
                    {formatPrice(booking.amount)}
                  </span>
                  {booking.paymentMethod === "REWARD" && (
                    <span className="rounded-full border border-[#B7F34A]/20 bg-[#B7F34A]/10 px-2.5 py-1 text-[9px] font-bold uppercase text-[#B7F34A]">
                      Free-hour reward
                    </span>
                  )}
                  {booking.paymentMethod === "CASH" && (
                    <span className={`rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase ${
                      booking.cashPaymentStatus === "PAID"
                        ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                        : "border-amber-400/20 bg-amber-400/10 text-amber-300"
                    }`}>
                      {booking.cashPaymentStatus === "PAID" ? "Cash collected" : "Cash due"}
                    </span>
                  )}
                  {booking.paymentMethod === "ESEWA" && (
                    <span className="rounded-full border border-[#B7F34A]/20 bg-[#B7F34A]/10 px-2.5 py-1 text-[9px] font-bold uppercase text-[#B7F34A]">
                      eSewa paid {formatPrice(booking.esewaPaidAmount)}
                      {booking.cashPaymentStatus === "DUE"
                        ? ` · Cash due ${formatPrice(booking.cashBalanceAmount)}`
                        : booking.cashPaymentStatus === "PAID"
                          ? ` · Cash collected ${formatPrice(booking.cashBalanceAmount)}`
                          : ""}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
