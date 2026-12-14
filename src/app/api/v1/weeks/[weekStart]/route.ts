import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  clearSessionCookie,
  mapRpcError,
  requireActiveSession,
  requireTokenHash,
} from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { normalizeWeekDashboard, upsertOpeningBalance } from "@/lib/weeks";
import { assertOpeningAmount } from "@/lib/money";
import { isValidDateString } from "@/lib/dates";

const putBudgetSchema = z.object({
  openingAmount: z.union([z.number(), z.string()]),
  note: z.string().trim().max(200).nullable().optional(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ weekStart: string }> }
) {
  try {
    const tokenHash = requireTokenHash(request);
    const { weekStart } = await context.params;
    if (!isValidDateString(weekStart)) {
      throw new AppError(400, "INVALID_WEEK_START", "Ngày đầu tuần không hợp lệ (YYYY-MM-DD).");
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("get_week_summary_rpc", {
      p_token_hash: tokenHash,
      p_week_start: weekStart,
    });

    if (error || !data) {
      mapRpcError(error, "WEEK_LOAD_FAILED", "Không thể tải dữ liệu tuần này.");
    }

    return jsonOk(normalizeWeekDashboard(data));
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ weekStart: string }> }
) {
  try {
    const session = await requireActiveSession(request);
    const { weekStart } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = putBudgetSchema.parse(body);
    const safeAmount = assertOpeningAmount(parsed.openingAmount);

    const saved = await upsertOpeningBalance(
      session.ledgerId,
      weekStart,
      safeAmount,
      parsed.note,
      session.weekStartDay
    );
    return jsonOk(saved);
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}
