const NEPAL_TIME_ZONE = "Asia/Kathmandu";
export const BOOKING_HOURS = {
  open: 5 * 60,
  close: 22 * 60,
} as const;

export function parseTime(value: string) {
  const match = value.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatTime(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

export function formatTimeLabel(value: string) {
  const minutes = parseTime(value);
  if (minutes === null) return value;

  const hours = Math.floor(minutes / 60);
  const hour12 = hours % 12 || 12;
  const remainder = minutes % 60;
  const period = hours < 12 ? "AM" : "PM";

  return `${hour12}:${String(remainder).padStart(2, "0")} ${period}`;
}

export function isValidDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function nepalNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: NEPAL_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";

  return {
    date: `${part("year")}-${part("month")}-${part("day")}`,
    minutes: Number(part("hour")) * 60 + Number(part("minute")),
  };
}

export function makeBookableStartTimes(
  duration: number,
  bookingDate: string,
) {
  const latestStart = BOOKING_HOURS.close - duration * 60;
  const now = nepalNow();
  const earliestStart =
    bookingDate === now.date
      ? Math.max(BOOKING_HOURS.open, Math.ceil((now.minutes + 1) / 60) * 60)
      : BOOKING_HOURS.open;
  const starts: string[] = [];

  for (let minute = earliestStart; minute <= latestStart; minute += 60) {
    starts.push(formatTime(minute));
  }
  return starts;
}
