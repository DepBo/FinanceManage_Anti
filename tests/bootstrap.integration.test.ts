import { describe, it, expect, afterAll } from "vitest";
import { GET as bootstrap } from "@/app/api/v1/bootstrap/route";
import { POST as createPreset } from "@/app/api/v1/quick-presets/route";
import { POST as createLedger } from "@/app/api/v1/ledgers/route";
import { GET as getCategories } from "@/app/api/v1/categories/route";
import { POST as postTx } from "@/app/api/v1/transactions/route";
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

function extractCookie(res: Response): string {
  const m = /island_session=([^;]+)/.exec(res.headers.get("set-cookie") ?? "");
  return m ? m[1] : "";
}

describe.skipIf(!hasLiveSupabase)("GET /api/v1/bootstrap", () => {
  const ledgerIds: string[] = [];
  const url = "http://localhost/api/v1/";
  const weekStart = "2026-11-30";

  afterAll(async () => {
    if (ledgerIds.length) await getSupabaseAdmin().from("ledgers").delete().in("id", ledgerIds);
  });

  async function provision(displayName: string) {
    const res = await createLedger(new Request(url + "ledgers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName }),
    }));
    expect(res.status).toBe(201);
    const { ledger, device } = await res.json();
    ledgerIds.push(ledger.id);
    const headers = { Cookie: "island_session=" + extractCookie(res), "Content-Type": "application/json" };
    const load = () => bootstrap(new Request(url + "bootstrap?weekStart=" + weekStart, { headers }));
    return { ledger, device, headers, load };
  }

  it("returns the profile, normalized dashboard and presets together, isolated by ledger", async () => {
    const a = await provision("Bootstrap A");
    const b = await provision("Bootstrap B");
    const categories = await getCategories(new Request(url + "categories", { headers: a.headers }));
    const expense = (await categories.json()).categories.find((c: { kind: string }) => c.kind === "expense");
    const item = { categoryId: expense.id, type: "expense", amount: 75000, note: "Coffee" };
    const post = (path: string, body: object) => new Request(url + path, {
      method: "POST", headers: a.headers, body: JSON.stringify(body),
    });
    expect((await postTx(post("transactions", { ...item, occurredOn: weekStart }))).status).toBe(201);
    expect((await createPreset(post("quick-presets", item))).status).toBe(201);

    const res = await a.load();
    expect(res.status).toBe(200);
    const data = await res.json();
    const normalized = { amount: item.amount, category: { id: expense.id, isDefault: true } };
    expect(data).toMatchObject({
      me: {
        ledger: { id: a.ledger.id, displayName: "Bootstrap A", needsOnboarding: expect.any(Boolean) },
        device: { id: a.device.id, expiresAt: expect.any(String) },
      },
      week: {
        weekStart, totalExpense: item.amount, currentBalance: -item.amount,
        transactions: [normalized],
      },
      quickPresets: [normalized],
    });
    const other = await b.load();
    expect(other.status).toBe(200);
    const isolated = await other.json();
    expect(isolated).toMatchObject({
      me: { ledger: { id: b.ledger.id }, device: { id: b.device.id } },
      week: { transactions: [], totalExpense: 0 },
      quickPresets: [],
    });
    expect(isolated.week.categories).not.toContainEqual(expect.objectContaining({ id: expense.id }));
  });

  it("rejects missing credentials", async () => {
    const res = await bootstrap(new Request(url + "bootstrap"));
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("UNAUTHORIZED");
  });

  it("rejects a revoked device immediately and clears the cookie", async () => {
    const session = await provision("Bootstrap revoked");
    const { error } = await getSupabaseAdmin().from("device_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("ledger_id", session.ledger.id).eq("id", session.device.id);
    expect(error).toBeNull();
    const res = await session.load();
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("SESSION_REVOKED");
    expect(res.headers.get("set-cookie")).toContain("island_session=;");
  });
});
