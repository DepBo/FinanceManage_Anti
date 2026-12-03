"use client";

import { useCallback, useEffect, useState } from "react";
import { IslandShell } from "@/components/ui/island-shell";
import { IslandCard } from "@/components/ui/island-card";
import { WelcomeScreen, type LedgerCreatedPayload } from "@/components/onboarding/welcome-screen";
import { RecoveryCodeModal } from "@/components/onboarding/recovery-code-modal";
import { WeekBalanceHero } from "@/components/ledger/week-balance-hero";
import { OpeningBalanceModal } from "@/components/ledger/opening-balance-modal";
import {
  TransactionComposerModal,
  type CategoryOption,
} from "@/components/ledger/transaction-composer-modal";
import { TransactionList } from "@/components/ledger/transaction-list";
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
              <div className="mb-2.5 flex items-center justify-between px-1">
                <h2 className="font-display text-xl font-extrabold text-island-bark">
                  Nhật ký tuần này
                </h2>
                {loadingWeek ? (
                  <span className="text-xs font-bold text-island-bark-muted">Đang cập nhật...</span>
                ) : null}
              </div>

              <TransactionList
                transactions={weekSummary.transactions}
                onEdit={(tx) => {
                  setEditingTx(tx);
                  setComposerType(tx.type);
                  setComposerOpen(true);
                }}
                onDelete={handleDeleteTransaction}
              />
            </section>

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
