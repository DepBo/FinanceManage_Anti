"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CloudRain,
  CloudSun,
  Flower2,
  Moon,
  Sparkles,
  Sprout,
  Star,
  Sunset,
} from "lucide-react";
import { getAppMessages, type Locale } from "@/lib/i18n";
import {
  ISLAND_ASSET_HEIGHT,
  ISLAND_ASSET_WIDTH,
} from "@/lib/island-assets.generated";
import {
  computeIslandCompanion,
  computeWeeklyStreak,
  type IslandAllowanceInfo,
  type IslandPillIcon,
} from "@/lib/island-companion";
import type { WeekSummary } from "@/lib/weeks";
import "./island-companion.css";

export interface IslandCompanionRailProps {
  summary: WeekSummary;
  displayName: string;
  today: string;
  theme: "light" | "dark";
  themeHydrated: boolean;
  isModalOpen: boolean;
  locale: Locale;
}

const PETALS = [
  { left: "14%", top: "-6px", delay: "0s" },
  { left: "34%", top: "-8px", delay: "1.4s" },
  { left: "58%", top: "-6px", delay: "2.8s" },
  { left: "78%", top: "-10px", delay: "0.7s" },
  { left: "88%", top: "-6px", delay: "3.9s" },
  { left: "46%", top: "-8px", delay: "5.1s" },
] as const;

const RAINDROPS = [
  { left: "12%", top: "-10px", delay: "0s" },
  { left: "26%", top: "-14px", delay: "0.35s" },
  { left: "42%", top: "-10px", delay: "0.7s" },
  { left: "58%", top: "-14px", delay: "0.2s" },
  { left: "73%", top: "-10px", delay: "0.95s" },
  { left: "86%", top: "-12px", delay: "0.5s" },
  { left: "94%", top: "-10px", delay: "1.1s" },
] as const;

const FIREFLIES = [
  { left: "18%", top: "62%", delay: "0s" },
  { left: "34%", top: "48%", delay: "0.8s" },
  { left: "66%", top: "36%", delay: "1.5s" },
  { left: "78%", top: "54%", delay: "0.4s" },
  { left: "54%", top: "68%", delay: "2.1s" },
  { left: "84%", top: "42%", delay: "1.2s" },
] as const;

function renderPillIcon(icon: IslandPillIcon, dark: boolean) {
  const cls = "h-3.5 w-3.5 shrink-0";
  switch (icon) {
    case "flower":
      return <Flower2 aria-hidden="true" className={`${cls} text-[#E26584]`} strokeWidth={2.4} />;
    case "cloud-sun":
      return <CloudSun aria-hidden="true" className={`${cls} text-[#D98B1C]`} strokeWidth={2.3} />;
    case "sunset":
      return <Sunset aria-hidden="true" className={`${cls} text-[#D96B27]`} strokeWidth={2.3} />;
    case "cloud-rain":
      return (
        <CloudRain
          aria-hidden="true"
          className={`${cls} ${dark ? "text-[#8EC5EC]" : "text-[#4A86B5]"}`}
          strokeWidth={2.3}
        />
      );
    case "moon":
      return <Moon aria-hidden="true" className={`${cls} text-[#FFD54F]`} strokeWidth={2.3} />;
    case "sparkles":
      return <Sparkles aria-hidden="true" className={`${cls} text-[#FFD54F]`} strokeWidth={2.3} />;
  }
}

function getAllowanceBadgeClasses(
  tone: IslandAllowanceInfo["badgeTone"],
  dark: boolean
): string {
  switch (tone) {
    case "leaf":
      return "bg-island-leaf-soft text-island-leaf";
    case "sky":
      return dark
        ? "bg-[#19C8B9]/18 text-[#7CE8DF]"
        : "bg-[#E6F4FA] text-[#246E97]";
    case "honey":
      return "bg-island-honey-soft text-island-honey-ink";
    case "coral":
      return "bg-island-coral-soft text-island-coral";
    default:
      return "bg-island-sand text-island-bark-muted";
  }
}

