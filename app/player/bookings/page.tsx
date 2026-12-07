import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import PlayerDashboardShell from "../PlayerDashboardShell";
import PlayerBookingsPanel from "./PlayerBookingsPanel";

export const instant = false;

export default async function PlayerBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  await connection();
  const { payment } = await searchParams;

  const bookings = await prisma.booking.findMany({
    where: { user: { clerkId: user.id } },
    include: {
      venue: {
        select: { id: true, name: true, city: true, address: true, image: true },
      },
      paymentAttempts: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { status: true },
      },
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
        bookings={bookings.map((booking) => ({
          ...booking,
          amount: Number(booking.amount),
          paymentAttemptStatus: booking.paymentAttempts[0]?.status ?? null,
          hasPaymentAttempt: booking.paymentAttempts.length > 0,
        }))}
      />
    </PlayerDashboardShell>
  );
}
