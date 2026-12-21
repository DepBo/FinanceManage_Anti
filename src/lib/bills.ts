import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { assertTxAmount, parseSafeVnd, sumVnd } from "@/lib/money";
import {
  clampDueDate,
  enumerateMonthsInclusive,
  isValidDateString,
  isValidMonthString,
  shiftMonth,
} from "@/lib/dates";
import { AppError } from "@/lib/api-response";

export interface RecurringBillItem {
  id: string;
  title: string;
  amount: number;
  dueDay: number;
  startMonth: string;
  stoppedFromMonth: string | null;
  isActive: boolean;
  note: string | null;
  category: {
    id: string;
    name: string;
    icon: string;
    color: string;
    isDefault?: boolean;
  };
}

export interface BillOccurrenceItem {
  id: string;
  billId: string;
  billingMonth: string;
  title: string;
  amount: number;
  dueDate: string;
  status: "pending" | "paid" | "skipped";
  paidAt: string | null;
  transactionId: string | null;
  category: {
    id: string;
    name: string;
    icon: string;
    color: string;
    isDefault?: boolean;
  };
}

export interface MonthlyBillsPayload {
  month: string;
  summary: {
    totalPlanned: number;
    paidTotal: number;
    pendingTotal: number;
    paidCount: number;
    pendingCount: number;
    skippedCount: number;
  };
  occurrences: BillOccurrenceItem[];
  rules: RecurringBillItem[];
}

export async function ensureBillOccurrencesUpTo(
  ledgerId: string,
  targetMonth: string
): Promise<number> {
  if (!isValidMonthString(targetMonth)) {
    throw new AppError(400, "INVALID_MONTH", "Tháng không hợp lệ (YYYY-MM).");
  }

  const supabase = getSupabaseAdmin();
  const { data: bills, error } = await supabase
    .from("recurring_bills")
    .select("id, category_id, title, amount, due_day, start_month, stopped_from_month, is_active")
    .eq("ledger_id", ledgerId)
    .lte("start_month", targetMonth);

  if (error) {
    throw new AppError(500, "BILLS_LOOKUP_FAILED", "Không thể tải danh sách khoản cố định.");
  }

  const rowsToInsert: Array<{
    ledger_id: string;
    bill_id: string;
    billing_month: string;
    title_snapshot: string;
    category_id_snapshot: string;
    amount_snapshot: number;
    due_date: string;
  }> = [];

  for (const bill of bills ?? []) {
    let upperBound = targetMonth;
    if (bill.stopped_from_month) {
      if (bill.stopped_from_month <= bill.start_month) {
        continue; // stopped before or at start_month -> empty active interval
      }
      const lastIncludedMonth = shiftMonth(bill.stopped_from_month, -1);
      if (lastIncludedMonth < upperBound) {
        upperBound = lastIncludedMonth;
      }
    }

    if (upperBound < bill.start_month) continue;

    const months = enumerateMonthsInclusive(bill.start_month, upperBound, 60);
    const safeAmount = parseSafeVnd(bill.amount);

    for (const m of months) {
      rowsToInsert.push({
        ledger_id: ledgerId,
        bill_id: bill.id,
        billing_month: m,
        title_snapshot: bill.title,
        category_id_snapshot: bill.category_id,
        amount_snapshot: safeAmount,
        due_date: clampDueDate(m, bill.due_day),
      });
    }
  }

  if (rowsToInsert.length === 0) return 0;

  const { error: upsertErr } = await supabase
    .from("bill_occurrences")
    .upsert(rowsToInsert, {
      onConflict: "bill_id,billing_month",
      ignoreDuplicates: true,
    });

  if (upsertErr) {
    throw new AppError(500, "BILLS_CATCHUP_FAILED", "Không thể tạo bù kỳ khoản cố định.");
  }

  return rowsToInsert.length;
}

