import { describe, expect, it } from "vitest";
import { addDays, helsinkiNow, isoWeekday, spanHours, timesOverlap, weekRange, formatDateFi } from "@/domain/dates";

describe("dates (Europe/Helsinki)", () => {
  it("computes Monday–Sunday week ranges", () => {
    expect(weekRange("2026-11-28")).toEqual({ start: "2026-11-23", end: "2026-11-29" });
    expect(weekRange("2026-11-23")).toEqual({ start: "2026-11-23", end: "2026-11-29" });
    expect(weekRange("2026-11-29")).toEqual({ start: "2026-11-23", end: "2026-11-29" });
    expect(weekRange("2027-01-01")).toEqual({ start: "2026-12-28", end: "2027-01-03" });
  });

  it("handles DST transitions without drift", () => {
    // EU DST ends 25.10.2026 – plain calendar arithmetic must not skip days.
    expect(addDays("2026-10-24", 1)).toBe("2026-10-25");
    expect(addDays("2026-10-25", 1)).toBe("2026-10-26");
    expect(isoWeekday("2026-10-25")).toBe(7);
  });

  it("uses Helsinki time, not UTC, for 'today'", () => {
    // 22:30 UTC on 28.11. is already 00:30 on 29.11. in Helsinki (UTC+2).
    expect(helsinkiNow(new Date("2026-11-28T22:30:00Z"))).toEqual({ date: "2026-11-29", time: "00:30" });
    // Summer time UTC+3.
    expect(helsinkiNow(new Date("2026-06-30T21:15:00Z"))).toEqual({ date: "2026-07-01", time: "00:15" });
  });

  it("detects overlapping intervals (touching is not overlap)", () => {
    expect(timesOverlap("08:00", "11:00", "10:00", "12:00")).toBe(true);
    expect(timesOverlap("08:00", "11:00", "11:00", "12:00")).toBe(false);
    expect(timesOverlap("08:00", "11:00", "06:00", "08:00")).toBe(false);
    expect(timesOverlap("08:00", "11:00", "09:00", "10:00")).toBe(true);
  });

  it("computes spans and Finnish formats", () => {
    expect(spanHours("18:30", "20:30")).toBe(2);
    expect(formatDateFi("2026-11-08")).toBe("8.11.2026");
  });
});
