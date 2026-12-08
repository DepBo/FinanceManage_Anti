import { z } from "zod";
import { assertAuthRateLimit, getClientIp, recordAuthAttempt } from "@/lib/auth";
import {
  createStatelessSupabaseAuthClient,
  resolveSafeAppOrigin,
} from "@/lib/supabase-auth";
import { handleRouteError, jsonOk } from "@/lib/api-response";

const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email không đúng định dạng."),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    await assertAuthRateLimit(ip, "forgot", 5, 15, false);

    const body = await request.json().catch(() => null);
    const parsed = forgotSchema.parse(body);

    await recordAuthAttempt(ip, "forgot", true);

    const origin = resolveSafeAppOrigin(request);
    const authClient = createStatelessSupabaseAuthClient();
    await authClient.auth.resetPasswordForEmail(parsed.email, {
      redirectTo: `${origin}/auth/reset-password`,
    });

    // Always return generic success to avoid leaking account existence
    return jsonOk({
      sent: true,
      message: "Nếu email đã đăng ký, liên kết đặt lại mật khẩu đã được gửi vào hộp thư của bạn.",
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
