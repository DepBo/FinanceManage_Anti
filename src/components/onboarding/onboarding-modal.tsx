"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useIslandApp } from "@/components/providers/island-app-provider";
import {
  OnboardingProgressDots,
  OnboardingProgressHeader,
} from "@/components/onboarding/onboarding-progress";
import { OnboardingSlide } from "@/components/onboarding/onboarding-slide";
import type { OnboardingSlideConfig } from "@/components/onboarding/onboarding-steps";

export function OnboardingModal({
  open,
  isReplay,
  slides,
  page,
  direction,
  onSelectPage,
  onNext,
  onBack,
  onEditWelcome,
  onFinish,
}: {
  open: boolean;
  isReplay: boolean;
  slides: OnboardingSlideConfig[];
  page: number;
  direction: 1 | -1;
  onSelectPage: (index: number) => void;
  onNext: () => void;
  onBack: () => void;
  onEditWelcome: () => void;
  onFinish: () => void;
}) {
  const { locale, theme, themeHydrated, weekStartDay, registerOpenModal } = useIslandApp();
  const dark = themeHydrated && theme === "dark";
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const swipeOriginRef = useRef<{ x: number; y: number } | null>(null);

  const currentSlide = slides[page] ?? slides[0];
  const isFirst = page === 0;
  const isLast = page === slides.length - 1;

  // Pause Capa mascot & lock background scroll while open
  useEffect(() => {
    if (!open) return;
    const unregister = registerOpenModal();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => {
      nextBtnRef.current?.focus({ preventScroll: true });
    });
    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
      unregister();
    };
  }, [open, registerOpenModal]);

  // Keyboard navigation (ArrowLeft / ArrowRight / Escape)
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onFinish();
      } else if (e.key === "ArrowRight") {
        if (!isLast) onNext();
      } else if (e.key === "ArrowLeft") {
        if (!isFirst) onBack();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, isFirst, isLast, onBack, onFinish, onNext]);

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    swipeOriginRef.current = { x: e.clientX, y: e.clientY };
  }

  function handlePointerUp(e: PointerEvent<HTMLDivElement>) {
    const start = swipeOriginRef.current;
    swipeOriginRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > 1.4 * Math.abs(dy)) {
      if (dx < 0 && !isLast) onNext();
      else if (dx > 0 && !isFirst) onBack();
    }
  }

  if (!open || !currentSlide) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="capa-guide-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#183E3B]/40 p-3.5 backdrop-blur-[5px] motion-safe:animate-[capaModalIn_220ms_ease-out]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onFinish();
      }}
    >
      <div className="max-h-[94dvh] w-full max-w-[462px] overflow-y-auto overscroll-contain rounded-[32px] border-2 border-[#503828] bg-island-card text-island-bark shadow-[0_6px_0_#503828,0_22px_65px_rgba(16,63,66,0.24)] dark:border-island-border dark:shadow-[0_6px_0_var(--island-border),0_22px_65px_rgba(0,0,0,0.5)]">
        <OnboardingProgressHeader
          current={page}
          total={slides.length}
          hideSkip={isLast}
          locale={locale}
          onSkip={onFinish}
        />

        <div onPointerDown={handlePointerDown} onPointerUp={handlePointerUp}>
          <OnboardingSlide
            slide={currentSlide}
            direction={direction}
            weekStartDay={weekStartDay}
            locale={locale}
            dark={dark}
          />
        </div>

        <OnboardingProgressDots
          current={page}
          total={slides.length}
          locale={locale}
          onSelect={onSelectPage}
        />

        <footer className="flex items-center gap-3 px-5 pb-6 pt-3 sm:px-[26px]">
          <button
            type="button"
            onClick={() => {
              if (!isFirst) onBack();
              else if (isReplay) onFinish();
              else onEditWelcome();
            }}
            className="flex h-[48px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[15px] border-2 border-island-border bg-island-card px-3 text-sm font-black text-island-bark transition-colors hover:bg-island-sand active:scale-[0.98]"
          >
            {!isFirst ? <ArrowLeft className="h-4 w-4 shrink-0" /> : null}
            <span>
              {!isFirst
                ? locale === "en"
                  ? "Back"
                  : "Quay lại"
                : isReplay
                  ? locale === "en"
                    ? "Close"
                    : "Đóng"
                  : locale === "en"
                    ? "Edit info"
                    : "Sửa thông tin"}
            </span>
          </button>

          <button
            ref={nextBtnRef}
            type="button"
            onClick={isLast ? onFinish : onNext}
            className="flex h-[48px] flex-[1.45] cursor-pointer items-center justify-center gap-1.5 rounded-[15px] border-2 border-island-leaf-deep bg-island-leaf px-4 text-sm font-black text-white shadow-[0_3px_0_var(--island-leaf-deep)] transition-all hover:brightness-105 active:translate-y-[1px]"
          >
            <span>
              {isLast
                ? locale === "en"
                  ? "Open my ledger"
                  : "Vào sổ của mình"
                : locale === "en"
                  ? "Next"
                  : "Tiếp theo"}
            </span>
            {isLast ? (
              <Check className="h-4 w-4 shrink-0" />
            ) : (
              <ArrowRight className="h-4 w-4 shrink-0" />
            )}
          </button>
        </footer>
      </div>
    </div>
  );
}
