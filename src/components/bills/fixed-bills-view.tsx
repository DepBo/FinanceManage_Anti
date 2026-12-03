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
import { formatDateShortVi, formatMonthVi, getCurrentMonth, shiftMonth } from "@/lib/dates";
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
  } = useIslandApp();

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
          clearSession(err.code === "SESSION_REVOKED" ? err.message : null);
        } else {
          setErrorBanner(err instanceof ClientApiError ? err.message : "Không thể tải khoản cố định.");
        }
      }
    },
    [getCached, setCached, clearSession]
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
    } catch (err) {
      if (prev) {
        setData(prev);
        setCached(cacheKey, prev);
      }
      setErrorBanner(err instanceof ClientApiError ? err.message : "Không thể thanh toán.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleUnpay(occ: BillOccurrenceItem) {
    if (!window.confirm(`Hoàn tác thanh toán "${occ.title}"? Giao dịch tương ứng cũng sẽ bị gỡ.`)) {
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
    } catch (err) {
      if (prev) {
        setData(prev);
        setCached(cacheKey, prev);
      }
      setErrorBanner(err instanceof ClientApiError ? err.message : "Không thể hoàn tác.");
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
      setErrorBanner(err instanceof ClientApiError ? err.message : "Không thể cập nhật trạng thái.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleStopRule(rule: RecurringBillItem) {
    if (
      !window.confirm(
        `Ngừng lặp "${rule.title}" từ ${formatMonthVi(month)}? Toàn bộ lịch sử đã thanh toán trước đó vẫn được giữ nguyên.`
      )
    ) {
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
      setErrorBanner(err instanceof ClientApiError ? err.message : "Không thể ngừng lặp.");
    }
  }

  if (loadingMe) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
        <IslandCard className="w-full text-center">
          <p className="font-display text-lg font-extrabold">Đang tải khoản cố định...</p>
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
                Chi tiêu cố định
              </h1>
              <p className="text-sm font-semibold text-island-bark-muted">
                Thanh toán 1 lần mỗi kỳ, tự trừ vào số dư tuần khi bấm Đã đóng.
              </p>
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
              <span>Thêm khoản cố định</span>
            </IslandButton>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-[18px] border-2 border-island-border bg-island-sand/70 px-3 py-2">
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              aria-label="Tháng trước"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-island-card text-island-bark hover:bg-island-cream"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span className="font-display text-lg font-extrabold text-island-bark">
              {formatMonthVi(month)}
            </span>
            <button
              type="button"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              aria-label="Tháng sau"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-island-card text-island-bark hover:bg-island-cream"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {data ? (
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-[16px] border-2 border-island-honey-soft-border bg-island-honey-soft p-3">
                <p className="text-xs font-bold text-island-honey-ink">Còn cần đóng ({data.summary.pendingCount})</p>
                <p className="mt-0.5 text-lg">
                  <MoneyText amount={data.summary.pendingTotal} tone="expense" />
                </p>
              </div>
              <div className="rounded-[16px] border-2 border-island-leaf-soft-border bg-island-leaf-soft p-3">
                <p className="text-xs font-bold text-island-leaf">Đã thanh toán ({data.summary.paidCount})</p>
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
            Cần đóng trong {formatMonthVi(month)}
          </h2>
          {pendingOccs.length === 0 ? (
            <IslandCard padding="md" className="text-center">
              <p className="text-sm font-bold text-island-bark-muted">
                Không còn khoản cố định nào chưa đóng trong tháng này.
              </p>
            </IslandCard>
          ) : (
            pendingOccs.map((occ) => (
              <IslandCard key={occ.id} padding="sm" className="flex flex-wrap items-center justify-between gap-3">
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
                      Hạn {formatDateShortVi(occ.dueDate)} • {occ.category.name}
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
                    <span>Đã đóng</span>
                  </IslandButton>
                  <button
                    type="button"
                    title="Bỏ qua kỳ này"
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
              Đã xong trong tháng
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
                    {occ.status === "paid" ? "Đã thanh toán" : "Đã bỏ qua kỳ này"} • Hạn{" "}
                    {formatDateShortVi(occ.dueDate)}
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
                      <span>Hoàn tác</span>
                    </IslandButton>
                  ) : (
                    <IslandButton
                      variant="sand"
                      size="sm"
                      disabled={busyId === occ.id}
                      onClick={() => handleSkip(occ, false)}
                    >
                      <span>Mở lại</span>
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
              Danh sách khoản lặp định kỳ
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
                            Đã ngừng từ {rule.stoppedFromMonth}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs font-semibold text-island-bark-muted">
                        Ngày {rule.dueDay} hàng tháng • Từ {rule.startMonth}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <MoneyText amount={rule.amount} className="mr-1 text-sm" />
                      {rule.isActive ? (
                        <>
                          <button
                            type="button"
                            aria-label={`Sửa ${rule.title}`}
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
                            aria-label={`Ngừng lặp ${rule.title}`}
                            onClick={() => handleStopRule(rule)}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-island-bark-muted hover:bg-[#FDECE9] hover:text-island-coral"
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
