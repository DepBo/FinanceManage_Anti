"use client";

import { memo, useEffect, useRef } from "react";
import { EyeOff, SlidersHorizontal } from "lucide-react";
import { CapaController } from "@/lib/capa-engine";
import { buildSavingsContext, buildWeekContext, type CapaQuoteSource } from "@/lib/capa-context";
import type { SavingsGoalsSummary } from "@/lib/savings-goals";
import { CAPA_SIZE_LIMITS } from "@/lib/capa-state";
import { CAPA_ATLAS_SOURCES } from "@/lib/capa-atlas.generated";
import { CAPA_WRITING_SHEET_SRC } from "@/lib/capa-writing";
import { getAppMessages, type Locale } from "@/lib/i18n";
import "./capa-companion.css";

export interface CapaCompanionProps {
  quoteContext: CapaQuoteSource & {
    subscribe: (listener: () => void) => () => void;
    getEntry: (key: string) => { updatedAt: number; value: unknown } | undefined;
  };
  spentPercent: number;
  paused: boolean;
  locale: Locale;
  onHide: () => void;
}

export const CapaCompanion = memo(function CapaCompanion({
  quoteContext,
  spentPercent,
  paused,
  locale,
  onHide,
}: CapaCompanionProps) {
  const t = getAppMessages(locale).capa;
  const controllerRef = useRef<CapaController | null>(null);
  const initialPercentRef = useRef(spentPercent);
  const initialPausedRef = useRef(paused);
  const initialLocaleRef = useRef(locale);
  const onHideRef = useRef(onHide);
  onHideRef.current = onHide;

  const anchorRef = useRef<HTMLDivElement>(null);
  const petRef = useRef<HTMLButtonElement>(null);
  const spriteRef = useRef<HTMLSpanElement>(null);
  const spriteFlipRef = useRef<HTMLSpanElement>(null);
  const atlas96Ref = useRef<HTMLImageElement>(null);
  const atlas288Ref = useRef<HTMLImageElement>(null);
  const atlasWritingRef = useRef<HTMLImageElement>(null);
  const shadowRef = useRef<HTMLSpanElement>(null);
  const heartsRef = useRef<HTMLSpanElement>(null);
  const speechRef = useRef<HTMLElement>(null);
  const speechCloseRef = useRef<HTMLButtonElement>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const menuResizeBtnRef = useRef<HTMLButtonElement>(null);
  const menuHideBtnRef = useRef<HTMLButtonElement>(null);
  const sizeDialogRef = useRef<HTMLDialogElement>(null);
  const sizeRangeRef = useRef<HTMLInputElement>(null);
  const sizeValueRef = useRef<HTMLOutputElement>(null);
  const sizeResetRef = useRef<HTMLButtonElement>(null);
  const sizeCloseRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (
      !anchorRef.current ||
      !petRef.current ||
      !spriteRef.current ||
      !spriteFlipRef.current ||
      !atlas96Ref.current ||
      !atlas288Ref.current ||
      !atlasWritingRef.current ||
      !shadowRef.current ||
      !heartsRef.current ||
      !speechRef.current ||
      !speechCloseRef.current ||
      !contextMenuRef.current ||
      !menuResizeBtnRef.current ||
      !menuHideBtnRef.current ||
      !sizeDialogRef.current ||
      !sizeRangeRef.current ||
      !sizeValueRef.current ||
      !sizeResetRef.current ||
      !sizeCloseRef.current
    ) {
      return;
    }

    const controller = new CapaController({
      elements: {
        anchor: anchorRef.current,
        pet: petRef.current,
        sprite: spriteRef.current,
        spriteFlip: spriteFlipRef.current,
        atlas96: atlas96Ref.current,
        atlas288: atlas288Ref.current,
        atlasWriting: atlasWritingRef.current,
        shadow: shadowRef.current,
        hearts: heartsRef.current,
        speech: speechRef.current,
        speechClose: speechCloseRef.current,
        contextMenu: contextMenuRef.current,
        menuResizeBtn: menuResizeBtnRef.current,
        menuHideBtn: menuHideBtnRef.current,
        sizeDialog: sizeDialogRef.current,
        sizeRange: sizeRangeRef.current,
        sizeValue: sizeValueRef.current,
        sizeReset: sizeResetRef.current,
        sizeClose: sizeCloseRef.current,
      },
      initialPercent: initialPercentRef.current,
      initialPaused: initialPausedRef.current,
      initialLocale: initialLocaleRef.current,
      onHide: () => onHideRef.current(),
    });

    controllerRef.current = controller;
    return () => {
      controller.destroy();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setSpentPercent(spentPercent);
  }, [spentPercent]);

  useEffect(() => {
    const week = buildWeekContext(quoteContext);
    let last: SavingsGoalsSummary | undefined;
    const sync = (initial = false) => {
      const entry = quoteContext.getEntry("savingsGoals");
      const summary = entry?.updatedAt ? entry.value as SavingsGoalsSummary : undefined;
      if (!initial && last === summary) return;
      last = summary;
      controllerRef.current?.setQuoteContext({ ...week, ...buildSavingsContext(summary) });
    };
    sync(true);
    return quoteContext.subscribe(sync);
  }, [quoteContext]);

  useEffect(() => {
    controllerRef.current?.setLocale(locale);
  }, [locale]);

  useEffect(() => {
    controllerRef.current?.setPaused(paused);
  }, [paused]);

  return (
    <div className="capa-overlay" aria-live="off">
      <div className="capa-anchor" ref={anchorRef}>
        <button
          ref={petRef}
          type="button"
          className="capa-pet"
          disabled
          aria-label={t.petAria}
          data-ready="false"
          data-base-state="happy"
          data-display-state="happy"
          data-mode="idle"
          data-facing="front"
          data-pose="happy_normal"
          data-pet-size={String(CAPA_SIZE_LIMITS.default)}
        >
          <span ref={shadowRef} className="capa-shadow" aria-hidden="true" />
          <span ref={spriteRef} className="capa-sprite">
            <span ref={spriteFlipRef} className="capa-sprite-flip">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={atlas96Ref}
                className="capa-atlas capa-atlas-96"
                src={CAPA_ATLAS_SOURCES["96"]}
                alt={`Capa ${t.stateLabels.happy}`}
                draggable={false}
                decoding="async"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={atlas288Ref}
                className="capa-atlas capa-atlas-288"
                src={CAPA_ATLAS_SOURCES["288"]}
                alt=""
                aria-hidden="true"
                draggable={false}
                decoding="async"
                fetchPriority="low"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={atlasWritingRef}
                className="capa-atlas capa-atlas-writing"
                src={CAPA_WRITING_SHEET_SRC}
                alt=""
                aria-hidden="true"
                draggable={false}
                decoding="async"
                fetchPriority="low"
              />
            </span>
            <span ref={heartsRef} className="capa-hearts" aria-hidden="true">
              <span className="capa-heart capa-heart-back">
                <span className="capa-heart-depth" />
                <span className="capa-heart-face" />
              </span>
              <span className="capa-heart capa-heart-front">
                <span className="capa-heart-depth" />
                <span className="capa-heart-face" />
              </span>
            </span>
          </span>
        </button>
      </div>

      {/* Text and position are owned by the controller. */}
      <aside
        ref={speechRef}
        className="capa-speech"
        hidden
        aria-label={t.speechAria}
      >
        <span className="capa-speech-tail" aria-hidden="true" />
        <p className="capa-speech-name">Capa</p>
        <p className="capa-speech-message" role="status" aria-live="polite" />
        <button
          ref={speechCloseRef}
          type="button"
          className="capa-speech-close"
          aria-label={t.hideSpeechAria}
        >
          ×
        </button>
      </aside>

      {/* Right-click 2-button context menu */}
      <div
        ref={contextMenuRef}
        className="capa-context-menu"
        role="menu"
        aria-label={t.menuAria}
        hidden
      >
        <button
          ref={menuResizeBtnRef}
          type="button"
          role="menuitem"
          className="capa-menu-btn"
        >
          <SlidersHorizontal className="h-4 w-4 shrink-0" />
          <span>{t.resizeItem}</span>
        </button>
        <button
          ref={menuHideBtnRef}
          type="button"
          role="menuitem"
          className="capa-menu-btn capa-menu-btn-danger"
        >
          <EyeOff className="h-4 w-4 shrink-0" />
          <span>{t.hideItem}</span>
        </button>
      </div>

      {/* Size adjustment dialog (80-224px, default 112px) */}
      <dialog
        ref={sizeDialogRef}
        className="capa-size-dialog"
        aria-labelledby="capa-size-dialog-title"
        aria-describedby="capa-size-dialog-help"
      >
        <div className="capa-size-heading">
          <h2 id="capa-size-dialog-title">{t.sizeDialogTitle}</h2>
          <button
            ref={sizeCloseRef}
            type="button"
            className="capa-size-close"
            aria-label={t.closeSizeAria}
          >
            ×
          </button>
        </div>
        <div className="capa-size-row">
          <div className="capa-size-label">
            <label htmlFor="capa-pet-size">{t.sizeLabel}</label>
            <p id="capa-size-dialog-help">{t.sizeHelp}</p>
          </div>
          <div className="capa-size-control">
            <output ref={sizeValueRef} htmlFor="capa-pet-size">
              {CAPA_SIZE_LIMITS.default} px
            </output>
            <input
              ref={sizeRangeRef}
              id="capa-pet-size"
              type="range"
              min={CAPA_SIZE_LIMITS.min}
              max={CAPA_SIZE_LIMITS.max}
              step={1}
              defaultValue={CAPA_SIZE_LIMITS.default}
            />
            <div className="capa-size-ticks" aria-hidden="true">
              <span>{t.sizeSmall(CAPA_SIZE_LIMITS.min)}</span>
              <span>{t.sizeLarge(CAPA_SIZE_LIMITS.max)}</span>
            </div>
          </div>
          <button
            ref={sizeResetRef}
            type="button"
            className="capa-size-reset"
          >
            {t.resetBtn}
          </button>
        </div>
        <p className="capa-size-footnote">
          {t.sizeFootnote(CAPA_SIZE_LIMITS.default)}
        </p>
      </dialog>
    </div>
  );
});
