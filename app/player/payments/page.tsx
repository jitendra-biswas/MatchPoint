import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { nepalNow, parseTime } from "@/lib/booking-time";
import { prisma } from "@/lib/prisma";
import PlayerDashboardShell from "../PlayerDashboardShell";
import PlayerPaymentsPanel, {
  type PlayerPaymentBookingView,
} from "./PlayerPaymentsPanel";

export const instant = false;

function isUpcoming(
  booking: PlayerPaymentBookingView,
  now: ReturnType<typeof nepalNow>,
) {
  if (booking.status === "CANCELLED") return false;
  const start = parseTime(booking.startTime);
  return (
    start !== null &&
    (booking.bookingDate > now.date ||
      (booking.bookingDate === now.date && start > now.minutes))
  );
}

export default async function PlayerPaymentsPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  await connection();

  const records = await prisma.booking.findMany({
    where: { user: { clerkId: user.id } },
    include: { venue: { select: { name: true, city: true } } },
    orderBy: [{ bookingDate: "desc" }, { startTime: "desc" }],
  });

  const bookings: PlayerPaymentBookingView[] = records.map((booking) => ({
    id: booking.id,
    bookingDate: booking.bookingDate,
    startTime: booking.startTime,
    duration: booking.duration,
    amount: booking.amount,
    status: booking.status,
    venueName: booking.venue.name,
    city: booking.venue.city,
  }));
  const now = nepalNow();
  const upcomingBookings = bookings.filter((booking) => isUpcoming(booking, now));
  upcomingBookings.sort(
    (left, right) =>
      left.bookingDate.localeCompare(right.bookingDate) ||
      left.startTime.localeCompare(right.startTime),
  );

  return (
    <PlayerDashboardShell
      playerName={user.fullName || user.firstName || "Player"}
      email={user.emailAddresses[0]?.emailAddress || ""}
      pageTitle="Payments & Splits"
      pageDescription="Review booking costs and estimate an even split for your games."
    >
      <PlayerPaymentsPanel
        bookings={bookings}
        upcomingBookings={upcomingBookings}
      />
      <p className="sr-only" aria-live="polite">
        Payments are completed directly at each venue.
      </p>
    </PlayerDashboardShell>
  );
}
