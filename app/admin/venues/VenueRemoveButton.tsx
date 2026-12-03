"use client";

import { useState } from "react";
import { LuTrash2 } from "react-icons/lu";
import { deleteAdminVenue } from "./actions";

export default function VenueRemoveButton({
  venueId,
  venueName,
}: {
  venueId: string;
  venueName: string;
}) {
  const [isRemoving, setIsRemoving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleRemove() {
    if (
      !window.confirm(
        `Permanently remove "${venueName}" and all of its bookings? This cannot be undone.`,
      )
    ) {
      return;
    }

    setIsRemoving(true);
    setErrorMessage("");
    try {
      await deleteAdminVenue(venueId);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not remove this venue.",
      );
    } finally {
      setIsRemoving(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleRemove}
        disabled={isRemoving}
        className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <LuTrash2 size={14} />
        {isRemoving ? "Removing..." : "Remove venue"}
      </button>
      {errorMessage && (
        <p role="alert" className="mt-2 text-xs text-red-300">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
