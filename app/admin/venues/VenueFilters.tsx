"use client";

import type { ChangeEvent } from "react";
import Link from "next/link";
import { LuSearch } from "react-icons/lu";

type VenueStatus = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

interface VenueFiltersProps {
  cities: { city: string }[];
  city: string;
  status: VenueStatus;
  query: string;
}

function applySelectFilter(event: ChangeEvent<HTMLSelectElement>) {
  event.currentTarget.form?.requestSubmit();
}

export default function VenueFilters({
  cities,
  city,
  status,
  query,
}: VenueFiltersProps) {
  return (
    <form
      action="/admin/venues"
      method="get"
      className="flex flex-col gap-2 sm:flex-row"
    >
      <label className="sr-only" htmlFor="venue-city">
        Filter by city
      </label>
      <select
        id="venue-city"
        name="city"
        defaultValue={city}
        onChange={applySelectFilter}
        className="rounded-xl border border-zinc-700 bg-[#0C1114] px-3 py-2.5 text-xs text-zinc-200 focus:border-[#B7F34A] focus:outline-none"
      >
        <option value="">All cities</option>
        {cities.map(({ city: venueCity }) => (
          <option key={venueCity} value={venueCity}>
            {venueCity}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor="venue-status">
        Filter by verification status
      </label>
      <select
        id="venue-status"
        name="status"
        defaultValue={status}
        onChange={applySelectFilter}
        className="rounded-xl border border-zinc-700 bg-[#0C1114] px-3 py-2.5 text-xs text-zinc-200 focus:border-[#B7F34A] focus:outline-none"
      >
        <option value="ALL">All statuses</option>
        <option value="PENDING">Pending review</option>
        <option value="APPROVED">Approved</option>
        <option value="REJECTED">Rejected</option>
      </select>
      <div className="flex gap-2">
        <label className="relative min-w-0 flex-1 sm:w-64">
          <LuSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input
            type="search"
            name="query"
            defaultValue={query}
            placeholder="Search venue, address, phone"
            className="w-full rounded-xl border border-zinc-700 bg-[#0C1114] py-2.5 pl-9 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-[#B7F34A] focus:outline-none"
          />
        </label>
        <button
          type="submit"
          className="rounded-xl bg-[#B7F34A] px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65]"
        >
          Filter
        </button>
        {(query || city || status !== "ALL") && (
          <Link
            href="/admin/venues"
            className="inline-flex items-center rounded-xl border border-zinc-700 px-3 py-2.5 text-xs font-semibold text-zinc-300 hover:border-zinc-500"
          >
            Clear
          </Link>
        )}
      </div>
    </form>
  );
}
