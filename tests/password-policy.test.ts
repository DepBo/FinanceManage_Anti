import { describe, expect, it } from "vitest";
import { evaluatePasswordStrength } from "@/lib/password-policy";

describe("evaluatePasswordStrength", () => {
  it("rejects short passwords or missing character classes", () => {
    expect(evaluatePasswordStrength("Ab1!").valid).toBe(false);
    expect(evaluatePasswordStrength("lowercase1!").valid).toBe(false);
    expect(evaluatePasswordStrength("UPPERCASE1!").valid).toBe(false);
    expect(evaluatePasswordStrength("NoNumberHere!").valid).toBe(false);
    expect(evaluatePasswordStrength("NoSpecial123").valid).toBe(false);
  });

  it("accepts passwords with 8-72 chars and all 4 character classes", () => {
    const ok = evaluatePasswordStrength("CapaIsland2026!");
    expect(ok.valid).toBe(true);
    expect(ok.errorMessage).toBeNull();
    expect(ok.checks).toEqual({
      minLength: true,
      maxLength: true,
      hasLower: true,
      hasUpper: true,
      hasNumber: true,
      hasSpecial: true,
    });
  });

  it("rejects Unicode letters or invisible chars masquerading as special symbols", () => {
    expect(evaluatePasswordStrength("Abcdef1é").valid).toBe(false);
    expect(evaluatePasswordStrength("Abcdef1Đ").valid).toBe(false);
    expect(evaluatePasswordStrength("Abcdef1\u200B").valid).toBe(false);
  });

  it("handles exact boundary lengths 8, 72, and 73", () => {
    expect(evaluatePasswordStrength("Aa1!bcde").valid).toBe(true); // 8 chars
    const exact72 = `Aa1!${"x".repeat(68)}`;
    const over73 = `Aa1!${"x".repeat(69)}`;
    expect(evaluatePasswordStrength(exact72).valid).toBe(true);
    expect(evaluatePasswordStrength(over73).valid).toBe(false);
  });
});
