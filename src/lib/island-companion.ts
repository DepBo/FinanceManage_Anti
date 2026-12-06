import { addDays, getIsoDayOfWeek } from "@/lib/dates";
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

const DAY_LABELS = [
  { short: "T2", full: "Thứ 2" },
  { short: "T3", full: "Thứ 3" },
  { short: "T4", full: "Thứ 4" },
  { short: "T5", full: "Thứ 5" },
  { short: "T6", full: "Thứ 6" },
  { short: "T7", full: "Thứ 7" },
  { short: "CN", full: "Chủ Nhật" },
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

function buildPill(tier: IslandTier, dark: boolean): { icon: IslandPillIcon; text: string } {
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
}): string {
  const { tier, displayName, spentPercent, totalFunds, totalExpense, currentBalance, isPastWeek } =
    params;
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
}): IslandAllowanceInfo {
  const { tier, totalFunds, totalExpense, currentBalance, weekStart, weekEnd, today } = params;
  const isPastWeek = today > weekEnd;
  const isFutureWeek = today < weekStart;
  const isOverspent = currentBalance < 0 || (totalFunds <= 0 && totalExpense > 0);
  const noFundsYet = totalFunds <= 0 && totalExpense <= 0;

  let badgeText: string;
  let badgeTone: IslandAllowanceInfo["badgeTone"];
  if (noFundsYet) {
    badgeText = "Chưa đặt nguồn";
    badgeTone = "muted";
  } else if (isOverspent) {
    badgeText = "Vượt ngân sách";
    badgeTone = "coral";
  } else if (tier === "bloom") {
    badgeText = "Rất an toàn";
    badgeTone = "leaf";
  } else if (tier === "afternoon") {
    badgeText = "Ổn định";
    badgeTone = "sky";
  } else if (tier === "sunset") {
    badgeText = "Cẩn thận";
    badgeTone = "honey";
  } else {
    badgeText = "Chạm trần";
    badgeTone = "coral";
  }

  if (isPastWeek) {
    return {
      label: "Tổng kết tuần đã qua",
      valueText:
        currentBalance >= 0
          ? `Còn ${formatVnd(currentBalance)}`
          : `Âm ${formatVnd(Math.abs(currentBalance))}`,
      badgeText,
      badgeTone,
    };
  }

  const remainingDays = isFutureWeek ? 7 : Math.max(1, 7 - getIsoDayOfWeek(today) + 1);
  const label = isFutureWeek
    ? "Dự kiến 7 ngày tới"
    : `Định mức ${remainingDays} ngày còn lại`;

  if (noFundsYet) {
    return { label, valueText: "—", badgeText, badgeTone };
  }

  if (currentBalance <= 0) {
    return { label, valueText: "0đ/ngày", badgeText, badgeTone };
  }

  const perDay = Math.floor(currentBalance / remainingDays);
  return {
    label,
    valueText: `≤ ${formatVnd(perDay)}/ngày`,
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
}): IslandCompanionModel {
  const { summary, displayName, today, theme } = params;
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
  const pill = buildPill(tier, dark);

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
    }),
    allowance: buildAllowance({
      tier,
      totalFunds,
      totalExpense: summary.totalExpense,
      currentBalance: summary.currentBalance,
      weekStart: summary.weekStart,
      weekEnd: summary.weekEnd,
      today,
    }),
    showPetals: !dark && tier !== "rain",
    showRain: !dark && tier === "rain",
    showFireflies: dark,
  };
}

export function computeWeeklyStreak(
  weekStart: string,
  transactions: ReadonlyArray<Pick<WeekTransactionItem, "occurredOn">>,
  today: string
): WeeklyStreakModel {
  // Single pass over transactions to count entries per date
  const counts = new Map<string, number>();
  for (let i = 0; i < transactions.length; i += 1) {
    const d = transactions[i].occurredOn;
    counts.set(d, (counts.get(d) ?? 0) + 1);
  }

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

    days.push({
      date,
      shortLabel: DAY_LABELS[i].short,
      fullLabel: DAY_LABELS[i].full,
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
    consecutiveDays > 0 ? `${consecutiveDays} ngày liên tiếp` : "Bắt đầu hôm nay";

  return {
    days,
    consecutiveDays,
    loggedDaysCount,
    badgeText,
  };
}
