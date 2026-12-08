import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { evaluatePasswordStrength } from "@/lib/password-policy";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";

const resetSchema = z
  .object({
    accessToken: z.string().min(10, "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn."),
    password: z.string(),
    confirmPassword: z.string().min(1, "Vui lòng xác nhận mật khẩu mới."),
  })
  .superRefine((data, ctx) => {
    const res = evaluatePasswordStrength(data.password);
    if (!res.valid && res.errorMessage) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: res.errorMessage,
        path: ["password"],
      });
    }
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Mật khẩu xác nhận không khớp.",
        path: ["confirmPassword"],
      });
    }
  });

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = resetSchema.parse(body);

    const supabaseAdmin = getSupabaseAdmin();
    const { data, error } = await supabaseAdmin.auth.getUser(parsed.accessToken);
    if (error || !data?.user) {
      throw new AppError(
        401,
        "INVALID_RECOVERY_TOKEN",
        "Liên kết đặt lại mật khẩu đã hết hạn. Vui lòng yêu cầu gửi lại email."
      );
    }

    const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(data.user.id, {
      password: parsed.password,
    });
    if (updateErr) {
      throw new AppError(400, "PASSWORD_UPDATE_FAILED", "Không thể cập nhật mật khẩu mới.");
    }

    // Revoke all active application device sessions so old cookies/Bearer tokens stop working immediately
    const { data: ledger, error: ledgerErr } = await supabaseAdmin
      .from("ledgers")
      .select("id")
      .eq("auth_user_id", data.user.id)
      .maybeSingle();

    if (ledgerErr) {
      throw new AppError(
        500,
        "SESSION_REVOKE_FAILED",
        "Đã đổi mật khẩu nhưng không thể thu hồi các phiên cũ. Vui lòng đăng nhập lại và ngắt thiết bị cũ."
      );
    }

    if (ledger?.id) {
      const { error: revokeErr } = await supabaseAdmin
        .from("device_sessions")
        .update({ revoked_at: new Date().toISOString() })
        .eq("ledger_id", ledger.id)
        .is("revoked_at", null);

      if (revokeErr) {
        throw new AppError(
          500,
          "SESSION_REVOKE_FAILED",
          "Đã đổi mật khẩu nhưng không thể thu hồi các phiên cũ. Vui lòng đăng nhập lại và ngắt thiết bị cũ."
        );
      }
    }

    return jsonOk({ updated: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
