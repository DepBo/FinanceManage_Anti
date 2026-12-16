"use client";

import { useEffect, useRef } from "react";
import type { WeekStartDay } from "@/lib/dates";
import type { Locale } from "@/lib/i18n";
import { OnboardingIllustration } from "@/components/onboarding/onboarding-illustration";
import type { OnboardingSlideConfig } from "@/components/onboarding/onboarding-steps";

export function OnboardingSlide({
  slide,
  direction,
  weekStartDay,
  locale,
  dark,
}: {
  slide: OnboardingSlideConfig;
  direction: 1 | -1;
  weekStartDay: WeekStartDay;
  locale: Locale;
  dark: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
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
  }, [slide.id, direction]);

  return (
    <div ref={containerRef} className="select-none touch-pan-y">
      <OnboardingIllustration
        slide={slide}
        weekStartDay={weekStartDay}
        locale={locale}
        dark={dark}
      />
      <div
        aria-live="polite"
        className="min-h-[146px] px-6 pb-2 pt-5 text-center sm:min-h-[140px] sm:px-8"
      >
        <h2
          ref={headingRef}
          id="capa-guide-heading"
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
  );
}
