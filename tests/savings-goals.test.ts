import { beforeEach, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/v1/savings-goals/route";
import { PATCH, DELETE } from "@/app/api/v1/savings-goals/[id]/route";
import { POST as deposit } from "@/app/api/v1/savings-goals/[id]/deposit/route";
import { POST as withdraw } from "@/app/api/v1/savings-goals/[id]/withdraw/route";
import { POST as createTx } from "@/app/api/v1/transactions/route";
import { PATCH as editTx, DELETE as removeTx } from "@/app/api/v1/transactions/[id]/route";
import { PATCH as editCat, DELETE as removeCat } from "@/app/api/v1/categories/[id]/route";
import { GET as bootstrap } from "@/app/api/v1/bootstrap/route";

const db = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/supabase-admin", () => ({ getSupabaseAdmin: () => db }));
vi.mock("@/lib/auth", async (original) => ({
  ...await original<typeof import("@/lib/auth")>(),
  requireTokenHash: () => "token",
  requireActiveSession: async () => ({ ledgerId: "book" }),
}));

const id = "12345678-1234-4123-8123-123456789012";
const categoryId = "22345678-1234-4123-8123-123456789012";
const ctx = { params: Promise.resolve({ id }) };
const request = (body?: unknown) => new Request("http://localhost/", body === undefined ? {} :
  { method: "POST", body: JSON.stringify(body) });
const summary = { totalSaved: "50", goals: [{ id, savedAmount: "50", targetAmount: "100", txCount: "1", progressPercent: "50" }] };
const normalized = { totalSaved: 50, goals: [{ id, savedAmount: 50, targetAmount: 100, txCount: 1, progressPercent: 50 }] };
const transaction = { amount: "50", savingsGoalId: id, category: { systemKey: "piggy_bank" } };
beforeEach(() => { vi.resetAllMocks(); });

it("returns the same numeric summary from GET and bootstrap", async () => {
  db.rpc.mockResolvedValueOnce({ data: summary })
    .mockResolvedValueOnce({ data: { savingsGoals: summary, week: { openingAmount: 0 } } });
  expect(await (await GET(request())).json()).toEqual(normalized);
  expect(db.rpc).toHaveBeenCalledExactlyOnceWith("get_savings_goals_rpc", { p_token_hash: "token" });
  expect((await (await bootstrap(request())).json()).savingsGoals).toEqual(normalized);
});

it("creates, clears target, and soft deletes without accepting a forged ledger/default", async () => {
  db.rpc.mockResolvedValue({ data: { id, summary } });
  const res = await POST(request({ title: " Trip ", targetAmount: "100", ledgerId: "other", isDefault: true }));
  expect(res.status).toBe(201);
  expect(await res.json()).toEqual({ id, summary: normalized });
  await PATCH(request({ targetAmount: null }), ctx);
  await DELETE(request(), ctx);
  expect(db.rpc.mock.calls).toEqual([
    ["save_savings_goal_rpc", { p_token_hash: "token", p_id: null, p_fields: { title: "Trip", targetAmount: 100 } }],
    ["save_savings_goal_rpc", { p_token_hash: "token", p_id: id, p_fields: { targetAmount: null } }],
    ["save_savings_goal_rpc", { p_token_hash: "token", p_id: id, p_fields: { status: "archived" } }],
  ]);
});

it("rejects archive and deletion of the default goal and system category", async () => {
  db.rpc.mockResolvedValue({ error: { message: "CANNOT_MODIFY_DEFAULT_GOAL" } });
  for (const route of [PATCH, DELETE]) {
    const res = await route(request({ status: "archived" }), ctx);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("CANNOT_MODIFY_DEFAULT_GOAL");
  }
  db.from.mockReturnValue({
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    maybeSingle: () => ({ data: { system_key: "piggy_bank" } }),
  });
  for (const route of [editCat, removeCat]) {
    const res = await route(request({ isArchived: true }), ctx);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("CANNOT_ARCHIVE_SYSTEM_CATEGORY");
  }
});

it.each(["expense", "income"])("records %s and returns the updated summary", async type => {
  db.rpc.mockResolvedValue({ data: { transaction: { ...transaction, type }, summary } });
  const route = type === "expense" ? deposit : withdraw;
  const res = await route(request({ amount: "50", occurredOn: "2026-12-14", note: " A ", markCompleted: true }), ctx);
  expect(res.status).toBe(201);
  expect(await res.json()).toMatchObject({ transaction: { type, amount: 50, savingsGoalId: id }, summary: normalized });
  expect(db.rpc).toHaveBeenCalledExactlyOnceWith("transfer_savings_rpc", {
    p_token_hash: "token", p_id: id, p_type: type, p_amount: 50, p_occurred_on: "2026-12-14",
    p_note: "A", p_mark_completed: type === "income",
  });
});

it("rejects invalid inputs before RPC and maps overdraft and unavailable goal errors", async () => {
  expect((await POST(request({ title: "Trip", targetAmount: 0 }))).status).toBe(400);
  expect((await deposit(request({ amount: 1.5 }), ctx)).status).toBe(400);
  expect((await withdraw(request({ amount: 1, occurredOn: "2026-02-30" }), ctx)).status).toBe(400);
  expect(db.rpc).not.toHaveBeenCalled();
  db.rpc.mockResolvedValueOnce({ error: { message: "INSUFFICIENT_SAVINGS" } })
    .mockResolvedValueOnce({ error: { message: "SAVINGS_GOAL_NOT_FOUND" } });
  const res = await withdraw(request({ amount: 51 }), ctx);
  expect(res.status).toBe(400);
  expect((await res.json()).error.code).toBe("INSUFFICIENT_SAVINGS");
  expect((await deposit(request({ amount: 1 }), ctx)).status).toBe(404);
});

it("requests default assignment when omitted and forwards explicit destinations", async () => {
  db.rpc.mockResolvedValue({ data: transaction });
  for (const savingsGoalId of [undefined, id]) {
    const res = await createTx(request({ amount: 50, categoryId, type: "expense", savingsGoalId }));
    expect(db.rpc).toHaveBeenLastCalledWith("create_transaction_rpc",
      expect.objectContaining({ p_savings_goal_id: savingsGoalId ?? null }));
    expect(await res.json()).toMatchObject({ transaction: { savingsGoalId: id, category: { systemKey: "piggy_bank" } } });
  }
});

it("keeps the link on amount edits, clears on category change, and reads fresh totals after edit/delete", async () => {
  const row = { id, type: "expense", amount: 50, occurred_on: "2026-12-14", category_id: categoryId, savings_goal_id: id as string | null };
  const cat = { id: categoryId, kind: "expense", system_key: "piggy_bank" as string | null };
  let deleted = false;
  db.from.mockImplementation(table => ({
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    maybeSingle: () => ({ data: table === "categories" ? cat : row }),
    update(fields: object) { Object.assign(row, fields); return this; },
    single: () => ({ data: row }),
    delete() { deleted = true; return this; },
  }));
  db.rpc.mockImplementation(() => ({ data: { totalSaved: deleted || !row.savings_goal_id ? 0 : row.amount, goals: [] } }));
  const total = async () => (await (await GET(request())).json()).totalSaved;
  expect((await editTx(request({ amount: 80 }), ctx)).status).toBe(200);
  expect(await total()).toBe(80);
  cat.system_key = null;
  await editTx(request({ categoryId, savingsGoalId: id }), ctx);
  expect(row.savings_goal_id).toBeNull();
  expect(await total()).toBe(0);
  cat.system_key = "piggy_bank";
  await editTx(request({ categoryId, savingsGoalId: id }), ctx);
  expect(await total()).toBe(80);
  expect((await removeTx(request(), ctx)).status).toBe(200);
  expect(await total()).toBe(0);
});
