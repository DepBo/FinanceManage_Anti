import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession(request);
    const { id } = await context.params;
    const supabase = getSupabaseAdmin();

    const { data: target } = await supabase
      .from("device_sessions")
      .select("id, revoked_at")
      .eq("id", id)
      .eq("ledger_id", session.ledgerId)
      .maybeSingle();

    if (!target) {
      throw new AppError(404, "DEVICE_NOT_FOUND", "Không tìm thấy thiết bị trong sổ của bạn.");
    }

    if (!target.revoked_at) {
      const { error } = await supabase
        .from("device_sessions")
        .update({
          revoked_at: new Date().toISOString(),
          revoked_by_session_id: session.sessionId,
        })
        .eq("id", id)
        .eq("ledger_id", session.ledgerId);

      if (error) {
        throw new AppError(500, "DEVICE_REVOKE_FAILED", "Không thể ngắt kết nối thiết bị.");
      }
    }

    const res = jsonOk({ revoked: true, id, isSelf: id === session.sessionId });
    if (id === session.sessionId) {
      clearSessionCookie(res);
    }
    return res;
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}
