import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";

export async function GET(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from("device_sessions")
      .select("id, device_name, created_at, last_seen_at, expires_at, revoked_at")
      .eq("ledger_id", session.ledgerId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new AppError(500, "DEVICES_LOAD_FAILED", "Không thể tải danh sách thiết bị.");
    }

    return jsonOk({
      devices: (data ?? []).map((d) => ({
        id: d.id,
        deviceName: d.device_name,
        createdAt: d.created_at,
        lastSeenAt: d.last_seen_at,
        expiresAt: d.expires_at,
        revokedAt: d.revoked_at,
        isCurrent: d.id === session.sessionId,
      })),
    });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}
