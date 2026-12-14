import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { assertTxAmount } from "@/lib/money";
import { mapQuickPresetRow, type RawQuickPresetRow } from "@/lib/quick-presets";

const PRESET_SELECT =
  "id, type, amount, note, sort_order, categories!inner(id, name, icon, color, kind, is_default, system_key)";

const patchPresetSchema = z.object({
  type: z.enum(["expense", "income"]).optional(),
  amount: z.union([z.number(), z.string()]).optional(),
  categoryId: z.string().uuid("Danh mục không hợp lệ.").optional(),
  note: z.string().trim().max(120, "Ghi chú tối đa 120 ký tự.").optional().nullable(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession(request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = patchPresetSchema.parse(body);

    const supabase = getSupabaseAdmin();
    const { data: existing } = await supabase
      .from("quick_presets")
      .select("id, type, category_id")
      .eq("id", id)
      .eq("ledger_id", session.ledgerId)
      .maybeSingle();

    if (!existing) {
      throw new AppError(404, "PRESET_NOT_FOUND", "Không tìm thấy mẫu chi tiêu nhanh.");
    }

    const nextType = parsed.type ?? (existing.type as "expense" | "income");
    const nextCategoryId = parsed.categoryId ?? existing.category_id;

    if (parsed.type !== undefined || parsed.categoryId !== undefined) {
      const { data: cat } = await supabase
        .from("categories")
        .select("id, kind")
        .eq("id", nextCategoryId)
        .eq("ledger_id", session.ledgerId)
        .maybeSingle();

      if (!cat) {
        throw new AppError(404, "CATEGORY_NOT_FOUND", "Không tìm thấy danh mục trong sổ.");
      }
      if (cat.kind !== nextType) {
        throw new AppError(400, "CATEGORY_KIND_MISMATCH", "Danh mục không khớp với loại giao dịch.");
      }
    }

    const patchData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (parsed.type !== undefined) patchData.type = parsed.type;
    if (parsed.categoryId !== undefined) patchData.category_id = parsed.categoryId;
    if (parsed.amount !== undefined) patchData.amount = assertTxAmount(parsed.amount);
    if (parsed.note !== undefined) {
      patchData.note = parsed.note && parsed.note.trim().length > 0 ? parsed.note.trim() : null;
    }

    const { data: updated, error } = await supabase
      .from("quick_presets")
      .update(patchData)
      .eq("id", id)
      .eq("ledger_id", session.ledgerId)
      .select(PRESET_SELECT)
      .single();

    if (error || !updated) {
      throw new AppError(500, "PRESET_UPDATE_FAILED", "Không thể cập nhật mẫu chi tiêu nhanh.");
    }

    return jsonOk({
      preset: mapQuickPresetRow(updated as unknown as RawQuickPresetRow),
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

    const { data: existing } = await supabase
      .from("quick_presets")
      .select("id")
      .eq("id", id)
      .eq("ledger_id", session.ledgerId)
      .maybeSingle();

    if (!existing) {
      throw new AppError(404, "PRESET_NOT_FOUND", "Không tìm thấy mẫu chi tiêu nhanh.");
    }

    const { error } = await supabase
      .from("quick_presets")
      .delete()
      .eq("id", id)
      .eq("ledger_id", session.ledgerId);

    if (error) {
      throw new AppError(500, "PRESET_DELETE_FAILED", "Không thể xóa mẫu chi tiêu nhanh.");
    }

    return jsonOk({ deletedId: id });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}
