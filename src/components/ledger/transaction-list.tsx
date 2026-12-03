"use client";

import { CalendarClock, Pencil, Trash2 } from "lucide-react";
import { IslandCard } from "@/components/ui/island-card";
import { MoneyText } from "@/components/ui/money-text";
import { CategoryIcon } from "@/components/ui/category-icon";
import { formatDateShortVi } from "@/lib/dates";
import type { WeekTransactionItem } from "@/lib/weeks";

interface TransactionListProps {
  transactions: WeekTransactionItem[];
  flatMode?: boolean;
  emptyMessage?: string;
  onEdit: (tx: WeekTransactionItem) => void;
  onDelete: (tx: WeekTransactionItem) => void;
}

function TransactionRow({
  tx,
  showDate,
  onEdit,
  onDelete,
}: {
  tx: WeekTransactionItem;
  showDate: boolean;
  onEdit: (tx: WeekTransactionItem) => void;
  onDelete: (tx: WeekTransactionItem) => void;
}) {
  const signedAmount = tx.type === "expense" ? -tx.amount : tx.amount;

  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-[0_2px_0_rgba(75,56,42,0.18)]"
          style={{ backgroundColor: tx.category.color }}
        >
          <CategoryIcon name={tx.category.icon} className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-[15px] font-bold text-island-bark">
              {tx.category.name}
            </p>
            {tx.billOccurrenceId ? (
              <span
                title="Khoản chi cố định hàng tháng"
                className="inline-flex items-center gap-0.5 rounded-full bg-island-honey-soft px-2 py-0.5 text-[11px] font-extrabold text-island-honey-ink"
              >
                <CalendarClock className="h-3 w-3" />
                <span>Cố định</span>
              </span>
            ) : null}
          </div>
          <p className="truncate text-xs font-semibold text-island-bark-muted">
            {showDate ? `${formatDateShortVi(tx.occurredOn)}${tx.note ? ` · ${tx.note}` : ""}` : tx.note ?? ""}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <MoneyText
          amount={signedAmount}
          signed
          tone={tx.type === "income" ? "income" : "expense"}
          className="text-base"
        />
        {!tx.billOccurrenceId ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onEdit(tx)}
              aria-label="Sửa giao dịch"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-island-bark-muted hover:bg-island-sand hover:text-island-bark"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(tx)}
              aria-label="Xóa giao dịch"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-island-bark-muted hover:bg-island-coral-soft hover:text-island-coral"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </div>
    </li>
  );
}

export function TransactionList({
  transactions,
  flatMode = false,
  emptyMessage,
  onEdit,
  onDelete,
}: TransactionListProps) {
  if (transactions.length === 0) {
    return (
      <IslandCard variant="paper" padding="lg" className="text-center">
        <p className="font-display text-lg font-extrabold text-island-bark">
          {emptyMessage ?? "Tuần này chưa có khoản thu chi nào"}
        </p>
        <p className="mt-1 text-sm font-semibold text-island-bark-muted">
          Bấm “Ghi chi tiêu” (hoặc phím N) để thêm giao dịch mới nhé.
        </p>
      </IslandCard>
    );
  }

  if (flatMode) {
    return (
      <IslandCard variant="paper" padding="none">
        <ul className="divide-y-2 divide-dashed divide-island-border/70">
          {transactions.map((tx) => (
            <TransactionRow
              key={tx.id}
              tx={tx}
              showDate
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </ul>
      </IslandCard>
    );
  }

  const groups = new Map<string, WeekTransactionItem[]>();
  for (const tx of transactions) {
    const bucket = groups.get(tx.occurredOn) ?? [];
    bucket.push(tx);
    groups.set(tx.occurredOn, bucket);
  }

  return (
    <div className="space-y-3.5">
      {Array.from(groups.entries()).map(([dateStr, items]) => (
        <IslandCard key={dateStr} variant="paper" padding="none">
          <div className="flex items-center justify-between border-b-2 border-dashed border-island-border px-4 py-2.5">
            <span className="font-display text-sm font-extrabold text-island-bark">
              Ngày {formatDateShortVi(dateStr)}
            </span>
            <span className="text-xs font-bold text-island-bark-muted">
              {items.length} giao dịch
            </span>
          </div>

          <ul className="divide-y-2 divide-dashed divide-island-border/70">
            {items.map((tx) => (
              <TransactionRow
                key={tx.id}
                tx={tx}
                showDate={false}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </ul>
        </IslandCard>
      ))}
    </div>
  );
}
