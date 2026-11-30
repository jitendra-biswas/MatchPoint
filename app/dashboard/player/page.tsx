import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { SlTrophy } from "react-icons/sl";

export const instant = false;

export default async function PlayerDashboard() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");

  return (
    <div className="min-h-screen bg-[#0C1114] text-white">
      {/* Top Navbar */}
      <header className="border-b border-zinc-800 bg-[#0C1114]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="w-10 h-10 border border-zinc-800 bg-[#161F29] flex items-center justify-center rounded-xl">
              <SlTrophy className="text-[#B7F34A]" />
            </div>
            <div>
              <h1 className="uppercase font-extrabold text-lg">
                Match <span className="text-[#B7F34A]">Point</span>
              </h1>
              <p className="uppercase text-[10px] font-bold text-zinc-500">Player Portal</p>
            </div>
          </Link>

          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-xs font-semibold text-zinc-400 hover:text-[#B7F34A] transition"
            >
              Explore Venues
            </Link>
            <div className="h-4 w-px bg-zinc-800" />
            <UserButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10">
        <section className="mp-card p-6 sm:p-8">
          <span className="mb-3 inline-block rounded-md border border-[#B7F34A]/30 bg-[#B7F34A]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#B7F34A]">
            Player Portal
          </span>
          <h1 className="text-3xl font-extrabold text-zinc-100">
            Welcome back, {user.firstName || "Player"}!
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Find a venue, manage bookings, and join your next match.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/allvenues" className="mp-accent-button">
              Explore Venues
            </Link>
            <Link href="/" className="inline-flex items-center rounded-xl border border-zinc-700 px-5 py-3 text-xs font-bold text-zinc-300 transition hover:border-[#B7F34A]/60 hover:text-white">
              Visit Public Site
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
