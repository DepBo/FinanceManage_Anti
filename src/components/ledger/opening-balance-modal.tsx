"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Sparkles } from "lucide-react";
import { IslandModal } from "@/components/ui/island-modal";
import { IslandButton } from "@/components/ui/island-button";
import { IslandInput } from "@/components/ui/island-input";
import { QuickAmountChips } from "@/components/ui/quick-amount-chips";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { apiFetch } from "@/lib/client-api";
import { formatApiErrorMessage, formatDateShort, getAppMessages } from "@/lib/i18n";
import { formatVnd, MAX_AMOUNT_VND } from "@/lib/money";
import { formatInputDigits } from "@/lib/quick-amounts";

interface OpeningBalanceModalProps {
  open: boolean;
  weekStart: string;
  weekEnd: string;
  initialAmount: number;
  initialNote: string | null;
  suggestedCarryOver: number | null;
  onClose: () => void;
  onSaved: (targetWeek: string) => void;
}

export function OpeningBalanceModal({
  open,
  weekStart,
  weekEnd,
  initialAmount,
  initialNote,
  suggestedCarryOver,
  onClose,
  onSaved,
}: OpeningBalanceModalProps) {
  const { locale } = useIslandApp();
  const t = getAppMessages(locale);

  const [amountText, setAmountText] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmountText(initialAmount > 0 ? formatInputDigits(String(initialAmount)) : "");
    setNote(initialNote ?? "");
    setError(null);
  }, [open, initialAmount, initialNote]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const digits = amountText.replace(/\D/g, "");
    const numeric = digits === "" ? 0 : Number(digits);
    if (!Number.isSafeInteger(numeric) || numeric < 0 || numeric > MAX_AMOUNT_VND) {
      setError(t.openingModal.amountError(formatVnd(MAX_AMOUNT_VND)));
      return;
    }

    setSaving(true);
    try {
      await apiFetch(`/api/v1/weeks/${weekStart}`, {
        method: "PUT",
        body: JSON.stringify({
          openingAmount: numeric,
          note: note.trim() || null,
        }),
      });
      onSaved(weekStart);
      onClose();
    } catch (err) {
      setError(formatApiErrorMessage(err, locale, t.openingModal.saveFailed));
    } finally {
      setSaving(false);
    }
  }

  return (
    <IslandModal
      open={open}
      onClose={onClose}
      title={t.openingModal.title}
      subtitle={t.openingModal.subtitle(
        formatDateShort(weekStart, locale),
        formatDateShort(weekEnd, locale)
      )}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {suggestedCarryOver && suggestedCarryOver > 0 ? (
          <button
            type="button"
            onClick={() => setAmountText(formatInputDigits(String(suggestedCarryOver)))}
            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[18px] border-2 border-island-leaf-soft-border bg-island-leaf-soft px-4 py-3 text-left text-sm font-bold text-island-leaf-ink hover:brightness-98"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{t.openingModal.carryOverBtn}</span>
            </span>
            <span className="tabular-money">{formatVnd(suggestedCarryOver)}</span>
          </button>
        ) : null}

        <div>
          <IslandInput
            label={t.openingModal.amountLabel}
            inputMode="numeric"
            placeholder={t.openingModal.amountPlaceholder}
            value={amountText}
            onChange={(e) => setAmountText(formatInputDigits(e.target.value))}
            className="tabular-money text-xl"
            hint={t.openingModal.amountHint}
            data-modal-autofocus
          />
          <QuickAmountChips value={amountText} onSelect={setAmountText} />
        </div>

        <IslandInput
          label={t.openingModal.noteLabel}
          placeholder={t.openingModal.notePlaceholder}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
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
            {saving ? t.common.saving : t.openingModal.saveBtn}
          </IslandButton>
        </div>
      </form>
    </IslandModal>
  );
}
