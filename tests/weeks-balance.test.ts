import { buildWeeklyReportFromRaw } from "@/lib/analytics";
import { describe, it, expect } from "vitest";
import { computeWeekTotals } from "@/lib/weeks";

describe("weekly balance calculation", () => {
  it("computes opening + income - expense accurately with Postgres BIGINT strings", () => {
    const res = computeWeekTotals(2_000_000, [
      { type: "expense", amount: "150000" },
      { type: "expense", amount: "50000" },
      { type: "income", amount: "500000" },
    ]);
    expect(res).toEqual({
      openingAmount: 2_000_000,
      totalIncome: 500_000,
      totalExpense: 200_000,
      currentBalance: 2_300_000,
    });
  });

  it("handles negative balance when spending exceeds opening + income", () => {
    const res = computeWeekTotals(100_000, [{ type: "expense", amount: "250000" }]);
    expect(res.currentBalance).toBe(-150_000);
  });

  it("handles large VND values near MAX_AMOUNT_VND without float drift", () => {
    const res = computeWeekTotals(1_000_000_000_000, [
      { type: "income", amount: "1000000000000" },
      { type: "expense", amount: "1" },
    ]);
    expect(res.currentBalance).toBe(1_999_999_999_999);
  });
});

it("aligns weekly report labels with Sunday through Saturday", () => {
  const report = buildWeeklyReportFromRaw({
    weekStart: "2026-12-06", weekEnd: "2026-12-12", openingAmount: 0, rows: [],
  });
  expect(report.dailySeries.map((day) => day.label)).toEqual(["CN", "T2", "T3", "T4", "T5", "T6", "T7"]);
});
