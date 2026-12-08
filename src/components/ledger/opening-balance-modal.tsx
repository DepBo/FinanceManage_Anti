"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Sparkles } from "lucide-react";
import { IslandModal } from "@/components/ui/island-modal";
import { IslandButton } from "@/components/ui/island-button";
import { IslandInput } from "@/components/ui/island-input";
import { QuickAmountChips } from "@/components/ui/quick-amount-chips";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import { formatDateShortVi } from "@/lib/dates";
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
  onSaved: () => void;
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
      setError(`Số tiền đầu tuần phải từ 0đ đến ${formatVnd(MAX_AMOUNT_VND)}.`);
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
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Không thể lưu số tiền đầu tuần.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <IslandModal
      open={open}
      onClose={onClose}
      title="Số tiền đầu tuần"
      subtitle={`Tuần ${formatDateShortVi(weekStart)} – ${formatDateShortVi(weekEnd)}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {suggestedCarryOver && suggestedCarryOver > 0 ? (
          <button
            type="button"
            onClick={() => setAmountText(formatInputDigits(String(suggestedCarryOver)))}
            className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[18px] border-2 border-[#B3DFC0] bg-[#E7F5EC] px-4 py-3 text-left text-sm font-bold text-island-leaf-deep hover:brightness-98"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>Lấy số dư tuần trước sang</span>
            </span>
            <span className="tabular-money">{formatVnd(suggestedCarryOver)}</span>
          </button>
        ) : null}

        <div>
          <IslandInput
            label="Số tiền bạn có đầu tuần (VNĐ)"
            inputMode="numeric"
            placeholder="Ví dụ: 2.000.000"
            value={amountText}
            onChange={(e) => setAmountText(formatInputDigits(e.target.value))}
            className="tabular-money text-xl"
            hint="Cho phép nhập từ 0đ đến 1.000 tỷ đ."
            autoFocus
          />
          <QuickAmountChips value={amountText} onSelect={setAmountText} />
        </div>

        <IslandInput
          label="Ghi chú (tuỳ chọn)"
          placeholder="Ví dụ: Tiền ăn uống tuần này"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
        />

        {error ? (
          <p className="rounded-[14px] border-2 border-island-coral/40 bg-[#FDECE9] px-3 py-2 text-sm font-bold text-island-coral-deep">
            {error}
          </p>
        ) : null}

        <div className="flex gap-2.5 pt-1">
          <IslandButton variant="sand" fullWidth onClick={onClose}>
            Huỷ
          </IslandButton>
          <IslandButton type="submit" variant="leaf" fullWidth disabled={saving}>
            {saving ? "Đang lưu..." : "Lưu tiền đầu tuần"}
          </IslandButton>
        </div>
      </form>
    </IslandModal>
  );
}
