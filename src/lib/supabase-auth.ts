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
  needsOnboarding: boolean;
  guideCompletedVersion: number;
}

const ALLOWED_APP_ORIGINS = new Set<string>([
  "https://sochitieu-ten.vercel.app",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
]);

export function resolveSafeAppOrigin(request: Request): string {
  const envOrigin = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  if (envOrigin) {
    ALLOWED_APP_ORIGINS.add(envOrigin);
  }

  const reqOrigin = request.headers.get("origin")?.trim().replace(/\/$/, "");
  if (reqOrigin && ALLOWED_APP_ORIGINS.has(reqOrigin)) {
    return reqOrigin;
  }

  return envOrigin || "https://sochitieu-ten.vercel.app";
}

/**
 * Fresh per-request Supabase Auth client with persistSession=false
 * so signInWithPassword / resetPasswordForEmail never mutates the shared admin singleton.
 */
export function createStatelessSupabaseAuthClient(publicKeyOnly = false): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    (publicKeyOnly ? undefined : process.env.SUPABASE_SERVICE_ROLE_KEY);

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

  const { data, error } = await supabase.rpc("provision_auth_ledger", {
    p_auth_user_id: params.authUserId,
    p_email: normalizedEmail,
    p_display_name: safeName,
    p_categories: DEFAULT_CATEGORIES,
  });

  if (error) {
    throw new AppError(500, "LEDGER_PROVISION_FAILED", "Không thể khởi tạo sổ cho tài khoản.");
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new AppError(500, "LEDGER_PROVISION_FAILED", "Không thể khởi tạo sổ cho tài khoản.");
  }

  return {
    id: row.id,
    displayName: row.display_name,
    email: row.email ?? null,
    timezone: row.timezone,
    createdAt: row.created_at,
    needsOnboarding: row.onboarding_completed_at == null,
    guideCompletedVersion: Number(row.guide_completed_version ?? 0),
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
        needsOnboarding: ledger.needsOnboarding,
        guideCompletedVersion: ledger.guideCompletedVersion,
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

export async function canChangePassword(session: {
  authUserId: string | null;
  email: string | null;
}): Promise<boolean> {
  if (!session.authUserId || !session.email) return false;
  const { data, error } = await getSupabaseAdmin().auth.admin.getUserById(session.authUserId);
  if (error || !data.user) {
    throw new AppError(502, "AUTH_LOOKUP_FAILED", "Không thể kiểm tra phương thức đăng nhập.");
  }
  const providers = data.user.app_metadata?.providers;
  return (Array.isArray(providers) && providers.includes("email")) ||
    Boolean(data.user.identities?.some((identity) => identity.provider === "email"));
}
