import { describe, expect, it } from "vitest";
import {
  detectImageMimeFromBytes,
  FEEDBACK_MAX_MESSAGE_LENGTH,
  isAdminEmail,
  isValidFeedbackEmail,
  sanitizeAttachmentFilename,
  validateFeedbackFields,
} from "@/lib/feedback";

describe("Capa Feedback validation & security helpers", () => {
  it("validates feedback fields and normalizes defaults", () => {
    const ok = validateFeedbackFields({
      email: "  user@example.com ",
      topic: "bug",
      message: "  Không bấm được nút lưu ở mục Heo đất.  ",
      platform: "android",
      appVersion: "1.0.4",
    });

    expect(ok).toEqual({
      contactEmail: "user@example.com",
      topic: "bug",
      message: "Không bấm được nút lưu ở mục Heo đất.",
      platform: "android",
      appVersion: "1.0.4",
    });

    const fallback = validateFeedbackFields({
      email: "a@b.vn",
      topic: "feature",
      message: "Thêm widget màn hình chính!",
      platform: "unknown-os",
      appVersion: "   ",
    });
    expect(fallback.platform).toBe("web");
    expect(fallback.appVersion).toBeNull();
  });

  it("rejects invalid email, missing topic, empty or oversized message", () => {
    expect(isValidFeedbackEmail("bad-email")).toBe(false);
    expect(isValidFeedbackEmail("a@b")).toBe(false);
    expect(isValidFeedbackEmail("a@b.c")).toBe(true);

    expect(() =>
      validateFeedbackFields({ email: "not-an-email", topic: "bug", message: "hello" })
    ).toThrow(/email/i);

    expect(() =>
      validateFeedbackFields({ email: "a@b.co", topic: "invalid", message: "hello" })
    ).toThrow(/chủ đề/i);

    expect(() =>
      validateFeedbackFields({ email: "a@b.co", topic: "other", message: "   " })
    ).toThrow(/vài dòng/i);

    expect(() =>
      validateFeedbackFields({
        email: "a@b.co",
        topic: "other",
        message: "x".repeat(FEEDBACK_MAX_MESSAGE_LENGTH + 1),
      })
    ).toThrow(/1000/);
  });

  it("detects PNG, JPEG, and WebP magic bytes and rejects spoofed files", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    const fakeSvg = new TextEncoder().encode("<svg><script>alert(1)</script></svg>");

    expect(detectImageMimeFromBytes(png)).toBe("image/png");
    expect(detectImageMimeFromBytes(jpg)).toBe("image/jpeg");
    expect(detectImageMimeFromBytes(webp)).toBe("image/webp");
    expect(detectImageMimeFromBytes(fakeSvg)).toBeNull();
  });

  it("checks admin emails case-insensitively and sanitizes attachment filenames", () => {
    const env = "Admin@Example.com, minh@capa.vn ";
    expect(isAdminEmail("admin@example.com", env)).toBe(true);
    expect(isAdminEmail("MINH@CAPA.VN", env)).toBe(true);
    expect(isAdminEmail("guest@example.com", env)).toBe(false);
    expect(isAdminEmail("admin@example.com", "")).toBe(false);

    expect(sanitizeAttachmentFilename("../../evil<script>.png")).toBe(".._.._evil_script_.png");
    expect(sanitizeAttachmentFilename("")).toBe("screenshot");
  });
});
