import { addDays, getIsoDayOfWeek } from "@/lib/dates";
import type { Locale } from "@/lib/i18n";
import { ISLAND_ASSET_URLS } from "@/lib/island-assets.generated";
import { formatVnd } from "@/lib/money";
import type { WeekSummary, WeekTransactionItem } from "@/lib/weeks";

export type IslandTier = "bloom" | "afternoon" | "sunset" | "rain";

export type IslandPillIcon =
  | "flower"
  | "cloud-sun"
  | "sunset"
  | "cloud-rain"
  | "sparkles"
  | "moon";

export interface IslandAllowanceInfo {
  label: string;
  valueText: string;
  badgeText: string;
  badgeTone: "leaf" | "sky" | "honey" | "coral" | "muted";
}

export interface IslandCompanionModel {
  tier: IslandTier;
  imageSrc: string;
  spentPercent: number;
  pillIcon: IslandPillIcon;
  pillText: string;
  quote: string;
  allowance: IslandAllowanceInfo;
  showPetals: boolean;
  showRain: boolean;
  showFireflies: boolean;
}

export type StreakDayState = "logged" | "today_logged" | "today_empty" | "missed" | "future";

export interface WeeklyStreakDay {
  date: string;
  shortLabel: string;
  fullLabel: string;
  state: StreakDayState;
  txCount: number;
}

export interface WeeklyStreakModel {
  days: WeeklyStreakDay[];
  consecutiveDays: number;
  loggedDaysCount: number;
  badgeText: string;
}

const DAY_LABELS_VI = [
  { short: "T2", full: "Thứ 2" },
  { short: "T3", full: "Thứ 3" },
  { short: "T4", full: "Thứ 4" },
  { short: "T5", full: "Thứ 5" },
  { short: "T6", full: "Thứ 6" },
  { short: "T7", full: "Thứ 7" },
  { short: "CN", full: "Chủ Nhật" },
] as const;

const DAY_LABELS_EN = [
  { short: "Mon", full: "Monday" },
  { short: "Tue", full: "Tuesday" },
  { short: "Wed", full: "Wednesday" },
  { short: "Thu", full: "Thursday" },
  { short: "Fri", full: "Friday" },
  { short: "Sat", full: "Saturday" },
  { short: "Sun", full: "Sunday" },
] as const;

export function resolveIslandTier(
  spentPercent: number,
  totalFunds: number,
  totalExpense: number
): IslandTier {
  if (totalFunds <= 0) {
    return totalExpense > 0 ? "rain" : "bloom";
  }
  if (spentPercent <= 25) return "bloom";
  if (spentPercent <= 75) return "afternoon";
  if (spentPercent <= 95) return "sunset";
  return "rain";
}

function buildPill(
  tier: IslandTier,
  dark: boolean,
  locale: Locale
): { icon: IslandPillIcon; text: string } {
  if (locale === "en") {
    if (dark) {
      switch (tier) {
        case "bloom":
          return { icon: "sparkles", text: "0–25% • Calm Night Island" };
        case "afternoon":
          return { icon: "sparkles", text: "26–75% • Gentle Night Island" };
        case "sunset":
          return { icon: "moon", text: "76–95% • Night Reminder" };
        case "rain":
          return { icon: "cloud-rain", text: "96–100% • Rainy Limit Night" };
      }
    }
    switch (tier) {
      case "bloom":
        return { icon: "flower", text: "0–25% • Bright Morning" };
      case "afternoon":
        return { icon: "cloud-sun", text: "26–75% • Gentle Afternoon" };
      case "sunset":
        return { icon: "sunset", text: "76–95% • Warm Sunset" };
      case "rain":
        return { icon: "cloud-rain", text: "96–100% • Light Drizzle" };
    }
  }

  if (dark) {
    switch (tier) {
      case "bloom":
        return { icon: "sparkles", text: "0–25% • Đảo Đêm yên bình" };
      case "afternoon":
        return { icon: "sparkles", text: "26–75% • Đảo Đêm êm dịu" };
      case "sunset":
        return { icon: "moon", text: "76–95% • Đảo Đêm nhắc nhẹ" };
      case "rain":
        return { icon: "cloud-rain", text: "96–100% • Đêm mưa chạm trần" };
    }
  }
  switch (tier) {
    case "bloom":
      return { icon: "flower", text: "0–25% • Sáng trong lành" };
    case "afternoon":
      return { icon: "cloud-sun", text: "26–75% • Nắng chiều dịu" };
    case "sunset":
      return { icon: "sunset", text: "76–95% • Hoàng hôn vàng ấm" };
    case "rain":
      return { icon: "cloud-rain", text: "96–100% • Trời mưa nhẹ" };
  }
}

