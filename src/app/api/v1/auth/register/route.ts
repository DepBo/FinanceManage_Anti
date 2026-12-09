import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { assertAuthRateLimit, getClientIp, recordAuthAttempt } from "@/lib/auth";
import { evaluatePasswordStrength } from "@/lib/password-policy";
import {
  issueAccountSessionResponse,
  provisionLedgerForAuthUser,
} from "@/lib/supabase-auth";
import { AppError, handleRouteError } from "@/lib/api-response";

const registerSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .max(60, "Tên tối đa 60 ký tự.")
      .optional(),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Email không đúng định dạng.")
      .max(120, "Email quá dài."),
    password: z.string(),
    confirmPassword: z.string().min(1, "Vui lòng nhập lại mật khẩu."),
    deviceName: z.string().trim().max(100).optional(),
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
    const ip = getClientIp(request);
    await assertAuthRateLimit(ip, "register", 10, 15, false);

    const body = await request.json().catch(() => null);
    const parsed = registerSchema.parse(body);

    await recordAuthAttempt(ip, "register", true);

    const initialDisplayName = parsed.displayName?.trim() || "Bạn";

    const supabaseAdmin = getSupabaseAdmin();
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: parsed.email,
      password: parsed.password,
      email_confirm: true,
      user_metadata: parsed.displayName?.trim()
        ? { display_name: parsed.displayName.trim() }
        : {},
    });

    if (error || !data?.user) {
      const msg = (error?.message ?? "").toLowerCase();
      if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
        throw new AppError(
          409,
          "EMAIL_ALREADY_EXISTS",
          "Email này đã được đăng ký. Bạn hãy chuyển sang đăng nhập nhé."
        );
      }
      throw new AppError(400, "REGISTER_FAILED", "Không thể tạo tài khoản. Vui lòng thử lại.");
    }

    try {
      const ledger = await provisionLedgerForAuthUser({
        authUserId: data.user.id,
        email: parsed.email,
        displayName: initialDisplayName,
      });

      return await issueAccountSessionResponse(request, ledger, parsed.deviceName, 201);
    } catch (err) {
      // Roll back orphaned auth user if ledger provisioning fails
      await supabaseAdmin.auth.admin.deleteUser(data.user.id).catch(() => {});
      throw err;
    }
  } catch (err) {
    return handleRouteError(err);
  }
}
