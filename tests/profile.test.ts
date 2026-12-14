import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, PATCH } from "@/app/api/v1/me/route";
import { POST } from "@/app/api/v1/auth/change-password/route";
import { AppError } from "@/lib/api-response";

const mock = vi.hoisted(() => ({
  session: vi.fn(), lookup: vi.fn(), signIn: vi.fn(), change: vi.fn(), update: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireActiveSession: mock.session, clearSessionCookie: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { signInWithPassword: mock.signIn } }),
}));
vi.mock("@/lib/supabase-admin", () => ({
  getSupabaseAdmin: () => ({
    auth: { admin: { getUserById: mock.lookup, updateUserById: mock.change } },
    from: () => ({ update: mock.update }),
  }),
}));

const session = { authUserId: "user", email: "test@example.com", ledgerId: "book", weekStartDay: 1 };
const credentials = { currentPassword: "old", newPassword: "NewPass8!" };
function request(body: unknown, method = "POST") {
  return new Request("http://localhost/", { method, body: JSON.stringify(body) });
}
function providers(names: string[], identities: string[] = []) {
  mock.lookup.mockResolvedValue({ data: { user: {
    app_metadata: { providers: names },
    identities: identities.map((provider) => ({ provider })),
  } } });
}
afterEach(() => { vi.unstubAllEnvs(); });

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.com");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test");
  mock.session.mockResolvedValue(session);
  providers(["email"]);
  mock.signIn.mockResolvedValue({ data: { user: { id: "user" } } });
  mock.change.mockResolvedValue({ error: null });
  mock.update.mockImplementation((payload) => ({
    eq: () => ({ select: () => ({ single: () => ({
      data: { id: "book", display_name: "A", week_start_day: 1, ...payload },
    }) }) }),
  }));
});

describe("profile", () => {
  it.each([{}, { unrelated: true }, { displayName: " " }, { displayName: "x".repeat(61) },
    ...[0, 8, 1.5, null, "7"].map((weekStartDay) => ({ weekStartDay })),
  ])("rejects %j", async (body) => {
    const response = await PATCH(request(body, "PATCH"));
    expect(response.status).toBe(400);
    expect(mock.update).not.toHaveBeenCalled();
  });

  it("updates only supplied fields and finishes onboarding", async () => {
    mock.session.mockResolvedValueOnce({ ...session, needsOnboarding: true });
    const response = await PATCH(request({ weekStartDay: 7 }, "PATCH"));
    expect(mock.update).toHaveBeenCalledWith({ week_start_day: 7, onboarding_completed_at: expect.any(String) });
    expect(await response.json()).toMatchObject({ ledger: {
      weekStartDay: 7, canChangePassword: true, needsOnboarding: false, displayName: "A",
    } });
    await PATCH(request({ displayName: " B " }, "PATCH"));
    expect(mock.update).toHaveBeenLastCalledWith({ display_name: "B" });
    await PATCH(request({ displayName: "C", weekStartDay: 2 }, "PATCH"));
    expect(mock.update).toHaveBeenLastCalledWith({ display_name: "C", week_start_day: 2 });
  });

  it("reports Google-only accounts", async () => {
    providers(["google"]);
    const response = await GET(new Request("http://localhost/"));
    expect(await response.json()).toMatchObject({ ledger: { canChangePassword: false, weekStartDay: 1 } });
  });
});

describe("change password", () => {
  async function rejected(code: string, body: object = credentials, status = 400) {
    const response = await POST(request(body));
    expect(response.status).toBe(status);
    expect((await response.json()).error.code).toBe(code);
    expect(mock.change).not.toHaveBeenCalled();
  }
  it("requires a session and an email identity", async () => {
    mock.session.mockRejectedValueOnce(new AppError(401, "UNAUTHORIZED", "expired"));
    await rejected("UNAUTHORIZED", credentials, 401);
    mock.session.mockResolvedValueOnce({ ...session, email: null });
    await rejected("ACCOUNT_NO_EMAIL_AUTH");
    expect(mock.lookup).not.toHaveBeenCalled();
    providers(["google"]);
    await rejected("OAUTH_ONLY_ACCOUNT");
    expect(mock.signIn).not.toHaveBeenCalled();
  });
  it("validates both passwords before sign-in", async () => {
    await rejected("VALIDATION_ERROR", { ...credentials, currentPassword: "" });
    await rejected("VALIDATION_ERROR", { ...credentials, newPassword: "weak" });
    await rejected("PASSWORD_UNCHANGED", { ...credentials, currentPassword: credentials.newPassword });
    expect(mock.signIn).not.toHaveBeenCalled();
  });
  it("rejects wrong credentials and stale email mappings", async () => {
    mock.signIn.mockResolvedValueOnce({ error: { status: 400 } });
    await rejected("INVALID_CURRENT_PASSWORD");
    mock.signIn.mockResolvedValueOnce({ data: { user: { id: "other" } } });
    await rejected("INVALID_CURRENT_PASSWORD");
  });
  it("does not report success when the update fails", async () => {
    mock.change.mockResolvedValueOnce({ error: { status: 422 } });
    const response = await POST(request(credentials));
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("PASSWORD_UPDATE_FAILED");
  });
  it("verifies linked email identity and changes the session user's password", async () => {
    providers(["google"], ["google", "email"]);
    const response = await POST(request(credentials));
    expect(mock.signIn).toHaveBeenCalledWith({ email: session.email, password: "old" });
    expect(mock.change).toHaveBeenCalledWith("user", { password: credentials.newPassword });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ changed: true });
  });
});
