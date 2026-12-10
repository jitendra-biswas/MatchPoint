"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import {
  LuArrowUpRight,
  LuCalendarDays,
  LuClock3,
  LuMapPin,
  LuTrash2,
  LuX,
} from "react-icons/lu";
import VenueShareButton from "@/app/Components/VenueShareButton";
import EsewaPaymentButton from "./EsewaPaymentButton";
import EsewaCheckoutStatusButton from "./EsewaCheckoutStatusButton";
import { cancelPlayerBooking, deletePlayerBooking } from "./actions";
import { nepalNow, parseTime, formatTime } from "@/lib/booking-time";

export interface PlayerBookingView {
  id: string;
  bookingDate: string;
  startTime: string;
  duration: number;
  courtNumber: number;
  amount: number;
  status: "PENDING" | "CONFIRMED" | "CANCELLED";
  paymentAttemptStatus: "INITIATED" | "COMPLETE" | "FAILED" | null;
  esewaPaidAmount: number;
  cashBalanceAmount: number;
  paymentMethod: "ESEWA" | "CASH" | "REWARD" | null;
  cashPaymentStatus: "DUE" | "PAID" | null;
  hasPaymentAttempt: boolean;
  hasReview: boolean;
  venue: {
    id: string;
    name: string;
    city: string;
    address: string;
    image: string | null;
  };
}

type BookingFilter = "ALL" | "UPCOMING" | "PAST" | "CANCELLED";

const filters: { value: BookingFilter; label: string }[] = [
  { value: "ALL", label: "All bookings" },
  { value: "UPCOMING", label: "Upcoming" },
  { value: "PAST", label: "Past" },
  { value: "CANCELLED", label: "Cancelled" },
];

const statusStyles: Record<PlayerBookingView["status"], string> = {
  PENDING: "border-amber-400/20 bg-amber-400/10 text-amber-300",
  CONFIRMED: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  CANCELLED: "border-zinc-700 bg-zinc-800/70 text-zinc-400",
};

function isUpcoming(booking: PlayerBookingView) {
  const now = nepalNow();
  const start = parseTime(booking.startTime) ?? 0;
  return booking.bookingDate > now.date || (booking.bookingDate === now.date && start > now.minutes);
}

