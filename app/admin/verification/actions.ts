"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAppRoleAction } from "@/lib/app-authorization";

export async function setVenueVerificationStatus(formData: FormData) {
  await requireAppRoleAction("admin");

  const venueId = formData.get("venueId");
  const status = formData.get("status");
  if (
    typeof venueId !== "string" ||
    !venueId ||
    (status !== "APPROVED" && status !== "REJECTED")
  ) {
    throw new Error("Invalid venue verification request.");
  }

  const result = await prisma.venue.updateMany({
    where: { id: venueId, verificationStatus: "PENDING" },
    data: {
      verificationStatus: status,
      reviewedAt: new Date(),
    },
  });

  revalidatePath("/admin/verification");
  revalidatePath("/admin/venues");

  if (result.count === 0) {
    redirect("/admin/verification?error=already-reviewed");
  }
}
