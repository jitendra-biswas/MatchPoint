"use server";

import { currentUser } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

interface VenueRegistrationInput {
  name: string;
  city: string;
  address: string;
  contactPhone: string;
  contactEmail: string;
  courtsCount: number;
  startingPrice: number;
  openTime: string;
  closeTime: string;
  panNumber: string;
  image: string;
  facilities: string[];
}

export async function createVenueRegistration(input: VenueRegistrationInput) {
  const user = await currentUser();
  if (!user) throw new Error("You must be signed in to register a venue.");
  if (!input || typeof input !== "object") {
    throw new Error("Venue registration details are required.");
  }

  const role = String(user.publicMetadata?.role ?? user.unsafeMetadata?.role ?? "").toLowerCase();
  if (role !== "owner" && role !== "futsal_owner") {
    throw new Error("Only venue owners can register venues.");
  }

  const clean = (value: unknown) => typeof value === "string" ? value.trim() : "";
  const name = clean(input?.name);
  const city = clean(input?.city);
  const address = clean(input?.address);
  const phone = clean(input?.contactPhone) || user.primaryPhoneNumber?.phoneNumber || "";
  const courtsCount = Number(input.courtsCount);
  const startingPrice = Number(input.startingPrice);
  const openTime = clean(input?.openTime);
  const closeTime = clean(input?.closeTime);
  if (!name || !city || !address || !phone || !openTime || !closeTime) {
    throw new Error("Venue name, city, address, contact phone, and operating hours are required.");
  }
  if (!Number.isInteger(courtsCount) || courtsCount < 1 || courtsCount > 10) {
    throw new Error("The number of courts must be between 1 and 10.");
  }
  if (!Number.isFinite(startingPrice) || startingPrice < 500) {
    throw new Error("The starting rate must be at least NPR 500 per hour.");
  }

  const email = clean(input?.contactEmail) || user.primaryEmailAddress?.emailAddress || null;
  const image = clean(input?.image);
  const panNumber = clean(input?.panNumber);
  const facilities = Array.isArray(input.facilities)
    ? input.facilities
        .filter((facility): facility is string => typeof facility === "string")
        .map((facility) => facility.trim().slice(0, 100))
        .filter(Boolean)
        .slice(0, 20)
    : [];
  const venue = await prisma.$transaction(async (transaction) => {
    const owner = await transaction.user.upsert({
      where: { clerkId: user.id },
      update: {
        email,
        name: user.fullName || user.username || name,
        phone,
        imageUrl: user.imageUrl,
        role: "FUTSAL_OWNER",
      },
      create: {
        clerkId: user.id,
        email,
        name: user.fullName || user.username || name,
        phone,
        imageUrl: user.imageUrl,
        role: "FUTSAL_OWNER",
      },
    });

    return transaction.venue.create({
      data: {
        name,
        city,
        location: address,
        address,
        image: image || null,
        contactEmail: email,
        panNumber: panNumber || null,
        availableCourts: courtsCount,
        courtType: "5A-Side",
        facilities,
        startingPrice,
        timing: `${openTime} - ${closeTime}`,
        contactPhone: phone,
        ownerId: owner.id,
      },
      select: { id: true },
    });
  });

  revalidatePath("/admin/verification");
  revalidatePath("/admin/venues");
  return venue;
}
