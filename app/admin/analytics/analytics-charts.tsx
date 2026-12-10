"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const tooltipStyle = {
  backgroundColor: "#111820",
  border: "1px solid #27272A",
  borderRadius: "12px",
  color: "#FAFAFA",
  fontSize: "12px",
};

interface AnalyticsChartsProps {
  bookingActivity: { day: string; bookings: number }[];
  bookingStatuses: { name: string; value: number; color: string }[];
  monthlyPayments: { month: string; esewaAmount: number; cashAmount: number }[];
}

export default function AnalyticsCharts({
  bookingActivity,
  bookingStatuses,
  monthlyPayments,
}: AnalyticsChartsProps) {
  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <section className="rounded-2xl border border-zinc-800 bg-[#111820] p-5 xl:col-span-8">
        <div>
          <h2 className="text-base font-bold text-white">Booking activity</h2>
          <p className="mt-1 text-xs text-zinc-500">Reservations scheduled over the last seven days</p>
        </div>
        <div className="mt-6 h-72">
          {bookingActivity.some((item) => item.bookings > 0) ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={bookingActivity} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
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
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-zinc-500">
              No reservations scheduled in the last seven days.
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-[#111820] p-5 xl:col-span-4">
        <div>
          <h2 className="text-base font-bold text-white">Booking status</h2>
          <p className="mt-1 text-xs text-zinc-500">Current saved reservations</p>
        </div>
        <div className="mt-4 h-72">
          {bookingStatuses.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={bookingStatuses}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="42%"
                    innerRadius={58}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {bookingStatuses.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
              <div className="-mt-6 flex flex-wrap justify-center gap-x-4 gap-y-2">
                {bookingStatuses.map((entry) => (
                  <div key={entry.name} className="flex items-center gap-2 text-[11px] text-zinc-400">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                    {entry.name}: {entry.value.toLocaleString()}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-zinc-500">
              No bookings recorded yet.
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-[#111820] p-5 xl:col-span-12">
        <div>
          <h2 className="text-base font-bold text-white">Collected payments by method</h2>
          <p className="mt-1 text-xs text-zinc-500">Verified eSewa advances and recorded venue cash by month · NPR</p>
        </div>
        <div className="mt-6 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyPayments} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
              <CartesianGrid stroke="#27272A" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#71717A", fontSize: 11 }} />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#71717A", fontSize: 11 }}
                tickFormatter={(value: number) => value.toLocaleString("en-NP")}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: "rgba(183, 243, 74, 0.05)" }}
                formatter={(value, name) => [
                  `NPR ${Number(value).toLocaleString("en-NP")}`,
                  String(name),
                ]}
              />
              <Legend
                wrapperStyle={{ color: "#A1A1AA", fontSize: "11px" }}
              />
              <Bar dataKey="esewaAmount" name="Verified eSewa" fill="#B7F34A" radius={[6, 6, 0, 0]} maxBarSize={40} />
              <Bar dataKey="cashAmount" name="Cash collected" fill="#FBBF24" radius={[6, 6, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
