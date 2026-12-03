"use client";

import { useState } from "react";
import { LuShare2 } from "react-icons/lu";

interface VenueShareButtonProps {
  venueId: string;
  venueName: string;
  className?: string;
}

export default function VenueShareButton({
  venueId,
  venueName,
  className,
}: VenueShareButtonProps) {
  const [message, setMessage] = useState("");
  const [hasError, setHasError] = useState(false);

  const shareVenue = async () => {
    const url = new URL(`/allvenues/${encodeURIComponent(venueId)}`, window.location.origin).toString();
    setMessage("");
    setHasError(false);

    try {
      if (navigator.share) {
        await navigator.share({
          title: `${venueName} | MatchPoint`,
          text: `Check out ${venueName} on MatchPoint`,
          url,
        });
        setMessage("Venue profile shared.");
        return;
      }

      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setMessage("Venue profile link copied.");
        return;
      }

      throw new Error("Sharing is unavailable in this browser.");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setHasError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not share the venue profile.",
      );
    }
  };

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={shareVenue}
        className={
          className ??
          "inline-flex items-center gap-2 rounded-xl border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 transition hover:border-[#B7F34A]/60 hover:text-[#B7F34A]"
        }
      >
        <LuShare2 size={14} />
        Share
      </button>
      {message && (
        <span
          role={hasError ? "alert" : "status"}
          className={`max-w-48 text-right text-[10px] ${hasError ? "text-red-400" : "text-zinc-400"}`}
        >
          {message}
        </span>
      )}
    </span>
  );
}
