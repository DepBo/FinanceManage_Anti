import { describe, it, expect, afterAll } from "vitest";
import { POST as createLedger } from "@/app/api/v1/ledgers/route";
import { GET as getCategories } from "@/app/api/v1/categories/route";
import { GET as getWeek, PUT as putWeek } from "@/app/api/v1/weeks/[weekStart]/route";
import { POST as postTx } from "@/app/api/v1/transactions/route";
import { PATCH as patchTx, DELETE as deleteTx } from "@/app/api/v1/transactions/[id]/route";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { MAX_AMOUNT_VND } from "@/lib/money";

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

describe.skipIf(!hasLiveSupabase)("weekly budget, transactions, money bounds, and ledger isolation", () => {
  const ledgerIds: string[] = [];

  afterAll(async () => {
    if (ledgerIds.length > 0) {
      await getSupabaseAdmin().from("ledgers").delete().in("id", ledgerIds);
    }
  });

  it("tracks opening + income - expense, suggests carry-over, rejects invalid money, and enforces isolation", async () => {
    const createA = await createLedger(
      new Request("http://localhost/api/v1/ledgers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Ledger A" }),
      })
    );
    const dataA = await createA.json();
    const tokenA = extractCookie(createA);
    ledgerIds.push(dataA.ledger.id);

    const createB = await createLedger(
      new Request("http://localhost/api/v1/ledgers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Ledger B" }),
      })
    );
    const dataB = await createB.json();
    const tokenB = extractCookie(createB);
    ledgerIds.push(dataB.ledger.id);

    const catsRes = await getCategories(
      new Request("http://localhost/api/v1/categories", {
        headers: { Cookie: `island_session=${tokenA}` },
      })
    );
    const { categories } = await catsRes.json();
    const expenseCat = categories.find((c: { kind: string }) => c.kind === "expense");
    const incomeCat = categories.find((c: { kind: string }) => c.kind === "income");

    const weekStart = "2026-11-30";

    // Set opening balance 2,000,000 VND
    const putRes = await putWeek(
      new Request(`http://localhost/api/v1/weeks/${weekStart}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${tokenA}` },
        body: JSON.stringify({ openingAmount: 2_000_000 }),
      }),
      { params: Promise.resolve({ weekStart }) }
    );
    expect(putRes.status).toBe(200);

    // Reject out-of-bounds money values (0, -100, MAX+1, decimal)
    for (const badAmount of [0, -100, MAX_AMOUNT_VND + 1, 10.5]) {
      const badRes = await postTx(
        new Request("http://localhost/api/v1/transactions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: `island_session=${tokenA}` },
          body: JSON.stringify({
            type: "expense",
            amount: badAmount,
            categoryId: expenseCat.id,
            occurredOn: "2026-12-01",
          }),
        })
      );
      expect(badRes.status).toBe(400);
    }

    // Add expense 150,000 and income 500,000
    const expRes = await postTx(
      new Request("http://localhost/api/v1/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${tokenA}` },
        body: JSON.stringify({
          type: "expense",
          amount: 150_000,
          categoryId: expenseCat.id,
          occurredOn: "2026-12-01",
          note: "Bún bò",
        }),
      })
    );
    expect(expRes.status).toBe(201);
    const expData = await expRes.json();

    const incRes = await postTx(
      new Request("http://localhost/api/v1/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${tokenA}` },
        body: JSON.stringify({
          type: "income",
          amount: 500_000,
          categoryId: incomeCat.id,
          occurredOn: "2026-12-02",
        }),
      })
    );
    expect(incRes.status).toBe(201);

    // Verify week balance: 2,000,000 + 500,000 - 150,000 = 2,350,000
    const weekRes = await getWeek(
      new Request(`http://localhost/api/v1/weeks/${weekStart}`, {
        headers: { Cookie: `island_session=${tokenA}` },
      }),
      { params: Promise.resolve({ weekStart }) }
    );
    expect(weekRes.status).toBe(200);
    const summary = await weekRes.json();
    expect(summary.currentBalance).toBe(2_350_000);

    // Next week suggests carry-over of 2,350,000
    const nextWeekStart = "2026-12-07";
    const nextWeekRes = await getWeek(
      new Request(`http://localhost/api/v1/weeks/${nextWeekStart}`, {
        headers: { Cookie: `island_session=${tokenA}` },
      }),
      { params: Promise.resolve({ weekStart: nextWeekStart }) }
    );
    const nextSummary = await nextWeekRes.json();
    expect(nextSummary.suggestedCarryOver).toBe(2_350_000);

    // Cross-ledger isolation: Ledger B cannot edit or delete Ledger A's transaction
    const crossPatch = await patchTx(
      new Request(`http://localhost/api/v1/transactions/${expData.transaction.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${tokenB}` },
        body: JSON.stringify({ amount: 1 }),
      }),
      { params: Promise.resolve({ id: expData.transaction.id }) }
    );
    expect(crossPatch.status).toBe(404);

    const crossDel = await deleteTx(
      new Request(`http://localhost/api/v1/transactions/${expData.transaction.id}`, {
        method: "DELETE",
        headers: { Cookie: `island_session=${tokenB}` },
      }),
      { params: Promise.resolve({ id: expData.transaction.id }) }
    );
    expect(crossDel.status).toBe(404);

    // Revoking Device A immediately blocks both GET and POST
    await getSupabaseAdmin()
      .from("device_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", dataA.device.id);

    const revokedGet = await getWeek(
      new Request(`http://localhost/api/v1/weeks/${weekStart}`, {
        headers: { Cookie: `island_session=${tokenA}` },
      }),
      { params: Promise.resolve({ weekStart }) }
    );
    expect(revokedGet.status).toBe(401);

    const revokedPost = await postTx(
      new Request("http://localhost/api/v1/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${tokenA}` },
        body: JSON.stringify({
          type: "expense",
          amount: 10_000,
          categoryId: expenseCat.id,
          occurredOn: "2026-12-03",
        }),
      })
    );
    expect(revokedPost.status).toBe(401);
  });
});
