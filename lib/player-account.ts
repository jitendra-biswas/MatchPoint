import { currentUser } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

type ClerkAccount = Exclude<Awaited<ReturnType<typeof currentUser>>, null>;

export async function ensurePlayerAccount(user: ClerkAccount) {
  return prisma.user.upsert({
    where: { clerkId: user.id },
    update: {
      name: user.fullName || user.username || undefined,
      imageUrl: user.imageUrl,
    },
    create: {
      clerkId: user.id,
      email: user.primaryEmailAddress?.emailAddress,
      name: user.fullName || user.username || "Player",
      phone: user.primaryPhoneNumber?.phoneNumber,
      imageUrl: user.imageUrl,
    },
    select: { id: true, name: true, email: true },
  });
}