function hasEnded(booking: PlayerBookingView) {
  const now = nepalNow();
  if (booking.bookingDate < now.date) return true;
  if (booking.bookingDate > now.date) return false;
  const start = parseTime(booking.startTime);
  return start !== null && start + booking.duration * 60 <= now.minutes;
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

function formatEndTime(startTime: string, duration: number) {
  const start = parseTime(startTime);
  return start === null ? startTime : formatTime(start + duration * 60);
}

function formatNpr(amount: number) {
  return `NPR ${amount.toLocaleString("en-NP", { maximumFractionDigits: 2 })}`;
}

export default function PlayerBookingsPanel({
  bookings,
  paymentNotice,
  paymentCheckoutId,
}: {
  bookings: PlayerBookingView[];
  paymentNotice?: string;
  paymentCheckoutId?: string;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<BookingFilter>("ALL");
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const upcoming = bookings.filter(
    (booking) => booking.status !== "CANCELLED" && isUpcoming(booking),
  ).length;
  const pending = bookings.filter((booking) => booking.status === "PENDING").length;
  const confirmed = bookings.filter((booking) => booking.status === "CONFIRMED").length;
  const filteredBookings = bookings.filter((booking) => {
    if (filter === "CANCELLED") return booking.status === "CANCELLED";
    if (filter === "UPCOMING") {
      return booking.status !== "CANCELLED" && isUpcoming(booking);
    }
    if (filter === "PAST") {
      return booking.status !== "CANCELLED" && !isUpcoming(booking);
    }
    return true;
  }).sort((left, right) => {
    const leftUpcoming = left.status !== "CANCELLED" && isUpcoming(left);
    const rightUpcoming = right.status !== "CANCELLED" && isUpcoming(right);
    if (leftUpcoming !== rightUpcoming) return leftUpcoming ? -1 : 1;
    const chronological = left.bookingDate.localeCompare(right.bookingDate) ||
      left.startTime.localeCompare(right.startTime);
    return leftUpcoming ? chronological : -chronological;
  });

  const handleCancel = async (bookingId: string) => {
    const booking = bookings.find((item) => item.id === bookingId);
    const confirmation = booking?.paymentAttemptStatus === "INITIATED"
      ? "Cancel while eSewa is still processing? The payment could still complete after cancellation, and MatchPoint cannot automatically refund it."
      : booking?.status === "CONFIRMED"
        ? "Cancel this confirmed booking?"
        : "Cancel this booking request?";
    if (!window.confirm(confirmation)) return;
    setCancellingId(bookingId);
    try {
      await cancelPlayerBooking(bookingId);
      toast.success("Booking cancelled.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not cancel this booking.");
    } finally {
      setCancellingId(null);
    }
  };

  const handleDelete = async (bookingId: string) => {
    if (!window.confirm("Permanently delete this booking and any failed eSewa attempts from history? Successful or unresolved payments cannot be deleted. This cannot be undone.")) {
      return;
    }

    setDeletingId(bookingId);
    try {
      await deletePlayerBooking(bookingId);
      toast.success("Booking deleted.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete this booking.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {paymentNotice === "success" && (
        <p role="status" className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">
          eSewa verified your payment and confirmed the booking. Any remaining cash balance is shown in your booking details.
        </p>
      )}
      {paymentNotice === "failed" && (
        <p role="alert" className="rounded-xl border border-amber-400/20 bg-amber-400/10 p-4 text-sm text-amber-200">
          {paymentCheckoutId
            ? "The eSewa payment was not completed and the slot hold was released. You can start a new booking."
            : "The eSewa payment was not completed. You can try again from the pending booking."}
        </p>
      )}
      {paymentNotice === "verification-pending" && (
        <div role="status" className="rounded-xl border border-amber-400/20 bg-amber-400/10 p-4 text-sm text-amber-200">
          Payment verification is still pending. Check its status before starting another checkout.
          {paymentCheckoutId && (
            <div>
              <EsewaCheckoutStatusButton checkoutId={paymentCheckoutId} />
            </div>
          )}
        </div>
      )}
      {paymentNotice === "verification-failed" && (
        <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-200">
          MatchPoint could not match the eSewa return to a payment attempt.
        </p>
      )}
      {paymentNotice === "booking-inactive" && (
        <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-200">
          eSewa reports a completed payment, but the booking is no longer active. Contact support.
        </p>
      )}
      <section className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-[#161F29] p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-8 -top-10 h-48 w-48 rounded-full bg-[#B7F34A]/5 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#B7F34A]">
              Player reservations
            </p>
            <h2 className="mt-2 text-2xl font-extrabold text-zinc-100 sm:text-3xl">
              My Bookings
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-400">
              Track requests, check confirmed court times, and manage upcoming games.
            </p>
          </div>
          <Link
            href="/allvenues"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#B7F34A] px-4 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65]"
          >
            Find a venue <LuArrowUpRight size={15} />
          </Link>
        </div>
      </section>

      <section aria-label="Booking summary" className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Upcoming", value: upcoming, icon: LuCalendarDays },
          { label: "Awaiting payment", value: pending, icon: LuClock3 },
          { label: "Confirmed", value: confirmed, icon: LuMapPin },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <article key={item.label} className="rounded-xl border border-zinc-800 bg-[#141D26] p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">
                    {item.label}
                  </p>
                  <p className="mt-2 text-2xl font-extrabold text-zinc-100">{item.value}</p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#B7F34A]/10 text-[#B7F34A]">
                  <Icon size={17} />
                </span>
              </div>
            </article>
          );
        })}
      </section>

      <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#141D26]">
        <div className="flex flex-col gap-4 border-b border-zinc-800 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 className="text-sm font-bold text-zinc-100">Booking history</h2>
            <p className="mt-1 text-[11px] text-zinc-500">
              {bookings.length} {bookings.length === 1 ? "booking" : "bookings"} total
            </p>
          </div>
          <div className="flex gap-1 overflow-x-auto rounded-xl border border-zinc-800 bg-[#10171E] p-1">
            {filters.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setFilter(item.value)}
                aria-pressed={filter === item.value}
                className={`shrink-0 rounded-lg px-3 py-2 text-[10px] font-bold transition ${
                  filter === item.value
                    ? "bg-[#B7F34A] text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-100"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {filteredBookings.length > 0 ? (
          <div className="divide-y divide-zinc-800">
            {filteredBookings.map((booking) => {
              const canCancel =
                (booking.status === "PENDING" || booking.status === "CONFIRMED") &&
                isUpcoming(booking) &&
                booking.paymentAttemptStatus !== "COMPLETE" &&
                booking.cashPaymentStatus !== "PAID";
              const canDelete =
                !booking.hasReview &&
                (booking.status === "CANCELLED"
                  ? booking.paymentAttemptStatus !== "COMPLETE" &&
                    booking.cashPaymentStatus !== "PAID"
                  : !booking.hasPaymentAttempt &&
                    booking.paymentMethod !== "CASH" &&
                    hasEnded(booking));
              return (
                <article key={booking.id} className="flex flex-col gap-4 p-4 sm:p-5 md:flex-row md:items-center">
                  <Link
                    href={`/allvenues/${encodeURIComponent(booking.venue.id)}`}
                    aria-label={`View ${booking.venue.name} venue profile and booking details`}
                    className="group flex min-w-0 flex-1 flex-col gap-4 rounded-xl outline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B7F34A] sm:flex-row sm:items-center"
                  >
                    <div className="h-20 w-full shrink-0 overflow-hidden rounded-xl bg-[#10171E] sm:w-32">
                      {booking.venue.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={booking.venue.image}
                          alt=""
                          className="h-full w-full object-cover transition group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-zinc-600">
                          <LuMapPin size={20} />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-zinc-100 group-hover:text-[#B7F34A]">
                          {booking.venue.name}
                        </h3>
                        <span className={`rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide ${statusStyles[booking.status]}`}>
                          {booking.status === "PENDING" ? "Awaiting payment" : booking.status}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500">
                        <LuMapPin size={13} /> {booking.venue.address}, {booking.venue.city}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-zinc-400">
                        <span className="inline-flex items-center gap-1.5">
                          <LuCalendarDays size={13} className="text-[#B7F34A]" />
                          {formatBookingDate(booking.bookingDate)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <LuClock3 size={13} className="text-[#B7F34A]" />
                          {booking.startTime}–{formatEndTime(booking.startTime, booking.duration)}
                        </span>
                        <span>Court {booking.courtNumber} · {booking.duration} hr</span>
                      </div>
                      <span className="mt-3 inline-flex items-center gap-1 text-[10px] font-bold text-[#B7F34A]">
                        View venue profile <LuArrowUpRight size={13} />
                      </span>
                    </div>
                  </Link>

                  <div className="flex items-center justify-between gap-4 border-t border-zinc-800 pt-3 md:block md:border-0 md:pt-0 md:text-right">
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wide text-zinc-500">
                        Booking total
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-[#B7F34A]">
                        NPR {booking.amount.toLocaleString("en-NP")}
                      </p>
                      <p className="text-[9px] text-zinc-500">
                        {booking.paymentMethod === "REWARD"
                          ? "Free hour reward"
                          : booking.paymentMethod === "CASH"
                          ? booking.cashPaymentStatus === "PAID"
                            ? "Cash paid at venue"
                            : booking.status === "CANCELLED"
                              ? "Cancelled · cash not collected"
                              : "Cash due at venue"
                          : booking.paymentAttemptStatus === "COMPLETE"
                            ? booking.cashPaymentStatus === "DUE"
                              ? `eSewa advance paid ${formatNpr(booking.esewaPaidAmount)} · cash balance due ${formatNpr(booking.cashBalanceAmount)}`
                              : booking.cashPaymentStatus === "PAID"
                                ? `eSewa advance paid ${formatNpr(booking.esewaPaidAmount)} · cash balance collected`
                                : "Paid with eSewa"
                          : booking.status === "PENDING"
                            ? "Payment required"
                            : "No online payment"}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      {booking.status === "PENDING" && (
                        <>
                          <EsewaPaymentButton
                            bookingId={booking.id}
                            checking={booking.paymentAttemptStatus === "INITIATED"}
                            className="rounded-lg bg-[#B7F34A] px-3 py-2 text-[10px] font-bold text-zinc-950 transition hover:bg-[#c9ff65] disabled:opacity-50"
                          />
                        </>
                      )}
                      <VenueShareButton
                        venueId={booking.venue.id}
                        venueName={booking.venue.name}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-400 transition hover:text-[#B7F34A]"
                      />
                      {canCancel && (
                        <button
                          type="button"
                          disabled={cancellingId === booking.id}
                          onClick={() => handleCancel(booking.id)}
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-500 transition hover:text-red-400 disabled:opacity-50 md:justify-end"
                        >
                          <LuX size={13} />
                          {cancellingId === booking.id ? "Cancelling..." : "Cancel booking"}
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          disabled={deletingId === booking.id}
                          onClick={() => handleDelete(booking.id)}
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-500 transition hover:text-red-400 disabled:opacity-50 md:justify-end"
                        >
                          <LuTrash2 size={13} />
                          {deletingId === booking.id ? "Deleting..." : "Delete history"}
                        </button>
                      )}
                      {(booking.paymentAttemptStatus === "COMPLETE" ||
                        booking.cashPaymentStatus === "PAID") && (
                        <span className="text-[10px] text-zinc-500">
                          Contact the venue for cancellation or refund requests.
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="flex min-h-64 flex-col items-center justify-center px-6 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-800 bg-[#10171E] text-zinc-500">
              <LuCalendarDays size={20} />
            </span>
            <h3 className="mt-4 text-sm font-bold text-zinc-200">
              {bookings.length === 0 ? "No bookings yet" : "No bookings in this view"}
            </h3>
            <p className="mt-1 max-w-sm text-xs leading-5 text-zinc-500">
              {bookings.length === 0
                ? "Browse verified venues and request a court. Your booking status and details will appear here."
                : "Try another filter to see more of your booking history."}
            </p>
            {bookings.length === 0 && (
              <Link
                href="/allvenues"
                className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#B7F34A] hover:text-white"
              >
                Explore venues <LuArrowUpRight size={14} />
              </Link>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
