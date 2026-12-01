"use client";

import { LuPlus, LuSearch } from "react-icons/lu";
import type { BookingRecord } from "../ownerDashboardTypes";

interface BookingDeskProps {
  bookings: BookingRecord[];
  errorMessage: string;
  filterStatus: string;
  search: string;
  onFilterChange: (status: string) => void;
  onSearchChange: (search: string) => void;
  onStatusChange: (id: string, status: "CONFIRMED" | "CANCELLED") => void;
  onWalkin: () => void;
}

export default function BookingDesk({
  bookings,
  errorMessage,
  filterStatus,
  search,
  onFilterChange,
  onSearchChange,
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
          <p className="mt-0.5 text-xs text-zinc-400">Central operational control for incoming player bookings and walk-in reservations.</p>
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
          {["ALL", "CONFIRMED", "PENDING", "CANCELLED"].map((status) => (
            <button key={status} onClick={() => onFilterChange(status)} className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${filterStatus === status ? "bg-[#B7F34A] text-zinc-950" : "text-zinc-400 hover:text-zinc-200"}`}>
              {status}
            </button>
          ))}
        </div>
      </div>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-xs text-red-300">
          {errorMessage}
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#161F29] shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-800 bg-[#111820] text-[12px] font-bold uppercase tracking-wider text-zinc-400">
              <tr>{["Booking ID", "Customer Details", "Court & Venue", "Date & Slot", "Payment", "Status", "Actions"].map((heading) => <th key={heading} className={`p-4 ${heading === "Actions" ? "text-right" : ""}`}>{heading}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-zinc-500">No bookings match your current filter.</td></tr>
              ) : filtered.map((booking) => (
                <tr key={booking.id} className="transition hover:bg-zinc-800/20">
                  <td className="p-4 font-mono font-bold text-zinc-300">{booking.id}</td>
                  <td className="p-4"><span className="block font-bold text-zinc-200">{booking.customerName}</span><span className="font-mono text-[10px] text-zinc-400">{booking.customerPhone}</span></td>
                  <td className="p-4"><span className="block font-medium text-zinc-200">{booking.courtName}</span><span className="text-[10px] text-zinc-500">{booking.venueName}</span></td>
                  <td className="p-4"><span className="block font-bold text-zinc-200">{booking.date}</span><span className="font-mono text-[11px] text-zinc-400">{booking.timeSlot}</span></td>
                  <td className="p-4"><span className="block font-bold text-zinc-200">NPR {booking.amount}</span><span className={`text-[10px] ${booking.paymentMethod === "Not paid" ? "text-amber-300" : "text-emerald-400"}`}>{booking.paymentMethod}</span></td>
                  <td className="p-4"><span className="inline-block rounded-full border px-2.5 py-0.5 text-[12px] font-bold uppercase text-zinc-300">{booking.status}</span></td>
                  <td className="p-4 text-right">
                    {booking.status === "PENDING" ? (
                      <div className="flex justify-end gap-2">
                        <button onClick={() => onStatusChange(booking.id, "CONFIRMED")} className="rounded-lg border border-emerald-500/30 bg-emerald-500/20 px-2.5 py-1 font-bold text-emerald-400">Confirm</button>
                        <button onClick={() => onStatusChange(booking.id, "CANCELLED")} className="rounded-lg border border-red-500/30 bg-red-500/20 px-2.5 py-1 font-bold text-red-400">Reject</button>
                      </div>
                    ) : booking.status === "CONFIRMED" ? (
                      <button onClick={() => onStatusChange(booking.id, "CANCELLED")} className="text-[11px] font-semibold text-zinc-500 hover:text-red-400">Cancel Booking</button>
                    ) : <span className="text-[11px] text-zinc-600">Archived</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
