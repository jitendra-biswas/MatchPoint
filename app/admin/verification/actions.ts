"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

export async function setVenueVerificationStatus(formData: FormData) {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  if (user.publicMetadata?.role !== "admin") redirect("/dashboard");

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
