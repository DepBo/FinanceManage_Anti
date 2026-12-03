import { describe, it, expect, afterAll } from "vitest";
import { POST as createLedger } from "@/app/api/v1/ledgers/route";
import { GET as getMe } from "@/app/api/v1/me/route";
import { POST as recoverSession } from "@/app/api/v1/sessions/recover/route";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

// Load .env.local if present (Node 24 native)
try {
  process.loadEnvFile?.(".env.local");
} catch {
  // ignore when .env.local is absent
}

const hasLiveSupabase = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
    process.env.APP_PEPPER &&
    process.env.SUPABASE_SERVICE_ROLE_KEY.length > 20
);

function extractCookieValue(res: Response): string {
  const setCookie = res.headers.get("set-cookie") ?? "";
  const match = /island_session=([^;]+)/.exec(setCookie);
  return match ? match[1] : "";
}

describe.skipIf(!hasLiveSupabase)("auth, one-time recovery code, and device revocation (live Supabase)", () => {
  const createdLedgerIds: string[] = [];
  const usedIps: string[] = [];

  afterAll(async () => {
    const supabase = getSupabaseAdmin();
    if (createdLedgerIds.length > 0) {
      await supabase.from("ledgers").delete().in("id", createdLedgerIds);
    }
    if (usedIps.length > 0) {
      await supabase.from("recovery_attempts").delete().gt("id", 0);
    }
  });

  it("shows recoveryCode only once on creation, allows second device recovery, and revokes immediately", async () => {
    const createReq = new Request("http://localhost/api/v1/ledgers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: "Minh Test", deviceName: "Device A" }),
    });
    const createRes = await createLedger(createReq);
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    createdLedgerIds.push(created.ledger.id);

    expect(created.recoveryCode).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ-]{19}$/);
    const tokenA = extractCookieValue(createRes);
    expect(tokenA.length).toBeGreaterThan(20);

    // GET /api/v1/me must NEVER leak recoveryCode or hashes
    const meRes = await getMe(
      new Request("http://localhost/api/v1/me", {
        headers: { Cookie: `island_session=${tokenA}` },
      })
    );
    expect(meRes.status).toBe(200);
    const meBody = await meRes.json();
    expect(meBody.ledger.displayName).toBe("Minh Test");
    expect(JSON.stringify(meBody)).not.toContain(created.recoveryCode);
    expect(JSON.stringify(meBody)).not.toContain("recovery_code");

    // Second device joins via recoveryCode
    const testIp = `198.51.100.${Math.floor(Math.random() * 200) + 1}`;
    usedIps.push(testIp);
    const recRes = await recoverSession(
      new Request("http://localhost/api/v1/sessions/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": testIp },
        body: JSON.stringify({ recoveryCode: created.recoveryCode, deviceName: "Device B" }),
      })
    );
    expect(recRes.status).toBe(200);
    const recBody = await recRes.json();
    const tokenB = extractCookieValue(recRes);
    expect(tokenB).not.toBe(tokenA);
    expect(recBody.device.id).not.toBe(created.device.id);

    // Revoke Device B directly in DB -> Device B must lose read access IMMEDIATELY even before expiry
    const supabase = getSupabaseAdmin();
    await supabase
      .from("device_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", recBody.device.id);

    const meRevokedRes = await getMe(
      new Request("http://localhost/api/v1/me", {
        headers: { Cookie: `island_session=${tokenB}` },
      })
    );
    expect(meRevokedRes.status).toBe(401);
    const revokedPayload = await meRevokedRes.json();
    expect(revokedPayload.error.code).toBe("SESSION_REVOKED");

    // Device A still works fine
    const meStillOk = await getMe(
      new Request("http://localhost/api/v1/me", {
        headers: { Cookie: `island_session=${tokenA}` },
      })
    );
    expect(meStillOk.status).toBe(200);
  });

  it("rate-limits recovery endpoint after 5 failed attempts with 429", async () => {
    const ip = `203.0.113.${Math.floor(Math.random() * 200) + 1}`;
    usedIps.push(ip);

    for (let i = 0; i < 5; i++) {
      const res = await recoverSession(
        new Request("http://localhost/api/v1/sessions/recover", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
          body: JSON.stringify({ recoveryCode: "2222-3333-4444-5555" }),
        })
      );
      expect(res.status).toBe(401);
    }

    const blockedRes = await recoverSession(
      new Request("http://localhost/api/v1/sessions/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
        body: JSON.stringify({ recoveryCode: "2222-3333-4444-5555" }),
      })
    );
    expect(blockedRes.status).toBe(429);
  });
});
