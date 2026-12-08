import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAppRolePage } from "@/lib/app-authorization";
import { formatTime, formatTimeLabel, nepalNow } from "@/lib/booking-time";
import AdminSidebar from "../components/AdminSidebar";
import { LuClock3, LuSearch } from "react-icons/lu";

export const instant = false;

const BOOKINGS_PER_PAGE = 25;
const BOOKING_STATUSES = ["ALL", "PENDING", "CONFIRMED", "CANCELLED"] as const;
type BookingStatus = Exclude<(typeof BOOKING_STATUSES)[number], "ALL">;

const BOOKING_STATUS_STYLES: Record<BookingStatus, string> = {
  PENDING: "border-amber-400/20 bg-amber-400/10 text-amber-300",
  CONFIRMED: "border-emerald-500/20 bg-emerald-500/10 text-emerald-300",
  CANCELLED: "border-zinc-700 bg-zinc-800 text-zinc-400",
};

function getSafeOffset(value?: string) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return 0;
  return Math.floor(parsed / BOOKINGS_PER_PAGE) * BOOKINGS_PER_PAGE;
}

function formatBookingDate(value: string) {
  return new Date(`${value}T12:00:00+05:45`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });
}

function getBookingStatusLabel(status: BookingStatus) {
  return status === "PENDING"
    ? "Awaiting payment"
    : status === "CONFIRMED"
      ? "Confirmed"
      : "Cancelled";
}

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ query?: string; status?: string; offset?: string }>;
}) {
  await requireAppRolePage("admin");

  const params = await searchParams;
  const query = params.query?.trim().slice(0, 100) ?? "";
  const requestedStatus = params.status?.toUpperCase() ?? "ALL";
  const status =
    BOOKING_STATUSES.find((candidate) => candidate === requestedStatus) ?? "ALL";
  const offset = getSafeOffset(params.offset);
  const courtMatch = query.match(/\bcourt\s*(\d+)\b/i);
  const parsedCourtNumber = courtMatch ? Number(courtMatch[1]) : null;
  const courtNumber =
    parsedCourtNumber !== null &&
    Number.isSafeInteger(parsedCourtNumber) &&
    parsedCourtNumber > 0
      ? parsedCourtNumber
      : null;

  const where = {
    ...(status !== "ALL" ? { status } : {}),
    ...(query
      ? {
          OR: [
            { id: { contains: query, mode: "insensitive" as const } },
            {
              user: {
                is: {
                  OR: [
                    { name: { contains: query, mode: "insensitive" as const } },
                    { email: { contains: query, mode: "insensitive" as const } },
                    { phone: { contains: query, mode: "insensitive" as const } },
                  ],
                },
              },
            },
            {
              venue: {
                is: {
                  OR: [
                    { name: { contains: query, mode: "insensitive" as const } },
                    { city: { contains: query, mode: "insensitive" as const } },
                    { address: { contains: query, mode: "insensitive" as const } },
                  ],
                },
              },
            },
            ...(courtNumber === null ? [] : [{ courtNumber }]),
          ],
        }
      : {}),
  };
  const today = nepalNow().date;

  const [totalCount, todayCount, venueCount, filteredCount, bookings] =
    await Promise.all([
      prisma.booking.count(),
      prisma.booking.count({ where: { bookingDate: today } }),
      prisma.venue.count({ where: { bookings: { some: {} } } }),
      prisma.booking.count({ where }),
      prisma.booking.findMany({
        where,
        include: {
          user: { select: { name: true, email: true, phone: true } },
          venue: { select: { name: true, city: true, courtType: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: BOOKINGS_PER_PAGE,
      }),
    ]);

  if (offset > 0 && offset >= filteredCount) {
    const lastOffset =
      filteredCount === 0
        ? 0
        : Math.floor((filteredCount - 1) / BOOKINGS_PER_PAGE) *
          BOOKINGS_PER_PAGE;
    const safeParams = new URLSearchParams({
      ...(query ? { query } : {}),
      ...(status !== "ALL" ? { status } : {}),
      ...(lastOffset > 0 ? { offset: String(lastOffset) } : {}),
    });
    redirect(`/admin/bookings${safeParams.toString() ? `?${safeParams}` : ""}`);
  }

  const totalPages = Math.ceil(filteredCount / BOOKINGS_PER_PAGE);
  const currentPage = Math.floor(offset / BOOKINGS_PER_PAGE) + 1;
  const firstResult = filteredCount === 0 ? 0 : offset + 1;
  const lastResult = Math.min(offset + bookings.length, filteredCount);

  return (
    <div className="min-h-screen bg-[#0C1114] text-white">
      <AdminSidebar />

      <div className="min-h-screen lg:pl-[260px]">
        <main className="mx-auto max-w-[1600px] space-y-6 p-5 pt-20 lg:p-8">
          <section className="rounded-2xl border border-zinc-800 bg-[#111820] p-6 sm:p-8">
            <span className="mb-3 inline-block rounded-md border border-[#B7F34A]/30 bg-[#B7F34A]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#B7F34A]">
              Reservation Directory
            </span>
            <h1 className="text-2xl font-extrabold text-zinc-100 sm:text-3xl">
              Bookings
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              Browse saved reservations, booking amounts, and owner confirmation status.
            </p>
          </section>

          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
              <p className="text-xs text-zinc-400">Total Bookings</p>
              <p className="mt-2 text-2xl font-black text-white">
                {totalCount.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-zinc-500">Across the platform</p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
              <p className="text-xs text-zinc-400">Today</p>
              <p className="mt-2 text-2xl font-black text-[#B7F34A]">
                {todayCount.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Reservations scheduled today
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
              <p className="text-xs text-zinc-400">Venues with Bookings</p>
              <p className="mt-2 text-2xl font-black text-white">
                {venueCount.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Venues with saved reservation history
              </p>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#111820]">
            <div className="flex flex-col justify-between gap-4 border-b border-zinc-800 p-5 lg:flex-row lg:items-center">
              <div>
                <h2 className="text-base font-bold text-white">
                  Booking Directory
                </h2>
                <p className="mt-1 text-xs text-zinc-500">
                  {firstResult}-{lastResult} of {filteredCount.toLocaleString()} bookings
                  {query ? ` matching “${query}”` : ""}
                  {status !== "ALL" ? ` · ${getBookingStatusLabel(status)}` : ""}
                </p>
              </div>
              <form
                action="/admin/bookings"
                method="get"
                className="flex flex-col gap-2 sm:flex-row"
              >
                <label className="sr-only" htmlFor="booking-status">
                  Filter by booking status
                </label>
                <select
                  id="booking-status"
                  name="status"
                  defaultValue={status}
                  className="rounded-xl border border-zinc-700 bg-[#0C1114] px-3 py-2.5 text-xs text-zinc-200 focus:border-[#B7F34A] focus:outline-none"
                >
                  <option value="ALL">All statuses</option>
                  <option value="PENDING">Awaiting payment</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
                <div className="flex gap-2">
                  <label className="relative min-w-0 flex-1 sm:w-64">
                    <span className="sr-only">Search bookings</span>
                    <LuSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="search"
                      name="query"
                      defaultValue={query}
                      placeholder="Search customer, venue, court, or ID"
                      className="w-full rounded-xl border border-zinc-700 bg-[#0C1114] py-2.5 pl-9 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-[#B7F34A] focus:outline-none"
                    />
                  </label>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#B7F34A] px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-[#c9ff65]"
                  >
                    Filter
                  </button>
                  {(query || status !== "ALL") && (
                    <Link
                      href="/admin/bookings"
                      className="inline-flex items-center rounded-xl border border-zinc-700 px-3 py-2.5 text-xs font-semibold text-zinc-300 hover:border-zinc-500"
                    >
                      Clear
                    </Link>
                  )}
                </div>
              </form>
            </div>

            {bookings.length === 0 ? (
              <div className="px-5 py-16 text-center">
                <h3 className="text-sm font-bold text-zinc-200">
                  {totalCount === 0 ? "No bookings yet" : "No bookings found"}
                </h3>
                <p className="mt-1 text-xs text-zinc-500">
                  {totalCount === 0
                    ? "Saved player and owner reservations will appear here."
                    : "Try another search term or booking status."}
                </p>
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#0C1114] text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                      <tr>
                        <th scope="col" className="px-5 py-4">Booking</th>
                        <th scope="col" className="px-5 py-4">Customer</th>
                        <th scope="col" className="px-5 py-4">Venue &amp; Court</th>
                        <th scope="col" className="px-5 py-4">Date &amp; Time</th>
                        <th scope="col" className="px-5 py-4">Booking Amount</th>
                        <th scope="col" className="px-5 py-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800">
                      {bookings.map((booking) => {
                        const startMinutes =
                          Number(booking.startTime.slice(0, 2)) * 60 +
                          Number(booking.startTime.slice(3, 5));
                        const endTime = formatTime(
                          startMinutes + booking.duration * 60,
                        );
                        const statusLabel = getBookingStatusLabel(booking.status);
                        return (
                          <tr key={booking.id} className="transition hover:bg-white/[0.02]">
                            <td className="px-5 py-4 font-mono text-[10px] text-zinc-400" title={booking.id}>
                              {booking.id}
                            </td>
                            <td className="px-5 py-4">
                              <p className="font-semibold text-zinc-100">
                                {booking.user.name || booking.user.email || "Player"}
                              </p>
                              <p className="mt-1 text-[10px] text-zinc-500">
                                {booking.user.phone || booking.user.email || "—"}
                              </p>
                            </td>
                            <td className="px-5 py-4">
                              <p className="font-semibold text-zinc-100" title={booking.venue.name}>
                                {booking.venue.name}
                              </p>
                              <p className="mt-1 text-[10px] text-zinc-500">
                                {booking.venue.city}
                              </p>
                              <p className="mt-1 text-[10px] text-zinc-400">
                                Court {booking.courtNumber} · {booking.venue.courtType}
                              </p>
                            </td>
                            <td className="whitespace-nowrap px-5 py-4">
                              <p className="text-xs text-zinc-200">
                                {formatBookingDate(booking.bookingDate)}
                              </p>
                              <p className="mt-1 flex items-center gap-1 text-[10px] text-zinc-500">
                                <LuClock3 />
                                {formatTimeLabel(booking.startTime)} - {formatTimeLabel(endTime)}
                              </p>
                            </td>
                            <td className="whitespace-nowrap px-5 py-4 text-xs font-bold text-zinc-200">
                              NPR {Number(booking.amount).toLocaleString("en-NP", { maximumFractionDigits: 2 })}
                              {booking.paymentMethod === "REWARD" && (
                                <span className="mt-1 block text-[10px] font-semibold text-[#B7F34A]">
                                  Free-hour reward
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-4">
                              <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${BOOKING_STATUS_STYLES[booking.status]}`}>
                                {statusLabel}
                              </span>
                              {booking.ownerHiddenAt && (
                                <span className="ml-2 inline-flex rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[10px] font-semibold text-zinc-400">
                                  Hidden by venue
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="divide-y divide-zinc-800 md:hidden">
                  {bookings.map((booking) => {
                    const startMinutes =
                      Number(booking.startTime.slice(0, 2)) * 60 +
                      Number(booking.startTime.slice(3, 5));
                    const endTime = formatTime(
                      startMinutes + booking.duration * 60,
                    );
                    return (
                      <article key={booking.id} className="space-y-4 p-5">
                        <div>
                          <p className="font-mono text-[10px] text-zinc-400">
                            {booking.id}
                          </p>
                          {booking.ownerHiddenAt && (
                            <span className="mt-1 inline-flex rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-zinc-400">
                              Hidden by venue
                            </span>
                          )}
                          <p className="mt-1 text-sm font-semibold text-zinc-100">
                            {booking.user.name || booking.user.email || "Player"}
                          </p>
                          <p className="mt-1 text-xs text-zinc-500">
                            {booking.user.phone || booking.user.email || "—"}
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <p className="text-zinc-500">Venue</p>
                            <p className="mt-1 font-semibold text-zinc-100" title={booking.venue.name}>
                              {booking.venue.name}
                            </p>
                            <p className="mt-1 text-[10px] text-zinc-500">
                              {booking.venue.city}
                            </p>
                            <p className="mt-1 text-[10px] text-zinc-400">
                              Court {booking.courtNumber} · {booking.venue.courtType}
                            </p>
                          </div>
                          <div>
                            <p className="text-zinc-500">Date &amp; time</p>
                            <p className="mt-1 text-zinc-300">
                              {formatBookingDate(booking.bookingDate)}
                            </p>
                            <p className="mt-1 text-[10px] text-zinc-500">
                              {formatTimeLabel(booking.startTime)} - {formatTimeLabel(endTime)}
                            </p>
                          </div>
                          <div>
                            <p className="text-zinc-500">Booking amount</p>
                            <p className="mt-1 font-bold text-zinc-300">
                              NPR {Number(booking.amount).toLocaleString("en-NP", { maximumFractionDigits: 2 })}
                            </p>
                            {booking.paymentMethod === "REWARD" && (
                              <p className="mt-1 text-[10px] font-semibold text-[#B7F34A]">
                                Free-hour reward
                              </p>
                            )}
                          </div>
                          <div>
                            <p className="text-zinc-500">Status</p>
                            <span className={`mt-1 inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${BOOKING_STATUS_STYLES[booking.status]}`}>
                              {getBookingStatusLabel(booking.status)}
                            </span>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}

            <div className="flex items-center justify-between border-t border-zinc-800 px-5 py-4">
              <p className="text-xs text-zinc-500">
                Page {totalPages ? currentPage : 0} of {totalPages}
              </p>
              <div className="flex gap-2">
                {offset > 0 && (
                  <Link
                    href={`/admin/bookings?${new URLSearchParams({
                      ...(query ? { query } : {}),
                      ...(status !== "ALL" ? { status } : {}),
                      offset: String(offset - BOOKINGS_PER_PAGE),
                    })}`}
                    className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-[#B7F34A]/60 hover:text-white"
                  >
                    Previous
                  </Link>
                )}
                {offset + BOOKINGS_PER_PAGE < filteredCount && (
                  <Link
                    href={`/admin/bookings?${new URLSearchParams({
                      ...(query ? { query } : {}),
                      ...(status !== "ALL" ? { status } : {}),
                      offset: String(offset + BOOKINGS_PER_PAGE),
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
