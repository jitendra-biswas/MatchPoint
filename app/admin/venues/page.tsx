import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/prisma";
import { requireAppRolePage } from "@/lib/app-authorization";
import AdminSidebar from "../components/AdminSidebar";
import { setVenueVerificationStatus } from "../verification/actions";
import VenueRemoveButton from "./VenueRemoveButton";
import VenueFilters from "./VenueFilters";
import { LuBuilding2, LuCheck, LuMapPin, LuPhone, LuUsers, LuX } from "react-icons/lu";

export const instant = false;

const VENUES_PER_PAGE = 12;

function getSafeOffset(value?: string) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return 0;
  return Math.floor(parsed / VENUES_PER_PAGE) * VENUES_PER_PAGE;
}

function formatPrice(price: number) {
  return `NPR ${price.toLocaleString("en-NP")}`;
}

function getVerificationBadge(status: string) {
  if (status === "APPROVED") {
    return {
      label: "Approved",
      className: "border-emerald-500/20 bg-emerald-500/10 text-emerald-400",
    };
  }
  if (status === "REJECTED") {
    return {
      label: "Rejected",
      className: "border-red-500/20 bg-red-500/10 text-red-400",
    };
  }
  return {
    label: "Pending review",
    className: "border-amber-400/20 bg-amber-400/10 text-amber-400",
  };
}

const VERIFICATION_STATUSES = ["ALL", "PENDING", "APPROVED", "REJECTED"] as const;

