"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAppRoleAction } from "@/lib/app-authorization";

export async function deleteAdminVenue(venueId: string) {
  await requireAppRoleAction("admin");

  if (typeof venueId !== "string" || !venueId.trim()) {
    throw new Error("Choose a valid venue.");
  }

  try {
    const deleted = await prisma.$transaction(async (transaction) => {
      const venue = await transaction.venue.findUnique({
        where: { id: venueId },
        select: { id: true },
      });
      if (!venue) return false;

      const paymentAttempt = await transaction.paymentAttempt.findFirst({
        where: { booking: { venueId } },
        select: { id: true },
      });
      if (paymentAttempt) {
        throw new Error(
          "This venue has eSewa payment history and cannot be deleted.",
        );
      }

      const activeCheckout = await transaction.bookingCheckout.findFirst({
        where: {
          venueId,
          status: "PENDING",
          expiresAt: { gt: new Date() },
        },
        select: { id: true },
      });
      if (activeCheckout) {
        throw new Error(
          "This venue has an active online payment checkout. Try again after it completes or expires.",
        );
      }

      const collectedCash = await transaction.booking.findFirst({
        where: { venueId, cashPaymentStatus: "PAID" },
        select: { id: true },
      });
      if (collectedCash) {
        throw new Error(
          "This venue has recorded cash payments and cannot be deleted.",
        );
      }

      await transaction.booking.deleteMany({
        where: {
          venueId,
          OR: [{ cashPaymentStatus: null }, { cashPaymentStatus: "DUE" }],
        },
      });
      const result = await transaction.venue.deleteMany({ where: { id: venueId } });
      return result.count === 1;
    });

    if (!deleted) {
      throw new Error("This venue no longer exists. Refresh the page and try again.");
    }
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      throw new Error(
        "Could not remove this venue because related records changed. Refresh and try again.",
      );
    }
    throw error;
  }

  revalidatePath("/admin/venues");
  revalidatePath("/admin/verification");
  revalidatePath("/admin");
  revalidatePath("/allvenues");
  revalidatePath("/allvenues/[venueId]", "page");
  revalidatePath("/");
}
