import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  clearSessionCookie,
  mapRpcError,
  requireActiveSession,
  requireTokenHash,
} from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { assertTxAmount, parseSafeVnd, sumVnd } from "@/lib/money";
import { getCurrentMonth, isValidMonthString } from "@/lib/dates";
import {
  ensureBillOccurrencesUpTo,
  type BillOccurrenceItem,
  type RecurringBillItem,
} from "@/lib/bills";

const createBillSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên khoản cố định.")
    .max(120, "Tên tối đa 120 ký tự."),
  amount: z.union([z.number(), z.string()]),
  dueDay: z.number().int().min(1, "Ngày đến hạn từ 1 đến 31.").max(31),
  startMonth: z.string().optional(),
  categoryId: z.string().uuid("Danh mục không hợp lệ."),
  note: z.string().trim().max(240).nullable().optional(),
});

export async function GET(request: Request) {
  try {
    const tokenHash = requireTokenHash(request);
    const url = new URL(request.url);
    const month = url.searchParams.get("month") ?? getCurrentMonth();
    if (!isValidMonthString(month)) {
      throw new AppError(400, "INVALID_MONTH", "Tháng không hợp lệ (YYYY-MM).");
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("get_monthly_bills_rpc", {
      p_token_hash: tokenHash,
      p_month: month,
    });

    if (error || !data) {
      mapRpcError(error, "BILLS_LOAD_FAILED", "Không thể tải danh sách khoản cố định.");
    }

    const occurrences: BillOccurrenceItem[] = (data.occurrences ?? []).map(
      (o: Omit<BillOccurrenceItem, "amount"> & { amount: string | number }) => ({
        ...o,
        amount: parseSafeVnd(o.amount),
      })
    );

    const rules: RecurringBillItem[] = (data.rules ?? []).map(
      (r: Omit<RecurringBillItem, "amount"> & { amount: string | number }) => ({
        ...r,
        amount: parseSafeVnd(r.amount),
      })
    );

    const paid = occurrences.filter((o) => o.status === "paid");
    const pending = occurrences.filter((o) => o.status === "pending");
    const skipped = occurrences.filter((o) => o.status === "skipped");

    const paidTotal = sumVnd(paid.map((o) => o.amount));
    const pendingTotal = sumVnd(pending.map((o) => o.amount));

    return jsonOk({
      month: data.month,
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
      categories: data.categories ?? [],
    });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const body = await request.json().catch(() => null);
    const parsed = createBillSchema.parse(body);

    const safeAmount = assertTxAmount(parsed.amount);
    const startMonth = parsed.startMonth ?? getCurrentMonth(session.timezone);
    if (!isValidMonthString(startMonth)) {
      throw new AppError(400, "INVALID_MONTH", "Tháng bắt đầu không hợp lệ (YYYY-MM).");
    }

    const supabase = getSupabaseAdmin();
    const { data: cat } = await supabase
      .from("categories")
      .select("id, kind, is_archived")
      .eq("id", parsed.categoryId)
      .eq("ledger_id", session.ledgerId)
      .maybeSingle();

    if (!cat || cat.is_archived || cat.kind !== "expense") {
      throw new AppError(400, "INVALID_CATEGORY", "Danh mục khoản cố định phải thuộc loại chi tiêu.");
    }

    const { data: bill, error } = await supabase
      .from("recurring_bills")
      .insert({
        ledger_id: session.ledgerId,
        category_id: cat.id,
        title: parsed.title,
        amount: safeAmount,
        due_day: parsed.dueDay,
        start_month: startMonth,
        note: parsed.note?.trim() ? parsed.note.trim() : null,
      })
      .select("id, title, amount, due_day, start_month, stopped_from_month, is_active, note")
      .single();

    if (error || !bill) {
      throw new AppError(500, "BILL_CREATE_FAILED", "Không thể tạo khoản chi cố định.");
    }

    const currentMonth = getCurrentMonth(session.timezone);
    if (startMonth <= currentMonth) {
      await ensureBillOccurrencesUpTo(session.ledgerId, currentMonth);
    }

    return jsonOk(
      {
        bill: {
          id: bill.id,
          title: bill.title,
          amount: parseSafeVnd(bill.amount),
          dueDay: bill.due_day,
          startMonth: bill.start_month,
          stoppedFromMonth: bill.stopped_from_month,
          isActive: bill.is_active,
          note: bill.note,
        },
      },
      201
    );
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}
