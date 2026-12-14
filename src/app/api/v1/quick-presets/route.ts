import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { assertTxAmount } from "@/lib/money";
import { mapQuickPresetRow, type RawQuickPresetRow } from "@/lib/quick-presets";

const PRESET_SELECT =
  "id, type, amount, note, sort_order, categories!inner(id, name, icon, color, kind, is_default, system_key)";

const createPresetSchema = z.object({
  type: z.enum(["expense", "income"]).default("expense"),
  amount: z.union([z.number(), z.string()]),
  categoryId: z.string().uuid("Danh mục không hợp lệ."),
  note: z.string().trim().max(120, "Ghi chú tối đa 120 ký tự.").optional().nullable(),
});

export async function GET(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from("quick_presets")
      .select(PRESET_SELECT)
      .eq("ledger_id", session.ledgerId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      throw new AppError(500, "PRESETS_LOAD_FAILED", "Không thể tải danh sách chi tiêu nhanh.");
    }

    return jsonOk({
      presets: ((data ?? []) as unknown as RawQuickPresetRow[]).map(mapQuickPresetRow),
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
    const parsed = createPresetSchema.parse(body);
    const amount = assertTxAmount(parsed.amount);
    const cleanNote = parsed.note && parsed.note.trim().length > 0 ? parsed.note.trim() : null;

    const supabase = getSupabaseAdmin();

    // Verify category ownership & kind match
    const { data: cat } = await supabase
      .from("categories")
      .select("id, kind")
      .eq("id", parsed.categoryId)
      .eq("ledger_id", session.ledgerId)
      .maybeSingle();

    if (!cat) {
      throw new AppError(404, "CATEGORY_NOT_FOUND", "Không tìm thấy danh mục trong sổ.");
    }
    if (cat.kind !== parsed.type) {
      throw new AppError(400, "CATEGORY_KIND_MISMATCH", "Danh mục không khớp với loại giao dịch.");
    }

    const { data, error } = await supabase
      .from("quick_presets")
      .insert({
        ledger_id: session.ledgerId,
        category_id: parsed.categoryId,
        type: parsed.type,
        amount,
        note: cleanNote,
        sort_order: 0,
      })
      .select(PRESET_SELECT)
      .single();

    if (error || !data) {
      throw new AppError(500, "PRESET_CREATE_FAILED", "Không thể lưu mẫu chi tiêu nhanh.");
    }

    return jsonOk(
      { preset: mapQuickPresetRow(data as unknown as RawQuickPresetRow) },
      201
    );
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}
