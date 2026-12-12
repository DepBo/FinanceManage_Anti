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
import type { WeekTransactionItem } from "@/lib/weeks";

export interface CategoryOption {
  id: string;
  name: string;
  kind: "expense" | "income";
  icon: string;
  color: string;
  isDefault: boolean;
  isArchived: boolean;
}

interface TransactionComposerModalProps {
  open: boolean;
  initialType: "expense" | "income";
  defaultDate: string;
  categories: CategoryOption[];
  editingTx?: WeekTransactionItem | null;
  onClose: () => void;
  onSaved: (savedTx: WeekTransactionItem, isEdit: boolean) => void;
}

export function TransactionComposerModal({
  open,
  initialType,
  defaultDate,
  categories,
  editingTx,
  onClose,
  onSaved,
}: TransactionComposerModalProps) {
  const { locale } = useIslandApp();
  const t = getAppMessages(locale);

  const [type, setType] = useState<"expense" | "income">(initialType);
  const [amountText, setAmountText] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [occurredOn, setOccurredOn] = useState(defaultDate);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const visibleCategories = categories.filter((c) => c.kind === type && !c.isArchived);

  const initializedFor = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    // undefined means closed, null means a new draft.
    const target = open ? editingTx?.id ?? null : undefined;
    if (initializedFor.current === target) return;
    initializedFor.current = target;
    if (!open) return;
    if (editingTx) {
      setType(editingTx.type);
      setAmountText(formatInputDigits(String(editingTx.amount)));
      setCategoryId(editingTx.category.id);
      setOccurredOn(editingTx.occurredOn);
      setNote(editingTx.note ?? "");
    } else {
      setType(initialType);
      setAmountText("");
      const firstCat = categories.find((c) => c.kind === initialType && !c.isArchived);
      setCategoryId(firstCat?.id ?? "");
      setOccurredOn(defaultDate);
      setNote("");
    }
    setError(null);
  }, [open, initialType, defaultDate, editingTx, categories]);

  function handleSwitchType(nextType: "expense" | "income") {
    setType(nextType);
    const firstCat = categories.find((c) => c.kind === nextType && !c.isArchived);
    setCategoryId(firstCat?.id ?? "");
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const digits = amountText.replace(/\D/g, "");
    const numeric = Number(digits);
    if (!digits || !Number.isSafeInteger(numeric) || numeric < 1 || numeric > MAX_AMOUNT_VND) {
      setError(t.txModal.amountError(formatVnd(MAX_AMOUNT_VND)));
      return;
    }
    if (!categoryId) {
      setError(t.txModal.categoryError);
      return;
    }

    setSaving(true);
    try {
      const pickedCat = categories.find((c) => c.id === categoryId);
      if (editingTx) {
        const res = await apiFetch<{ transaction: WeekTransactionItem }>(
          `/api/v1/transactions/${editingTx.id}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              type,
              amount: numeric,
              categoryId,
              occurredOn,
              note: note.trim() || null,
            }),
          }
        );
        const enriched: WeekTransactionItem = {
          ...res.transaction,
          category: {
            ...res.transaction.category,
            isDefault: res.transaction.category.isDefault ?? pickedCat?.isDefault,
          },
        };
        onSaved(enriched, true);
      } else {
        const res = await apiFetch<{ transaction: WeekTransactionItem }>("/api/v1/transactions", {
          method: "POST",
          body: JSON.stringify({
            type,
            amount: numeric,
            categoryId,
            occurredOn,
            note: note.trim() || null,
          }),
        });
        const enriched: WeekTransactionItem = {
          ...res.transaction,
          category: {
            ...res.transaction.category,
            isDefault: res.transaction.category.isDefault ?? pickedCat?.isDefault,
          },
        };
        onSaved(enriched, false);
      }
      onClose();
    } catch (err) {
      setError(formatApiErrorMessage(err, locale, t.txModal.saveFailed));
    } finally {
      setSaving(false);
    }
  }

  return (
    <IslandModal
      open={open}
      onClose={onClose}
      title={
        editingTx
          ? t.txModal.editTitle
          : type === "expense"
            ? t.txModal.newExpenseTitle
            : t.txModal.newIncomeTitle
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Expense / Income toggle */}
        <div className="grid grid-cols-2 gap-2 rounded-full border-2 border-island-border bg-island-sand p-1">
          <button
            type="button"
            onClick={() => handleSwitchType("expense")}
            className={`min-h-[40px] cursor-pointer rounded-full text-sm font-bold transition-colors ${
              type === "expense"
                ? "bg-island-honey text-[#4B382A] shadow-[0_2px_0_var(--island-honey-deep)]"
                : "text-island-bark-muted hover:text-island-bark"
            }`}
          >
            {t.txModal.expenseToggle}
          </button>
          <button
            type="button"
            onClick={() => handleSwitchType("income")}
            className={`min-h-[40px] cursor-pointer rounded-full text-sm font-bold transition-colors ${
              type === "income"
                ? "bg-island-leaf text-white shadow-[0_2px_0_var(--island-leaf-deep)]"
                : "text-island-bark-muted hover:text-island-bark"
            }`}
          >
            {t.txModal.incomeToggle}
          </button>
        </div>

        <div>
          <IslandInput
            label={t.txModal.amountLabel}
            inputMode="numeric"
            placeholder={t.txModal.amountPlaceholder}
            value={amountText}
            onChange={(e) => setAmountText(formatInputDigits(e.target.value))}
            className="tabular-money text-2xl"
            required
            data-modal-autofocus
          />
          <QuickAmountChips value={amountText} onSelect={setAmountText} />
        </div>

        {/* Category Picker */}
        <div>
          <p className="mb-2 text-sm font-bold text-island-bark">{t.txModal.categoryLabel}</p>
          <div className="grid grid-cols-2 gap-2">
            {visibleCategories.map((cat) => {
              const selected = cat.id === categoryId;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(cat.id)}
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
                  <span className="truncate">
                    {translateCategoryName(cat.name, locale, cat.isDefault)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <IslandInput
            label={t.txModal.dateLabel}
            type="date"
            value={occurredOn}
            onChange={(e) => setOccurredOn(e.target.value)}
            required
          />
          <IslandInput
            label={t.txModal.noteLabel}
            placeholder={t.txModal.notePlaceholder}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={240}
          />
        </div>

        {error ? (
          <p className="rounded-[14px] border-2 border-island-coral-soft-border bg-island-coral-soft px-3 py-2 text-sm font-bold text-island-coral">
            {error}
          </p>
        ) : null}

        <div className="flex gap-2.5 pt-1">
          <IslandButton variant="sand" fullWidth onClick={onClose}>
            {t.common.cancel}
          </IslandButton>
          <IslandButton
            type="submit"
            variant={type === "expense" ? "honey" : "leaf"}
            fullWidth
            disabled={saving}
          >
            {saving ? t.common.saving : editingTx ? t.txModal.saveEditBtn : t.txModal.saveNewBtn}
          </IslandButton>
        </div>
      </form>
    </IslandModal>
  );
}
