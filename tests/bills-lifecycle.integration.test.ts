import { describe, it, expect, afterAll } from "vitest";
import { POST as createLedger } from "@/app/api/v1/ledgers/route";
import { GET as getCategories } from "@/app/api/v1/categories/route";
import { GET as getBills, POST as createBill } from "@/app/api/v1/bills/route";
import { PATCH as patchBill } from "@/app/api/v1/bills/[id]/route";
import { POST as stopBill } from "@/app/api/v1/bills/[id]/stop/route";
import { POST as payOcc } from "@/app/api/v1/bill-occurrences/[id]/pay/route";
import { POST as unpayOcc } from "@/app/api/v1/bill-occurrences/[id]/unpay/route";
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

describe("recurring monthly bills full lifecycle (catch-up, edit/stop history, atomic single-pay)", () => {
  const ledgerIds: string[] = [];

  afterAll(async () => {
    if (ledgerIds.length > 0) {
      await getSupabaseAdmin().from("ledgers").delete().in("id", ledgerIds);
    }
  });

  it("handles catch-up across 5 months with clamped due_day=31, concurrent double-pay race, edit snapshot preservation, stop repeating, and unpay", async () => {
    const createRes = await createLedger(
      new Request("http://localhost/api/v1/ledgers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Bills Test" }),
      })
    );
    const created = await createRes.json();
    const token = extractCookie(createRes);
    ledgerIds.push(created.ledger.id);

    const catsRes = await getCategories(
      new Request("http://localhost/api/v1/categories", {
        headers: { Cookie: `island_session=${token}` },
      })
    );
    const { categories } = await catsRes.json();
    const houseCat = categories.find((c: { kind: string }) => c.kind === "expense");

    // 1. Create recurring bill starting 2025-11 with due_day = 31, amount = 3,500,000
    const billRes = await createBill(
      new Request("http://localhost/api/v1/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${token}` },
        body: JSON.stringify({
          title: "Tiền phòng",
          amount: 3_500_000,
          dueDay: 31,
          startMonth: "2025-11",
          categoryId: houseCat.id,
        }),
      })
    );
    expect(billRes.status).toBe(201);
    const { bill } = await billRes.json();

    // 2. Open app in 2026-03 after 4+ months away -> catch-up generates 2025-11..2026-03 idempotently
    const marRes1 = await getBills(
      new Request("http://localhost/api/v1/bills?month=2026-03", {
        headers: { Cookie: `island_session=${token}` },
      })
    );
    expect(marRes1.status).toBe(200);

    // Call again to prove idempotency
    await getBills(
      new Request("http://localhost/api/v1/bills?month=2026-03", {
        headers: { Cookie: `island_session=${token}` },
      })
    );

    const supabase = getSupabaseAdmin();
    const { data: occs } = await supabase
      .from("bill_occurrences")
      .select("id, billing_month, due_date, amount_snapshot, status")
      .eq("bill_id", bill.id)
      .order("billing_month", { ascending: true });

    // Verify clamped due_day=31 across Nov, Dec, Jan, Feb (non-leap 2026-02-28), Mar
    expect(occs?.slice(0, 5).map((o) => [o.billing_month, o.due_date])).toEqual([
      ["2025-11", "2025-11-30"],
      ["2025-12", "2025-12-31"],
      ["2026-01", "2026-01-31"],
      ["2026-02", "2026-02-28"],
      ["2026-03", "2026-03-31"],
    ]);

    const occNov = occs!.find((o) => o.billing_month === "2025-11")!;
    const occDec = occs!.find((o) => o.billing_month === "2025-12")!;
    const occMar = occs!.find((o) => o.billing_month === "2026-03")!;

    // 3. Pay Nov normally
    const payNovRes = await payOcc(
      new Request(`http://localhost/api/v1/bill-occurrences/${occNov.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${token}` },
        body: JSON.stringify({ occurredOn: "2025-11-28" }),
      }),
      { params: Promise.resolve({ id: occNov.id }) }
    );
    expect(payNovRes.status).toBe(200);

    // 4. Concurrent double-pay on Dec -> exactly ONE 200 and ONE 409 ALREADY_PAID
    const [race1, race2] = await Promise.all([
      payOcc(
        new Request(`http://localhost/api/v1/bill-occurrences/${occDec.id}/pay`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: `island_session=${token}` },
          body: JSON.stringify({ occurredOn: "2025-12-30" }),
        }),
        { params: Promise.resolve({ id: occDec.id }) }
      ),
      payOcc(
        new Request(`http://localhost/api/v1/bill-occurrences/${occDec.id}/pay`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: `island_session=${token}` },
          body: JSON.stringify({ occurredOn: "2025-12-30" }),
        }),
        { params: Promise.resolve({ id: occDec.id }) }
      ),
    ]);
    const statuses = [race1.status, race2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const { count: decTxCount } = await supabase
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("bill_occurrence_id", occDec.id);
    expect(decTxCount).toBe(1);

    // 5. Edit bill amount to 4,000,000 effective from 2026-03 -> past/paid snapshots stay 3,500,000, Mar pending becomes 4,000,000
    const editRes = await patchBill(
      new Request(`http://localhost/api/v1/bills/${bill.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${token}` },
        body: JSON.stringify({
          amount: 4_000_000,
          effectiveMonth: "2026-03",
        }),
      }),
      { params: Promise.resolve({ id: bill.id }) }
    );
    expect(editRes.status).toBe(200);

    const { data: afterEdit } = await supabase
      .from("bill_occurrences")
      .select("billing_month, amount_snapshot, status")
      .eq("bill_id", bill.id)
      .order("billing_month", { ascending: true });

    expect(afterEdit?.find((o) => o.billing_month === "2025-11")?.amount_snapshot).toBe(3_500_000);
    expect(afterEdit?.find((o) => o.billing_month === "2025-12")?.amount_snapshot).toBe(3_500_000);
    expect(afterEdit?.find((o) => o.billing_month === "2026-01")?.amount_snapshot).toBe(3_500_000);
    expect(afterEdit?.find((o) => o.billing_month === "2026-02")?.amount_snapshot).toBe(3_500_000);
    expect(afterEdit?.find((o) => o.billing_month === "2026-03")?.amount_snapshot).toBe(4_000_000);

    // 6. Stop repeating effective from 2026-03 -> removes pending 2026-03, never creates 2026-04, preserves paid history
    const stopRes = await stopBill(
      new Request(`http://localhost/api/v1/bills/${bill.id}/stop`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${token}` },
        body: JSON.stringify({ effectiveMonth: "2026-03" }),
      }),
      { params: Promise.resolve({ id: bill.id }) }
    );
    expect(stopRes.status).toBe(200);

    // Querying 2026-04 must NOT generate any new occurrence for this stopped bill
    await getBills(
      new Request("http://localhost/api/v1/bills?month=2026-04", {
        headers: { Cookie: `island_session=${token}` },
      })
    );

    const { data: afterStop } = await supabase
      .from("bill_occurrences")
      .select("id, billing_month, status")
      .eq("bill_id", bill.id)
      .order("billing_month", { ascending: true });

    expect(afterStop?.some((o) => o.id === occMar.id)).toBe(false);
    expect(afterStop?.some((o) => o.billing_month === "2026-04")).toBe(false);
    expect(afterStop?.find((o) => o.billing_month === "2025-11")?.status).toBe("paid");
    expect(afterStop?.find((o) => o.billing_month === "2025-12")?.status).toBe("paid");

    // 7. Unpay Nov -> deletes linked transaction and resets status to pending
    const unpayRes = await unpayOcc(
      new Request(`http://localhost/api/v1/bill-occurrences/${occNov.id}/unpay`, {
        method: "POST",
        headers: { Cookie: `island_session=${token}` },
      }),
      { params: Promise.resolve({ id: occNov.id }) }
    );
    expect(unpayRes.status).toBe(200);

    const { count: novTxCount } = await supabase
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("bill_occurrence_id", occNov.id);
    expect(novTxCount).toBe(0);
  });
});
