"use client";

import Image from "next/image";
import {
  LuCreditCard,
  LuArchive,
  LuMapPin,
  LuPencil,
  LuPlus,
  LuRotateCcw,
  LuTrash2,
} from "react-icons/lu";
import type { BookingRecord, VenueRecord } from "../ownerDashboardTypes";

interface ArenaSettingsProps {
  venues: VenueRecord[];
  bookings: BookingRecord[];
  deletingVenueId: string | null;
  archivingVenueId: string | null;
  onRegister: () => void;
  onEdit: (venue: VenueRecord) => void;
  onDelete: (venue: VenueRecord) => void;
  onToggleArchive: (venue: VenueRecord) => void;
}

export default function ArenaSettings({
  venues,
  bookings,
  deletingVenueId,
  archivingVenueId,
  onRegister,
  onEdit,
  onDelete,
  onToggleArchive,
}: ArenaSettingsProps) {
  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-800 pb-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-black text-zinc-200">Arena Settings</h1>
          <p className="mt-0.5 text-xs text-zinc-400">Manage venue information, court pricing, and operating hours.</p>
        </div>
        <button onClick={onRegister} className="flex items-center gap-1.5 rounded-xl bg-[#B7F34A] px-4 py-2 text-xs font-bold text-zinc-950 shadow-md transition hover:bg-[#c9ff65]">
          <LuPlus /> Register Another Venue
        </button>
      </div>

      <div className="space-y-4">
        <h2 className="text-base font-bold text-zinc-200">Your Listed Futsal Arenas</h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {venues.length === 0 ? (
            <p className="rounded-2xl border border-zinc-800 bg-[#161F29] p-6 text-sm text-zinc-400 md:col-span-2">
              No venues registered yet. Register a venue to manage its details here.
            </p>
          ) : venues.map((venue) => {
            const bookingCount = bookings.filter(
              (booking) => booking.venueId === venue.id && booking.persisted,
            ).length;
            const deleting = deletingVenueId === venue.id;
            const archiving = archivingVenueId === venue.id;
            const confirmationStatus = {
              PENDING: {
                label: "Pending confirmation",
                className: "border-amber-400/20 bg-amber-400/10 text-amber-300",
              },
              APPROVED: {
                label: "Confirmed",
                className:
                  "border-emerald-500/20 bg-emerald-500/10 text-emerald-400",
              },
              REJECTED: {
                label: "Rejected",
                className: "border-red-500/20 bg-red-500/10 text-red-400",
              },
            }[venue.verificationStatus];
            return (
            <div key={venue.id} className="flex flex-col justify-between overflow-hidden rounded-2xl border border-zinc-800 bg-[#161F29] shadow-lg">
              <div className="relative h-44 w-full bg-zinc-900">
                <Image src={venue.image} alt={venue.name} fill unoptimized className="object-cover" />
                <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full border border-zinc-200/10 bg-black/60 px-2.5 py-1 text-xs font-semibold text-zinc-200 backdrop-blur-md">
                  <LuMapPin className="text-[#B7F34A]" /> {venue.city}
                </span>
              </div>
              <div className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1.5">
                    <h3 className="text-lg font-bold text-zinc-200">{venue.name}</h3>
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${confirmationStatus.className}`}
                    >
                      {confirmationStatus.label}
                    </span>
                    {venue.isArchived && (
                      <span className="inline-flex rounded-full border border-zinc-600 bg-zinc-800 px-2.5 py-1 text-[10px] font-bold text-zinc-300">
                        Archived
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-bold text-[#B7F34A]">NPR {venue.startingPrice}/hr</span>
                </div>
                <p className="text-xs text-zinc-400">{venue.address}</p>
                {venue.description && (
                  <p className="line-clamp-2 text-xs leading-5 text-zinc-500">
                    {venue.description}
                  </p>
                )}
                <p className="text-xs text-zinc-400">{venue.courtsCount} Court(s) • {venue.timing}</p>
                <p className="text-xs text-zinc-500">{venue.contactPhone}{venue.contactEmail ? ` • ${venue.contactEmail}` : ""}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {venue.facilities.map((facility) => (
                    <span key={facility} className="rounded-md border border-zinc-800 bg-[#111820] px-2 py-0.5 text-[10px] text-zinc-400">{facility}</span>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-3">
                  <button
                    type="button"
                    onClick={() => onEdit(venue)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 transition hover:border-[#B7F34A]/50 hover:text-[#B7F34A]"
                  >
                    <LuPencil size={14} /> Edit venue
                  </button>
                  <button
                    type="button"
                    disabled={deleting || archiving}
                    onClick={() => onToggleArchive(venue)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 transition hover:border-[#B7F34A]/50 hover:text-[#B7F34A] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {venue.isArchived ? (
                      <><LuRotateCcw size={14} /> {archiving ? "Restoring..." : "Restore venue"}</>
                    ) : (
                      <><LuArchive size={14} /> {archiving ? "Archiving..." : "Archive venue"}</>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={bookingCount > 0 || deleting || archiving}
                    title={bookingCount > 0 ? "Archive this venue to stop new bookings while retaining its history." : undefined}
                    onClick={() => onDelete(venue)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/20 px-3 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <LuTrash2 size={14} /> {deleting ? "Deleting..." : "Delete"}
                  </button>
                </div>
                {bookingCount > 0 && (
                  <p className="text-[10px] text-zinc-500">
                    Archive this venue to stop new bookings while keeping its booking and payment history.
                  </p>
                )}
              </div>
            </div>
          );
          })}
        </div>
      </div>

      <div className="max-w-3xl space-y-5 rounded-2xl border border-zinc-800 bg-[#161F29] p-6">
        <h3 className="flex items-center gap-2 text-sm font-bold text-zinc-200">
          <LuCreditCard className="text-[#B7F34A]" /> Payment Support
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-300">
            eSewa sandbox
          </span>
          <span className="text-xs text-zinc-400">
            Checkout testing only; sandbox transactions do not transfer money.
          </span>
        </div>
        <p className="text-xs leading-5 text-zinc-400">
          Cash bookings are tracked as due until an owner records collection.
          Venue payout accounts, Khalti, automated payouts, and refunds are not
          supported. Do not enter provider credentials here.
        </p>
      </div>
    </div>
  );
}
