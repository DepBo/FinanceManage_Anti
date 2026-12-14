import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";

const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên danh mục.")
    .max(40, "Tên danh mục tối đa 40 ký tự."),
  kind: z.enum(["expense", "income"]),
  icon: z.string().trim().min(1).max(32).default("tag"),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Mã màu không hợp lệ.")
    .default("#4E9F68"),
});

export async function GET(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const url = new URL(request.url);
    const includeArchived = url.searchParams.get("includeArchived") === "true";

    const supabase = getSupabaseAdmin();
    let query = supabase
      .from("categories")
      .select("id, name, kind, icon, color, is_default, system_key, is_archived, sort_order")
      .eq("ledger_id", session.ledgerId)
      .order("kind", { ascending: true })
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (!includeArchived) {
      query = query.eq("is_archived", false);
    }

    const { data, error } = await query;
    if (error) {
      throw new AppError(500, "CATEGORIES_LOAD_FAILED", "Không thể tải danh mục.");
    }

    return jsonOk({
      categories: (data ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        kind: c.kind as "expense" | "income",
        icon: c.icon,
        color: c.color,
        systemKey: c.system_key,
        isDefault: c.is_default,
        isArchived: c.is_archived,
        sortOrder: c.sort_order,
      })),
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
    const parsed = createCategorySchema.parse(body);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("categories")
      .insert({
        ledger_id: session.ledgerId,
        name: parsed.name,
        kind: parsed.kind,
        icon: parsed.icon,
        color: parsed.color,
        is_default: false,
        sort_order: 100,
      })
      .select("id, name, kind, icon, color, is_default, system_key, is_archived, sort_order")
      .single();

    if (error) {
      if (error.code === "23505") {
        throw new AppError(409, "CATEGORY_DUPLICATE", "Tên danh mục này đã tồn tại.");
      }
      throw new AppError(500, "CATEGORY_CREATE_FAILED", "Không thể tạo danh mục mới.");
    }

    return jsonOk(
      {
        category: {
          id: data.id,
          name: data.name,
          kind: data.kind,
          icon: data.icon,
          color: data.color,
          systemKey: data.system_key,
          isDefault: data.is_default,
          isArchived: data.is_archived,
          sortOrder: data.sort_order,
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
