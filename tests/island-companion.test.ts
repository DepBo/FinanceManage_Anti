import { describe, expect, it } from "vitest";
import { ISLAND_ASSET_URLS } from "@/lib/island-assets.generated";
import {
  computeIslandCompanion,
  computeWeeklyStreak,
  resolveIslandTier,
} from "@/lib/island-companion";

describe("resolveIslandTier", () => {
  it("maps 0-25% to bloom, 26-75% to afternoon, 76-95% to sunset, and 96%+ to rain", () => {
    expect(resolveIslandTier(0, 700_000, 0)).toBe("bloom");
    expect(resolveIslandTier(25, 700_000, 175_000)).toBe("bloom");
    expect(resolveIslandTier(26, 700_000, 182_000)).toBe("afternoon");
    expect(resolveIslandTier(75, 700_000, 525_000)).toBe("afternoon");
    expect(resolveIslandTier(76, 700_000, 532_000)).toBe("sunset");
    expect(resolveIslandTier(95, 700_000, 665_000)).toBe("sunset");
    expect(resolveIslandTier(96, 700_000, 672_000)).toBe("rain");
    expect(resolveIslandTier(100, 700_000, 700_000)).toBe("rain");
    expect(resolveIslandTier(120, 700_000, 840_000)).toBe("rain");
  });

  it("handles zero totalFunds safely without NaN", () => {
    expect(resolveIslandTier(0, 0, 0)).toBe("bloom");
    expect(resolveIslandTier(100, 0, 50_000)).toBe("rain");
  });
});

describe("computeIslandCompanion", () => {
  const baseSummary = {
    weekStart: "2026-11-30", // Monday
    weekEnd: "2026-12-06",   // Sunday
    openingAmount: 700_000,
    totalIncome: 0,
    totalExpense: 140_000,   // 20%
    currentBalance: 560_000,
  };

  it("computes 0-25% bloom state, personalized quote, and daily allowance on Thursday (4 days left)", () => {
    const model = computeIslandCompanion({
      summary: baseSummary,
      displayName: "Minh1",
      today: "2026-12-03", // Thursday -> Thu, Fri, Sat, Sun = 4 days
      theme: "light",
    });

    expect(model.tier).toBe("bloom");
    expect(model.pillIcon).toBe("flower");
    expect(model.imageSrc).toBe(ISLAND_ASSET_URLS.bloom);
    expect(model.spentPercent).toBe(20);
    expect(model.showPetals).toBe(true);
    expect(model.showRain).toBe(false);
    expect(model.showFireflies).toBe(false);
    expect(model.quote).toContain("Minh1");
    expect(model.allowance.label).toBe("Định mức 4 ngày còn lại");
    expect(model.allowance.valueText).toBe("≤ 140.000đ/ngày");
    expect(model.allowance.badgeText).toBe("Rất an toàn");
    expect(model.allowance.badgeTone).toBe("leaf");
  });

  it("computes 26-75% afternoon state cleanly", () => {
    const model = computeIslandCompanion({
      summary: {
        ...baseSummary,
        totalExpense: 385_000, // 55%
        currentBalance: 315_000,
      },
      displayName: "Minh1",
      today: "2026-12-03",
      theme: "light",
    });

    expect(model.tier).toBe("afternoon");
    expect(model.pillIcon).toBe("cloud-sun");
    expect(model.imageSrc).toBe(ISLAND_ASSET_URLS.afternoon);
    expect(model.allowance.badgeText).toBe("Ổn định");
    expect(model.allowance.badgeTone).toBe("sky");
  });

  it("computes 76-95% sunset state and 1 remaining day on Sunday", () => {
    const model = computeIslandCompanion({
      summary: {
        ...baseSummary,
        totalExpense: 595_000, // 85%
        currentBalance: 105_000,
      },
      displayName: "Minh1",
      today: "2026-12-06", // Sunday -> 1 day left
      theme: "light",
    });

    expect(model.tier).toBe("sunset");
    expect(model.imageSrc).toBe(ISLAND_ASSET_URLS.sunset);
    expect(model.allowance.label).toBe("Định mức 1 ngày còn lại");
    expect(model.allowance.valueText).toBe("≤ 105.000đ/ngày");
    expect(model.allowance.badgeText).toBe("Cẩn thận");
    expect(model.allowance.badgeTone).toBe("honey");
  });

  it("computes 96-100% rain state and clamps overspent negative balance to 0đ/ngày", () => {
    const model = computeIslandCompanion({
      summary: {
        ...baseSummary,
        totalExpense: 770_000, // 110%
        currentBalance: -70_000,
      },
      displayName: "Minh1",
      today: "2026-12-03",
      theme: "light",
    });

    expect(model.tier).toBe("rain");
    expect(model.imageSrc).toBe(ISLAND_ASSET_URLS.rain);
    expect(model.showRain).toBe(true);
    expect(model.showPetals).toBe(false);
    expect(model.allowance.valueText).toBe("0đ/ngày");
    expect(model.allowance.badgeText).toBe("Vượt ngân sách");
    expect(model.allowance.badgeTone).toBe("coral");
  });

  it("switches to night image and fireflies in dark mode", () => {
    const model = computeIslandCompanion({
      summary: baseSummary,
      displayName: "Minh1",
      today: "2026-12-03",
      theme: "dark",
    });

    expect(model.imageSrc).toBe(ISLAND_ASSET_URLS.night);
    expect(model.pillIcon).toBe("sparkles");
    expect(model.showFireflies).toBe(true);
    expect(model.showPetals).toBe(false);
    expect(model.showRain).toBe(false);
  });

  it("handles zero totalFunds with zero expense gently", () => {
    const model = computeIslandCompanion({
      summary: {
        ...baseSummary,
        openingAmount: 0,
        totalIncome: 0,
        totalExpense: 0,
        currentBalance: 0,
      },
      displayName: "Minh1",
      today: "2026-12-03",
      theme: "light",
    });

    expect(model.tier).toBe("bloom");
    expect(model.spentPercent).toBe(0);
    expect(model.allowance.badgeText).toBe("Chưa đặt nguồn");
  });

  it("handles past and future weeks without dividing by zero", () => {
    const past = computeIslandCompanion({
      summary: baseSummary,
      displayName: "Minh1",
      today: "2026-12-10",
      theme: "light",
    });
    expect(past.allowance.label).toBe("Tổng kết tuần đã qua");
    expect(past.allowance.valueText).toContain("560.000đ");

    const future = computeIslandCompanion({
      summary: baseSummary,
      displayName: "Minh1",
      today: "2026-11-25",
      theme: "light",
    });
    expect(future.allowance.label).toBe("Dự kiến 7 ngày tới");
    expect(future.allowance.valueText).toBe("≤ 80.000đ/ngày");
  });
});

