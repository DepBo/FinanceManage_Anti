import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";

export async function GET(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const url = new URL(request.url);
    const includeArchived = url.searchParams.get("includeArchived") === "true";

    const supabase = getSupabaseAdmin();
    let query = supabase
      .from("categories")
      .select("id, name, kind, icon, color, is_default, is_archived, sort_order")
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
