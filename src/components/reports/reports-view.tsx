"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from "lucide-react";
import { IslandShell } from "@/components/ui/island-shell";
import { IslandCard } from "@/components/ui/island-card";
import { MoneyText } from "@/components/ui/money-text";
import { CategoryPieChart } from "@/components/reports/category-pie-chart";
import { WeeklyBeanstalkChart } from "@/components/reports/weekly-beanstalk-chart";
import { WelcomeScreen } from "@/components/onboarding/welcome-screen";
import { ExportBackupCard } from "@/components/settings/export-backup-card";
import { useIslandApp, useResource } from "@/components/providers/island-app-provider";
import {
  getCurrentMonth,
  isWeekStartDay,
  shiftMonth,
  shiftWeek,
} from "@/lib/dates";
import {
  formatApiErrorMessage,
  formatDateShort,
  formatMonthLabel,
  getAppMessages,
  translateCategoryName,
} from "@/lib/i18n";
import { formatVnd } from "@/lib/money";
import type { MonthlyReport, WeeklyReport } from "@/lib/analytics";

export function ReportsView({
  embedded = false,
  active = true,
  onOpenCategoryInWeekly,
}: {
  embedded?: boolean;
  active?: boolean;
  onOpenCategoryInWeekly?: (categoryId: string, weekStart?: string) => void;
} = {}) {
  const {
    me,
    loadingMe,
    revokedNotice,
    onAuthenticated,
    locale,
    weekStartDay,
    currentWeekStart,
  } = useIslandApp();

  const t = getAppMessages(locale).reports;

  const [tab, setTab] = useState<"monthly" | "weekly">("monthly");
  const [month, setMonth] = useState(getCurrentMonth());
  const [weekStart, setWeekStart] = useState(currentWeekStart);
  const prevWeekStartDayRef = useRef(weekStartDay);
  const prevCurrentWeekRef = useRef(currentWeekStart);

  useEffect(() => {
    if (prevWeekStartDayRef.current !== weekStartDay) {
      prevWeekStartDayRef.current = weekStartDay;
      prevCurrentWeekRef.current = currentWeekStart;
      setWeekStart(currentWeekStart);
      rememberWeek(undefined);
      return;
    }
    if (prevCurrentWeekRef.current !== currentWeekStart) {
      setWeekStart((w) => (w === prevCurrentWeekRef.current ? currentWeekStart : w));
      prevCurrentWeekRef.current = currentWeekStart;
    }
  }, [weekStartDay, currentWeekStart]);

  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const failed = (err: unknown) => setErrorBanner(formatApiErrorMessage(err, locale, t.loadFailed));
  const monthData = useResource<MonthlyReport>("report:monthly:" + month, active && tab === "monthly", failed);
  const weekAligned = isWeekStartDay(weekStart, weekStartDay);
  const weekData = useResource<WeeklyReport>("report:weekly:" + weekStart, active && tab === "weekly" && weekAligned, failed);
  const [lastMonth, rememberMonth] = useState(monthData);
  const [lastWeek, rememberWeek] = useState(weekData);
  useEffect(() => rememberMonth((last) => me ? monthData ?? last : undefined), [monthData, me]);
  useEffect(() => rememberWeek((last) => me ? weekData ?? last : undefined), [weekData, me]);
  useEffect(() => setErrorBanner(null), [tab, month, weekStart, active, monthData, weekData]);
  const monthly = monthData ?? lastMonth;
  const weekly = weekData ?? lastWeek;

  const monthlyBambooSeries = useMemo(
    () =>
      (monthly?.weeklySeries ?? []).map((bucket) => {
        const rangeText =
          bucket.startDate === bucket.endDate
            ? formatDateShort(bucket.startDate, locale)
            : `${formatDateShort(bucket.startDate, locale)} – ${formatDateShort(bucket.endDate, locale)}`;
        return {
          date: bucket.startDate,
          label: locale === "vi" ? `Tuần ${bucket.weekIndex}` : `Week ${bucket.weekIndex}`,
          detailLabel:
            locale === "vi"
              ? `Tuần ${bucket.weekIndex} (${rangeText})`
              : `Week ${bucket.weekIndex} (${rangeText})`,
          income: bucket.income,
          expense: bucket.expense,
        };
      }),
    [monthly?.weeklySeries, locale]
  );

  if (loadingMe) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
        <IslandCard className="w-full text-center">
          <p className="font-display text-lg font-extrabold">{t.loading}</p>
        </IslandCard>
      </main>
    );
  }

  if (!me) {
    return <WelcomeScreen revokedNotice={revokedNotice} onAuthenticated={onAuthenticated} />;
  }

  const content = (
    <>
      <div className="space-y-4">
        <IslandCard padding="md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-display text-2xl font-extrabold text-island-bark">
              {t.title}
            </h1>
            <div className="grid grid-cols-2 gap-1.5 rounded-full border-2 border-island-border bg-island-sand p-1">
              <button
                type="button"
                onClick={() => setTab("monthly")}
                className={`min-h-[36px] cursor-pointer rounded-full px-3.5 text-sm font-bold ${
                  tab === "monthly"
                    ? "bg-island-card text-island-bark shadow-[0_2px_0_var(--island-border)]"
                    : "text-island-bark-muted"
                }`}
              >
                {t.monthlyTab}
              </button>
              <button
                type="button"
                onClick={() => setTab("weekly")}
                className={`min-h-[36px] cursor-pointer rounded-full px-3.5 text-sm font-bold ${
                  tab === "weekly"
                    ? "bg-island-card text-island-bark shadow-[0_2px_0_var(--island-border)]"
                    : "text-island-bark-muted"
                }`}
              >
                {t.weeklyTab}
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-[18px] border-2 border-island-border bg-island-sand/70 px-3 py-2">
            <button
              type="button"
              onClick={() =>
                tab === "monthly"
                  ? setMonth((m) => shiftMonth(m, -1))
                  : setWeekStart((w) => shiftWeek(w, -1, weekStartDay))
              }
              aria-label={t.prevPeriodAria}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-island-card text-island-bark hover:bg-island-cream"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span className="font-display text-lg font-extrabold text-island-bark">
              {tab === "monthly"
                ? formatMonthLabel(monthly?.month ?? month, locale)
                : weekly
                  ? `${formatDateShort(weekly.weekStart, locale)} – ${formatDateShort(weekly.weekEnd, locale)}`
                  : weekStart}
            </span>
            <button
              type="button"
              onClick={() =>
                tab === "monthly"
                  ? setMonth((m) => shiftMonth(m, 1))
                  : setWeekStart((w) => shiftWeek(w, 1, weekStartDay))
              }
              aria-label={t.nextPeriodAria}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-island-card text-island-bark hover:bg-island-cream"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </IslandCard>

        {errorBanner ? (
          <IslandCard variant="honey" padding="sm">
            <p className="text-sm font-bold text-island-bark">{errorBanner}</p>
          </IslandCard>
        ) : null}

        {tab === "monthly" && monthly ? (
          <>
            <div className="grid grid-cols-3 gap-2.5">
              <IslandCard padding="sm">
                <p className="text-xs font-bold text-island-leaf-deep">{t.totalIncome}</p>
                <p className="mt-1 truncate text-base sm:text-lg">
                  <MoneyText amount={monthly.totalIncome} tone="income" />
                </p>
              </IslandCard>
              <IslandCard padding="sm">
                <p className="text-xs font-bold text-island-coral">{t.totalExpense}</p>
                <p className="mt-1 truncate text-base sm:text-lg">
                  <MoneyText amount={monthly.totalExpense} tone="expense" />
                </p>
              </IslandCard>
              <IslandCard padding="sm">
                <p className="text-xs font-bold text-island-bark-muted">{t.netCashflow}</p>
                <p className="mt-1 truncate text-base sm:text-lg">
                  <MoneyText amount={monthly.netCashflow} signed tone="auto" />
                </p>
              </IslandCard>
            </div>

            <IslandCard variant="honey" padding="md">
              <h2 className="font-display text-lg font-extrabold text-island-bark">
                {t.comparedTo(formatMonthLabel(monthly.previousMonth, locale))}
              </h2>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-[18px] border-2 border-island-border bg-island-card p-3.5">
                  <p className="text-xs font-bold text-island-bark-muted">{t.thisMonthExpense}</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <MoneyText
                      amount={monthly.comparison.expenseDelta}
                      signed
                      tone={monthly.comparison.expenseDelta > 0 ? "expense" : "income"}
                      className="text-xl"
                    />
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                        monthly.comparison.expenseDeltaPercent === null
                          ? "bg-island-sand text-island-bark"
                          : monthly.comparison.expenseDelta > 0
                            ? "bg-island-coral-soft text-island-coral"
                            : "bg-island-leaf-soft text-island-leaf-ink"
                      }`}
                    >
                      {monthly.comparison.expenseDeltaPercent === null ? (
                        t.newBadge
                      ) : (
                        <>
                          {monthly.comparison.expenseDelta > 0 ? (
                            <TrendingUp className="h-3.5 w-3.5" />
                          ) : (
                            <TrendingDown className="h-3.5 w-3.5" />
                          )}
                          {monthly.comparison.expenseDeltaPercent > 0 ? "+" : ""}
                          {monthly.comparison.expenseDeltaPercent}%
                        </>
                      )}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-island-bark-muted">
                    {t.lastMonthPrefix} {formatVnd(monthly.comparison.previousExpense)}
                  </p>
                </div>

                <div className="rounded-[18px] border-2 border-island-border bg-island-card p-3.5">
                  <p className="text-xs font-bold text-island-bark-muted">{t.thisMonthFixed}</p>
                  <p className="mt-1 text-base font-bold text-island-bark">
                    {t.paidLabel}{" "}
                    <MoneyText amount={monthly.fixedBills.paidTotal} tone="income" />
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-island-bark-muted">
                    {t.pendingLine(
                      formatVnd(monthly.fixedBills.pendingTotal),
                      monthly.fixedBills.pendingCount
                    )}
                  </p>
                </div>
              </div>

              {monthly.comparison.categoryDeltas.length > 0 ? (
                <div className="mt-3 rounded-[18px] border-2 border-island-border bg-island-card p-3.5">
                  <p className="mb-2 text-xs font-bold text-island-bark-muted">
                    {t.categoryDeltaHeading}
                  </p>
                  <ul className="space-y-1.5 text-sm">
                    {monthly.comparison.categoryDeltas.slice(0, 5).map((d) => (
                      <li key={d.categoryId} className="flex items-center justify-between gap-2">
                        <span className="truncate font-bold text-island-bark">
                          {translateCategoryName(d.name, locale, d.isDefault)}
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          <MoneyText
                            amount={d.delta}
                            signed
                            tone={d.delta > 0 ? "expense" : "income"}
                            className="text-sm"
                          />
                          <span className="text-xs font-bold text-island-bark-muted">
                            {d.deltaPercent === null
                              ? `(${t.newBadge})`
                              : `(${d.deltaPercent > 0 ? "+" : ""}${d.deltaPercent}%)`}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </IslandCard>

            {monthlyBambooSeries.length > 0 ? (
              <IslandCard padding="md">
                <h2 className="mb-2 font-display text-lg font-extrabold text-island-bark">
                  {locale === "vi"
                    ? `Thu chi theo tuần — ${formatMonthLabel(monthly.month, locale)}`
                    : `Weekly cashflow — ${formatMonthLabel(monthly.month, locale)}`}
                </h2>
                <WeeklyBeanstalkChart
                  dailySeries={monthlyBambooSeries}
                  locale={locale}
                  rawLabel
                  avgLabel={locale === "vi" ? "TB/tuần:" : "Weekly avg:"}
                  ariaLabel={
                    locale === "vi"
                      ? `Biểu đồ thu chi theo tuần ${formatMonthLabel(monthly.month, locale)}`
                      : `Weekly income and expense chart for ${formatMonthLabel(monthly.month, locale)}`
                  }
                />
              </IslandCard>
            ) : null}

            <IslandCard padding="md">
              <h2 className="mb-3 font-display text-lg font-extrabold text-island-bark">
                {t.expenseStructure(formatMonthLabel(monthly.month, locale))}
              </h2>
              <CategoryPieChart
                items={monthly.expenseByCategory}
                onInspectCategory={
                  onOpenCategoryInWeekly
                    ? (categoryId) => onOpenCategoryInWeekly(categoryId)
                    : undefined
                }
              />
            </IslandCard>
          </>
        ) : null}

        {tab === "weekly" && weekly ? (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <IslandCard padding="sm">
                <p className="text-xs font-bold text-island-bark-muted">{t.opening}</p>
                <p className="mt-1 text-base"><MoneyText amount={weekly.openingAmount} /></p>
              </IslandCard>
              <IslandCard padding="sm">
                <p className="text-xs font-bold text-island-leaf-deep">{t.extraIncome}</p>
                <p className="mt-1 text-base"><MoneyText amount={weekly.totalIncome} tone="income" /></p>
              </IslandCard>
              <IslandCard padding="sm">
                <p className="text-xs font-bold text-island-coral">{t.totalExpense}</p>
                <p className="mt-1 text-base"><MoneyText amount={weekly.totalExpense} tone="expense" /></p>
              </IslandCard>
              <IslandCard padding="sm">
                <p className="text-xs font-bold text-island-bark-muted">{t.remaining}</p>
                <p className="mt-1 text-base"><MoneyText amount={weekly.endingBalance} tone="auto" /></p>
              </IslandCard>
            </div>

            <IslandCard padding="md">
              <h2 className="mb-2 font-display text-lg font-extrabold text-island-bark">
                {t.weekly7Days}
              </h2>
              <WeeklyBeanstalkChart dailySeries={weekly.dailySeries} locale={locale} />
            </IslandCard>

            <IslandCard padding="md">
              <h2 className="mb-3 font-display text-lg font-extrabold text-island-bark">
                {t.weeklyByCategory}
              </h2>
              <CategoryPieChart
                items={weekly.expenseByCategory}
                onInspectCategory={
                  onOpenCategoryInWeekly
                    ? (categoryId) => onOpenCategoryInWeekly(categoryId, weekly.weekStart)
                    : undefined
                }
              />
            </IslandCard>
          </>
        ) : null}

        <ExportBackupCard defaultMonth={month} />
      </div>
    </>
  );
  return embedded ? content : <IslandShell displayName={me.ledger.displayName}>{content}</IslandShell>;
}
