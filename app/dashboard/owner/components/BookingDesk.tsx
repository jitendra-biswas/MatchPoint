"use client";

import { LuEyeOff, LuPlus, LuSearch, LuX } from "react-icons/lu";
import { nepalNow, parseTime } from "@/lib/booking-time";
import { getOwnerPaymentLabel } from "@/lib/owner-payments";
import type { BookingRecord } from "../ownerDashboardTypes";

const STATUS_FILTERS = [
  { value: "ALL", label: "All bookings" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "PENDING", label: "Awaiting payment" },
  { value: "CANCELLED", label: "Cancelled" },
];

const STATUS_STYLES: Record<BookingRecord["status"], string> = {
  CONFIRMED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  PENDING: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  CANCELLED: "border-zinc-700 bg-zinc-800 text-zinc-400",
};

function canHideBooking(booking: BookingRecord) {
  if (!booking.persisted) return false;
  if (booking.status === "CANCELLED") {
    return (
      booking.paymentStatus !== "COMPLETE" &&
      booking.cashPaymentStatus !== "PAID"
    );
  }
  if (booking.paymentMethod === "CASH" || booking.cashPaymentStatus === "PAID") {
    return false;
  }
  if (booking.hasPaymentHistory) return false;
  if (!booking.bookingDate || !booking.startTime) return false;

  const now = nepalNow();
  if (booking.bookingDate < now.date) return true;
  if (booking.bookingDate > now.date) return false;

  const start = parseTime(booking.startTime);
  return start !== null && start + booking.duration * 60 <= now.minutes;
}

interface BookingDeskProps {
  bookings: BookingRecord[];
  hidingId: string | null;
  filterStatus: string;
  search: string;
  onFilterChange: (status: string) => void;
  onSearchChange: (search: string) => void;
  onHide: (id: string) => void;
  onMarkCashCollected: (id: string) => void;
  markingCashId: string | null;
  onStatusChange: (id: string, status: "CANCELLED") => void;
  onWalkin: () => void;
}

