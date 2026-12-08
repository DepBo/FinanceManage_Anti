"use client";

import { useEffect, useState, type FormEvent } from "react";
import { IslandModal } from "@/components/ui/island-modal";
import { IslandButton } from "@/components/ui/island-button";
import { IslandInput } from "@/components/ui/island-input";
import { QuickAmountChips } from "@/components/ui/quick-amount-chips";
import { CategoryIcon } from "@/components/ui/category-icon";
import { apiFetch, ClientApiError } from "@/lib/client-api";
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
  const expenseCategories = categories.filter((c) => c.kind === "expense" && !c.isArchived);

  const [title, setTitle] = useState("");
  const [amountText, setAmountText] = useState("");
  const [dueDay, setDueDay] = useState("5");
  const [startMonth, setStartMonth] = useState(defaultMonth);
  const [categoryId, setCategoryId] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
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
        expenseCategories.find((c) => c.icon === "home") ?? expenseCategories[0];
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
      setError(`Số tiền phải từ 1đ đến ${formatVnd(MAX_AMOUNT_VND)}.`);
      return;
    }
    if (!Number.isInteger(parsedDay) || parsedDay < 1 || parsedDay > 31) {
      setError("Ngày đến hạn phải từ 1 đến 31.");
      return;
    }
    if (!categoryId) {
      setError("Vui lòng chọn danh mục.");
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
      setError(err instanceof ClientApiError ? err.message : "Không thể lưu khoản cố định.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <IslandModal
      open={open}
      onClose={onClose}
      size="lg"
      title={editingBill ? "Sửa khoản chi cố định" : "Thêm khoản bắt buộc mỗi tháng"}
      subtitle={
        editingBill
          ? `Thay đổi áp dụng từ tháng ${defaultMonth} trở đi (lịch sử các kỳ đã đóng vẫn giữ nguyên).`
          : "Tự động nhắc theo từng tháng và tự tạo bù kỳ nếu bạn lâu không mở sổ."
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <IslandInput
            label="Tên khoản chi"
            placeholder="VD: Tiền phòng, Điện nước, Internet..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            required
            autoFocus
          />

          <div>
            <IslandInput
              label="Số tiền mỗi tháng (VNĐ)"
              inputMode="numeric"
              placeholder="VD: 3.500.000"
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
            label="Ngày đến hạn (1–31)"
            type="number"
            min={1}
            max={31}
            value={dueDay}
            onChange={(e) => setDueDay(e.target.value)}
            required
          />
          {!editingBill ? (
            <IslandInput
              label="Tháng bắt đầu"
              type="month"
              value={startMonth}
              onChange={(e) => setStartMonth(e.target.value)}
              required
            />
          ) : (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-bold text-island-bark">Tháng bắt đầu</span>
              <div className="flex min-h-[46px] items-center rounded-[16px] border-2 border-dashed border-island-border bg-island-sand/50 px-3.5 text-sm font-bold text-island-bark-muted">
                {editingBill.startMonth}
              </div>
            </div>
          )}
        </div>

        <div>
          <p className="mb-1.5 text-sm font-bold text-island-bark">Danh mục</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {expenseCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryId(cat.id)}
                className={`flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[14px] border-2 px-2.5 py-1.5 text-left text-xs font-bold transition-colors ${
                  categoryId === cat.id
                    ? "border-island-leaf bg-[#E7F5EC] text-island-bark"
                    : "border-island-border bg-island-card text-island-bark-muted hover:bg-island-sand/40"
                }`}
              >
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: cat.color }}
                >
                  <CategoryIcon name={cat.icon} className="h-3.5 w-3.5" />
                </span>
                <span className="truncate">{cat.name}</span>
              </button>
            ))}
          </div>
        </div>

        <IslandInput
          label="Ghi chú (tuỳ chọn)"
          placeholder="VD: Chuyển khoản chủ trọ trước ngày 5"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={240}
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
            {saving ? "Đang lưu..." : editingBill ? "Lưu thay đổi" : "Tạo khoản cố định"}
          </IslandButton>
        </div>
      </form>
    </IslandModal>
  );
}
