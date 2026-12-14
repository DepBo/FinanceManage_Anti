import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, mapRpcError, requireTokenHash } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { assertTxAmount, parseSafeVnd } from "@/lib/money";
import { getTodayDate, isValidDateString } from "@/lib/dates";

const createTxSchema = z.object({
  type: z.enum(["expense", "income"]),
  amount: z.union([z.number(), z.string()]),
  categoryId: z.string().uuid("Danh mục không hợp lệ."),
  savingsGoalId: z.string().uuid().nullish(),
  occurredOn: z.string().optional(),
  note: z.string().trim().max(240, "Ghi chú tối đa 240 ký tự.").nullable().optional(),
});

export async function POST(request: Request) {
  try {
    const tokenHash = requireTokenHash(request);
    const body = await request.json().catch(() => null);
    const parsed = createTxSchema.parse(body);

    const safeAmount = assertTxAmount(parsed.amount);
    const occurredOn = parsed.occurredOn ?? getTodayDate();
    if (!isValidDateString(occurredOn)) {
      throw new AppError(400, "INVALID_DATE", "Ngày giao dịch không hợp lệ (YYYY-MM-DD).");
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("create_transaction_rpc", {
      p_token_hash: tokenHash,
      p_type: parsed.type,
      p_savings_goal_id: parsed.type === "expense" ? parsed.savingsGoalId ?? null : null,
      p_amount: safeAmount,
      p_category_id: parsed.categoryId,
      p_occurred_on: occurredOn,
      p_note: parsed.note?.trim() ? parsed.note.trim() : null,
    });

    if (error || !data) {
      mapRpcError(error, "TRANSACTION_CREATE_FAILED", "Không thể lưu giao dịch.");
    }

    return jsonOk(
      {
        transaction: {
          ...data,
          amount: parseSafeVnd(data.amount),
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
