import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  assertRecoveryRateLimit,
  attachSessionCookie,
  computeRecoveryLookup,
  createDeviceSession,
  getClientIp,
  inferDeviceName,
  normalizeRecoveryCode,
  recordRecoveryAttempt,
  verifyRecoveryCode,
} from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";

const recoverSchema = z.object({
  recoveryCode: z
    .string()
    .trim()
    .min(10, "Vui lòng nhập đầy đủ mã khôi phục.")
    .max(40, "Mã khôi phục không hợp lệ."),
  deviceName: z.string().trim().max(100).optional(),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    await assertRecoveryRateLimit(ip);

    const body = await request.json().catch(() => null);
    const parsed = recoverSchema.parse(body);
    const normalized = normalizeRecoveryCode(parsed.recoveryCode);

    if (normalized.length !== 16) {
      await recordRecoveryAttempt(ip, false);
      throw new AppError(401, "INVALID_RECOVERY_CODE", "Mã khôi phục không đúng hoặc đã hết hiệu lực.");
    }

    const lookup = computeRecoveryLookup(normalized);
    const supabase = getSupabaseAdmin();

    const { data: ledger, error } = await supabase
      .from("ledgers")
      .select("id, display_name, timezone, recovery_code_hash")
      .eq("recovery_code_lookup", lookup)
      .maybeSingle();

    if (error) {
      throw new AppError(500, "RECOVERY_LOOKUP_FAILED", "Không thể kiểm tra mã khôi phục.");
    }

    if (!ledger || !verifyRecoveryCode(normalized, ledger.recovery_code_hash)) {
      await recordRecoveryAttempt(ip, false);
      throw new AppError(401, "INVALID_RECOVERY_CODE", "Mã khôi phục không đúng hoặc đã hết hiệu lực.");
    }

    await recordRecoveryAttempt(ip, true);

    const deviceName = inferDeviceName(request, parsed.deviceName);
    const session = await createDeviceSession(ledger.id, deviceName);
    const isMobileClient =
      request.headers.get("x-client-platform")?.toLowerCase() === "mobile";

    const res = jsonOk({
      ledger: {
        id: ledger.id,
        displayName: ledger.display_name,
        timezone: ledger.timezone,
      },
      device: {
        id: session.sessionId,
        deviceName,
        expiresAt: session.expiresAt,
      },
      ...(isMobileClient ? { sessionToken: session.rawToken } : {}),
    });

    if (!isMobileClient) {
      attachSessionCookie(res, session.rawToken, session.expiresAt);
    }
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