export default function BookingDesk({
  bookings,
  hidingId,
  filterStatus,
  search,
  onFilterChange,
  onSearchChange,
  onHide,
  onMarkCashCollected,
  markingCashId,
  onStatusChange,
  onWalkin,
}: BookingDeskProps) {
  const filtered = bookings.filter((booking) => {
    const matchesStatus = filterStatus === "ALL" || booking.status === filterStatus;
    const query = search.toLowerCase();
    const matchesSearch =
      booking.customerName.toLowerCase().includes(query) ||
      booking.customerPhone.includes(search) ||
      booking.id.toLowerCase().includes(query) ||
      booking.courtName.toLowerCase().includes(query);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-800 pb-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-black text-zinc-200">Booking Desk</h1>
          <p className="mt-0.5 text-xs text-zinc-400">Manage player requests, confirmed reservations, and walk-ins.</p>
        </div>
        <button onClick={onWalkin} className="flex items-center gap-1.5 rounded-xl bg-[#B7F34A] px-4 py-2 text-xs font-bold text-zinc-950 shadow-md transition hover:bg-[#c9ff65]">
          <LuPlus /> New Walk-in Booking
        </button>
      </div>

      <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-[#161F29] p-4 sm:flex-row">
        <div className="relative w-full sm:w-80">
          <LuSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400" />
          <input value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search customer, phone, court..." className="w-full rounded-xl border border-zinc-700 bg-[#111820] py-2 pl-9 pr-4 text-xs text-zinc-200 placeholder-zinc-500 focus:border-[#B7F34A] focus:outline-hidden" />
        </div>
        <div className="flex w-full items-center gap-1.5 overflow-x-auto rounded-xl border border-zinc-800 bg-[#111820] p-1 text-sm sm:w-auto">
          {STATUS_FILTERS.map((status) => (
            <button
              key={status.value}
              type="button"
              onClick={() => onFilterChange(status.value)}
              aria-pressed={filterStatus === status.value}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B7F34A] ${filterStatus === status.value ? "bg-[#B7F34A] text-zinc-950" : "text-zinc-400 hover:text-zinc-200"}`}
            >
              {status.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#161F29] shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-xs">
            <thead className="border-b border-zinc-800 bg-[#111820] text-[12px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>{["Booking ID", "Customer", "Venue & court", "Date & time", "Amount / payment", "Status", "Actions"].map((heading) => <th key={heading} scope="col" className={`p-4 ${heading === "Actions" ? "text-right" : ""}`}>{heading}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="p-10 text-center text-zinc-500">No bookings match these filters.</td></tr>
              ) : filtered.map((booking) => {
                const canHide = canHideBooking(booking);
                return (
                <tr key={booking.id} className="transition hover:bg-zinc-800/20">
                  <td className="p-4 font-mono font-bold text-zinc-300">{booking.id}</td>
                  <td className="p-4"><span className="block font-bold text-zinc-200">{booking.customerName}</span><span className="font-mono text-[10px] text-zinc-400">{booking.customerPhone}</span></td>
                  <td className="p-4">
                    <span className="block font-bold text-zinc-100" title={booking.venueName}>{booking.venueName}</span>
                    <span className="mt-1 block text-[10px] text-zinc-400">{booking.courtName}</span>
                  </td>
                  <td className="p-4"><span className="block font-bold text-zinc-200">{booking.date}</span><span className="font-mono text-[11px] text-zinc-400">{booking.timeSlot}</span></td>
                  <td className="p-4">
                    <span className="block font-bold text-zinc-200">NPR {booking.amount}</span>
                    <span className={`text-[10px] ${booking.paymentStatus === "COMPLETE" || booking.cashPaymentStatus === "PAID" ? "text-emerald-400" : "text-amber-300"}`}>
                      {getOwnerPaymentLabel(booking.paymentStatus, booking.paymentMethod, booking.cashPaymentStatus, booking.status)}
                    </span>
                    {booking.cashPaymentStatus && (
                      <span className="mt-1 block text-[10px] text-zinc-400">
                        Cash balance: NPR {booking.cashBalanceAmount}
                      </span>
                    )}
                  </td>
                  <td className="p-4"><span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${STATUS_STYLES[booking.status]}`}>                  {booking.status === "PENDING" ? "Awaiting payment" : booking.status}</span></td>
                  <td className="p-4 text-right">
                    {canHide ? (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={hidingId === booking.id}
                          onClick={() => onHide(booking.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-300 transition hover:border-zinc-500 hover:bg-zinc-800 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-zinc-400"
                        >
                          <LuEyeOff size={13} />
                          {hidingId === booking.id ? "Hiding..." : "Hide history"}
                        </button>
                      </div>
                    ) : booking.status === "CONFIRMED" &&
                      (booking.paymentMethod === "CASH" ||
                        booking.paymentMethod === "ESEWA") &&
                      booking.cashPaymentStatus === "DUE" ? (
                      <div className="flex justify-end gap-3">
                        <button
                          type="button"
                          disabled={markingCashId === booking.id}
                          onClick={() => onMarkCashCollected(booking.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#B7F34A] px-2.5 py-1.5 font-bold text-zinc-950 transition hover:bg-[#c9ff65] disabled:opacity-50"
                        >
                          {markingCashId === booking.id ? "Recording..." : "Mark cash collected"}
                        </button>
                        <button
                          type="button"
                          onClick={() => onStatusChange(booking.id, "CANCELLED")}
                          className="text-[11px] font-semibold text-zinc-500 transition hover:text-red-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-400"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : booking.status === "PENDING" ? (
                      <div className="flex justify-end">
                        {booking.paymentStatus === "INITIATED" ? (
                          <span className="text-[11px] text-amber-300">Payment processing</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onStatusChange(booking.id, "CANCELLED")}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 font-bold text-red-300 transition hover:bg-red-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-400"
                          >
                            <LuX size={13} /> Reject
                          </button>
                        )}
                      </div>
                    ) : booking.status === "CONFIRMED" ? (
                      <div className="flex justify-end">
                        {booking.paymentStatus === "COMPLETE" ||
                        booking.cashPaymentStatus === "PAID" ? (
                          <span className="text-[11px] text-zinc-500">
                            {booking.cashPaymentStatus === "PAID"
                              ? "Cash collected; refunds handled by venue"
                              : "Contact support for refunds"}
                          </span>
                        ) : (
                          <button type="button" onClick={() => onStatusChange(booking.id, "CANCELLED")} className="text-[11px] font-semibold text-zinc-500 transition hover:text-red-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-400">Cancel booking</button>
                        )}
                      </div>
                    ) : (
                      <span className="text-[11px] text-zinc-600">No actions</span>
                    )}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
