import { describe, expect, it } from "vitest";
import { POST as registerPost } from "@/app/api/v1/auth/register/route";
import { POST as loginPost } from "@/app/api/v1/auth/login/route";
import { GET as meGet } from "@/app/api/v1/me/route";
import { DELETE as accountDelete } from "@/app/api/v1/account/route";

try {
  process.loadEnvFile?.(".env.local");
} catch {
  // ignore when .env.local is absent
}

function jsonReq(url: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("Supabase Auth accounts lifecycle (register, login, mobile token, delete account)", () => {
  it("registers, blocks duplicate email, logs in with mobile Bearer token, reads /me, and deletes account cleanly", async () => {
    const uniqueEmail = `capa.test.${Date.now()}@example.com`;
    const password = "TestPassword123!";

    // 1. Reject weak password (missing uppercase/special) & mismatched confirmPassword
    const weakRes = await registerPost(
      jsonReq("http://localhost/api/v1/auth/register", {
        displayName: "Test Capa",
        email: uniqueEmail,
        password: "weakpassword1",
        confirmPassword: "weakpassword1",
      })
    );
    expect(weakRes.status).toBe(400);

    const mismatchRes = await registerPost(
      jsonReq("http://localhost/api/v1/auth/register", {
        displayName: "Test Capa",
        email: uniqueEmail,
        password,
        confirmPassword: "DifferentPassword!",
      })
    );
    expect(mismatchRes.status).toBe(400);

    // 2. Register cleanly (Web mode -> sets cookie, no sessionToken in body)
    const regRes = await registerPost(
      jsonReq("http://localhost/api/v1/auth/register", {
        displayName: "Test Capa",
        email: uniqueEmail,
        password,
        confirmPassword: password,
      })
    );
    expect(regRes.status).toBe(201);
    const regBody = await regRes.json();
    expect(regBody.ledger.displayName).toBe("Test Capa");
    expect(regBody.ledger.email).toBe(uniqueEmail);
    expect(regBody.sessionToken).toBeUndefined();

    // 3. Reject duplicate email with 409
    const dupRes = await registerPost(
      jsonReq("http://localhost/api/v1/auth/register", {
        displayName: "Test Capa 2",
        email: uniqueEmail,
        password,
        confirmPassword: password,
      })
    );
    expect(dupRes.status).toBe(409);

    // 4. Reject wrong password with 401
    const badLoginRes = await loginPost(
      jsonReq("http://localhost/api/v1/auth/login", {
        email: uniqueEmail,
        password: "WrongPassword999!",
      })
    );
    expect(badLoginRes.status).toBe(401);

    // 5. Login with Mobile header -> returns Bearer sessionToken
    const loginRes = await loginPost(
      jsonReq(
        "http://localhost/api/v1/auth/login",
        { email: uniqueEmail, password, deviceName: "Android Pixel Test" },
        { "X-Client-Platform": "mobile" }
      )
    );
    expect(loginRes.status).toBe(200);
    const loginBody = await loginRes.json();
    expect(typeof loginBody.sessionToken).toBe("string");
    expect(loginBody.ledger.id).toBe(regBody.ledger.id);

    const token = loginBody.sessionToken as string;

    // 6. GET /api/v1/me with Bearer token returns email + displayName
    const meRes = await meGet(
      new Request("http://localhost/api/v1/me", {
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    expect(meRes.status).toBe(200);
    const meBody = await meRes.json();
    expect(meBody.ledger.email).toBe(uniqueEmail);
    expect(meBody.ledger.displayName).toBe("Test Capa");

    // 7. DELETE /api/v1/account deletes ledger + auth user and invalidates token
    const delRes = await accountDelete(
      new Request("http://localhost/api/v1/account", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    expect(delRes.status).toBe(200);

    // 8. Subsequent /api/v1/me with old token returns 401
    const afterDelMe = await meGet(
      new Request("http://localhost/api/v1/me", {
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    expect(afterDelMe.status).toBe(401);
  }, 20000);
});
