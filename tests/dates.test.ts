import { describe, it, expect } from "vitest";
import {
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
