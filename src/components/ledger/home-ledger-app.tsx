"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Tags } from "lucide-react";
import { IslandShell } from "@/components/ui/island-shell";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { WelcomeScreen } from "@/components/onboarding/welcome-screen";
import { RecoveryCodeModal } from "@/components/onboarding/recovery-code-modal";
import { WeekBalanceHero } from "@/components/ledger/week-balance-hero";
import { OpeningBalanceModal } from "@/components/ledger/opening-balance-modal";
import {
  TransactionComposerModal,
  type CategoryOption,
} from "@/components/ledger/transaction-composer-modal";
import { TransactionList } from "@/components/ledger/transaction-list";
import { CategoryManagerModal } from "@/components/categories/category-manager-modal";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import { getTodayDate, getWeekStartMonday, shiftWeek } from "@/lib/dates";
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
  } = useIslandApp();

  const today = getTodayDate();
  const currentWeekStart = getWeekStartMonday(today);
  const [weekStart, setWeekStart] = useState<string>(currentWeekStart);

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

  const filteredTransactions = useMemo(() => {
    if (!weekSummary) return [];
    return weekSummary.transactions.filter((tx) => {
      if (typeFilter !== "all" && tx.type !== typeFilter) return false;
      if (categoryFilter !== "all" && tx.category.id !== categoryFilter) return false;
      return true;
    });
  }, [weekSummary, typeFilter, categoryFilter]);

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

  if (loadingMe) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
        <IslandCard className="w-full text-center">
          <p className="font-display text-xl font-extrabold text-island-bark">
            Đang mở Sổ Đảo Xanh...
          </p>
        </IslandCard>
      </main>
    );
  }

  if (!me) {
    return <WelcomeScreen revokedNotice={revokedNotice} onAuthenticated={onAuthenticated} />;
  }

  return (
    <IslandShell displayName={me.ledger.displayName}>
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
              onPrevWeek={() => setWeekStart((w) => shiftWeek(w, -1))}
              onNextWeek={() => setWeekStart((w) => shiftWeek(w, 1))}
              onJumpToday={() => setWeekStart(currentWeekStart)}
              onEditOpening={() => setOpeningModalOpen(true)}
              onQuickAddExpense={() => {
                setEditingTx(null);
                setComposerType("expense");
                setComposerOpen(true);
              }}
              onQuickAddIncome={() => {
                setEditingTx(null);
                setComposerType("income");
                setComposerOpen(true);
              }}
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
                onEdit={(tx) => {
                  setEditingTx(tx);
                  setComposerType(tx.type);
                  setComposerOpen(true);
                }}
                onDelete={handleDeleteTransaction}
              />
            </section>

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