describe("computeWeeklyStreak", () => {
  const weekStart = "2026-11-30"; // Mon 30/11 .. Sun 06/12

  it("counts Mon-Thu logged on Thursday as 4 consecutive days with today_logged star", () => {
    const streak = computeWeeklyStreak(
      weekStart,
      [
        { occurredOn: "2026-11-30" },
        { occurredOn: "2026-12-01" },
        { occurredOn: "2026-12-02" },
        { occurredOn: "2026-12-03" },
        { occurredOn: "2026-12-03" },
      ],
      "2026-12-03"
    );

    expect(streak.days).toHaveLength(7);
    expect(streak.consecutiveDays).toBe(4);
    expect(streak.loggedDaysCount).toBe(4);
    expect(streak.badgeText).toBe("4 ngày liên tiếp");
    expect(streak.days[0].state).toBe("logged");
    expect(streak.days[3].state).toBe("today_logged");
    expect(streak.days[3].txCount).toBe(2);
    expect(streak.days[4].state).toBe("future");
  });

  it("preserves mid-day streak grace when Mon-Wed are logged and Thursday has no tx yet", () => {
    const streak = computeWeeklyStreak(
      weekStart,
      [
        { occurredOn: "2026-11-30" },
        { occurredOn: "2026-12-01" },
        { occurredOn: "2026-12-02" },
      ],
      "2026-12-03"
    );

    expect(streak.consecutiveDays).toBe(3);
    expect(streak.badgeText).toBe("3 ngày liên tiếp");
    expect(streak.days[3].state).toBe("today_empty");
    expect(streak.days[4].state).toBe("future");
  });

  it("breaks streak cleanly when a prior day is missed", () => {
    const streak = computeWeeklyStreak(
      weekStart,
      [
        { occurredOn: "2026-11-30" }, // Mon
        // Tue missed
        { occurredOn: "2026-12-02" }, // Wed
        { occurredOn: "2026-12-03" }, // Thu
      ],
      "2026-12-03"
    );

    expect(streak.consecutiveDays).toBe(2);
    expect(streak.days[1].state).toBe("missed");
  });

  it("computes longest consecutive streak for past weeks with no future days", () => {
    const streak = computeWeeklyStreak(
      weekStart,
      [
        { occurredOn: "2026-11-30" },
        { occurredOn: "2026-12-01" },
        { occurredOn: "2026-12-02" },
        { occurredOn: "2026-12-03" },
        { occurredOn: "2026-12-04" },
      ],
      "2026-12-10"
    );

    expect(streak.consecutiveDays).toBe(5);
    expect(streak.days.every((d) => d.state !== "future")).toBe(true);
  });

  it("renders English island companion copy and Mon-Sun streak labels when locale is en", () => {
    const model = computeIslandCompanion({
      summary: {
        weekStart: "2026-11-30",
        weekEnd: "2026-12-06",
        openingAmount: 700_000,
        totalIncome: 0,
        totalExpense: 140_000,
        currentBalance: 560_000,
      },
      displayName: "Minh1",
      today: "2026-12-03",
      theme: "light",
      locale: "en",
    });

    expect(model.pillText).toBe("0–25% • Bright Morning");
    expect(model.allowance.label).toBe("Daily limit (4 days left)");
    expect(model.allowance.valueText).toBe("≤ 140.000đ/day");
    expect(model.allowance.badgeText).toBe("Very safe");

    const streak = computeWeeklyStreak(
      weekStart,
      [{ occurredOn: "2026-11-30" }, { occurredOn: "2026-12-01" }],
      "2026-12-01",
      "en"
    );
    expect(streak.days[0].shortLabel).toBe("Mon");
    expect(streak.days[6].shortLabel).toBe("Sun");
    expect(streak.badgeText).toBe("2-day streak");
  });
});
