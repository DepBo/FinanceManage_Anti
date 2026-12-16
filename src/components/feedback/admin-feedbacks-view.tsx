"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink, RefreshCw, Search, ShieldAlert } from "lucide-react";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { CapaMailMascot, FeedbackIcon } from "@/components/feedback/capa-feedback-art";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { apiFetch } from "@/lib/client-api";
import {
  FEEDBACK_STATUSES,
  FEEDBACK_TOPICS,
  type FeedbackAdminItem,
  type FeedbackStatus,
  type FeedbackTopic,
} from "@/lib/feedback";
import { formatApiErrorMessage } from "@/lib/i18n";

const STATUS_LABELS_VI: Record<FeedbackStatus, string> = {
  new: "Mới",
  in_progress: "Đang xử lý",
  resolved: "Đã xử lý",
  closed: "Đã đóng",
};

const STATUS_LABELS_EN: Record<FeedbackStatus, string> = {
  new: "New",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
};

const STATUS_TONE: Record<FeedbackStatus, string> = {
  new: "bg-[#FFF1BB] text-[#925500] border-[#D9A736]",
  in_progress: "bg-[#E2F2FF] text-[#205C8A] border-[#7AB5E6]",
  resolved: "bg-[#E3F5E6] text-[#1F603C] border-[#59A96A]",
  closed: "bg-island-sand text-island-bark-muted border-island-border",
};

const TOPIC_LABELS_VI: Record<FeedbackTopic, string> = {
  bug: "Báo lỗi tính năng",
  data: "Số liệu chưa đúng",
  feature: "Đề xuất tính năng",
  other: "Góp ý khác",
};

const TOPIC_LABELS_EN: Record<FeedbackTopic, string> = {
  bug: "Bug report",
  data: "Data issue",
  feature: "Feature idea",
  other: "Other",
};

