import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import OwnerDashboardClient from "./OwnerDashboardClient";
import type {
  ActiveTab,
  BookingRecord,
  OwnerUserProps,
  VenueRecord,
} from "./ownerDashboardTypes";

export default async function OwnerDashboardPage({
  activeTab,
}: {
  activeTab: ActiveTab;
}) {
  const user = await currentUser();
  if (!user) {
    redirect("/sign-in?redirect_url=/owner");
  }

  const ownerUser: OwnerUserProps = {
    id: user.id,
    name: user.firstName ? `${user.firstName} ${user.lastName || ""}`.trim() : "Futsal Owner",
    email: user.emailAddresses[0]?.emailAddress || "",
    avatarUrl: user.imageUrl,
    role:
      (user.publicMetadata?.role as string) ??
      (user.unsafeMetadata?.role as string) ??
      "owner",
  };

  await connection();
  const venues = await prisma.venue.findMany({
    where: { owner: { clerkId: user.id } },
    orderBy: { createdAt: "desc" },
  });
  const bookings = await prisma.booking.findMany({
    where: { venue: { owner: { clerkId: user.id } } },
    include: {
      user: { select: { name: true, phone: true, email: true } },
      venue: { select: { name: true, courtType: true } },
      paymentAttempts: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { status: true },
      },
    },
    orderBy: [{ bookingDate: "desc" }, { startTime: "desc" }],
  });
  const todayParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const todayValue = (type: Intl.DateTimeFormatPartTypes) =>
    todayParts.find((part) => part.type === type)?.value ?? "";
  const today = `${todayValue("year")}-${todayValue("month")}-${todayValue("day")}`;
  const tomorrowDate = new Date(`${today}T00:00:00.000Z`);
  tomorrowDate.setUTCDate(tomorrowDate.getUTCDate() + 1);
  const tomorrow = tomorrowDate.toISOString().slice(0, 10);
  const initialBookings: BookingRecord[] = bookings
    .filter(
      (booking) =>
        (booking.paymentAttempts[0]?.status !== "FAILED" ||
          booking.status === "CANCELLED") &&
        !(booking.status === "PENDING" && booking.paymentAttempts.length === 0),
    )
    .map((booking) => {
      const bookingDay = new Date(`${booking.bookingDate}T12:00:00+05:45`);
      const formattedDate =
        booking.bookingDate === today
          ? "Today"
          : booking.bookingDate === tomorrow
            ? "Tomorrow"
            : bookingDay.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                timeZone: "Asia/Kathmandu",
            });
      const startMinutes =
        Number(booking.startTime.slice(0, 2)) * 60 +
        Number(booking.startTime.slice(3, 5));
      const endMinutes = startMinutes + booking.duration * 60;
      const formatTime = (minutes: number) => {
        const hours = Math.floor(minutes / 60);
        const minute = minutes % 60;
        return `${String(hours).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
      };

      return {
        id: booking.id,
        customerName: booking.user.name || booking.user.email || "Player",
        customerPhone: booking.user.phone || "—",
        venueId: booking.venueId,
        venueName: booking.venue.name,
        courtNumber: booking.courtNumber,
        courtName: `Court ${booking.courtNumber} (${booking.venue.courtType})`,
        date: formattedDate,
        bookingDate: booking.bookingDate,
        startTime: booking.startTime,
        timeSlot: `${formatTime(startMinutes)} - ${formatTime(endMinutes)}`,
        duration: booking.duration,
        amount: booking.amount,
        paymentMethod:
          booking.paymentAttempts[0]?.status === "COMPLETE"
            ? "eSewa"
            : "Not paid",
        paymentStatus: booking.paymentAttempts[0]?.status ?? null,
        hasPaymentHistory: booking.paymentAttempts.length > 0,
        status: booking.status,
        createdAt: booking.createdAt.toISOString(),
        persisted: true,
      };
    });
  const initialVenues: VenueRecord[] = venues.map((venue) => ({
    id: venue.id,
    name: venue.name,
    city: venue.city,
    address: venue.address,
    description: venue.description || undefined,
    contactPhone: venue.contactPhone,
    contactEmail: venue.contactEmail || undefined,
    courtsCount: venue.availableCourts,
    startingPrice: venue.startingPrice,
    timing: venue.timing,
    verificationStatus: venue.verificationStatus,
    image:
      venue.image ||
      "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=800",
    facilities: venue.facilities,
    panNumber: venue.panNumber || "",
    esewaId: "",
    khaltiId: "",
  }));

  return (
    <OwnerDashboardClient
      user={ownerUser}
      activeTab={activeTab}
      initialBookings={initialBookings}
      initialVenues={initialVenues}
    />
  );
}
