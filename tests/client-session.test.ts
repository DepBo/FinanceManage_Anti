import { afterEach, expect, it, vi } from "vitest";
import { apiFetch, bumpClientSessionGeneration } from "@/lib/client-api";

afterEach(() => { vi.unstubAllGlobals(); });

it("ignores a late mutation failure after switching ledgers", async () => {
  const request = Promise.withResolvers<Response>();
  vi.stubGlobal("fetch", () => request.promise);
  const pending = apiFetch("/api/v1/transactions/old", { method: "DELETE" });
  bumpClientSessionGeneration();
  request.reject(new TypeError("offline"));
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
});

it("preserves network and server errors for bootstrap retry", async () => {
  vi.stubGlobal("fetch", vi.fn()
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce(new Response(null, { status: 503 })));
  await expect(apiFetch("/api/v1/bootstrap")).rejects.toThrow("offline");
  await expect(apiFetch("/api/v1/bootstrap")).rejects.toMatchObject({ status: 503 });
});