function buildQuote(params: {
  tier: IslandTier;
  displayName: string;
  spentPercent: number;
  totalFunds: number;
  totalExpense: number;
  currentBalance: number;
  isPastWeek: boolean;
  locale: Locale;
}): string {
  const {
    tier,
    displayName,
    spentPercent,
    totalFunds,
    totalExpense,
    currentBalance,
    isPastWeek,
    locale,
  } = params;

  if (locale === "en") {
    const name = displayName.trim() || "friend";
    if (totalFunds <= 0 && totalExpense <= 0) {
      return `Hi ${name}! Set your weekly starting balance so the island can track your daily allowance.`;
    }
    if (currentBalance < 0 || (totalFunds <= 0 && totalExpense > 0)) {
      return `You've gone over this week's funds, ${name} — light rain on the island, time to slow down.`;
    }
    if (isPastWeek) {
      return `That week you spent ${spentPercent}% of your weekly funds and kept ${formatVnd(currentBalance)} for the island.`;
    }
    switch (tier) {
      case "bloom":
        return `Great pace, ${name}! Only ${spentPercent}% spent so far — clear skies and cherry blossoms all over the island.`;
      case "afternoon":
        return `Nice steady rhythm at ${spentPercent}% spent — breezy warm afternoon, keep it balanced.`;
      case "sunset":
        return `You've used ${spentPercent}% of this week's budget — sunset is settling in, spend gently from here.`;
      case "rain":
        return `Only ${formatVnd(currentBalance)} left for this week! Light drizzle outside — hold off on extras until next week.`;
    }
  }

  const name = displayName.trim() || "bạn";

  if (totalFunds <= 0 && totalExpense <= 0) {
    return `Chào ${name}! Đặt số dư đầu tuần để đảo bắt đầu theo dõi định mức mỗi ngày nhé.`;
  }

  if (currentBalance < 0 || (totalFunds <= 0 && totalExpense > 0)) {
    return `Tuần này đã vượt nguồn chi tiêu rồi ${name} ơi — ngoài đảo đang mưa nhẹ, tạm nghỉ tay nhé.`;
  }

  if (isPastWeek) {
    return `Tuần này ${name} đã chi ${spentPercent}% nguồn tuần, giữ lại được ${formatVnd(currentBalance)} cho đảo.`;
  }

  switch (tier) {
    case "bloom":
      return `Tuyệt quá ${name} ơi! Mới chi ${spentPercent}% nguồn tuần — trời xanh nắng sớm, đảo đang nở đầy hoa anh đào.`;
    case "afternoon":
      return `Nhịp chi tiêu đang rất đẹp ở mức ${spentPercent}% — chiều nắng nhẹ gió mát, cứ giữ đều tay nhé.`;
    case "sunset":
      return `Đã chi ${spentPercent}% ngân sách tuần rồi nhé — hoàng hôn xuống rồi, giữ nhẹ tay để khỏi chạm trần.`;
    case "rain":
      return `Tuần này chỉ còn ${formatVnd(currentBalance)} thôi! Ngoài đảo đang mưa nhẹ, hạn chế phát sinh chờ sang tuần mới nhé.`;
  }
}

function buildAllowance(params: {
  tier: IslandTier;
  totalFunds: number;
  totalExpense: number;
  currentBalance: number;
  weekStart: string;
  weekEnd: string;
  today: string;
  locale: Locale;
}): IslandAllowanceInfo {
  const { tier, totalFunds, totalExpense, currentBalance, weekStart, weekEnd, today, locale } =
    params;
  const isPastWeek = today > weekEnd;
  const isFutureWeek = today < weekStart;
  const isOverspent = currentBalance < 0 || (totalFunds <= 0 && totalExpense > 0);
  const noFundsYet = totalFunds <= 0 && totalExpense <= 0;

  let badgeText: string;
  let badgeTone: IslandAllowanceInfo["badgeTone"];
  if (noFundsYet) {
    badgeText = locale === "en" ? "No budget set" : "Chưa đặt nguồn";
    badgeTone = "muted";
  } else if (isOverspent) {
    badgeText = locale === "en" ? "Over budget" : "Vượt ngân sách";
    badgeTone = "coral";
  } else if (tier === "bloom") {
    badgeText = locale === "en" ? "Very safe" : "Rất an toàn";
    badgeTone = "leaf";
  } else if (tier === "afternoon") {
    badgeText = locale === "en" ? "On track" : "Ổn định";
    badgeTone = "sky";
  } else if (tier === "sunset") {
    badgeText = locale === "en" ? "Careful" : "Cẩn thận";
    badgeTone = "honey";
  } else {
    badgeText = locale === "en" ? "Near limit" : "Chạm trần";
    badgeTone = "coral";
  }

  if (isPastWeek) {
    return {
      label: locale === "en" ? "Past week summary" : "Tổng kết tuần đã qua",
      valueText:
        currentBalance >= 0
          ? locale === "en"
            ? `Left ${formatVnd(currentBalance)}`
            : `Còn ${formatVnd(currentBalance)}`
          : locale === "en"
            ? `Over ${formatVnd(Math.abs(currentBalance))}`
            : `Âm ${formatVnd(Math.abs(currentBalance))}`,
      badgeText,
      badgeTone,
    };
  }

  const remainingDays = isFutureWeek ? 7 : Math.max(1, 7 - getIsoDayOfWeek(today) + 1);
  const label = isFutureWeek
    ? locale === "en"
      ? "Projected 7 days"
      : "Dự kiến 7 ngày tới"
    : locale === "en"
      ? `Daily limit (${remainingDays} ${remainingDays === 1 ? "day" : "days"} left)`
      : `Định mức ${remainingDays} ngày còn lại`;

  if (noFundsYet) {
    return { label, valueText: "—", badgeText, badgeTone };
  }

  if (currentBalance <= 0) {
    return {
      label,
      valueText: locale === "en" ? "0đ/day" : "0đ/ngày",
      badgeText,
      badgeTone,
    };
  }

  const perDay = Math.floor(currentBalance / remainingDays);
  return {
    label,
    valueText: locale === "en" ? `≤ ${formatVnd(perDay)}/day` : `≤ ${formatVnd(perDay)}/ngày`,
    badgeText,
    badgeTone,
  };
}

