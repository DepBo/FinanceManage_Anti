"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { IslandModal } from "@/components/ui/island-modal";
import { IslandButton } from "@/components/ui/island-button";
import { IslandInput } from "@/components/ui/island-input";
import { QuickAmountChips } from "@/components/ui/quick-amount-chips";
import { CategoryIcon } from "@/components/ui/category-icon";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { apiFetch } from "@/lib/client-api";
import {
  formatApiErrorMessage,
  getAppMessages,
  translateCategoryName,
} from "@/lib/i18n";
import { formatVnd, MAX_AMOUNT_VND } from "@/lib/money";
import { formatInputDigits } from "@/lib/quick-amounts";
import type { CategoryOption } from "@/components/ledger/transaction-composer-modal";
import type { RecurringBillItem } from "@/lib/bills";

interface BillFormModalProps {
  open: boolean;
  defaultMonth: string;
  categories: CategoryOption[];
  editingBill?: RecurringBillItem | null;
  onClose: () => void;
  onSaved: () => void;
}

export function BillFormModal({
  open,
  defaultMonth,
  categories,
  editingBill,
  onClose,
  onSaved,
}: BillFormModalProps) {
  const { locale } = useIslandApp();
  const t = getAppMessages(locale);
  const expenseCategories = categories.filter((c) => c.kind === "expense" && !c.isArchived);

  const [title, setTitle] = useState("");
  const [amountText, setAmountText] = useState("");
  const [dueDay, setDueDay] = useState("5");
  const [startMonth, setStartMonth] = useState(defaultMonth);
  const [categoryId, setCategoryId] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const initializedFor = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    // undefined means closed, null means a new draft.
    const target = open ? editingBill?.id ?? null : undefined;
    if (initializedFor.current === target) return;
    initializedFor.current = target;
    if (!open) return;
    if (editingBill) {
      setTitle(editingBill.title);
      setAmountText(formatInputDigits(String(editingBill.amount)));
      setDueDay(String(editingBill.dueDay));
      setStartMonth(editingBill.startMonth);
      setCategoryId(editingBill.category.id);
      setNote(editingBill.note ?? "");
    } else {
      setTitle("");
      setAmountText("");
      setDueDay("5");
      setStartMonth(defaultMonth);
      const preferred =
        expenseCategories.find((c) => c.icon === "home") ?? expenseCategories.find((c) => c.systemKey !== "piggy_bank");
      setCategoryId(preferred?.id ?? "");
      setNote("");
    }
    setError(null);
  }, [open, editingBill, defaultMonth, categories]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const digits = amountText.replace(/\D/g, "");
    const numeric = Number(digits);
    const parsedDay = Number(dueDay);
    if (!digits || !Number.isSafeInteger(numeric) || numeric < 1 || numeric > MAX_AMOUNT_VND) {
      setError(t.billModal.amountError(formatVnd(MAX_AMOUNT_VND)));
      return;
    }
    if (!Number.isInteger(parsedDay) || parsedDay < 1 || parsedDay > 31) {
      setError(t.billModal.dueDayError);
      return;
    }
    if (!categoryId) {
      setError(t.billModal.categoryError);
      return;
    }

    setSaving(true);
    try {
      if (editingBill) {
        await apiFetch(`/api/v1/bills/${editingBill.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            title: title.trim(),
            amount: numeric,
            dueDay: parsedDay,
            categoryId,
            note: note.trim() || null,
            effectiveMonth: defaultMonth,
          }),
        });
      } else {
        await apiFetch("/api/v1/bills", {
          method: "POST",
          body: JSON.stringify({
            title: title.trim(),
            amount: numeric,
            dueDay: parsedDay,
            startMonth,
            categoryId,
            note: note.trim() || null,
          }),
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(formatApiErrorMessage(err, locale, t.billModal.saveFailed));
    } finally {
      setSaving(false);
    }
  }

  return (
    <IslandModal
      open={open}
      onClose={onClose}
      size="lg"
      title={editingBill ? t.billModal.editTitle : t.billModal.newTitle}
      subtitle={
        editingBill ? t.billModal.editSubtitle(defaultMonth) : t.billModal.newSubtitle
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <IslandInput
            label={t.billModal.titleLabel}
            placeholder={t.billModal.titlePlaceholder}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            required
            data-modal-autofocus
          />

          <div>
            <IslandInput
              label={t.billModal.amountLabel}
              inputMode="numeric"
              placeholder={t.billModal.amountPlaceholder}
              value={amountText}
              onChange={(e) => setAmountText(formatInputDigits(e.target.value))}
              className="tabular-money text-lg"
              required
            />
            <QuickAmountChips value={amountText} onSelect={setAmountText} />
          </div>
        </div>

        <div className="grid grid-cols-2 items-end gap-3">
          <IslandInput
            label={t.billModal.dueDayLabel}
            type="number"
            min={1}
            max={31}
            value={dueDay}
            onChange={(e) => setDueDay(e.target.value)}
            required
          />
          {!editingBill ? (
            <IslandInput
              label={t.billModal.startMonthLabel}
              type="month"
              value={startMonth}
              onChange={(e) => setStartMonth(e.target.value)}
              required
            />
          ) : (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-bold text-island-bark">
                {t.billModal.startMonthLabel}
              </span>
              <div className="flex min-h-[46px] items-center rounded-[16px] border-2 border-dashed border-island-border bg-island-sand/50 px-3.5 text-sm font-bold text-island-bark-muted">
                {editingBill.startMonth}
              </div>
            </div>
          )}
        </div>

        <div>
          <p className="mb-1.5 text-sm font-bold text-island-bark">{t.billModal.categoryLabel}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {expenseCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryId(cat.id)}
                className={`flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[14px] border-2 px-2.5 py-1.5 text-left text-xs font-bold transition-colors ${
                  categoryId === cat.id
                    ? "border-island-leaf bg-island-leaf-soft text-island-bark"
                    : "border-island-border bg-island-card text-island-bark-muted hover:bg-island-sand/40"
                }`}
              >
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: cat.color }}
                >
                  <CategoryIcon name={cat.icon} className="h-3.5 w-3.5" />
                </span>
                <span className="truncate">
                  {translateCategoryName(cat.name, locale, cat.isDefault)}
                </span>
              </button>
            ))}
          </div>
        </div>

        <IslandInput
          label={t.billModal.noteLabel}
          placeholder={t.billModal.notePlaceholder}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={240}
        />

        {error ? (
          <p className="rounded-[14px] border-2 border-island-coral-soft-border bg-island-coral-soft px-3 py-2 text-sm font-bold text-island-coral">
            {error}
          </p>
        ) : null}

        <div className="flex gap-2.5 pt-1">
          <IslandButton variant="sand" fullWidth onClick={onClose}>
            {t.common.cancel}
          </IslandButton>
          <IslandButton type="submit" variant="leaf" fullWidth disabled={saving}>
            {saving ? t.common.saving : editingBill ? t.billModal.saveEditBtn : t.billModal.createBtn}
          </IslandButton>
        </div>
      </form>
    </IslandModal>
  );
}
