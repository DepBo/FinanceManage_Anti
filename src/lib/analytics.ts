import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { calcDeltaPercent, parseSafeVnd, sumVnd } from "@/lib/money";
import {
  addDays,
  getMonthDateRange,
  getWeekEndSunday,
  isIsoMonday,
  isValidMonthString,
  shiftMonth,
} from "@/lib/dates";
import { ensureBillOccurrencesUpTo } from "@/lib/bills";
import { AppError } from "@/lib/api-response";

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  isDefault?: boolean;
  total: number;
  sharePercent: number;
}

export interface WeeklyReport {
  weekStart: string;
  weekEnd: string;
  openingAmount: number;
  totalIncome: number;
  totalExpense: number;
  endingBalance: number;
  dailySeries: Array<{
    date: string;
    label: string;
    income: number;
    expense: number;
  }>;
  expenseByCategory: CategoryBreakdownItem[];
}

export interface MonthlyCategoryDelta {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  isDefault?: boolean;
  currentTotal: number;
  previousTotal: number;
  delta: number;
  deltaPercent: number | null;
}

export interface MonthlyReport {
  month: string;
  previousMonth: string;
  totalIncome: number;
  totalExpense: number;
  netCashflow: number;
  fixedBills: {
    paidTotal: number;
    pendingTotal: number;
    paidCount: number;
    pendingCount: number;
  };
  expenseByCategory: CategoryBreakdownItem[];
  comparison: {
    previousIncome: number;
    previousExpense: number;
    previousNet: number;
    incomeDelta: number;
    incomeDeltaPercent: number | null;
    expenseDelta: number;
    expenseDeltaPercent: number | null;
    netDelta: number;
    categoryDeltas: MonthlyCategoryDelta[];
  };
}

const WEEKDAY_LABELS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

interface RawTxWithCat {
  type: string;
  amount: string | number;
  occurred_on: string;
  categories:
    | { id: string; name: string; icon: string; color: string; is_default?: boolean }
    | Array<{ id: string; name: string; icon: string; color: string; is_default?: boolean }>;
}

function buildExpenseBreakdown(rows: RawTxWithCat[]): {
  totalExpense: number;
  items: CategoryBreakdownItem[];
} {
  const map = new Map<
    string,
    {
      categoryId: string;
      name: string;
      icon: string;
      color: string;
      isDefault: boolean;
      amounts: Array<string | number>;
    }
  >();

  const allExpenses: Array<string | number> = [];

  for (const row of rows) {
    if (row.type !== "expense") continue;
    allExpenses.push(row.amount);
    const cat = Array.isArray(row.categories) ? row.categories[0] : row.categories;
    const existing = map.get(cat.id);
    if (existing) {
      existing.amounts.push(row.amount);
    } else {
      map.set(cat.id, {
        categoryId: cat.id,
        name: cat.name,
        icon: cat.icon,
        color: cat.color,
        isDefault: Boolean(cat.is_default),
        amounts: [row.amount],
      });
    }
  }

  const totalExpense = sumVnd(allExpenses);
  const items: CategoryBreakdownItem[] = Array.from(map.values())
    .map((entry) => {
      const total = sumVnd(entry.amounts);
      const sharePercent =
        totalExpense > 0 ? Math.round((total * 1000) / totalExpense) / 10 : 0;
      return {
        categoryId: entry.categoryId,
        name: entry.name,
        icon: entry.icon,
        color: entry.color,
        isDefault: entry.isDefault,
        total,
        sharePercent,
      };
    })
    .sort((a, b) => b.total - a.total);

  return { totalExpense, items };
}

export function buildWeeklyReportFromRaw(params: {
  weekStart: string;
  weekEnd: string;
  openingAmount: string | number;
  rows: RawTxWithCat[];
}): WeeklyReport {
  const openingAmount = parseSafeVnd(params.openingAmount);
  const totalIncome = sumVnd(params.rows.filter((r) => r.type === "income").map((r) => r.amount));
  const { totalExpense, items: expenseByCategory } = buildExpenseBreakdown(params.rows);
  const endingBalance = sumVnd([openingAmount, totalIncome, -BigInt(totalExpense)]);

  const dailySeries = WEEKDAY_LABELS.map((label, idx) => {
    const date = addDays(params.weekStart, idx);
    const dayRows = params.rows.filter((r) => r.occurred_on === date);
    return {
      date,
      label,
      income: sumVnd(dayRows.filter((r) => r.type === "income").map((r) => r.amount)),
      expense: sumVnd(dayRows.filter((r) => r.type === "expense").map((r) => r.amount)),
    };
  });

  return {
    weekStart: params.weekStart,
    weekEnd: params.weekEnd,
    openingAmount,
    totalIncome,
    totalExpense,
    endingBalance,
    dailySeries,
    expenseByCategory,
  };
}