export function computeIslandCompanion(params: {
  summary: Pick<
    WeekSummary,
    "weekStart" | "weekEnd" | "openingAmount" | "totalIncome" | "totalExpense" | "currentBalance"
  >;
  displayName: string;
  today: string;
  theme: "light" | "dark";
  locale?: Locale;
}): IslandCompanionModel {
  const { summary, displayName, today, theme, locale = "vi" } = params;
  const totalFunds = Math.max(0, summary.openingAmount + summary.totalIncome);
  const spentPercent =
    totalFunds > 0
      ? Math.max(0, Math.round((summary.totalExpense / totalFunds) * 100))
      : summary.totalExpense > 0
        ? 100
        : 0;

  const tier = resolveIslandTier(spentPercent, totalFunds, summary.totalExpense);
  const dark = theme === "dark";
  const isPastWeek = today > summary.weekEnd;
  const pill = buildPill(tier, dark, locale);

  return {
    tier,
    imageSrc: dark ? ISLAND_ASSET_URLS.night : ISLAND_ASSET_URLS[tier],
    spentPercent,
    pillIcon: pill.icon,
    pillText: pill.text,
    quote: buildQuote({
      tier,
      displayName,
      spentPercent,
      totalFunds,
      totalExpense: summary.totalExpense,
      currentBalance: summary.currentBalance,
      isPastWeek,
      locale,
    }),
    allowance: buildAllowance({
      tier,
      totalFunds,
      totalExpense: summary.totalExpense,
      currentBalance: summary.currentBalance,
      weekStart: summary.weekStart,
      weekEnd: summary.weekEnd,
      today,
      locale,
    }),
    showPetals: !dark && tier !== "rain",
    showRain: !dark && tier === "rain",
    showFireflies: dark,
  };
}

export function computeWeeklyStreak(
  weekStart: string,
  transactions: ReadonlyArray<Pick<WeekTransactionItem, "occurredOn">>,
  today: string,
  locale: Locale = "vi"
): WeeklyStreakModel {
  // Single pass over transactions to count entries per date
  const counts = new Map<string, number>();
  for (let i = 0; i < transactions.length; i += 1) {
    const d = transactions[i].occurredOn;
    counts.set(d, (counts.get(d) ?? 0) + 1);
  }

  const dayLabels = locale === "en" ? DAY_LABELS_EN : DAY_LABELS_VI;
  const days: WeeklyStreakDay[] = [];
  let loggedDaysCount = 0;
  let todayIdx = -1;

  for (let i = 0; i < 7; i += 1) {
    const date = addDays(weekStart, i);
    const txCount = counts.get(date) ?? 0;
    const hasTx = txCount > 0;
    if (hasTx) loggedDaysCount += 1;

    let state: StreakDayState;
    if (date === today) {
      todayIdx = i;
      state = hasTx ? "today_logged" : "today_empty";
    } else if (date > today) {
      state = "future";
    } else {
      state = hasTx ? "logged" : "missed";
    }

    const labelEntry = dayLabels[getIsoDayOfWeek(date) - 1] ?? dayLabels[i];
    days.push({
      date,
      shortLabel: labelEntry.short,
      fullLabel: labelEntry.full,
      state,
      txCount,
    });
  }

  let consecutiveDays = 0;
  if (todayIdx >= 0) {
    // Mid-day grace: if today has no tx yet, count trailing streak ending yesterday
    let cursor = days[todayIdx].txCount > 0 ? todayIdx : todayIdx - 1;
    while (cursor >= 0 && days[cursor].txCount > 0) {
      consecutiveDays += 1;
      cursor -= 1;
    }
  } else {
    // Past or future week: longest consecutive logged run in the week
    let run = 0;
    for (let i = 0; i < days.length; i += 1) {
      if (days[i].txCount > 0) {
        run += 1;
        if (run > consecutiveDays) consecutiveDays = run;
      } else {
        run = 0;
      }
    }
  }

  const badgeText =
    locale === "en"
      ? consecutiveDays > 0
        ? `${consecutiveDays}-day streak`
        : "Start today"
      : consecutiveDays > 0
        ? `${consecutiveDays} ngày liên tiếp`
        : "Bắt đầu hôm nay";

  return {
    days,
    consecutiveDays,
    loggedDaysCount,
    badgeText,
  };
}
