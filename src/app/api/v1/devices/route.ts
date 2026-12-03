import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, mapRpcError, requireTokenHash } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";

export async function GET(request: Request) {
  try {
    const tokenHash = requireTokenHash(request);
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("get_devices_rpc", {
      p_token_hash: tokenHash,
    });

    if (error || !data) {
      mapRpcError(error, "DEVICES_LOAD_FAILED", "Không thể tải danh sách thiết bị.");
    }

    return jsonOk({ devices: data.devices ?? [] });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}
