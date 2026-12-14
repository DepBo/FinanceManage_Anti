import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  assertOpeningAmount,
  parseSafeVnd,
  sumVnd,
} from "@/lib/money";
import { addDays, getWeekEnd, isWeekStartDay, type WeekStartDay } from "@/lib/dates";
import { AppError } from "@/lib/api-response";

export interface WeekTransactionItem {
  id: string;
  type: "expense" | "income";
  amount: number;
  occurredOn: string;
  note: string | null;
  savingsGoalId?: string | null;
  billOccurrenceId: string | null;
  createdAt: string;
  category: {
    id: string;
    name: string;
    icon: string;
    color: string;
    kind: "expense" | "income";
    systemKey?: string | null;
    isDefault?: boolean;
  };
}

export type WeekCategoryItem = WeekTransactionItem["category"] & {
  isArchived: boolean;
  sortOrder: number;
};

export interface WeekSummary {
  weekStartDay?: WeekStartDay;
  weekStart: string;
  weekEnd: string;
  openingAmount: number;
  openingNote: string | null;
  hasOpeningBudget: boolean;
  suggestedCarryOver: number | null;
  totalIncome: number;
  totalExpense: number;
  currentBalance: number;
  transactions: WeekTransactionItem[];
}

export function computeWeekTotals(
  openingAmount: string | number | bigint,
  transactions: ReadonlyArray<{ type: "income" | "expense"; amount: string | number | bigint }>
): {
  openingAmount: number;
  totalIncome: number;
  totalExpense: number;
  currentBalance: number;
} {
  const safeOpening = assertOpeningAmount(openingAmount);
  const incomeValues: Array<string | number | bigint> = [];
  const expenseValues: Array<string | number | bigint> = [];

  for (const tx of transactions) {
    if (tx.type === "income") incomeValues.push(tx.amount);
    else expenseValues.push(tx.amount);
  }

  const totalIncome = sumVnd(incomeValues);
  const totalExpense = sumVnd(expenseValues);
  const currentBalance = sumVnd([safeOpening, totalIncome, -BigInt(totalExpense)]);

  return {
    openingAmount: safeOpening,
    totalIncome,
    totalExpense,
    currentBalance,
  };
}

export function normalizeWeekDashboard(data: {
  weekStartDay: WeekStartDay;
  weekStart: string;
  weekEnd: string;
  openingAmount: string | number;
  openingNote?: string | null;
  hasOpeningBudget: boolean;
  suggestedCarryOver?: string | number | null;
  transactions: Array<Omit<WeekTransactionItem, "amount"> & { amount: string | number }>;
  categories: WeekCategoryItem[];
}) {
  const rawTxs = data.transactions ?? [];
  const transactions: WeekTransactionItem[] = rawTxs.map((t) => ({
    ...t,
    amount: parseSafeVnd(t.amount),
  }));

  const totals = computeWeekTotals(data.openingAmount, transactions);

  return {
    weekStart: data.weekStart,
    weekStartDay: data.weekStartDay,
    weekEnd: data.weekEnd,
    openingAmount: totals.openingAmount,
    openingNote: data.openingNote ?? null,
    hasOpeningBudget: Boolean(data.hasOpeningBudget),
    suggestedCarryOver:
      data.suggestedCarryOver !== null && data.suggestedCarryOver !== undefined
        ? parseSafeVnd(data.suggestedCarryOver)
        : null,
    totalIncome: totals.totalIncome,
    totalExpense: totals.totalExpense,
    currentBalance: totals.currentBalance,
    transactions,
    categories: data.categories ?? [],
  };
}

async function getSuggestedCarryOver(ledgerId: string, weekStart: string): Promise<number | null> {
  const db = getSupabaseAdmin();
  const previous = addDays(weekStart, -7);
  const { data: budgets, error } = await db.from("weekly_budgets")
    .select("week_start, opening_amount")
    .eq("ledger_id", ledgerId)
    .gte("week_start", addDays(weekStart, -13))
    .lt("week_start", weekStart)
    .order("week_start", { ascending: false });
  if (error) throw new AppError(500, "WEEK_LOAD_FAILED", "Không thể tải số dư tuần trước.");

  const budget = budgets.find((row) => row.week_start === previous) ?? budgets[0];
  const { data: rows, error: txError } = await db.from("transactions")
    .select("type, amount")
    .eq("ledger_id", ledgerId)
    .gte("occurred_on", budget?.week_start ?? previous)
    .lt("occurred_on", weekStart);
  if (txError) throw new AppError(500, "WEEK_LOAD_FAILED", "Không thể tải giao dịch tuần trước.");
  const { currentBalance } = computeWeekTotals(budget?.opening_amount ?? 0, rows);
  return currentBalance > 0 ? currentBalance : null;
}

