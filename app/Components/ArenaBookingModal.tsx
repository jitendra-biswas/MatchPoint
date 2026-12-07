"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { IoCloseOutline, IoLocationOutline } from "react-icons/io5";
import { BsCalendar3, BsClock, BsCheckCircleFill } from "react-icons/bs";
import { LuArrowRight, LuMinus, LuPlus } from "react-icons/lu";
import { toast } from "react-toastify";
import { createPlayerBooking, getStartTimeAvailability } from "@/app/player/bookings/actions";
import EsewaPaymentButton from "@/app/player/bookings/EsewaPaymentButton";
import { formatTimeLabel } from "@/lib/booking-time";
import type { FutsalArena } from "@/lib/venue-types";

interface ArenaBookingModalProps {
  arena: FutsalArena;
  onClose: () => void;
}

function getNextDates() {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.now() + index * 24 * 60 * 60 * 1000);
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kathmandu",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((item) => item.type === type)?.value ?? "";
    const value = `${part("year")}-${part("month")}-${part("day")}`;
    const nepalDate = new Date(`${value}T12:00:00+05:45`);

    return {
      value,
      day: nepalDate.toLocaleDateString("en-US", { weekday: "short", timeZone: "Asia/Kathmandu" }),
      date: nepalDate.toLocaleDateString("en-US", { day: "numeric", timeZone: "Asia/Kathmandu" }),
      month: nepalDate.toLocaleDateString("en-US", { month: "short", timeZone: "Asia/Kathmandu" }),
    };
  });
}

