import { DEFAULT_WEEK_START_DAY, isValidWeekStartDay, type WeekStartDay } from "@/lib/dates";
import crypto from "crypto";
import type { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { AppError } from "@/lib/api-response";

export const SESSION_COOKIE_NAME = "island_session";
const RECOVERY_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // 31 unambiguous chars? Wait: count carefully:
// 2,3,4,5,6,7,8,9 (8) + A,B,C,D,E,F,G,H,J,K,M,N,P,Q,R,S,T,U,V,W,X,Y,Z (23) = 31 chars.
// Use rejection sampling via crypto.randomInt(0, RECOVERY_ALPHABET.length) for zero modulo bias!
const RECOVERY_CODE_LENGTH = 16;
const SESSION_TTL_DAYS = 180;
const LAST_SEEN_THROTTLE_MS = 5 * 60 * 1000;
const RECOVERY_WINDOW_MINUTES = 15;
const RECOVERY_MAX_FAILED_ATTEMPTS = 5;

export interface ActiveSession {
  sessionId: string;
  ledgerId: string;
  authUserId: string | null;
  email: string | null;
  displayName: string;
  timezone: string;
  weekStartDay: WeekStartDay;
  needsOnboarding: boolean;
  guideCompletedVersion: number;
  deviceName: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
}

function getPepper(): string {
  const pepper = process.env.APP_PEPPER;
  if (!pepper || pepper.length < 16) {
    throw new Error("Missing or weak APP_PEPPER environment variable (minimum 16 chars).");
  }
  return pepper;
}

export function generateRecoveryCode(): string {
  let raw = "";
  for (let i = 0; i < RECOVERY_CODE_LENGTH; i++) {
    raw += RECOVERY_ALPHABET[crypto.randomInt(0, RECOVERY_ALPHABET.length)];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

export function normalizeRecoveryCode(code: string): string {
  return code.replace(/[\s-]+/g, "").toUpperCase();
}

export function computeRecoveryLookup(code: string): string {
  const normalized = normalizeRecoveryCode(code);
  return crypto.createHmac("sha256", getPepper()).update(normalized).digest("hex");
}

export function hashRecoveryCode(code: string): string {
  const normalized = normalizeRecoveryCode(code);
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(normalized, salt, 32).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyRecoveryCode(code: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  const normalized = normalizeRecoveryCode(code);
  const derived = crypto.scryptSync(normalized, salt, 32);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashOpaqueToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function hashClientIp(ip: string): string {
  return crypto.createHmac("sha256", getPepper()).update(`ip:${ip}`).digest("hex");
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export function inferDeviceName(request: Request, explicitName?: string): string {
  const cleaned = explicitName?.trim();
  if (cleaned && cleaned.length > 0) {
    return cleaned.slice(0, 100);
  }
  const ua = request.headers.get("user-agent") ?? "";
  let os = "Thiết bị";
  if (/iPhone/i.test(ua)) os = "iPhone";
  else if (/iPad/i.test(ua)) os = "iPad";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Macintosh|Mac OS/i.test(ua)) os = "Mac";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Trình duyệt";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";

  return `${browser} trên ${os}`;
}

export function extractSessionToken(request: Request): string | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) return token;
  }

  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === SESSION_COOKIE_NAME) {
      const value = pair.slice(idx + 1).trim();
      return value ? decodeURIComponent(value) : null;
    }
  }
  return null;
}

export function attachSessionCookie(
  response: NextResponse,
  rawToken: string,
  expiresAtIso: string
): void {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: rawToken,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAtIso),
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function createDeviceSession(
  ledgerId: string,
  deviceName: string
): Promise<{ sessionId: string; rawToken: string; expiresAt: string }> {
  const supabase = getSupabaseAdmin();
  const rawToken = generateOpaqueToken();
  const tokenHash = hashOpaqueToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000).toISOString();

  const { data, error } = await supabase
    .from("device_sessions")
    .insert({
      ledger_id: ledgerId,
      device_name: deviceName.trim().slice(0, 100) || "Thiết bị mới",
      token_hash: tokenHash,
      expires_at: expiresAt,
    })
    .select("id, expires_at")
    .single();

  if (error || !data) {
    throw new AppError(500, "SESSION_CREATE_FAILED", "Không thể tạo phiên thiết bị.");
  }

  return {
    sessionId: data.id,
    rawToken,
    expiresAt: data.expires_at,
  };
}