export function buildMonthlyReportFromRaw(params: {
  month: string;
  previousMonth: string;
  curRows: RawTxWithCat[];
  prevRows: RawTxWithCat[];
  occs: Array<{ status: string; amount_snapshot: string | number }>;
}): MonthlyReport {
  const totalIncome = sumVnd(params.curRows.filter((r) => r.type === "income").map((r) => r.amount));
  const curBreakdown = buildExpenseBreakdown(params.curRows);
  const totalExpense = curBreakdown.totalExpense;
  const netCashflow = sumVnd([totalIncome, -BigInt(totalExpense)]);

  const previousIncome = sumVnd(
    params.prevRows.filter((r) => r.type === "income").map((r) => r.amount)
  );
  const prevBreakdown = buildExpenseBreakdown(params.prevRows);
  const previousExpense = prevBreakdown.totalExpense;
  const previousNet = sumVnd([previousIncome, -BigInt(previousExpense)]);

  const paidOccs = params.occs.filter((o) => o.status === "paid");
  const pendingOccs = params.occs.filter((o) => o.status === "pending");

  const allCatIds = new Set<string>([
    ...curBreakdown.items.map((i) => i.categoryId),
    ...prevBreakdown.items.map((i) => i.categoryId),
  ]);
  const curMap = new Map(curBreakdown.items.map((i) => [i.categoryId, i]));
  const prevMap = new Map(prevBreakdown.items.map((i) => [i.categoryId, i]));

  const categoryDeltas: MonthlyCategoryDelta[] = Array.from(allCatIds)
    .map((catId) => {
      const c = curMap.get(catId);
      const p = prevMap.get(catId);
      const meta = (c ?? p)!;
      const currentTotal = c?.total ?? 0;
      const previousTotal = p?.total ?? 0;
      const delta = sumVnd([currentTotal, -BigInt(previousTotal)]);
      return {
        categoryId: catId,
        name: meta.name,
        icon: meta.icon,
        color: meta.color,
        isDefault: meta.isDefault,
        currentTotal,
        previousTotal,
        delta,
        deltaPercent: calcDeltaPercent(currentTotal, previousTotal),
      };
    })
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  return {
    month: params.month,
    previousMonth: params.previousMonth,
    totalIncome,
    totalExpense,
    netCashflow,
    fixedBills: {
      paidTotal: sumVnd(paidOccs.map((o) => o.amount_snapshot)),
      pendingTotal: sumVnd(pendingOccs.map((o) => o.amount_snapshot)),
      paidCount: paidOccs.length,
      pendingCount: pendingOccs.length,
    },
    expenseByCategory: curBreakdown.items,
    comparison: {
      previousIncome,
      previousExpense,
      previousNet,
      incomeDelta: sumVnd([totalIncome, -BigInt(previousIncome)]),
      incomeDeltaPercent: calcDeltaPercent(totalIncome, previousIncome),
      expenseDelta: sumVnd([totalExpense, -BigInt(previousExpense)]),
      expenseDeltaPercent: calcDeltaPercent(totalExpense, previousExpense),
      netDelta: sumVnd([netCashflow, -BigInt(previousNet)]),
      categoryDeltas,
    },
  };
}

export async function getWeeklyReport(
  ledgerId: string,
  weekStart: string
): Promise<WeeklyReport> {
  if (!isIsoMonday(weekStart)) {
    throw new AppError(400, "INVALID_WEEK_START", "Ngày đầu tuần phải là Thứ 2 (YYYY-MM-DD).");
  }

  const weekEnd = getWeekEndSunday(weekStart);
  const supabase = getSupabaseAdmin();

  const [{ data: budgetRow }, { data: txRows, error: txErr }] = await Promise.all([
    supabase
      .from("weekly_budgets")
      .select("opening_amount")
      .eq("ledger_id", ledgerId)
      .eq("week_start", weekStart)
      .maybeSingle(),
    supabase
      .from("transactions")
      .select("type, amount, occurred_on, categories!inner(id, name, icon, color, is_default)")
      .eq("ledger_id", ledgerId)
      .gte("occurred_on", weekStart)
      .lte("occurred_on", weekEnd),
  ]);

  if (txErr) {
    throw new AppError(500, "WEEKLY_REPORT_FAILED", "Không thể tải tổng kết tuần.");
  }

  const rows = (txRows ?? []) as RawTxWithCat[];
  const openingAmount = budgetRow ? parseSafeVnd(budgetRow.opening_amount) : 0;
  const totalIncome = sumVnd(rows.filter((r) => r.type === "income").map((r) => r.amount));
  const { totalExpense, items: expenseByCategory } = buildExpenseBreakdown(rows);
  const endingBalance = sumVnd([openingAmount, totalIncome, -BigInt(totalExpense)]);

  const dailySeries = WEEKDAY_LABELS.map((label, idx) => {
    const date = addDays(weekStart, idx);
    const dayRows = rows.filter((r) => r.occurred_on === date);
    return {
      date,
      label,
      income: sumVnd(dayRows.filter((r) => r.type === "income").map((r) => r.amount)),
      expense: sumVnd(dayRows.filter((r) => r.type === "expense").map((r) => r.amount)),
    };
  });

  return {
    weekStart,
    weekEnd,
    openingAmount,
    totalIncome,
    totalExpense,
    endingBalance,
    dailySeries,
    expenseByCategory,
  };
}

