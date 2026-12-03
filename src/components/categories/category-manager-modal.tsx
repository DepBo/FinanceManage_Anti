"use client";

import { useState, type FormEvent } from "react";
import { Palette, Plus, Trash2 } from "lucide-react";
import { IslandModal } from "@/components/ui/island-modal";
import { IslandButton } from "@/components/ui/island-button";
import { IslandInput } from "@/components/ui/island-input";
import { AVAILABLE_CATEGORY_ICONS, CategoryIcon } from "@/components/ui/category-icon";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import type { CategoryOption } from "@/components/ledger/transaction-composer-modal";

const ISLAND_CATEGORY_COLORS = [
  "#E56B55",
  "#4E9F68",
  "#19C8B9",
  "#F2B84B",
  "#C97B9B",
  "#8C7AE6",
  "#4A95AA",
];

interface CategoryManagerModalProps {
  open: boolean;
  categories: CategoryOption[];
  onClose: () => void;
  onChanged: () => void;
}

export function CategoryManagerModal({
  open,
  categories,
  onClose,
  onChanged,
}: CategoryManagerModalProps) {
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("coffee");
  const [color, setColor] = useState(ISLAND_CATEGORY_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const visible = categories.filter((c) => c.kind === kind && !c.isArchived);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    setSaving(true);
    try {
      await apiFetch("/api/v1/categories", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), kind, icon, color }),
      });
      setName("");
      onChanged();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Không thể tạo danh mục.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(cat: CategoryOption) {
    if (!window.confirm(`Xóa hoặc ẩn danh mục "${cat.name}"? (Lịch sử giao dịch cũ vẫn giữ nguyên)`)) {
      return;
    }
    setError(null);
    try {
      await apiFetch(`/api/v1/categories/${cat.id}`, { method: "DELETE" });
      onChanged();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Không thể xóa danh mục.");
    }
  }

  return (
    <IslandModal
      open={open}
      size="lg"
      onClose={onClose}
      title="Phân loại thu chi"
      subtitle="Thêm hoặc quản lý danh mục riêng cho sổ của bạn."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-full border-2 border-island-border bg-island-sand p-1">
          <button
            type="button"
            onClick={() => setKind("expense")}
            className={`min-h-[38px] cursor-pointer rounded-full text-sm font-bold transition-colors ${
              kind === "expense"
                ? "bg-island-card text-island-bark shadow-[0_2px_0_var(--island-border)]"
                : "text-island-bark-muted hover:text-island-bark"
            }`}
          >
            Danh mục chi
          </button>
          <button
            type="button"
            onClick={() => setKind("income")}
            className={`min-h-[38px] cursor-pointer rounded-full text-sm font-bold transition-colors ${
              kind === "income"
                ? "bg-island-card text-island-bark shadow-[0_2px_0_var(--island-border)]"
                : "text-island-bark-muted hover:text-island-bark"
            }`}
          >
            Danh mục thu
          </button>
        </div>

        {/* 2-column equal height on md+ (right card pins to left form's exact height); single scroll on mobile */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-stretch">
          <form
            onSubmit={handleAdd}
            className="space-y-3 rounded-[20px] border-2 border-island-border bg-island-sand/60 p-3.5"
          >
            <IslandInput
              label="Tên danh mục mới"
              placeholder="VD: Trà sữa, Gửi xe, Thú cưng..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              required
            />

            <div>
              <p className="mb-1.5 text-xs font-bold text-island-bark-muted">Chọn biểu tượng</p>
              <div className="grid grid-cols-6 gap-1.5">
                {AVAILABLE_CATEGORY_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setIcon(ic)}
                    className={`flex h-9 w-full cursor-pointer items-center justify-center rounded-xl border-2 transition-colors ${
                      icon === ic
                        ? "border-island-leaf bg-island-leaf-soft text-island-leaf"
                        : "border-island-border bg-island-card text-island-bark-muted hover:text-island-bark"
                    }`}
                  >
                    <CategoryIcon name={ic} className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <p className="text-xs font-bold text-island-bark-muted">Chọn màu</p>
                <span className="tabular-money text-[11px] font-bold uppercase text-island-bark-muted">
                  {color}
                </span>
              </div>
              <div className="grid grid-cols-8 gap-1.5">
                {ISLAND_CATEGORY_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    aria-label={`Màu ${hex}`}
                    className={`mx-auto h-7 w-7 cursor-pointer rounded-full border-2 transition-transform ${
                      color.toLowerCase() === hex.toLowerCase()
                        ? "scale-110 border-island-bark"
                        : "border-island-card"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                {/* Custom 16-million-color picker */}
                <label
                  title="Tự chọn màu bất kỳ (16 triệu màu)"
                  className={`mx-auto flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 transition-transform ${
                    !ISLAND_CATEGORY_COLORS.some(
                      (hex) => hex.toLowerCase() === color.toLowerCase()
                    )
                      ? "scale-110 border-island-bark text-white"
                      : "border-island-card text-white"
                  }`}
                  style={{
                    background: !ISLAND_CATEGORY_COLORS.some(
                      (hex) => hex.toLowerCase() === color.toLowerCase()
                    )
                      ? color
                      : "conic-gradient(#E56B55, #F2B84B, #4E9F68, #19C8B9, #8C7AE6, #C97B9B, #E56B55)",
                  }}
                >
                  <Palette className="h-3.5 w-3.5 drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)]" />
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    aria-label="Tự chọn màu tùy ý"
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            {error ? (
              <p className="text-xs font-bold text-island-coral">{error}</p>
            ) : null}

            <IslandButton type="submit" variant="leaf" size="sm" fullWidth disabled={saving}>
              <Plus className="h-4 w-4" />
              <span>{saving ? "Đang thêm..." : "Thêm danh mục"}</span>
            </IslandButton>
          </form>

          <div className="md:relative">
            <div className="flex flex-col overflow-hidden rounded-[20px] border-2 border-island-border bg-island-card md:absolute md:inset-0">
              <div className="shrink-0 border-b-2 border-dashed border-island-border px-3.5 py-2.5 text-xs font-bold text-island-bark-muted">
                Danh mục hiện có ({visible.length})
              </div>
              <ul className="island-scroll min-h-0 flex-1 divide-y-2 divide-dashed divide-island-border/70 px-3 md:overflow-y-auto">
                {visible.map((cat) => (
                  <li key={cat.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                        style={{ backgroundColor: cat.color }}
                      >
                        <CategoryIcon name={cat.icon} className="h-4 w-4" />
                      </span>
                      <span className="truncate text-sm font-bold text-island-bark">{cat.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(cat)}
                      aria-label={`Xóa ${cat.name}`}
                      className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-island-bark-muted hover:bg-island-coral-soft hover:text-island-coral"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </IslandModal>
  );
}
