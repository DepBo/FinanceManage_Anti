"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp } from "lucide-react";
import { IslandShell } from "@/components/ui/island-shell";
import { IslandCard } from "@/components/ui/island-card";
import { MoneyText } from "@/components/ui/money-text";
import { CategoryIcon } from "@/components/ui/category-icon";
import { WelcomeScreen } from "@/components/onboarding/welcome-screen";
import { ExportBackupCard } from "@/components/settings/export-backup-card";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import {
  formatDateShortVi,
  formatMonthVi,
  getCurrentMonth,
  getTodayDate,
  getWeekStartMonday,
  shiftMonth,
  shiftWeek,
} from "@/lib/dates";
import { formatVnd } from "@/lib/money";
import type { CategoryBreakdownItem, MonthlyReport, WeeklyReport } from "@/lib/analytics";

function CategoryBars({ items }: { items: CategoryBreakdownItem[] }) {
  if (items.length === 0) {
    return (
      <p className="py-4 text-center text-sm font-semibold text-island-bark-muted">
        Chưa có khoản chi nào trong kỳ này.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.categoryId} className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-sm">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: item.color }}
              >
                <CategoryIcon name={item.icon} className="h-3.5 w-3.5" />
              </span>
              <span className="truncate font-bold text-island-bark">{item.name}</span>
              <span className="text-xs font-bold text-island-bark-muted">
                ({item.sharePercent}%)
              </span>
            </div>
            <MoneyText amount={item.total} className="shrink-0 text-sm" />
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-island-sand">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.max(4, item.sharePercent)}%`,
                backgroundColor: item.color,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ReportsView() {
  const {
    me,
    loadingMe,
    revokedNotice,
    onAuthenticated,
    clearSession,
    getCached,
    setCached,
  } = useIslandApp();

  const [tab, setTab] = useState<"monthly" | "weekly">("monthly");
  const [month, setMonth] = useState(getCurrentMonth());
  const [weekStart, setWeekStart] = useState(getWeekStartMonday(getTodayDate()));

  const [monthly, setMonthly] = useState<MonthlyReport | null>(
    () => getCached<MonthlyReport>(`report:monthly:${getCurrentMonth()}`) ?? null
  );
  const [weekly, setWeekly] = useState<WeeklyReport | null>(
    () => getCached<WeeklyReport>(`report:weekly:${getWeekStartMonday(getTodayDate())}`) ?? null
  );
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setErrorBanner(null);
    try {
      if (tab === "monthly") {
        const key = `report:monthly:${month}`;
        const cached = getCached<MonthlyReport>(key);
        if (cached) setMonthly(cached);
        const res = await apiFetch<MonthlyReport>(`/api/v1/reports/monthly?month=${month}`);
        setCached(key, res);
        setMonthly(res);
      } else {
        const key = `report:weekly:${weekStart}`;
        const cached = getCached<WeeklyReport>(key);
        if (cached) setWeekly(cached);
        const res = await apiFetch<WeeklyReport>(`/api/v1/reports/weekly?weekStart=${weekStart}`);
        setCached(key, res);
        setWeekly(res);
      }
    } catch (err) {
      if (err instanceof ClientApiError && err.status === 401) {
        clearSession(err.code === "SESSION_REVOKED" ? err.message : null);
      } else {
        setErrorBanner(err instanceof ClientApiError ? err.message : "Không thể tải báo cáo.");
      }
    }
  }, [tab, month, weekStart, getCached, setCached, clearSession]);

  useEffect(() => {
    if (me) loadData();
  }, [me, loadData]);

  if (loadingMe) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
        <IslandCard className="w-full text-center">
          <p className="font-display text-lg font-extrabold">Đang tải thống kê...</p>
        </IslandCard>
      </main>
    );
  }

  if (!me) {
    return <WelcomeScreen revokedNotice={revokedNotice} onAuthenticated={onAuthenticated} />;
  }

  const maxDailyExpense =
    weekly?.dailySeries.reduce((m, d) => Math.max(m, d.expense), 0) ?? 0;

  return (
    <IslandShell displayName={me.ledger.displayName}>
      <div className="space-y-4">
        <IslandCard padding="md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-display text-2xl font-extrabold text-island-bark">
              Tổng kết & Thống kê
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
                Theo tháng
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
                Theo tuần
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-[18px] border-2 border-island-border bg-island-sand/70 px-3 py-2">
            <button
              type="button"
              onClick={() =>
                tab === "monthly"
                  ? setMonth((m) => shiftMonth(m, -1))
                  : setWeekStart((w) => shiftWeek(w, -1))
              }
              aria-label="Kỳ trước"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-island-card text-island-bark hover:bg-island-cream"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span className="font-display text-lg font-extrabold text-island-bark">
              {tab === "monthly"
                ? formatMonthVi(month)
                : weekly
                  ? `${formatDateShortVi(weekly.weekStart)} – ${formatDateShortVi(weekly.weekEnd)}`
                  : weekStart}
            </span>
            <button
              type="button"
              onClick={() =>
                tab === "monthly"
                  ? setMonth((m) => shiftMonth(m, 1))
                  : setWeekStart((w) => shiftWeek(w, 1))
              }
              aria-label="Kỳ sau"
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
                <p className="text-xs font-bold text-island-leaf-deep">Tổng thu</p>
                <p className="mt-1 truncate text-base sm:text-lg">
                  <MoneyText amount={monthly.totalIncome} tone="income" />
                </p>
              </IslandCard>
              <IslandCard padding="sm">
                <p className="text-xs font-bold text-island-coral">Tổng chi</p>
                <p className="mt-1 truncate text-base sm:text-lg">
                  <MoneyText amount={monthly.totalExpense} tone="expense" />
                </p>
              </IslandCard>
              <IslandCard padding="sm">
                <p className="text-xs font-bold text-island-bark-muted">Chênh lệch</p>
                <p className="mt-1 truncate text-base sm:text-lg">
                  <MoneyText amount={monthly.netCashflow} signed tone="auto" />
                </p>
              </IslandCard>
            </div>

            <IslandCard variant="honey" padding="md">
              <h2 className="font-display text-lg font-extrabold text-island-bark">
                So với {formatMonthVi(monthly.previousMonth)}
              </h2>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-[18px] border-2 border-island-border bg-island-card p-3.5">
                  <p className="text-xs font-bold text-island-bark-muted">Chi tiêu tháng này</p>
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
                            ? "bg-[#FDECE9] text-island-coral-deep"
                            : "bg-[#E7F5EC] text-island-leaf-deep"
                      }`}
                    >
                      {monthly.comparison.expenseDeltaPercent === null ? (
                        "Mới"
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
                    Tháng trước: {formatVnd(monthly.comparison.previousExpense)}
                  </p>
                </div>

                <div className="rounded-[18px] border-2 border-island-border bg-island-card p-3.5">
                  <p className="text-xs font-bold text-island-bark-muted">Khoản cố định tháng này</p>
                  <p className="mt-1 text-base font-bold text-island-bark">
                    Đã đóng:{" "}
                    <MoneyText amount={monthly.fixedBills.paidTotal} tone="income" />
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-island-bark-muted">
                    Còn chờ đóng: {formatVnd(monthly.fixedBills.pendingTotal)} (
                    {monthly.fixedBills.pendingCount} khoản)
                  </p>
                </div>
              </div>

              {monthly.comparison.categoryDeltas.length > 0 ? (
                <div className="mt-3 rounded-[18px] border-2 border-island-border bg-island-card p-3.5">
                  <p className="mb-2 text-xs font-bold text-island-bark-muted">
                    Biến động theo danh mục so với tháng trước
                  </p>
                  <ul className="space-y-1.5 text-sm">
                    {monthly.comparison.categoryDeltas.slice(0, 5).map((d) => (
                      <li key={d.categoryId} className="flex items-center justify-between gap-2">
                        <span className="truncate font-bold text-island-bark">{d.name}</span>
                        <span className="flex shrink-0 items-center gap-2">
                          <MoneyText
                            amount={d.delta}
                            signed
                            tone={d.delta > 0 ? "expense" : "income"}
                            className="text-sm"
                          />
                          <span className="text-xs font-bold text-island-bark-muted">
                            {d.deltaPercent === null
                              ? "(Mới)"
                              : `(${d.deltaPercent > 0 ? "+" : ""}${d.deltaPercent}%)`}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </IslandCard>

            <IslandCard padding="md">
              <h2 className="mb-3 font-display text-lg font-extrabold text-island-bark">
                Cơ cấu chi tiêu {formatMonthVi(month)}
              </h2>
              <CategoryBars items={monthly.expenseByCategory} />
            </IslandCard>
          </>
        ) : null}

        {tab === "weekly" && weekly ? (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <IslandCard padding="sm">
                <p className="text-xs font-bold text-island-bark-muted">Đầu tuần</p>
                <p className="mt-1 text-base"><MoneyText amount={weekly.openingAmount} /></p>
              </IslandCard>
              <IslandCard padding="sm">
                <p className="text-xs font-bold text-island-leaf-deep">Thu thêm</p>
                <p className="mt-1 text-base"><MoneyText amount={weekly.totalIncome} tone="income" /></p>
              </IslandCard>
              <IslandCard padding="sm">
                <p className="text-xs font-bold text-island-coral">Tổng chi</p>
                <p className="mt-1 text-base"><MoneyText amount={weekly.totalExpense} tone="expense" /></p>
              </IslandCard>
              <IslandCard padding="sm">
                <p className="text-xs font-bold text-island-bark-muted">Còn lại</p>
                <p className="mt-1 text-base"><MoneyText amount={weekly.endingBalance} tone="auto" /></p>
              </IslandCard>
            </div>

            <IslandCard padding="md">
              <h2 className="mb-4 font-display text-lg font-extrabold text-island-bark">
                Chi tiêu 7 ngày trong tuần
              </h2>
              <div className="grid h-40 grid-cols-7 items-end gap-2">
                {weekly.dailySeries.map((day) => {
                  const pct =
                    maxDailyExpense > 0
                      ? Math.max(day.expense > 0 ? 10 : 0, Math.round((day.expense / maxDailyExpense) * 100))
                      : 0;
                  return (
                    <div key={day.date} className="flex h-full flex-col items-center justify-end gap-1.5">
                      <div className="flex w-full flex-1 items-end justify-center">
                        <div
                          title={`${day.label} (${formatDateShortVi(day.date)}): ${formatVnd(day.expense)}`}
                          className="w-full max-w-[32px] rounded-t-xl border-2 border-island-coral-deep bg-island-coral transition-all"
                          style={{ height: `${pct}%`, minHeight: day.expense > 0 ? "10px" : "0px" }}
                        />
                      </div>
                      <span className="text-xs font-extrabold text-island-bark-muted">
                        {day.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </IslandCard>

            <IslandCard padding="md">
              <h2 className="mb-3 font-display text-lg font-extrabold text-island-bark">
                Chi theo danh mục trong tuần
              </h2>
              <CategoryBars items={weekly.expenseByCategory} />
            </IslandCard>
          </>
        ) : null}

        <ExportBackupCard defaultMonth={month} />
      </div>
    </IslandShell>
  );
}
