import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatTime,
  formatTimeLabel,
  isWithinOperatingHours,
  isBookingFinished,
  isBookingStarted,
  isValidDateKey,
  makeBookableStartTimes,
  makeOperatingTimeBoundaries,
  overlapsBookingInterval,
  overlapsMaintenance,
  parseTime,
  parseVenueTiming,
} from "./booking-time";

describe("booking time helpers", () => {
  it("parses valid 24-hour times", () => {
    assert.equal(parseTime("05:30"), 330);
    assert.equal(parseTime("22:00"), 1320);
  });

  it("rejects malformed and out-of-range times", () => {
    assert.equal(parseTime("5:30"), null);
    assert.equal(parseTime("24:00"), null);
    assert.equal(parseTime("10:60"), null);
  });

  it("formats times consistently", () => {
    assert.equal(formatTime(330), "05:30");
    assert.equal(formatTimeLabel("13:05"), "1:05 PM");
  });

  it("validates real calendar date keys", () => {
    assert.equal(isValidDateKey("2026-12-06"), true);
    assert.equal(isValidDateKey("2026-02-29"), false);
    assert.equal(isValidDateKey("2026-12-32"), false);
  });

  it("recognizes started bookings at the current Nepal time", () => {
    const now = { date: "2026-12-06", minutes: 600 };
    assert.equal(isBookingStarted("2026-12-05", "10:00", now), true);
    assert.equal(isBookingStarted("2026-12-06", "10:00", now), true);
    assert.equal(isBookingStarted("2026-12-06", "10:01", now), false);
    assert.equal(isBookingStarted("2026-12-07", "10:00", now), false);
    assert.equal(isBookingStarted("2026-12-06", "invalid", now), true);
  });

  it("allows reviews only after a valid confirmed booking's end time", () => {
    const now = { date: "2026-12-06", minutes: 660 };
    assert.equal(isBookingFinished("2026-12-05", "10:00", 1, now), true);
    assert.equal(isBookingFinished("2026-12-06", "10:00", 1, now), true);
    assert.equal(isBookingFinished("2026-12-06", "10:30", 1, now), false);
    assert.equal(isBookingFinished("2026-12-07", "10:00", 1, now), false);
    assert.equal(isBookingFinished("2026-12-06", "invalid", 1, now), false);
    assert.equal(isBookingFinished("2026-12-06", "10:00", 0, now), false);
  });

  it("parses venue-specific operating hours and rejects invalid ranges", () => {
    assert.deepEqual(parseVenueTiming("06:30 AM - 09:30 PM"), {
      open: 390,
      close: 1290,
    });
    assert.deepEqual(parseVenueTiming("12:00 AM - 12:00 PM"), {
      open: 0,
      close: 720,
    });
    assert.equal(parseVenueTiming("10:00 PM - 06:00 AM"), null);
    assert.equal(parseVenueTiming("13:00 PM - 09:00 PM"), null);
    assert.equal(parseVenueTiming("invalid"), null);
  });

  it("generates booking starts within a venue's own operating hours", () => {
    const hours = { open: 390, close: 1290 };
    assert.deepEqual(
      makeBookableStartTimes(2, "2099-12-06", hours),
      ["06:30", "07:30", "08:30", "09:30", "10:30", "11:30", "12:30", "13:30", "14:30", "15:30", "16:30", "17:30", "18:30", "19:30"],
    );
    assert.deepEqual(makeOperatingTimeBoundaries(hours), [
      "06:30",
      "07:30",
      "08:30",
      "09:30",
      "10:30",
      "11:30",
      "12:30",
      "13:30",
      "14:30",
      "15:30",
      "16:30",
      "17:30",
      "18:30",
      "19:30",
      "20:30",
      "21:30",
    ]);
    assert.equal(isWithinOperatingHours(390, 510, hours), true);
    assert.equal(isWithinOperatingHours(390, 520, hours), false);
    assert.equal(isWithinOperatingHours(1290, 1350, hours), false);
  });

  it("applies full-venue and court-specific maintenance intervals by overlap", () => {
    const intervals = [
      { courtNumber: 1, startTime: "08:00", endTime: "10:00" },
      { courtNumber: null, startTime: "13:00", endTime: "14:00" },
    ];
    assert.equal(overlapsMaintenance(540, 600, 1, intervals), true);
    assert.equal(overlapsMaintenance(540, 600, 2, intervals), false);
    assert.equal(overlapsMaintenance(780, 840, 2, intervals), true);
    assert.equal(overlapsMaintenance(600, 660, 1, intervals), false);
  });

  it("blocks booking intervals that overlap a held slot but permits adjacent slots", () => {
    const checkoutHold = { startTime: "10:00", duration: 1 };
    assert.equal(overlapsBookingInterval(570, 630, checkoutHold), true);
    assert.equal(overlapsBookingInterval(600, 660, checkoutHold), true);
    assert.equal(overlapsBookingInterval(660, 720, checkoutHold), false);
    assert.equal(
      overlapsBookingInterval(600, 660, { startTime: "invalid", duration: 1 }),
      true,
    );
  });
});
