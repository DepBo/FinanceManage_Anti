import type { WeekTransactionItem } from "@/lib/weeks";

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

export function filterAndSortTransactions(
  transactions: ReadonlyArray<WeekTransactionItem>,
  params: TxFilterParams
): WeekTransactionItem[] {
  const needle = normalizeVietnamese(params.query);

  const filtered = transactions.filter((tx) => {
    if (params.typeFilter !== "all" && tx.type !== params.typeFilter) return false;
    if (params.categoryId !== "all" && tx.category.id !== params.categoryId) return false;
    if (needle.length > 0) {
      const hay = normalizeVietnamese(`${tx.category.name} ${tx.note ?? ""}`);
      if (!hay.includes(needle)) return false;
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
