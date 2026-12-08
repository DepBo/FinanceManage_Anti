import { z } from "zod";
import {
  createStatelessSupabaseAuthClient,
  issueAccountSessionResponse,
  provisionLedgerForAuthUser,
} from "@/lib/supabase-auth";
import { AppError, handleRouteError } from "@/lib/api-response";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Email không đúng định dạng."),
  password: z.string().min(1, "Vui lòng nhập mật khẩu."),
  deviceName: z.string().trim().max(100).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.parse(body);

    const authClient = createStatelessSupabaseAuthClient();
    const { data, error } = await authClient.auth.signInWithPassword({
      email: parsed.email,
      password: parsed.password,
    });

    if (error || !data?.user) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Email hoặc mật khẩu chưa đúng.");
    }

    const meta = data.user.user_metadata as Record<string, unknown> | undefined;
    const displayName =
      (typeof meta?.display_name === "string" && meta.display_name.trim()) ||
      (typeof meta?.full_name === "string" && meta.full_name.trim()) ||
      (typeof meta?.name === "string" && meta.name.trim()) ||
      (data.user.email ? data.user.email.split("@")[0] : "Bạn");

    const ledger = await provisionLedgerForAuthUser({
      authUserId: data.user.id,
      email: data.user.email ?? parsed.email,
      displayName,
    });

    return await issueAccountSessionResponse(request, ledger, parsed.deviceName, 200);
  } catch (err) {
    return handleRouteError(err);
  }
}
