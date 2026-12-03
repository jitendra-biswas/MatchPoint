"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LuCalendarDays,
  LuClock3,
  LuMapPin,
  LuUsers,
  LuX,
} from "react-icons/lu";
import { formatTimeLabel } from "@/lib/booking-time";
import {
  closeOpenMatch,
  joinOpenMatch,
  leaveOpenMatch,
  publishOpenMatch,
} from "./actions";

export interface PublishableBookingView {
  id: string;
  venueName: string;
  city: string;
  bookingDate: string;
  startTime: string;
  courtNumber: number;
  openMatchId: string | null;
}

export interface PlayerMatchView {
  id: string;
  isOrganizer: boolean;
  isParticipant: boolean;
  maxPlayers: number;
  organizerName: string;
  participantNames: string[];
  venueName: string;
  city: string;
  address: string;
  bookingDate: string;
  startTime: string;
  duration: number;
  courtNumber: number;
}

function formatDate(value: string) {
  return new Date(`${value}T12:00:00+05:45`).toLocaleDateString("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Kathmandu",
  });
}

export default function PlayerMatchPoolPanel({
  bookings,
  availableMatches,
  myMatches,
}: {
  bookings: PublishableBookingView[];
  availableMatches: PlayerMatchView[];
  myMatches: PlayerMatchView[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  async function runAction(action: () => Promise<void>, successMessage: string) {
    setBusy(true);
    setErrorMessage("");
    setNotice("");
    try {
      await action();
      setNotice(successMessage);
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "The match could not be updated.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handlePublish(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    await runAction(
      () =>
        publishOpenMatch(
          String(data.get("bookingId") ?? ""),
          Number(data.get("maxPlayers")),
        ),
      "Your booking is now listed in the Match Pool.",
    );
  }

  function renderMatch(match: PlayerMatchView) {
    const totalPlayers = match.participantNames.length + 1;
    return (
      <article
        key={match.id}
        className="rounded-xl border border-zinc-800 bg-[#0C1114] p-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-bold text-zinc-100">{match.venueName}</h3>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500">
              <LuMapPin size={13} className="shrink-0 text-[#B7F34A]" />
              {match.address}, {match.city}
            </p>
          </div>
          <span className="rounded-full border border-[#B7F34A]/20 bg-[#B7F34A]/10 px-2.5 py-1 text-[10px] font-bold text-[#B7F34A]">
            {totalPlayers}/{match.maxPlayers} players
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <LuCalendarDays size={13} className="text-[#B7F34A]" />
            {formatDate(match.bookingDate)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <LuClock3 size={13} className="text-[#B7F34A]" />
            {formatTimeLabel(match.startTime)} · {match.duration} hr
          </span>
          <span>Court {match.courtNumber}</span>
        </div>

        <div className="mt-4 border-t border-zinc-800 pt-3">
          <p className="text-[10px] font-semibold text-zinc-500">
            Organized by {match.organizerName}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[match.organizerName, ...match.participantNames].map((name, index) => (
              <span
                key={`${match.id}-${index}`}
                className="rounded-full border border-zinc-700 bg-[#141D26] px-2.5 py-1 text-[10px] text-zinc-300"
              >
                {name}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          {match.isOrganizer ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (window.confirm("Remove this open match from the Match Pool?")) {
                  void runAction(
                    () => closeOpenMatch(match.id),
                    "The open match was closed.",
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-300 hover:text-red-200 disabled:opacity-60"
            >
              <LuX size={14} /> Close match
            </button>
          ) : match.isParticipant ? (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(
                  () => leaveOpenMatch(match.id),
                  "You left the match.",
                )
              }
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-red-300 disabled:opacity-60"
            >
              <LuX size={14} /> Leave match
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || totalPlayers >= match.maxPlayers}
              onClick={() =>
                void runAction(
                  () => joinOpenMatch(match.id),
                  "You joined the match.",
                )
              }
              className="rounded-lg bg-[#B7F34A] px-3 py-2 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Join match
            </button>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-zinc-800 bg-[#141D26] p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#B7F34A]/10 text-[#B7F34A]">
            <LuUsers size={19} />
          </span>
          <div>
            <h2 className="text-sm font-bold text-zinc-100">Share a confirmed booking</h2>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-zinc-500">
              Publish one of your upcoming confirmed reservations so other players can join.
              The organizer remains responsible for the booking and venue payment.
            </p>
          </div>
        </div>

        {bookings.length > 0 ? (
          <form onSubmit={handlePublish} className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px_auto]">
            <label>
              <span className="sr-only">Confirmed booking</span>
              <select
                name="bookingId"
                required
                defaultValue={
                  bookings.find((booking) => !booking.openMatchId)?.id ??
                  bookings[0].id
                }
                className="w-full rounded-xl border border-zinc-700 bg-[#0C1114] px-3 py-2.5 text-xs text-zinc-200 focus:border-[#B7F34A] focus:outline-none"
              >
                {bookings.map((booking) => (
                  <option
                    key={booking.id}
                    value={booking.id}
                    disabled={Boolean(booking.openMatchId)}
                  >
                    {booking.venueName} · {formatDate(booking.bookingDate)} ·{" "}
                    {formatTimeLabel(booking.startTime)} · Court {booking.courtNumber}
                    {booking.openMatchId ? " (already shared)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Maximum players, including you</span>
              <select
                name="maxPlayers"
                defaultValue="10"
                className="w-full rounded-xl border border-zinc-700 bg-[#0C1114] px-3 py-2.5 text-xs text-zinc-200 focus:border-[#B7F34A] focus:outline-none"
              >
                {Array.from({ length: 21 }, (_, index) => index + 2).map((count) => (
                  <option key={count} value={count}>
                    {count} players total
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={busy || bookings.every((booking) => booking.openMatchId)}
              className="rounded-xl bg-[#B7F34A] px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Publish match
            </button>
          </form>
        ) : (
          <p className="mt-5 rounded-xl border border-zinc-800 bg-[#0C1114] p-4 text-xs text-zinc-400">
            You need an upcoming confirmed booking before you can publish a match.{" "}
            <Link href="/allvenues" className="font-bold text-[#B7F34A] hover:text-white">
              Find a venue
            </Link>
          </p>
        )}
      </section>

      {(errorMessage || notice) && (
        <p
          role={errorMessage ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-xs ${
            errorMessage
              ? "border-red-500/20 bg-red-500/5 text-red-300"
              : "border-emerald-500/20 bg-emerald-500/5 text-emerald-300"
          }`}
        >
          {errorMessage || notice}
        </p>
      )}

      <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#141D26]">
        <div className="border-b border-zinc-800 p-5">
          <h2 className="text-sm font-bold text-zinc-100">Your matches</h2>
          <p className="mt-1 text-xs text-zinc-500">
            Open matches you organized or joined.
          </p>
        </div>
        {myMatches.length === 0 ? (
          <p className="px-5 py-10 text-center text-xs text-zinc-500">
            You have not organized or joined an open match yet.
          </p>
        ) : (
          <div className="grid gap-3 p-5 md:grid-cols-2">
            {myMatches.map(renderMatch)}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#141D26]">
        <div className="flex items-center justify-between border-b border-zinc-800 p-5">
          <div>
            <h2 className="text-sm font-bold text-zinc-100">Open matches</h2>
            <p className="mt-1 text-xs text-zinc-500">Upcoming games with room for more players.</p>
          </div>
          <LuUsers className="text-[#B7F34A]" size={20} />
        </div>
        {availableMatches.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <LuUsers className="mx-auto text-zinc-600" size={28} />
            <p className="mt-3 text-sm font-semibold text-zinc-300">No open matches right now</p>
            <p className="mt-1 text-xs text-zinc-500">
              Check back later or share one of your confirmed bookings.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 p-5 md:grid-cols-2">
            {availableMatches.map(renderMatch)}
          </div>
        )}
      </section>
    </div>
  );
}
