"use client";

import { useEffect, useState } from "react";
import { CalendarClock, ChevronLeft, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { IslandCard } from "@/components/ui/island-card";
import { MoneyText } from "@/components/ui/money-text";
import { CategoryIcon } from "@/components/ui/category-icon";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { formatDateShort, getAppMessages, translateCategoryName, type Locale } from "@/lib/i18n";
import type { WeekTransactionItem } from "@/lib/weeks";

const DAYS_PER_PAGE = 2;
const FLAT_ITEMS_PER_PAGE = 8;

interface TransactionListProps {
  transactions: WeekTransactionItem[];
  flatMode?: boolean;
  resetKey?: string;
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

function PaginationBar({
  page,
  totalPages,
  onPageChange,
  prevLabel,
  nextLabel,
  ariaLabel,
}: {
  page: number;
  totalPages: number;
  onPageChange: (next: number) => void;
  prevLabel: string;
  nextLabel: string;
  ariaLabel: string;
}) {
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label={ariaLabel}
      className="flex items-center justify-center gap-2.5 pt-1"
    >
      <button
        type="button"
        onClick={() => onPageChange(Math.max(0, page - 1))}
        disabled={page <= 0}
        aria-label={prevLabel}
        className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-card text-island-bark shadow-[0_3px_0_var(--island-border)] transition-transform hover:bg-island-sand active:translate-y-[2px] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:translate-y-0"
      >
        <ChevronLeft className="h-[18px] w-[18px] stroke-[2.5]" />
      </button>

      <div className="flex items-center gap-1.5 rounded-full border-2 border-island-border bg-island-sand/75 p-1">
        {Array.from({ length: totalPages }, (_, idx) => {
          const active = idx === page;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onPageChange(idx)}
              aria-current={active ? "page" : undefined}
              className={`flex h-9 min-w-[36px] cursor-pointer items-center justify-center rounded-full border-2 px-2.5 text-sm font-extrabold transition-transform active:translate-y-[1px] ${
                active
                  ? "border-island-leaf-deep bg-island-leaf text-white shadow-[0_2px_0_var(--island-leaf-deep)]"
                  : "border-transparent text-island-bark-muted hover:bg-island-card hover:text-island-bark"
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onPageChange(Math.min(totalPages - 1, page + 1))}
        disabled={page >= totalPages - 1}
        aria-label={nextLabel}
        className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-card text-island-bark shadow-[0_3px_0_var(--island-border)] transition-transform hover:bg-island-sand active:translate-y-[2px] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:translate-y-0"
      >
        <ChevronRight className="h-[18px] w-[18px] stroke-[2.5]" />
      </button>
    </nav>
  );
}

export function TransactionList({
  transactions,
  flatMode = false,
  resetKey,
  emptyMessage,
  onEdit,
  onDelete,
}: TransactionListProps) {
  const { locale } = useIslandApp();
  const t = getAppMessages(locale).ledger;
  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [resetKey, flatMode]);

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
    const totalPages = Math.max(1, Math.ceil(transactions.length / FLAT_ITEMS_PER_PAGE));
    const safePage = Math.min(page, totalPages - 1);
    const offset = safePage * FLAT_ITEMS_PER_PAGE;
    const pagedItems = transactions.slice(offset, offset + FLAT_ITEMS_PER_PAGE);

    return (
      <div className="space-y-3.5">
        <IslandCard variant="paper" padding="none">
          <ul className="divide-y-2 divide-dashed divide-island-border/70">
            {pagedItems.map((tx) => (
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

        <PaginationBar
          page={safePage}
          totalPages={totalPages}
          onPageChange={setPage}
          prevLabel={t.prevPage}
          nextLabel={t.nextPage}
          ariaLabel={t.paginationAria}
        />
      </div>
    );
  }

  const groups = new Map<string, WeekTransactionItem[]>();
  for (const tx of transactions) {
    const bucket = groups.get(tx.occurredOn) ?? [];
    bucket.push(tx);
    groups.set(tx.occurredOn, bucket);
  }

  const dayEntries = Array.from(groups.entries());
  const totalPages = Math.max(1, Math.ceil(dayEntries.length / DAYS_PER_PAGE));
  const safePage = Math.min(page, totalPages - 1);
  const offset = safePage * DAYS_PER_PAGE;
  const visibleDays = dayEntries.slice(offset, offset + DAYS_PER_PAGE);

  return (
    <div className="space-y-3.5">
      {visibleDays.map(([dateStr, items]) => {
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

      <PaginationBar
        page={safePage}
        totalPages={totalPages}
        onPageChange={setPage}
        prevLabel={t.prevPage}
        nextLabel={t.nextPage}
        ariaLabel={t.paginationAria}
      />
    </div>
  );
}
