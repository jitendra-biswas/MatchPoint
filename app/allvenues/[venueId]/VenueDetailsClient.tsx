"use client";

import { useState } from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import Link from "next/link";
import Image from "next/image";
import { BsCheckCircleFill, BsStarFill } from "react-icons/bs";
import { toast } from "react-toastify";
import { FiArrowLeft, FiClock, FiExternalLink, FiMail, FiMapPin, FiPhone } from "react-icons/fi";
import Navbar from "@/app/Components/Navbar";
import Footer from "@/app/Components/Footer";
import ArenaBookingModal from "@/app/Components/ArenaBookingModal";
import VenueShareButton from "@/app/Components/VenueShareButton";
import { canUsePlayerFeatures } from "@/lib/client-authorization";
import type { PublicVenue, PublicVenueReview } from "@/lib/venue-types";
import VenueReviews from "./VenueReviews";

export default function VenueDetailsClient({
  venue,
  reviews,
}: {
  venue: PublicVenue;
  reviews: PublicVenueReview[];
}) {
  const [bookingOpen, setBookingOpen] = useState(false);
  const { isLoaded, isSignedIn, user } = useUser();
  const { redirectToSignIn } = useClerk();
  const mapQuery = [venue.name, venue.address, venue.location, venue.city]
    .filter(Boolean)
    .join(", ");
  const mapEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=15&output=embed`;
  const mapLinkUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;

  const handleBooking = () => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      redirectToSignIn({ redirectUrl: window.location.href });
      return;
    }
    if (!canUsePlayerFeatures(user)) {
      toast.info("Booking is only available to verified player accounts.");
      return;
    }
    setBookingOpen(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0C1114] text-white">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-28 md:px-10">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link
            href="/allvenues"
            className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-400 transition hover:text-[#B7F34A]"
          >
            <FiArrowLeft /> All venues
          </Link>
          <VenueShareButton venueId={venue.id} venueName={venue.name} />
        </div>

        <section className="relative overflow-hidden rounded-3xl border border-zinc-800 bg-[#161F29]">
          <div className="relative h-72 sm:h-96">
            <Image
              src={venue.image}
              alt={venue.name}
              fill
              unoptimized
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-linear-to-t from-[#111820] via-black/20 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10">
              <div className="mb-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-[#B7F34A] px-3 py-1 text-xs font-bold text-zinc-950">
                  {venue.courtType}
                </span>
                <span className="rounded-full border border-white/20 bg-black/40 px-3 py-1 text-xs font-semibold text-white">
                  {venue.city}
                </span>
              </div>
              <h1 className="text-3xl font-black tracking-tight sm:text-5xl">{venue.name}</h1>
              <p className="mt-2 flex items-center gap-2 text-sm text-zinc-200">
                <FiMapPin className="shrink-0 text-[#B7F34A]" />
                {venue.location}, {venue.city}
              </p>
            </div>
          </div>

          <div className="grid gap-8 p-6 sm:p-10 lg:grid-cols-[1fr_340px]">
            <div className="space-y-8">
              <section>
                <h2 className="text-xl font-bold">About this venue</h2>
                <p className="mt-3 whitespace-pre-line text-sm leading-7 text-zinc-400">
                  {venue.description?.trim() || "Venue description has not been added yet."}
                </p>
              </section>

              <section>
                <h2 className="text-xl font-bold">Facilities</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {venue.facilities.map((facility) => (
                    <div
                      key={facility}
                      className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-[#111820] p-3 text-sm text-zinc-300"
                    >
                      <BsCheckCircleFill className="shrink-0 text-[#B7F34A]" />
                      {facility}
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <h2 className="text-xl font-bold">Venue information</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-zinc-800 bg-[#111820] p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Address</p>
                    <p className="mt-2 flex items-start gap-2 text-sm text-zinc-200">
                      <FiMapPin className="mt-0.5 shrink-0 text-[#B7F34A]" />
                      {venue.address}
                    </p>
                  </div>
                  {venue.timing && (
                    <div className="rounded-xl border border-zinc-800 bg-[#111820] p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Operating hours</p>
                      <p className="mt-2 flex items-center gap-2 text-sm text-zinc-200">
                        <FiClock className="text-[#B7F34A]" />
                        {venue.timing}
                      </p>
                    </div>
                  )}
                  {venue.contactPhone && (
                    <div className="rounded-xl border border-zinc-800 bg-[#111820] p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Phone</p>
                      <a href={`tel:${venue.contactPhone}`} className="mt-2 flex items-center gap-2 text-sm text-[#B7F34A] hover:underline">
                        <FiPhone /> {venue.contactPhone}
                      </a>
                    </div>
                  )}
                  {venue.contactEmail && (
                    <div className="rounded-xl border border-zinc-800 bg-[#111820] p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Email</p>
                      <a href={`mailto:${venue.contactEmail}`} className="mt-2 flex items-center gap-2 break-all text-sm text-[#B7F34A] hover:underline">
                        <FiMail /> {venue.contactEmail}
                      </a>
                    </div>
                  )}
                </div>
              </section>

              <VenueReviews
                venueId={venue.id}
                rating={venue.rating ?? 0}
                reviewsCount={venue.reviewsCount ?? 0}
                reviews={reviews}
              />

              <section>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">Find us</h2>
                    <p className="mt-1 text-sm text-zinc-400">{venue.address}, {venue.city}</p>
                  </div>
                  <a
                    href={mapLinkUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#B7F34A] hover:underline"
                  >
                    Open in Google Maps <FiExternalLink />
                  </a>
                </div>
                <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-800">
                  <iframe
                    title={`${venue.name} location on Google Maps`}
                    src={mapEmbedUrl}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                    className="h-72 w-full border-0 sm:h-96"
                  />
                </div>
              </section>
            </div>

            <aside className="h-fit rounded-2xl border border-zinc-800 bg-[#111820] p-5 lg:sticky lg:top-24">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Starting price</p>
                  <p className="mt-1 text-2xl font-black text-[#B7F34A]">
                    NPR {venue.startingPrice.toLocaleString()}
                    <span className="text-sm font-medium text-zinc-500"> / hr</span>
                  </p>
                </div>
                {venue.rating !== undefined && (
                  <span className="flex items-center gap-1 text-sm font-bold text-white">
                    {(venue.reviewsCount ?? 0) > 0 ? (
                      <>
                        <BsStarFill className="text-amber-400" />
                        {venue.rating.toFixed(1)}
                        <span className="text-xs font-normal text-zinc-500">
                          ({venue.reviewsCount})
                        </span>
                      </>
                    ) : (
                      <span className="text-xs font-medium text-zinc-400">
                        No reviews yet
                      </span>
                    )}
                  </span>
                )}
              </div>
              <div className="space-y-3 py-4 text-sm text-zinc-300">
                <p><span className="font-bold text-white">{venue.availableCourts}</span> available court{venue.availableCourts === 1 ? "" : "s"}</p>
                <p><span className="font-bold text-white">{venue.facilities.length}</span> listed facilities</p>
              </div>
              <button
                type="button"
                onClick={handleBooking}
                className="w-full rounded-xl bg-[#B7F34A] px-5 py-3 text-sm font-black text-zinc-950 transition hover:bg-[#c9ff65]"
              >
                Book this venue
              </button>
            </aside>
          </div>
        </section>
      </main>
      <Footer />
      {bookingOpen && (
        <ArenaBookingModal arena={venue} onClose={() => setBookingOpen(false)} />
      )}
    </div>
  );
}