export async function getWeekSummary(
  ledgerId: string,
  weekStart: string,
  weekStartDay: WeekStartDay = 1
): Promise<WeekSummary> {
  if (!isWeekStartDay(weekStart, weekStartDay)) {
    throw new AppError(400, "INVALID_WEEK_START", "Ngày đầu tuần không khớp với cài đặt của sổ (YYYY-MM-DD).");
  }

  const weekEnd = getWeekEnd(weekStart, weekStartDay);
  const supabase = getSupabaseAdmin();

  const [{ data: budgetRow, error: budgetErr }, { data: txRows, error: txErr }] = await Promise.all([
    supabase
      .from("weekly_budgets")
      .select("opening_amount, note")
      .eq("ledger_id", ledgerId)
      .eq("week_start", weekStart)
      .maybeSingle(),
    supabase
      .from("transactions")
      .select(
        "id, type, amount, occurred_on, note, bill_occurrence_id, savings_goal_id, created_at, categories!inner(id, name, icon, color, kind, is_default, system_key)"
      )
      .eq("ledger_id", ledgerId)
      .gte("occurred_on", weekStart)
      .lte("occurred_on", weekEnd)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  if (budgetErr || txErr) {
    throw new AppError(500, "WEEK_LOAD_FAILED", "Không thể tải dữ liệu tuần này.");
  }

  const normalizedTx: WeekTransactionItem[] = (txRows ?? []).map((row) => {
    const cat = Array.isArray(row.categories) ? row.categories[0] : row.categories;
    return {
      id: row.id,
      type: row.type as "expense" | "income",
      amount: parseSafeVnd(row.amount),
      occurredOn: row.occurred_on,
      note: row.note,
      savingsGoalId: row.savings_goal_id,
      billOccurrenceId: row.bill_occurrence_id,
      createdAt: row.created_at,
      category: {
        id: cat.id,
        name: cat.name,
        icon: cat.icon,
        color: cat.color,
        kind: cat.kind as "expense" | "income",
        systemKey: cat.system_key,
        isDefault: Boolean(cat.is_default),
      },
    };
  });

  const totals = computeWeekTotals(budgetRow?.opening_amount ?? 0, normalizedTx);

  const suggestedCarryOver = budgetRow ? null : await getSuggestedCarryOver(ledgerId, weekStart);

  return {
    weekStartDay,
    weekStart,
    weekEnd,
    openingAmount: totals.openingAmount,
    openingNote: budgetRow?.note ?? null,
    hasOpeningBudget: Boolean(budgetRow),
    suggestedCarryOver,
    totalIncome: totals.totalIncome,
    totalExpense: totals.totalExpense,
    currentBalance: totals.currentBalance,
    transactions: normalizedTx,
  };
}

export async function upsertOpeningBalance(
  ledgerId: string,
  weekStart: string,
  openingAmount: number,
  note?: string | null,
  weekStartDay: WeekStartDay = 1
): Promise<{ weekStart: string; openingAmount: number; note: string | null }> {
  if (!isWeekStartDay(weekStart, weekStartDay)) {
    throw new AppError(400, "INVALID_WEEK_START", "Ngày đầu tuần không khớp với cài đặt của sổ (YYYY-MM-DD).");
  }

  const safeOpening = assertOpeningAmount(openingAmount);
  const cleanedNote = note?.trim() ? note.trim().slice(0, 200) : null;
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("weekly_budgets")
    .upsert(
      {
        ledger_id: ledgerId,
        week_start: weekStart,
        opening_amount: safeOpening,
        note: cleanedNote,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "ledger_id,week_start" }
    )
    .select("week_start, opening_amount, note")
    .single();

  if (error || !data) {
    throw new AppError(500, "BUDGET_SAVE_FAILED", "Không thể lưu số tiền đầu tuần.");
  }

  return {
    weekStart: data.week_start,
    openingAmount: parseSafeVnd(data.opening_amount),
    note: data.note,
  };
}
