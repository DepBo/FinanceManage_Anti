export interface DefaultCategorySeed {
  name: string;
  kind: "expense" | "income";
  icon: string;
  color: string;
  sort_order: number;
}

export const DEFAULT_CATEGORIES: ReadonlyArray<DefaultCategorySeed> = [
  // Expense categories
  { name: "Ăn uống", kind: "expense", icon: "utensils", color: "#E56B55", sort_order: 1 },
  { name: "Đi lại", kind: "expense", icon: "bike", color: "#6BBCD1", sort_order: 2 },
  { name: "Nhà cửa & Hóa đơn", kind: "expense", icon: "home", color: "#F2B84B", sort_order: 3 },
  { name: "Mua sắm", kind: "expense", icon: "shopping-bag", color: "#C97B9B", sort_order: 4 },
  { name: "Giải trí", kind: "expense", icon: "sparkles", color: "#8C7AE6", sort_order: 5 },
  { name: "Sức khỏe", kind: "expense", icon: "heart-pulse", color: "#4E9F68", sort_order: 6 },
  { name: "Học tập", kind: "expense", icon: "book-open", color: "#4A95AA", sort_order: 7 },
  { name: "Chi khác", kind: "expense", icon: "tag", color: "#9C8470", sort_order: 8 },
  // Income categories
  { name: "Lương / Trợ cấp", kind: "income", icon: "wallet", color: "#4E9F68", sort_order: 1 },
  { name: "Thưởng / Làm thêm", kind: "income", icon: "gift", color: "#F2B84B", sort_order: 2 },
  { name: "Thu nhập khác", kind: "income", icon: "coins", color: "#6BBCD1", sort_order: 3 },
];
