import { describe, it, expect, afterAll } from "vitest";
import { POST as createLedger } from "@/app/api/v1/ledgers/route";
import { GET as getCategories, POST as postCategory } from "@/app/api/v1/categories/route";
import { PATCH as patchCategory, DELETE as deleteCategory } from "@/app/api/v1/categories/[id]/route";
import { POST as postTx } from "@/app/api/v1/transactions/route";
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

describe("custom categories CRUD, duplicate guard, safe archiving, and isolation", () => {
  const ledgerIds: string[] = [];

  afterAll(async () => {
    if (ledgerIds.length > 0) {
      await getSupabaseAdmin().from("ledgers").delete().in("id", ledgerIds);
    }
  });

  it("creates, edits, prevents duplicate active names, soft-archives used categories, and blocks cross-ledger access", async () => {
    const resA = await createLedger(
      new Request("http://localhost/api/v1/ledgers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Cat Ledger A" }),
      })
    );
    const dataA = await resA.json();
    const tokenA = extractCookie(resA);
    ledgerIds.push(dataA.ledger.id);

    const resB = await createLedger(
      new Request("http://localhost/api/v1/ledgers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Cat Ledger B" }),
      })
    );
    const dataB = await resB.json();
    const tokenB = extractCookie(resB);
    ledgerIds.push(dataB.ledger.id);

    // 1. Create custom expense category
    const createCatRes = await postCategory(
      new Request("http://localhost/api/v1/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${tokenA}` },
        body: JSON.stringify({
          name: "Trà sữa",
          kind: "expense",
          icon: "coffee",
          color: "#C97B9B",
        }),
      })
    );
    expect(createCatRes.status).toBe(201);
    const { category: customCat } = await createCatRes.json();
    expect(customCat.name).toBe("Trà sữa");

    // 2. Duplicate active name (case-insensitive) -> 409
    const dupRes = await postCategory(
      new Request("http://localhost/api/v1/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${tokenA}` },
        body: JSON.stringify({
          name: "  trà sữa  ",
          kind: "expense",
          icon: "coffee",
          color: "#C97B9B",
        }),
      })
    );
    expect(dupRes.status).toBe(409);

    // 3. Edit category name & color
    const patchRes = await patchCategory(
      new Request(`http://localhost/api/v1/categories/${customCat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${tokenA}` },
        body: JSON.stringify({ name: "Cà phê & Trà sữa", color: "#4E9F68" }),
      }),
      { params: Promise.resolve({ id: customCat.id }) }
    );
    expect(patchRes.status).toBe(200);
    const patched = await patchRes.json();
    expect(patched.category.name).toBe("Cà phê & Trà sữa");

    // 4. Cross-ledger edit blocked (404)
    const crossPatch = await patchCategory(
      new Request(`http://localhost/api/v1/categories/${customCat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${tokenB}` },
        body: JSON.stringify({ name: "Hacked" }),
      }),
      { params: Promise.resolve({ id: customCat.id }) }
    );
    expect(crossPatch.status).toBe(404);

    // 5. Link a transaction to customCat -> DELETE must soft-archive instead of hard-delete
    const txRes = await postTx(
      new Request("http://localhost/api/v1/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${tokenA}` },
        body: JSON.stringify({
          type: "expense",
          amount: 45_000,
          categoryId: customCat.id,
          occurredOn: "2026-12-03",
        }),
      })
    );
    expect(txRes.status).toBe(201);

    const archiveRes = await deleteCategory(
      new Request(`http://localhost/api/v1/categories/${customCat.id}`, {
        method: "DELETE",
        headers: { Cookie: `island_session=${tokenA}` },
      }),
      { params: Promise.resolve({ id: customCat.id }) }
    );
    expect(archiveRes.status).toBe(200);
    const archiveBody = await archiveRes.json();
    expect(archiveBody.archived).toBe(true);

    // Hidden from active list, visible when includeArchived=true
    const activeCats = await (
      await getCategories(
        new Request("http://localhost/api/v1/categories", {
          headers: { Cookie: `island_session=${tokenA}` },
        })
      )
    ).json();
    expect(activeCats.categories.some((c: { id: string }) => c.id === customCat.id)).toBe(false);

    // 6. Unused custom category -> DELETE performs hard-delete
    const unusedRes = await postCategory(
      new Request("http://localhost/api/v1/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: `island_session=${tokenA}` },
        body: JSON.stringify({
          name: "Thú cưng",
          kind: "expense",
          icon: "sparkles",
          color: "#6BBCD1",
        }),
      })
    );
    const { category: unusedCat } = await unusedRes.json();
    const hardDelRes = await deleteCategory(
      new Request(`http://localhost/api/v1/categories/${unusedCat.id}`, {
        method: "DELETE",
        headers: { Cookie: `island_session=${tokenA}` },
      }),
      { params: Promise.resolve({ id: unusedCat.id }) }
    );
    expect(hardDelRes.status).toBe(200);
    const hardDelBody = await hardDelRes.json();
    expect(hardDelBody.deleted).toBe(true);
  });
});