export async function listBillsForMonth(
  ledgerId: string,
  month: string
): Promise<MonthlyBillsPayload> {
  if (!isValidMonthString(month)) {
    throw new AppError(400, "INVALID_MONTH", "Tháng không hợp lệ (YYYY-MM).");
  }

  await ensureBillOccurrencesUpTo(ledgerId, month);

  const supabase = getSupabaseAdmin();
  const [{ data: occRows, error: occErr }, { data: ruleRows, error: ruleErr }] = await Promise.all([
    supabase
      .from("bill_occurrences")
      .select(
        "id, bill_id, billing_month, title_snapshot, amount_snapshot, due_date, status, paid_at, transaction_id, categories!inner(id, name, icon, color, is_default)"
      )
      .eq("ledger_id", ledgerId)
      .eq("billing_month", month)
      .order("due_date", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("recurring_bills")
      .select(
        "id, title, amount, due_day, start_month, stopped_from_month, is_active, note, categories!inner(id, name, icon, color, is_default)"
      )
      .eq("ledger_id", ledgerId)
      .order("is_active", { ascending: false })
      .order("due_day", { ascending: true }),
  ]);

  if (occErr || ruleErr) {
    throw new AppError(500, "BILLS_LOAD_FAILED", "Không thể tải danh sách khoản cố định.");
  }

  const occurrences: BillOccurrenceItem[] = (occRows ?? []).map((row) => {
    const cat = Array.isArray(row.categories) ? row.categories[0] : row.categories;
    return {
      id: row.id,
      billId: row.bill_id,
      billingMonth: row.billing_month,
      title: row.title_snapshot,
      amount: parseSafeVnd(row.amount_snapshot),
      dueDate: row.due_date,
      status: row.status as "pending" | "paid" | "skipped",
      paidAt: row.paid_at,
      transactionId: row.transaction_id,
      category: {
        id: cat.id,
        name: cat.name,
        icon: cat.icon,
        color: cat.color,
        isDefault: Boolean(cat.is_default),
      },
    };
  });

  const rules: RecurringBillItem[] = (ruleRows ?? []).map((row) => {
    const cat = Array.isArray(row.categories) ? row.categories[0] : row.categories;
    return {
      id: row.id,
      title: row.title,
      amount: parseSafeVnd(row.amount),
      dueDay: row.due_day,
      startMonth: row.start_month,
      stoppedFromMonth: row.stopped_from_month,
      isActive: row.is_active,
      note: row.note,
      category: {
        id: cat.id,
        name: cat.name,
        icon: cat.icon,
        color: cat.color,
        isDefault: Boolean(cat.is_default),
      },
    };
  });

  const paid = occurrences.filter((o) => o.status === "paid");
  const pending = occurrences.filter((o) => o.status === "pending");
  const skipped = occurrences.filter((o) => o.status === "skipped");

  const paidTotal = sumVnd(paid.map((o) => o.amount));
  const pendingTotal = sumVnd(pending.map((o) => o.amount));

  return {
    month,
    summary: {
      totalPlanned: sumVnd([paidTotal, pendingTotal]),
      paidTotal,
      pendingTotal,
      paidCount: paid.length,
      pendingCount: pending.length,
      skippedCount: skipped.length,
    },
    occurrences,
    rules,
  };
}

export async function updateRecurringBill(
  ledgerId: string,
  billId: string,
  patch: {
    title?: string;
    amount?: number;
    dueDay?: number;
    categoryId?: string;
    note?: string | null;
  },
  effectiveMonth: string
): Promise<void> {
  if (!isValidMonthString(effectiveMonth)) {
    throw new AppError(400, "INVALID_MONTH", "Tháng áp dụng không hợp lệ (YYYY-MM).");
  }

  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from("recurring_bills")
    .select("id, title, amount, due_day, category_id, note")
    .eq("id", billId)
    .eq("ledger_id", ledgerId)
    .maybeSingle();

  if (!existing) {
    throw new AppError(404, "BILL_NOT_FOUND", "Không tìm thấy khoản chi cố định.");
  }

  const nextTitle = patch.title !== undefined ? patch.title.trim() : existing.title;
  const nextAmount =
    patch.amount !== undefined ? assertTxAmount(patch.amount) : parseSafeVnd(existing.amount);
  const nextDueDay = patch.dueDay !== undefined ? patch.dueDay : existing.due_day;
  const nextCategoryId = patch.categoryId !== undefined ? patch.categoryId : existing.category_id;
  const nextNote =
    patch.note === undefined ? existing.note : patch.note?.trim() ? patch.note.trim() : null;

  if (patch.categoryId !== undefined) {
    const { data: cat } = await supabase
      .from("categories")
      .select("id, kind")
      .eq("id", nextCategoryId)
      .eq("ledger_id", ledgerId)
      .maybeSingle();
    if (!cat || cat.kind !== "expense") {
      throw new AppError(400, "INVALID_CATEGORY", "Danh mục khoản cố định phải thuộc loại chi tiêu.");
    }
  }

  const { error: updErr } = await supabase
    .from("recurring_bills")
    .update({
      title: nextTitle,
      amount: nextAmount,
      due_day: nextDueDay,
      category_id: nextCategoryId,
      note: nextNote,
      updated_at: new Date().toISOString(),
    })
    .eq("id", billId)
    .eq("ledger_id", ledgerId);

  if (updErr) {
    throw new AppError(500, "BILL_UPDATE_FAILED", "Không thể cập nhật khoản cố định.");
  }

  // Update ONLY pending occurrences from effectiveMonth onward; preserve all paid/skipped/past snapshots!
  const { data: pendingOccs } = await supabase
    .from("bill_occurrences")
    .select("id, billing_month")
    .eq("ledger_id", ledgerId)
    .eq("bill_id", billId)
    .eq("status", "pending")
    .gte("billing_month", effectiveMonth);

  for (const occ of pendingOccs ?? []) {
    await supabase
      .from("bill_occurrences")
      .update({
        title_snapshot: nextTitle,
        category_id_snapshot: nextCategoryId,
        amount_snapshot: nextAmount,
        due_date: clampDueDate(occ.billing_month, nextDueDay),
      })
      .eq("id", occ.id)
      .eq("ledger_id", ledgerId)
      .eq("status", "pending");
  }
}

export async function stopRecurringBill(
  ledgerId: string,
  billId: string,
  effectiveMonth: string
): Promise<void> {
  if (!isValidMonthString(effectiveMonth)) {
    throw new AppError(400, "INVALID_MONTH", "Tháng ngừng lặp không hợp lệ (YYYY-MM).");
  }

  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from("recurring_bills")
    .select("id, start_month")
    .eq("id", billId)
    .eq("ledger_id", ledgerId)
    .maybeSingle();

  if (!existing) {
    throw new AppError(404, "BILL_NOT_FOUND", "Không tìm thấy khoản chi cố định.");
  }

  const clampedStopMonth =
    effectiveMonth < existing.start_month ? existing.start_month : effectiveMonth;

  const { error: stopErr } = await supabase
    .from("recurring_bills")
    .update({
      is_active: false,
      stopped_from_month: clampedStopMonth,
      updated_at: new Date().toISOString(),
    })
    .eq("id", billId)
    .eq("ledger_id", ledgerId);

  if (stopErr) {
    throw new AppError(500, "BILL_STOP_FAILED", "Không thể ngừng lặp khoản cố định.");
  }

  // Remove ONLY unpaid pending occurrences from clampedStopMonth onward; paid/skipped/past stay intact!
  await supabase
    .from("bill_occurrences")
    .delete()
    .eq("ledger_id", ledgerId)
    .eq("bill_id", billId)
    .eq("status", "pending")
    .gte("billing_month", clampedStopMonth);
}

export async function resumeRecurringBill(
  ledgerId: string,
  billId: string,
  effectiveMonth: string
): Promise<void> {
  if (!isValidMonthString(effectiveMonth)) {
    throw new AppError(400, "INVALID_MONTH", "Tháng tiếp tục không hợp lệ (YYYY-MM).");
  }

  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from("recurring_bills")
    .select("id")
    .eq("id", billId)
    .eq("ledger_id", ledgerId)
    .maybeSingle();

  if (!existing) {
    throw new AppError(404, "BILL_NOT_FOUND", "Không tìm thấy khoản chi cố định.");
  }

  const { error: resumeErr } = await supabase
    .from("recurring_bills")
    .update({
      is_active: true,
      stopped_from_month: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", billId)
    .eq("ledger_id", ledgerId);

  if (resumeErr) {
    throw new AppError(500, "BILL_RESUME_FAILED", "Không thể tiếp tục khoản cố định.");
  }

  await ensureBillOccurrencesUpTo(ledgerId, effectiveMonth);
}

export async function deleteRecurringBill(ledgerId: string, billId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from("recurring_bills")
    .select("id")
    .eq("id", billId)
    .eq("ledger_id", ledgerId)
    .maybeSingle();

  if (!existing) {
    throw new AppError(404, "BILL_NOT_FOUND", "Không tìm thấy khoản chi cố định.");
  }

  // bill_occurrences cascades on delete; paid transactions stay intact (bill_occurrence_id -> NULL).
  const { error: delErr } = await supabase
    .from("recurring_bills")
    .delete()
    .eq("id", billId)
    .eq("ledger_id", ledgerId);

  if (delErr) {
    throw new AppError(500, "BILL_DELETE_FAILED", "Không thể xóa khoản cố định.");
  }
}

export async function payOccurrence(
  ledgerId: string,
  occurrenceId: string,
  occurredOn: string
): Promise<{ occurrenceId: string; transactionId: string }> {
  if (!isValidDateString(occurredOn)) {
    throw new AppError(400, "INVALID_DATE", "Ngày thanh toán không hợp lệ (YYYY-MM-DD).");
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("pay_bill_occurrence", {
    p_ledger_id: ledgerId,
    p_occurrence_id: occurrenceId,
    p_occurred_on: occurredOn,
  });

  if (error) {
    if (error.message.includes("ALREADY_PAID")) {
      throw new AppError(409, "ALREADY_PAID", "Kỳ này đã được thanh toán rồi.");
    }
    if (error.message.includes("OCCURRENCE_NOT_FOUND")) {
      throw new AppError(404, "OCCURRENCE_NOT_FOUND", "Không tìm thấy kỳ khoản cố định.");
    }
    if (error.message.includes("OCCURRENCE_NOT_PAYABLE")) {
      throw new AppError(409, "OCCURRENCE_NOT_PAYABLE", "Kỳ này đang ở trạng thái bỏ qua, hãy khôi phục trước khi thanh toán.");
    }
    throw new AppError(500, "BILL_PAY_FAILED", "Không thể thanh toán khoản cố định.");
  }

  const row = Array.isArray(data) ? data[0] : data;
  return {
    occurrenceId: row.occurrence_id,
    transactionId: row.transaction_id,
  };
}

export async function unpayOccurrence(ledgerId: string, occurrenceId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.rpc("unpay_bill_occurrence", {
    p_ledger_id: ledgerId,
    p_occurrence_id: occurrenceId,
  });

  if (error) {
    if (error.message.includes("OCCURRENCE_NOT_FOUND")) {
      throw new AppError(404, "OCCURRENCE_NOT_FOUND", "Không tìm thấy kỳ khoản cố định.");
    }
    if (error.message.includes("NOT_PAID")) {
      throw new AppError(409, "NOT_PAID", "Kỳ này chưa được thanh toán.");
    }
    throw new AppError(500, "BILL_UNPAY_FAILED", "Không thể hoàn tác thanh toán.");
  }
}

export async function setOccurrenceSkip(
  ledgerId: string,
  occurrenceId: string,
  skipped: boolean
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { data: occ } = await supabase
    .from("bill_occurrences")
    .select("id, status")
    .eq("id", occurrenceId)
    .eq("ledger_id", ledgerId)
    .maybeSingle();

  if (!occ) {
    throw new AppError(404, "OCCURRENCE_NOT_FOUND", "Không tìm thấy kỳ khoản cố định.");
  }
  if (occ.status === "paid") {
    throw new AppError(409, "ALREADY_PAID", "Kỳ đã thanh toán không thể đánh dấu bỏ qua.");
  }

  const { error } = await supabase
    .from("bill_occurrences")
    .update({ status: skipped ? "skipped" : "pending" })
    .eq("id", occurrenceId)
    .eq("ledger_id", ledgerId);

  if (error) {
    throw new AppError(500, "BILL_SKIP_FAILED", "Không thể cập nhật trạng thái kỳ.");
  }
}
