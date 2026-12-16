"use client";

import { useLayoutEffect, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Plus, Search, Tags } from "lucide-react";
import { IslandShell } from "@/components/ui/island-shell";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { IslandSelect } from "@/components/ui/island-select";
import { WelcomeScreen } from "@/components/onboarding/welcome-screen";
import { RecoveryCodeModal } from "@/components/onboarding/recovery-code-modal";
import { WeekBalanceHero } from "@/components/ledger/week-balance-hero";
import { OpeningBalanceModal } from "@/components/ledger/opening-balance-modal";
import {
  TransactionComposerModal,
  type CategoryOption,
} from "@/components/ledger/transaction-composer-modal";
import { TransactionList } from "@/components/ledger/transaction-list";
import { QuickPresetsBar } from "@/components/ledger/quick-presets-bar";
import { CategoryManagerModal } from "@/components/categories/category-manager-modal";
import { useIslandApp, useResource, type WeekDashboardData } from "@/components/providers/island-app-provider";
import { apiFetch } from "@/lib/client-api";
import { emitCapaEvent } from "@/lib/capa-events";
import { getWeekStartForDate, isWeekStartDay, shiftWeek } from "@/lib/dates";
import {
  formatApiErrorMessage,
  getAppMessages,
  translateCategoryName,
} from "@/lib/i18n";
import { filterAndSortTransactions, type TxSortOption } from "@/lib/tx-filter";
import type { QuickPresetItem } from "@/lib/quick-presets";
import type { WeekSummary, WeekTransactionItem } from "@/lib/weeks";

function recalcSummaryWithTransactions(
  summary: WeekSummary,
  nextTxs: WeekTransactionItem[]
): WeekSummary {
  let totalIncome = 0;
  let totalExpense = 0;
  for (const tx of nextTxs) {
    if (tx.type === "income") totalIncome += tx.amount;
    else totalExpense += tx.amount;
  }
  const sorted = [...nextTxs].sort((a, b) => {
    if (a.occurredOn !== b.occurredOn) return b.occurredOn.localeCompare(a.occurredOn);
    return b.createdAt.localeCompare(a.createdAt);
  });
  return {
    ...summary,
    totalIncome,
    totalExpense,
    currentBalance: summary.openingAmount + totalIncome - totalExpense,
    transactions: sorted,
  };
}

