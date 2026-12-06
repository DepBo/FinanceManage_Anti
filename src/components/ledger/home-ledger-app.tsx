"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { IslandCompanionRail } from "@/components/island/island-companion-rail";
import { CategoryManagerModal } from "@/components/categories/category-manager-modal";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import { getTodayDate, getWeekStartMonday, shiftWeek } from "@/lib/dates";
import { filterAndSortTransactions, type TxSortOption } from "@/lib/tx-filter";
import type { WeekSummary, WeekTransactionItem } from "@/lib/weeks";

interface WeekDashboardResponse extends WeekSummary {
  categories: CategoryOption[];
}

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

export function HomeLedgerApp() {
  const {
    me,
    loadingMe,
    revokedNotice,
    pendingRecoveryCode,
    setPendingRecoveryCode,
    onAuthenticated,
    clearSession,
    getCached,
    setCached,
    invalidatePrefix,
    theme,
    themeHydrated,
    isModalOpen,
  } = useIslandApp();

  const [today, setToday] = useState<string>(() => getTodayDate());
  const currentWeekStart = getWeekStartMonday(today);
  const [weekStart, setWeekStart] = useState<string>(currentWeekStart);

  useEffect(() => {
    const syncToday = () => {
      if (document.hidden) return;
      const next = getTodayDate();
      setToday((prev) => (prev === next ? prev : next));
    };
    document.addEventListener("visibilitychange", syncToday);
    return () => document.removeEventListener("visibilitychange", syncToday);
  }, []);

  const cacheKey = `week:${weekStart}`;
  const [weekSummary, setWeekSummary] = useState<WeekSummary | null>(
    () => getCached<WeekDashboardResponse>(cacheKey) ?? null
  );
  const [categories, setCategories] = useState<CategoryOption[]>(
    () => getCached<CategoryOption[]>("categories") ?? []
  );
  const [loadingWeek, setLoadingWeek] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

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
    if (!me) return;
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;
      if (composerOpen || openingModalOpen || categoryManagerOpen || pendingRecoveryCode) return;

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
  }, [me, composerOpen, openingModalOpen, categoryManagerOpen, pendingRecoveryCode]);

  const loadWeek = useCallback(
    async (targetWeekStart: string, opts?: { background?: boolean }) => {
      const key = `week:${targetWeekStart}`;
      const cached = getCached<WeekDashboardResponse>(key);
      if (cached) {
        setWeekSummary(cached);
        if (cached.categories) setCategories(cached.categories);
      }

      if (!opts?.background || !cached) {
        setLoadingWeek(true);
      }
      setErrorBanner(null);

      try {
        const res = await apiFetch<WeekDashboardResponse>(`/api/v1/weeks/${targetWeekStart}`);
        setCached(key, res);
        setCached("categories", res.categories);
        setWeekSummary(res);
        setCategories(res.categories);
      } catch (err) {
        if (err instanceof ClientApiError && err.status === 401) {
          clearSession(err.code === "SESSION_REVOKED" ? err.message : null);
        } else {
          setErrorBanner(err instanceof ClientApiError ? err.message : "Không thể tải dữ liệu tuần.");
        }
      } finally {
        setLoadingWeek(false);
      }
    },
    [getCached, setCached, clearSession]
  );

  useEffect(() => {
    if (me) {
      loadWeek(weekStart, { background: true });
    }
  }, [me, weekStart, loadWeek]);

  function handleTransactionSaved(savedTx: WeekTransactionItem, isEdit: boolean) {
    invalidatePrefix("report:");
    if (
      weekSummary &&
      savedTx.occurredOn >= weekSummary.weekStart &&
      savedTx.occurredOn <= weekSummary.weekEnd
    ) {
      const nextTxs = isEdit
        ? weekSummary.transactions.map((t) => (t.id === savedTx.id ? savedTx : t))
        : [savedTx, ...weekSummary.transactions];
      const nextSummary = recalcSummaryWithTransactions(weekSummary, nextTxs);
      const nextCache: WeekDashboardResponse = { ...nextSummary, categories };
      setWeekSummary(nextSummary);
      setCached(cacheKey, nextCache);
    } else {
      invalidatePrefix("week:");
      loadWeek(weekStart, { background: true });
    }
  }

  async function handleDeleteTransaction(tx: WeekTransactionItem) {
    if (!window.confirm(`Xóa giao dịch "${tx.category.name}"?`)) return;
    const prevSummary = weekSummary;
    if (prevSummary) {
      const nextSummary = recalcSummaryWithTransactions(
        prevSummary,
        prevSummary.transactions.filter((t) => t.id !== tx.id)
      );
      setWeekSummary(nextSummary);
      setCached(cacheKey, { ...nextSummary, categories });
    }
    invalidatePrefix("report:");

    try {
      await apiFetch(`/api/v1/transactions/${tx.id}`, { method: "DELETE" });
    } catch (err) {
      if (prevSummary) {
        setWeekSummary(prevSummary);
        setCached(cacheKey, { ...prevSummary, categories });
      }
      setErrorBanner(err instanceof ClientApiError ? err.message : "Không thể xóa giao dịch.");
    }
  }

  const handlePrevWeek = useCallback(() => setWeekStart((w) => shiftWeek(w, -1)), []);
  const handleNextWeek = useCallback(() => setWeekStart((w) => shiftWeek(w, 1)), []);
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

  const rightRail = useMemo(() => {
    if (!me) return null;
    if (!weekSummary) {
      return (
        <div className="space-y-4">
          <div className="island-card-surface overflow-hidden">
            <div className="aspect-[16/10] w-full bg-island-sand/70" />
            <div className="space-y-3 p-4">
              <div className="h-16 rounded-[18px] bg-island-sand/60" />
              <div className="h-14 rounded-[16px] bg-island-sand/50" />
            </div>
          </div>
          <div className="island-card-surface h-28 bg-island-card" />
        </div>
      );
    }
    return (
      <IslandCompanionRail
        summary={weekSummary}
        displayName={me.ledger.displayName}
        today={today}
        theme={theme}
        themeHydrated={themeHydrated}
        isModalOpen={isModalOpen}
      />
    );
  }, [me, weekSummary, today, theme, themeHydrated, isModalOpen]);

  if (loadingMe) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
        <IslandCard className="w-full text-center">
          <p className="font-display text-xl font-extrabold text-island-bark">
            Đang mở Sổ Đảo Capa...
          </p>
        </IslandCard>
      </main>
    );
  }

  if (!me) {
    return <WelcomeScreen revokedNotice={revokedNotice} onAuthenticated={onAuthenticated} />;
  }

  return (
    <IslandShell displayName={me.ledger.displayName} rightRail={rightRail}>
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
            />

            <section aria-label="Danh sách thu chi trong tuần">
              <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
                <h2 className="font-display text-xl font-extrabold text-island-bark">
                  Nhật ký tuần này
                </h2>
                <div className="flex items-center gap-2">
                  {loadingWeek ? (
                    <span className="text-xs font-bold text-island-bark-muted">Đang cập nhật...</span>
                  ) : null}
                  <IslandButton
                    variant="sand"
                    size="sm"
                    onClick={() => setCategoryManagerOpen(true)}
                  >
                    <Tags className="h-4 w-4" />
                    <span>Danh mục</span>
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
                    placeholder="Tìm ghi chú, danh mục, số tiền..."
                    aria-label="Tìm kiếm giao dịch"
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
                  ariaLabel="Sắp xếp giao dịch"
                  className="sm:w-48"
                  options={[
                    { value: "newest", label: "Mới nhất" },
                    { value: "amount_desc", label: "Số tiền lớn nhất" },
                    { value: "amount_asc", label: "Số tiền nhỏ nhất" },
                    { value: "oldest", label: "Cũ nhất" },
                  ]}
                />
              </div>

              <div className="mb-3 flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: "all", label: "Tất cả" },
                    { key: "expense", label: "Chi tiêu" },
                    { key: "income", label: "Thu nhập" },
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
                {categories
                  .filter((c) => !c.isArchived && (typeFilter === "all" || c.kind === typeFilter))
                  .slice(0, 6)
                  .map((cat) => (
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
                      {cat.name}
                    </button>
                  ))}
              </div>

              <TransactionList
                transactions={filteredTransactions}
                flatMode={sortBy === "amount_desc" || sortBy === "amount_asc"}
                emptyMessage={
                  searchQuery.trim()
                    ? `Không tìm thấy giao dịch nào khớp "${searchQuery.trim()}"`
                    : undefined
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
              aria-label="Ghi chi tiêu nhanh"
              className="fixed bottom-20 right-4 z-30 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border-2 border-island-honey-deep bg-island-honey text-[#4B382A] shadow-[0_5px_0_var(--island-honey-deep)] transition-transform active:translate-y-[2px] active:shadow-[0_2px_0_var(--island-honey-deep)] md:hidden"
            >
              <Plus className="h-7 w-7 stroke-[2.6]" />
            </button>

            <CategoryManagerModal
              open={categoryManagerOpen}
              categories={categories}
              onClose={() => setCategoryManagerOpen(false)}
              onChanged={() => {
                invalidatePrefix("bills:");
                loadWeek(weekStart);
              }}
            />

            <OpeningBalanceModal
              open={openingModalOpen}
              weekStart={weekSummary.weekStart}
              weekEnd={weekSummary.weekEnd}
              initialAmount={weekSummary.openingAmount}
              initialNote={weekSummary.openingNote}
              suggestedCarryOver={weekSummary.suggestedCarryOver}
              onClose={() => setOpeningModalOpen(false)}
              onSaved={() => {
                invalidatePrefix("report:");
                loadWeek(weekStart);
              }}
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
        ) : (
          <IslandCard className="text-center">
            <p className="text-sm font-bold text-island-bark-muted">Đang tải sổ tuần...</p>
          </IslandCard>
        )}
      </div>

      {pendingRecoveryCode ? (
        <RecoveryCodeModal
          open={Boolean(pendingRecoveryCode)}
          recoveryCode={pendingRecoveryCode}
          mode="create"
          onConfirmSaved={() => setPendingRecoveryCode(null)}
        />
      ) : null}
    </IslandShell>
  );
}
