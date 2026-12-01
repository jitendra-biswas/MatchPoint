"use client";

import FootsalArenaCard from "./FootsalArenaCard";
import ArenaBookingModal from "./ArenaBookingModal";
import VenueDetailsModal from "./VenueDetailsModal";
import Link from "next/link";
import { useState } from "react";
import { LiaAngleRightSolid } from "react-icons/lia";
import { useUser, useClerk } from "@clerk/nextjs";
import type { FutsalArena } from "@/lib/venue-types";

export type { FutsalArena } from "@/lib/venue-types";

const FeaturedFootsalArena = ({ arenas }: { arenas: FutsalArena[] }) => {
  const [selectedArena, setSelectedArena] = useState<FutsalArena | null>(null);
  const [detailsModalVenue, setDetailsModalVenue] = useState<FutsalArena | null>(null);
  const { isLoaded, isSignedIn } = useUser();
  const { redirectToSignIn } = useClerk();

  const futsalArenas = arenas.slice(0, 3);

  const handleBooking = (arena: FutsalArena) => {
    if (!isLoaded) return;

    if (!isSignedIn) {
      redirectToSignIn({
        redirectUrl: window.location.href,
      });
      return;
    }

    setSelectedArena(arena);
  };

  return (
    <div id="exploreVenues" className="relative w-full min-h-[600px] bg-[#0C1114] px-6 pb-16 md:px-12 lg:px-24">
      <div className="flex max-md:flex-col max-md:items-start justify-between items-center">
        <div>
          <h2 className="font-semibold text-[#B7F34A] text-sm pt-20">
            Top Rated Grounds
          </h2>

          <h1 className="text-3xl font-extrabold text-zinc-100">
            Featured Futsal Arenas
          </h1>

          <p className="text-sm text-zinc-500">Verified futsal arenas</p>
        </div>

        <Link
          href="/allvenues"
          className="text-[#B7F34A] mt-10 max-md:mt-2 border border-[#B7F34A]/30 p-2 rounded-md text-xs flex items-center gap-1 hover:bg-[#B7F34A] hover:text-black transition"
        >
          View All Venues <LiaAngleRightSolid />
        </Link>
      </div>

      {futsalArenas.length > 0 ? (
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {futsalArenas.map((arena) => (
            <FootsalArenaCard
              key={arena.id}
              arena={arena}
              showBookingCard={() => handleBooking(arena)}
              onShowDetails={() => setDetailsModalVenue(arena)}
            />
          ))}
        </div>
      ) : (
        <p className="mt-10 rounded-2xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-500">
          No verified venues are available yet. Check back soon.
        </p>
      )}

      {detailsModalVenue && (
        <VenueDetailsModal
          venue={detailsModalVenue}
          onClose={() => setDetailsModalVenue(null)}
          onBookNow={handleBooking}
        />
      )}

      {selectedArena && (
        <ArenaBookingModal
          arena={selectedArena}
          onClose={() => setSelectedArena(null)}
        />
      )}
    </div>
  );
};

export default FeaturedFootsalArena;
