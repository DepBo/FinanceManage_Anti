import { describe, expect, it } from "vitest";
import { buildMonthlyReportFromRaw } from "@/lib/analytics";

const SAMPLE_CAT = {
  id: "cat-food",
  name: "Ăn uống",
  icon: "utensils",
  color: "#E07A5F",
  is_default: true,
};

describe("buildMonthlyReportFromRaw weeklySeries", () => {
  it.each(["2026-04-31", "2026-05-01", "2026-04-1x"])(
    "rejects inconsistent current-month data for %s",
    (occurred_on) => {
      expect(() => buildMonthlyReportFromRaw({
        month: "2026-04",
        previousMonth: "2026-03",
        curRows: [{ type: "expense", amount: "100", occurred_on, categories: SAMPLE_CAT }],
        prevRows: [],
        occs: [],
      })).toThrow(/Ngày giao dịch/);
    }
  );

  it("counts every April day exactly once for both flows", () => {
    const report = buildMonthlyReportFromRaw({
      month: "2026-04",
      previousMonth: "2026-03",
      curRows: Array.from({ length: 30 }, (_, i) =>
        ["income", "expense"].map((type) => ({
          type,
          amount: type === "income" ? "10000000000" : String(i + 1),
          occurred_on: `2026-04-${String(i + 1).padStart(2, "0")}`,
          categories: SAMPLE_CAT,
        }))
      ).flat(),
      prevRows: [],
      occs: [],
    });
    expect(report.weeklySeries.map(b => b.expense)).toEqual([28, 77, 126, 175, 59]);
    expect(report.totalIncome).toBe(300_000_000_000);
    expect(report.totalExpense).toBe(465);
    for (const flow of ["income", "expense"] as const) {
      expect(report.weeklySeries.reduce((sum, b) => sum + b[flow], 0))
        .toBe(flow === "income" ? report.totalIncome : report.totalExpense);
    }
  });

  it("groups a 28-day February into 4 weekly buckets (T1–T4)", () => {
    const report = buildMonthlyReportFromRaw({
      month: "2026-02",
      previousMonth: "2026-01",
      curRows: [
        { type: "income", amount: "5000000", occurred_on: "2026-02-01", categories: SAMPLE_CAT },
        { type: "expense", amount: "120000", occurred_on: "2026-02-07", categories: SAMPLE_CAT },
        { type: "expense", amount: "350000", occurred_on: "2026-02-28", categories: SAMPLE_CAT },
      ],
      prevRows: [],
      occs: [],
    });

    expect(report.weeklySeries).toHaveLength(4);
    expect(report.weeklySeries.map((b) => b.label)).toEqual(["T1", "T2", "T3", "T4"]);
    expect(report.weeklySeries[0]).toEqual({
      weekIndex: 1,
      label: "T1",
      startDate: "2026-02-01",
      endDate: "2026-02-07",
      income: 5_000_000,
      expense: 120_000,
    });
    expect(report.weeklySeries[3]).toEqual({
      weekIndex: 4,
      label: "T4",
      startDate: "2026-02-22",
      endDate: "2026-02-28",
      income: 0,
      expense: 350_000,
    });
  });

  it("groups a 29-day leap February into 5 buckets with single-day T5", () => {
    const report = buildMonthlyReportFromRaw({
      month: "2024-02",
      previousMonth: "2024-01",
      curRows: [
        { type: "expense", amount: 99_000, occurred_on: "2024-02-29", categories: SAMPLE_CAT },
      ],
      prevRows: [],
      occs: [],
    });

    expect(report.weeklySeries).toHaveLength(5);
    expect(report.weeklySeries[4]).toEqual({
      weekIndex: 5,
      label: "T5",
      startDate: "2024-02-29",
      endDate: "2024-02-29",
      income: 0,
      expense: 99_000,
    });
  });

  it("groups a 31-day month into 5 buckets (T1–T5) and preserves totals with large amounts", () => {
    const report = buildMonthlyReportFromRaw({
      month: "2026-12",
      previousMonth: "2026-11",
      curRows: [
        { type: "income", amount: "20000000000", occurred_on: "2026-12-03", categories: SAMPLE_CAT },
        { type: "expense", amount: "450000", occurred_on: "2026-12-10", categories: SAMPLE_CAT },
        { type: "expense", amount: "150000", occurred_on: "2026-12-14", categories: SAMPLE_CAT },
        { type: "income", amount: "1500000", occurred_on: "2026-12-29", categories: SAMPLE_CAT },
        { type: "expense", amount: "250000", occurred_on: "2026-12-31", categories: SAMPLE_CAT },
      ],
      prevRows: [],
      occs: [],
    });

    expect(report.weeklySeries).toHaveLength(5);
    expect(report.weeklySeries[1]).toMatchObject({
      weekIndex: 2,
      label: "T2",
      startDate: "2026-12-08",
      endDate: "2026-12-14",
      income: 0,
      expense: 600_000,
    });
    expect(report.weeklySeries[4]).toMatchObject({
      weekIndex: 5,
      label: "T5",
      startDate: "2026-12-29",
      endDate: "2026-12-31",
      income: 1_500_000,
      expense: 250_000,
    });

    const sumInc = report.weeklySeries.reduce((s, b) => s + b.income, 0);
    const sumExp = report.weeklySeries.reduce((s, b) => s + b.expense, 0);
    expect(sumInc).toBe(report.totalIncome);
    expect(sumExp).toBe(report.totalExpense);
  });

  it("returns zeroed buckets for an empty month", () => {
    const report = buildMonthlyReportFromRaw({
      month: "2026-04",
      previousMonth: "2026-03",
      curRows: [],
      prevRows: [],
      occs: [],
    });

    expect(report.weeklySeries).toHaveLength(5);
    expect(report.weeklySeries.every((b) => b.income === 0 && b.expense === 0)).toBe(true);
    expect(report.weeklySeries[4].startDate).toBe("2026-04-29");
    expect(report.weeklySeries[4].endDate).toBe("2026-04-30");
  });
});
