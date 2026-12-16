"use client";

import { useEffect, useState, type FormEvent } from "react";
import { IslandModal } from "@/components/ui/island-modal";
import { IslandInput } from "@/components/ui/island-input";
import { IslandButton } from "@/components/ui/island-button";
import { QuickAmountChips } from "@/components/ui/quick-amount-chips";
import { CategoryIcon } from "@/components/ui/category-icon";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { apiFetch } from "@/lib/client-api";
import { emitCapaEvent } from "@/lib/capa-events";
import { formatApiErrorMessage, getAppMessages } from "@/lib/i18n";
import { formatVnd, MAX_AMOUNT_VND } from "@/lib/money";
import { formatInputDigits } from "@/lib/quick-amounts";
import type { SavingsGoalItem, SavingsGoalsSummary } from "@/lib/savings-goals";
import type { WeekTransactionItem } from "@/lib/weeks";

const GOAL_PRESET_CATEGORIES = [
  { icon: "piggy-bank", color: "#E8A838", vi: "Heo đất", en: "Piggy Bank" },
  { icon: "plane", color: "#2DB6A3", vi: "Du lịch", en: "Travel" },
  { icon: "smartphone", color: "#4A90E2", vi: "Công nghệ", en: "Tech" },
  { icon: "shopping-bag", color: "#D96BA0", vi: "Mua sắm", en: "Shopping" },
  { icon: "home", color: "#4E9F68", vi: "Nhà cửa", en: "Home" },
  { icon: "bike", color: "#6BBCD1", vi: "Xe cộ", en: "Vehicle" },
  { icon: "heart-pulse", color: "#E05A5A", vi: "Dự phòng", en: "Emergency" },
  { icon: "graduation-cap", color: "#7C6AE6", vi: "Học tập", en: "Education" },
  { icon: "gift", color: "#F28B50", vi: "Quà tặng", en: "Gifts" },
  { icon: "sparkles", color: "#8D6E63", vi: "Khác", en: "Other" },
] as const;

interface SavingsGoalFormModalProps {
  open: boolean;
  editingGoal: SavingsGoalItem | null;
  onClose: () => void;
  onSaved: (summary: SavingsGoalsSummary) => void;
}

