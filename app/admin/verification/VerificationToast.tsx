"use client";

import { useEffect } from "react";
import { toast } from "react-toastify";

export default function VerificationToast({ error }: { error?: string }) {
  useEffect(() => {
    if (error === "already-reviewed") {
      toast.error(
        "This venue has already been reviewed or no longer exists. The queue has been refreshed.",
        { toastId: "verification-already-reviewed" },
      );
    }
  }, [error]);

  return null;
}
