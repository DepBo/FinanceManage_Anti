import type { WeekTransactionItem } from "@/lib/weeks";
import { formatVnd } from "@/lib/money";
import { translateCategoryName } from "@/lib/i18n";

export type TxSortOption = "newest" | "oldest" | "amount_desc" | "amount_asc";

export interface TxFilterParams {
  typeFilter: "all" | "expense" | "income";
  categoryId: string;
  query: string;
  sortBy: TxSortOption;
}

function normalizeVietnamese(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function normalizeAmountQuery(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase().replace(/[đd\s,._]/g, "");
  if (!cleaned) return null;

  // Support shorthand like "500k" -> "500000"
  const kMatch = /^(\d+)k$/.exec(cleaned);
  if (kMatch) {
    return `${kMatch[1]}000`;
  }
  if (/^\d+$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

export function filterAndSortTransactions(
  transactions: ReadonlyArray<WeekTransactionItem>,
  params: TxFilterParams
): WeekTransactionItem[] {
  const needle = normalizeVietnamese(params.query);
  const amountNeedle = normalizeAmountQuery(params.query);

  const filtered = transactions.filter((tx) => {
    if (params.typeFilter !== "all" && tx.type !== params.typeFilter) return false;
    if (params.categoryId !== "all" && tx.category.id !== params.categoryId) return false;
    if (needle.length > 0) {
      const enCategory = translateCategoryName(
        tx.category.name,
        "en",
        tx.category.isDefault
      );
      const textHay = normalizeVietnamese(
        `${tx.category.name} ${enCategory} ${tx.note ?? ""} ${formatVnd(tx.amount)}`
      );
      const matchesText = textHay.includes(needle);
      const matchesAmount =
        amountNeedle !== null && String(tx.amount).includes(amountNeedle);
      if (!matchesText && !matchesAmount) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (params.sortBy === "amount_desc") {
      return b.amount - a.amount || b.occurredOn.localeCompare(a.occurredOn);
    }
    if (params.sortBy === "amount_asc") {
      return a.amount - b.amount || b.occurredOn.localeCompare(a.occurredOn);
    }
    if (params.sortBy === "oldest") {
      if (a.occurredOn !== b.occurredOn) return a.occurredOn.localeCompare(b.occurredOn);
      return a.createdAt.localeCompare(b.createdAt);
    }
    // newest
    if (a.occurredOn !== b.occurredOn) return b.occurredOn.localeCompare(a.occurredOn);
    return b.createdAt.localeCompare(a.createdAt);
  });
}
