import React from "react";
import Link from "next/link";
import { GoArrowRight } from "react-icons/go";
import { BsStarFill } from "react-icons/bs";
import { getRecentPublicVenueReviews } from "@/lib/public-venues";

const ReviewSectionLandingPage = async () => {
  const reviewData = await getRecentPublicVenueReviews();
  return (
    <div className="w-full h-fit bg-[#111820] flex flex-col items-center pt-24 border-t border-t-zinc-800">
      <h2 className="text-sm font-bold text-[#B7F34A] uppercase">
        Trusted by players
      </h2>
      <h1 className="text-3xl font-extrabold text-zinc-100 max-md:text-xl">
        Real reviews from MatchPoint venues
      </h1>

      {reviewData.length > 0 ? (
        <div className="reviews flex max-md:flex-col gap-6 mt-14 px-5 pb-20">
          {reviewData.map((item) => (
            <div
              key={item.id}
              className="card w-96 max-md:w-full border border-zinc-800 rounded-2xl bg-[#161F29] p-7 flex flex-col justify-between gap-6"
            >
              <div>
                <div
                  role="img"
                  aria-label={`${item.rating} out of 5 stars`}
                  className="flex gap-1"
                >
                  {Array.from({ length: 5 }, (_, index) => (
                    <BsStarFill
                      key={index}
                      aria-hidden="true"
                      className={
                        index < item.rating ? "text-amber-400" : "text-zinc-700"
                      }
                    />
                  ))}
                </div>
                <p className="mt-4 text-sm italic text-zinc-200">
                  &ldquo;{item.comment}&rdquo;
                </p>
              </div>

              <div className="border-t border-zinc-800 pt-5">
                <p className="font-bold text-zinc-100">{item.playerName}</p>
                <p className="mt-1 text-sm text-[#B7F34A]">{item.venueName}</p>
                <p className="mt-2 text-xs text-gray-500">
                  {item.city}, {item.date}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-8 pb-20 text-sm text-zinc-400">
          No player reviews yet. Book a venue and share your experience.
        </p>
      )}

      <div className="w-full h-fit border-t border-t-gray-700 flex flex-col items-center gap-5 py-20 border-b border-b-gray-700">
        <h1 className="text-4xl max-md:text-3xl text-center font-extrabold text-zinc-100">
          Ready to Kick Off Your Next Match?
        </h1>
        <p className="text-zinc-400 text-center w-[40vw] max-md:w-[90vw]">
          Join thousands of futsal enthusiasts in Nepal. Discover available
          grounds, book in seconds, and play with your squad.
        </p>
        <Link href="/allvenues" className="w-fit bg-[#B7F34A] text-zinc-900 font-semibold px-7 py-3 max-md:px-3 max-md:py-1 max-md:rounded-md flex items-center gap-2 rounded-xl cursor-pointer hover:scale-105 transition-all hover:shadow-2xl border-0  shadow-[#73a419]">
          Explore Futsal Grounds Now <GoArrowRight />
        </Link>
      </div>
    </div>
  );
};

export default ReviewSectionLandingPage;
