"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  PauseCircle,
  Pencil,
  Plus,
  RotateCcw,
  SkipForward,
} from "lucide-react";
import { IslandShell } from "@/components/ui/island-shell";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { MoneyText } from "@/components/ui/money-text";
import { CategoryIcon } from "@/components/ui/category-icon";
import { WelcomeScreen } from "@/components/onboarding/welcome-screen";
import { BillFormModal } from "@/components/bills/bill-form-modal";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { apiFetch, ClientApiError } from "@/lib/client-api";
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

export function FixedBillsView() {
  const {
    me,
    loadingMe,
    revokedNotice,
    onAuthenticated,
    clearSession,
    getCached,
    setCached,
    invalidatePrefix,
    refreshCurrentWeekSummary,
    locale,
  } = useIslandApp();

  const t = getAppMessages(locale).bills;

  const [month, setMonth] = useState(getCurrentMonth());
  const cacheKey = `bills:${month}`;
  const [data, setData] = useState<BillsResponseWithCategories | null>(
    () => getCached<BillsResponseWithCategories>(cacheKey) ?? null
  );
  const [categories, setCategories] = useState<CategoryOption[]>(
    () => getCached<CategoryOption[]>("categories") ?? []
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<RecurringBillItem | null>(null);

  const loadAll = useCallback(
    async (targetMonth: string) => {
      const key = `bills:${targetMonth}`;
      const cached = getCached<BillsResponseWithCategories>(key);
      if (cached) {
        setData(cached);
        if (cached.categories) setCategories(cached.categories);
      }

      setErrorBanner(null);
      try {
        const res = await apiFetch<BillsResponseWithCategories>(`/api/v1/bills?month=${targetMonth}`);
        setCached(key, res);
        if (res.categories) setCached("categories", res.categories);
        setData(res);
        setCategories(res.categories ?? []);
      } catch (err) {
        if (err instanceof ClientApiError && err.status === 401) {
          clearSession(err.code === "SESSION_REVOKED" ? "__REVOKED__" : null);
        } else {
          setErrorBanner(
            formatApiErrorMessage(err, locale, getAppMessages(locale).bills.loadFailed)
          );
        }
      }
    },
    [getCached, setCached, clearSession, locale]
  );

  useEffect(() => {
    if (me) loadAll(month);
  }, [me, month, loadAll]);

  async function handlePay(occ: BillOccurrenceItem) {
    const prev = data;
    setBusyId(occ.id);
    setErrorBanner(null);

    if (prev) {
      const optimistic = recalcBillsSummary(
        prev,
        prev.occurrences.map((o) => (o.id === occ.id ? { ...o, status: "paid" } : o))
      );
      setData(optimistic);
      setCached(cacheKey, optimistic);
    }

    try {
      await apiFetch(`/api/v1/bill-occurrences/${occ.id}/pay`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      invalidatePrefix("week:");
      invalidatePrefix("report:");
      void refreshCurrentWeekSummary();
    } catch (err) {
      if (prev) {
        setData(prev);
        setCached(cacheKey, prev);
      }
      setErrorBanner(formatApiErrorMessage(err, locale, t.payFailed));
    } finally {
      setBusyId(null);
    }
  }

  async function handleUnpay(occ: BillOccurrenceItem) {
    if (!window.confirm(t.unpayConfirm(occ.title))) {
      return;
    }
    const prev = data;
    setBusyId(occ.id);

    if (prev) {
      const optimistic = recalcBillsSummary(
        prev,
        prev.occurrences.map((o) =>
          o.id === occ.id ? { ...o, status: "pending", paidAt: null, transactionId: null } : o
        )
      );
      setData(optimistic);
      setCached(cacheKey, optimistic);
    }

    try {
      await apiFetch(`/api/v1/bill-occurrences/${occ.id}/unpay`, { method: "POST" });
      invalidatePrefix("week:");
      invalidatePrefix("report:");
      void refreshCurrentWeekSummary();
    } catch (err) {
      if (prev) {
        setData(prev);
        setCached(cacheKey, prev);
      }
      setErrorBanner(formatApiErrorMessage(err, locale, t.unpayFailed));
    } finally {
      setBusyId(null);
    }
  }

  async function handleSkip(occ: BillOccurrenceItem, skipped: boolean) {
    const prev = data;
    setBusyId(occ.id);

    if (prev) {
      const optimistic = recalcBillsSummary(
        prev,
        prev.occurrences.map((o) =>
          o.id === occ.id ? { ...o, status: skipped ? "skipped" : "pending" } : o
        )
      );
      setData(optimistic);
      setCached(cacheKey, optimistic);
    }

    try {
      await apiFetch(`/api/v1/bill-occurrences/${occ.id}/skip`, {
        method: "POST",
        body: JSON.stringify({ skipped }),
      });
      invalidatePrefix("report:");
    } catch (err) {
      if (prev) {
        setData(prev);
        setCached(cacheKey, prev);
      }
      setErrorBanner(formatApiErrorMessage(err, locale, t.skipFailed));
    } finally {
      setBusyId(null);
    }
  }

  async function handleStopRule(rule: RecurringBillItem) {
    if (!window.confirm(t.stopConfirm(rule.title, formatMonthLabel(month, locale)))) {
      return;
    }
    try {
      await apiFetch(`/api/v1/bills/${rule.id}/stop`, {
        method: "POST",
        body: JSON.stringify({ effectiveMonth: month }),
      });
      invalidatePrefix("bills:");
      invalidatePrefix("report:");
      await loadAll(month);
    } catch (err) {
      setErrorBanner(formatApiErrorMessage(err, locale, t.stopFailed));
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

  return (
    <IslandShell displayName={me.ledger.displayName}>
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
                    disabled={busyId === occ.id}
                    onClick={() => handlePay(occ)}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{t.markPaidBtn}</span>
                  </IslandButton>
                  <button
                    type="button"
                    title={t.skipTitle}
                    aria-label={t.skipTitle}
                    disabled={busyId === occ.id}
                    onClick={() => handleSkip(occ, true)}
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
                      disabled={busyId === occ.id}
                      onClick={() => handleUnpay(occ)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{t.undoBtn}</span>
                    </IslandButton>
                  ) : (
                    <IslandButton
                      variant="sand"
                      size="sm"
                      disabled={busyId === occ.id}
                      onClick={() => handleSkip(occ, false)}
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
                            aria-label={t.editRuleAria(rule.title)}
                            onClick={() => {
                              setEditingBill(rule);
                              setFormOpen(true);
                            }}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-island-bark-muted hover:bg-island-sand hover:text-island-bark"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={t.stopRuleAria(rule.title)}
                            onClick={() => handleStopRule(rule)}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-island-bark-muted hover:bg-island-coral-soft hover:text-island-coral"
                          >
                            <PauseCircle className="h-4 w-4" />
                          </button>
                        </>
                      ) : null}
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
          invalidatePrefix("bills:");
          invalidatePrefix("report:");
          loadAll(month);
        }}
      />
    </IslandShell>
  );
}
