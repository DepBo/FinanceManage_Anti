"use client";

import { useLayoutEffect, useRef } from "react";
import type { WeekStartDay } from "@/lib/dates";
import type { Locale } from "@/lib/i18n";
import { OnboardingIllustration } from "@/components/onboarding/onboarding-illustration";
import type { OnboardingSlideConfig } from "@/components/onboarding/onboarding-steps";

export function OnboardingSlide({
  slides,
  page,
  direction,
  weekStartDay,
  locale,
  dark,
}: {
  slides: OnboardingSlideConfig[];
  page: number;
  direction: 1 | -1;
  weekStartDay: WeekStartDay;
  locale: Locale;
  dark: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const previousPage = useRef(page);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (previousPage.current === page) return;
    previousPage.current = page;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof el.animate !== "function") return;

    const anim = el.animate(
      [
        { opacity: 0.32, transform: `translateX(${direction * 22}px)` },
        { opacity: 1, transform: "translateX(0px)" },
      ],
      { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );
    return () => {
      anim.cancel();
    };
  }, [page, direction]);

  return (
    <div
      ref={containerRef}
      aria-live="polite"
      aria-atomic="true"
      className="grid touch-pan-y select-none motion-safe:will-change-[transform,opacity]"
    >
      {/* Sharing one grid cell reserves the tallest slide at any width or locale. */}
      {slides.map((slide, index) => (
        <div
          key={slide.id}
          aria-hidden={index !== page}
          className={index === page ? "col-start-1 row-start-1" : "invisible col-start-1 row-start-1"}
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
