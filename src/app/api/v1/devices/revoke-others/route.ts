import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from("device_sessions")
      .update({
        revoked_at: new Date().toISOString(),
        revoked_by_session_id: session.sessionId,
      })
      .eq("ledger_id", session.ledgerId)
      .neq("id", session.sessionId)
      .is("revoked_at", null)
      .select("id");

    if (error) {
      throw new AppError(500, "REVOKE_OTHERS_FAILED", "Không thể ngắt các thiết bị khác.");
    }

    return jsonOk({ revokedCount: data?.length ?? 0 });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}
