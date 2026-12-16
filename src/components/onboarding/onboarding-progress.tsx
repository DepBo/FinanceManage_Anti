"use client";

import type { Locale } from "@/lib/i18n";

export function OnboardingProgressHeader({
  current,
  total,
  hideSkip,
  locale,
  onSkip,
}: {
  current: number;
  total: number;
  hideSkip: boolean;
  locale: Locale;
  onSkip: () => void;
}) {
  return (
    <div className="flex items-center justify-between px-6 pb-2.5 pt-4 text-sm font-black">
      <span className="text-island-leaf-deep dark:text-island-leaf">
        {locale === "en" ? "Guide" : "Hướng dẫn"} &nbsp;·&nbsp; {current + 1} / {total}
      </span>
      <button
        type="button"
        onClick={onSkip}
        style={{ visibility: hideSkip ? "hidden" : "visible" }}
        className="cursor-pointer rounded-xl px-2.5 py-1 text-sm font-extrabold text-island-bark-muted transition-colors hover:bg-island-sand hover:text-island-bark"
      >
        {locale === "en" ? "Skip" : "Bỏ qua"}
      </button>
    </div>
  );
}

export function OnboardingProgressDots({
  current,
  total,
  locale,
  onSelect,
}: {
  current: number;
  total: number;
  locale: Locale;
  onSelect: (index: number) => void;
}) {
  return (
    <div className="flex items-center justify-center gap-0.5 py-1">
      {Array.from({ length: total }, (_, idx) => {
        const active = idx === current;
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onSelect(idx)}
            aria-label={`${locale === "en" ? "Page" : "Trang"} ${idx + 1}`}
            aria-current={active ? "step" : undefined}
            className="cursor-pointer rounded-full px-1.5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf"
          >
            <span
              className={`block h-[9px] rounded-full transition-all duration-200 ${
                active
                  ? "w-[25px] bg-island-leaf"
                  : "w-[9px] bg-island-border hover:bg-island-bark-muted"
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
