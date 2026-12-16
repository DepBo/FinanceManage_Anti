"use client";

import type { ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { MoneyText } from "@/components/ui/money-text";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { formatDateShort, formatWeekSpanLabel, getAppMessages } from "@/lib/i18n";
import { formatVnd } from "@/lib/money";
import type { WeekSummary } from "@/lib/weeks";

interface WeekBalanceHeroProps {
  summary: WeekSummary;
  isCurrentWeek: boolean;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onJumpToday: () => void;
  onEditOpening: () => void;
  onQuickAddExpense: () => void;
  onQuickAddIncome: () => void;
  footer?: ReactNode;
}

export function WeekBalanceHero({
  summary,
  isCurrentWeek,
  onPrevWeek,
  onNextWeek,
  onJumpToday,
  onEditOpening,
  onQuickAddExpense,
  onQuickAddIncome,
  footer,
}: WeekBalanceHeroProps) {
  const { locale, weekStartDay } = useIslandApp();
  const t = getAppMessages(locale).ledger;

  const totalAvailable = summary.openingAmount + summary.totalIncome;
  const spendRatio =
    totalAvailable > 0
      ? Math.min(100, Math.round((summary.totalExpense / totalAvailable) * 100))
      : summary.totalExpense > 0
        ? 100
        : 0;
  const isOverBudget = summary.currentBalance < 0;

  return (
    <IslandCard variant="paper" padding="lg" className="relative overflow-hidden">
      {/* Week switcher */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onPrevWeek}
          aria-label={t.prevWeekAria}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-sand text-island-bark hover:brightness-95"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-2">
            <span className="font-display text-lg font-extrabold text-island-bark">
              {formatDateShort(summary.weekStart, locale)} – {formatDateShort(summary.weekEnd, locale)}
            </span>
            {isCurrentWeek ? (
              <span className="rounded-full bg-island-leaf-soft px-2.5 py-0.5 text-xs font-extrabold text-island-leaf">
                {t.thisWeekBadge}
              </span>
            ) : (
              <button
                type="button"
                onClick={onJumpToday}
                className="cursor-pointer rounded-full bg-island-sand px-2.5 py-0.5 text-xs font-extrabold text-island-sky hover:underline"
              >
                {t.jumpThisWeek}
              </button>
            )}
          </div>
          <span className="text-xs font-semibold text-island-bark-muted">
            {formatWeekSpanLabel(weekStartDay, locale)}
          </span>
        </div>

        <button
          type="button"
          onClick={onNextWeek}
          aria-label={t.nextWeekAria}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-sand text-island-bark hover:brightness-95"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Prompt if opening balance hasn't been set yet */}
      {!summary.hasOpeningBudget ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border-2 border-island-honey-soft-border bg-island-honey-soft px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 shrink-0 text-island-honey-ink" />
            <div className="text-sm font-bold text-island-bark">
              {t.noOpeningPrompt}
              {summary.suggestedCarryOver ? (
                <span className="block text-xs font-semibold text-island-bark-muted">
                  {t.prevWeekCarryOver(formatVnd(summary.suggestedCarryOver))}
                </span>
              ) : null}
            </div>
          </div>
          <IslandButton variant="honey" size="sm" onClick={onEditOpening}>
            {t.enterNowBtn}
          </IslandButton>
        </div>
      ) : null}

      {/* Main Balance Display */}
      <div className="rounded-[22px] border-2 border-island-border bg-island-sand/70 p-4 text-center">
        <p className="text-sm font-bold text-island-bark-muted">{t.remainingBalanceLabel}</p>
        <p className="mt-1">
          <MoneyText
            amount={summary.currentBalance}
            tone={isOverBudget ? "expense" : "default"}
            className="text-4xl tracking-tight sm:text-[42px]"
          />
        </p>

        {/* Spending Progress Bar */}
        <div className="mt-3">
          <div className="h-3.5 w-full overflow-hidden rounded-full border-2 border-island-border bg-island-card">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isOverBudget
                  ? "bg-island-coral"
                  : spendRatio >= 80
                    ? "bg-island-honey"
                    : "bg-island-leaf"
              }`}
              style={{ width: `${spendRatio}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs font-bold text-island-bark-muted">
            <span>{t.spentPercentText(spendRatio)}</span>
            {isOverBudget ? (
              <span className="text-island-coral">
                {t.overBudgetText(formatVnd(Math.abs(summary.currentBalance)))}
              </span>
            ) : (
              <span>{t.totalFundsText(formatVnd(totalAvailable))}</span>
            )}
          </div>
        </div>
      </div>

      {/* 3 Mini Metric Chips */}
      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={onEditOpening}
          className="cursor-pointer rounded-[18px] border-2 border-island-border bg-island-card p-3 text-left transition-colors hover:border-island-sky hover:bg-island-sky/10"
        >
          <div className="flex items-center justify-between text-xs font-bold text-island-bark-muted">
            <span>{t.openingChip}</span>
            <Pencil className="h-3.5 w-3.5 text-island-sky-deep" />
          </div>
          <div className="mt-1 truncate text-base">
            <MoneyText amount={summary.openingAmount} />
          </div>
        </button>

        <div className="rounded-[18px] border-2 border-island-border bg-island-card p-3">
          <div className="flex items-center gap-1 text-xs font-bold text-island-leaf-deep">
            <ArrowDownLeft className="h-3.5 w-3.5" />
            <span>{t.incomeChip}</span>
          </div>
          <div className="mt-1 truncate text-base">
            <MoneyText amount={summary.totalIncome} tone="income" />
          </div>
        </div>

        <div className="rounded-[18px] border-2 border-island-border bg-island-card p-3">
          <div className="flex items-center gap-1 text-xs font-bold text-island-coral">
            <ArrowUpRight className="h-3.5 w-3.5" />
            <span>{t.expenseChip}</span>
          </div>
          <div className="mt-1 truncate text-base">
            <MoneyText amount={summary.totalExpense} tone="expense" />
          </div>
        </div>
      </div>

      {/* Quick Action Buttons */}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <IslandButton variant="honey" size="lg" fullWidth onClick={onQuickAddExpense}>
          <TrendingDown className="h-5 w-5" />
          <span>{t.addExpenseBtn}</span>
        </IslandButton>
        <IslandButton variant="leaf" size="lg" fullWidth onClick={onQuickAddIncome}>
          <TrendingUp className="h-5 w-5" />
          <span>{t.addIncomeBtn}</span>
        </IslandButton>
      </div>

      {footer}
    </IslandCard>
  );
}
