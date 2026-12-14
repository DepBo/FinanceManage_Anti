"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2, Zap } from "lucide-react";
import { IslandModal } from "@/components/ui/island-modal";
import { IslandButton } from "@/components/ui/island-button";
import { IslandInput } from "@/components/ui/island-input";
import { QuickAmountChips } from "@/components/ui/quick-amount-chips";
import { CategoryIcon } from "@/components/ui/category-icon";
import { MoneyText } from "@/components/ui/money-text";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { apiFetch } from "@/lib/client-api";
import {
  formatApiErrorMessage,
  getAppMessages,
  translateCategoryName,
} from "@/lib/i18n";
import { formatVnd, MAX_AMOUNT_VND } from "@/lib/money";
import { formatInputDigits } from "@/lib/quick-amounts";
import type { QuickPresetItem } from "@/lib/quick-presets";
import type { CategoryOption } from "@/components/ledger/transaction-composer-modal";
import type { WeekTransactionItem } from "@/lib/weeks";

interface QuickPresetsBarProps {
  presets: QuickPresetItem[];
  categories: CategoryOption[];
  defaultDate: string;
  layout?: "inline" | "rail";
  onPresetsChange: (next: QuickPresetItem[]) => void;
  onTransactionLogged: (tx: WeekTransactionItem) => void;
}

