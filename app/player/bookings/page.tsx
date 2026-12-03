import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import PlayerDashboardShell from "../PlayerDashboardShell";
import PlayerBookingsPanel from "./PlayerBookingsPanel";
import type { PlayerBookingView } from "./PlayerBookingsPanel";

export const instant = false;

export default async function PlayerBookingsPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  await connection();

  const bookings: PlayerBookingView[] = await prisma.booking.findMany({
    where: { user: { clerkId: user.id } },
    include: {
      venue: {
        select: { id: true, name: true, city: true, address: true, image: true },
      },
    },
    orderBy: [{ bookingDate: "desc" }, { startTime: "desc" }],
  });

  return (
    <PlayerDashboardShell
      playerName={user.fullName || user.firstName || "Player"}
      email={user.emailAddresses[0]?.emailAddress || ""}
      pageTitle="My Bookings"
      pageDescription="Review your booking requests and court reservations."
    >
      <PlayerBookingsPanel bookings={bookings} />
    </PlayerDashboardShell>
  );
}
