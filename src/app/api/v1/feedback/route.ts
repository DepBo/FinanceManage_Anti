import crypto from "crypto";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { getClientIp, hashClientIp, requireActiveSession } from "@/lib/auth";
import {
  detectImageMimeFromBytes,
  FEEDBACK_BUCKET,
  FEEDBACK_MAX_IMAGE_BYTES,
  FEEDBACK_MAX_IMAGES,
  FEEDBACK_RATE_MAX_SUBMISSIONS,
  FEEDBACK_RATE_WINDOW_MINUTES,
  mimeToExtension,
  sanitizeAttachmentFilename,
  type StoredFeedbackAttachment,
  validateFeedbackFields,
} from "@/lib/feedback";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function POST(request: Request) {
  const uploadedPaths: string[] = [];
  const supabase = getSupabaseAdmin();

  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("multipart/form-data")) {
      throw new AppError(400, "VALIDATION_ERROR", "Định dạng gửi góp ý không hợp lệ.");
    }

    const formData = await request.formData();

    // Anti-bot honeypot field: silently reject automated form fillers
    const honeypot = formData.get("website");
    if (typeof honeypot === "string" && honeypot.trim().length > 0) {
      throw new AppError(400, "VALIDATION_ERROR", "Không thể gửi góp ý.");
    }

    const fields = validateFeedbackFields({
      email: formData.get("email"),
      topic: formData.get("topic"),
      message: formData.get("message"),
      platform: formData.get("platform"),
      appVersion: formData.get("appVersion"),
    });

    // Collect image files (supports `images` multi-key)
    const rawEntries = formData.getAll("images");
    const files: File[] = [];
    for (const entry of rawEntries) {
      if (entry instanceof File && entry.size > 0) {
        files.push(entry);
      }
    }

    if (files.length > FEEDBACK_MAX_IMAGES) {
      throw new AppError(
        400,
        "FEEDBACK_TOO_MANY_IMAGES",
        `Bạn có thể đính kèm tối đa ${FEEDBACK_MAX_IMAGES} ảnh.`
      );
    }

    const preparedFiles: Array<{
      bytes: Uint8Array;
      mime: ReturnType<typeof detectImageMimeFromBytes> & string;
      originalName: string;
    }> = [];

    for (const file of files) {
      if (file.size > FEEDBACK_MAX_IMAGE_BYTES) {
        throw new AppError(
          400,
          "FEEDBACK_IMAGE_TOO_LARGE",
          "Có ảnh lớn hơn 5 MB. Bạn chọn ảnh nhỏ hơn nhé."
        );
      }
      const buf = new Uint8Array(await file.arrayBuffer());
      const detectedMime = detectImageMimeFromBytes(buf);
      if (!detectedMime) {
        throw new AppError(
          400,
          "FEEDBACK_INVALID_IMAGE",
          "Hãy chọn ảnh PNG, JPG hoặc WebP hợp lệ."
        );
      }
      preparedFiles.push({
        bytes: buf,
        mime: detectedMime,
        originalName: sanitizeAttachmentFilename(file.name),
      });
    }

    // Optional session: link ledger_id when signed in without reading any financial data
    const session = await requireActiveSession(request).catch(() => null);
    const ipHash = hashClientIp(getClientIp(request));

    // Rate limit per IP or ledger within window
    const sinceIso = new Date(
      Date.now() - FEEDBACK_RATE_WINDOW_MINUTES * 60_000
    ).toISOString();

    const rateFilter = session?.ledgerId
      ? `ip_hash.eq.${ipHash},ledger_id.eq.${session.ledgerId}`
      : `ip_hash.eq.${ipHash}`;

    const { count, error: rateError } = await supabase
      .from("feedbacks")
      .select("id", { count: "exact", head: true })
      .or(rateFilter)
      .gte("created_at", sinceIso);

    if (rateError) {
      throw new AppError(
        500,
        "FEEDBACK_SAVE_FAILED",
        "Không thể gửi góp ý lúc này. Vui lòng thử lại sau."
      );
    }

    if ((count ?? 0) >= FEEDBACK_RATE_MAX_SUBMISSIONS) {
      throw new AppError(
        429,
        "RATE_LIMITED",
        "Bạn gửi góp ý hơi nhanh. Đợi ít phút rồi gửi tiếp giúp Capa nhé!"
      );
    }

    const feedbackId = crypto.randomUUID();
    const yyyyMm = new Date().toISOString().slice(0, 7);
    const attachments: StoredFeedbackAttachment[] = [];

    for (const item of preparedFiles) {
      const ext = mimeToExtension(item.mime);
      const storagePath = `${yyyyMm}/${feedbackId}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from(FEEDBACK_BUCKET)
        .upload(storagePath, item.bytes, {
          contentType: item.mime,
          upsert: false,
        });

      if (uploadError) {
        throw new AppError(
          500,
          "FEEDBACK_UPLOAD_FAILED",
          "Không thể tải ảnh đính kèm lên. Vui lòng thử lại."
        );
      }

      uploadedPaths.push(storagePath);
      attachments.push({
        path: storagePath,
        mimeType: item.mime,
        sizeBytes: item.bytes.byteLength,
        originalName: item.originalName,
      });
    }

    const { error: insertError } = await supabase.from("feedbacks").insert({
      id: feedbackId,
      ledger_id: session?.ledgerId ?? null,
      contact_email: fields.contactEmail,
      topic: fields.topic,
      message: fields.message,
      attachments,
      platform: fields.platform,
      app_version: fields.appVersion,
      status: "new",
      ip_hash: ipHash,
    });

    if (insertError) {
      throw new AppError(
        500,
        "FEEDBACK_SAVE_FAILED",
        "Không thể lưu góp ý lúc này. Vui lòng thử lại."
      );
    }

    return jsonOk({ id: feedbackId, status: "new" }, 201);
  } catch (err) {
    if (uploadedPaths.length > 0) {
      await supabase.storage.from(FEEDBACK_BUCKET).remove(uploadedPaths).catch(() => {});
    }
    return handleRouteError(err);
  }
}
