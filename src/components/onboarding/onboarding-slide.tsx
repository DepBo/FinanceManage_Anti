"use client";

import type { WeekStartDay } from "@/lib/dates";
import type { Locale } from "@/lib/i18n";
import { OnboardingIllustration } from "@/components/onboarding/onboarding-illustration";
import type { OnboardingSlideConfig } from "@/components/onboarding/onboarding-steps";

export function OnboardingSlide({
  slides,
  page,
  adjacent,
  weekStartDay,
  locale,
  dark,
}: {
  slides: OnboardingSlideConfig[];
  page: number;
  adjacent: boolean;
  weekStartDay: WeekStartDay;
  locale: Locale;
  dark: boolean;
}) {
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      style={{ transform: `translate3d(${-page * 100}%, 0, 0)` }}
      className={`grid grid-flow-col auto-cols-[100%] touch-pan-y select-none motion-safe:will-change-transform ${
        adjacent ? "motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out" : ""
      }`}
    >
      {/* One track keeps the tallest page height. Jump directly when skipping multiple pages. */}
      {slides.map((slide, index) => (
        <div
          key={slide.id}
          aria-hidden={index !== page}
          className="min-w-0"
        >
          <OnboardingIllustration
            slide={slide}
            weekStartDay={weekStartDay}
            locale={locale}
            dark={dark}
          />
          <div className="min-h-[146px] px-6 pb-2 pt-5 text-center sm:min-h-[140px] sm:px-8">
            <h2
              id={index === page ? "capa-guide-heading" : undefined}
              tabIndex={-1}
              className="font-display text-[23px] font-black leading-tight tracking-tight text-island-bark outline-none sm:text-[25px]"
            >
              {slide.title}
            </h2>
            <p className="mt-2 text-[14.5px] font-bold leading-relaxed text-island-bark-muted sm:text-[15px]">
              {slide.description}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
