import { describe, it, expect } from "vitest";
import { filterAndSortTransactions } from "@/lib/tx-filter";
import type { WeekTransactionItem } from "@/lib/weeks";

const SAMPLE: WeekTransactionItem[] = [
  {
    id: "1",
    type: "expense",
    amount: 45_000,
    occurredOn: "2026-12-01",
    note: "Cà phê sữa đá",
    billOccurrenceId: null,
    createdAt: "2026-12-01T08:00:00Z",
    category: { id: "c1", name: "Ăn uống", icon: "utensils", color: "#E05A5A", kind: "expense" },
  },
  {
    id: "2",
    type: "expense",
    amount: 250_000,
    occurredOn: "2026-12-03",
    note: "Đổ xăng xe máy",
    billOccurrenceId: null,
    createdAt: "2026-12-03T09:00:00Z",
    category: { id: "c2", name: "Đi lại", icon: "bike", color: "#19C8B9", kind: "expense" },
  },
  {
    id: "3",
    type: "income",
    amount: 500_000,
    occurredOn: "2026-12-02",
    note: "Thưởng dự án",
    billOccurrenceId: null,
    createdAt: "2026-12-02T10:00:00Z",
    category: { id: "c3", name: "Thưởng", icon: "gift", color: "#4E9F68", kind: "income" },
  },
];

describe("filterAndSortTransactions", () => {
  it("matches Vietnamese notes and category names accent-insensitively", () => {
    const byNote = filterAndSortTransactions(SAMPLE, {
      typeFilter: "all",
      categoryId: "all",
      query: "ca phe",
      sortBy: "newest",
    });
    expect(byNote.map((t) => t.id)).toEqual(["1"]);

    const byCat = filterAndSortTransactions(SAMPLE, {
      typeFilter: "all",
      categoryId: "all",
      query: "di lai",
      sortBy: "newest",
    });
    expect(byCat.map((t) => t.id)).toEqual(["2"]);
  });

  it("matches transaction amounts by plain digits, dot-formatted VND, and k-shorthand", () => {
    expect(
      filterAndSortTransactions(SAMPLE, {
        typeFilter: "all",
        categoryId: "all",
        query: "250000",
        sortBy: "newest",
      }).map((t) => t.id)
    ).toEqual(["2"]);

    expect(
      filterAndSortTransactions(SAMPLE, {
        typeFilter: "all",
        categoryId: "all",
        query: "45.000",
        sortBy: "newest",
      }).map((t) => t.id)
    ).toEqual(["1"]);

    expect(
      filterAndSortTransactions(SAMPLE, {
        typeFilter: "all",
        categoryId: "all",
        query: "500k",
        sortBy: "newest",
      }).map((t) => t.id)
    ).toEqual(["3"]);
  });

  it("sorts by amount descending, amount ascending, newest, and oldest", () => {
    const desc = filterAndSortTransactions(SAMPLE, {
      typeFilter: "all",
      categoryId: "all",
      query: "",
      sortBy: "amount_desc",
    });
    expect(desc.map((t) => t.id)).toEqual(["3", "2", "1"]);

    const asc = filterAndSortTransactions(SAMPLE, {
      typeFilter: "all",
      categoryId: "all",
      query: "",
      sortBy: "amount_asc",
    });
    expect(asc.map((t) => t.id)).toEqual(["1", "2", "3"]);

    const oldest = filterAndSortTransactions(SAMPLE, {
      typeFilter: "all",
      categoryId: "all",
      query: "",
      sortBy: "oldest",
    });
    expect(oldest.map((t) => t.id)).toEqual(["1", "3", "2"]);
  });
});
