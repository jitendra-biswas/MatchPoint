import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  calculateCashBalance,
  sumCompletedEsewaPayments,
} from "@/lib/payment-amounts";
import { formatTime, formatTimeLabel, nepalNow } from "@/lib/booking-time";
import { requireAppRolePage } from "@/lib/app-authorization";
import OwnerDashboardClient from "./OwnerDashboardClient";
import type {
  ActiveTab,
  BookingCheckoutRecord,
  BookingRecord,
  MaintenanceBlockRecord,
  OwnerUserProps,
  VenueRecord,
} from "./ownerDashboardTypes";

export default async function OwnerDashboardPage({
  activeTab,
}: {
  activeTab: ActiveTab;
}) {
  const user = await requireAppRolePage("owner");

  const ownerUser: OwnerUserProps = {
    id: user.id,
    name: user.firstName ? `${user.firstName} ${user.lastName || ""}`.trim() : "Futsal Owner",
    email: user.emailAddresses[0]?.emailAddress || "",
    avatarUrl: user.imageUrl,
    role: "owner",
  };

  await connection();
  const venues = await prisma.venue.findMany({
    where: { owner: { clerkId: user.id } },
    orderBy: { createdAt: "desc" },
  });
  const bookings = await prisma.booking.findMany({
    where: {
      venue: { owner: { clerkId: user.id } },
      ownerHiddenAt: null,
    },
    include: {
      user: { select: { name: true, phone: true, email: true } },
      venue: { select: { name: true, courtType: true } },
      paymentAttempts: {
        orderBy: { createdAt: "desc" },
        select: { status: true, amount: true, updatedAt: true },
      },
    },
    orderBy: [{ bookingDate: "desc" }, { startTime: "desc" }],
  });
  const maintenanceBlocks = await prisma.maintenanceBlock.findMany({
    where: {
      venue: { owner: { clerkId: user.id } },
      bookingDate: { gte: nepalNow().date },
    },
    include: { venue: { select: { name: true } } },
    orderBy: [{ bookingDate: "asc" }, { startTime: "asc" }],
  });
  const bookingCheckouts = await prisma.bookingCheckout.findMany({
    where: {
      venue: { owner: { clerkId: user.id } },
      bookingDate: { gte: nepalNow().date },
      status: "PENDING",
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      venueId: true,
      bookingDate: true,
      startTime: true,
      duration: true,
      courtNumber: true,
      expiresAt: true,
    },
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
  const initialBookings: BookingRecord[] = bookings.map((booking) => {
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
        timeSlot: `${formatTimeLabel(booking.startTime)} - ${formatTimeLabel(formatTime(endMinutes))}`,
        duration: booking.duration,
        amount: Number(booking.amount),
        esewaPaidAmount: Number(
          sumCompletedEsewaPayments(booking.paymentAttempts),
        ),
        cashBalanceAmount: Number(
          calculateCashBalance(
            booking.amount,
            sumCompletedEsewaPayments(booking.paymentAttempts),
          ),
        ),
        esewaPaidAt:
          booking.paymentAttempts.find(
            (attempt) => attempt.status === "COMPLETE",
          )?.updatedAt.toISOString() ?? null,
        paymentStatus: booking.paymentAttempts[0]?.status ?? null,
        paymentMethod: booking.paymentMethod,
        cashPaymentStatus: booking.cashPaymentStatus,
        cashCollectedAt: booking.cashCollectedAt?.toISOString() ?? null,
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
    startingPrice: Number(venue.startingPrice),
    timing: venue.timing,
    verificationStatus: venue.verificationStatus,
    isArchived: venue.isArchived,
    image:
      venue.image ||
      "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=800",
    facilities: venue.facilities,
    panNumber: venue.panNumber || "",
  }));
  const initialMaintenanceBlocks: MaintenanceBlockRecord[] =
    maintenanceBlocks.map((block) => ({
      id: block.id,
      venueId: block.venueId,
      venueName: block.venue.name,
      bookingDate: block.bookingDate,
      startTime: block.startTime,
      endTime: block.endTime,
      courtNumber: block.courtNumber,
      reason: block.reason,
    }));
  const initialBookingCheckouts: BookingCheckoutRecord[] =
    bookingCheckouts.map((checkout) => ({
      ...checkout,
      expiresAt: checkout.expiresAt.toISOString(),
    }));

  return (
    <OwnerDashboardClient
      user={ownerUser}
      activeTab={activeTab}
      initialBookings={initialBookings}
      initialVenues={initialVenues}
      initialMaintenanceBlocks={initialMaintenanceBlocks}
      bookingCheckouts={initialBookingCheckouts}
    />
  );
}
