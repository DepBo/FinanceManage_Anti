"use client";

import { useState } from "react";
import { ArrowRight, Coins, Pencil, PiggyBank, Plus, Trash2 } from "lucide-react";
import { IslandCard } from "@/components/ui/island-card";
import { CategoryIcon } from "@/components/ui/category-icon";
import {
  SavingsGoalFormModal,
  SavingsTransferModal,
} from "@/components/savings/savings-goal-modals";
import {
  useIslandApp,
  useResource,
} from "@/components/providers/island-app-provider";
import { apiFetch } from "@/lib/client-api";
import { getWeekStartForDate, shiftWeek } from "@/lib/dates";
import { formatApiErrorMessage, getAppMessages } from "@/lib/i18n";
import { formatVnd } from "@/lib/money";
import type { SavingsGoalItem, SavingsGoalsSummary } from "@/lib/savings-goals";
import type { WeekTransactionItem } from "@/lib/weeks";

interface SavingsSummaryCardProps {
  active: boolean;
  onOpenSavingsTab?: () => void;
}

export function SavingsSummaryCard({
  active,
  onOpenSavingsTab,
}: SavingsSummaryCardProps) {
  const {
    locale,
    today,
    weekStartDay,
    setCached,
    invalidatePrefix,
    ensureCurrentWeekSummary,
  } = useIslandApp();
  const s = getAppMessages(locale).savings;

  const summary = useResource<SavingsGoalsSummary>("savingsGoals", active);
  const [formOpen, setFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoalItem | null>(null);
  const [depositGoal, setDepositGoal] = useState<SavingsGoalItem | null>(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const allGoals = summary?.goals ?? [];
  const activeGoals = allGoals.filter((g) => g.status === "active");
  // Show all active custom goals (scrollable when > 3), fallback to default piggy bank
  const targetedGoals = activeGoals.filter((g) => !g.isDefault);
  const previewGoals = targetedGoals.length > 0 ? targetedGoals : activeGoals;

  function handleTransferCompleted(tx: WeekTransactionItem, next: SavingsGoalsSummary) {
    setCached("savingsGoals", next);
    const targetWeek = getWeekStartForDate(tx.occurredOn, weekStartDay);
    invalidatePrefix("week:" + targetWeek);
    invalidatePrefix("week:" + shiftWeek(targetWeek, 1, weekStartDay));
    invalidatePrefix("week:" + shiftWeek(targetWeek, 2, weekStartDay));
    invalidatePrefix("report:");
    ensureCurrentWeekSummary();
  }

  async function handleArchive(goal: SavingsGoalItem) {
    if (goal.isDefault || archivingId) return;
    const warning =
      goal.savedAmount > 0 ? "\n" + s.archiveBalanceWarning(formatVnd(goal.savedAmount)) : "";
    if (!window.confirm(s.archiveConfirm(goal.title) + warning)) return;
    setArchivingId(goal.id);
    setErrorBanner(null);
    try {
      const res = await apiFetch<{ id: string; summary: SavingsGoalsSummary }>(
        `/api/v1/savings-goals/${goal.id}`,
        { method: "DELETE" }
      );
      setCached("savingsGoals", res.summary);
    } catch (err) {
      setErrorBanner(formatApiErrorMessage(err, locale, s.archiveFailed));
    } finally {
      setArchivingId(null);
    }
  }

  return (
    <>
      <IslandCard padding="md">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#E6B84C] bg-[#FFF8E6] text-[#C68616] dark:border-[#6B5326] dark:bg-[#3A2E19] dark:text-[#F4CE7C]">
              <PiggyBank className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-base font-extrabold leading-tight text-island-bark">
                {s.summaryTitle}
              </h2>
              <p className="tabular-money text-xs font-extrabold text-island-bark-muted">
                {s.totalSavedLabel}:{" "}
                <span className="text-island-bark">{formatVnd(summary?.totalSaved ?? 0)}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingGoal(null);
                setFormOpen(true);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-xs font-extrabold text-[#855607] hover:bg-island-sand dark:text-[#F4CE7C]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{s.createShortBtn}</span>
            </button>
            {onOpenSavingsTab ? (
              <button
                type="button"
                onClick={onOpenSavingsTab}
                className="inline-flex cursor-pointer items-center gap-0.5 rounded-full bg-island-sand px-2.5 py-1 text-xs font-extrabold text-island-bark hover:brightness-95"
              >
                <span>{s.viewAllBtn}</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            ) : null}
          </div>
        </div>

        {errorBanner ? (
          <p className="mt-2 rounded-xl border border-island-coral/40 bg-island-coral-soft px-3 py-1.5 text-xs font-bold text-island-coral">
            {errorBanner}
          </p>
        ) : null}

        <div
          className={`mt-3.5 space-y-3 ${
            previewGoals.length > 3
              ? "max-h-[316px] overflow-y-auto pr-1.5 [scrollbar-width:thin]"
              : ""
          }`}
        >
          {previewGoals.map((goal) => {
            const label = goal.isDefault ? s.defaultGoalTitle : goal.title;
            const pct = goal.progressPercent;
            return (
              <div
                key={goal.id}
                className="border-t border-island-border/60 pt-3 first:border-t-0 first:pt-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: goal.color }}
                    >
                      <CategoryIcon name={goal.icon} className="h-3.5 w-3.5" />
                    </span>
                    <p className="truncate text-sm font-extrabold text-island-bark">{label}</p>
                  </div>

                  {!goal.isDefault ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGoal(goal);
                          setFormOpen(true);
                        }}
                        aria-label={s.editBtn}
                        title={s.editBtn}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-card text-island-bark-muted hover:bg-island-sand hover:text-island-bark"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={archivingId !== null}
                        onClick={() => handleArchive(goal)}
                        aria-label={s.archiveBtn}
                        title={s.archiveBtn}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-card text-island-bark-muted hover:bg-island-coral-soft hover:text-island-coral disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ) : null}
                </div>

                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <p className="tabular-money text-xs font-bold text-island-bark-muted">
                    {formatVnd(goal.savedAmount)}
                    {goal.targetAmount !== null ? ` / ${formatVnd(goal.targetAmount)}` : ""}
                  </p>
                  <button
                    type="button"
                    onClick={() => setDepositGoal(goal)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border-2 border-island-border bg-island-card px-2.5 py-1 text-xs font-extrabold text-island-bark shadow-[0_2px_0_var(--island-border)] hover:bg-island-sand active:translate-y-[1px]"
                  >
                    <span>{s.depositShortBtn}</span>
                    <Coins className="h-3.5 w-3.5 text-[#D8961C]" />
                  </button>
                </div>

                {pct !== null ? (
                  <div className="mt-2 flex items-center gap-2.5">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-island-sand">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.max(0, pct))}%`,
                          backgroundColor: pct >= 100 ? "#4E9F68" : "#2DB6A3",
                        }}
                      />
                    </div>
                    <span className="tabular-money min-w-[34px] text-right text-xs font-extrabold text-island-bark-muted">
                      {pct}%
                    </span>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </IslandCard>

      <SavingsGoalFormModal
        open={formOpen}
        editingGoal={editingGoal}
        onClose={() => {
          setFormOpen(false);
          setEditingGoal(null);
        }}
        onSaved={(next) => {
          setCached("savingsGoals", next);
          setErrorBanner(null);
        }}
      />

      <SavingsTransferModal
        open={Boolean(depositGoal)}
        mode="deposit"
        goal={activeGoals.find((g) => g.id === depositGoal?.id) ?? null}
        defaultDate={today}
        onClose={() => setDepositGoal(null)}
        onCompleted={handleTransferCompleted}
      />
    </>
  );
}
