"use client";

import { memo } from "react";
import {
  CheckCircle2,
  Coins,
  Eye,
  FileSpreadsheet,
  Moon,
  PiggyBank,
  Smartphone,
  Sparkles,
  Tags,
  Zap,
} from "lucide-react";
import type { WeekStartDay } from "@/lib/dates";
import type { Locale } from "@/lib/i18n";
import {
  getRotatedWeekShortLabels,
  type OnboardingSlideConfig,
} from "@/components/onboarding/onboarding-steps";

const MiniCapaBadge = memo(function MiniCapaBadge({ mood }: { mood: OnboardingSlideConfig["id"] }) {
  const wink = mood === "record" || mood === "ready";
  const happy = mood === "piggy" || mood === "ready";

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -bottom-2.5 -right-2.5 flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[#593B2A] bg-[#FFFDF5] shadow-[0_3px_0_#593B2A] dark:border-island-border dark:bg-island-card dark:shadow-[0_3px_0_var(--island-border)]"
    >
      <svg viewBox="0 0 66 56" className="h-7 w-8">
        <g stroke="#492d1d" strokeWidth="3.6" strokeLinejoin="round">
          <path
            d="M34 17Q17 18 17 4Q29 3 33 11Q36 1 50 3Q50 15 34 17Z"
            fill="#94de59"
          />
          <circle cx="13" cy="23" r="7.5" fill="#e38143" />
          <circle cx="53" cy="23" r="7.5" fill="#e38143" />
          <path d="M4 39C4 7 61 6 62 39C62 58 4 58 4 39Z" fill="#ffb16d" />
        </g>
        <ellipse cx="15" cy="39" rx="4.5" ry="2.6" fill="#ff8261" opacity="0.7" />
        <ellipse cx="51" cy="39" rx="4.5" ry="2.6" fill="#ff8261" opacity="0.7" />
        <g fill="#41281b">
          {happy ? (
            <>
              <path
                d="M15 34 Q19 30 23 34"
                fill="none"
                stroke="#41281b"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M43 34 Q47 30 51 34"
                fill="none"
                stroke="#41281b"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </>
          ) : wink ? (
            <>
              <circle cx="19" cy="34" r="3" />
              <path
                d="M43 34 Q47 31 51 34"
                fill="none"
                stroke="#41281b"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </>
          ) : (
            <>
              <circle cx="19" cy="34" r="3" />
              <circle cx="47" cy="34" r="3" />
            </>
          )}
        </g>
        <path
          d="M30 36L33 38L36 36M33 38V42Q28 46 26 42M33 42Q38 46 40 42"
          stroke="#492d1d"
          strokeWidth="2.8"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
});

export const OnboardingIllustration = memo(function OnboardingIllustration({
  slide,
  weekStartDay,
  locale,
  dark,
}: {
  slide: OnboardingSlideConfig;
  weekStartDay: WeekStartDay;
  locale: Locale;
  dark: boolean;
}) {
  const bgTint = dark ? slide.tintDark : slide.tintLight;
  const dotColor = dark ? slide.dotColorDark : slide.dotColorLight;
  const dayLabels = getRotatedWeekShortLabels(weekStartDay, locale);
  const sampleBars = [
    { chi: 26, thu: 48 },
    { chi: 42, thu: 0 },
    { chi: 22, thu: 36 },
    { chi: 58, thu: 0 },
    { chi: 30, thu: 42 },
    { chi: 44, thu: 0 },
    { chi: 20, thu: 30 },
  ];

  return (
    <div
      className="relative mx-4 flex min-h-[196px] items-center justify-center rounded-[23px] px-3 py-5 sm:mx-[22px] sm:min-h-[208px]"
      style={{
        backgroundColor: bgTint,
        backgroundImage: `radial-gradient(${dotColor} 1.6px, transparent 1.6px)`,
        backgroundSize: "18px 18px",
      }}
    >
      <div className="relative w-full max-w-[294px] -rotate-2 rounded-[20px] border-2 border-[#593B2A] bg-island-card px-[18px] pb-8 pt-4 text-left shadow-[0_5px_0_#593B2A] dark:border-island-border dark:shadow-[0_5px_0_var(--island-border)]">
        {slide.id === "overview" ? (
          <div>
            <div className="flex items-center justify-between text-xs font-extrabold text-island-bark-muted">
              <span>{locale === "en" ? "Remaining balance" : "Số dư còn lại"}</span>
              <span className="rounded-full bg-island-leaf-soft px-2 py-0.5 text-[10.5px] text-island-leaf">
                {locale === "en" ? "Starting set" : "Đầu tuần"}
              </span>
            </div>
            <strong className="tabular-money mt-0.5 block font-display text-[26px] font-black leading-tight text-island-bark">
              2.450.000đ
            </strong>
            <div className="mt-2.5 flex items-center justify-between text-[13px] font-bold text-island-bark-muted">
              <span>{locale === "en" ? "Income" : "Thu thêm"}</span>
              <em className="tabular-money font-black not-italic text-island-leaf">
                +3.000.000đ
              </em>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[13px] font-bold text-island-bark-muted">
              <span>{locale === "en" ? "Spent" : "Đã chi"}</span>
              <em className="tabular-money font-black not-italic text-island-coral">
                −550.000đ
              </em>
            </div>
          </div>
        ) : null}

        {slide.id === "record" ? (
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-[10px] bg-island-honey-soft px-2.5 py-1 text-xs font-black text-island-honey-ink">
                {locale === "en" ? "Add Expense" : "Ghi chi tiêu"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-[10px] border border-island-border bg-island-sand px-2 py-0.5 text-[11px] font-extrabold text-island-bark">
                <Tags className="h-3 w-3 text-island-leaf" />
                {locale === "en" ? "Categories" : "Danh mục"}
              </span>
            </div>
            <strong className="tabular-money mt-2 block font-display text-[26px] font-black leading-tight text-island-bark">
              35.000đ
            </strong>
            <div className="mt-2 flex items-center justify-between border-t border-dashed border-island-border pt-2 text-[13px] font-bold">
              <span className="text-island-bark-muted">
                {locale === "en" ? "Morning coffee" : "Cà phê sáng"}
              </span>
              <span className="font-black text-island-leaf">
                {locale === "en" ? "Food & Drink" : "Ăn uống"}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[11px] font-extrabold text-island-bark-muted">
              <Zap className="h-3 w-3 text-island-honey-ink" />
              <span className="rounded-full border border-island-border bg-island-sand px-2 py-0.5 text-island-bark">
                {locale === "en" ? "Parking -4k" : "Gửi xe -4k"}
              </span>
              <span className="rounded-full border border-island-border bg-island-sand px-2 py-0.5 text-island-bark">
                {locale === "en" ? "Coffee -25k" : "Cà phê -25k"}
              </span>
            </div>
          </div>
        ) : null}

        {slide.id === "piggy" ? (
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-island-honey text-island-bark shadow-[0_2px_0_var(--island-honey-deep)]">
                  <PiggyBank className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[13px] font-black text-island-bark">
                    {locale === "en" ? "Vung Tau Trip" : "Du lịch Vũng Tàu"}
                  </p>
                  <p className="tabular-money text-[11px] font-bold text-island-bark-muted">
                    1.200.000đ / 2.000.000đ
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-island-border bg-island-honey-soft px-2 py-0.5 text-[11px] font-black text-island-bark">
                <Coins className="h-3 w-3 text-island-honey-ink" />
                {locale === "en" ? "Add" : "Bỏ thêm"}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-island-sand">
                <div className="h-full w-3/5 rounded-full bg-island-leaf" />
              </div>
              <span className="tabular-money text-xs font-black text-island-leaf">60%</span>
            </div>
          </div>
        ) : null}

        {slide.id === "bills" ? (
          <div>
            <p className="text-xs font-black text-island-bark">
              {locale === "en" ? "Monthly fixed bills" : "Khoản cố định trong tháng"}
            </p>
            <div className="mt-2 flex items-center justify-between border-t border-dashed border-island-border pt-2 text-[13px]">
              <span className="font-bold text-island-bark-muted">
                {locale === "en" ? "Rent" : "Tiền nhà"}
              </span>
              <span className="inline-flex items-center gap-1 font-black text-island-leaf">
                <CheckCircle2 className="h-3.5 w-3.5" />
                3.500.000đ
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-dashed border-island-border pt-2 text-[13px]">
              <div>
                <p className="font-bold text-island-bark">Wifi &amp; Internet</p>
                <p className="tabular-money text-[11px] font-bold text-island-bark-muted">
                  215.000đ
                </p>
              </div>
              <span className="rounded-[10px] bg-island-leaf-soft px-2.5 py-1 text-[11.5px] font-black text-island-leaf">
                {locale === "en" ? "Mark paid" : "Đã trả"}
              </span>
            </div>
          </div>
        ) : null}

        {slide.id === "reports" ? (
          <div>
            <div className="flex items-center justify-between text-xs font-black text-island-bark">
              <span>{locale === "en" ? "Bamboo cashflow" : "Cây trúc thu chi"}</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-island-bark-muted">
                <Eye className="h-3 w-3 text-island-leaf" />
                {locale === "en" ? "Inspect" : "Xem chi tiết"}
              </span>
            </div>
            <div className="mt-2.5 flex items-end justify-between gap-1.5">
              {sampleBars.map((bar, i) => (
                <div key={i} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex h-[62px] items-end gap-[2px]">
                    <span
                      className="block w-[7px] rounded-t-[4px] border border-[#6E4D19]/60 bg-[#D7A64B]"
                      style={{ height: `${bar.chi}px` }}
                    />
                    {bar.thu > 0 ? (
                      <span
                        className="block w-[7px] rounded-t-[4px] border border-[#23592C]/60 bg-[#4FB058]"
                        style={{ height: `${bar.thu}px` }}
                      />
                    ) : null}
                  </div>
                  <span className="text-[10.5px] font-extrabold text-island-bark-muted">
                    {dayLabels[i]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {slide.id === "ready" ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-black text-island-leaf">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{locale === "en" ? "Island perks included" : "Tiện ích có sẵn trên đảo"}</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5 text-[12.5px] font-extrabold text-island-bark">
              <div className="flex items-center gap-2 rounded-xl bg-island-sand/75 px-2.5 py-1.5">
                <Moon className="h-3.5 w-3.5 text-island-honey-ink" />
                <span>{locale === "en" ? "Day & Night Island theme" : "Đảo Sáng / Đảo Đêm dịu mắt"}</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-island-sand/75 px-2.5 py-1.5">
                <Smartphone className="h-3.5 w-3.5 text-island-leaf" />
                <span>{locale === "en" ? "Synced across Web & Mobile" : "Đồng bộ mượt Web & App"}</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-island-sand/75 px-2.5 py-1.5">
                <FileSpreadsheet className="h-3.5 w-3.5 text-island-sky-deep" />
                <span>{locale === "en" ? "Excel / CSV / JSON backup" : "Xuất sao lưu Excel / CSV / JSON"}</span>
              </div>
            </div>
          </div>
        ) : null}

        <MiniCapaBadge mood={slide.id} />
      </div>
    </div>
  );
});
