import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import AdminSidebar from "../components/AdminSidebar";
import { LuClock3, LuSearch } from "react-icons/lu";

export const instant = false;

const bookings = [
  {
    id: "BK-1042",
    customerName: "Siddhartha Shakya",
    customerPhone: "+977 9841889922",
    venueName: "Field Futsal Sanepa",
    courtName: "Court 1 (5A-Side Indoor)",
    date: "Today",
    timeSlot: "06:00 PM - 07:00 PM",
    amount: 1600,
    paymentMethod: "eSewa",
  },
  {
    id: "BK-1043",
    customerName: "Rohan Shrestha",
    customerPhone: "+977 9813224455",
    venueName: "Field Futsal Sanepa",
    courtName: "Court 2 (5A-Side Indoor)",
    date: "Today",
    timeSlot: "07:00 PM - 08:30 PM",
    amount: 2400,
    paymentMethod: "Khalti",
  },
  {
    id: "BK-1044",
    customerName: "Prashant Joshi",
    customerPhone: "+977 9851020304",
    venueName: "Dhuku Futsal Hub",
    courtName: "Court 1 (5A-Side)",
    date: "Tomorrow",
    timeSlot: "05:00 PM - 06:00 PM",
    amount: 1600,
    paymentMethod: "Cash on Arrival",
  },
];

export default async function AdminBookingsPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  if (user.publicMetadata?.role !== "admin") redirect("/dashboard");

  return (
    <div className="min-h-screen bg-[#0C1114] text-white">
      <AdminSidebar />

      <div className="min-h-screen lg:pl-[260px]">
        <header className="sticky top-0 z-40 flex h-20 items-center justify-between border-b border-zinc-800 bg-[#0C1114]/90 px-6 pl-16 backdrop-blur-xl lg:px-8">
          <div>
            <p className="text-sm font-bold text-white">Booking Management</p>
            <p className="text-xs text-zinc-500">Review platform reservations and schedules</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden rounded-lg border border-[#B7F34A]/20 bg-[#B7F34A]/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#B7F34A] sm:block">
              {bookings.length} Bookings
            </span>
            <UserButton />
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] space-y-6 p-5 sm:p-8">
          <section className="rounded-2xl border border-zinc-800 bg-[#111820] p-6 sm:p-8">
            <span className="mb-3 inline-block rounded-md border border-[#B7F34A]/30 bg-[#B7F34A]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#B7F34A]">
              Reservation Directory
            </span>
            <h1 className="text-2xl font-extrabold text-zinc-100 sm:text-3xl">Bookings</h1>
            <p className="mt-2 text-sm text-zinc-400">
              Review court reservations, customer details, schedules, and payments.
            </p>
          </section>

          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
              <p className="text-xs text-zinc-400">Total Bookings</p>
              <p className="mt-2 text-2xl font-black text-white">{bookings.length}</p>
              <p className="mt-1 text-xs text-zinc-500">Across the platform</p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
              <p className="text-xs text-zinc-400">Today</p>
              <p className="mt-2 text-2xl font-black text-[#B7F34A]">
                {bookings.filter((booking) => booking.date === "Today").length}
              </p>
              <p className="mt-1 text-xs text-zinc-500">Reservations scheduled today</p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
              <p className="text-xs text-zinc-400">Venues</p>
              <p className="mt-2 text-2xl font-black text-white">
                {new Set(bookings.map((booking) => booking.venueName)).size}
              </p>
              <p className="mt-1 text-xs text-zinc-500">With active reservations</p>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#111820]">
            <div className="flex flex-col justify-between gap-4 border-b border-zinc-800 p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-bold text-white">Booking Directory</h2>
                <p className="mt-1 text-xs text-zinc-500">{bookings.length} reservations</p>
              </div>
              <label className="relative w-full sm:w-80">
                <LuSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="search"
                  placeholder="Search customer, phone, court"
                  className="w-full rounded-xl border border-zinc-700 bg-[#0C1114] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#B7F34A] focus:outline-none"
                />
              </label>
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#0C1114] text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="px-5 py-4">Booking</th>
                    <th className="px-5 py-4">Customer</th>
                    <th className="px-5 py-4">Court &amp; Venue</th>
                    <th className="px-5 py-4">Date &amp; Slot</th>
                    <th className="px-5 py-4">Payment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {bookings.map((booking) => (
                    <tr key={booking.id} className="transition hover:bg-white/[0.02]">
                      <td className="px-5 py-4 font-mono text-xs font-bold text-zinc-300">{booking.id}</td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-zinc-100">{booking.customerName}</p>
                        <p className="mt-1 text-[10px] text-zinc-500">{booking.customerPhone}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-xs text-zinc-200">{booking.courtName}</p>
                        <p className="mt-1 text-[10px] text-zinc-500">{booking.venueName}</p>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <p className="text-xs text-zinc-200">{booking.date}</p>
                        <p className="mt-1 flex items-center gap-1 text-[10px] text-zinc-500">
                          <LuClock3 /> {booking.timeSlot}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-xs font-bold text-zinc-200">NPR {booking.amount.toLocaleString()}</p>
                        <p className="mt-1 text-[10px] text-emerald-400">{booking.paymentMethod}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-zinc-800 md:hidden">
              {bookings.map((booking) => (
                <article key={booking.id} className="space-y-4 p-5">
                  <div>
                    <p className="font-mono text-xs font-bold text-zinc-300">{booking.id}</p>
                    <p className="mt-1 text-sm font-semibold text-zinc-100">{booking.customerName}</p>
                    <p className="mt-1 text-xs text-zinc-500">{booking.customerPhone}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-zinc-500">Court &amp; venue</p>
                      <p className="mt-1 text-zinc-300">{booking.courtName}</p>
                      <p className="mt-1 text-[10px] text-zinc-500">{booking.venueName}</p>
                    </div>
                    <div>
                      <p className="text-zinc-500">Date &amp; slot</p>
                      <p className="mt-1 text-zinc-300">{booking.date}</p>
                      <p className="mt-1 text-[10px] text-zinc-500">{booking.timeSlot}</p>
                    </div>
                    <div>
                      <p className="text-zinc-500">Payment</p>
                      <p className="mt-1 font-bold text-zinc-300">NPR {booking.amount.toLocaleString()}</p>
                      <p className="mt-1 text-[10px] text-emerald-400">{booking.paymentMethod}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
