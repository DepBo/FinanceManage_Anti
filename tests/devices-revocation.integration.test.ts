import { describe, it, expect, afterAll } from "vitest";
import { POST as createLedger } from "@/app/api/v1/ledgers/route";
import { GET as getMe } from "@/app/api/v1/me/route";
import { GET as getCategories } from "@/app/api/v1/categories/route";
import { POST as postTx } from "@/app/api/v1/transactions/route";
import { POST as recoverSession } from "@/app/api/v1/sessions/recover/route";
import { GET as listDevices } from "@/app/api/v1/devices/route";
import { POST as revokeDevice } from "@/app/api/v1/devices/[id]/revoke/route";
import { POST as rotateCode } from "@/app/api/v1/recovery-code/rotate/route";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

try {
  process.loadEnvFile?.(".env.local");
} catch {
  // ignore
}

function extractCookie(res: Response): string {
  const m = /island_session=([^;]+)/.exec(res.headers.get("set-cookie") ?? "");
  return m ? m[1] : "";
}

describe("per-device immediate revocation and one-time recovery code rotation", () => {
  const ledgerIds: string[] = [];

  afterAll(async () => {
    const supabase = getSupabaseAdmin();
    if (ledgerIds.length > 0) {
      await supabase.from("ledgers").delete().in("id", ledgerIds);
    }
    await supabase.from("recovery_attempts").delete().gt("id", 0);
  });

  it("immediately blocks revoked device reads/writes and invalidates old recovery code upon rotation", async () => {
    // Device A creates ledger
    const createRes = await createLedger(
      new Request("http://localhost/api/v1/ledgers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Security Test", deviceName: "Laptop A" }),
      })
    );
    const created = await createRes.json();
    const tokenA = extractCookie(createRes);
    const code1 = created.recoveryCode as string;
    ledgerIds.push(created.ledger.id);

    const { categories } = await (
      await getCategories(
        new Request("http://localhost/api/v1/categories", {
          headers: { Cookie: `island_session=${tokenA}` },
        })
      )
    ).json();
    const expCat = categories.find((c: { kind: string }) => c.kind === "expense");

    // Device B joins with code1
    const recB = await recoverSession(
      new Request("http://localhost/api/v1/sessions/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.51" },
        body: JSON.stringify({ recoveryCode: code1, deviceName: "Phone B" }),
      })
    );
    expect(recB.status).toBe(200);
    const dataB = await recB.json();
    const tokenB = extractCookie(recB);

    // Device A lists devices
    const devListRes = await listDevices(
      new Request("http://localhost/api/v1/devices", {
        headers: { Cookie: `island_session=${tokenA}` },
      })
    );
    expect(devListRes.status).toBe(200);
    const { devices } = await devListRes.json();
    expect(devices.filter((d: { revokedAt: string | null }) => !d.revokedAt)).toHaveLength(2);

    // Device A revokes Device B
    const revokeRes = await revokeDevice(
      new Request(`http://localhost/api/v1/devices/${dataB.device.id}/revoke`, {
        method: "POST",
        headers: { Cookie: `island_session=${tokenA}` },
      }),
      { params: Promise.resolve({ id: dataB.device.id }) }
    );
    expect(revokeRes.status).toBe(200);

    // Device B IMMEDIATELY loses read AND write access even though cookie expires in 180 days
    const bRead = await getMe(
      new Request("http://localhost/api/v1/me", {
        headers: { Cookie: `island_session=${tokenB}` },
      })
    );
    expect(bRead.status).toBe(401);
    expect((await bRead.json()).error.code).toBe("SESSION_REVOKED");

    const bWrite = await postTx(
      new Request("http://localhost/api/v1/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${tokenB}` },
        body: JSON.stringify({
          type: "expense",
          amount: 25_000,
          categoryId: expCat.id,
          occurredOn: "2026-12-03",
        }),
      })
    );
    expect(bWrite.status).toBe(401);
    expect((await bWrite.json()).error.code).toBe("SESSION_REVOKED");

    // Device C joins with code1, then Device A rotates code + revokes others
    const recC = await recoverSession(
      new Request("http://localhost/api/v1/sessions/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.52" },
        body: JSON.stringify({ recoveryCode: code1, deviceName: "Tablet C" }),
      })
    );
    expect(recC.status).toBe(200);
    const tokenC = extractCookie(recC);

    const rotRes = await rotateCode(
      new Request("http://localhost/api/v1/recovery-code/rotate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${tokenA}` },
        body: JSON.stringify({ revokeOtherDevices: true }),
      })
    );
    expect(rotRes.status).toBe(200);
    const rotated = await rotRes.json();
    const code2 = rotated.recoveryCode as string;
    expect(code2).not.toBe(code1);
    expect(rotated.revokedOthersCount).toBe(1);

    // Device C is now revoked
    const cRead = await getMe(
      new Request("http://localhost/api/v1/me", {
        headers: { Cookie: `island_session=${tokenC}` },
      })
    );
    expect(cRead.status).toBe(401);

    // Old code1 is permanently invalidated
    const oldCodeRes = await recoverSession(
      new Request("http://localhost/api/v1/sessions/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.53" },
        body: JSON.stringify({ recoveryCode: code1, deviceName: "Stale" }),
      })
    );
    expect(oldCodeRes.status).toBe(401);

    // New code2 works cleanly
    const newCodeRes = await recoverSession(
      new Request("http://localhost/api/v1/sessions/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.54" },
        body: JSON.stringify({ recoveryCode: code2, deviceName: "New Phone D" }),
      })
    );
    expect(newCodeRes.status).toBe(200);

    // GET /api/v1/me still never leaks code2
    const aMe = await (
      await getMe(
        new Request("http://localhost/api/v1/me", {
          headers: { Cookie: `island_session=${tokenA}` },
        })
      )
    ).json();
    expect(JSON.stringify(aMe)).not.toContain(code2);
  });
});
