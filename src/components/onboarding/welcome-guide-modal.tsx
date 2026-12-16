"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  PiggyBank,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
  Zap,
} from "lucide-react";
import { IslandButton } from "@/components/ui/island-button";
import { SewingCloseButton } from "@/components/ui/sewing-close-button";
import { useIslandApp } from "@/components/providers/island-app-provider";
import type { Locale } from "@/lib/i18n";

export function getWelcomeGuideStorageKey(ledgerId: string): string {
  return `capa_welcome_guide_seen_${ledgerId}`;
}

interface GuideStepContent {
  id: string;
  badge: string;
  title: string;
  description: string;
  tips: string[];
}

function getGuideSteps(locale: Locale, displayName: string): GuideStepContent[] {
  if (locale === "en") {
    return [
      {
        id: "weekly",
        badge: "Step 1 • Weekly Ledger",
        title: `Welcome to the island, ${displayName}!`,
        description:
          "Start each week by setting your starting balance, then log expenses or extra income in seconds.",
        tips: [
          "Use Quick Presets to log daily habits (coffee, parking, fuel) in 1 tap.",
          "Your remaining balance & daily safe pace update automatically.",
        ],
      },
      {
        id: "bills",
        badge: "Step 2 • Fixed Bills",
        title: "Never forget recurring monthly bills",
        description:
          "Add rent, Wi-Fi, or utilities once — Capa automatically reminds you each month.",
        tips: [
          "Tap Paid to log the bill straight into your weekly ledger.",
          "You can skip a month or pause a bill anytime without losing past history.",
        ],
      },
      {
        id: "savings",
        badge: "Step 3 • Piggy Bank Goals",
        title: "Save toward dreams with your piggy bank",
        description:
          "Create savings goals (like a trip or new gadget) or drop spare change into your general piggy bank.",
        tips: [
          "Select the Piggy Bank category while logging an expense to deposit directly.",
          "Track live progress right from the side rail on every page.",
        ],
      },
      {
        id: "reports",
        badge: "Step 4 • Reports & Capa Island",
        title: "See your cashflow grow with Capa",
        description:
          "Compare monthly trends with the 4-week bamboo chart and baked pie breakdown.",
        tips: [
          "Tap the Eye button on any category bar to jump straight to those entries.",
          "Your island scenery and Capa mascot react gently to your spending pace.",
        ],
      },
    ];
  }

  return [
    {
      id: "weekly",
      badge: "Bước 1 • Sổ tuần",
      title: `Chào mừng ${displayName} đến Đảo Capa!`,
      description:
        "Đầu mỗi tuần bạn nhập số tiền đầu tuần, rồi ghi nhanh chi tiêu hoặc nhận thêm tiền chỉ trong vài giây.",
      tips: [
        "Dùng Chi tiêu nhanh để ghi các khoản quen thuộc (gửi xe, cà phê, xăng) chỉ 1 chạm.",
        "Số dư còn lại và định mức chi an toàn mỗi ngày tự động cập nhật theo thời gian thực.",
      ],
    },
    {
      id: "bills",
      badge: "Bước 2 • Khoản cố định",
      title: "Không lo quên tiền nhà, Wifi hàng tháng",
      description:
        "Tạo 1 lần cho các hóa đơn lặp lại mỗi tháng — đến kỳ sổ sẽ tự nhắc bạn đánh dấu.",
      tips: [
        "Bấm Đã trả là hệ thống tự động trừ tiền và ghi vào Sổ tuần.",
        "Có thể Bỏ qua tháng này hoặc Ngưng lặp bất cứ lúc nào mà vẫn giữ lịch sử cũ.",
      ],
    },
    {
      id: "savings",
      badge: "Bước 3 • Heo đất mục tiêu",
      title: "Nuôi heo đất cho những dự định riêng",
      description:
        "Tạo nhiều mục tiêu tiết kiệm (du lịch, mua đồ mới...) hoặc bỏ heo chung không cần mục tiêu.",
      tips: [
        "Chọn danh mục Heo đất ngay lúc Ghi chi tiêu để bỏ tiền trực tiếp vào mục tiêu.",
        "Theo dõi tiến trình heo đất ngay ở thanh bên dù bạn đang ở bất kỳ trang nào.",
      ],
    },
    {
      id: "reports",
      badge: "Bước 4 • Thống kê & Đảo Capa",
      title: "Nhìn dòng tiền rõ ràng cùng linh vật Capa",
      description:
        "Theo dõi thu chi bằng biểu đồ cây trúc tươi/héo (7 ngày & 4 tuần tháng) và biểu đồ bánh.",
      tips: [
        "Bấm biểu tượng con mắt trên từng hạng mục để nhảy thẳng sang danh sách giao dịch.",
        "Hòn đảo và bé Capa sẽ đổi sắc, trò chuyện cùng bạn theo nhịp chi tiêu mỗi ngày.",
      ],
    },
  ];
}

