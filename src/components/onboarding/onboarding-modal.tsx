"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { readSavedGuidePage, writeSavedGuidePage } from "./use-onboarding";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useIslandApp } from "@/components/providers/island-app-provider";
import {
  OnboardingProgressDots,
  OnboardingProgressHeader,
} from "@/components/onboarding/onboarding-progress";
import { OnboardingSlide } from "@/components/onboarding/onboarding-slide";
import type { OnboardingSlideConfig } from "@/components/onboarding/onboarding-steps";

export function OnboardingModal({
  ledgerId,
  isReplay,
  slides,
  onEditWelcome,
  onFinish,
}: {
  ledgerId: string;
  isReplay: boolean;
  slides: OnboardingSlideConfig[];
  onEditWelcome: () => void;
  onFinish: () => void;
}) {
  const { locale, theme, themeHydrated, weekStartDay, registerOpenModal } = useIslandApp();
  const dark = themeHydrated && theme === "dark";
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const swipeOriginRef = useRef<{ x: number; y: number } | null>(null);

  const [{ page, adjacent }, setPosition] = useState(() => ({
    page: isReplay ? 0 : readSavedGuidePage(ledgerId, slides.length),
    adjacent: false,
  }));

  const onSelectPage = useCallback((index: number) => {
    setPosition((prev) => {
      const page = Math.max(0, Math.min(slides.length - 1, index));
      return page === prev.page ? prev : { page, adjacent: Math.abs(page - prev.page) === 1 };
    });
  }, [slides.length]);
  const onNext = useCallback(() => onSelectPage(page + 1), [onSelectPage, page]);
  const onBack = useCallback(() => onSelectPage(page - 1), [onSelectPage, page]);

  // Coalesce rapid navigation and flush before leaving, even during a transition.
  const pendingPage = useRef<number | null>(null);
  const flush = useCallback(() => {
    if (pendingPage.current === null) return;
    writeSavedGuidePage(ledgerId, pendingPage.current);
    pendingPage.current = null;
  }, [ledgerId]);

  useEffect(() => {
    if (isReplay) return;
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush, isReplay]);

  useEffect(() => {
    if (isReplay) return;
    pendingPage.current = page;
    const timer = window.setTimeout(flush, 320);
    return () => window.clearTimeout(timer);
  }, [flush, isReplay, page]);

  const finish = useCallback(() => {
    pendingPage.current = null;
    onFinish();
  }, [onFinish]);
  const isFirst = page === 0;
  const isLast = page === slides.length - 1;

  // Pause Capa mascot & lock background scroll while open
  useEffect(() => {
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
  }, [registerOpenModal]);

  // Keyboard navigation (ArrowLeft / ArrowRight / Escape)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        finish();
      } else if (e.key === "ArrowRight") {
        if (!isLast) onNext();
      } else if (e.key === "ArrowLeft") {
        if (!isFirst) onBack();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFirst, isLast, onBack, finish, onNext]);

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    swipeOriginRef.current = { x: e.clientX, y: e.clientY };
  }

  function handlePointerUp(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary) return;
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

  if (!slides.length) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="capa-guide-heading"
      className="fixed inset-0 z-50 flex items-center justify-center p-3.5"
      onClick={(e) => {
        if (e.target === e.currentTarget) finish();
      }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[#183E3B]/55 motion-safe:animate-[capaModalIn_220ms_ease-out]" />
      <div className="relative [contain:layout_paint] motion-safe:animate-[capaModalIn_220ms_ease-out] max-h-[94dvh] w-full max-w-[462px] overflow-y-auto overscroll-contain rounded-[32px] border-2 border-[#503828] bg-island-card text-island-bark shadow-[0_6px_0_#503828,0_22px_65px_rgba(16,63,66,0.24)] dark:border-island-border dark:shadow-[0_6px_0_var(--island-border),0_22px_65px_rgba(0,0,0,0.5)]">
        <OnboardingProgressHeader
          current={page}
          total={slides.length}
          hideSkip={isLast}
          locale={locale}
          onSkip={finish}
        />

        <div
          className="overflow-x-clip"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => { swipeOriginRef.current = null; }}
        >
          <OnboardingSlide
            slides={slides}
            page={page}
            adjacent={adjacent}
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
              else if (isReplay) finish();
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
            onClick={isLast ? finish : onNext}
            className="flex h-[48px] flex-[1.45] cursor-pointer items-center justify-center gap-1.5 rounded-[15px] border-2 border-island-leaf-deep bg-island-leaf px-4 text-sm font-black text-white shadow-[0_3px_0_var(--island-leaf-deep)] transition-colors hover:bg-island-leaf-deep active:translate-y-[1px]"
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
