"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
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

interface OverviewChartsProps {
  bookingActivity: { day: string; bookings: number }[];
  venueActivity: { city: string; venues: number }[];
}

export default function OverviewCharts({
  bookingActivity,
  venueActivity,
}: OverviewChartsProps) {
  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <section className="rounded-2xl border border-zinc-800 bg-[#111820] p-5 xl:col-span-8">
        <div>
          <h2 className="text-lg font-bold text-white">Booking Activity</h2>
          <p className="mt-1 text-xs text-zinc-500">
            Reservations scheduled by day · last seven days
          </p>
        </div>
        <div className="mt-6 h-72">
          {bookingActivity.some((item) => item.bookings > 0) ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={bookingActivity}
                margin={{ top: 5, right: 5, bottom: 0, left: -20 }}
              >
                <defs>
                  <linearGradient
                    id="overviewBookingFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#B7F34A" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#B7F34A" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="#27272A"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#71717A", fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#71717A", fontSize: 11 }}
                />
                <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: "#3F3F46" }} />
                <Area
                  type="monotone"
                  dataKey="bookings"
                  stroke="#B7F34A"
                  strokeWidth={3}
                  fill="url(#overviewBookingFill)"
                />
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
          <h2 className="text-lg font-bold text-white">Venues by City</h2>
          <p className="mt-1 text-xs text-zinc-500">Registered venue distribution</p>
        </div>
        <div className="mt-6 h-72">
          {venueActivity.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={venueActivity}
                layout="vertical"
                margin={{ top: 5, right: 10, bottom: 0, left: 0 }}
              >
                <CartesianGrid
                  stroke="#27272A"
                  strokeDasharray="3 3"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#71717A", fontSize: 11 }}
                />
                <YAxis
                  type="category"
                  dataKey="city"
                  axisLine={false}
                  tickLine={false}
                  width={68}
                  tick={{ fill: "#A1A1AA", fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={{ fill: "rgba(183, 243, 74, 0.05)" }}
                />
                <Bar
                  dataKey="venues"
                  fill="#B7F34A"
                  radius={[0, 6, 6, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-zinc-500">
              No venues registered yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