function GuideIllustration({ stepId, locale }: { stepId: string; locale: Locale }) {
  if (stepId === "weekly") {
    return (
      <div className="rounded-[20px] border-2 border-island-border bg-island-sand/75 p-4">
        <div className="rounded-2xl border-2 border-island-border bg-island-card p-3 shadow-[0_3px_0_var(--island-border)]">
          <div className="flex items-center justify-between text-[11px] font-bold text-island-bark-muted">
            <span className="inline-flex items-center gap-1">
              <Wallet className="h-3.5 w-3.5 text-island-leaf" />
              {locale === "en" ? "Remaining weekly balance" : "Số dư còn lại trong tuần"}
            </span>
            <span className="rounded-full bg-island-leaf-soft px-2 py-0.5 text-[10px] font-extrabold text-island-leaf">
              {locale === "en" ? "This week" : "Tuần này"}
            </span>
          </div>
          <p className="tabular-money mt-1 font-display text-2xl font-extrabold text-island-bark">
            1.450.000đ
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div className="flex items-center justify-center gap-1.5 rounded-full bg-island-honey px-2.5 py-1.5 text-xs font-extrabold text-island-bark shadow-[0_2px_0_var(--island-honey-deep)]">
              <TrendingDown className="h-3.5 w-3.5" />
              <span>{locale === "en" ? "Add Expense" : "Ghi chi tiêu"}</span>
            </div>
            <div className="flex items-center justify-center gap-1.5 rounded-full bg-island-leaf px-2.5 py-1.5 text-xs font-extrabold text-white shadow-[0_2px_0_var(--island-leaf-deep)]">
              <TrendingUp className="h-3.5 w-3.5" />
              <span>{locale === "en" ? "Add Income" : "Nhận thêm tiền"}</span>
            </div>
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-island-bark-muted">
            <Zap className="h-3.5 w-3.5 text-island-honey-ink" />
            {locale === "en" ? "Quick:" : "Nhanh:"}
          </span>
          <span className="rounded-full border border-island-border bg-island-card px-2.5 py-0.5 text-[11px] font-bold text-island-bark">
            {locale === "en" ? "Parking" : "Gửi xe"} <strong className="text-island-coral">-4k</strong>
          </span>
          <span className="rounded-full border border-island-border bg-island-card px-2.5 py-0.5 text-[11px] font-bold text-island-bark">
            {locale === "en" ? "Coffee" : "Cà phê"} <strong className="text-island-coral">-25k</strong>
          </span>
        </div>
      </div>
    );
  }

  if (stepId === "bills") {
    return (
      <div className="rounded-[20px] border-2 border-island-border bg-island-sand/75 p-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-island-border bg-island-card px-3 py-2.5 shadow-[0_2px_0_var(--island-border)]">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-island-leaf-soft text-island-leaf">
                <CalendarClock className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-island-bark">
                  {locale === "en" ? "Apartment Rent" : "Tiền nhà"}
                </p>
                <p className="tabular-money text-[11px] font-bold text-island-bark-muted">3.500.000đ</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-island-leaf-soft px-2.5 py-1 text-[11px] font-extrabold text-island-leaf">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {locale === "en" ? "Paid" : "Đã trả"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-island-border bg-island-card px-3 py-2.5 shadow-[0_2px_0_var(--island-border)]">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-island-honey-soft text-island-honey-ink">
                <CalendarClock className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-island-bark">Wifi &amp; Internet</p>
                <p className="tabular-money text-[11px] font-bold text-island-bark-muted">215.000đ</p>
              </div>
            </div>
            <span className="rounded-full bg-island-leaf px-2.5 py-1 text-[11px] font-extrabold text-white shadow-[0_2px_0_var(--island-leaf-deep)]">
              {locale === "en" ? "Mark paid" : "Đánh dấu trả"}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (stepId === "savings") {
    return (
      <div className="rounded-[20px] border-2 border-island-border bg-island-sand/75 p-4">
        <div className="rounded-2xl border-2 border-island-border bg-island-card p-3.5 shadow-[0_3px_0_var(--island-border)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-island-honey text-island-bark shadow-[0_2px_0_var(--island-honey-deep)]">
                <PiggyBank className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-island-bark">
                  {locale === "en" ? "Vung Tau Trip" : "Du lịch Vũng Tàu"}
                </p>
                <p className="tabular-money text-[11px] font-bold text-island-bark-muted">
                  1.200.000đ / 2.000.000đ
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-island-border bg-island-honey-soft px-2.5 py-1 text-[11px] font-extrabold text-island-bark">
              <Coins className="h-3.5 w-3.5 text-island-honey-ink" />
              {locale === "en" ? "Deposit" : "Bỏ thêm"}
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-island-sand">
              <div className="h-full w-3/5 rounded-full bg-island-leaf" />
            </div>
            <span className="tabular-money text-xs font-extrabold text-island-leaf">60%</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[20px] border-2 border-island-border bg-island-sand/75 p-4">
      <div className="rounded-2xl border-2 border-island-border bg-island-card p-3 shadow-[0_3px_0_var(--island-border)]">
        <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold text-island-bark">
          <span className="inline-flex items-center gap-1.5">
            <BarChart3 className="h-3.5 w-3.5 text-island-leaf" />
            {locale === "en" ? "4-Week Bamboo Cashflow" : "Biểu đồ cây trúc 4 tuần"}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-island-honey-soft px-2 py-0.5 text-[10px] text-island-honey-ink">
            <Sparkles className="h-3 w-3" />
            Capa Island
          </span>
        </div>
        <svg viewBox="0 0 240 84" className="h-[84px] w-full" aria-hidden="true">
          <line x1="12" y1="66" x2="228" y2="66" stroke="var(--island-border)" strokeWidth="2" />
          <line x1="12" y1="40" x2="228" y2="40" stroke="var(--island-coral)" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.75" />
          {/* Week 1 */}
          <rect x="34" y="34" width="8" height="32" rx="3" fill="#C99B42" stroke="#5E4117" strokeWidth="1.2" />
          <rect x="46" y="18" width="8" height="48" rx="3" fill="#4FB058" stroke="#22572B" strokeWidth="1.2" />
          {/* Week 2 */}
          <rect x="90" y="22" width="8" height="44" rx="3" fill="#C99B42" stroke="#5E4117" strokeWidth="1.2" />
          <rect x="102" y="30" width="8" height="36" rx="3" fill="#4FB058" stroke="#22572B" strokeWidth="1.2" />
          {/* Week 3 */}
          <rect x="146" y="42" width="8" height="24" rx="3" fill="#C99B42" stroke="#5E4117" strokeWidth="1.2" />
          <rect x="158" y="16" width="8" height="50" rx="3" fill="#4FB058" stroke="#22572B" strokeWidth="1.2" />
          {/* Week 4 */}
          <rect x="202" y="28" width="8" height="38" rx="3" fill="#C99B42" stroke="#5E4117" strokeWidth="1.2" />
          <text x="44" y="79" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--island-bark-muted)">T1</text>
          <text x="100" y="79" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--island-bark-muted)">T2</text>
          <text x="156" y="79" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--island-bark-muted)">T3</text>
          <text x="206" y="79" textAnchor="middle" fontSize="9" fontWeight="800" fill="var(--island-bark-muted)">T4</text>
        </svg>
      </div>
    </div>
  );
}

