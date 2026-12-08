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

  it("rejects passwords over 72 chars", () => {
    const tooLong = `Aa1!${"x".repeat(70)}`;
    expect(evaluatePasswordStrength(tooLong).valid).toBe(false);
  });
});
