import { AppError } from "@/lib/api-response";
import { requireActiveSession, type ActiveSession } from "@/lib/auth";

export const FEEDBACK_BUCKET = "feedback-attachments";
export const FEEDBACK_TOPICS = ["bug", "data", "feature", "other"] as const;
export type FeedbackTopic = (typeof FEEDBACK_TOPICS)[number];

export const FEEDBACK_PLATFORMS = ["web", "android", "ios"] as const;
export type FeedbackPlatform = (typeof FEEDBACK_PLATFORMS)[number];

export const FEEDBACK_STATUSES = ["new", "in_progress", "resolved", "closed"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const FEEDBACK_MAX_MESSAGE_LENGTH = 1000;
export const FEEDBACK_MAX_IMAGES = 3;
export const FEEDBACK_MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const FEEDBACK_RATE_WINDOW_MINUTES = 15;
export const FEEDBACK_RATE_MAX_SUBMISSIONS = 5;

export type AllowedImageMime = "image/png" | "image/jpeg" | "image/webp";

export interface StoredFeedbackAttachment {
  path: string;
  mimeType: AllowedImageMime;
  sizeBytes: number;
  originalName: string;
}

export interface FeedbackAdminItem {
  id: string;
  ledgerId: string | null;
  contactEmail: string;
  topic: FeedbackTopic;
  message: string;
  attachments: Array<StoredFeedbackAttachment & { signedUrl: string | null }>;
  platform: FeedbackPlatform;
  appVersion: string | null;
  status: FeedbackStatus;
  createdAt: string;
  updatedAt: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@.]+$/;

export function isValidFeedbackEmail(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 3 || trimmed.length > 254) return false;
  return EMAIL_REGEX.test(trimmed);
}

export function isFeedbackTopic(val: unknown): val is FeedbackTopic {
  return typeof val === "string" && (FEEDBACK_TOPICS as readonly string[]).includes(val);
}

export function isFeedbackPlatform(val: unknown): val is FeedbackPlatform {
  return typeof val === "string" && (FEEDBACK_PLATFORMS as readonly string[]).includes(val);
}

export function isFeedbackStatus(val: unknown): val is FeedbackStatus {
  return typeof val === "string" && (FEEDBACK_STATUSES as readonly string[]).includes(val);
}

/**
 * Inspect magic bytes so spoofed file extensions cannot upload non-images.
 */
export function detectImageMimeFromBytes(bytes: Uint8Array): AllowedImageMime | null {
  if (bytes.length >= 8) {
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    ) {
      return "image/png";
    }
  }

  if (bytes.length >= 3) {
    // JPEG: FF D8 FF
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return "image/jpeg";
    }
  }

  if (bytes.length >= 12) {
    // WebP: "RIFF" .... "WEBP"
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return "image/webp";
    }
  }

  return null;
}

export function mimeToExtension(mime: AllowedImageMime): string {
  switch (mime) {
    case "image/png":
      return "png";
    case "image/jpeg":
      return "jpg";
    case "image/webp":
      return "webp";
  }
}

export function sanitizeAttachmentFilename(name: string): string {
  const cleaned = name.replace(/[^\w.\- ()\u00C0-\u024F\u1E00-\u1EFF]/g, "_").trim();
  return (cleaned || "screenshot").slice(0, 120);
}

export interface ValidatedFeedbackFields {
  contactEmail: string;
  topic: FeedbackTopic;
  message: string;
  platform: FeedbackPlatform;
  appVersion: string | null;
}

export function validateFeedbackFields(input: {
  email: unknown;
  topic: unknown;
  message: unknown;
  platform?: unknown;
  appVersion?: unknown;
}): ValidatedFeedbackFields {
  const email = typeof input.email === "string" ? input.email.trim() : "";
  if (!email || !isValidFeedbackEmail(email)) {
    throw new AppError(400, "FEEDBACK_INVALID_EMAIL", "Bạn kiểm tra lại địa chỉ email nhé.");
  }

  if (!isFeedbackTopic(input.topic)) {
    throw new AppError(400, "FEEDBACK_INVALID_TOPIC", "Bạn chọn một chủ đề góp ý nhé.");
  }

  const message = typeof input.message === "string" ? input.message.trim() : "";
  if (!message) {
    throw new AppError(400, "FEEDBACK_EMPTY_MESSAGE", "Bạn viết vài dòng để Capa hiểu rõ hơn nhé.");
  }
  if (message.length > FEEDBACK_MAX_MESSAGE_LENGTH) {
    throw new AppError(
      400,
      "FEEDBACK_MESSAGE_TOO_LONG",
      `Nội dung góp ý tối đa ${FEEDBACK_MAX_MESSAGE_LENGTH} ký tự.`
    );
  }

  const platform: FeedbackPlatform = isFeedbackPlatform(input.platform) ? input.platform : "web";
  const rawVer = typeof input.appVersion === "string" ? input.appVersion.trim() : "";
  const appVersion = rawVer ? rawVer.slice(0, 40) : null;

  return {
    contactEmail: email,
    topic: input.topic,
    message,
    platform,
    appVersion,
  };
}

export function parseAdminEmails(envValue = process.env.ADMIN_EMAILS): Set<string> {
  if (!envValue) return new Set();
  return new Set(
    envValue
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isAdminEmail(email: string | null | undefined, envValue?: string): boolean {
  if (!email) return false;
  const admins = parseAdminEmails(envValue);
  return admins.has(email.trim().toLowerCase());
}

export async function requireAdminSession(request: Request): Promise<ActiveSession> {
  const session = await requireActiveSession(request);
  if (!isAdminEmail(session.email)) {
    throw new AppError(403, "FORBIDDEN", "Bạn không có quyền truy cập mục Quản lý góp ý.");
  }
  return session;
}
