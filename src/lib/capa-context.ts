import type { CapaQuoteContext } from "@/lib/capa-quotes";
import { addDays, getWeekStartForDate, type WeekStartDay } from "@/lib/dates";
import type { SavingsGoalsSummary } from "@/lib/savings-goals";
import type { WeekSummary } from "@/lib/weeks";

export interface CapaQuoteSource {
  today: string;
  weekStartDay: WeekStartDay;
  week: WeekSummary | null;
  spentPercent: number;
  hideBalances?: boolean;
}

export function buildWeekContext(source: CapaQuoteSource): CapaQuoteContext {
  const { today, weekStartDay, week, spentPercent, hideBalances } = source;
  const start = getWeekStartForDate(today, weekStartDay);
  // Include today in the daily allowance, even on the last day.
  const daysLeft = 7 - (Date.parse(today) - Date.parse(start)) / 86_400_000;
  const ctx: CapaQuoteContext = { daysLeft, isEndOfWeek: daysLeft <= 1, hideBalances };
  if (!week || week.weekStart !== start || hideBalances) return ctx;

  const yesterday = addDays(today, -1);
  let todayExpense = 0;
  let yesterdayExpense = 0;
  let coffeeCountWeek = 0;
  ctx.loggedToday = false;
  for (const tx of week.transactions) {
    if (tx.occurredOn === today) ctx.loggedToday = true;
    if (tx.type !== "expense" || tx.occurredOn > today) continue;
    if (/cà phê|coffee/i.test(tx.category.name)) coffeeCountWeek++;
    if (tx.occurredOn === yesterday) yesterdayExpense += tx.amount;
    if (tx.occurredOn !== today) continue;
    todayExpense += tx.amount;
    if (tx.amount > (ctx.largestToday?.amount ?? 0)) {
      ctx.largestToday = { amount: tx.amount, categoryName: tx.category.name };
    }
  }
  if (week.hasOpeningBudget || week.totalIncome > 0 || week.totalExpense > 0) {
    ctx.spentPercent = spentPercent;
    ctx.remainingBalance = week.currentBalance;
    ctx.dailyAllowance = Math.floor(Math.max(0, week.currentBalance) / daysLeft);
    ctx.overBudgetAmount = Math.max(0, -week.currentBalance);
  }
  ctx.totalExpense = week.totalExpense;
  ctx.todayExpense = todayExpense;
  ctx.coffeeCountWeek = coffeeCountWeek;
  if (yesterday >= start) ctx.savedVsYesterday = yesterdayExpense - todayExpense;
  return ctx;
}

export function buildSavingsContext(summary?: SavingsGoalsSummary): CapaQuoteContext {
  if (!summary) return {};
  const goal = summary.goals.find(g => !g.isDefault && g.status === "active" && g.targetAmount);
  return {
    hasPiggyGoals: summary.totalSaved > 0 || summary.goals.some(g => !g.isDefault && g.status !== "archived"),
    totalSaved: summary.totalSaved,
    activeGoal: goal?.targetAmount ? {
      name: goal.title,
      progressPercent: Math.floor(goal.savedAmount * 100 / goal.targetAmount),
      remainingToTarget: Math.max(0, goal.targetAmount - goal.savedAmount),
    } : null,
  };
}
