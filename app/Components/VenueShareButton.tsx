"use client";

import { toast } from "react-toastify";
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
  const shareVenue = async () => {
    const url = new URL(`/allvenues/${encodeURIComponent(venueId)}`, window.location.origin).toString();

    try {
      if (navigator.share) {
        await navigator.share({
          title: `${venueName} | MatchPoint`,
          text: `Check out ${venueName} on MatchPoint`,
          url,
        });
        toast.success("Venue profile shared.");
        return;
      }

      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        toast.success("Venue profile link copied.");
        return;
      }

      throw new Error("Sharing is unavailable in this browser.");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      toast.error(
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
    </span>
  );
}
