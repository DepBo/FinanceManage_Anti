import { z } from "zod";
import { createStatelessSupabaseAuthClient } from "@/lib/supabase-auth";
import { handleRouteError, jsonOk } from "@/lib/api-response";

const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email không đúng định dạng."),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = forgotSchema.parse(body);

    const origin =
      request.headers.get("origin") ||
      new URL(request.url).origin;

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
