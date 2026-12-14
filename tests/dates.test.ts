import { describe, it, expect } from "vitest";
import {
  getWeekStartForDate,
  getWeekEnd,
  isValidWeekStartDay,
  isWeekStartDay,
  DEFAULT_TIMEZONE,
  getTodayDate,
  getCurrentMonth,
  getWeekStartMonday,
  getWeekEndSunday,
  isIsoMonday,
  shiftWeek,
  shiftMonth,
  getMonthDateRange,
  clampDueDate,
  enumerateMonthsInclusive,
} from "@/lib/dates";

describe("dates and ISO week/month boundaries", () => {
  it("computes local calendar date in Asia/Ho_Chi_Minh even near midnight UTC", () => {
    expect(DEFAULT_TIMEZONE).toBe("Asia/Ho_Chi_Minh");
    // 2026-12-02T17:30:00Z is 2026-12-03 00:30 in UTC+7
    const utcEvening = new Date("2026-12-02T17:30:00Z");
    expect(getTodayDate("Asia/Ho_Chi_Minh", utcEvening)).toBe("2026-12-03");
    expect(getCurrentMonth("Asia/Ho_Chi_Minh", utcEvening)).toBe("2026-12");
  });

  it("computes ISO Monday and Sunday accurately across month/year boundaries", () => {
    expect(getWeekStartMonday("2026-12-03")).toBe("2026-11-30");
    expect(getWeekEndSunday("2026-11-30")).toBe("2026-12-06");
    expect(getWeekStartMonday("2026-12-06")).toBe("2026-11-30");
    expect(getWeekStartMonday("2026-01-01")).toBe("2025-12-29");
    expect(getWeekEndSunday("2025-12-29")).toBe("2026-01-04");
    expect(isIsoMonday("2026-11-30")).toBe(true);
    expect(isIsoMonday("2026-12-03")).toBe(false);
    expect(shiftWeek("2026-11-30", -1)).toBe("2026-11-23");
    expect(shiftWeek("2026-11-30", 1)).toBe("2026-12-07");
  });

  it("handles month shifts across year boundary and month date ranges", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2025-12", 1)).toBe("2026-01");
    expect(getMonthDateRange("2026-02")).toEqual({
      start: "2026-02-01",
      end: "2026-02-28",
    });
    expect(getMonthDateRange("2028-02")).toEqual({
      start: "2028-02-01",
      end: "2028-02-29",
    });
  });

  it("clamps due_day 29/30/31 accurately for short months and leap years", () => {
    expect(clampDueDate("2025-11", 31)).toBe("2025-11-30");
    expect(clampDueDate("2025-12", 31)).toBe("2025-12-31");
    expect(clampDueDate("2026-02", 31)).toBe("2026-02-28");
    expect(clampDueDate("2028-02", 31)).toBe("2028-02-29");
    expect(clampDueDate("2026-03", 5)).toBe("2026-03-05");
  });

  it("enumerates months inclusively across years with cap guard", () => {
    expect(enumerateMonthsInclusive("2025-11", "2026-03")).toEqual([
      "2025-11",
      "2025-12",
      "2026-01",
      "2026-02",
      "2026-03",
    ]);
    expect(enumerateMonthsInclusive("2026-05", "2026-04")).toEqual([]);
    expect(enumerateMonthsInclusive("2020-01", "2030-01", 60)).toHaveLength(60);
  });
});

describe("custom weeks", () => {
  it.each([
    [1, "2025-12-29", "2026-01-04"],
    [2, "2025-12-30", "2026-01-05"],
    [3, "2025-12-31", "2026-01-06"],
    [4, "2026-01-01", "2026-01-07"],
    [5, "2025-12-26", "2026-01-01"],
    [6, "2025-12-27", "2026-01-02"],
    [7, "2025-12-28", "2026-01-03"],
  ] as const)("starts on ISO day %i", (day, start, end) => {
    expect(isValidWeekStartDay(day)).toBe(true);
    expect(getWeekStartForDate("2026-01-01", day)).toBe(start);
    expect(getWeekStartForDate(end, day)).toBe(start);
    expect(isWeekStartDay(start, day)).toBe(true);
    expect(getWeekEnd(start, day)).toBe(end);
    expect(shiftWeek(shiftWeek(start, 1, day), -1, day)).toBe(start);
  });

  it("rejects invalid days, dates and misaligned weeks", () => {
    for (const day of [0, 8, 1.5, "1", null, NaN]) expect(isValidWeekStartDay(day)).toBe(false);
    expect(isWeekStartDay("2026-02-29", 7)).toBe(false);
    expect(() => getWeekEnd("2026-12-06")).toThrow();
    expect(() => shiftWeek("2026-12-06", 1, 2)).toThrow();
    expect(shiftWeek("2026-12-01", -1, 2)).toBe("2026-11-24");
  });
});
