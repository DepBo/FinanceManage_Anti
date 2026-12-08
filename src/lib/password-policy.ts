import type { Locale } from "@/lib/i18n";

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 72;

export interface PasswordChecks {
  minLength: boolean;
  maxLength: boolean;
  hasLower: boolean;
  hasUpper: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
}

export interface PasswordValidationResult {
  valid: boolean;
  checks: PasswordChecks;
  errorMessage: string | null;
}

export function evaluatePasswordStrength(
  password: string,
  locale: Locale = "vi"
): PasswordValidationResult {
  const checks: PasswordChecks = {
    minLength: password.length >= MIN_PASSWORD_LENGTH,
    maxLength: password.length <= MAX_PASSWORD_LENGTH,
    hasLower: /[a-z]/.test(password),
    hasUpper: /[A-Z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    // Require real punctuation/symbols; exclude Unicode letters, numbers, invisible/control chars, and whitespace
    hasSpecial: /[^\p{L}\p{N}\p{C}\s]/u.test(password),
  };

  if (!checks.minLength) {
    return {
      valid: false,
      checks,
      errorMessage:
        locale === "en"
          ? "Password must be at least 8 characters."
          : "Mật khẩu cần ít nhất 8 ký tự.",
    };
  }
  if (!checks.maxLength) {
    return {
      valid: false,
      checks,
      errorMessage:
        locale === "en"
          ? "Password must be at most 72 characters."
          : "Mật khẩu tối đa 72 ký tự.",
    };
  }
  if (!checks.hasUpper || !checks.hasLower || !checks.hasNumber || !checks.hasSpecial) {
    return {
      valid: false,
      checks,
      errorMessage:
        locale === "en"
          ? "Password must include uppercase (A–Z), lowercase (a–z), a number (0–9), and a symbol (e.g. !@#$)."
          : "Mật khẩu cần có đủ chữ hoa (A–Z), chữ thường (a–z), số (0–9) và ký tự đặc biệt (vd: !@#$).",
    };
  }

  return { valid: true, checks, errorMessage: null };
}
