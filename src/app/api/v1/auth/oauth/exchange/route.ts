import { z } from "zod";
import { assertAuthRateLimit, getClientIp, recordAuthAttempt } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  issueAccountSessionResponse,
  provisionLedgerForAuthUser,
} from "@/lib/supabase-auth";
import { AppError, handleRouteError } from "@/lib/api-response";

const exchangeSchema = z.object({
  accessToken: z.string().min(10, "Thiếu mã xác thực từ Google."),
  deviceName: z.string().trim().max(100).optional(),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    await assertAuthRateLimit(ip, "oauth", 20, 15, false);

    const body = await request.json().catch(() => null);
    const parsed = exchangeSchema.parse(body);

    const supabaseAdmin = getSupabaseAdmin();
    const { data, error } = await supabaseAdmin.auth.getUser(parsed.accessToken);

    if (error || !data?.user) {
      await recordAuthAttempt(ip, "oauth", false);
      throw new AppError(401, "INVALID_OAUTH_TOKEN", "Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn.");
    }

    await recordAuthAttempt(ip, "oauth", true);

    const user = data.user;
    const meta = user.user_metadata as Record<string, unknown> | undefined;
    const displayName =
      (typeof meta?.full_name === "string" && meta.full_name.trim()) ||
      (typeof meta?.name === "string" && meta.name.trim()) ||
      (typeof meta?.display_name === "string" && meta.display_name.trim()) ||
      (user.email ? user.email.split("@")[0] : "Bạn");

    const ledger = await provisionLedgerForAuthUser({
      authUserId: user.id,
      email: user.email ?? null,
      displayName,
    });

    return await issueAccountSessionResponse(request, ledger, parsed.deviceName, 200);
  } catch (err) {
    return handleRouteError(err);
  }
}