export function AdminFeedbacksView() {
  const { me, loadingMe, locale } = useIslandApp();
  const isEn = locale === "en";

  const [statusFilter, setStatusFilter] = useState<FeedbackStatus | "all">("all");
  const [topicFilter, setTopicFilter] = useState<FeedbackTopic | "all">("all");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<FeedbackAdminItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const loadFeedbacks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== "all") qs.set("status", statusFilter);
      if (topicFilter !== "all") qs.set("topic", topicFilter);
      if (search.trim()) qs.set("q", search.trim());

      const data = await apiFetch<{ items: FeedbackAdminItem[] }>(
        `/api/v1/admin/feedbacks?${qs.toString()}`
      );
      setItems(data.items ?? []);
    } catch (err) {
      setError(
        formatApiErrorMessage(
          err,
          locale,
          isEn ? "Could not load feedback list." : "Không thể tải danh sách góp ý."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, topicFilter, search, locale, isEn]);

  useEffect(() => {
    if (loadingMe) return;
    if (!me?.ledger.isAdmin) {
      setLoading(false);
      return;
    }
    void loadFeedbacks();
  }, [loadingMe, me?.ledger.isAdmin, loadFeedbacks]);

  const handleStatusChange = async (id: string, nextStatus: FeedbackStatus) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/v1/admin/feedbacks/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: nextStatus } : item))
      );
    } catch (err) {
      setError(
        formatApiErrorMessage(
          err,
          locale,
          isEn ? "Could not update status." : "Không thể cập nhật trạng thái."
        )
      );
    } finally {
      setBusyId(null);
    }
  };

  if (loadingMe) {
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl items-center justify-center p-4">
        <IslandCard className="w-full text-center">
          <p className="font-display text-lg font-extrabold text-island-bark">
            {isEn ? "Checking admin access..." : "Đang kiểm tra quyền quản trị..."}
          </p>
        </IslandCard>
      </main>
    );
  }

  if (!me || !me.ledger.isAdmin) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center p-4">
        <IslandCard className="w-full space-y-3 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-island-coral" />
          <h1 className="font-display text-xl font-extrabold text-island-bark">
            {isEn ? "Admin access required" : "Khu vực dành riêng cho Quản trị viên"}
          </h1>
          <p className="text-sm font-semibold text-island-bark-muted">
            {isEn
              ? "Sign in with an email listed in ADMIN_EMAILS to manage feedback."
              : "Vui lòng đăng nhập bằng email được khai báo trong ADMIN_EMAILS để xem góp ý."}
          </p>
          <div className="pt-1">
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 rounded-full border-2 border-island-border bg-island-sand px-4 py-2 text-xs font-extrabold text-island-bark hover:brightness-95"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{isEn ? "Back to ledger" : "Quay lại sổ"}</span>
            </Link>
          </div>
        </IslandCard>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl space-y-4 px-4 py-6 pb-16">
      <IslandCard padding="md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CapaMailMascot className="h-14 w-16 -rotate-3" />
            <div>
              <h1 className="font-display text-2xl font-extrabold text-island-bark">
                {isEn ? "Feedback Inbox" : "Quản lý góp ý Đảo Capa"}
              </h1>
              <p className="text-xs font-bold text-island-bark-muted">
                {isEn
                  ? `${items.length} feedback item(s)`
                  : `Đang hiển thị ${items.length} thư góp ý`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/settings"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border-2 border-island-border bg-island-sand px-3.5 text-xs font-extrabold text-island-bark hover:brightness-95"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{isEn ? "Back" : "Về Thiết bị"}</span>
            </Link>
            <IslandButton variant="leaf" size="sm" onClick={() => void loadFeedbacks()}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              <span>{isEn ? "Refresh" : "Làm mới"}</span>
            </IslandButton>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-4 space-y-2.5 border-t border-island-border pt-3.5">
          <div className="flex flex-wrap gap-1.5">
            {(["all", ...FEEDBACK_STATUSES] as const).map((st) => {
              const active = statusFilter === st;
              const label =
                st === "all"
                  ? isEn
                    ? "All statuses"
                    : "Tất cả trạng thái"
                  : isEn
                    ? STATUS_LABELS_EN[st]
                    : STATUS_LABELS_VI[st];
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`cursor-pointer rounded-full border-2 px-3 py-1 text-xs font-extrabold transition-colors ${
                    active
                      ? "border-island-leaf-deep bg-island-leaf text-white"
                      : "border-island-border bg-island-sand text-island-bark-muted hover:text-island-bark"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value as FeedbackTopic | "all")}
              className="h-9 cursor-pointer rounded-full border-2 border-island-border bg-island-card px-3 text-xs font-extrabold text-island-bark outline-none"
            >
              <option value="all">{isEn ? "All topics" : "Tất cả loại góp ý"}</option>
              {FEEDBACK_TOPICS.map((tp) => (
                <option key={tp} value={tp}>
                  {isEn ? TOPIC_LABELS_EN[tp] : TOPIC_LABELS_VI[tp]}
                </option>
              ))}
            </select>

            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-island-bark-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  isEn ? "Search email or content..." : "Tìm theo email hoặc nội dung..."
                }
                className="h-9 w-full rounded-full border-2 border-island-border bg-island-card pl-8 pr-3 text-xs font-bold text-island-bark outline-none focus:border-island-leaf"
              />
            </div>
          </div>
        </div>
      </IslandCard>

      {error ? (
        <IslandCard variant="honey" padding="sm">
          <p className="text-sm font-extrabold text-island-coral">{error}</p>
        </IslandCard>
      ) : null}

      {loading ? (
        <IslandCard className="text-center">
          <p className="text-sm font-bold text-island-bark-muted">
            {isEn ? "Loading feedback..." : "Đang tải danh sách góp ý..."}
          </p>
        </IslandCard>
      ) : items.length === 0 ? (
        <IslandCard className="text-center">
          <p className="font-display text-lg font-extrabold text-island-bark">
            {isEn ? "No feedback entries match" : "Chưa có góp ý nào khớp bộ lọc"}
          </p>
        </IslandCard>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <IslandCard key={item.id} padding="md" className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-black ${STATUS_TONE[item.status]}`}
                    >
                      {isEn ? STATUS_LABELS_EN[item.status] : STATUS_LABELS_VI[item.status]}
                    </span>
                    <span className="rounded-full border border-island-border bg-island-sand px-2.5 py-0.5 text-[11px] font-extrabold text-island-bark">
                      {isEn ? TOPIC_LABELS_EN[item.topic] : TOPIC_LABELS_VI[item.topic]}
                    </span>
                    <span className="rounded-full bg-island-sand/70 px-2 py-0.5 text-[11px] font-bold uppercase text-island-bark-muted">
                      {item.platform}
                      {item.appVersion ? ` • v${item.appVersion}` : ""}
                    </span>
                  </div>
                  <p className="text-sm font-black text-island-bark">{item.contactEmail}</p>
                </div>
                <time className="text-xs font-bold text-island-bark-muted">
                  {new Date(item.createdAt).toLocaleString(isEn ? "en-US" : "vi-VN")}
                </time>
              </div>

              <p className="whitespace-pre-wrap rounded-2xl border border-island-border bg-island-sand/45 p-3.5 text-sm font-bold leading-relaxed text-island-bark">
                {item.message}
              </p>

              {item.attachments.length > 0 ? (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {item.attachments.map((att, idx) =>
                    att.signedUrl ? (
                      <button
                        key={att.path}
                        type="button"
                        onClick={() => setLightboxUrl(att.signedUrl)}
                        className="group relative aspect-[1.46] cursor-pointer overflow-hidden rounded-xl border-2 border-island-border bg-island-sand"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={att.signedUrl}
                          alt={att.originalName || `Attachment ${idx + 1}`}
                          className="h-full w-full object-cover transition-transform group-hover:scale-105"
                        />
                        <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-bold text-white">
                          <ExternalLink className="h-2.5 w-2.5" />
                          {Math.max(1, Math.round(att.sizeBytes / 1024))} KB
                        </span>
                      </button>
                    ) : null
                  )}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-island-border/70 pt-2.5">
                <span className="text-[11.5px] font-bold text-island-bark-muted">
                  {isEn ? "Update status:" : "Cập nhật trạng thái:"}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {FEEDBACK_STATUSES.map((st) => {
                    const active = item.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={busyId === item.id || active}
                        onClick={() => void handleStatusChange(item.id, st)}
                        className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-extrabold transition-colors disabled:cursor-default ${
                          active
                            ? "border-island-leaf-deep bg-island-leaf text-white"
                            : "border-island-border bg-island-card text-island-bark hover:bg-island-sand"
                        }`}
                      >
                        {isEn ? STATUS_LABELS_EN[st] : STATUS_LABELS_VI[st]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </IslandCard>
          ))}
        </div>
      )}

      {/* Lightbox for full image inspection */}
      {lightboxUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4"
        >
          <div className="relative max-h-[90dvh] max-w-4xl">
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Close preview"
              className="absolute -right-2 -top-2 grid h-9 w-9 cursor-pointer place-items-center rounded-full border-2 border-[#462D20] bg-[#FFFDF6] text-[#462D20]"
            >
              <FeedbackIcon name="x" className="h-5 w-5" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxUrl}
              alt="Feedback attachment"
              className="max-h-[88dvh] max-w-full rounded-2xl border-2 border-white/25 object-contain"
            />
          </div>
        </div>
      ) : null}
    </main>
  );
}
