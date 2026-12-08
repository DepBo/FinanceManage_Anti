import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  attachSessionCookie,
  createDeviceSession,
  inferDeviceName,
} from "@/lib/auth";
import { DEFAULT_CATEGORIES } from "@/lib/default-categories";
import { AppError, jsonOk } from "@/lib/api-response";

export interface ProvisionedLedger {
  id: string;
  displayName: string;
  email: string | null;
  timezone: string;
  createdAt: string;
}

/**
 * Fresh per-request Supabase Auth client with persistSession=false
 * so signInWithPassword / resetPasswordForEmail never mutates the shared admin singleton.
 */
export function createStatelessSupabaseAuthClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new AppError(500, "AUTH_CONFIG_MISSING", "Thiếu cấu hình Supabase Auth trên máy chủ.");
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function provisionLedgerForAuthUser(params: {
  authUserId: string;
  email: string | null;
  displayName: string;
}): Promise<ProvisionedLedger> {
  const supabase = getSupabaseAdmin();
  const normalizedEmail = params.email?.trim().toLowerCase() || null;
  const safeName = params.displayName.trim().slice(0, 60) || "Bạn";

  const { data: existing, error: lookupErr } = await supabase
    .from("ledgers")
    .select("id, display_name, email, timezone, created_at")
    .eq("auth_user_id", params.authUserId)
    .maybeSingle();

  if (lookupErr) {
    throw new AppError(500, "LEDGER_LOOKUP_FAILED", "Không thể kiểm tra sổ của tài khoản.");
  }

  if (existing) {
    if (normalizedEmail && existing.email !== normalizedEmail) {
      await supabase
        .from("ledgers")
        .update({ email: normalizedEmail })
        .eq("id", existing.id);
    }
    return {
      id: existing.id,
      displayName: existing.display_name,
      email: normalizedEmail ?? existing.email,
      timezone: existing.timezone,
      createdAt: existing.created_at,
    };
  }

  const { data: created, error: createErr } = await supabase
    .from("ledgers")
    .insert({
      auth_user_id: params.authUserId,
      email: normalizedEmail,
      display_name: safeName,
      timezone: "Asia/Ho_Chi_Minh",
    })
    .select("id, display_name, email, timezone, created_at")
    .single();

  if (createErr) {
    // Handle concurrent first-login race cleanly
    if (createErr.code === "23505") {
      const { data: retry } = await supabase
        .from("ledgers")
        .select("id, display_name, email, timezone, created_at")
        .eq("auth_user_id", params.authUserId)
        .maybeSingle();
      if (retry) {
        return {
          id: retry.id,
          displayName: retry.display_name,
          email: retry.email,
          timezone: retry.timezone,
          createdAt: retry.created_at,
        };
      }
    }
    throw new AppError(500, "LEDGER_CREATE_FAILED", "Không thể khởi tạo sổ mới cho tài khoản.");
  }

  if (!created) {
    throw new AppError(500, "LEDGER_CREATE_FAILED", "Không thể khởi tạo sổ mới cho tài khoản.");
  }

  const seedRows = DEFAULT_CATEGORIES.map((c) => ({
    ledger_id: created.id,
    name: c.name,
    kind: c.kind,
    icon: c.icon,
    color: c.color,
    is_default: true,
    sort_order: c.sort_order,
  }));

  const { error: catErr } = await supabase.from("categories").insert(seedRows);
  if (catErr) {
    await supabase.from("ledgers").delete().eq("id", created.id);
    throw new AppError(500, "CATEGORY_SEED_FAILED", "Không thể khởi tạo danh mục mặc định.");
  }

  return {
    id: created.id,
    displayName: created.display_name,
    email: created.email,
    timezone: created.timezone,
    createdAt: created.created_at,
  };
}

export async function issueAccountSessionResponse(
  request: Request,
  ledger: ProvisionedLedger,
  explicitDeviceName?: string,
  status = 200
) {
  const deviceName = inferDeviceName(request, explicitDeviceName);
  const session = await createDeviceSession(ledger.id, deviceName);
  const isMobileClient =
    request.headers.get("x-client-platform")?.toLowerCase() === "mobile";

  const res = jsonOk(
    {
      ledger: {
        id: ledger.id,
        displayName: ledger.displayName,
        email: ledger.email,
        timezone: ledger.timezone,
        createdAt: ledger.createdAt,
      },
      device: {
        id: session.sessionId,
        deviceName,
        expiresAt: session.expiresAt,
      },
      ...(isMobileClient ? { sessionToken: session.rawToken } : {}),
    },
    status
  );

  if (!isMobileClient) {
    attachSessionCookie(res, session.rawToken, session.expiresAt);
  }
  return res;
}
