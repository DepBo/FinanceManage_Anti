"use client";

import { useState } from "react";
import {
  Archive,
  ArrowDownToLine,
  Coins,
  Pencil,
  PiggyBank,
  Plus,
  Sparkles,
  Trophy,
} from "lucide-react";
import { IslandShell } from "@/components/ui/island-shell";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { CategoryIcon } from "@/components/ui/category-icon";
import { WelcomeScreen } from "@/components/onboarding/welcome-screen";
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

export function SavingsGoalsView({
  embedded = false,
  active = true,
}: {
  embedded?: boolean;
  active?: boolean;
} = {}) {
  const {
    me,
    loadingMe,
    revokedNotice,
    onAuthenticated,
    locale,
    today,
    weekStartDay,
    setCached,
    invalidatePrefix,
    ensureCurrentWeekSummary,
  } = useIslandApp();

  const t = getAppMessages(locale);
  const s = t.savings;

  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoalItem | null>(null);
  const [transferModal, setTransferModal] = useState<{
    mode: "deposit" | "withdraw";
    goal: SavingsGoalItem;
  } | null>(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);

  const summary = useResource<SavingsGoalsSummary>("savingsGoals", active, (err) =>
    setErrorBanner(formatApiErrorMessage(err, locale, s.loadFailed))
  );

  function handleSummaryUpdated(next: SavingsGoalsSummary) {
    setCached("savingsGoals", next);
    setErrorBanner(null);
  }

  function handleTransferCompleted(tx: WeekTransactionItem, next: SavingsGoalsSummary) {
    setCached("savingsGoals", next);
    const targetWeek = getWeekStartForDate(tx.occurredOn, weekStartDay);
    invalidatePrefix("week:" + targetWeek);
    invalidatePrefix("week:" + shiftWeek(targetWeek, 1, weekStartDay));
    invalidatePrefix("week:" + shiftWeek(targetWeek, 2, weekStartDay));
    invalidatePrefix("report:");
    ensureCurrentWeekSummary();
    setErrorBanner(null);
  }

  async function handleArchive(goal: SavingsGoalItem) {
    if (goal.isDefault || archivingId) return;
    const warning = goal.savedAmount > 0 ? "\n" + s.archiveBalanceWarning(formatVnd(goal.savedAmount)) : "";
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

  if (loadingMe) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
        <IslandCard className="w-full text-center">
          <p className="font-display text-lg font-extrabold">{t.ledger.openingApp}</p>
        </IslandCard>
      </main>
    );
  }

  if (!me) {
    return <WelcomeScreen revokedNotice={revokedNotice} onAuthenticated={onAuthenticated} />;
  }

  const goals = summary?.goals ?? [];
  const defaultGoal = goals.find((g) => g.isDefault) ?? null;
  const customGoals = goals.filter((g) => !g.isDefault);
  const activeCustomCount = customGoals.filter((g) => g.status === "active").length;

  const content = (
    <>
      <div className="space-y-4">
        {/* Hero Total Saved Card */}
        <IslandCard variant="honey" padding="md">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 basis-64">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border-2 border-[#E6B84C] bg-[#FFFDF6] text-[#C68616] shadow-[0_2px_0_#E6B84C]">
                  <PiggyBank className="h-5 w-5" />
                </span>
                <div>
                  <h1 className="font-display text-2xl font-extrabold leading-tight text-island-bark">
                    {s.pageTitle}
                  </h1>
                  <p className="text-xs font-bold text-island-bark-muted">{s.pageSubtitle}</p>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-xs font-extrabold uppercase tracking-wide text-island-bark-muted">
                  {s.totalSavedLabel}
                </p>
                <p className="tabular-money font-display text-3xl font-extrabold text-island-bark sm:text-4xl">
                  {formatVnd(summary?.totalSaved ?? 0)}
                </p>
                {activeCustomCount > 0 ? (
                  <p className="mt-1 text-xs font-bold text-island-bark-muted">
                    {s.activeGoalsCount(activeCustomCount)}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {defaultGoal ? (
                <IslandButton
                  variant="sand"
                  size="md"
                  onClick={() => setTransferModal({ mode: "deposit", goal: defaultGoal })}
                >
                  <Coins className="h-4 w-4 text-[#C68616]" />
                  <span>{s.quickDepositBtn}</span>
                </IslandButton>
              ) : null}
              <IslandButton
                variant="leaf"
                size="md"
                onClick={() => {
                  setEditingGoal(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                <span>{s.newGoalBtn}</span>
              </IslandButton>
            </div>
          </div>
        </IslandCard>

        {errorBanner ? (
          <IslandCard variant="honey" padding="sm">
            <p className="text-sm font-bold text-island-coral">{errorBanner}</p>
          </IslandCard>
        ) : null}

        {/* Default General Piggy Bank (Free-form savings) */}
        {defaultGoal ? (
          <IslandCard padding="md">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                  style={{ backgroundColor: defaultGoal.color }}
                >
                  <CategoryIcon name={defaultGoal.icon} className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-extrabold text-island-bark">
                      {s.defaultGoalTitle}
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E6C88C] bg-[#FFF8E6] px-2 py-0.5 text-[11px] font-extrabold text-[#9A6512] dark:border-[#6B5326] dark:bg-[#3A2E19] dark:text-[#F4CE7C]">
                      <Sparkles className="h-3 w-3" />
                      {s.specialBadge}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-island-bark-muted">
                    {s.defaultGoalHint}
                  </p>
                  <p className="tabular-money mt-1 text-base font-extrabold text-island-bark">
                    {formatVnd(defaultGoal.savedAmount)}
                    <span className="ml-2 text-xs font-bold text-island-bark-muted">
                      ({s.txCount(defaultGoal.txCount)})
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <IslandButton
                  variant="honey"
                  size="sm"
                  onClick={() => setTransferModal({ mode: "deposit", goal: defaultGoal })}
                >
                  <Coins className="h-4 w-4" />
                  <span>{s.depositShortBtn}</span>
                </IslandButton>
                {defaultGoal.savedAmount > 0 ? (
                  <IslandButton
                    variant="sand"
                    size="sm"
                    onClick={() => setTransferModal({ mode: "withdraw", goal: defaultGoal })}
                  >
                    <ArrowDownToLine className="h-4 w-4" />
                    <span>{s.withdrawBtn}</span>
                  </IslandButton>
                ) : null}
              </div>
            </div>
          </IslandCard>
        ) : null}

        {/* Custom Savings Goals */}
        {customGoals.length === 0 ? (
          <IslandCard padding="md" className="text-center">
            <p className="font-display text-lg font-extrabold text-island-bark">
              {s.emptyGoalsTitle}
            </p>
            <p className="mt-1 text-sm font-semibold text-island-bark-muted">
              {s.emptyGoalsHint}
            </p>
            <div className="mt-4 flex justify-center">
              <IslandButton
                variant="leaf"
                size="md"
                onClick={() => {
                  setEditingGoal(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                <span>{s.newGoalBtn}</span>
              </IslandButton>
            </div>
          </IslandCard>
        ) : (
          <div className="space-y-3">
            {customGoals.map((goal) => {
              const pct = goal.progressPercent;
              const isCompleted = goal.status === "completed";
              const reachedTarget = pct !== null && pct >= 100;
              const remaining =
                goal.targetAmount !== null
                  ? Math.max(0, goal.targetAmount - goal.savedAmount)
                  : null;

              return (
                <IslandCard key={goal.id} padding="md">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 basis-56 items-start gap-3">
                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                        style={{ backgroundColor: goal.color }}
                      >
                        <CategoryIcon name={goal.icon} className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate font-display text-lg font-extrabold text-island-bark">
                            {goal.title}
                          </h3>
                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-island-leaf-soft px-2.5 py-0.5 text-[11px] font-extrabold text-island-leaf-ink">
                              <Trophy className="h-3 w-3" />
                              {s.completedBadge}
                            </span>
                          ) : reachedTarget ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-island-leaf-soft px-2.5 py-0.5 text-[11px] font-extrabold text-island-leaf-ink">
                              <Trophy className="h-3 w-3" />
                              {s.reachedTargetBadge}
                            </span>
                          ) : null}
                        </div>

                        <p className="tabular-money mt-0.5 text-sm font-extrabold text-island-bark">
                          {formatVnd(goal.savedAmount)}
                          {goal.targetAmount !== null ? (
                            <span className="font-bold text-island-bark-muted">
                              {" "}
                              / {formatVnd(goal.targetAmount)}
                            </span>
                          ) : (
                            <span className="ml-2 text-xs font-semibold text-island-bark-muted">
                              • {s.freeGoalHint}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {!isCompleted ? (
                        <IslandButton
                          variant="sand"
                          size="sm"
                          onClick={() => setTransferModal({ mode: "deposit", goal })}
                        >
                          <span>{s.depositShortBtn}</span>
                          <Coins className="h-4 w-4 text-[#C68616]" />
                        </IslandButton>
                      ) : null}
                      {goal.savedAmount > 0 ? (
                        <IslandButton
                          variant="sand"
                          size="sm"
                          onClick={() => setTransferModal({ mode: "withdraw", goal })}
                        >
                          <ArrowDownToLine className="h-3.5 w-3.5" />
                          <span>{s.withdrawBtn}</span>
                        </IslandButton>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGoal(goal);
                          setFormOpen(true);
                        }}
                        aria-label={s.editBtn}
                        title={s.editBtn}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-card text-island-bark-muted hover:bg-island-sand hover:text-island-bark"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={archivingId !== null}
                        onClick={() => handleArchive(goal)}
                        aria-label={s.archiveBtn}
                        title={s.archiveBtn}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-card text-island-bark-muted hover:bg-island-coral-soft hover:text-island-coral disabled:opacity-50"
                      >
                        <Archive className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar (for targeted goals) */}
                  {!isCompleted && pct !== null ? (
                    <div className="mt-3">
                      <div className="flex items-center gap-3">
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-island-sand">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.min(100, Math.max(0, pct))}%`,
                              backgroundColor: reachedTarget ? "#4E9F68" : "#2DB6A3",
                            }}
                          />
                        </div>
                        <span className="tabular-money min-w-[38px] text-right text-xs font-extrabold text-island-bark-muted">
                          {pct}%
                        </span>
                      </div>
                      {remaining !== null && remaining > 0 ? (
                        <p className="mt-1 text-xs font-semibold text-island-bark-muted">
                          {s.remainingToGoal(formatVnd(remaining))}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </IslandCard>
              );
            })}
          </div>
        )}
      </div>

      <SavingsGoalFormModal
        open={formOpen}
        editingGoal={editingGoal}
        onClose={() => setFormOpen(false)}
        onSaved={handleSummaryUpdated}
      />

      <SavingsTransferModal
        open={Boolean(transferModal)}
        mode={transferModal?.mode ?? "deposit"}
        goal={goals.find((g) => g.id === transferModal?.goal.id) ?? null}
        defaultDate={today}
        onClose={() => setTransferModal(null)}
        onCompleted={handleTransferCompleted}
      />
    </>
  );

  if (embedded) return content;
  return <IslandShell displayName={me.ledger.displayName}>{content}</IslandShell>;
}
