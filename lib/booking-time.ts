const NEPAL_TIME_ZONE = "Asia/Kathmandu";

export interface BookingHours {
  open: number;
  close: number;
}

export interface MaintenanceInterval {
  courtNumber: number | null;
  startTime: string;
  endTime: string;
}

export interface BookingInterval {
  startTime: string;
  duration: number;
}

export function parseTime(value: string) {
  const match = value.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function parse12HourTime(value: string) {
  const match = value.match(/^(\d{1,2}):([0-5]\d) (AM|PM)$/i);
  if (!match) return null;
  const hour = Number(match[1]);
  if (hour < 1 || hour > 12) return null;
  return (
    ((hour % 12) + (match[3].toUpperCase() === "PM" ? 12 : 0)) * 60 +
    Number(match[2])
  );
}

export function parseVenueTiming(value: string | null | undefined): BookingHours | null {
  if (!value) return null;
  const match = value.match(
    /^(\d{1,2}):([0-5]\d) (AM|PM) - (\d{1,2}):([0-5]\d) (AM|PM)$/i,
  );
  if (!match) return null;

  const open = parse12HourTime(`${match[1]}:${match[2]} ${match[3]}`);
  const close = parse12HourTime(`${match[4]}:${match[5]} ${match[6]}`);
  if (open === null || close === null || close <= open) return null;
  return { open, close };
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

export function isBookingStarted(
  bookingDate: string,
  startTime: string,
  now: { date: string; minutes: number },
) {
  const start = parseTime(startTime);
  return (
    start === null ||
    bookingDate < now.date ||
    (bookingDate === now.date && start <= now.minutes)
  );
}

export function isBookingFinished(
  bookingDate: string,
  startTime: string,
  duration: number,
  now: { date: string; minutes: number } = nepalNow(),
) {
  const start = parseTime(startTime);
  if (
    !isValidDateKey(bookingDate) ||
    start === null ||
    !Number.isInteger(duration) ||
    duration < 1
  ) {
    return false;
  }

  return (
    bookingDate < now.date ||
    (bookingDate === now.date && start + duration * 60 <= now.minutes)
  );
}

export function makeBookableStartTimes(
  duration: number,
  bookingDate: string,
  hours: BookingHours,
) {
  if (!Number.isInteger(duration) || duration < 1 || hours.close <= hours.open) {
    return [];
  }
  const latestStart = hours.close - duration * 60;
  const now = nepalNow();
  const earliestStart =
    bookingDate === now.date
      ? Math.max(
          hours.open,
          hours.open +
            Math.ceil((now.minutes + 1 - hours.open) / 60) * 60,
        )
      : hours.open;
  const starts: string[] = [];

  for (let minute = earliestStart; minute <= latestStart; minute += 60) {
    starts.push(formatTime(minute));
  }
  return starts;
}

export function makeOperatingTimeBoundaries(hours: BookingHours) {
  if (hours.close <= hours.open) return [];
  const boundaries: string[] = [];
  for (let minute = hours.open; minute < hours.close; minute += 60) {
    boundaries.push(formatTime(minute));
  }
  boundaries.push(formatTime(hours.close));
  return boundaries;
}

export function isWithinOperatingHours(
  start: number,
  end: number,
  hours: BookingHours,
) {
  return (
    Number.isInteger(start) &&
    Number.isInteger(end) &&
    start >= hours.open &&
    end <= hours.close &&
    end > start &&
    (start - hours.open) % 60 === 0 &&
    ((end - hours.open) % 60 === 0 || end === hours.close)
  );
}

export function overlapsBookingInterval(
  start: number,
  end: number,
  booking: BookingInterval,
) {
  const bookingStart = parseTime(booking.startTime);
  if (bookingStart === null || !Number.isInteger(booking.duration)) return true;
  const bookingEnd = bookingStart + booking.duration * 60;
  return start < bookingEnd && end > bookingStart;
}

export function overlapsMaintenance(
  start: number,
  end: number,
  courtNumber: number | null,
  intervals: MaintenanceInterval[],
) {
  return intervals.some((interval) => {
    if (
      courtNumber !== null &&
      interval.courtNumber !== null &&
      interval.courtNumber !== courtNumber
    ) {
      return false;
    }
    const intervalStart = parseTime(interval.startTime);
    const intervalEnd = parseTime(interval.endTime);
    if (intervalStart === null || intervalEnd === null || intervalEnd <= intervalStart) {
      return true;
    }
    return start < intervalEnd && end > intervalStart;
  });
}