export async function getMonthlyReport(
  ledgerId: string,
  month: string
): Promise<MonthlyReport> {
  if (!isValidMonthString(month)) {
    throw new AppError(400, "INVALID_MONTH", "Tháng không hợp lệ (YYYY-MM).");
  }

  const previousMonth = shiftMonth(month, -1);
  const curRange = getMonthDateRange(month);
  const prevRange = getMonthDateRange(previousMonth);

  await ensureBillOccurrencesUpTo(ledgerId, month);

  const supabase = getSupabaseAdmin();
  const [curTxRes, prevTxRes, occRes] = await Promise.all([
    supabase
      .from("transactions")
      .select("type, amount, occurred_on, categories!inner(id, name, icon, color, is_default)")
      .eq("ledger_id", ledgerId)
      .gte("occurred_on", curRange.start)
      .lte("occurred_on", curRange.end),
    supabase
      .from("transactions")
      .select("type, amount, occurred_on, categories!inner(id, name, icon, color, is_default)")
      .eq("ledger_id", ledgerId)
      .gte("occurred_on", prevRange.start)
      .lte("occurred_on", prevRange.end),
    supabase
      .from("bill_occurrences")
      .select("status, amount_snapshot")
      .eq("ledger_id", ledgerId)
      .eq("billing_month", month),
  ]);

  if (curTxRes.error || prevTxRes.error || occRes.error) {
    throw new AppError(500, "MONTHLY_REPORT_FAILED", "Không thể tải thống kê tháng.");
  }

  const curRows = (curTxRes.data ?? []) as RawTxWithCat[];
  const prevRows = (prevTxRes.data ?? []) as RawTxWithCat[];

  const totalIncome = sumVnd(curRows.filter((r) => r.type === "income").map((r) => r.amount));
  const curBreakdown = buildExpenseBreakdown(curRows);
  const totalExpense = curBreakdown.totalExpense;
  const netCashflow = sumVnd([totalIncome, -BigInt(totalExpense)]);

  const previousIncome = sumVnd(prevRows.filter((r) => r.type === "income").map((r) => r.amount));
  const prevBreakdown = buildExpenseBreakdown(prevRows);
  const previousExpense = prevBreakdown.totalExpense;
  const previousNet = sumVnd([previousIncome, -BigInt(previousExpense)]);

  const occs = occRes.data ?? [];
  const paidOccs = occs.filter((o) => o.status === "paid");
  const pendingOccs = occs.filter((o) => o.status === "pending");

  // Category-by-category MoM delta
  const allCatIds = new Set<string>([
    ...curBreakdown.items.map((i) => i.categoryId),
    ...prevBreakdown.items.map((i) => i.categoryId),
  ]);
  const curMap = new Map(curBreakdown.items.map((i) => [i.categoryId, i]));
  const prevMap = new Map(prevBreakdown.items.map((i) => [i.categoryId, i]));

  const categoryDeltas: MonthlyCategoryDelta[] = Array.from(allCatIds)
    .map((catId) => {
      const c = curMap.get(catId);
      const p = prevMap.get(catId);
      const meta = (c ?? p)!;
      const currentTotal = c?.total ?? 0;
      const previousTotal = p?.total ?? 0;
      const delta = sumVnd([currentTotal, -BigInt(previousTotal)]);
      return {
        categoryId: catId,
        name: meta.name,
        icon: meta.icon,
        color: meta.color,
        isDefault: meta.isDefault,
        currentTotal,
        previousTotal,
        delta,
        deltaPercent: calcDeltaPercent(currentTotal, previousTotal),
      };
    })
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  return {
    month,
    previousMonth,
    totalIncome,
    totalExpense,
    netCashflow,
    fixedBills: {
      paidTotal: sumVnd(paidOccs.map((o) => o.amount_snapshot)),
      pendingTotal: sumVnd(pendingOccs.map((o) => o.amount_snapshot)),
      paidCount: paidOccs.length,
      pendingCount: pendingOccs.length,
    },
    expenseByCategory: curBreakdown.items,
    comparison: {
      previousIncome,
      previousExpense,
      previousNet,
      incomeDelta: sumVnd([totalIncome, -BigInt(previousIncome)]),
      incomeDeltaPercent: calcDeltaPercent(totalIncome, previousIncome),
      expenseDelta: sumVnd([totalExpense, -BigInt(previousExpense)]),
      expenseDeltaPercent: calcDeltaPercent(totalExpense, previousExpense),
      netDelta: sumVnd([netCashflow, -BigInt(previousNet)]),
      categoryDeltas,
    },
  };
}