export function WelcomeGuideModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { me, locale, registerOpenModal } = useIslandApp();
  const [stepIndex, setStepIndex] = useState(0);

  const displayName = me?.ledger.displayName?.trim() || (locale === "en" ? "friend" : "bạn");
  const steps = getGuideSteps(locale, displayName);
  const current = steps[stepIndex] ?? steps[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  useEffect(() => {
    if (!open) return;
    setStepIndex(0);
    return registerOpenModal();
  }, [open, registerOpenModal]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowRight") {
        setStepIndex((i) => Math.min(steps.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        setStepIndex((i) => Math.max(0, i - 1));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, steps.length]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="island-card-surface w-full max-w-md overflow-hidden p-5 sm:p-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-island-border bg-island-sand px-3 py-1 text-xs font-extrabold text-island-bark">
            <BookOpen className="h-3.5 w-3.5 text-island-leaf" />
            {current.badge}
          </span>
          <SewingCloseButton
            onClick={onClose}
            ariaLabel={locale === "en" ? "Close guide" : "Đóng hướng dẫn"}
            size={36}
          />
        </div>

        {/* Visual */}
        <div className="mt-4">
          <GuideIllustration stepId={current.id} locale={locale} />
        </div>

        {/* Copy */}
        <div className="mt-4">
          <h2
            id="welcome-guide-title"
            className="font-display text-xl font-extrabold leading-snug text-island-bark"
          >
            {current.title}
          </h2>
          <p className="mt-1.5 text-sm font-semibold leading-relaxed text-island-bark-muted">
            {current.description}
          </p>
          <ul className="mt-3 space-y-1.5">
            {current.tips.map((tip, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 rounded-xl bg-island-sand/60 px-3 py-2 text-xs font-bold leading-relaxed text-island-bark"
              >
                <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-island-leaf" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Progress Dots */}
        <div className="mt-5 flex items-center justify-center gap-2">
          {steps.map((s, idx) => {
            const active = idx === stepIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIndex(idx)}
                aria-label={`${locale === "en" ? "Page" : "Trang"} ${idx + 1}`}
                aria-current={active ? "step" : undefined}
                className={`h-2.5 cursor-pointer rounded-full transition-all ${
                  active
                    ? "w-7 bg-island-leaf"
                    : "w-2.5 bg-island-border hover:bg-island-bark-muted"
                }`}
              />
            );
          })}
        </div>

        {/* Footer Controls */}
        <div className="mt-5 flex items-center justify-between gap-2">
          {isFirst ? (
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-full px-3 py-2 text-xs font-extrabold text-island-bark-muted hover:bg-island-sand hover:text-island-bark"
            >
              {locale === "en" ? "Skip" : "Bỏ qua"}
            </button>
          ) : (
            <IslandButton
              variant="sand"
              size="sm"
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              <span>{locale === "en" ? "Back" : "Quay lại"}</span>
            </IslandButton>
          )}

          {isLast ? (
            <IslandButton variant="leaf" size="sm" onClick={onClose}>
              <span>{locale === "en" ? "Start using ledger" : "Bắt đầu dùng sổ"}</span>
            </IslandButton>
          ) : (
            <IslandButton
              variant="leaf"
              size="sm"
              onClick={() => setStepIndex((i) => Math.min(steps.length - 1, i + 1))}
            >
              <span>{locale === "en" ? "Next" : "Tiếp theo"}</span>
              <ChevronRight className="h-4 w-4" />
            </IslandButton>
          )}
        </div>
      </div>
    </div>
  );
}