export function requireTokenHash(request: Request): string {
  const rawToken = extractSessionToken(request);
  if (!rawToken) {
    throw new AppError(401, "UNAUTHORIZED", "Chưa có phiên truy cập sổ.");
  }
  return hashOpaqueToken(rawToken);
}

export function mapRpcError(error: { message?: string } | null, fallbackCode: string, fallbackMsg: string): never {
  const msg = error?.message ?? "";
  if (msg.includes("SESSION_REVOKED")) {
    throw new AppError(401, "SESSION_REVOKED", "Thiết bị này đã bị ngắt kết nối khỏi sổ.");
  }
  if (msg.includes("SESSION_EXPIRED")) {
    throw new AppError(401, "SESSION_EXPIRED", "Phiên thiết bị đã hết hạn.");
  }
  if (msg.includes("UNAUTHORIZED")) {
    throw new AppError(401, "UNAUTHORIZED", "Phiên truy cập không hợp lệ.");
  }
  if (msg.includes("INVALID_WEEK_START")) {
    throw new AppError(400, "INVALID_WEEK_START", "Ngày đầu tuần không khớp với cài đặt của sổ (YYYY-MM-DD).");
  }
  if (msg.includes("INVALID_MONTH")) {
    throw new AppError(400, "INVALID_MONTH", "Tháng không hợp lệ (YYYY-MM).");
  }
  if (msg.includes("SAVINGS_GOAL_NOT_FOUND")) {
    throw new AppError(404, "SAVINGS_GOAL_NOT_FOUND", "Không tìm thấy heo đất khả dụng trong sổ.");
  }
  if (msg.includes("INSUFFICIENT_SAVINGS")) {
    throw new AppError(400, "INSUFFICIENT_SAVINGS", "Số tiền rút vượt quá số dư heo đất.");
  }
  if (msg.includes("CANNOT_MODIFY_DEFAULT_GOAL")) {
    throw new AppError(400, "CANNOT_MODIFY_DEFAULT_GOAL", "Heo đất chung phải luôn hoạt động, giữ nguyên tên và không có mục tiêu.");
  }
  if (msg.includes("CATEGORY_NOT_FOUND")) {
    throw new AppError(404, "CATEGORY_NOT_FOUND", "Không tìm thấy danh mục hợp lệ trong sổ.");
  }
  if (msg.includes("CATEGORY_KIND_MISMATCH")) {
    throw new AppError(400, "CATEGORY_KIND_MISMATCH", "Danh mục không khớp loại thu/chi.");
  }
  throw new AppError(500, fallbackCode, fallbackMsg);
}

