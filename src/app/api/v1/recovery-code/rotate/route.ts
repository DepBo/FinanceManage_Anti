import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  clearSessionCookie,
  computeRecoveryLookup,
  generateRecoveryCode,
  hashRecoveryCode,
  requireActiveSession,
} from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";

const rotateSchema = z
  .object({
    revokeOtherDevices: z.boolean().default(false),
  })
  .optional();

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const body = await request.json().catch(() => ({}));
    const parsed = rotateSchema.parse(body);

    const newRecoveryCode = generateRecoveryCode();
    const newLookup = computeRecoveryLookup(newRecoveryCode);
    const newHash = hashRecoveryCode(newRecoveryCode);
    const rotatedAt = new Date().toISOString();

    const supabase = getSupabaseAdmin();
    const { error: updErr } = await supabase
      .from("ledgers")
      .update({
        recovery_code_lookup: newLookup,
        recovery_code_hash: newHash,
        recovery_code_rotated_at: rotatedAt,
      })
      .eq("id", session.ledgerId);

    if (updErr) {
      throw new AppError(500, "RECOVERY_ROTATE_FAILED", "Không thể tạo mã khôi phục mới.");
    }

    let revokedOthersCount = 0;
    if (parsed?.revokeOtherDevices) {
      const { data: revoked } = await supabase
        .from("device_sessions")
        .update({
          revoked_at: rotatedAt,
          revoked_by_session_id: session.sessionId,
        })
        .eq("ledger_id", session.ledgerId)
        .neq("id", session.sessionId)
        .is("revoked_at", null)
        .select("id");
      revokedOthersCount = revoked?.length ?? 0;
    }

    // Returned ONCE ONLY; server never stores plaintext.
    return jsonOk({
      recoveryCode: newRecoveryCode,
      rotatedAt,
      revokedOthersCount,
    });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}
