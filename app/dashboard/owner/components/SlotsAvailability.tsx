"use client";

import { useMemo, useState, type FormEvent } from "react";
import { LuCalendarDays, LuClock3, LuWrench } from "react-icons/lu";
import { toast } from "react-toastify";
import {
  formatTime,
  formatTimeLabel,
  makeBookableStartTimes,
  makeOperatingTimeBoundaries,
  nepalNow,
  overlapsBookingInterval,
  overlapsMaintenance,
  parseTime,
  parseVenueTiming,
} from "@/lib/booking-time";
import type {
  BookingCheckoutRecord,
  BookingRecord,
  MaintenanceBlockInput,
  MaintenanceBlockRecord,
  VenueRecord,
} from "../ownerDashboardTypes";

interface SlotsAvailabilityProps {
  venues: VenueRecord[];
  bookings: BookingRecord[];
  bookingCheckouts: BookingCheckoutRecord[];
  maintenanceBlocks: MaintenanceBlockRecord[];
  onWalkin: (slot: {
    venueId: string;
    courtNumber: number;
    bookingDate: string;
    startTime: string;
    timeSlot: string;
  }) => void;
  onCreateMaintenance: (input: MaintenanceBlockInput) => Promise<void>;
  onDeleteMaintenance: (id: string) => Promise<void>;
}

function getNextDates() {
  const today = nepalNow().date;
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + index);
    const value = date.toISOString().slice(0, 10);
    return {
      value,
      day: weekdays[date.getUTCDay()],
      label: date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }),
    };
  });
}