const ArenaBookingModal = ({ arena, onClose }: ArenaBookingModalProps) => {
  const router = useRouter();
  const dates = getNextDates();
  const [selectedDate, setSelectedDate] = useState(() => dates[0].value);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [selectedCourt, setSelectedCourt] = useState(1);
  const [duration, setDuration] = useState(1);
  const [availabilityVersion, setAvailabilityVersion] = useState(0);
  const [availabilityResult, setAvailabilityResult] = useState<{
    key: string;
    slots: { time: string; available: boolean }[];
    error?: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingResult, setBookingResult] = useState<{
    id: string;
    status: string;
    amount: number;
  } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const selectedDateDetails = dates.find((date) => date.value === selectedDate) ?? dates[0];
  const price = arena.startingPrice * duration;
  const availabilityKey = `${arena.id}:${selectedDate}:${selectedCourt}:${duration}:${availabilityVersion}`;
  const isAvailabilityLoading = availabilityResult?.key !== availabilityKey;
  const timeSlots = isAvailabilityLoading ? [] : availabilityResult.slots;
  const availabilityError = isAvailabilityLoading ? "" : availabilityResult.error || "";

  useEffect(() => {
    let active = true;

    getStartTimeAvailability(arena.id, selectedDate, selectedCourt, duration)
      .then((slots) => {
        if (active) setAvailabilityResult({ key: availabilityKey, slots });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setAvailabilityResult({
          key: availabilityKey,
          slots: [],
          error: error instanceof Error ? error.message : "Could not load availability.",
        });
      });

    return () => {
      active = false;
    };
  }, [arena.id, selectedDate, selectedCourt, duration, availabilityKey]);

  const submitBooking = async () => {
    if (
      !selectedTime ||
      isAvailabilityLoading ||
      !timeSlots.some((slot) => slot.time === selectedTime && slot.available)
    ) return;
    setIsSubmitting(true);
    try {
      const booking = await createPlayerBooking({
        venueId: arena.id,
        bookingDate: selectedDate,
        startTime: selectedTime,
        duration,
        courtNumber: selectedCourt,
      });
      setBookingResult(booking);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create your booking.");
      setSelectedTime(null);
      setAvailabilityVersion((version) => version + 1);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#111820] shadow-2xl"
      >
        {/* Header */}
        <div className="relative h-44 overflow-hidden">
          <Image
            src={arena.image}
            alt={arena.name}
            fill
            unoptimized
            className="h-full w-full object-cover opacity-60"
          />

          <div className="absolute inset-0 bg-linear-to-t from-[#111820] via-black/20 to-black/20" />

          <button
            onClick={onClose}
            className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white hover:bg-[#B7F34A] hover:text-black transition cursor-pointer"
          >
            <IoCloseOutline size={23} />
          </button>

          <div className="absolute bottom-5 left-6">
            <span className="mb-2 inline-block rounded-md bg-[#B7F34A] px-2 py-1 text-[10px] font-black uppercase tracking-wider text-[#111820]">
              Book your game
            </span>

            <h2 className="text-2xl font-extrabold text-white">{arena.name}</h2>

            <p className="mt-1 flex items-center gap-1 text-xs text-zinc-300">
              <IoLocationOutline size={15} />
              {arena.address}
            </p>
          </div>
        </div>

        {bookingResult ? (
          <div className="p-10 text-center flex flex-col items-center gap-4">
            <BsCheckCircleFill className="text-5xl text-amber-300" />
            <h2 className="text-2xl font-extrabold text-white">Booking Created</h2>
            <p className="text-sm text-zinc-300 max-w-md">
              Your booking for <span className="text-white font-bold">{arena.name}</span> on{" "}
              <span className="text-[#B7F34A] font-bold">{selectedDateDetails.date} {selectedDateDetails.month}</span> at{" "}
              <span className="text-[#B7F34A] font-bold">{selectedTime ? formatTimeLabel(selectedTime) : ""}</span> (Court {selectedCourt}, {duration} hour{duration > 1 ? "s" : ""}) has been saved.
            </p>
            <p className="rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-300">
              Pending payment · {bookingResult.id.slice(0, 8)}
            </p>
            <p className="text-xs text-zinc-500">
              Total: NPR {bookingResult.amount.toLocaleString("en-NP")}
            </p>
            <div className="mt-2 flex w-full max-w-sm flex-col gap-3">
              <EsewaPaymentButton
                bookingId={bookingResult.id}
                checking={false}
                className="rounded-lg bg-[#B7F34A] px-8 py-3 text-xs font-black text-[#111820] transition hover:bg-[#c9ff65] disabled:opacity-50"
              />
              <button
                onClick={() => {
                  onClose();
                  router.push("/player/bookings");
                }}
                className="rounded-lg border border-white/10 px-8 py-2.5 text-xs font-bold text-zinc-300 transition hover:border-white/30"
              >
                Pay later in My Bookings
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-7 p-6 md:grid-cols-[1fr_230px]">
          {/* Booking selections */}
          <div className="space-y-7">
            {/* Date selection */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-bold text-white">
                  <BsCalendar3 className="text-[#B7F34A]" />
                  Select Date
                </h3>
                <span className="text-xs text-zinc-500">Next 7 days</span>
              </div>

              <div className="grid grid-cols-7 gap-2">
                {dates.map((date) => (
                  <button
                    key={date.value}
                    onClick={() => {
                      setSelectedDate(date.value);
                      setSelectedTime(null);
                    }}
                    className={`flex flex-col items-center gap-2 rounded-xl border py-3 transition ${
                      selectedDate === date.value
                        ? "border-[#B7F34A] bg-[#B7F34A] text-[#111820]"
                        : "border-white/10 bg-[#18212B] text-zinc-400 hover:border-white/30"
                    }`}
                  >
                    <span className="text-[10px] font-semibold">
                      {date.day}
                    </span>
                    <span className="text-lg font-black">{date.date}</span>
                    <span className="text-[10px]">{date.month}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Court selection */}
            <section>
              <h3 className="mb-3 font-bold text-white">Select Court</h3>

              <div className="flex flex-wrap gap-2">
                {Array.from(
                  { length: arena.availableCourts },
                  (_, index) => index + 1,
                ).map((court) => (
                  <button
                    key={court}
                    onClick={() => {
                      setSelectedCourt(court);
                      setSelectedTime(null);
                    }}
                    className={`rounded-lg border px-4 py-2 text-xs font-bold transition ${
                      selectedCourt === court
                        ? "border-[#B7F34A] bg-[#B7F34A]/10 text-[#B7F34A]"
                        : "border-white/10 bg-[#18212B] text-zinc-400 hover:border-white/30"
                    }`}
                  >
                    Court {court}
                    {selectedCourt === court && (
                      <BsCheckCircleFill className="ml-2 inline" />
                    )}
                  </button>
                ))}
              </div>
            </section>

            {/* Time slots */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-bold text-white">
                  <BsClock className="text-[#B7F34A]" />
                  Time Slots
                </h3>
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

              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {isAvailabilityLoading ? (
                  <p className="col-span-full py-4 text-center text-xs text-zinc-500">
                    Checking live availability...
                  </p>
                ) : timeSlots.length > 0 ? (
                  timeSlots.map((slot) => (
                    <button
                      key={slot.time}
                      disabled={!slot.available}
                      aria-label={`${formatTimeLabel(slot.time)} ${slot.available ? "available" : "booked"}`}
                      onClick={() => setSelectedTime(slot.time)}
                      className={`rounded-lg border py-3 text-xs font-semibold transition ${
                        !slot.available
                          ? "cursor-not-allowed border-white/5 bg-white/2 text-zinc-700 line-through"
                          : selectedTime === slot.time
                          ? "border-[#B7F34A] bg-[#B7F34A] text-[#111820]"
                          : "border-white/10 bg-[#18212B] text-zinc-400 hover:border-[#B7F34A] hover:text-[#B7F34A]"
                      }`}
                    >
                      {formatTimeLabel(slot.time)}
                    </button>
                  ))
                ) : (
                  <p className="col-span-full py-4 text-center text-xs text-zinc-500">
                    No time slots for this court and duration.
                  </p>
                )}
                {availabilityError && (
                  <p role="alert" className="col-span-full text-xs text-red-400">
                    {availabilityError}
                  </p>
                )}
              </div>
            </section>

            {/* Duration */}
            <section>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-white">Playing Duration</h3>
                  <p className="mt-1 text-xs text-zinc-500">
                    Select how long you want to play
                  </p>
                </div>

                <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-[#18212B] p-2">
                  <button
                    disabled={duration <= 1 || isSubmitting}
                    onClick={() => {
                      setDuration((d) => Math.max(1, d - 1));
                      setSelectedTime(null);
                    }}
                    className="text-zinc-400 disabled:opacity-30"
                  >
                    <LuMinus />
                  </button>

                  <span className="min-w-12 text-center text-sm font-bold text-white">
                    {duration} hr
                  </span>

                  <button
                    disabled={duration >= 4 || isSubmitting}
                    onClick={() => {
                      setDuration((d) => Math.min(4, d + 1));
                      setSelectedTime(null);
                    }}
                    className="text-[#B7F34A] disabled:opacity-30"
                  >
                    <LuPlus />
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* Booking summary */}
          <aside className="h-fit rounded-xl border border-white/10 bg-[#18212B] p-5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
              Booking Summary
            </span>

            <h3 className="mt-3 text-lg font-extrabold text-white">
              {arena.name}
            </h3>

            <div className="my-5 space-y-4 border-y border-white/10 py-5 text-xs">
              <div className="flex justify-between text-zinc-400">
                <span>Date</span>
                <span className="text-white">
                  {selectedDateDetails.date} {selectedDateDetails.month}
                </span>
              </div>

              <div className="flex justify-between text-zinc-400">
                <span>Time</span>
                <span className="text-white">
                  {selectedTime ? formatTimeLabel(selectedTime) : "Not selected"}
                </span>
              </div>

              <div className="flex justify-between text-zinc-400">
                <span>Court</span>
                <span className="text-white">Court {selectedCourt}</span>
              </div>

              <div className="flex justify-between text-zinc-400">
                <span>Duration</span>
                <span className="text-white">{duration} hour(s)</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-400">Total Amount</span>
              <span className="text-xl font-black text-[#B7F34A]">
                NPR {price.toLocaleString("en-NP")}
              </span>
            </div>

            <p className="mt-2 text-[10px] text-zinc-500">
              Based on the starting hourly rate.
            </p>

            <button
              disabled={!selectedTime || isAvailabilityLoading || isSubmitting}
              onClick={submitBooking}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-[#B7F34A] py-3 text-xs font-black text-[#111820] transition hover:bg-[#c9ff65] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              {isSubmitting ? "Creating booking..." : "Confirm Booking"}
              {!isSubmitting && <LuArrowRight size={16} />}
            </button>

            <p className="mt-3 text-center text-[10px] text-zinc-500">
              The booking stays pending until eSewa verifies your payment.
            </p>
          </aside>
        </div>
        )}
      </div>
    </div>
  );
};

export default ArenaBookingModal;