export default async function AdminVenuesPage({
  searchParams,
}: {
  searchParams: Promise<{ query?: string; city?: string; status?: string; offset?: string }>;
}) {
  await requireAppRolePage("admin");

  const params = await searchParams;
  const query = params.query?.trim().slice(0, 100) ?? "";
  const city = params.city?.trim().slice(0, 80) ?? "";
  const requestedStatus = params.status?.toUpperCase() ?? "ALL";
  const status = VERIFICATION_STATUSES.find((item) => item === requestedStatus) ?? "ALL";
  const offset = getSafeOffset(params.offset);
  const where = {
    ...(city ? { city } : {}),
    ...(status !== "ALL" ? { verificationStatus: status } : {}),
    ...(query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" as const } },
            { location: { contains: query, mode: "insensitive" as const } },
            { address: { contains: query, mode: "insensitive" as const } },
            { city: { contains: query, mode: "insensitive" as const } },
            { contactPhone: { contains: query, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [totalCount, pendingCount, filteredCount, courtAggregate, cities] = await Promise.all([
    prisma.venue.count(),
    prisma.venue.count({ where: { verificationStatus: "PENDING" } }),
    prisma.venue.count({ where }),
    prisma.venue.aggregate({ where, _sum: { availableCourts: true } }),
    prisma.venue.findMany({
      distinct: ["city"],
      select: { city: true },
      orderBy: { city: "asc" },
    }),
  ]);
  const venues = await prisma.venue.findMany({
    where,
    include: {
      owner: { select: { name: true, email: true, phone: true } },
    },
    orderBy: { createdAt: "desc" },
    skip: offset,
    take: VENUES_PER_PAGE,
  });

  if (filteredCount > 0 && offset >= filteredCount) {
    const lastOffset =
      Math.floor((filteredCount - 1) / VENUES_PER_PAGE) * VENUES_PER_PAGE;
    const safeParams = new URLSearchParams({
      ...(query ? { query } : {}),
      ...(city ? { city } : {}),
      ...(status !== "ALL" ? { status } : {}),
      offset: String(lastOffset),
    });
    redirect(`/admin/venues?${safeParams}`);
  }

  const totalPages = Math.ceil(filteredCount / VENUES_PER_PAGE);
  const currentPage = Math.floor(offset / VENUES_PER_PAGE) + 1;
  const firstResult = filteredCount === 0 ? 0 : offset + 1;
  const lastResult = Math.min(offset + venues.length, filteredCount);
  const totalCourts = courtAggregate._sum.availableCourts ?? 0;

  return (
    <div className="min-h-screen bg-[#0C1114] text-white">
      <AdminSidebar />

      <div className="min-h-screen lg:pl-[260px]">
        <main className="mx-auto max-w-[1600px] space-y-6 p-5 pt-20 lg:p-8">
          <section className="rounded-2xl border border-zinc-800 bg-[#111820] p-6 sm:p-8">
            <span className="mb-3 inline-block rounded-md border border-[#B7F34A]/30 bg-[#B7F34A]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#B7F34A]">
              Platform Directory
            </span>
            <h1 className="text-2xl font-extrabold text-zinc-100 sm:text-3xl">Venues</h1>
            <p className="mt-2 text-sm text-zinc-400">
              Browse registered futsal venues, court capacity, pricing, and owner contact details.
            </p>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
              <p className="text-xs text-zinc-400">Registered Venues</p>
              <p className="mt-2 text-2xl font-black text-white">{totalCount.toLocaleString()}</p>
              <p className="mt-1 text-xs text-zinc-500">Venue records in the platform</p>
            </div>
            <div className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5">
              <p className="text-xs text-zinc-400">Pending Review</p>
              <p className="mt-2 text-2xl font-black text-amber-400">{pendingCount.toLocaleString()}</p>
              <p className="mt-1 text-xs text-zinc-500">Need an approval decision</p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
              <p className="text-xs text-zinc-400">Total Courts</p>
              <p className="mt-2 text-2xl font-black text-[#B7F34A]">{totalCourts.toLocaleString()}</p>
              <p className="mt-1 text-xs text-zinc-500">{city ? `In ${city}` : "Across all cities"}</p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
              <p className="text-xs text-zinc-400">Locations</p>
              <p className="mt-2 text-2xl font-black text-white">{cities.length}</p>
              <p className="mt-1 text-xs text-zinc-500">Cities represented</p>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#111820]">
            <div className="flex flex-col justify-between gap-4 border-b border-zinc-800 p-5 lg:flex-row lg:items-center">
              <div>
                <h2 className="text-base font-bold text-white">Venue Directory</h2>
                <p className="mt-1 text-xs text-zinc-500">
                  {firstResult}-{lastResult} of {filteredCount.toLocaleString()} venues
                  {query ? ` matching “${query}”` : ""}
                  {city ? ` in ${city}` : ""}
                  {status !== "ALL" ? ` · ${status.toLowerCase()}` : ""}
                </p>
              </div>
              <VenueFilters
                cities={cities}
                city={city}
                status={status}
                query={query}
              />
            </div>

            {venues.length === 0 ? (
              <div className="px-5 py-16 text-center">
                <LuBuilding2 className="mx-auto h-8 w-8 text-zinc-600" />
                <h3 className="mt-3 text-sm font-bold text-zinc-200">
                  {totalCount === 0 ? "No venues registered yet" : "No venues found"}
                </h3>
                <p className="mt-1 text-xs text-zinc-500">
                  {totalCount === 0
                    ? "Venue records will appear here after they are saved to the platform."
                    : "Try another search term or city."}
                </p>
              </div>
            ) : (
              <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
                {venues.map((venue) => (
                  <article key={venue.id} className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#0C1114]">
                    <div className="relative h-44 bg-[#161F29]">
                      {venue.image ? (
                        <Image src={venue.image} alt={venue.name} fill unoptimized className="object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center">
                          <LuBuilding2 className="h-10 w-10 text-zinc-700" />
                        </div>
                      )}
                      <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full border border-white/10 bg-black/65 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur">
                        <LuMapPin className="text-[#B7F34A]" /> {venue.city}
                      </span>
                    </div>
                    <div className="space-y-4 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate text-base font-bold text-zinc-100">{venue.name}</h3>
                          <p className="mt-1 line-clamp-2 text-xs text-zinc-400">{venue.address}</p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          {(() => {
                          const verification = getVerificationBadge(venue.verificationStatus);
                          return (
                            <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${verification.className}`}>
                              {verification.label}
                            </span>
                          );
                          })()}
                          {venue.isArchived && (
                            <span className="rounded-full border border-zinc-600 bg-zinc-800 px-2.5 py-1 text-[10px] font-bold text-zinc-300">
                              Archived
                            </span>
                          )}
                        </div>
                      </div>
                      {venue.verificationStatus === "PENDING" && (
                        <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-3">
                          <p className="text-[11px] font-semibold text-amber-300">
                            This venue is waiting for admin approval.
                          </p>
                          <div className="mt-3 flex gap-2">
                            <form action={setVenueVerificationStatus} className="flex-1">
                              <input type="hidden" name="venueId" value={venue.id} />
                              <input type="hidden" name="status" value="APPROVED" />
                              <button
                                type="submit"
                                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#B7F34A] px-3 py-2 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65]"
                              >
                                <LuCheck size={14} /> Approve venue
                              </button>
                            </form>
                            <form action={setVenueVerificationStatus} className="flex-1">
                              <input type="hidden" name="venueId" value={venue.id} />
                              <input type="hidden" name="status" value="REJECTED" />
                              <button
                                type="submit"
                                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-300 transition hover:bg-red-500/20"
                              >
                                <LuX size={14} /> Reject
                              </button>
                            </form>
                          </div>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-3 border-y border-zinc-800 py-3">
                        <div>
                          <p className="text-[10px] uppercase tracking-wide text-zinc-500">Courts</p>
                          <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                            <LuBuilding2 className="text-[#B7F34A]" /> {venue.availableCourts} · {venue.courtType}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wide text-zinc-500">Starting rate</p>
                          <p className="mt-1 text-xs font-bold text-[#B7F34A]">{formatPrice(Number(venue.startingPrice))} / hr</p>
                        </div>
                      </div>
                      <div className="space-y-2 text-xs">
                        <p className="flex items-center gap-2 text-zinc-300">
                          <LuUsers className="shrink-0 text-zinc-500" />
                          {venue.owner.name || venue.owner.email || "Venue owner"}
                        </p>
                        <p className="flex items-center gap-2 text-zinc-400">
                          <LuPhone className="shrink-0 text-zinc-500" /> {venue.contactPhone}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {venue.facilities.slice(0, 4).map((facility) => (
                          <span key={facility} className="rounded-md border border-zinc-800 bg-[#161F29] px-2 py-1 text-[10px] text-zinc-400">
                            {facility}
                          </span>
                        ))}
                        {venue.facilities.length > 4 && (
                          <span className="rounded-md border border-zinc-800 px-2 py-1 text-[10px] text-zinc-500">
                            +{venue.facilities.length - 4} more
                          </span>
                        )}
                      </div>
                      <VenueRemoveButton venueId={venue.id} venueName={venue.name} />
                    </div>
                  </article>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between border-t border-zinc-800 px-5 py-4">
              <p className="text-xs text-zinc-500">
                Page {totalPages ? currentPage : 0} of {totalPages}
              </p>
              <div className="flex gap-2">
                {offset > 0 && (
                  <Link
                    href={`/admin/venues?${new URLSearchParams({
                      ...(query ? { query } : {}),
                      ...(city ? { city } : {}),
                      ...(status !== "ALL" ? { status } : {}),
                      offset: String(offset - VENUES_PER_PAGE),
                    })}`}
                    className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-[#B7F34A]/60 hover:text-white"
                  >
                    Previous
                  </Link>
                )}
                {offset + VENUES_PER_PAGE < filteredCount && (
                  <Link
                    href={`/admin/venues?${new URLSearchParams({
                      ...(query ? { query } : {}),
                      ...(city ? { city } : {}),
                      ...(status !== "ALL" ? { status } : {}),
                      offset: String(offset + VENUES_PER_PAGE),
                    })}`}
                    className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-[#B7F34A]/60 hover:text-white"
                  >
                    Next
                  </Link>
                )}
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
