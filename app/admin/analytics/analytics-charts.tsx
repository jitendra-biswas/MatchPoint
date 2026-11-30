"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const weeklyBookings = [
  { day: "Mon", bookings: 18 },
  { day: "Tue", bookings: 24 },
  { day: "Wed", bookings: 21 },
  { day: "Thu", bookings: 31 },
  { day: "Fri", bookings: 29 },
  { day: "Sat", bookings: 38 },
  { day: "Sun", bookings: 23 },
];

const monthlyRevenue = [
  { month: "Jun", revenue: 84 },
  { month: "Jul", revenue: 96 },
  { month: "Aug", revenue: 112 },
  { month: "Sep", revenue: 107 },
  { month: "Oct", revenue: 126 },
  { month: "Nov", revenue: 148 },
];

const accountTypes = [
  { name: "Players", value: 840, color: "#B7F34A" },
  { name: "Venue owners", value: 32, color: "#38BDF8" },
];

const tooltipStyle = {
  backgroundColor: "#111820",
  border: "1px solid #27272A",
  borderRadius: "12px",
  color: "#FAFAFA",
  fontSize: "12px",
};

export default function AnalyticsCharts() {
  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <section className="rounded-2xl border border-zinc-800 bg-[#111820] p-5 xl:col-span-8">
        <div>
          <h2 className="text-base font-bold text-white">Weekly bookings</h2>
          <p className="mt-1 text-xs text-zinc-500">Reservations over the last seven days</p>
        </div>
        <div className="mt-6 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={weeklyBookings} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
              <defs>
                <linearGradient id="bookingFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#B7F34A" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#B7F34A" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#27272A" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#71717A", fontSize: 11 }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: "#71717A", fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: "#3F3F46" }} />
              <Area type="monotone" dataKey="bookings" stroke="#B7F34A" strokeWidth={3} fill="url(#bookingFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-[#111820] p-5 xl:col-span-4">
        <div>
          <h2 className="text-base font-bold text-white">Account mix</h2>
          <p className="mt-1 text-xs text-zinc-500">Registered account types</p>
        </div>
        <div className="mt-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={accountTypes}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="42%"
                innerRadius={58}
                outerRadius={82}
                paddingAngle={3}
              >
                {accountTypes.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} stroke="none" />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
          <div className="-mt-6 flex flex-wrap justify-center gap-x-4 gap-y-2">
            {accountTypes.map((entry) => (
              <div key={entry.name} className="flex items-center gap-2 text-[11px] text-zinc-400">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                {entry.name}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-[#111820] p-5 xl:col-span-12">
        <div>
          <h2 className="text-base font-bold text-white">Monthly revenue</h2>
          <p className="mt-1 text-xs text-zinc-500">Revenue in thousands of NPR</p>
        </div>
        <div className="mt-6 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyRevenue} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
              <CartesianGrid stroke="#27272A" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#71717A", fontSize: 11 }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: "#71717A", fontSize: 11 }} />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: "rgba(183, 243, 74, 0.05)" }}
                formatter={(value) => [`NPR ${value}K`, "Revenue"]}
              />
              <Bar dataKey="revenue" fill="#B7F34A" radius={[6, 6, 0, 0]} maxBarSize={52} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