export function SavingsGoalFormModal({
  open,
  editingGoal,
  onClose,
  onSaved,
}: SavingsGoalFormModalProps) {
  const { locale } = useIslandApp();
  const t = getAppMessages(locale);
  const s = t.savings;

  const [title, setTitle] = useState("");
  const [targetText, setTargetText] = useState("");
  const [icon, setIcon] = useState<string>("piggy-bank");
  const [color, setColor] = useState<string>("#E8A838");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingGoal) {
      setTitle(editingGoal.title);
      setTargetText(
        editingGoal.targetAmount ? formatInputDigits(String(editingGoal.targetAmount)) : ""
      );
      setIcon(editingGoal.icon);
      setColor(editingGoal.color);
    } else {
      setTitle("");
      setTargetText("");
      setIcon("plane");
      setColor("#2DB6A3");
    }
    setError(null);
  }, [open, editingGoal]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError(null);

    const trimmed = title.trim();
    if (!trimmed) {
      setError(s.missingTitleError);
      return;
    }

    const digits = targetText.replace(/\D/g, "");
    let targetAmount: number | null = null;
    if (digits.length > 0) {
      const parsed = Number(digits);
      if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > MAX_AMOUNT_VND) {
        setError(s.invalidTargetError);
        return;
      }
      targetAmount = parsed;
    }

    setSaving(true);
    try {
      const res = editingGoal
        ? await apiFetch<{ id: string; summary: SavingsGoalsSummary }>(
            `/api/v1/savings-goals/${editingGoal.id}`,
            {
              method: "PATCH",
              body: JSON.stringify({ title: trimmed, targetAmount, icon, color }),
            }
          )
        : await apiFetch<{ id: string; summary: SavingsGoalsSummary }>(
            "/api/v1/savings-goals",
            {
              method: "POST",
              body: JSON.stringify({ title: trimmed, targetAmount, icon, color }),
            }
          );
      onSaved(res.summary);
      if (!editingGoal) emitCapaEvent({ trigger: "piggy_created" });
      onClose();
    } catch (err) {
      setError(formatApiErrorMessage(err, locale, s.saveFailed));
    } finally {
      setSaving(false);
    }
  }

  return (
    <IslandModal
      open={open}
      onClose={saving ? undefined : onClose}
      title={editingGoal ? s.editModalTitle : s.createModalTitle}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <IslandInput
          label={s.titleLabel}
          placeholder={s.titlePlaceholder}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          required
          data-modal-autofocus
        />

        <div>
          <IslandInput
            label={s.targetLabel}
            inputMode="numeric"
            placeholder={s.targetPlaceholder}
            value={targetText}
            onChange={(e) => setTargetText(formatInputDigits(e.target.value))}
            className="tabular-money text-xl"
          />
          <QuickAmountChips value={targetText} onSelect={setTargetText} />
        </div>

        <div>
          <p className="mb-2 text-sm font-bold text-island-bark">{t.txModal.categoryLabel}</p>
          <div className="grid grid-cols-2 gap-2">
            {GOAL_PRESET_CATEGORIES.map((cat) => {
              const selected = icon === cat.icon;
              const label = locale === "en" ? cat.en : cat.vi;
              return (
                <button
                  key={cat.icon}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setIcon(cat.icon);
                    setColor(cat.color);
                  }}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[16px] border-2 px-3 py-2 text-left text-sm font-bold transition-colors ${
                    selected
                      ? "border-island-leaf bg-island-leaf-soft text-island-bark"
                      : "border-island-border bg-island-card text-island-bark-muted hover:bg-island-sand/70"
                  }`}
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: cat.color }}
                  >
                    <CategoryIcon name={cat.icon} className="h-4 w-4" />
                  </span>
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {error ? (
          <p className="rounded-[14px] border-2 border-island-coral-soft-border bg-island-coral-soft px-3 py-2 text-sm font-bold text-island-coral">
            {error}
          </p>
        ) : null}

        <div className="flex gap-2.5 pt-1">
          <IslandButton variant="sand" fullWidth onClick={onClose} disabled={saving}>
            {t.common.cancel}
          </IslandButton>
          <IslandButton type="submit" variant="leaf" fullWidth disabled={saving || !title.trim()}>
            {saving ? t.common.saving : editingGoal ? s.saveGoalBtn : s.createGoalBtn}
          </IslandButton>
        </div>
      </form>
    </IslandModal>
  );
}

interface SavingsTransferModalProps {
  open: boolean;
  mode: "deposit" | "withdraw";
  goal: SavingsGoalItem | null;
  defaultDate: string;
  onClose: () => void;
  onCompleted: (tx: WeekTransactionItem, summary: SavingsGoalsSummary) => void;
}

export function SavingsTransferModal({
  open,
  mode,
  goal,
  defaultDate,
  onClose,
  onCompleted,
}: SavingsTransferModalProps) {
  const { locale } = useIslandApp();
  const t = getAppMessages(locale);
  const s = t.savings;

  const [amountText, setAmountText] = useState("");
  const [occurredOn, setOccurredOn] = useState(defaultDate);
  const [note, setNote] = useState("");
  const [markCompleted, setMarkCompleted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setAmountText("");
    setOccurredOn(defaultDate);
    setNote("");
    setMarkCompleted(false);
    setError(null);
  }, [open, defaultDate, goal?.id, mode]);

  if (!goal) return null;

  const goalDisplayTitle = goal.isDefault ? s.defaultGoalTitle : goal.title;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving || !goal) return;
    setError(null);

    const digits = amountText.replace(/\D/g, "");
    const numeric = Number(digits);
    if (!digits || !Number.isSafeInteger(numeric) || numeric < 1 || numeric > MAX_AMOUNT_VND) {
      setError(t.txModal.amountError(formatVnd(MAX_AMOUNT_VND)));
      return;
    }
    if (mode === "withdraw" && numeric > goal.savedAmount) {
      setError(s.insufficientError);
      return;
    }

    setSaving(true);
    try {
      const endpoint =
        mode === "deposit"
          ? `/api/v1/savings-goals/${goal.id}/deposit`
          : `/api/v1/savings-goals/${goal.id}/withdraw`;
      const res = await apiFetch<{
        transaction: WeekTransactionItem;
        summary: SavingsGoalsSummary;
      }>(endpoint, {
        method: "POST",
        body: JSON.stringify({
          amount: numeric,
          occurredOn,
          note: note.trim() || undefined,
          ...(mode === "withdraw" && !goal.isDefault && goal.status === "active" ? { markCompleted } : {}),
        }),
      });
      onCompleted(res.transaction, res.summary);
      emitCapaEvent({
        trigger: mode === "deposit" ? "piggy_deposit" : "piggy_withdraw",
        amount: res.transaction.amount,
      });
      onClose();
    } catch (err) {
      setError(formatApiErrorMessage(err, locale, s.transferFailed));
    } finally {
      setSaving(false);
    }
  }

  return (
    <IslandModal
      open={open}
      onClose={saving ? undefined : onClose}
      title={
        mode === "deposit"
          ? s.depositModalTitle(goalDisplayTitle)
          : s.withdrawModalTitle(goalDisplayTitle)
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border-2 border-island-border bg-island-sand/70 px-3.5 py-2.5 text-sm font-bold text-island-bark">
          <span>{s.availableBalance(formatVnd(goal.savedAmount))}</span>
          {mode === "withdraw" && goal.savedAmount > 0 && goal.savedAmount <= MAX_AMOUNT_VND ? (
            <button
              type="button"
              onClick={() => setAmountText(formatInputDigits(String(goal.savedAmount)))}
              className="cursor-pointer rounded-full border border-island-leaf-soft-border bg-island-leaf-soft px-2.5 py-0.5 text-xs font-extrabold text-island-leaf-ink hover:brightness-95"
            >
              {s.withdrawAllChip}
            </button>
          ) : null}
        </div>

        <div>
          <IslandInput
            label={s.amountLabel}
            inputMode="numeric"
            placeholder="0"
            value={amountText}
            onChange={(e) => setAmountText(formatInputDigits(e.target.value))}
            className="tabular-money text-2xl"
            required
            data-modal-autofocus
          />
          <QuickAmountChips value={amountText} onSelect={setAmountText} />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <IslandInput
            label={s.dateLabel}
            type="date"
            value={occurredOn}
            onChange={(e) => setOccurredOn(e.target.value)}
            required
          />
          <IslandInput
            label={s.noteLabel}
            placeholder={
              mode === "deposit" ? s.depositNotePlaceholder : s.withdrawNotePlaceholder
            }
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={240}
          />
        </div>

        {mode === "withdraw" && !goal.isDefault && goal.status === "active" ? (
          <label className="flex cursor-pointer items-center gap-2.5 rounded-[14px] border-2 border-island-border bg-island-card px-3.5 py-2.5 text-sm font-bold text-island-bark">
            <input
              type="checkbox"
              checked={markCompleted}
              onChange={(e) => setMarkCompleted(e.target.checked)}
              className="h-4 w-4 accent-island-leaf"
            />
            <span>{s.markCompletedLabel}</span>
          </label>
        ) : null}

        {error ? (
          <p className="rounded-[14px] border-2 border-island-coral-soft-border bg-island-coral-soft px-3 py-2 text-sm font-bold text-island-coral">
            {error}
          </p>
        ) : null}

        <div className="flex gap-2.5 pt-1">
          <IslandButton variant="sand" fullWidth onClick={onClose} disabled={saving}>
            {t.common.cancel}
          </IslandButton>
          <IslandButton
            type="submit"
            variant={mode === "deposit" ? "honey" : "leaf"}
            fullWidth
            disabled={saving || (mode === "withdraw" && goal.savedAmount <= 0)}
          >
            {saving
              ? t.common.saving
              : mode === "deposit"
                ? s.depositSubmitBtn
                : s.withdrawSubmitBtn}
          </IslandButton>
        </div>
      </form>
    </IslandModal>
  );
}
