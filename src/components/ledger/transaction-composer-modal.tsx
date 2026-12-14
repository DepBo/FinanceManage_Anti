"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Sparkles } from "lucide-react";
import { IslandModal } from "@/components/ui/island-modal";
import { IslandButton } from "@/components/ui/island-button";
import { IslandInput } from "@/components/ui/island-input";
import { QuickAmountChips } from "@/components/ui/quick-amount-chips";
import { CategoryIcon } from "@/components/ui/category-icon";
import { useIslandApp, useResource } from "@/components/providers/island-app-provider";
import { apiFetch } from "@/lib/client-api";
import {
  formatApiErrorMessage,
  getAppMessages,
  translateCategoryName,
} from "@/lib/i18n";
import { formatVnd, MAX_AMOUNT_VND } from "@/lib/money";
import { formatInputDigits } from "@/lib/quick-amounts";
import type { SavingsGoalsSummary } from "@/lib/savings-goals";
import type { WeekTransactionItem } from "@/lib/weeks";

export interface CategoryOption {
  id: string;
  name: string;
  kind: "expense" | "income";
  icon: string;
  color: string;
  systemKey?: string | null;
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
  const [savingsGoalId, setSavingsGoalId] = useState<string | null>(null);
  const [occurredOn, setOccurredOn] = useState(defaultDate);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const visibleCategories = categories.filter((c) => c.kind === type && !c.isArchived);
  const selectedCategory = visibleCategories.find((c) => c.id === categoryId) ?? null;
  const isPiggyBankSelected =
    type === "expense" && selectedCategory?.systemKey === "piggy_bank";

  const savingsSummary = useResource<SavingsGoalsSummary>(
    "savingsGoals",
    open && isPiggyBankSelected,
    (err) => setError(formatApiErrorMessage(err, locale, t.savings.loadFailed))
  );
  const activeGoals = (savingsSummary?.goals ?? []).filter(
    (g) => g.status === "active" || (editingTx?.type === "expense" && g.id === editingTx.savingsGoalId)
  );
  const defaultGoalId = activeGoals.find((g) => g.isDefault)?.id ?? null;
  const effectiveGoalId = isPiggyBankSelected ? savingsGoalId ?? defaultGoalId : null;
  const missingGoal = isPiggyBankSelected && !activeGoals.some((g) => g.id === effectiveGoalId);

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
      setSavingsGoalId(editingTx.savingsGoalId ?? null);
      setOccurredOn(editingTx.occurredOn);
      setNote(editingTx.note ?? "");
    } else {
      setType(initialType);
      setAmountText("");
      const firstCat =
        categories.find((c) => c.kind === initialType && !c.isArchived && c.systemKey !== "piggy_bank") ??
        categories.find((c) => c.kind === initialType && !c.isArchived);
      setCategoryId(firstCat?.id ?? "");
      setSavingsGoalId(null);
      setOccurredOn(defaultDate);
      setNote("");
    }
    setError(null);
  }, [open, initialType, defaultDate, editingTx, categories]);

  function handleSwitchType(nextType: "expense" | "income") {
    if (nextType === type) return;
    setSavingsGoalId(null);
    setType(nextType);
    const firstCat = categories.find((c) => c.kind === nextType && !c.isArchived && c.systemKey !== "piggy_bank");
    setCategoryId(firstCat?.id ?? "");
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving || missingGoal) return;
    setError(null);

    const digits = amountText.replace(/\D/g, "");
    const numeric = Number(digits);
    if (!digits || !Number.isSafeInteger(numeric) || numeric < 1 || numeric > MAX_AMOUNT_VND) {
      setError(t.txModal.amountError(formatVnd(MAX_AMOUNT_VND)));
      return;
    }
    if (!selectedCategory) {
      setError(t.txModal.categoryError);
      return;
    }

    setSaving(true);
    try {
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
              savingsGoalId: effectiveGoalId,
            }),
          }
        );
        const enriched: WeekTransactionItem = {
          ...res.transaction,
          category: {
            ...res.transaction.category,
            isDefault: res.transaction.category.isDefault ?? selectedCategory.isDefault,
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
            savingsGoalId: effectiveGoalId,
          }),
        });
        const enriched: WeekTransactionItem = {
          ...res.transaction,
          category: {
            ...res.transaction.category,
            isDefault: res.transaction.category.isDefault ?? selectedCategory.isDefault,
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
      onClose={saving ? undefined : onClose}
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
              const isPiggy = cat.systemKey === "piggy_bank";
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategoryId(cat.id);
                    if (!isPiggy) setSavingsGoalId(null);
                  }}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[16px] border-2 px-3 py-2 text-left text-sm font-bold transition-colors ${
                    isPiggy
                      ? selected
                        ? "border-[#D8961C] bg-[#FFF5D6] text-[#6B4209] shadow-[0_2px_0_#D8961C] dark:border-[#E5B853] dark:bg-[#3F3116] dark:text-[#FCE2A6]"
                        : "border-[#E6C88C] bg-[#FFFBF0] text-[#7D5112] hover:bg-[#FFF5D6] dark:hover:bg-[#3F3116] dark:border-[#6B5326] dark:bg-[#2F2616] dark:text-[#F4CE7C]"
                      : selected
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
                  <span className="min-w-0 flex-1 truncate">
                    {translateCategoryName(cat.name, locale, cat.isDefault)}
                  </span>
                  {isPiggy ? (
                    <span className="hidden shrink-0 items-center gap-0.5 rounded-full sm:inline-flex bg-[#F5CF74]/45 px-1.5 py-0.5 text-[10px] font-extrabold text-[#8A560B] dark:bg-[#5E471B] dark:text-[#FCE2A6]">
                      <Sparkles className="h-2.5 w-2.5" />
                      {t.savings.specialBadge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Goal Picker when special Piggy Bank category is selected */}
          {isPiggyBankSelected && activeGoals.length > 0 ? (
            <div className="mt-3 rounded-[16px] border-2 border-[#E6C88C] bg-[#FFFBF0] p-3 dark:border-[#6B5326] dark:bg-[#2F2616]">
              <p className="mb-2 text-xs font-extrabold text-[#8A560B] dark:text-[#F4CE7C]">
                {t.savings.selectGoalLabel}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeGoals.map((g) => {
                  const active = effectiveGoalId === g.id;
                  const label = g.isDefault ? t.savings.defaultGoalTitle : g.title;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSavingsGoalId(g.id)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 px-3 py-1 text-xs font-extrabold transition-colors ${
                        active
                          ? "border-[#D8961C] bg-[#E8A838] text-[#402900] shadow-[0_2px_0_#B57B14]"
                          : "border-[#E6C88C] bg-island-card text-island-bark hover:bg-[#FFF5D6] dark:border-[#6B5326] dark:hover:bg-[#3F3116]"
                      }`}
                    >
                      <CategoryIcon name={g.icon} className="h-3.5 w-3.5 shrink-0" />
                      <span className="max-w-[160px] truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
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
          <IslandButton variant="sand" fullWidth onClick={onClose} disabled={saving}>
            {t.common.cancel}
          </IslandButton>
          <IslandButton
            type="submit"
            variant={type === "expense" ? "honey" : "leaf"}
            fullWidth
            disabled={saving || missingGoal}
          >
            {saving ? t.common.saving : editingTx ? t.txModal.saveEditBtn : t.txModal.saveNewBtn}
          </IslandButton>
        </div>
      </form>
    </IslandModal>
  );
}
