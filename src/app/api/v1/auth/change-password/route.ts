import { z } from "zod";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { evaluatePasswordStrength } from "@/lib/password-policy";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { canChangePassword, createStatelessSupabaseAuthClient } from "@/lib/supabase-auth";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại."),
  newPassword: z.string(),
});

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const { authUserId, email } = session;
    if (!authUserId || !email) {
      throw new AppError(400, "ACCOUNT_NO_EMAIL_AUTH", "Tài khoản chưa liên kết đăng nhập bằng email.");
    }
    if (!(await canChangePassword(session))) {
      throw new AppError(400, "OAUTH_ONLY_ACCOUNT", "Tài khoản đăng nhập bằng Google nên không có mật khẩu cục bộ để đổi.");
    }

    const { currentPassword, newPassword } = changePasswordSchema.parse(
      await request.json().catch(() => null)
    );
    if (currentPassword === newPassword) {
      throw new AppError(400, "PASSWORD_UNCHANGED", "Mật khẩu mới phải khác mật khẩu hiện tại.");
    }
    const policy = evaluatePasswordStrength(newPassword);
    if (!policy.valid) {
      throw new AppError(400, "VALIDATION_ERROR", policy.errorMessage ?? "Mật khẩu mới không hợp lệ.");
    }

    const client = createStatelessSupabaseAuthClient(true);
    const { data, error } = await client.auth.signInWithPassword({ email, password: currentPassword });
    if (error?.status === 429) {
      throw new AppError(429, "TOO_MANY_REQUESTS", "Vui lòng thử lại sau ít phút.");
    }
    if (error?.status && error.status >= 500) {
      throw new AppError(502, "AUTH_VERIFY_FAILED", "Không thể xác thực mật khẩu lúc này.");
    }
    // A stale ledger email must never authorize an update for a different Auth user.
    if (error || data.user?.id !== authUserId) {
      throw new AppError(400, "INVALID_CURRENT_PASSWORD", "Mật khẩu hiện tại không đúng.");
    }

    const { error: updateError } = await getSupabaseAdmin().auth.admin.updateUserById(
      authUserId, { password: newPassword }
    );
    if (updateError) {
      throw new AppError(400, "PASSWORD_UPDATE_FAILED", "Không thể cập nhật mật khẩu mới.");
    }
    return jsonOk({ changed: true });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}
