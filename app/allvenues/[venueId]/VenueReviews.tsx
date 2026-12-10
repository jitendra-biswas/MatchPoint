"use client";

import { useEffect, useState } from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { BsStarFill } from "react-icons/bs";
import { toast } from "react-toastify";
import { canUsePlayerFeatures } from "@/lib/client-authorization";
import type { PublicVenueReview } from "@/lib/venue-types";
import { getReviewableBookings, submitVenueReview } from "./review-actions";

interface ReviewableBooking {
  id: string;
  bookingDate: string;
  startTime: string;
}

interface ReviewableBookingsResult {
  venueId: string;
  bookings: ReviewableBooking[];
  error?: string;
}

export default function VenueReviews({
  venueId,
  rating,
  reviewsCount,
  reviews,
}: {
  venueId: string;
  rating: number;
  reviewsCount: number;
  reviews: PublicVenueReview[];
}) {
  const router = useRouter();
  const { isLoaded, isSignedIn, user } = useUser();
  const { redirectToSignIn } = useClerk();
  const clerkUserId = user?.id;
  const isEligiblePlayer =
    isLoaded && isSignedIn && canUsePlayerFeatures(user);
  const [bookingResult, setBookingResult] =
    useState<ReviewableBookingsResult | null>(null);
  const [selectedBookingId, setSelectedBookingId] = useState("");
  const [selectedRating, setSelectedRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const currentBookingResult =
    bookingResult?.venueId === venueId ? bookingResult : null;
  const bookings = currentBookingResult?.bookings ?? [];
  const bookingsLoading = isEligiblePlayer && currentBookingResult === null;
  const bookingsError = currentBookingResult?.error ?? "";

  useEffect(() => {
    if (!isEligiblePlayer) return;
    let active = true;

    getReviewableBookings(venueId)
      .then((eligibleBookings) => {
        if (!active) return;
        setBookingResult({ venueId, bookings: eligibleBookings });
        setSelectedBookingId(eligibleBookings[0]?.id ?? "");
      })
      .catch((error: unknown) => {
        if (!active) return;
        setBookingResult({
          venueId,
          bookings: [],
          error:
            error instanceof Error
              ? error.message
              : "Could not check your review eligibility.",
        });
      });

    return () => {
      active = false;
    };
  }, [clerkUserId, isEligiblePlayer, venueId]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await submitVenueReview(
        venueId,
        selectedBookingId,
        selectedRating,
        comment,
      );
      toast.success("Your venue review was submitted.");
      setComment("");
      const remainingBookings = bookings.filter(
        (booking) => booking.id !== selectedBookingId,
      );
      setBookingResult({ venueId, bookings: remainingBookings });
      setSelectedBookingId(remainingBookings[0]?.id ?? "");
      setSelectedRating(5);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not submit your review.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-6" aria-labelledby="venue-reviews-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="venue-reviews-heading" className="text-xl font-bold">
            Player reviews
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Feedback from players with completed bookings.
          </p>
        </div>
        {reviewsCount > 0 ? (
          <div className="flex items-center gap-2 text-sm text-zinc-300">
            <BsStarFill aria-hidden="true" className="text-amber-400" />
            <span className="font-bold text-white">{rating.toFixed(1)}</span>
            <span>({reviewsCount} {reviewsCount === 1 ? "review" : "reviews"})</span>
          </div>
        ) : (
          <span className="text-sm text-zinc-500">No ratings yet</span>
        )}
      </div>

      {isLoaded && !isSignedIn && (
        <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
          <p className="text-sm text-zinc-300">
            Played here? Sign in as a verified player to leave a review.
          </p>
          <button
            type="button"
            onClick={() => redirectToSignIn({ redirectUrl: window.location.href })}
            className="mt-3 rounded-xl bg-[#B7F34A] px-4 py-2 text-sm font-bold text-zinc-950 transition hover:bg-[#c9ff65]"
          >
            Sign in to review
          </button>
        </div>
      )}

      {isLoaded && isSignedIn && !isEligiblePlayer && (
        <p className="rounded-xl border border-zinc-800 bg-[#111820] p-4 text-sm text-zinc-400">
          Reviews are available to verified player accounts.
        </p>
      )}

      {isEligiblePlayer && (
        <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
          {bookingsLoading ? (
            <p className="text-sm text-zinc-400">Checking completed bookings...</p>
          ) : bookingsError ? (
            <p role="alert" className="text-sm text-rose-300">{bookingsError}</p>
          ) : bookings.length === 0 ? (
            <p className="text-sm text-zinc-400">
              Reviews can be submitted after a confirmed booking is completed.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h3 className="font-bold text-white">Share your experience</h3>
              <div>
                <label
                  htmlFor="review-booking"
                  className="mb-2 block text-sm font-medium text-zinc-300"
                >
                  Completed booking
                </label>
                <select
                  id="review-booking"
                  value={selectedBookingId}
                  onChange={(event) => setSelectedBookingId(event.target.value)}
                  required
                  className="w-full rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2.5 text-sm text-white outline-none focus:border-[#B7F34A]"
                >
                  {bookings.map((booking) => (
                    <option key={booking.id} value={booking.id}>
                      {booking.bookingDate} at {booking.startTime}
                    </option>
                  ))}
                </select>
              </div>

              <fieldset>
                <legend className="mb-2 text-sm font-medium text-zinc-300">
                  Your rating
                </legend>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-label={`Rate ${value} out of 5 stars`}
                      aria-pressed={selectedRating === value}
                      onClick={() => setSelectedRating(value)}
                      className="rounded p-1 transition hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B7F34A]"
                    >
                      <BsStarFill
                        aria-hidden="true"
                        className={
                          value <= selectedRating
                            ? "text-amber-400"
                            : "text-zinc-600"
                        }
                      />
                    </button>
                  ))}
                </div>
              </fieldset>

              <div>
                <label
                  htmlFor="venue-review-comment"
                  className="mb-2 block text-sm font-medium text-zinc-300"
                >
                  Your review
                </label>
                <textarea
                  id="venue-review-comment"
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  minLength={10}
                  maxLength={1000}
                  required
                  rows={4}
                  placeholder="What was your experience like?"
                  className="w-full resize-y rounded-xl border border-zinc-700 bg-[#161F29] px-3 py-2.5 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-[#B7F34A]"
                />
                <p className="mt-1 text-right text-xs text-zinc-500">
                  {comment.length}/1000
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting || !selectedBookingId}
                className="rounded-xl bg-[#B7F34A] px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-[#c9ff65] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Submitting…" : "Submit review"}
              </button>
            </form>
          )}
        </div>
      )}

      {reviews.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {reviews.map((review) => (
            <article
              key={review.id}
              className="rounded-2xl border border-zinc-800 bg-[#161F29] p-5"
            >
              <div
                role="img"
                aria-label={`${review.rating} out of 5 stars`}
                className="flex gap-1"
              >
                {Array.from({ length: 5 }, (_, index) => (
                  <BsStarFill
                    key={index}
                    aria-hidden="true"
                    className={
                      index < review.rating
                        ? "text-amber-400"
                        : "text-zinc-700"
                    }
                  />
                ))}
              </div>
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-zinc-200">
                &ldquo;{review.comment}&rdquo;
              </p>
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-zinc-800 pt-3">
                <p className="text-sm font-semibold text-white">{review.playerName}</p>
                <time className="text-xs text-zinc-500">{review.date}</time>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-zinc-800 bg-[#111820] p-5 text-sm text-zinc-400">
          No reviews yet. Be the first player to share feedback about this venue.
        </p>
      )}
    </section>
  );
}
