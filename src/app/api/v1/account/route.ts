import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";

export async function DELETE(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const supabase = getSupabaseAdmin();

    if (session.authUserId) {
      // Delete Supabase Auth user FIRST: if this fails, ledger & session remain intact so user can retry.
      // On success, FK ledgers(auth_user_id) ON DELETE CASCADE atomically removes ledger, sessions, and all data.
      const { error: delAuthErr } = await supabase.auth.admin.deleteUser(session.authUserId);
      if (delAuthErr) {
        throw new AppError(
          500,
          "AUTH_USER_DELETE_FAILED",
          "Không thể xóa tài khoản đăng nhập. Vui lòng thử lại."
        );
      }

      // Defensive cleanup in case a ledger row was somehow unlinked
      await supabase.from("ledgers").delete().eq("id", session.ledgerId);
    } else {
      // Legacy unlinked ledger: revoke sessions then delete ledger
      await supabase
        .from("device_sessions")
        .update({
          revoked_at: new Date().toISOString(),
          revoked_by_session_id: session.sessionId,
        })
        .eq("ledger_id", session.ledgerId)
        .is("revoked_at", null);

      const { error: delLedgerErr } = await supabase
        .from("ledgers")
        .delete()
        .eq("id", session.ledgerId);

      if (delLedgerErr) {
        throw new AppError(500, "ACCOUNT_DELETE_FAILED", "Không thể xóa dữ liệu sổ.");
      }
    }

    const res = jsonOk({ deleted: true });
    clearSessionCookie(res);
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
