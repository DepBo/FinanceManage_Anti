"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Tags } from "lucide-react";
import { IslandShell } from "@/components/ui/island-shell";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { WelcomeScreen, type LedgerCreatedPayload } from "@/components/onboarding/welcome-screen";
import { RecoveryCodeModal } from "@/components/onboarding/recovery-code-modal";
import { WeekBalanceHero } from "@/components/ledger/week-balance-hero";
import { OpeningBalanceModal } from "@/components/ledger/opening-balance-modal";
import {
  TransactionComposerModal,
  type CategoryOption,
} from "@/components/ledger/transaction-composer-modal";
import { TransactionList } from "@/components/ledger/transaction-list";
import { CategoryManagerModal } from "@/components/categories/category-manager-modal";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import { getTodayDate, getWeekStartMonday, shiftWeek } from "@/lib/dates";
import type { WeekSummary, WeekTransactionItem } from "@/lib/weeks";

interface MeResponse {
  ledger: { id: string; displayName: string; timezone: string };
  device: { id: string; deviceName: string; expiresAt: string };
}

export function HomeLedgerApp() {
  const [loadingSession, setLoadingSession] = useState(true);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [revokedNotice, setRevokedNotice] = useState<string | null>(null);
  const [pendingRecoveryCode, setPendingRecoveryCode] = useState<string | null>(null);

  const today = getTodayDate();
  const currentWeekStart = getWeekStartMonday(today);
  const [weekStart, setWeekStart] = useState<string>(currentWeekStart);

  const [weekSummary, setWeekSummary] = useState<WeekSummary | null>(null);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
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

  const loadMe = useCallback(async () => {
    try {
      const data = await apiFetch<MeResponse>("/api/v1/me");
      setMe(data);
    } catch (err) {
      setMe(null);
      if (err instanceof ClientApiError && err.code === "SESSION_REVOKED") {
        setRevokedNotice(err.message);
      }
    } finally {
      setLoadingSession(false);
    }
  }, []);

  const loadWeekAndCategories = useCallback(async (targetWeekStart: string) => {
    setLoadingWeek(true);
    setErrorBanner(null);
    try {
      const [summaryRes, catRes] = await Promise.all([
        apiFetch<WeekSummary>(`/api/v1/weeks/${targetWeekStart}`),
        apiFetch<{ categories: CategoryOption[] }>("/api/v1/categories"),
      ]);
      setWeekSummary(summaryRes);
      setCategories(catRes.categories);
    } catch (err) {
      if (err instanceof ClientApiError && err.status === 401) {
        setMe(null);
        if (err.code === "SESSION_REVOKED") setRevokedNotice(err.message);
      } else {
        setErrorBanner(err instanceof ClientApiError ? err.message : "Không thể tải dữ liệu tuần.");
      }
    } finally {
      setLoadingWeek(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  useEffect(() => {
    const onRevoked = (ev: Event) => {
      const detail = (ev as CustomEvent<{ message?: string }>).detail;
      setMe(null);
      setRevokedNotice(detail?.message ?? "Thiết bị này đã bị ngắt kết nối khỏi sổ.");
    };
    window.addEventListener("island:session-revoked", onRevoked);
    return () => window.removeEventListener("island:session-revoked", onRevoked);
  }, []);

  useEffect(() => {
    if (me) {
      loadWeekAndCategories(weekStart);
    }
  }, [me, weekStart, loadWeekAndCategories]);

  function handleAuthenticated(payload: LedgerCreatedPayload) {
    setRevokedNotice(null);
    setMe({ ledger: payload.ledger, device: payload.device });
    if (payload.recoveryCode) {
      setPendingRecoveryCode(payload.recoveryCode);
    }
  }

  async function handleDeleteTransaction(tx: WeekTransactionItem) {
    if (!window.confirm(`Xóa giao dịch "${tx.category.name}"?`)) return;
    try {
      await apiFetch(`/api/v1/transactions/${tx.id}`, { method: "DELETE" });
      await loadWeekAndCategories(weekStart);
    } catch (err) {
      setErrorBanner(err instanceof ClientApiError ? err.message : "Không thể xóa giao dịch.");
    }
  }

  if (loadingSession) {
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
    return <WelcomeScreen revokedNotice={revokedNotice} onAuthenticated={handleAuthenticated} />;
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

              {/* Filter chips */}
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
              onChanged={() => loadWeekAndCategories(weekStart)}
            />

            <OpeningBalanceModal
              open={openingModalOpen}
              weekStart={weekSummary.weekStart}
              weekEnd={weekSummary.weekEnd}
              initialAmount={weekSummary.openingAmount}
              initialNote={weekSummary.openingNote}
              suggestedCarryOver={weekSummary.suggestedCarryOver}
              onClose={() => setOpeningModalOpen(false)}
              onSaved={() => loadWeekAndCategories(weekStart)}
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
              onSaved={() => loadWeekAndCategories(weekStart)}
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
