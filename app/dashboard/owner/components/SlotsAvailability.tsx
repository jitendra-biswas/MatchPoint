"use client";

import { useMemo, useState } from "react";
import { LuCalendarDays, LuClock3 } from "react-icons/lu";
import {
  formatTime,
  formatTimeLabel,
  makeBookableStartTimes,
  nepalNow,
  parseTime,
} from "@/lib/booking-time";
import type { BookingRecord, VenueRecord } from "../ownerDashboardTypes";

interface SlotsAvailabilityProps {
  venues: VenueRecord[];
  bookings: BookingRecord[];
  onWalkin: (slot: {
    venueId: string;
    courtNumber: number;
    bookingDate: string;
    startTime: string;
    timeSlot: string;
  }) => void;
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
  onWalkin,
}: SlotsAvailabilityProps) {
  const dates = useMemo(() => getNextDates(), []);
  const [selectedDate, setSelectedDate] = useState(dates[0].value);
  const [selectedVenueId, setSelectedVenueId] = useState(venues[0]?.id || "");
  const [selectedCourt, setSelectedCourt] = useState(1);

  const selectedVenue =
    venues.find((venue) => venue.id === selectedVenueId) || venues[0];
  const venueBookings = bookings.filter(
    (booking) =>
      booking.persisted &&
      booking.venueId === selectedVenue?.id &&
      booking.bookingDate === selectedDate &&
      booking.status !== "CANCELLED",
  );

  const slots = makeBookableStartTimes(1, selectedDate).flatMap((time) => {
    const minutes = parseTime(time);
    return minutes === null ? [] : [{ time, minutes }];
  });
  const courts = selectedVenue
    ? Array.from({ length: selectedVenue.courtsCount }, (_, index) => index + 1)
    : [];

  if (!selectedVenue) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-[#161F29] p-8">
        <h1 className="text-2xl font-black text-zinc-200">Slots Availability</h1>
        <p className="mt-2 text-xs text-zinc-400">
          Register a venue to manage court availability.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-800 pb-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-black text-zinc-200">Slots Availability</h1>
          <p className="mt-0.5 text-xs text-zinc-400">
            View booked and open courts across your arena schedule.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onWalkin({
              venueId: selectedVenue.id,
              courtNumber: selectedCourt,
              bookingDate: selectedDate,
              startTime: "05:00",
              timeSlot: "05:00 AM - 06:00 AM",
            })
          }
          className="rounded-xl bg-[#B7F34A] px-4 py-2 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65]"
        >
          Lock a Slot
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

      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#161F29]">
        <div className="flex flex-col justify-between gap-3 border-b border-zinc-800 px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <LuClock3 className="text-[#B7F34A]" />
            <h2 className="text-sm font-bold text-zinc-200">Time Slots</h2>
          </div>
          <div className="flex items-center gap-3 text-[10px] text-zinc-500">
            <span>5:00 AM - 10:00 PM</span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#B7F34A]" />
              Available
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-zinc-600" />
              Booked
            </span>
          </div>
        </div>

        <div className="p-4">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.length === 0 ? (
              <p className="col-span-full py-4 text-center text-xs text-zinc-500">
                No upcoming time slots for this date.
              </p>
            ) : slots.map(({ time, minutes }) => {
              const booking = venueBookings.find((item) => {
                if (item.courtNumber !== selectedCourt || !item.startTime) return false;
                const start = parseTime(item.startTime);
                return (
                  start !== null &&
                  minutes >= start &&
                  minutes < start + item.duration * 60
                );
              });

              return (
                <button
                  key={time}
                  type="button"
                  disabled={Boolean(booking)}
                  aria-label={`${formatTimeLabel(time)} ${booking ? "booked" : "available"}`}
                  title={booking ? `Booked by ${booking.customerName}` : undefined}
                  onClick={
                    booking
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
                    booking
                      ? "cursor-not-allowed border-white/5 bg-white/2 text-zinc-700 line-through"
                      : "border-white/10 bg-[#18212B] text-zinc-400 hover:border-[#B7F34A] hover:text-[#B7F34A]"
                  }`}
                >
                  {formatTimeLabel(time)}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
