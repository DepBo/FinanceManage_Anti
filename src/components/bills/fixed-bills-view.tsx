"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  RotateCcw,
  SkipForward,
  Trash2,
} from "lucide-react";
import { IslandShell } from "@/components/ui/island-shell";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { MoneyText } from "@/components/ui/money-text";
import { CategoryIcon } from "@/components/ui/category-icon";
import { WelcomeScreen } from "@/components/onboarding/welcome-screen";
import { BillFormModal } from "@/components/bills/bill-form-modal";
import { useIslandApp, useResource } from "@/components/providers/island-app-provider";
import { apiFetch } from "@/lib/client-api";
import { emitCapaEvent } from "@/lib/capa-events";
import { getCurrentMonth, shiftMonth } from "@/lib/dates";
import {
  formatApiErrorMessage,
  formatDateShort,
  formatMonthLabel,
  getAppMessages,
  translateCategoryName,
} from "@/lib/i18n";
import type { CategoryOption } from "@/components/ledger/transaction-composer-modal";
import type { BillOccurrenceItem, MonthlyBillsPayload, RecurringBillItem } from "@/lib/bills";

interface BillsResponseWithCategories extends MonthlyBillsPayload {
  categories: CategoryOption[];
}

function recalcBillsSummary(
  prev: BillsResponseWithCategories,
  nextOccs: BillOccurrenceItem[]
): BillsResponseWithCategories {
  const paid = nextOccs.filter((o) => o.status === "paid");
  const pending = nextOccs.filter((o) => o.status === "pending");
  const skipped = nextOccs.filter((o) => o.status === "skipped");
  const paidTotal = paid.reduce((acc, o) => acc + o.amount, 0);
  const pendingTotal = pending.reduce((acc, o) => acc + o.amount, 0);
  return {
    ...prev,
    occurrences: nextOccs,
    summary: {
      totalPlanned: paidTotal + pendingTotal,
      paidTotal,
      pendingTotal,
      paidCount: paid.length,
      pendingCount: pending.length,
      skippedCount: skipped.length,
    },
  };
}

