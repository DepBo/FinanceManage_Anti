import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { clearSessionCookie } from "@/lib/auth";
import {
  FEEDBACK_BUCKET,
  isFeedbackStatus,
  isFeedbackTopic,
  requireAdminSession,
  type FeedbackAdminItem,
  type FeedbackPlatform,
  type FeedbackStatus,
  type FeedbackTopic,
  type StoredFeedbackAttachment,
} from "@/lib/feedback";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

interface RawFeedbackRow {
  id: string;
  ledger_id: string | null;
  contact_email: string;
  topic: FeedbackTopic;
  message: string;
  attachments: StoredFeedbackAttachment[] | null;
  platform: FeedbackPlatform;
  app_version: string | null;
  status: FeedbackStatus;
  created_at: string;
  updated_at: string;
}

export async function GET(request: Request) {
  try {
    await requireAdminSession(request);
    const url = new URL(request.url);
    const statusParam = url.searchParams.get("status");
    const topicParam = url.searchParams.get("topic");
    const search = url.searchParams.get("q")?.trim() ?? "";

    const supabase = getSupabaseAdmin();
    let query = supabase
      .from("feedbacks")
      .select(
        "id, ledger_id, contact_email, topic, message, attachments, platform, app_version, status, created_at, updated_at"
      )
      .order("created_at", { ascending: false })
      .limit(100);

    if (statusParam && statusParam !== "all" && isFeedbackStatus(statusParam)) {
      query = query.eq("status", statusParam);
    }
    if (topicParam && topicParam !== "all" && isFeedbackTopic(topicParam)) {
      query = query.eq("topic", topicParam);
    }
    if (search.length > 0) {
      const safe = search.replace(/[%_,()]/g, " ").trim().slice(0, 80);
      if (safe) {
        query = query.or(`contact_email.ilike.%${safe}%,message.ilike.%${safe}%`);
      }
    }

    const { data, error } = await query;
    if (error) {
      throw new AppError(500, "FEEDBACK_LOAD_FAILED", "Không thể tải danh sách góp ý.");
    }

    const rows = (data ?? []) as RawFeedbackRow[];
    const allPaths: string[] = [];
    for (const row of rows) {
      for (const att of row.attachments ?? []) {
        if (att?.path) allPaths.push(att.path);
      }
    }

    const signedMap = new Map<string, string>();
    if (allPaths.length > 0) {
      const { data: signedList } = await supabase.storage
        .from(FEEDBACK_BUCKET)
        .createSignedUrls(allPaths, 3600);
      for (const entry of signedList ?? []) {
        if (entry.path && entry.signedUrl) {
          signedMap.set(entry.path, entry.signedUrl);
        }
      }
    }

    const items: FeedbackAdminItem[] = rows.map((row) => ({
      id: row.id,
      ledgerId: row.ledger_id,
      contactEmail: row.contact_email,
      topic: row.topic,
      message: row.message,
      attachments: (row.attachments ?? []).map((att) => ({
        ...att,
        signedUrl: signedMap.get(att.path) ?? null,
      })),
      platform: row.platform,
      appVersion: row.app_version,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    const res = jsonOk({ items });
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}