export async function requireActiveSession(request: Request): Promise<ActiveSession> {
  const rawToken = extractSessionToken(request);
  if (!rawToken) {
    throw new AppError(401, "UNAUTHORIZED", "Chưa có phiên truy cập sổ.");
  }

  const tokenHash = hashOpaqueToken(rawToken);
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("device_sessions")
    .select(
      "id, ledger_id, device_name, created_at, last_seen_at, expires_at, revoked_at, ledgers!inner(display_name, timezone, email, auth_user_id, week_start_day, onboarding_completed_at, guide_completed_version)"
    )
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (error) {
    throw new AppError(500, "AUTH_LOOKUP_FAILED", "Không thể xác thực phiên thiết bị.");
  }

  if (!data) {
    throw new AppError(401, "UNAUTHORIZED", "Phiên truy cập không hợp lệ.");
  }

  if (data.revoked_at !== null) {
    throw new AppError(
      401,
      "SESSION_REVOKED",
      "Thiết bị này đã bị ngắt kết nối khỏi sổ."
    );
  }

  if (new Date(data.expires_at).getTime() <= Date.now()) {
    throw new AppError(401, "SESSION_EXPIRED", "Phiên thiết bị đã hết hạn.");
  }

  // Throttled last_seen_at update
  const lastSeenMs = new Date(data.last_seen_at).getTime();
  if (Date.now() - lastSeenMs > LAST_SEEN_THROTTLE_MS) {
    await supabase
      .from("device_sessions")
      .update({ last_seen_at: new Date().toISOString() })
      .eq("id", data.id);
  }

  const ledgerRel = Array.isArray(data.ledgers) ? data.ledgers[0] : data.ledgers;

  return {
    sessionId: data.id,
    ledgerId: data.ledger_id,
    authUserId: ledgerRel?.auth_user_id ?? null,
    email: ledgerRel?.email ?? null,
    displayName: ledgerRel?.display_name ?? "Bạn",
    timezone: ledgerRel?.timezone ?? "Asia/Ho_Chi_Minh",
    weekStartDay: isValidWeekStartDay(ledgerRel?.week_start_day) ? ledgerRel.week_start_day : DEFAULT_WEEK_START_DAY,
    needsOnboarding: (ledgerRel?.onboarding_completed_at ?? null) === null,
    guideCompletedVersion: Number(ledgerRel?.guide_completed_version ?? 0),
    deviceName: data.device_name,
    createdAt: data.created_at,
    lastSeenAt: data.last_seen_at,
    expiresAt: data.expires_at,
  };
}

export async function assertRecoveryRateLimit(ip: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  const ipHash = hashClientIp(ip);
  const sinceIso = new Date(Date.now() - RECOVERY_WINDOW_MINUTES * 60_000).toISOString();

  const { count, error } = await supabase
    .from("recovery_attempts")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .eq("succeeded", false)
    .gte("attempted_at", sinceIso);

  if (error) {
    throw new AppError(500, "RATE_LIMIT_CHECK_FAILED", "Không thể kiểm tra giới hạn thử mã.");
  }

  if ((count ?? 0) >= RECOVERY_MAX_FAILED_ATTEMPTS) {
    throw new AppError(
      429,
      "TOO_MANY_REQUESTS",
      "Bạn đã nhập sai mã khôi phục quá nhiều lần. Vui lòng thử lại sau 15 phút."
    );
  }
}

export async function recordRecoveryAttempt(ip: string, succeeded: boolean): Promise<void> {
  const supabase = getSupabaseAdmin();
  const ipHash = hashClientIp(ip);
  await supabase.from("recovery_attempts").insert({
    ip_hash: ipHash,
    succeeded,
  });
}

function hashScopedIp(action: string, ip: string): string {
  return crypto.createHmac("sha256", getPepper()).update(`auth:${action}:${ip}`).digest("hex");
}

export async function assertAuthRateLimit(
  ip: string,
  action: "register" | "login" | "forgot" | "oauth",
  maxAttempts: number,
  windowMinutes = 15,
  onlyFailed = false
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const ipHash = hashScopedIp(action, ip);
  const sinceIso = new Date(Date.now() - windowMinutes * 60_000).toISOString();

  let query = supabase
    .from("recovery_attempts")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("attempted_at", sinceIso);

  if (onlyFailed) {
    query = query.eq("succeeded", false);
  }

  const { count, error } = await query;
  if (error) {
    throw new AppError(500, "RATE_LIMIT_CHECK_FAILED", "Không thể kiểm tra giới hạn yêu cầu.");
  }

  if ((count ?? 0) >= maxAttempts) {
    throw new AppError(
      429,
      "TOO_MANY_REQUESTS",
      "Bạn đã thao tác quá nhiều lần. Vui lòng thử lại sau ít phút."
    );
  }
}

export async function recordAuthAttempt(
  ip: string,
  action: "register" | "login" | "forgot" | "oauth",
  succeeded: boolean
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("recovery_attempts").insert({
    ip_hash: hashScopedIp(action, ip),
    succeeded,
  });
  if (error) {
    throw new AppError(500, "RATE_LIMIT_RECORD_FAILED", "Không thể ghi nhận giới hạn yêu cầu.");
  }
}