export default function SlotsAvailability({
  venues,
  bookings,
  bookingCheckouts,
  maintenanceBlocks,
  onWalkin,
  onCreateMaintenance,
  onDeleteMaintenance,
}: SlotsAvailabilityProps) {
  const dates = useMemo(() => getNextDates(), []);
  const [selectedDate, setSelectedDate] = useState(dates[0].value);
  const [selectedVenueId, setSelectedVenueId] = useState(venues[0]?.id || "");
  const [selectedCourt, setSelectedCourt] = useState(1);
  const [maintenanceCourt, setMaintenanceCourt] = useState("selected");
  const [maintenanceStart, setMaintenanceStart] = useState("");
  const [maintenanceEnd, setMaintenanceEnd] = useState("");
  const [maintenanceReason, setMaintenanceReason] = useState("");
  const [savingMaintenance, setSavingMaintenance] = useState(false);
  const [deletingBlockId, setDeletingBlockId] = useState<string | null>(null);

  const selectedVenue =
    venues.find((venue) => venue.id === selectedVenueId) || venues[0];
  const hours = parseVenueTiming(selectedVenue?.timing);
  const venueBookings = bookings.filter(
    (booking) =>
      booking.persisted &&
      booking.venueId === selectedVenue?.id &&
      booking.bookingDate === selectedDate &&
      booking.status !== "CANCELLED",
  );
  const selectedMaintenanceBlocks = maintenanceBlocks.filter(
    (block) =>
      block.venueId === selectedVenue?.id &&
      block.bookingDate === selectedDate,
  );
  const selectedBookingCheckouts = bookingCheckouts.filter(
    (checkout) =>
      checkout.venueId === selectedVenue?.id &&
      checkout.bookingDate === selectedDate &&
      checkout.expiresAt > new Date().toISOString(),
  );
  const slots = hours
    ? makeBookableStartTimes(1, selectedDate, hours).flatMap((time) => {
        const minutes = parseTime(time);
        return minutes === null ? [] : [{ time, minutes }];
      })
    : [];
  const courts = selectedVenue
    ? Array.from({ length: selectedVenue.courtsCount }, (_, index) => index + 1)
    : [];
  const timeBoundaries = hours ? makeOperatingTimeBoundaries(hours) : [];
  const availableSlots = slots.filter(({ minutes }) => {
    const isBooked = venueBookings.some((booking) => {
      if (booking.courtNumber !== selectedCourt) return false;
      if (!booking.startTime) return true;
      const start = parseTime(booking.startTime);
      if (start === null) return true;
      return minutes >= start && minutes < start + booking.duration * 60;
    });
    const isHeldForCheckout = selectedBookingCheckouts.some(
      (checkout) =>
        checkout.courtNumber === selectedCourt &&
        overlapsBookingInterval(minutes, minutes + 60, checkout),
    );
    return (
      !isBooked &&
      !isHeldForCheckout &&
      !overlapsMaintenance(
        minutes,
        minutes + 60,
        selectedCourt,
        selectedMaintenanceBlocks,
      )
    );
  });

  const maintenanceStartOptions = slots.map(({ time }) => time);
  const selectedMaintenanceStart = maintenanceStartOptions.includes(
    maintenanceStart,
  )
    ? maintenanceStart
    : maintenanceStartOptions[0] || "";
  const selectedMaintenanceStartMinutes = parseTime(selectedMaintenanceStart);
  const maintenanceEndOptions =
    selectedMaintenanceStartMinutes === null
      ? []
      : timeBoundaries.filter((time) => {
          const minutes = parseTime(time);
          return (
            minutes !== null && minutes > selectedMaintenanceStartMinutes
          );
        });
  const selectedMaintenanceEnd = maintenanceEndOptions.includes(maintenanceEnd)
    ? maintenanceEnd
    : maintenanceEndOptions[0] || "";

  if (!selectedVenue) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-[#161F29] p-8">
        <h1 className="text-2xl font-black text-zinc-200">Slots Availability</h1>
        <p className="mt-2 text-xs text-zinc-400">
          Restore an archived venue or register one to manage court availability.
        </p>
      </div>
    );
  }

  const handleCreateMaintenance = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (!selectedMaintenanceStart || !selectedMaintenanceEnd) return;

    setSavingMaintenance(true);
    try {
      await onCreateMaintenance({
        venueId: selectedVenue.id,
        bookingDate: selectedDate,
        startTime: selectedMaintenanceStart,
        endTime: selectedMaintenanceEnd,
        courtNumber:
          maintenanceCourt === "all" ? null : selectedCourt,
        reason: maintenanceReason,
      });
      setMaintenanceReason("");
      setMaintenanceStart("");
      setMaintenanceEnd("");
      toast.success("Maintenance block added.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not add maintenance.",
      );
    } finally {
      setSavingMaintenance(false);
    }
  };

  const handleDeleteMaintenance = async (id: string) => {
    setDeletingBlockId(id);
    try {
      await onDeleteMaintenance(id);
      toast.success("Maintenance block removed.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not remove maintenance.",
      );
    } finally {
      setDeletingBlockId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-800 pb-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-black text-zinc-200">Slots Availability</h1>
          <p className="mt-0.5 text-xs text-zinc-400">
            View bookings and temporary online payment holds; schedule maintenance.
          </p>
        </div>
        <button
          type="button"
          disabled={availableSlots.length === 0}
          onClick={() => {
            const slot = availableSlots[0];
            if (!slot || !hours) return;
            onWalkin({
              venueId: selectedVenue.id,
              courtNumber: selectedCourt,
              bookingDate: selectedDate,
              startTime: slot.time,
              timeSlot: `${formatTimeLabel(slot.time)} - ${formatTimeLabel(formatTime(slot.minutes + 60))}`,
            });
          }}
          className="rounded-xl bg-[#B7F34A] px-4 py-2 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Lock Next Available Slot
        </button>
      </div>

      <div className="grid gap-3 rounded-2xl border border-zinc-800 bg-[#161F29] p-4 lg:grid-cols-[220px_150px_1fr]">
        <label className="text-xs font-semibold text-zinc-300">
          Venue
          <select
            value={selectedVenue.id}
            aria-label="Select venue"
            onChange={(event) => {
              setSelectedVenueId(event.target.value);
              setSelectedCourt(1);
            }}
            className="mt-2 w-full rounded-xl border border-zinc-700 bg-[#111820] px-3 py-2.5 text-xs font-normal text-zinc-200"
          >
            {venues.map((venue) => (
              <option key={venue.id} value={venue.id}>
                {venue.name}
              </option>
            ))}
          </select>
        </label>

        <label className="text-xs font-semibold text-zinc-300">
          Court
          <select
            value={selectedCourt}
            aria-label="Select court"
            onChange={(event) => setSelectedCourt(Number(event.target.value))}
            className="mt-2 w-full rounded-xl border border-zinc-700 bg-[#111820] px-3 py-2.5 text-xs font-normal text-zinc-200"
          >
            {courts.map((court) => (
              <option key={court} value={court}>
                Court {court}
              </option>
            ))}
          </select>
        </label>

        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-zinc-300">
            <LuCalendarDays className="text-[#B7F34A]" /> Select date
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {dates.map((date) => (
              <button
                key={date.value}
                type="button"
                onClick={() => setSelectedDate(date.value)}
                aria-pressed={selectedDate === date.value}
                className={`rounded-xl border px-2 py-2 text-center text-xs transition ${
                  selectedDate === date.value
                    ? "border-[#B7F34A] bg-[#B7F34A] font-bold text-zinc-950"
                    : "border-zinc-700 bg-[#111820] text-zinc-400 hover:border-zinc-500"
                }`}
              >
                <span className="block text-[10px]">{date.day}</span>
                <span className="mt-0.5 block font-bold">{date.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <section className="space-y-4 rounded-2xl border border-zinc-800 bg-[#161F29] p-5">
        <div className="flex items-center gap-2">
          <LuWrench className="text-[#B7F34A]" />
          <div>
            <h2 className="text-sm font-bold text-zinc-200">Schedule Maintenance</h2>
            <p className="mt-1 text-[11px] text-zinc-500">
              Block a court or the entire venue during operating hours.
            </p>
          </div>
        </div>
        <form
          onSubmit={handleCreateMaintenance}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <label className="text-xs font-semibold text-zinc-300">
            Applies to
            <select
              value={maintenanceCourt}
              onChange={(event) => setMaintenanceCourt(event.target.value)}
              className="mt-2 w-full rounded-xl border border-zinc-700 bg-[#111820] px-3 py-2.5 text-xs font-normal text-zinc-200"
            >
              <option value="selected">Court {selectedCourt}</option>
              <option value="all">All courts</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-zinc-300">
            Starts
            <select
              required
              value={selectedMaintenanceStart}
              onChange={(event) => {
                setMaintenanceStart(event.target.value);
                setMaintenanceEnd("");
              }}
              disabled={!maintenanceStartOptions.length}
              className="mt-2 w-full rounded-xl border border-zinc-700 bg-[#111820] px-3 py-2.5 text-xs font-normal text-zinc-200 disabled:opacity-50"
            >
              {maintenanceStartOptions.map((time) => (
                <option key={time} value={time}>
                  {formatTimeLabel(time)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-zinc-300">
            Ends
            <select
              required
              value={selectedMaintenanceEnd}
              onChange={(event) => setMaintenanceEnd(event.target.value)}
              disabled={!maintenanceEndOptions.length}
              className="mt-2 w-full rounded-xl border border-zinc-700 bg-[#111820] px-3 py-2.5 text-xs font-normal text-zinc-200 disabled:opacity-50"
            >
              {maintenanceEndOptions.map((time) => (
                <option key={time} value={time}>
                  {formatTimeLabel(time)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-zinc-300">
            Reason (optional)
            <input
              value={maintenanceReason}
              maxLength={200}
              onChange={(event) => setMaintenanceReason(event.target.value)}
              placeholder="Court repairs"
              className="mt-2 w-full rounded-xl border border-zinc-700 bg-[#111820] px-3 py-2.5 text-xs font-normal text-zinc-200"
            />
          </label>
          <button
            type="submit"
            disabled={
              savingMaintenance ||
              !selectedMaintenanceStart ||
              !selectedMaintenanceEnd
            }
            className="self-end rounded-xl bg-[#B7F34A] px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65] disabled:cursor-wait disabled:opacity-50"
          >
            {savingMaintenance ? "Saving..." : "Block time"}
          </button>
        </form>

        {selectedMaintenanceBlocks.length > 0 ? (
          <ul className="divide-y divide-zinc-800 border-t border-zinc-800">
            {selectedMaintenanceBlocks.map((block) => (
              <li
                key={block.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-zinc-200">
                    {block.courtNumber === null
                      ? "All courts"
                      : `Court ${block.courtNumber}`}
                    {" · "}
                    {formatTimeLabel(block.startTime)} - {formatTimeLabel(block.endTime)}
                  </span>
                  {block.reason && (
                    <span className="ml-2 text-zinc-500">{block.reason}</span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={deletingBlockId === block.id}
                  onClick={() => void handleDeleteMaintenance(block.id)}
                  className="rounded-lg border border-red-500/30 px-3 py-1.5 text-[11px] font-semibold text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                >
                  {deletingBlockId === block.id ? "Removing..." : "Remove"}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-t border-zinc-800 pt-3 text-xs text-zinc-500">
            No maintenance is scheduled for this venue on the selected date.
          </p>
        )}
      </section>

      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#161F29]">
        <div className="flex flex-col justify-between gap-3 border-b border-zinc-800 px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <LuClock3 className="text-[#B7F34A]" />
            <h2 className="text-sm font-bold text-zinc-200">Time Slots</h2>
          </div>
          <div className="flex items-center gap-3 text-[10px] text-zinc-500">
            {hours ? (
              <span>
                {formatTimeLabel(formatTime(hours.open))} -{" "}
                {formatTimeLabel(formatTime(hours.close))}
              </span>
            ) : (
              <span className="text-red-300">Operating hours need updating</span>
            )}
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#B7F34A]" />
              Available
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-zinc-600" />
              Booked / maintenance
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              eSewa hold
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.length === 0 ? (
              <p className="col-span-full py-4 text-center text-xs text-zinc-500">
                {hours
                  ? "No upcoming time slots for this date."
                  : "Set valid venue operating hours to view available time slots."}
              </p>
            ) : (
              slots.map(({ time, minutes }) => {
                const booking = venueBookings.find((item) => {
                  if (
                    item.courtNumber !== selectedCourt ||
                    !item.startTime
                  ) {
                    return false;
                  }
                  const start = parseTime(item.startTime);
                  if (start === null) return true;
                  return minutes >= start && minutes < start + item.duration * 60;
                });
                const maintenance = selectedMaintenanceBlocks.find((block) => {
                  if (
                    block.courtNumber !== null &&
                    block.courtNumber !== selectedCourt
                  ) {
                    return false;
                  }
                  const start = parseTime(block.startTime);
                  const end = parseTime(block.endTime);
                  if (start === null || end === null || end <= start) return true;
                  return minutes < end && minutes + 60 > start;
                });
                const checkout = selectedBookingCheckouts.find(
                  (item) =>
                    item.courtNumber === selectedCourt &&
                    overlapsBookingInterval(minutes, minutes + 60, item),
                );
                const unavailable = Boolean(booking || maintenance || checkout);

                return (
                  <button
                    key={time}
                    type="button"
                    disabled={unavailable}
                    aria-label={`${formatTimeLabel(time)} ${
                      booking
                        ? "booked"
                        : maintenance
                          ? "maintenance"
                          : checkout
                            ? "held for eSewa payment"
                            : "available"
                    }`}
                    title={
                      booking
                        ? `Booked by ${booking.customerName}`
                        : maintenance
                          ? `Maintenance${maintenance.reason ? `: ${maintenance.reason}` : ""}`
                            : checkout
                              ? "Temporarily held for an eSewa payment"
                          : undefined
                    }
                    onClick={
                      unavailable
                        ? undefined
                        : () =>
                            onWalkin({
                              venueId: selectedVenue.id,
                              courtNumber: selectedCourt,
                              bookingDate: selectedDate,
                              startTime: time,
                              timeSlot: `${formatTimeLabel(time)} - ${formatTimeLabel(formatTime(minutes + 60))}`,
                            })
                    }
                    className={`rounded-lg border py-3 text-xs font-semibold transition ${
                      unavailable
                        ? "cursor-not-allowed border-white/5 bg-white/2 text-zinc-700 line-through"
                        : "border-white/10 bg-[#18212B] text-zinc-400 hover:border-[#B7F34A] hover:text-[#B7F34A]"
                    }`}
                  >
                    {formatTimeLabel(time)}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
