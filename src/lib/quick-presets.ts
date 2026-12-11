import { parseSafeVnd } from "@/lib/money";

export interface QuickPresetItem {
  id: string;
  type: "expense" | "income";
  amount: number;
  note: string | null;
  sortOrder: number;
  category: {
    id: string;
    name: string;
    icon: string;
    color: string;
    kind: "expense" | "income";
    isDefault?: boolean;
  };
}

export interface RawQuickPresetRow {
  id: string;
  type: string;
  amount: string | number;
  note: string | null;
  sort_order: number;
  categories:
    | {
        id: string;
        name: string;
        icon: string;
        color: string;
        kind: string;
        is_default: boolean;
      }
    | Array<{
        id: string;
        name: string;
        icon: string;
        color: string;
        kind: string;
        is_default: boolean;
      }>;
}

export function mapQuickPresetRow(row: RawQuickPresetRow): QuickPresetItem {
  const cat = Array.isArray(row.categories) ? row.categories[0] : row.categories;
  return {
    id: row.id,
    type: row.type as "expense" | "income",
    amount: parseSafeVnd(row.amount),
    note: row.note,
    sortOrder: row.sort_order ?? 0,
    category: {
      id: cat.id,
      name: cat.name,
      icon: cat.icon,
      color: cat.color,
      kind: cat.kind as "expense" | "income",
      isDefault: Boolean(cat.is_default),
    },
  };
}
