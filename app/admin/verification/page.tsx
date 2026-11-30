import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { LuBuilding2, LuCalendarDays, LuMapPin, LuPhone } from "react-icons/lu";
import { prisma } from "@/lib/prisma";
import AdminSidebar from "../components/AdminSidebar";
import { setVenueVerificationStatus } from "./actions";

export const instant = false;

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(date);
}

export default async function AdminVerificationPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  if (user.publicMetadata?.role !== "admin") redirect("/dashboard");

  const [{ error }, pendingCount, approvedCount, rejectedCount, pendingVenues] =
    await Promise.all([
      searchParams,
      prisma.venue.count({ where: { verificationStatus: "PENDING" } }),
      prisma.venue.count({ where: { verificationStatus: "APPROVED" } }),
      prisma.venue.count({ where: { verificationStatus: "REJECTED" } }),
      prisma.venue.findMany({
        where: { verificationStatus: "PENDING" },
        include: {
          owner: { select: { name: true, email: true, phone: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
    ]);

  return (
    <div className="min-h-screen bg-[#0C1114] text-white">
      <AdminSidebar />

      <div className="min-h-screen lg:pl-[260px]">
        <header className="sticky top-0 z-40 flex h-20 items-center justify-between border-b border-zinc-800 bg-[#0C1114]/90 px-6 pl-16 backdrop-blur-xl lg:px-8">
          <div>
            <p className="text-sm font-bold text-white">Venue Verification</p>
            <p className="text-xs text-zinc-500">Review venue registrations and update verification decisions</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden rounded-lg border border-amber-400/20 bg-amber-400/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-400 sm:block">
              {pendingCount} Pending
            </span>
            <UserButton />
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] space-y-6 p-5 sm:p-8">
          <section className="rounded-2xl border border-zinc-800 bg-[#111820] p-6 sm:p-8">
            <span className="mb-3 inline-block rounded-md border border-[#B7F34A]/30 bg-[#B7F34A]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#B7F34A]">
              Administration
            </span>
            <h1 className="text-2xl font-extrabold text-zinc-100 sm:text-3xl">Verification Queue</h1>
            <p className="mt-2 text-sm text-zinc-400">
              Review venue details and record an approval decision. Decisions are saved to the venue record.
            </p>
          </section>

          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
              <p className="text-xs text-zinc-400">Pending Review</p>
              <p className="mt-2 text-2xl font-black text-amber-400">{pendingCount}</p>
              <p className="mt-1 text-xs text-zinc-500">Awaiting an admin decision</p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
              <p className="text-xs text-zinc-400">Approved</p>
              <p className="mt-2 text-2xl font-black text-emerald-400">{approvedCount}</p>
              <p className="mt-1 text-xs text-zinc-500">Venue records approved</p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
              <p className="text-xs text-zinc-400">Rejected</p>
              <p className="mt-2 text-2xl font-black text-red-400">{rejectedCount}</p>
              <p className="mt-1 text-xs text-zinc-500">Venue records not approved</p>
            </div>
          </section>

          {error === "already-reviewed" && (
            <p role="alert" className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-3 text-sm text-amber-300">
              This venue has already been reviewed or no longer exists. The queue has been refreshed.
            </p>
          )}

          <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#111820]">
            <div className="border-b border-zinc-800 p-5">
              <h2 className="text-base font-bold text-white">Pending venues</h2>
              <p className="mt-1 text-xs text-zinc-500">
                {pendingCount} venue{pendingCount === 1 ? "" : "s"} awaiting review
              </p>
            </div>

            {pendingVenues.length === 0 ? (
              <div className="px-5 py-16 text-center">
                <LuBuilding2 className="mx-auto h-8 w-8 text-zinc-600" />
                <h3 className="mt-3 text-sm font-bold text-zinc-200">No venues awaiting review</h3>
                <p className="mt-1 text-xs text-zinc-500">New pending venue registrations will appear here.</p>
              </div>
            ) : (
              <div className="divide-y divide-zinc-800">
                {pendingVenues.map((venue) => (
                  <article key={venue.id} className="grid gap-5 p-5 lg:grid-cols-[1fr_auto] lg:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-zinc-100">{venue.name}</h3>
                        <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold text-amber-300">
                          Pending
                        </span>
                      </div>
                      <div className="mt-3 grid gap-3 text-xs text-zinc-400 sm:grid-cols-2 xl:grid-cols-3">
                        <p className="flex items-center gap-2">
                          <LuMapPin className="shrink-0 text-[#B7F34A]" />
                          {venue.address}, {venue.city}
                        </p>
                        <p className="flex items-center gap-2">
                          <LuPhone className="shrink-0 text-zinc-500" />
                          {venue.contactPhone}
                        </p>
                        <p className="flex items-center gap-2">
                          <LuCalendarDays className="shrink-0 text-zinc-500" />
                          Submitted {formatDate(venue.createdAt)}
                        </p>
                        {venue.contactEmail && <p className="break-all">Venue email: {venue.contactEmail}</p>}
                        {venue.panNumber && <p>PAN / VAT: {venue.panNumber}</p>}
                        <p>Owner: {venue.owner.name || venue.owner.email || "Not provided"}</p>
                        {venue.owner.phone && <p>Owner phone: {venue.owner.phone}</p>}
                        {venue.owner.email && <p className="break-all">Owner email: {venue.owner.email}</p>}
                      </div>
                      <div className="mt-4 flex flex-wrap gap-4 border-t border-zinc-800 pt-4 text-xs">
                        <span className="text-zinc-400">
                          <span className="text-zinc-500">Courts:</span> {venue.availableCourts} · {venue.courtType}
                        </span>
                        <span className="text-zinc-400">
                          <span className="text-zinc-500">Starting rate:</span> NPR {venue.startingPrice.toLocaleString("en-NP")} / hr
                        </span>
                        <span className="text-zinc-400">
                          <span className="text-zinc-500">Hours:</span> {venue.timing}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2 lg:flex-col">
                      <form action={setVenueVerificationStatus}>
                        <input type="hidden" name="venueId" value={venue.id} />
                        <input type="hidden" name="status" value="APPROVED" />
                        <button
                          type="submit"
                          className="w-full rounded-xl bg-[#B7F34A] px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65]"
                        >
                          Approve
                        </button>
                      </form>
                      <form action={setVenueVerificationStatus}>
                        <input type="hidden" name="venueId" value={venue.id} />
                        <input type="hidden" name="status" value="REJECTED" />
                        <button
                          type="submit"
                          className="w-full rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-bold text-red-300 transition hover:bg-red-500/20"
                        >
                          Reject
                        </button>
                      </form>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
