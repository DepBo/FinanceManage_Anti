import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";

export async function DELETE(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const supabase = getSupabaseAdmin();

    // 1. Revoke all device sessions immediately before deletion
    await supabase
      .from("device_sessions")
      .update({
        revoked_at: new Date().toISOString(),
        revoked_by_session_id: session.sessionId,
      })
      .eq("ledger_id", session.ledgerId)
      .is("revoked_at", null);

    // 2. Delete ledger (cascades weeks, transactions, bills, categories, sessions)
    const { error: delLedgerErr } = await supabase
      .from("ledgers")
      .delete()
      .eq("id", session.ledgerId);

    if (delLedgerErr) {
      throw new AppError(500, "ACCOUNT_DELETE_FAILED", "Không thể xóa dữ liệu sổ.");
    }

    // 3. Delete Supabase Auth user if linked
    if (session.authUserId) {
      const { error: delAuthErr } = await supabase.auth.admin.deleteUser(session.authUserId);
      if (delAuthErr) {
        throw new AppError(500, "AUTH_USER_DELETE_FAILED", "Đã xóa sổ nhưng chưa thể xóa tài khoản đăng nhập.");
      }
    }

    const res = jsonOk({ deleted: true });
    clearSessionCookie(res);
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