export function QuickPresetsBar({
  presets,
  categories,
  defaultDate,
  layout = "inline",
  onPresetsChange,
  onTransactionLogged,
}: QuickPresetsBarProps) {
  const { locale } = useIslandApp();
  const t = getAppMessages(locale);
  const qp = t.quickPresets;

  // Confirm modal state
  const [confirmPreset, setConfirmPreset] = useState<QuickPresetItem | null>(null);
  const [confirmDate, setConfirmDate] = useState(defaultDate);
  const [logging, setLogging] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  // Create / Edit preset modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingPreset, setEditingPreset] = useState<QuickPresetItem | null>(null);
  const [type, setType] = useState<"expense" | "income">("expense");
  const [amountText, setAmountText] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const visibleCategories = categories.filter((c) => c.kind === type && !c.isArchived);

  useEffect(() => {
    if (confirmPreset) {
      setConfirmDate(defaultDate);
      setConfirmError(null);
    }
  }, [confirmPreset, defaultDate]);

  function openCreateModal() {
    setEditingPreset(null);
    setType("expense");
    setAmountText("");
    const firstExpenseCat = categories.find((c) => c.kind === "expense" && !c.isArchived && c.systemKey !== "piggy_bank");
    setCategoryId(firstExpenseCat?.id ?? "");
    setNote("");
    setFormError(null);
    setFormOpen(true);
  }

  function openEditModal(preset: QuickPresetItem) {
    setConfirmPreset(null);
    setEditingPreset(preset);
    setType(preset.type);
    setAmountText(formatInputDigits(String(preset.amount)));
    setCategoryId(preset.category.id);
    setNote(preset.note ?? "");
    setFormError(null);
    setFormOpen(true);
  }

  function handleSwitchType(nextType: "expense" | "income") {
    if (nextType === type) return;
    setType(nextType);
    const firstCat = categories.find((c) => c.kind === nextType && !c.isArchived && c.systemKey !== "piggy_bank");
    setCategoryId(firstCat?.id ?? "");
    setFormError(null);
  }

  async function handleConfirmLog() {
    if (!confirmPreset || logging) return;
    setLogging(true);
    setConfirmError(null);
    try {
      const res = await apiFetch<{ transaction: WeekTransactionItem }>("/api/v1/transactions", {
        method: "POST",
        body: JSON.stringify({
          type: confirmPreset.type,
          amount: confirmPreset.amount,
          categoryId: confirmPreset.category.id,
          occurredOn: confirmDate || defaultDate,
          note: confirmPreset.note,
        }),
      });
      onTransactionLogged(res.transaction);
      setConfirmPreset(null);
    } catch (err) {
      setConfirmError(formatApiErrorMessage(err, locale, qp.logFailed));
    } finally {
      setLogging(false);
    }
  }

  async function handleSavePreset(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const digits = amountText.replace(/[^\d]/g, "");
    const amount = Number(digits);
    if (!digits || !Number.isSafeInteger(amount) || amount < 1 || amount > MAX_AMOUNT_VND) {
      setFormError(t.txModal.amountError(formatVnd(MAX_AMOUNT_VND)));
      return;
    }
    if (!categoryId) {
      setFormError(t.txModal.categoryError);
      return;
    }

    setSaving(true);
    try {
      if (editingPreset) {
        const res = await apiFetch<{ preset: QuickPresetItem }>(
          `/api/v1/quick-presets/${editingPreset.id}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              type,
              amount,
              categoryId,
              note: note.trim() || null,
            }),
          }
        );
        onPresetsChange(presets.map((p) => (p.id === res.preset.id ? res.preset : p)));
      } else {
        const res = await apiFetch<{ preset: QuickPresetItem }>("/api/v1/quick-presets", {
          method: "POST",
          body: JSON.stringify({
            type,
            amount,
            categoryId,
            note: note.trim() || null,
          }),
        });
        onPresetsChange([...presets, res.preset]);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(formatApiErrorMessage(err, locale, qp.saveFailed));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePreset(preset: QuickPresetItem) {
    const label =
      preset.note ||
      translateCategoryName(preset.category.name, locale, preset.category.isDefault);
    if (!window.confirm(qp.deletePresetConfirm(label))) return;

    setDeleting(true);
    setConfirmError(null);
    setFormError(null);
    try {
      await apiFetch(`/api/v1/quick-presets/${preset.id}`, { method: "DELETE" });
      onPresetsChange(presets.filter((p) => p.id !== preset.id));
      setConfirmPreset(null);
      setFormOpen(false);
    } catch (err) {
      const msg = formatApiErrorMessage(err, locale, qp.deleteFailed);
      setConfirmError(msg);
      setFormError(msg);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      {layout === "rail" ? (
        <section
          aria-label={qp.sectionTitle}
          className="island-card-surface flex flex-col gap-2.5 p-3"
        >
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-island-bark-muted">
              <Zap className="h-3.5 w-3.5 text-island-honey-ink" />
              <span>{qp.sectionTitle}</span>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              aria-label={qp.addBtn}
              title={qp.addBtn}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-sand text-island-bark transition-colors hover:border-island-leaf hover:bg-island-leaf-soft hover:text-island-leaf"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {presets.length === 0 ? (
            <p className="px-0.5 text-xs font-semibold leading-relaxed text-island-bark-muted/85">
              {qp.emptyHint}
            </p>
          ) : (
            <div className="flex max-h-[280px] flex-col gap-1.5 overflow-y-auto pb-1 pr-0.5 pt-0.5">
              {presets.map((preset) => {
                const label =
                  preset.note ||
                  translateCategoryName(
                    preset.category.name,
                    locale,
                    preset.category.isDefault
                  );
                const isExpense = preset.type === "expense";
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setConfirmPreset(preset)}
                    className="group flex w-full cursor-pointer items-center gap-2 rounded-[16px] border-2 border-island-border bg-island-sand/75 px-2.5 py-1.5 text-left shadow-[0_2px_0_var(--island-border)] transition-all hover:-translate-y-[1px] hover:border-island-honey-deep hover:bg-island-sand active:translate-y-[1px] active:shadow-none"
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[10px] text-white"
                      style={{ backgroundColor: preset.category.color }}
                    >
                      <CategoryIcon name={preset.category.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-extrabold leading-tight text-island-bark">
                        {label}
                      </span>
                      <MoneyText
                        amount={isExpense ? -preset.amount : preset.amount}
                        signed
                        tone={isExpense ? "expense" : "income"}
                        className="mt-0.5 block text-[11px]"
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={openCreateModal}
            className="flex w-full cursor-pointer items-center justify-center gap-1 rounded-[14px] border-2 border-dashed border-island-border bg-transparent px-2.5 py-2 text-xs font-extrabold text-island-bark-muted transition-colors hover:border-island-leaf hover:bg-island-leaf-soft hover:text-island-bark"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{qp.addBtn}</span>
          </button>
        </section>
      ) : (
        <div className="mt-4 border-t-2 border-dashed border-island-border pt-3.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-island-bark-muted">
              <Zap className="h-3.5 w-3.5 text-island-honey-ink" />
              <span>{qp.sectionTitle}</span>
            </div>
            {presets.length === 0 ? (
              <span className="truncate text-[11px] font-semibold text-island-bark-muted/80">
                {qp.emptyHint}
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {presets.map((preset) => {
              const label =
                preset.note ||
                translateCategoryName(preset.category.name, locale, preset.category.isDefault);
              const isExpense = preset.type === "expense";
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setConfirmPreset(preset)}
                  className="group inline-flex max-w-full cursor-pointer items-center gap-2 rounded-full border-2 border-island-border bg-island-card py-1 pl-1.5 pr-3 text-left shadow-[0_2px_0_var(--island-border)] transition-all hover:-translate-y-[1px] hover:border-island-honey-deep hover:bg-island-sand/70 active:translate-y-[1px] active:shadow-none"
                >
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: preset.category.color }}
                  >
                    <CategoryIcon name={preset.category.icon} className="h-3.5 w-3.5" />
                  </span>
                  <span className="max-w-[130px] truncate text-xs font-extrabold text-island-bark">
                    {label}
                  </span>
                  <MoneyText
                    amount={isExpense ? -preset.amount : preset.amount}
                    signed
                    tone={isExpense ? "expense" : "income"}
                    className="shrink-0 text-xs"
                  />
                </button>
              );
            })}

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border-2 border-dashed border-island-border bg-island-sand/50 px-3 py-1.5 text-xs font-extrabold text-island-bark-muted transition-colors hover:border-island-leaf hover:bg-island-leaf-soft hover:text-island-bark"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{qp.addBtn}</span>
            </button>
          </div>
        </div>
      )}

      {/* 1-Tap Confirm Modal */}
      <IslandModal
        open={Boolean(confirmPreset)}
        onClose={() => {
          if (!logging && !deleting) setConfirmPreset(null);
        }}
        title={qp.confirmTitle}
      >
        {confirmPreset ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-[20px] border-2 border-island-border bg-island-sand/70 p-3.5">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                style={{ backgroundColor: confirmPreset.category.color }}
              >
                <CategoryIcon name={confirmPreset.category.icon} className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-base font-extrabold text-island-bark">
                  {confirmPreset.note ||
                    translateCategoryName(
                      confirmPreset.category.name,
                      locale,
                      confirmPreset.category.isDefault
                    )}
                </p>
                <p className="truncate text-xs font-bold text-island-bark-muted">
                  {translateCategoryName(
                    confirmPreset.category.name,
                    locale,
                    confirmPreset.category.isDefault
                  )}
                </p>
              </div>
              <MoneyText
                amount={
                  confirmPreset.type === "expense"
                    ? -confirmPreset.amount
                    : confirmPreset.amount
                }
                signed
                tone={confirmPreset.type === "expense" ? "expense" : "income"}
                className="shrink-0 text-lg"
              />
            </div>

            <IslandInput
              label={qp.confirmDateLabel}
              type="date"
              value={confirmDate}
              onChange={(e) => setConfirmDate(e.target.value)}
            />

            {confirmError ? (
              <p className="text-sm font-bold text-island-coral" role="alert">
                {confirmError}
              </p>
            ) : null}

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEditModal(confirmPreset)}
                  disabled={logging || deleting}
                  aria-label={qp.editPresetBtn}
                  title={qp.editPresetBtn}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-sand text-island-bark-muted transition-colors hover:border-island-bark hover:text-island-bark disabled:opacity-50"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeletePreset(confirmPreset)}
                  disabled={logging || deleting}
                  aria-label={qp.deletePresetBtn}
                  title={qp.deletePresetBtn}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-sand text-island-bark-muted transition-colors hover:border-island-coral hover:bg-island-coral-soft hover:text-island-coral disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-1 justify-end gap-2">
                <IslandButton
                  type="button"
                  variant="sand"
                  onClick={() => setConfirmPreset(null)}
                  disabled={logging || deleting}
                >
                  {t.common.cancel}
                </IslandButton>
                <IslandButton
                  type="button"
                  variant={confirmPreset.type === "expense" ? "honey" : "leaf"}
                  disabled={logging || deleting}
                  onClick={() => void handleConfirmLog()}
                >
                  {logging ? t.common.saving : qp.confirmBtn}
                </IslandButton>
              </div>
            </div>
          </div>
        ) : null}
      </IslandModal>

      {/* Create / Edit Quick Preset Modal */}
      <IslandModal
        open={formOpen}
        onClose={() => {
          if (!saving && !deleting) setFormOpen(false);
        }}
        title={editingPreset ? qp.editTitle : qp.createTitle}
      >
        <form onSubmit={handleSavePreset} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-full border-2 border-island-border bg-island-sand p-1">
            <button
              type="button"
              onClick={() => handleSwitchType("expense")}
              className={`cursor-pointer rounded-full py-2 text-sm font-extrabold transition-all ${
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
              className={`cursor-pointer rounded-full py-2 text-sm font-extrabold transition-all ${
                type === "income"
                  ? "bg-island-leaf text-white shadow-[0_2px_0_var(--island-leaf-deep)]"
                  : "text-island-bark-muted hover:text-island-bark"
              }`}
            >
              {t.txModal.incomeToggle}
            </button>
          </div>

          <div className="space-y-2">
            <IslandInput
              label={t.txModal.amountLabel}
              inputMode="numeric"
              placeholder={t.txModal.amountPlaceholder}
              value={amountText}
              onChange={(e) => setAmountText(formatInputDigits(e.target.value))}
              data-modal-autofocus
            />
            <QuickAmountChips value={amountText} onSelect={setAmountText} />
          </div>

          <IslandInput
            label={qp.noteLabel}
            placeholder={qp.notePlaceholder}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={120}
          />

          <div>
            <p className="mb-1.5 text-sm font-bold text-island-bark">
              {t.txModal.categoryLabel}
            </p>
            <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto pr-1">
              {visibleCategories.map((cat) => {
                const selected = cat.id === categoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`flex cursor-pointer items-center gap-2 rounded-2xl border-2 px-3 py-2 text-left text-sm font-bold transition-colors ${
                      selected
                        ? "border-island-leaf bg-island-leaf-soft text-island-bark"
                        : "border-island-border bg-island-card text-island-bark hover:bg-island-sand/70"
                    }`}
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white"
                      style={{ backgroundColor: cat.color }}
                    >
                      <CategoryIcon name={cat.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate">
                      {translateCategoryName(cat.name, locale, cat.isDefault)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {formError ? (
            <p className="text-sm font-bold text-island-coral" role="alert">
              {formError}
            </p>
          ) : null}

          <div className="flex items-center gap-2 pt-1">
            {editingPreset ? (
              <IslandButton
                type="button"
                variant="coral"
                disabled={saving || deleting}
                onClick={() => void handleDeletePreset(editingPreset)}
              >
                <Trash2 className="h-4 w-4" />
              </IslandButton>
            ) : null}
            <IslandButton
              type="button"
              variant="sand"
              fullWidth
              onClick={() => setFormOpen(false)}
              disabled={saving || deleting}
            >
              {t.common.cancel}
            </IslandButton>
            <IslandButton
              type="submit"
              variant={type === "expense" ? "honey" : "leaf"}
              fullWidth
              disabled={saving || deleting}
            >
              {saving ? t.common.saving : editingPreset ? qp.saveEditBtn : qp.saveBtn}
            </IslandButton>
          </div>
        </form>
      </IslandModal>
    </>
  );
}
