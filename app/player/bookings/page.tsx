import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  calculateCashBalance,
  sumCompletedEsewaPayments,
} from "@/lib/payment-amounts";
import PlayerDashboardShell from "../PlayerDashboardShell";
import PlayerBookingsPanel from "./PlayerBookingsPanel";

export const instant = false;

export default async function PlayerBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string; checkoutId?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  await connection();
  const { payment, checkoutId } = await searchParams;

  const bookings = await prisma.booking.findMany({
    where: { user: { clerkId: user.id } },
    include: {
      venue: {
        select: { id: true, name: true, city: true, address: true, image: true },
      },
      paymentAttempts: {
        orderBy: { createdAt: "desc" },
        select: { status: true, amount: true },
      },
      venueReview: { select: { id: true } },
    },
    orderBy: [{ bookingDate: "desc" }, { startTime: "desc" }],
  });

  return (
    <PlayerDashboardShell
      playerName={user.fullName || user.firstName || "Player"}
      email={user.emailAddresses[0]?.emailAddress || ""}
    >
      <PlayerBookingsPanel
        paymentNotice={payment}
        paymentCheckoutId={checkoutId}
        bookings={bookings.map((booking) => ({
          id: booking.id,
          bookingDate: booking.bookingDate,
          startTime: booking.startTime,
          duration: booking.duration,
          courtNumber: booking.courtNumber,
          amount: Number(booking.amount),
          status: booking.status,
          paymentAttemptStatus: booking.paymentAttempts[0]?.status ?? null,
          esewaPaidAmount: Number(
            sumCompletedEsewaPayments(booking.paymentAttempts),
          ),
          cashBalanceAmount: Number(
            calculateCashBalance(
              booking.amount,
              sumCompletedEsewaPayments(booking.paymentAttempts),
            ),
          ),
          paymentMethod: booking.paymentMethod,
          cashPaymentStatus: booking.cashPaymentStatus,
          hasPaymentAttempt: booking.paymentAttempts.length > 0,
          hasReview: booking.venueReview !== null,
          venue: booking.venue,
        }))}
      />
    </PlayerDashboardShell>
  );
}
