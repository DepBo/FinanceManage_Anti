"use client";

import { CalendarClock, Pencil, Trash2 } from "lucide-react";
import { IslandCard } from "@/components/ui/island-card";
import { MoneyText } from "@/components/ui/money-text";
import { CategoryIcon } from "@/components/ui/category-icon";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { formatDateShort, getAppMessages, translateCategoryName, type Locale } from "@/lib/i18n";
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
  locale,
  onEdit,
  onDelete,
}: {
  tx: WeekTransactionItem;
  showDate: boolean;
  locale: Locale;
  onEdit: (tx: WeekTransactionItem) => void;
  onDelete: (tx: WeekTransactionItem) => void;
}) {
  const t = getAppMessages(locale).ledger;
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
              {translateCategoryName(tx.category.name, locale, tx.category.isDefault)}
            </p>
            {tx.billOccurrenceId ? (
              <span
                title={t.fixedBadgeTitle}
                className="inline-flex items-center gap-0.5 rounded-full bg-island-honey-soft px-2 py-0.5 text-[11px] font-extrabold text-island-honey-ink"
              >
                <CalendarClock className="h-3 w-3" />
                <span>{t.fixedBadge}</span>
              </span>
            ) : null}
          </div>
          <p className="truncate text-xs font-semibold text-island-bark-muted">
            {showDate
              ? `${formatDateShort(tx.occurredOn, locale)}${tx.note ? ` · ${tx.note}` : ""}`
              : tx.note ?? ""}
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
              aria-label={t.editTxAria}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-island-bark-muted hover:bg-island-sand hover:text-island-bark"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(tx)}
              aria-label={t.deleteTxAria}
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
  const { locale } = useIslandApp();
  const t = getAppMessages(locale).ledger;

  if (transactions.length === 0) {
    return (
      <IslandCard variant="paper" padding="lg" className="text-center">
        <p className="font-display text-lg font-extrabold text-island-bark">
          {emptyMessage ?? t.emptyWeekTitle}
        </p>
        <p className="mt-1 text-sm font-semibold text-island-bark-muted">
          {t.emptyWeekHint}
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
              locale={locale}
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
      {Array.from(groups.entries()).map(([dateStr, items]) => {
        const dayExpense = items.reduce(
          (sum, tx) => (tx.type === "expense" ? sum + tx.amount : sum),
          0
        );
        return (
          <IslandCard key={dateStr} variant="paper" padding="none">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-dashed border-island-border px-4 py-2.5">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-[15px] font-extrabold text-island-bark">
                  {t.dayGroupLabel(formatDateShort(dateStr, locale))}
                </span>
                <span className="text-xs font-bold text-island-bark-muted">
                  · {t.txCount(items.length)}
                </span>
              </div>

              {dayExpense > 0 ? (
                <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-island-border bg-island-sand/80 px-3 py-0.5 shadow-[0_2px_0_var(--island-border)]">
                  <span className="text-[11px] font-bold text-island-bark-muted">
                    {t.dayTotalExpenseLabel}
                  </span>
                  <MoneyText
                    amount={-dayExpense}
                    signed
                    tone="expense"
                    className="text-[13px]"
                  />
                </div>
              ) : null}
            </div>

            <ul className="divide-y-2 divide-dashed divide-island-border/70">
              {items.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  tx={tx}
                  showDate={false}
                  locale={locale}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </ul>
          </IslandCard>
        );
      })}
    </div>
  );
}
