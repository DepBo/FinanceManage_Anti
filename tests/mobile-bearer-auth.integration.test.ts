import { describe, it, expect, afterAll } from "vitest";
import { POST as createLedger } from "@/app/api/v1/ledgers/route";
import { GET as getMe } from "@/app/api/v1/me/route";
import { POST as recoverSession } from "@/app/api/v1/sessions/recover/route";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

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

describe.skipIf(!hasLiveSupabase)("mobile Bearer token opt-in (live Supabase)", () => {
  const createdLedgerIds: string[] = [];

  afterAll(async () => {
    const supabase = getSupabaseAdmin();
    if (createdLedgerIds.length > 0) {
      await supabase.from("ledgers").delete().in("id", createdLedgerIds);
    }
  });

  it("returns sessionToken only when X-Client-Platform: mobile is sent, never for Web", async () => {
    // 1. Web client (no X-Client-Platform header) must NOT receive sessionToken in JSON
    const webRes = await createLedger(
      new Request("http://localhost/api/v1/ledgers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Web Client", deviceName: "Chrome" }),
      })
    );
    expect(webRes.status).toBe(201);
    const webData = await webRes.json();
    createdLedgerIds.push(webData.ledger.id);
    expect(webData.sessionToken).toBeUndefined();
    expect(webRes.headers.get("set-cookie") ?? "").toContain("island_session=");

    // 2. Mobile client (X-Client-Platform: mobile) receives sessionToken in JSON and no cookie
    const mobileRes = await createLedger(
      new Request("http://localhost/api/v1/ledgers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Client-Platform": "mobile",
        },
        body: JSON.stringify({ displayName: "Mobile Client", deviceName: "Pixel 8" }),
      })
    );
    expect(mobileRes.status).toBe(201);
    const mobileData = await mobileRes.json();
    createdLedgerIds.push(mobileData.ledger.id);
    expect(typeof mobileData.sessionToken).toBe("string");
    expect(mobileData.sessionToken.length).toBeGreaterThan(20);
    expect(mobileRes.headers.get("set-cookie") ?? "").not.toContain("island_session=");

    // 3. Bearer token works with GET /api/v1/me
    const meRes = await getMe(
      new Request("http://localhost/api/v1/me", {
        headers: { Authorization: `Bearer ${mobileData.sessionToken}` },
      })
    );
    expect(meRes.status).toBe(200);
    const meData = await meRes.json();
    expect(meData.ledger.id).toBe(mobileData.ledger.id);

    // 4. Mobile recovery also returns sessionToken in JSON and works with Bearer
    const recoverMobileRes = await recoverSession(
      new Request("http://localhost/api/v1/sessions/recover", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Client-Platform": "mobile",
          "x-forwarded-for": "198.51.100.42",
        },
        body: JSON.stringify({
          recoveryCode: mobileData.recoveryCode,
          deviceName: "Galaxy S24",
        }),
      })
    );
    expect(recoverMobileRes.status).toBe(200);
    const recoveredMobile = await recoverMobileRes.json();
    expect(typeof recoveredMobile.sessionToken).toBe("string");
    expect(recoveredMobile.sessionToken.length).toBeGreaterThan(20);
    expect(recoverMobileRes.headers.get("set-cookie") ?? "").not.toContain("island_session=");

    const me2Res = await getMe(
      new Request("http://localhost/api/v1/me", {
        headers: { Authorization: `Bearer ${recoveredMobile.sessionToken}` },
      })
    );
    expect(me2Res.status).toBe(200);

    // 5. Web recovery must NOT return sessionToken
    const recoverWebRes = await recoverSession(
      new Request("http://localhost/api/v1/sessions/recover", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.43",
        },
        body: JSON.stringify({
          recoveryCode: mobileData.recoveryCode,
          deviceName: "Safari",
        }),
      })
    );
    expect(recoverWebRes.status).toBe(200);
    const recoveredWeb = await recoverWebRes.json();
    expect(recoveredWeb.sessionToken).toBeUndefined();
    expect(recoverWebRes.headers.get("set-cookie") ?? "").toContain("island_session=");
  });
});