export const IslandCompanionRail = memo(function IslandCompanionRail({
  summary,
  displayName,
  today,
  theme,
  themeHydrated,
  isModalOpen,
  locale,
}: IslandCompanionRailProps) {
  const t = getAppMessages(locale).islandRail;

  // Split memos: streak never recomputes on light/dark theme toggle
  const streak = useMemo(
    () => computeWeeklyStreak(summary.weekStart, summary.transactions, today, locale),
    [summary.weekStart, summary.transactions, today, locale]
  );

  const companion = useMemo(
    () => computeIslandCompanion({ summary, displayName, today, theme, locale }),
    [summary, displayName, today, theme, locale]
  );

  const frameRef = useRef<HTMLDivElement | null>(null);
  const loadSeqRef = useRef(0);
  const fadeTimerRef = useRef<number | null>(null);

  const [isDesktop, setIsDesktop] = useState(false);
  const [inViewport, setInViewport] = useState(true);
  const [docHidden, setDocHidden] = useState(false);

  // Race-safe 2-layer crossfade state; initialize synchronously when already hydrated to prevent flash on route switch
  const [displayedSrc, setDisplayedSrc] = useState<string | null>(() =>
    themeHydrated ? companion.imageSrc : null
  );
  const [incomingSrc, setIncomingSrc] = useState<string | null>(null);
  const [incomingVisible, setIncomingVisible] = useState(false);

  // Detect desktop xl breakpoint (>= 1280px): mobile/tablet uses static image + lazy loading
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Pause particles when tab is hidden
  useEffect(() => {
    const onVis = () => setDocHidden(document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Pause particles when diorama leaves viewport
  useEffect(() => {
    const el = frameRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInViewport(entries[0].isIntersecting);
      },
      { rootMargin: "40px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Load and crossfade island artwork only after themeHydrated is true
  useEffect(() => {
    if (!themeHydrated) return;

    const targetSrc = companion.imageSrc;

    // Initial mount after hydration: render directly without a wasted transition
    if (displayedSrc === null) {
      setDisplayedSrc(targetSrc);
      return;
    }

    if (targetSrc === displayedSrc) {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
      setIncomingSrc(null);
      setIncomingVisible(false);
      return;
    }

    const seq = ++loadSeqRef.current;
    let cancelled = false;

    const preload = new Image();
    preload.decoding = "async";
    preload.src = targetSrc;

    const commitDecoded = () => {
      if (cancelled || seq !== loadSeqRef.current) return;
      setIncomingSrc(targetSrc);
      setIncomingVisible(false);

      // Trigger opacity transition on next frame
      requestAnimationFrame(() => {
        if (cancelled || seq !== loadSeqRef.current) return;
        setIncomingVisible(true);
      });

      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
      fadeTimerRef.current = window.setTimeout(() => {
        if (cancelled || seq !== loadSeqRef.current) return;
        setDisplayedSrc(targetSrc);
        setIncomingSrc(null);
        setIncomingVisible(false);
        fadeTimerRef.current = null;
      }, 560);
    };

    if (typeof preload.decode === "function") {
      preload
        .decode()
        .then(commitDecoded)
        .catch(() => {
          // Fallback if decode rejects but image still loads; otherwise keep displayedSrc
          if (preload.complete && preload.naturalWidth > 0) {
            commitDecoded();
          }
        });
    } else {
      preload.onload = commitDecoded;
    }

    return () => {
      cancelled = true;
      preload.onload = null;
      preload.onerror = null;
    };
  }, [themeHydrated, companion.imageSrc, displayedSrc]);

  useEffect(() => {
    return () => {
      loadSeqRef.current += 1;
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
    };
  }, []);

  const particlesPaused = isModalOpen || docHidden || !inViewport;
  const dark = theme === "dark";

  return (
    <div className="space-y-4">
      {/* Card 1: Island Status Diorama */}
      <section aria-label={t.statusAria} className="island-card-surface overflow-hidden">
        <div
          ref={frameRef}
          className={`relative aspect-[16/10] w-full overflow-hidden border-b-2 border-island-border bg-island-sand/70 ${
            particlesPaused ? "island-fx-paused" : ""
          }`}
        >
          {displayedSrc ? (
            <img
              src={displayedSrc}
              alt={companion.pillText}
              width={ISLAND_ASSET_WIDTH}
              height={ISLAND_ASSET_HEIGHT}
              loading={isDesktop ? "eager" : "lazy"}
              decoding="async"
              className="island-crossfade-img absolute inset-0 h-full w-full object-cover"
            />
          ) : null}

          {incomingSrc ? (
            <img
              src={incomingSrc}
              alt=""
              aria-hidden="true"
              width={ISLAND_ASSET_WIDTH}
              height={ISLAND_ASSET_HEIGHT}
              decoding="async"
              className={`island-crossfade-img absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
                incomingVisible ? "opacity-100" : "opacity-0"
              }`}
            />
          ) : null}

          {/* Subtle desktop-only GPU particles */}
          {isDesktop && displayedSrc ? (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {companion.showPetals
                ? PETALS.map((p, idx) => (
                    <span
                      key={idx}
                      className="island-petal"
                      style={{ left: p.left, top: p.top, animationDelay: p.delay }}
                    />
                  ))
                : null}
              {companion.showRain
                ? RAINDROPS.map((r, idx) => (
                    <span
                      key={idx}
                      className="island-raindrop"
                      style={{ left: r.left, top: r.top, animationDelay: r.delay }}
                    />
                  ))
                : null}
              {companion.showFireflies
                ? FIREFLIES.map((f, idx) => (
                    <span
                      key={idx}
                      className="island-firefly"
                      style={{ left: f.left, top: f.top, animationDelay: f.delay }}
                    />
                  ))
                : null}
            </div>
          ) : null}

          {/* Mood Pill */}
          <div className="absolute left-3 top-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-[11px] font-extrabold shadow-xs ${
                dark
                  ? "border-[#9E8239] bg-[#2A221B]/90 text-[#FFD54F]"
                  : "border-[#D9C8A9] bg-[#FFFDF5]/92 text-island-bark"
              }`}
            >
              {renderPillIcon(companion.pillIcon, dark)}
              <span>{companion.pillText}</span>
            </span>
          </div>
        </div>

        {/* Quote Bubble & Daily Allowance */}
        <div className="space-y-3 p-4">
          <div className="rounded-[18px] border-2 border-island-honey-soft-border bg-island-honey-soft px-3.5 py-3 text-[13px] font-bold leading-relaxed text-island-bark">
            {companion.quote}
          </div>

          <div className="flex items-center justify-between gap-2.5 rounded-[16px] border-2 border-island-border bg-island-sand/55 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-island-bark-muted">
                {companion.allowance.label}
              </p>
              <p className="font-display text-lg font-extrabold leading-tight tabular-nums text-island-bark">
                {companion.allowance.valueText}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${getAllowanceBadgeClasses(
                companion.allowance.badgeTone,
                dark
              )}`}
            >
              {companion.allowance.badgeText}
            </span>
          </div>
        </div>
      </section>

      {/* Card 2: Weekly Streak */}
      <section aria-label={t.streakAria} className="island-card-surface p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-wide text-island-bark">
            <Sprout aria-hidden="true" className="h-4 w-4 shrink-0 text-island-leaf" strokeWidth={2.4} />
            <span>{t.streakTitle}</span>
          </h2>
          <span className="shrink-0 rounded-full bg-island-leaf-soft px-2.5 py-0.5 text-[11px] font-extrabold text-island-leaf">
            {streak.badgeText}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center">
          {streak.days.map((day) => {
            const isToday = day.state === "today_logged" || day.state === "today_empty";
            let circleClasses =
              "border-2 border-dashed border-island-border text-island-bark-muted";
            let statusDesc: string = t.dayMissed;

            if (day.state === "logged") {
              circleClasses =
                "border-2 border-island-leaf-deep bg-island-leaf text-white";
              statusDesc = t.dayLogged(day.txCount);
            } else if (day.state === "today_logged") {
              circleClasses =
                "border-2 border-island-honey-deep bg-island-honey text-[#4B382A]";
              statusDesc = t.dayTodayLogged(day.txCount);
            } else if (day.state === "today_empty") {
              circleClasses =
                "border-2 border-dashed border-island-honey-deep bg-island-honey-soft text-island-honey-ink";
              statusDesc = t.dayTodayEmpty;
            } else if (day.state === "future") {
              statusDesc = t.dayFuture;
            }

            return (
              <div
                key={day.date}
                aria-label={`${day.fullLabel}: ${statusDesc}`}
                title={`${day.fullLabel}: ${statusDesc}`}
                className="flex flex-col items-center gap-1"
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-black ${circleClasses}`}
                >
                  {day.state === "logged" ? (
                    <Check aria-hidden="true" className="h-4 w-4" strokeWidth={3} />
                  ) : day.state === "today_logged" ? (
                    <Star aria-hidden="true" className="h-3.5 w-3.5 fill-current" strokeWidth={2.2} />
                  ) : day.state === "today_empty" ? (
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
                  ) : (
                    <span aria-hidden="true" className="h-1 w-1 rounded-full bg-current opacity-60" />
                  )}
                </div>
                <span
                  className={`text-[10px] ${
                    isToday
                      ? "font-extrabold text-island-bark"
                      : "font-bold text-island-bark-muted"
                  }`}
                >
                  {day.shortLabel}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
});
