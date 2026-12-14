import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, mapRpcError, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { assertTxAmount, parseSafeVnd } from "@/lib/money";
import { isValidDateString } from "@/lib/dates";

const patchTxSchema = z.object({
  type: z.enum(["expense", "income"]).optional(),
  amount: z.union([z.number(), z.string()]).optional(),
  categoryId: z.string().uuid("Danh mục không hợp lệ.").optional(),
  savingsGoalId: z.string().uuid().nullish(),
  occurredOn: z.string().optional(),
  note: z.string().trim().max(240, "Ghi chú tối đa 240 ký tự.").nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession(request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = patchTxSchema.parse(body);

    const supabase = getSupabaseAdmin();
    const { data: existing, error: findErr } = await supabase
      .from("transactions")
      .select("id, type, amount, category_id, occurred_on, note, savings_goal_id, bill_occurrence_id")
      .eq("id", id)
      .eq("ledger_id", session.ledgerId)
      .maybeSingle();

    if (findErr) {
      throw new AppError(500, "TRANSACTION_LOOKUP_FAILED", "Không thể tìm giao dịch.");
    }
    if (!existing) {
      throw new AppError(404, "TRANSACTION_NOT_FOUND", "Không tìm thấy giao dịch trong sổ.");
    }

    if (existing.bill_occurrence_id && (parsed.type || parsed.amount !== undefined || parsed.categoryId || parsed.savingsGoalId !== undefined)) {
      throw new AppError(
        409,
        "LINKED_TO_BILL",
        "Giao dịch này gắn với khoản chi cố định. Hãy hoàn tác thanh toán ở mục Cố định nếu cần thay đổi."
      );
    }

    const nextType = parsed.type ?? (existing.type as "expense" | "income");
    const nextCategoryId = parsed.categoryId ?? existing.category_id;
    const nextAmount =
      parsed.amount !== undefined ? assertTxAmount(parsed.amount) : parseSafeVnd(existing.amount);
    const nextDate = parsed.occurredOn ?? existing.occurred_on;

    if (!isValidDateString(nextDate)) {
      throw new AppError(400, "INVALID_DATE", "Ngày giao dịch không hợp lệ (YYYY-MM-DD).");
    }

    const { data: cat } = await supabase
      .from("categories")
      .select("id, name, icon, color, kind, is_default, system_key")
      .eq("id", nextCategoryId)
      .eq("ledger_id", session.ledgerId)
      .maybeSingle();

    if (!cat) {
      throw new AppError(404, "CATEGORY_NOT_FOUND", "Danh mục không tồn tại trong sổ.");
    }
    if (cat.kind !== nextType) {
      throw new AppError(400, "CATEGORY_KIND_MISMATCH", "Danh mục không khớp loại thu/chi.");
    }

    // Preserve the destination on partial edits. Only /withdraw can originate linked income.
    const previousGoal = existing.type === nextType ? existing.savings_goal_id : null;
    const goalId = nextType === "income" ? previousGoal :
      cat.system_key !== "piggy_bank" ? null :
      parsed.savingsGoalId === undefined ? previousGoal : parsed.savingsGoalId;

    const nextNote =
      parsed.note === undefined ? existing.note : parsed.note?.trim() ? parsed.note.trim() : null;

    const { data: updated, error: updErr } = await supabase
      .from("transactions")
      .update({
        type: nextType,
        amount: nextAmount,
        category_id: nextCategoryId,
        savings_goal_id: goalId,
        occurred_on: nextDate,
        note: nextNote,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("ledger_id", session.ledgerId)
      .select("id, type, amount, occurred_on, note, savings_goal_id, bill_occurrence_id, created_at")
      .single();

    if (updErr || !updated) {
      mapRpcError(updErr, "TRANSACTION_UPDATE_FAILED", "Không thể cập nhật giao dịch.");
    }

    return jsonOk({
      transaction: {
        id: updated.id,
        type: updated.type,
        amount: parseSafeVnd(updated.amount),
        occurredOn: updated.occurred_on,
        note: updated.note,
        savingsGoalId: updated.savings_goal_id,
        billOccurrenceId: updated.bill_occurrence_id,
        createdAt: updated.created_at,
        category: {
          id: cat.id,
          name: cat.name,
          icon: cat.icon,
          color: cat.color,
          kind: cat.kind,
          systemKey: cat.system_key,
          isDefault: Boolean(cat.is_default),
        },
      },
    });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession(request);
    const { id } = await context.params;
    const supabase = getSupabaseAdmin();

    const { data: existing, error: findErr } = await supabase
      .from("transactions")
      .select("id, bill_occurrence_id")
      .eq("id", id)
      .eq("ledger_id", session.ledgerId)
      .maybeSingle();

    if (findErr) {
      throw new AppError(500, "TRANSACTION_LOOKUP_FAILED", "Không thể tìm giao dịch.");
    }
    if (!existing) {
      throw new AppError(404, "TRANSACTION_NOT_FOUND", "Không tìm thấy giao dịch trong sổ.");
    }
    if (existing.bill_occurrence_id) {
      throw new AppError(
        409,
        "LINKED_TO_BILL",
        "Giao dịch này gắn với khoản chi cố định. Vui lòng dùng nút Hoàn tác ở mục Cố định."
      );
    }

    const { error: delErr } = await supabase
      .from("transactions")
      .delete()
      .eq("id", id)
      .eq("ledger_id", session.ledgerId);

    if (delErr) {
      throw new AppError(500, "TRANSACTION_DELETE_FAILED", "Không thể xóa giao dịch.");
    }

    return jsonOk({ deleted: true, id });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}
