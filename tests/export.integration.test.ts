import { describe, it, expect, afterAll } from "vitest";
import ExcelJS from "exceljs";
import { POST as createLedger } from "@/app/api/v1/ledgers/route";
import { GET as getCategories } from "@/app/api/v1/categories/route";
import { POST as postTx } from "@/app/api/v1/transactions/route";
import { POST as createBill } from "@/app/api/v1/bills/route";
import { GET as exportLedger } from "@/app/api/v1/export/route";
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

describe("export backup API (JSON, CSV with UTF-8 BOM & formula guard, native XLSX, and revocation)", () => {
  const ledgerIds: string[] = [];

  afterAll(async () => {
    if (ledgerIds.length > 0) {
      await getSupabaseAdmin().from("ledgers").delete().in("id", ledgerIds);
    }
  });

  it("exports JSON, CSV (scoped by month), and native XLSX (scoped by year), and blocks revoked devices", async () => {
    const createRes = await createLedger(
      new Request("http://localhost/api/v1/ledgers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Export Test" }),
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
    const expCat = categories.find((c: { kind: string }) => c.kind === "expense");

    // Seed Dec 2026 tx (with CSV formula character in note) + Nov 2026 tx + recurring bill
    await postTx(
      new Request("http://localhost/api/v1/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${token}` },
        body: JSON.stringify({
          type: "expense",
          amount: 125_000,
          categoryId: expCat.id,
          occurredOn: "2026-12-03",
          note: "=SUM(A1:A2), Cơm trưa",
        }),
      })
    );
    await postTx(
      new Request("http://localhost/api/v1/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${token}` },
        body: JSON.stringify({
          type: "expense",
          amount: 80_000,
          categoryId: expCat.id,
          occurredOn: "2026-11-15",
          note: "Tháng 11",
        }),
      })
    );
    await createBill(
      new Request("http://localhost/api/v1/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${token}` },
        body: JSON.stringify({
          title: "Internet",
          amount: 220_000,
          dueDay: 10,
          startMonth: "2026-12",
          categoryId: expCat.id,
        }),
      })
    );

    // 1. JSON full export
    const jsonRes = await exportLedger(
      new Request("http://localhost/api/v1/export?format=json&scope=all", {
        headers: { Cookie: `island_session=${token}` },
      })
    );
    expect(jsonRes.status).toBe(200);
    const jsonText = await jsonRes.text();
    expect(jsonText).not.toContain("recovery_code");
    const jsonBody = JSON.parse(jsonText);
    expect(jsonBody.transactions).toHaveLength(2);
    expect(jsonBody.recurringBills).toHaveLength(1);

    // 2. CSV scoped to 2026-12 (UTF-8 BOM + formula neutralized + excludes Nov tx)
    const csvRes = await exportLedger(
      new Request("http://localhost/api/v1/export?format=csv&scope=month&period=2026-12", {
        headers: { Cookie: `island_session=${token}` },
      })
    );
    expect(csvRes.status).toBe(200);
    const csvBuf = Buffer.from(await csvRes.arrayBuffer());
    expect(csvBuf[0]).toBe(0xef);
    expect(csvBuf[1]).toBe(0xbb);
    expect(csvBuf[2]).toBe(0xbf);
    const csvText = csvBuf.toString("utf8");
    expect(csvText).toContain("125000");
    expect(csvText).toContain("'=SUM(A1:A2)");
    expect(csvText).not.toContain("Tháng 11");

    // 3. XLSX scoped to year 2026 -> valid Excel workbook with 3 sheets
    const xlsxRes = await exportLedger(
      new Request("http://localhost/api/v1/export?format=xlsx&scope=year&period=2026", {
        headers: { Cookie: `island_session=${token}` },
      })
    );
    expect(xlsxRes.status).toBe(200);
    const buf = Buffer.from(await xlsxRes.arrayBuffer());
    expect(buf[0]).toBe(0x50); // 'P'
    expect(buf[1]).toBe(0x4b); // 'K'

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    expect(wb.worksheets.map((s) => s.name)).toEqual(["Giao dịch", "Khoản cố định", "Tổng hợp"]);
    const txSheet = wb.getWorksheet("Giao dịch")!;
    expect(txSheet.rowCount).toBe(3); // 1 header + 2 rows

    // 4. Revoked device is immediately blocked from exporting
    await getSupabaseAdmin()
      .from("device_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", created.device.id);

    const revokedRes = await exportLedger(
      new Request("http://localhost/api/v1/export?format=json&scope=all", {
        headers: { Cookie: `island_session=${token}` },
      })
    );
    expect(revokedRes.status).toBe(401);
  });
});
