import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { handleRouteError, jsonOk } from "@/lib/api-response";

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const supabase = getSupabaseAdmin();

    await supabase
      .from("device_sessions")
      .update({
        revoked_at: new Date().toISOString(),
        revoked_by_session_id: session.sessionId,
      })
      .eq("id", session.sessionId)
      .eq("ledger_id", session.ledgerId);

    const res = jsonOk({ ok: true });
    clearSessionCookie(res);
    return res;
  } catch (err) {
    const res = handleRouteError(err);
    clearSessionCookie(res);
    return res;
  }
}
