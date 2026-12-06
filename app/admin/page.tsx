import { clerkClient, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";

import AdminSidebar from "./components/AdminSidebar";
import { prisma } from "@/lib/prisma";
import OverviewCharts from "./overview-charts";
import { nepalNow } from "@/lib/booking-time";
import { LuBuilding2, LuCalendarCheck, LuClock, LuUsers } from "react-icons/lu";
import { BsCheckCircle } from "react-icons/bs";

export const instant = false;

export default async function AdminPage() {
  // Get authenticated Clerk user
  const user = await currentUser();

  // Redirect unauthenticated users
  if (!user) {
    redirect("/sign-in");
  }

  // Verify admin role using trusted public metadata
  const role = user.publicMetadata?.role;

  if (role !== "admin") {
    redirect("/dashboard");
  }

  const today = nepalNow().date;
  const todayUtc = new Date(`${today}T00:00:00.000Z`);
  const daysSinceMonday = (todayUtc.getUTCDay() + 6) % 7;
  const weekStartDate = new Date(todayUtc);
  weekStartDate.setUTCDate(weekStartDate.getUTCDate() - daysSinceMonday);
  const weekEndDate = new Date(weekStartDate);
  weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 6);
  const weekStart = weekStartDate.toISOString().slice(0, 10);
  const weekEnd = weekEndDate.toISOString().slice(0, 10);

  const activityStartDate = new Date(todayUtc);
  activityStartDate.setUTCDate(activityStartDate.getUTCDate() - 6);
  const activityStart = activityStartDate.toISOString().slice(0, 10);
  const activityDates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(activityStartDate);
    date.setUTCDate(date.getUTCDate() + index);
    return date.toISOString().slice(0, 10);
  });

  const clerk = await clerkClient();
  const [
    userResult,
    pendingVenueCount,
    verifiedVenueCount,
    pendingVenues,
    weeklyBookingCount,
    bookingActivityByDate,
    venuesByCity,
  ] = await Promise.all([
    clerk.users.getUserList({ limit: 1 }),
    prisma.venue.count({ where: { verificationStatus: "PENDING" } }),
    prisma.venue.count({ where: { verificationStatus: "APPROVED" } }),
    prisma.venue.findMany({
      where: { verificationStatus: "PENDING" },
      select: {
        id: true,
        name: true,
        city: true,
        address: true,
        availableCourts: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
      take: 3,
    }),
    prisma.booking.count({
      where: { bookingDate: { gte: weekStart, lte: weekEnd } },
    }),
    prisma.booking.groupBy({
      by: ["bookingDate"],
      where: { bookingDate: { gte: activityStart, lte: today } },
      _count: { _all: true },
      orderBy: { bookingDate: "asc" },
    }),
    prisma.venue.groupBy({
      by: ["city"],
      _count: { _all: true },
      orderBy: { _count: { city: "desc" } },
      take: 4,
    }),
  ]);
  const bookingCounts = new Map(
    bookingActivityByDate.map(({ bookingDate, _count }) => [
      bookingDate,
      _count._all,
    ]),
  );
  const bookingActivity = activityDates.map((date) => ({
    day: new Date(`${date}T12:00:00.000Z`).toLocaleDateString("en-US", {
      weekday: "short",
      timeZone: "UTC",
    }),
    bookings: bookingCounts.get(date) ?? 0,
  }));
  const venueActivity = venuesByCity.map(({ city, _count }) => ({
    city,
    venues: _count._all,
  }));

  return (
    <div className="min-h-screen bg-[#0C1114] text-white">
      {/* Sidebar */}
      <AdminSidebar />

      {/* Main Content */}
      <div className="min-h-screen transition-all duration-300 lg:pl-65">
        <main className="mx-auto max-w-[1600px] space-y-8 p-5 pt-20 lg:p-8">
          {/* Welcome Section */}
          <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-6 sm:p-8">
            <span className="mb-3 inline-block rounded-md border border-[#B7F34A]/30 bg-[#B7F34A]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#B7F34A]">
              Administrator
            </span>

            <h1 className="text-2xl font-extrabold text-zinc-100 sm:text-3xl">
              Welcome back, {user.firstName || "Admin"}
            </h1>

            <p className="mt-2 text-sm text-zinc-400">
              Here&apos;s what&apos;s happening across your MatchPoint platform.
            </p>
          </div>

          {/* Statistics */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {/* Pending Approvals */}
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs text-zinc-400">Pending Approvals</p>

                <LuClock className="text-xl text-amber-400" />
              </div>

              <h2 className="mt-3 text-2xl font-black text-amber-400">
                {pendingVenueCount} {pendingVenueCount === 1 ? "Venue" : "Venues"}
              </h2>

              <p className="mt-2 text-xs text-zinc-500">
                Awaiting verification
              </p>
            </div>

            {/* Verified Venues */}
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs text-zinc-400">Verified Venues</p>

                <LuBuilding2 className="text-xl text-[#B7F34A]" />
              </div>

              <h2 className="mt-3 text-2xl font-black text-white">{verifiedVenueCount}</h2>

              <p className="mt-2 flex items-center gap-1 text-xs text-emerald-400">
                <BsCheckCircle />
                Active across Nepal
              </p>
            </div>

            {/* Registered Users */}
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs text-zinc-400">Registered Users</p>

                <LuUsers className="text-xl text-[#B7F34A]" />
              </div>

              <h2 className="mt-3 text-2xl font-black text-white">
                {userResult.totalCount.toLocaleString()}
              </h2>

              <p className="mt-2 text-xs text-zinc-500">Registered accounts</p>
            </div>

            {/* Weekly Bookings */}
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-6">
              <div className="flex items-center justify-between">
                <p className="text-xs text-zinc-400">Bookings This Week</p>

                <LuCalendarCheck className="text-xl text-[#B7F34A]" />
              </div>

              <h2 className="mt-3 text-2xl font-black text-[#B7F34A]">
                {weeklyBookingCount.toLocaleString()}
              </h2>

              <p className="mt-2 text-xs text-zinc-500">
              Bookings scheduled this week
              </p>
            </div>
          </div>

          <OverviewCharts
            bookingActivity={bookingActivity}
            venueActivity={venueActivity}
          />

          {/* Venue Verification Queue */}
          <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Venue Verification Queue
                </h2>

                <p className="mt-1 text-xs text-zinc-500">
                  {pendingVenueCount} venue{pendingVenueCount === 1 ? "" : "s"} awaiting review.
                </p>
              </div>

              <Link
                href="/admin/venues"
                className="text-xs font-bold text-[#B7F34A] transition hover:text-white"
              >
                View All Venues →
              </Link>
            </div>

            <div className="divide-y divide-zinc-800">
              {pendingVenues.length === 0 ? (
                <p className="py-8 text-center text-xs text-zinc-500">No venues awaiting verification.</p>
              ) : (
                pendingVenues.map((venue) => (
                  <div key={venue.id} className="flex flex-col justify-between gap-4 py-5 md:flex-row md:items-center">
                    <div>
                      <h3 className="text-sm font-bold text-white">{venue.name}</h3>
                      <p className="mt-1 text-xs text-zinc-500">
                        {venue.address}, {venue.city} · {venue.availableCourts} {venue.availableCourts === 1 ? "Court" : "Courts"}
                      </p>
                    </div>
                    <span className="w-fit rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-400">
                      Pending Review
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
