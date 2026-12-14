import { beforeEach, expect, it, vi } from "vitest";
import { GET as bootstrap } from "@/app/api/v1/bootstrap/route";
import { GET as weeklyReport } from "@/app/api/v1/reports/weekly/route";
import { GET, PUT } from "@/app/api/v1/weeks/[weekStart]/route";

const db = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/supabase-admin", () => ({ getSupabaseAdmin: () => db }));
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/auth")>(),
  requireTokenHash: () => "hash",
  requireActiveSession: async () => ({ ledgerId: "ledger", weekStartDay: 7 }),
}));

const url = "http://localhost/api/v1/";
const week = { weekStartDay: 7, weekStart: "2026-12-06", weekEnd: "2026-12-12", openingAmount: "0" };
const context = (weekStart: string) => ({ params: Promise.resolve({ weekStart }) });
beforeEach(() => { vi.resetAllMocks(); });

it("lets the ledger choose the current week in a single bootstrap call", async () => {
  db.rpc.mockResolvedValue({ data: { me: { ledger: { weekStartDay: 7 } }, week } });
  const response = await bootstrap(new Request(url + "bootstrap"));
  expect(db.rpc).toHaveBeenCalledExactlyOnceWith("get_app_bootstrap_rpc", {
    p_token_hash: "hash", p_week_start: null,
  });
  expect(await response.json()).toMatchObject({ week: { weekStartDay: 7, openingAmount: 0 } });
  expect(db.from).not.toHaveBeenCalled();
});

it("passes Sunday through and maps a stale start to HTTP 400", async () => {
  db.rpc.mockResolvedValueOnce({ data: week }).mockResolvedValueOnce({ error: { message: "INVALID_WEEK_START" } });
  const response = await GET(new Request(url), context(week.weekStart));
  expect(await response.json()).toMatchObject({ weekStartDay: 7 });
  const invalid = await weeklyReport(new Request(url + "reports/weekly?weekStart=2026-12-07"));
  expect(invalid.status).toBe(400);
  expect((await invalid.json()).error.code).toBe("INVALID_WEEK_START");
});

it("only writes an opening on the session's configured day", async () => {
  const request = () => new Request(url, { method: "PUT", body: JSON.stringify({ openingAmount: 100 }) });
  expect((await PUT(request(), context("2026-12-07"))).status).toBe(400);
  expect(db.from).not.toHaveBeenCalled();
  const upsert = vi.fn((data) => ({ select: () => ({ single: () => ({ data }) }) }));
  db.from.mockReturnValue({ upsert });
  const response = await PUT(request(), context(week.weekStart));
  expect(await response.json()).toMatchObject({ weekStart: week.weekStart, openingAmount: 100 });
  expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ ledger_id: "ledger" }), expect.anything());
});
