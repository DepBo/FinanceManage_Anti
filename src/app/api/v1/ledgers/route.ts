import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  attachSessionCookie,
  computeRecoveryLookup,
  createDeviceSession,
  generateRecoveryCode,
  hashRecoveryCode,
  inferDeviceName,
} from "@/lib/auth";
import { DEFAULT_CATEGORIES } from "@/lib/default-categories";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";

const createLedgerSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên của bạn.")
    .max(60, "Tên tối đa 60 ký tự."),
  deviceName: z.string().trim().max(100).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = createLedgerSchema.parse(body);

    const supabase = getSupabaseAdmin();
    const recoveryCode = generateRecoveryCode();
    const recoveryCodeLookup = computeRecoveryLookup(recoveryCode);
    const recoveryCodeHash = hashRecoveryCode(recoveryCode);

    const { data: ledger, error: ledgerError } = await supabase
      .from("ledgers")
      .insert({
        display_name: parsed.displayName,
        timezone: "Asia/Ho_Chi_Minh",
        recovery_code_lookup: recoveryCodeLookup,
        recovery_code_hash: recoveryCodeHash,
      })
      .select("id, display_name, timezone, created_at")
      .single();

    if (ledgerError || !ledger) {
      throw new AppError(500, "LEDGER_CREATE_FAILED", "Không thể tạo sổ mới.");
    }

    const seedRows = DEFAULT_CATEGORIES.map((c) => ({
      ledger_id: ledger.id,
      name: c.name,
      kind: c.kind,
      icon: c.icon,
      color: c.color,
      is_default: true,
      sort_order: c.sort_order,
    }));

    const { error: catError } = await supabase.from("categories").insert(seedRows);
    if (catError) {
      await supabase.from("ledgers").delete().eq("id", ledger.id);
      throw new AppError(500, "CATEGORY_SEED_FAILED", "Không thể khởi tạo danh mục mặc định.");
    }

    const deviceName = inferDeviceName(request, parsed.deviceName);
    const session = await createDeviceSession(ledger.id, deviceName);
    const isMobileClient =
      request.headers.get("x-client-platform")?.toLowerCase() === "mobile";

    const res = jsonOk(
      {
        ledger: {
          id: ledger.id,
          displayName: ledger.display_name,
          timezone: ledger.timezone,
          createdAt: ledger.created_at,
        },
        device: {
          id: session.sessionId,
          deviceName,
          expiresAt: session.expiresAt,
        },
        // Returned ONCE ONLY at ledger creation; server never stores plaintext.
        recoveryCode,
        ...(isMobileClient ? { sessionToken: session.rawToken } : {}),
      },
      201
    );

    if (!isMobileClient) {
      attachSessionCookie(res, session.rawToken, session.expiresAt);
    }
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
