import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import AdminSidebar from "../components/AdminSidebar";
import AnalyticsCharts from "./analytics-charts";
import { LuCalendarCheck, LuCircleDollarSign, LuTrendingUp, LuUsers } from "react-icons/lu";

export const instant = false;

export default async function AdminAnalyticsPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  if (user.publicMetadata?.role !== "admin") redirect("/dashboard");

  const metrics = [
    {
      label: "Bookings",
      value: "184",
      detail: "+12.4% this month",
      icon: LuCalendarCheck,
      accent: "text-[#B7F34A]",
    },
    {
      label: "Revenue",
      value: "NPR 148K",
      detail: "+8.7% this month",
      icon: LuCircleDollarSign,
      accent: "text-emerald-400",
    },
    {
      label: "Registered users",
      value: "878",
      detail: "+64 this month",
      icon: LuUsers,
      accent: "text-sky-400",
    },
    {
      label: "Booking growth",
      value: "18.2%",
      detail: "Compared to last month",
      icon: LuTrendingUp,
      accent: "text-violet-400",
    },
  ];

  return (
    <div className="min-h-screen bg-[#0C1114] text-white">
      <AdminSidebar />

      <div className="min-h-screen lg:pl-[260px]">
        <header className="sticky top-0 z-40 flex h-20 items-center justify-between border-b border-zinc-800 bg-[#0C1114]/90 px-6 pl-16 backdrop-blur-xl lg:px-8">
          <div>
            <p className="text-sm font-bold text-white">Platform Analytics</p>
            <p className="text-xs text-zinc-500">Monitor platform performance and growth</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden rounded-lg border border-[#B7F34A]/20 bg-[#B7F34A]/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#B7F34A] sm:block">
              Monthly report
            </span>
            <UserButton />
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] space-y-6 p-5 sm:p-8">
          <section className="rounded-2xl border border-zinc-800 bg-[#111820] p-6 sm:p-8">
            <span className="mb-3 inline-block rounded-md border border-[#B7F34A]/30 bg-[#B7F34A]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#B7F34A]">
              Performance
            </span>
            <h1 className="text-2xl font-extrabold text-zinc-100 sm:text-3xl">Analytics</h1>
            <p className="mt-2 text-sm text-zinc-400">
              Track bookings, revenue, accounts, and platform growth.
            </p>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map((metric) => {
              const Icon = metric.icon;
              return (
                <div key={metric.label} className="rounded-2xl border border-zinc-800 bg-[#111820] p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-zinc-400">{metric.label}</p>
                    <Icon className={`text-lg ${metric.accent}`} />
                  </div>
                  <p className="mt-3 text-2xl font-black text-white">{metric.value}</p>
                  <p className="mt-1 text-xs text-zinc-500">{metric.detail}</p>
                </div>
              );
            })}
          </section>

          <AnalyticsCharts />
        </main>
      </div>
    </div>
  );
}
