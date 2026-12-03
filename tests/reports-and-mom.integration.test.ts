import { describe, it, expect, afterAll } from "vitest";
import { POST as createLedger } from "@/app/api/v1/ledgers/route";
import { GET as getCategories } from "@/app/api/v1/categories/route";
import { POST as postTx } from "@/app/api/v1/transactions/route";
import { PUT as putWeek } from "@/app/api/v1/weeks/[weekStart]/route";
import { GET as getWeeklyReport } from "@/app/api/v1/reports/weekly/route";
import { GET as getMonthlyReport } from "@/app/api/v1/reports/monthly/route";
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

describe("weekly & monthly summaries, MoM comparison across year boundary, and large integer sums", () => {
  const ledgerIds: string[] = [];

  afterAll(async () => {
    if (ledgerIds.length > 0) {
      await getSupabaseAdmin().from("ledgers").delete().in("id", ledgerIds);
    }
  });

  it("computes cross-month week accurately, compares 2026-01 vs 2025-12, handles 0 previous month, and preserves large BIGINT sums", async () => {
    const createRes = await createLedger(
      new Request("http://localhost/api/v1/ledgers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Reports Test" }),
      })
    );
    const created = await createRes.json();
    const token = extractCookie(createRes);
    ledgerIds.push(created.ledger.id);

    const { categories } = await (
      await getCategories(
        new Request("http://localhost/api/v1/categories", {
          headers: { Cookie: `island_session=${token}` },
        })
      )
    ).json();
    const expCat1 = categories.filter((c: { kind: string }) => c.kind === "expense")[0];
    const expCat2 = categories.filter((c: { kind: string }) => c.kind === "expense")[1];
    const incCat = categories.find((c: { kind: string }) => c.kind === "income");

    // Week crossing Dec 2025 -> Jan 2026: 2025-12-29 .. 2026-01-04
    await putWeek(
      new Request("http://localhost/api/v1/weeks/2025-12-29", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${token}` },
        body: JSON.stringify({ openingAmount: 1_000_000 }),
      }),
      { params: Promise.resolve({ weekStart: "2025-12-29" }) }
    );

    const txs = [
      // Dec 2025: expense 400,000 (cat1), income 1,000,000
      { type: "expense", amount: 400_000, categoryId: expCat1.id, occurredOn: "2025-12-30" },
      { type: "income", amount: 1_000_000, categoryId: incCat.id, occurredOn: "2025-12-31" },
      // Jan 2026: expense 600,000 (400k cat1 + 200k cat2) -> +50% vs Dec
      { type: "expense", amount: 400_000, categoryId: expCat1.id, occurredOn: "2026-01-02" },
      { type: "expense", amount: 200_000, categoryId: expCat2.id, occurredOn: "2026-01-03" },
      // Large BIGINT sums in Mar 2026 (prev month Feb 2026 = 0): 600B + 600B = 1.2T
      { type: "expense", amount: 600_000_000_000, categoryId: expCat1.id, occurredOn: "2026-03-05" },
      { type: "expense", amount: 600_000_000_000, categoryId: expCat1.id, occurredOn: "2026-03-10" },
    ];

    for (const tx of txs) {
      const r = await postTx(
        new Request("http://localhost/api/v1/transactions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: `island_session=${token}` },
          body: JSON.stringify(tx),
        })
      );
      expect(r.status).toBe(201);
    }

    // 1. Weekly report 2025-12-29..2026-01-04 includes ALL 4 cross-month transactions
    const wkRes = await getWeeklyReport(
      new Request("http://localhost/api/v1/reports/weekly?weekStart=2025-12-29", {
        headers: { Cookie: `island_session=${token}` },
      })
    );
    expect(wkRes.status).toBe(200);
    const wk = await wkRes.json();
    expect(wk.openingAmount).toBe(1_000_000);
    expect(wk.totalIncome).toBe(1_000_000);
    expect(wk.totalExpense).toBe(1_000_000);
    expect(wk.endingBalance).toBe(1_000_000);
    expect(wk.dailySeries).toHaveLength(7);

    // 2. Monthly report 2026-01 compares against 2025-12
    const janRes = await getMonthlyReport(
      new Request("http://localhost/api/v1/reports/monthly?month=2026-01", {
        headers: { Cookie: `island_session=${token}` },
      })
    );
    expect(janRes.status).toBe(200);
    const jan = await janRes.json();
    expect(jan.previousMonth).toBe("2025-12");
    expect(jan.totalExpense).toBe(600_000);
    expect(jan.comparison.previousExpense).toBe(400_000);
    expect(jan.comparison.expenseDelta).toBe(200_000);
    expect(jan.comparison.expenseDeltaPercent).toBe(50);

    // 3. Monthly report 2026-03 (previous Feb 2026 = 0): deltaPercent is null & totalExpense = 1.2T exact
    const marRes = await getMonthlyReport(
      new Request("http://localhost/api/v1/reports/monthly?month=2026-03", {
        headers: { Cookie: `island_session=${token}` },
      })
    );
    expect(marRes.status).toBe(200);
    const mar = await marRes.json();
    expect(mar.totalExpense).toBe(1_200_000_000_000);
    expect(mar.comparison.previousExpense).toBe(0);
    expect(mar.comparison.expenseDeltaPercent).toBeNull();
  });
});
