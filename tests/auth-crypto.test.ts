import { describe, it, expect, beforeEach } from "vitest";
import {
  generateRecoveryCode,
  normalizeRecoveryCode,
  computeRecoveryLookup,
  hashRecoveryCode,
  verifyRecoveryCode,
  hashOpaqueToken,
  extractSessionToken,
} from "@/lib/auth";

describe("recovery code and session token cryptography", () => {
  beforeEach(() => {
    process.env.APP_PEPPER = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  });

  it("generates 16-char Crockford-style recovery codes formatted XXXX-XXXX-XXXX-XXXX", () => {
    const code1 = generateRecoveryCode();
    const code2 = generateRecoveryCode();
    expect(code1).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}(-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}){3}$/);
    expect(code1).not.toBe(code2);
    expect(code1).not.toMatch(/[01ILO]/);
  });

  it("normalizes hyphens, spaces, and lowercase letters consistently", () => {
    expect(normalizeRecoveryCode("ab23-cd45 ef67-gh89")).toBe("AB23CD45EF67GH89");
  });

  it("computes deterministic peppered lookup hash and salted scrypt verification hash", () => {
    const code = generateRecoveryCode();
    const lookupA = computeRecoveryLookup(code);
    const lookupB = computeRecoveryLookup(code.toLowerCase().replace(/-/g, " "));
    expect(lookupA).toBe(lookupB);
    expect(lookupA).not.toContain(normalizeRecoveryCode(code));

    const hashA = hashRecoveryCode(code);
    const hashB = hashRecoveryCode(code);
    expect(hashA).not.toBe(hashB); // unique random salt every time
    expect(verifyRecoveryCode(code, hashA)).toBe(true);
    expect(verifyRecoveryCode(code.toLowerCase(), hashA)).toBe(true);
    expect(verifyRecoveryCode("2222-3333-4444-5555", hashA)).toBe(false);
  });

  it("extracts opaque session token from Authorization Bearer header or HttpOnly cookie", () => {
    const reqBearer = new Request("http://localhost/api/v1/me", {
      headers: { Authorization: "Bearer tok_mobile_123" },
    });
    expect(extractSessionToken(reqBearer)).toBe("tok_mobile_123");

    const reqCookie = new Request("http://localhost/api/v1/me", {
      headers: { Cookie: "other=1; island_session=tok_web_456; foo=bar" },
    });
    expect(extractSessionToken(reqCookie)).toBe("tok_web_456");

    const reqNone = new Request("http://localhost/api/v1/me");
    expect(extractSessionToken(reqNone)).toBeNull();

    expect(hashOpaqueToken("tok_web_456")).toHaveLength(64);
  });
});