export function FixedBillsView({ embedded = false, active = true }: { embedded?: boolean; active?: boolean } = {}) {
  const {
    me,
    loadingMe,
    revokedNotice,
    onAuthenticated,
    getCached,
    setCached,
    beginMutation,
    invalidatePrefix,
    refreshCurrentWeekSummary,
    locale,
  } = useIslandApp();

  const t = getAppMessages(locale).bills;

  const [month, setMonth] = useState(getCurrentMonth());
  const cacheKey = `bills:${month}`;
  const [busyIds, setBusyIds] = useState(() => new Set<string>());
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<RecurringBillItem | null>(null);

  const data = useResource<BillsResponseWithCategories>(cacheKey, active, (err) =>
    setErrorBanner(formatApiErrorMessage(err, locale, t.loadFailed))
  );
  const categories = useResource<CategoryOption[]>("categories", false) ?? data?.categories ?? [];
  useEffect(() => setErrorBanner(null), [month, active]);

  function billsChanged() {
    invalidatePrefix("bills:");
    invalidatePrefix("week:");
    invalidatePrefix("report:");
    void refreshCurrentWeekSummary();
  }

  async function changeOccurrence(
    id: string,
    action: "pay" | "unpay" | "skip",
    skipped = false
  ) {
    const latest = getCached<BillsResponseWithCategories>(cacheKey);
    const original = latest?.occurrences.find((item) => item.id === id);
    if (!latest || !original || busyIds.has(id)) return;
    if (action === "unpay" && !window.confirm(t.unpayConfirm(original.title))) return;
    setBusyIds((ids) => new Set(ids).add(id));
    setErrorBanner(null);

    const optimistic: BillOccurrenceItem = action === "unpay"
      ? { ...original, status: "pending", paidAt: null, transactionId: null }
      : { ...original, status: action === "pay" ? "paid" : skipped ? "skipped" : "pending" };
    const finishMutation = beginMutation(cacheKey);
    setCached(cacheKey, recalcBillsSummary(
      latest, latest.occurrences.map((item) => item.id === id ? optimistic : item)
    ));

    try {
      await apiFetch("/api/v1/bill-occurrences/" + id + "/" + action, {
        method: "POST",
        body: action === "unpay" ? undefined : JSON.stringify(action === "skip" ? { skipped } : {}),
      });
      if (action !== "skip") invalidatePrefix("savingsGoals");
      billsChanged();
      if (action === "pay") {
        emitCapaEvent({ trigger: "expense_added", amount: original.amount, categoryName: original.category.name });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      const current = getCached<BillsResponseWithCategories>(cacheKey);
      // A newer server response may already have replaced this optimistic row.
      if (current?.occurrences.includes(optimistic)) {
        setCached(cacheKey, recalcBillsSummary(
          current, current.occurrences.map((item) => item === optimistic ? original : item)
        ));
      }
      const failed = { pay: t.payFailed, unpay: t.unpayFailed, skip: t.skipFailed };
      setErrorBanner(formatApiErrorMessage(err, locale, failed[action]));
    } finally {
      finishMutation();
      setBusyIds((ids) => {
        const next = new Set(ids);
        next.delete(id);
        return next;
      });
    }
  }

  async function handleStopRule(rule: RecurringBillItem) {
    if (!window.confirm(t.stopConfirm(rule.title, formatMonthLabel(month, locale)))) {
      return;
    }
    setBusyIds((ids) => new Set(ids).add(rule.id));
    setErrorBanner(null);
    try {
      await apiFetch(`/api/v1/bills/${rule.id}/stop`, {
        method: "POST",
        body: JSON.stringify({ effectiveMonth: month }),
      });
      billsChanged();
    } catch (err) {
      setErrorBanner(formatApiErrorMessage(err, locale, t.stopFailed));
    } finally {
      setBusyIds((ids) => {
        const next = new Set(ids);
        next.delete(rule.id);
        return next;
      });
    }
  }

  async function handleResumeRule(rule: RecurringBillItem) {
    if (busyIds.has(rule.id)) return;
    setBusyIds((ids) => new Set(ids).add(rule.id));
    setErrorBanner(null);
    try {
      await apiFetch(`/api/v1/bills/${rule.id}/resume`, {
        method: "POST",
        body: JSON.stringify({ effectiveMonth: month }),
      });
      billsChanged();
    } catch (err) {
      setErrorBanner(
        formatApiErrorMessage(
          err,
          locale,
          locale === "en" ? "Could not resume recurring bill." : "Không thể tiếp tục khoản cố định."
        )
      );
    } finally {
      setBusyIds((ids) => {
        const next = new Set(ids);
        next.delete(rule.id);
        return next;
      });
    }
  }

  async function handleDeleteRule(rule: RecurringBillItem) {
    if (busyIds.has(rule.id)) return;
    const msg =
      locale === "en"
        ? `Delete recurring bill "${rule.title}"? Past paid transactions will be kept.`
        : `Xóa khoản cố định "${rule.title}"? Các giao dịch đã thanh toán trước đây vẫn được giữ nguyên.`;
    if (!window.confirm(msg)) return;
    setBusyIds((ids) => new Set(ids).add(rule.id));
    setErrorBanner(null);
    try {
      await apiFetch(`/api/v1/bills/${rule.id}`, { method: "DELETE" });
      billsChanged();
    } catch (err) {
      setErrorBanner(
        formatApiErrorMessage(
          err,
          locale,
          locale === "en" ? "Could not delete recurring bill." : "Không thể xóa khoản cố định."
        )
      );
    } finally {
      setBusyIds((ids) => {
        const next = new Set(ids);
        next.delete(rule.id);
        return next;
      });
    }
  }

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

  const pendingOccs = data?.occurrences.filter((o) => o.status === "pending") ?? [];
  const completedOccs = data?.occurrences.filter((o) => o.status !== "pending") ?? [];

  const content = (
    <>
      <div className="space-y-4">
        <IslandCard padding="md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-extrabold text-island-bark">
                {t.title}
              </h1>
              <p className="text-sm font-semibold text-island-bark-muted">{t.subtitle}</p>
            </div>
            <IslandButton
              variant="leaf"
              size="sm"
              onClick={() => {
                setEditingBill(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              <span>{t.addBtn}</span>
            </IslandButton>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-[18px] border-2 border-island-border bg-island-sand/70 px-3 py-2">
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              aria-label={t.prevMonthAria}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-island-card text-island-bark hover:bg-island-cream"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span className="font-display text-lg font-extrabold text-island-bark">
              {formatMonthLabel(month, locale)}
            </span>
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              aria-label={t.nextMonthAria}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-island-card text-island-bark hover:bg-island-cream"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {data ? (
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-[16px] border-2 border-island-honey-soft-border bg-island-honey-soft p-3">
                <p className="text-xs font-bold text-island-honey-ink">
                  {t.pendingBox(data.summary.pendingCount)}
                </p>
                <p className="mt-0.5 text-lg">
                  <MoneyText amount={data.summary.pendingTotal} tone="expense" />
                </p>
              </div>
              <div className="rounded-[16px] border-2 border-island-leaf-soft-border bg-island-leaf-soft p-3">
                <p className="text-xs font-bold text-island-leaf">
                  {t.paidBox(data.summary.paidCount)}
                </p>
                <p className="mt-0.5 text-lg">
                  <MoneyText amount={data.summary.paidTotal} tone="income" />
                </p>
              </div>
            </div>
          ) : null}
        </IslandCard>

        {errorBanner ? (
          <IslandCard variant="honey" padding="sm">
            <p className="text-sm font-bold text-island-bark">{errorBanner}</p>
          </IslandCard>
        ) : null}

        <section className="space-y-2.5">
          <h2 className="px-1 font-display text-lg font-extrabold text-island-bark">
            {t.dueInMonth(formatMonthLabel(month, locale))}
          </h2>
          {pendingOccs.length === 0 ? (
            <IslandCard padding="md" className="text-center">
              <p className="text-sm font-bold text-island-bark-muted">{t.allClear}</p>
            </IslandCard>
          ) : (
            pendingOccs.map((occ) => (
              <IslandCard
                key={occ.id}
                padding="sm"
                className="flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white"
                    style={{ backgroundColor: occ.category.color }}
                  >
                    <CategoryIcon name={occ.category.icon} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-bold text-island-bark">{occ.title}</p>
                    <p className="text-xs font-semibold text-island-bark-muted">
                      {t.duePrefix} {formatDateShort(occ.dueDate, locale)} •{" "}
                      {translateCategoryName(occ.category.name, locale, occ.category.isDefault)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <MoneyText amount={occ.amount} className="text-base" />
                  <IslandButton
                    variant="leaf"
                    size="sm"
                    disabled={busyIds.has(occ.id)}
                    onClick={() => changeOccurrence(occ.id, "pay")}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{t.markPaidBtn}</span>
                  </IslandButton>
                  <button
                    type="button"
                    title={t.skipTitle}
                    aria-label={t.skipTitle}
                    disabled={busyIds.has(occ.id)}
                    onClick={() => changeOccurrence(occ.id, "skip", true)}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-sand text-island-bark-muted hover:text-island-bark"
                  >
                    <SkipForward className="h-4 w-4" />
                  </button>
                </div>
              </IslandCard>
            ))
          )}
        </section>

        {completedOccs.length > 0 ? (
          <section className="space-y-2.5">
            <h2 className="px-1 font-display text-lg font-extrabold text-island-bark">
              {t.completedHeading}
            </h2>
            {completedOccs.map((occ) => (
              <IslandCard
                key={occ.id}
                variant={occ.status === "paid" ? "leaf" : "sand"}
                padding="sm"
                className="flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-island-bark">{occ.title}</p>
                  <p className="text-xs font-semibold text-island-bark-muted">
                    {occ.status === "paid" ? t.statusPaid : t.statusSkipped} • {t.duePrefix}{" "}
                    {formatDateShort(occ.dueDate, locale)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <MoneyText amount={occ.amount} className="text-base" />
                  {occ.status === "paid" ? (
                    <IslandButton
                      variant="sand"
                      size="sm"
                      disabled={busyIds.has(occ.id)}
                      onClick={() => changeOccurrence(occ.id, "unpay")}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{t.undoBtn}</span>
                    </IslandButton>
                  ) : (
                    <IslandButton
                      variant="sand"
                      size="sm"
                      disabled={busyIds.has(occ.id)}
                      onClick={() => changeOccurrence(occ.id, "skip", false)}
                    >
                      <span>{t.reopenBtn}</span>
                    </IslandButton>
                  )}
                </div>
              </IslandCard>
            ))}
          </section>
        ) : null}

        {data && data.rules.length > 0 ? (
          <section className="space-y-2.5 pt-2">
            <h2 className="px-1 font-display text-lg font-extrabold text-island-bark">
              {t.rulesHeading}
            </h2>
            <IslandCard padding="none">
              <ul className="divide-y-2 divide-dashed divide-island-border/70">
                {data.rules.map((rule) => (
                  <li key={rule.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-bold text-island-bark">{rule.title}</p>
                        {!rule.isActive ? (
                          <span className="rounded-full bg-island-sand px-2 py-0.5 text-[11px] font-bold text-island-bark-muted">
                            {t.stoppedFrom(rule.stoppedFromMonth ?? "")}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs font-semibold text-island-bark-muted">
                        {t.ruleSchedule(rule.dueDay, rule.startMonth)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <MoneyText amount={rule.amount} className="mr-1 text-sm" />
                      {rule.isActive ? (
                        <>
                          <button
                            type="button"
                            title={locale === "en" ? "Edit" : "Sửa"}
                            aria-label={t.editRuleAria(rule.title)}
                            disabled={busyIds.has(rule.id)}
                            onClick={() => {
                              setEditingBill(rule);
                              setFormOpen(true);
                            }}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-island-bark-muted hover:bg-island-sand hover:text-island-bark disabled:opacity-50"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title={locale === "en" ? "Pause recurring" : "Ngừng lặp"}
                            aria-label={t.stopRuleAria(rule.title)}
                            disabled={busyIds.has(rule.id)}
                            onClick={() => handleStopRule(rule)}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-island-bark-muted hover:bg-island-coral-soft hover:text-island-coral disabled:opacity-50"
                          >
                            <PauseCircle className="h-4 w-4" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          title={locale === "en" ? "Resume recurring" : "Tiếp tục lặp"}
                          aria-label={
                            locale === "en"
                              ? `Resume ${rule.title}`
                              : `Tiếp tục khoản cố định ${rule.title}`
                          }
                          disabled={busyIds.has(rule.id)}
                          onClick={() => handleResumeRule(rule)}
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-island-leaf hover:bg-island-leaf-soft disabled:opacity-50"
                        >
                          <PlayCircle className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        title={locale === "en" ? "Delete" : "Xóa"}
                        aria-label={
                          locale === "en"
                            ? `Delete ${rule.title}`
                            : `Xóa khoản cố định ${rule.title}`
                        }
                        disabled={busyIds.has(rule.id)}
                        onClick={() => handleDeleteRule(rule)}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-island-bark-muted hover:bg-island-coral-soft hover:text-island-coral disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </IslandCard>
          </section>
        ) : null}
      </div>

      <BillFormModal
        open={formOpen}
        defaultMonth={month}
        categories={categories}
        editingBill={editingBill}
        onClose={() => {
          setFormOpen(false);
          setEditingBill(null);
        }}
        onSaved={() => {
          billsChanged();
        }}
      />
    </>
  );
  return embedded ? content : <IslandShell displayName={me.ledger.displayName}>{content}</IslandShell>;
}