export function HomeLedgerApp({
  embedded = false, active = true, filterRequest, onSummaryChange,
}: {
  embedded?: boolean;
  active?: boolean;
  filterRequest?: { id: number; categoryId: string; weekStart?: string } | null;
  onSummaryChange?: (summary: WeekSummary | null) => void;
} = {}) {
  const {
    me,
    loadingMe,
    revokedNotice,
    pendingRecoveryCode,
    setPendingRecoveryCode,
    onAuthenticated,
    getCached,
    getEntry,
    subscribe,
    isFetching,
    verified,
    setCached,
    beginMutation,
    invalidatePrefix,
    ensureCurrentWeekSummary,
    locale,
    today,
    weekStartDay,
    currentWeekStart,
    isModalOpen,
  } = useIslandApp();

  const t = getAppMessages(locale);
  const [weekStart, setWeekStart] = useState<string>(currentWeekStart);
  const prevCurrentWeekRef = useRef(currentWeekStart);
  const prevWeekStartDayRef = useRef(weekStartDay);
  useEffect(() => {
    if (prevWeekStartDayRef.current !== weekStartDay) {
      prevWeekStartDayRef.current = weekStartDay;
      prevCurrentWeekRef.current = currentWeekStart;
      setWeekStart(currentWeekStart);
      return;
    }
    if (prevCurrentWeekRef.current !== currentWeekStart) {
      if (weekStart === prevCurrentWeekRef.current) {
        setWeekStart(currentWeekStart);
      }
      prevCurrentWeekRef.current = currentWeekStart;
    }
  }, [currentWeekStart, weekStart, weekStartDay]);

  const cacheKey = `week:${weekStart}`;
  const weekAligned = isWeekStartDay(weekStart, weekStartDay);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const weekSummary = useResource<WeekDashboardData>(cacheKey, active && weekAligned, (err) =>
    setErrorBanner(formatApiErrorMessage(err, locale, t.ledger.loadWeekFailed))
  ) ?? null;
  const categories = useResource<CategoryOption[]>("categories", false) ?? weekSummary?.categories ?? [];
  const quickPresets = useResource<QuickPresetItem[]>("quickPresets", active) ?? [];
  const loadingWeek = useSyncExternalStore(subscribe, () => isFetching(cacheKey), () => false);
  useLayoutEffect(() => { onSummaryChange?.(weekSummary); }, [onSummaryChange, weekSummary]);
  useEffect(() => setErrorBanner(null), [weekStart, active]);

  const [openingModalOpen, setOpeningModalOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerType, setComposerType] = useState<"expense" | "income">("expense");
  const [editingTx, setEditingTx] = useState<WeekTransactionItem | null>(null);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState<"all" | "expense" | "income">("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<TxSortOption>("newest");
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const journalSectionRef = useRef<HTMLElement | null>(null);
  const lastFilterRequestIdRef = useRef<number | null>(null);
  const pendingJournalWeek = useRef<string | null>(null);

  useEffect(() => {
    if (!filterRequest || filterRequest.id === lastFilterRequestIdRef.current) return;
    lastFilterRequestIdRef.current = filterRequest.id;
    const target = filterRequest.weekStart && isWeekStartDay(filterRequest.weekStart, weekStartDay)
      ? filterRequest.weekStart : weekStart;
    pendingJournalWeek.current = target;
    setWeekStart(target);
    setTypeFilter("expense");
    setCategoryFilter(filterRequest.categoryId);
    setSearchQuery("");
  }, [filterRequest, weekStart, weekStartDay]);

  useEffect(() => {
    if (!active) {
      pendingJournalWeek.current = null;
      return;
    }
    if (!weekSummary || pendingJournalWeek.current !== weekSummary.weekStart) return;
    const frame = window.requestAnimationFrame(() => {
      pendingJournalWeek.current = null;
      journalSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [active, filterRequest, weekSummary]);

  const filteredTransactions = useMemo(() => {
    if (!weekSummary) return [];
    return filterAndSortTransactions(weekSummary.transactions, {
      typeFilter,
      categoryId: categoryFilter,
      query: searchQuery,
      sortBy,
    });
  }, [weekSummary, typeFilter, categoryFilter, searchQuery, sortBy]);

  // Global keyboard shortcuts: 'N' -> new expense, '/' -> focus search
  useEffect(() => {
    if (!me || !active || !verified) return;
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isModalOpen || composerOpen || openingModalOpen || categoryManagerOpen || pendingRecoveryCode) return;

      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        setEditingTx(null);
        setComposerType("expense");
        setComposerOpen(true);
      } else if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [me, active, verified, isModalOpen, composerOpen, openingModalOpen, categoryManagerOpen, pendingRecoveryCode]);

  const handleQuickPresetsChange = useCallback(
    (next: QuickPresetItem[]) => {
      setCached("quickPresets", next);
    },
    [setCached]
  );

  function weekChanged(targetWeek: string) {
    invalidatePrefix("week:" + targetWeek);
    invalidatePrefix("week:" + shiftWeek(targetWeek, 1, weekStartDay));
    invalidatePrefix("week:" + shiftWeek(targetWeek, 2, weekStartDay));
    invalidatePrefix("report:");
    invalidatePrefix("savingsGoals");
    ensureCurrentWeekSummary();
  }

  function updateTransactions(key: string, change: (items: WeekTransactionItem[]) => WeekTransactionItem[]) {
    const latest = getCached<WeekDashboardData>(key);
    if (!latest) return;
    const items = change(latest.transactions);
    if (items !== latest.transactions) {
      setCached(key, recalcSummaryWithTransactions(latest, items));
    }
  }

  function handleTransactionSaved(savedTx: WeekTransactionItem, isEdit: boolean) {
    const targetWeek = getWeekStartForDate(savedTx.occurredOn, weekStartDay);
    if (isEdit && targetWeek !== weekStart) {
      updateTransactions(cacheKey, (items) => items.filter((item) => item.id !== savedTx.id));
      weekChanged(weekStart);
    }
    updateTransactions("week:" + targetWeek, (items) => [
      savedTx, ...items.filter((item) => item.id !== savedTx.id),
    ]);
    weekChanged(targetWeek);
    // Both the composer and quick presets report confirmed writes here.
    if (!isEdit) {
      const { type, category, amount, savingsGoalId } = savedTx;
      if (savingsGoalId || category.systemKey === "piggy_bank") {
        emitCapaEvent({ trigger: type === "expense" ? "piggy_deposit" : "piggy_withdraw", amount });
      } else {
        emitCapaEvent({
          trigger: type === "expense" ? "expense_added" : "income_added",
          amount,
          categoryName: category.name,
        });
      }
    }
  }

  async function handleDeleteTransaction(tx: WeekTransactionItem) {
    const catLabel = translateCategoryName(tx.category.name, locale, tx.category.isDefault);
    if (!window.confirm(t.ledger.deleteTxConfirm(catLabel))) return;
    const removed = getCached<WeekDashboardData>(cacheKey)?.transactions.find((item) => item.id === tx.id);
    if (!removed) return;
    const finishMutation = beginMutation(cacheKey);
    updateTransactions(cacheKey, (items) => items.filter((item) => item.id !== tx.id));

    try {
      await apiFetch(`/api/v1/transactions/${tx.id}`, { method: "DELETE" });
      weekChanged(weekStart);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      updateTransactions(cacheKey, (items) =>
        items.some((item) => item.id === removed.id) ? items : [...items, removed]
      );
      weekChanged(weekStart);
      setErrorBanner(formatApiErrorMessage(err, locale, t.ledger.deleteTxFailed));
    } finally {
      finishMutation();
    }
  }

  const handlePrevWeek = useCallback(
    () => setWeekStart((w) => shiftWeek(w, -1, weekStartDay)),
    [weekStartDay]
  );
  const handleNextWeek = useCallback(
    () => setWeekStart((w) => shiftWeek(w, 1, weekStartDay)),
    [weekStartDay]
  );
  const handleJumpToday = useCallback(() => setWeekStart(currentWeekStart), [currentWeekStart]);
  const handleEditOpening = useCallback(() => setOpeningModalOpen(true), []);
  const handleQuickAddExpense = useCallback(() => {
    setEditingTx(null);
    setComposerType("expense");
    setComposerOpen(true);
  }, []);
  const handleQuickAddIncome = useCallback(() => {
    setEditingTx(null);
    setComposerType("income");
    setComposerOpen(true);
  }, []);

  if (loadingMe) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
        <IslandCard className="w-full text-center">
          <p className="font-display text-xl font-extrabold text-island-bark">
            {t.ledger.openingApp}
          </p>
        </IslandCard>
      </main>
    );
  }

  if (!me) {
    return <WelcomeScreen revokedNotice={revokedNotice} onAuthenticated={onAuthenticated} />;
  }

  const activeDefaultDate =
    weekSummary && today >= weekSummary.weekStart && today <= weekSummary.weekEnd
      ? today
      : weekSummary?.weekStart ?? today;

  const content = (
    <>
      <div className="space-y-4">
        {errorBanner ? (
          <IslandCard variant="honey" padding="sm">
            <p className="text-sm font-bold text-island-bark">{errorBanner}</p>
          </IslandCard>
        ) : null}

        {weekSummary ? (
          <>
            <WeekBalanceHero
              summary={weekSummary}
              isCurrentWeek={weekStart === currentWeekStart}
              onPrevWeek={handlePrevWeek}
              onNextWeek={handleNextWeek}
              onJumpToday={handleJumpToday}
              onEditOpening={handleEditOpening}
              onQuickAddExpense={handleQuickAddExpense}
              onQuickAddIncome={handleQuickAddIncome}
              footer={
                <div className="md:hidden">
                  <QuickPresetsBar
                    layout="inline"
                    presets={quickPresets}
                    categories={categories}
                    defaultDate={activeDefaultDate}
                    onPresetsChange={handleQuickPresetsChange}
                    onTransactionLogged={(tx) => handleTransactionSaved(tx, false)}
                  />
                </div>
              }
            />

            <section ref={journalSectionRef} aria-label={t.ledger.listAria}>
              <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
                <h2 className="font-display text-xl font-extrabold text-island-bark">
                  {t.ledger.journalHeading}
                </h2>
                <div className="flex items-center gap-2">
                  {loadingWeek ? (
                    <span className="text-xs font-bold text-island-bark-muted">
                      {t.common.updating}
                    </span>
                  ) : null}
                  <IslandButton
                    variant="sand"
                    size="sm"
                    onClick={() => setCategoryManagerOpen(true)}
                  >
                    <Tags className="h-4 w-4" />
                    <span>{t.ledger.categoriesBtn}</span>
                  </IslandButton>
                </div>
              </div>

              {/* Search & Sort Toolbar */}
              <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-island-bark-muted" />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.ledger.searchPlaceholder}
                    aria-label={t.ledger.searchAria}
                    className="min-h-[42px] w-full rounded-full border-2 border-island-border bg-island-card pl-10 pr-10 text-sm font-semibold text-island-bark placeholder:text-island-bark-muted/70 focus:border-island-honey focus:outline-none focus:ring-2 focus:ring-island-honey/35"
                  />
                  <kbd
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-island-border bg-island-sand px-1.5 py-0.5 text-[11px] font-bold text-island-bark-muted sm:inline-block"
                  >
                    /
                  </kbd>
                </div>

                <IslandSelect
                  value={sortBy}
                  onChange={setSortBy}
                  ariaLabel={t.ledger.sortAria}
                  className="sm:w-48"
                  options={[
                    { value: "newest", label: t.ledger.sortNewest },
                    { value: "amount_desc", label: t.ledger.sortAmountDesc },
                    { value: "amount_asc", label: t.ledger.sortAmountAsc },
                    { value: "oldest", label: t.ledger.sortOldest },
                  ]}
                />
              </div>

              <div className="mb-3 flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: "all", label: t.ledger.filterAll },
                    { key: "expense", label: t.ledger.filterExpense },
                    { key: "income", label: t.ledger.filterIncome },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setTypeFilter(tab.key);
                      setCategoryFilter("all");
                    }}
                    className={`cursor-pointer rounded-full border-2 px-3 py-1 text-xs font-bold transition-colors ${
                      typeFilter === tab.key
                        ? "border-island-leaf-deep bg-island-leaf text-white"
                        : "border-island-border bg-island-card text-island-bark-muted hover:bg-island-sand"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
                {(() => {
                  const eligible = categories.filter(
                    (c) => !c.isArchived && (typeFilter === "all" || c.kind === typeFilter)
                  );
                  const visible = eligible.slice(0, 6);
                  if (
                    categoryFilter !== "all" &&
                    !visible.some((c) => c.id === categoryFilter)
                  ) {
                    const selectedCat = categories.find((c) => c.id === categoryFilter);
                    if (selectedCat) visible.push(selectedCat);
                  }
                  return visible;
                })().map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        setCategoryFilter((prev) => (prev === cat.id ? "all" : cat.id))
                      }
                      className={`cursor-pointer rounded-full border-2 px-3 py-1 text-xs font-bold transition-colors ${
                        categoryFilter === cat.id
                          ? "border-island-bark bg-island-sand text-island-bark"
                          : "border-island-border bg-island-card text-island-bark-muted hover:bg-island-sand/70"
                      }`}
                    >
                      {translateCategoryName(cat.name, locale, cat.isDefault)}
                    </button>
                  ))}
              </div>

              <TransactionList
                transactions={filteredTransactions}
                flatMode={sortBy === "amount_desc" || sortBy === "amount_asc"}
                resetKey={`${weekStart}|${typeFilter}|${categoryFilter}|${searchQuery}|${sortBy}`}
                emptyMessage={
                  searchQuery.trim() ? t.ledger.emptySearch(searchQuery.trim()) : undefined
                }
                onEdit={(tx) => {
                  setEditingTx(tx);
                  setComposerType(tx.type);
                  setComposerOpen(true);
                }}
                onDelete={handleDeleteTransaction}
              />
            </section>

            {/* Mobile Floating Quick-Add Button (FAB) */}
            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setComposerType("expense");
                setComposerOpen(true);
              }}
              aria-label={t.ledger.fabAria}
              className="fixed bottom-20 right-4 z-30 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border-2 border-island-honey-deep bg-island-honey text-[#4B382A] shadow-[0_5px_0_var(--island-honey-deep)] transition-transform active:translate-y-[2px] active:shadow-[0_2px_0_var(--island-honey-deep)] md:hidden"
            >
              <Plus className="h-7 w-7 stroke-[2.6]" />
            </button>

            <CategoryManagerModal
              open={categoryManagerOpen}
              categories={categories}
              onClose={() => setCategoryManagerOpen(false)}
              onChanged={() => {
                ensureCurrentWeekSummary();
              }}
            />

            <OpeningBalanceModal
              open={openingModalOpen}
              weekStart={weekSummary.weekStart}
              weekEnd={weekSummary.weekEnd}
              initialAmount={weekSummary.openingAmount}
              initialNote={weekSummary.openingNote}
              suggestedCarryOver={getEntry(cacheKey)?.updatedAt ? weekSummary.suggestedCarryOver : null}
              onClose={() => setOpeningModalOpen(false)}
              onSaved={weekChanged}
            />

            <TransactionComposerModal
              open={composerOpen}
              initialType={composerType}
              defaultDate={weekStart === currentWeekStart ? today : weekSummary.weekStart}
              categories={categories}
              editingTx={editingTx}
              onClose={() => {
                setComposerOpen(false);
                setEditingTx(null);
              }}
              onSaved={handleTransactionSaved}
            />
          </>
        ) : loadingWeek ? (
          <IslandCard className="text-center">
            <p className="text-sm font-bold text-island-bark-muted">{t.ledger.loadingWeek}</p>
          </IslandCard>
        ) : null}
      </div>

      {pendingRecoveryCode ? (
        <RecoveryCodeModal
          open={Boolean(pendingRecoveryCode)}
          recoveryCode={pendingRecoveryCode}
          mode="create"
          onConfirmSaved={() => setPendingRecoveryCode(null)}
        />
      ) : null}
    </>
  );
  if (embedded) {
    return content;
  }
  return (
    <IslandShell
      displayName={me.ledger.displayName}
      rightRailSummary={weekSummary}
    >
      {content}
    </IslandShell>
  );
}
