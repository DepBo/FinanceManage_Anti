import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";

const patchCategorySchema = z.object({
  name: z.string().trim().min(1, "Tên danh mục không được để trống.").max(40).optional(),
  icon: z.string().trim().min(1).max(32).optional(),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Mã màu không hợp lệ.")
    .optional(),
  isArchived: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession(request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = patchCategorySchema.parse(body);

    const supabase = getSupabaseAdmin();
    const { data: existing } = await supabase
      .from("categories")
      .select("id, system_key")
      .eq("id", id)
      .eq("ledger_id", session.ledgerId)
      .maybeSingle();

    if (!existing) {
      throw new AppError(404, "CATEGORY_NOT_FOUND", "Không tìm thấy danh mục trong sổ.");
    }
    if (existing.system_key === "piggy_bank" && parsed.isArchived) {
      throw new AppError(400, "CANNOT_ARCHIVE_SYSTEM_CATEGORY", "Không thể xóa hoặc ẩn danh mục Heo đất.");
    }

    const patchData: Record<string, unknown> = {};
    if (parsed.name !== undefined) patchData.name = parsed.name;
    if (parsed.icon !== undefined) patchData.icon = parsed.icon;
    if (parsed.color !== undefined) patchData.color = parsed.color;
    if (parsed.isArchived !== undefined) patchData.is_archived = parsed.isArchived;

    const { data: updated, error } = await supabase
      .from("categories")
      .update(patchData)
      .eq("id", id)
      .eq("ledger_id", session.ledgerId)
      .select("id, name, kind, icon, color, is_default, system_key, is_archived, sort_order")
      .single();

    if (error) {
      if (error.code === "23505") {
        throw new AppError(409, "CATEGORY_DUPLICATE", "Tên danh mục này đã tồn tại.");
      }
      throw new AppError(500, "CATEGORY_UPDATE_FAILED", "Không thể cập nhật danh mục.");
    }

    return jsonOk({
      category: {
        id: updated.id,
        name: updated.name,
        kind: updated.kind,
        icon: updated.icon,
        color: updated.color,
        systemKey: updated.system_key,
        isDefault: updated.is_default,
        isArchived: updated.is_archived,
        sortOrder: updated.sort_order,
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

    const { data: existing } = await supabase
      .from("categories")
      .select("id, system_key")
      .eq("id", id)
      .eq("ledger_id", session.ledgerId)
      .maybeSingle();

    if (!existing) {
      throw new AppError(404, "CATEGORY_NOT_FOUND", "Không tìm thấy danh mục trong sổ.");
    }
    if (existing.system_key === "piggy_bank") {
      throw new AppError(400, "CANNOT_ARCHIVE_SYSTEM_CATEGORY", "Không thể xóa hoặc ẩn danh mục Heo đất.");
    }

    // Check if category is referenced by any transaction, recurring bill, or occurrence
    const [txCount, billCount, occCount] = await Promise.all([
      supabase
        .from("transactions")
        .select("id", { count: "exact", head: true })
        .eq("ledger_id", session.ledgerId)
        .eq("category_id", id),
      supabase
        .from("recurring_bills")
        .select("id", { count: "exact", head: true })
        .eq("ledger_id", session.ledgerId)
        .eq("category_id", id),
      supabase
        .from("bill_occurrences")
        .select("id", { count: "exact", head: true })
        .eq("ledger_id", session.ledgerId)
        .eq("category_id_snapshot", id),
    ]);

    const totalRefs = (txCount.count ?? 0) + (billCount.count ?? 0) + (occCount.count ?? 0);

    if (totalRefs > 0) {
      const { error: archErr } = await supabase
        .from("categories")
        .update({ is_archived: true })
        .eq("id", id)
        .eq("ledger_id", session.ledgerId);
      if (archErr) {
        throw new AppError(500, "CATEGORY_ARCHIVE_FAILED", "Không thể ẩn danh mục.");
      }
      return jsonOk({ archived: true, id });
    }

    const { error: delErr } = await supabase
      .from("categories")
      .delete()
      .eq("id", id)
      .eq("ledger_id", session.ledgerId);

    if (delErr) {
      throw new AppError(500, "CATEGORY_DELETE_FAILED", "Không thể xóa danh mục.");
    }

    return jsonOk({ deleted: true, id });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}
