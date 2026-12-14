"use client";

import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { ArrowRight, Check, LogOut, Moon, ShieldCheck, Sun } from "lucide-react";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { IslandInput } from "@/components/ui/island-input";
import { WeekStartDayPicker } from "@/components/profile/week-start-day-picker";
import {
  useIslandApp,
  type SessionInfo,
} from "@/components/providers/island-app-provider";
import { DEFAULT_WEEK_START_DAY, type WeekStartDay } from "@/lib/dates";
import {
  CAPA_WRITING_DELAYS,
  CAPA_WRITING_IDLE_DEBOUNCE_MS,
  CAPA_WRITING_ORDER,
  CAPA_WRITING_SHEET_SRC,
  getWritingFrameTransform,
} from "@/lib/capa-writing";
import { apiFetch } from "@/lib/client-api";
import { formatApiErrorMessage, getAppMessages, type Locale } from "@/lib/i18n";

type CoverPaletteId =
  | "forest"
  | "honey"
  | "sakura"
  | "lagoon"
  | "lavender"
  | "terracotta"
  | "cocoa"
  | "midnight";

interface CoverPalette {
  id: CoverPaletteId;
  swatch: string;
  swatchRing: string;
  coverGradient: string;
  coverBorder: string;
  backBoardBg: string;
  backBoardBorder: string;
  spineGradient: string;
  ribbonFill: string;
  ribbonStroke: string;
  ribbonStitch: string;
  strapGradient: string;
  strapBorder: string;
  accentLeaf: string;
}

const COVER_PALETTES: readonly CoverPalette[] = [
  {
    id: "forest",
    swatch: "#2B6D53",
    swatchRing: "#183F2F",
    coverGradient: "linear-gradient(145deg, #3A8567 0%, #2B6D53 52%, #1F543F 100%)",
    coverBorder: "#183F2F",
    backBoardBg: "#1E4A38",
    backBoardBorder: "#183E2E",
    spineGradient: "linear-gradient(90deg, #163B2C 0%, #1F503C 55%, #265F48 100%)",
    ribbonFill: "#F3B84A",
    ribbonStroke: "#BD7E1D",
    ribbonStitch: "#FFE5A3",
    strapGradient: "linear-gradient(90deg, #D99B34 0%, #F4C25B 45%, #C98A24 100%)",
    strapBorder: "rgba(159, 106, 24, 0.5)",
    accentLeaf: "#4E9F68",
  },
  {
    id: "honey",
    swatch: "#D48B28",
    swatchRing: "#8C5410",
    coverGradient: "linear-gradient(145deg, #E3A03E 0%, #CC8324 52%, #A66616 100%)",
    coverBorder: "#854E0E",
    backBoardBg: "#915813",
    backBoardBorder: "#78460C",
    spineGradient: "linear-gradient(90deg, #7B480D 0%, #9A5D14 55%, #B36F1B 100%)",
    ribbonFill: "#4E9F68",
    ribbonStroke: "#2F6F45",
    ribbonStitch: "#C8F0D4",
    strapGradient: "linear-gradient(90deg, #3F8B58 0%, #5EB579 45%, #377D4E 100%)",
    strapBorder: "rgba(38, 94, 57, 0.5)",
    accentLeaf: "#C98221",
  },
  {
    id: "sakura",
    swatch: "#C9687A",
    swatchRing: "#873848",
    coverGradient: "linear-gradient(145deg, #DA7D8E 0%, #C45E72 52%, #A24658 100%)",
    coverBorder: "#803443",
    backBoardBg: "#8F3C4C",
    backBoardBorder: "#752D3B",
    spineGradient: "linear-gradient(90deg, #742D3B 0%, #923E4E 55%, #AA4C5E 100%)",
    ribbonFill: "#F3B84A",
    ribbonStroke: "#BD7E1D",
    ribbonStitch: "#FFE5A3",
    strapGradient: "linear-gradient(90deg, #D99B34 0%, #F4C25B 45%, #C98A24 100%)",
    strapBorder: "rgba(159, 106, 24, 0.5)",
    accentLeaf: "#C9687A",
  },
  {
    id: "lagoon",
    swatch: "#2E6F8E",
    swatchRing: "#1A475E",
    coverGradient: "linear-gradient(145deg, #4089AB 0%, #2C6E8E 52%, #1F536E 100%)",
    coverBorder: "#174157",
    backBoardBg: "#1B4B64",
    backBoardBorder: "#143A4E",
    spineGradient: "linear-gradient(90deg, #143A4E 0%, #1D4E68 55%, #26617F 100%)",
    ribbonFill: "#F3B84A",
    ribbonStroke: "#BD7E1D",
    ribbonStitch: "#FFE5A3",
    strapGradient: "linear-gradient(90deg, #D99B34 0%, #F4C25B 45%, #C98A24 100%)",
    strapBorder: "rgba(159, 106, 24, 0.5)",
    accentLeaf: "#2E6F8E",
  },
  {
    id: "lavender",
    swatch: "#6F5998",
    swatchRing: "#463569",
    coverGradient: "linear-gradient(145deg, #8670B0 0%, #6F5998 52%, #55427A 100%)",
    coverBorder: "#3F2F5E",
    backBoardBg: "#4B3A6E",
    backBoardBorder: "#382954",
    spineGradient: "linear-gradient(90deg, #3A2B57 0%, #4E3C73 55%, #5F4A87 100%)",
    ribbonFill: "#F3B84A",
    ribbonStroke: "#BD7E1D",
    ribbonStitch: "#FFE5A3",
    strapGradient: "linear-gradient(90deg, #D99B34 0%, #F4C25B 45%, #C98A24 100%)",
    strapBorder: "rgba(159, 106, 24, 0.5)",
    accentLeaf: "#6F5998",
  },
  {
    id: "terracotta",
    swatch: "#B8593A",
    swatchRing: "#7A341E",
    coverGradient: "linear-gradient(145deg, #CE6F4F 0%, #B8593A 52%, #924127 100%)",
    coverBorder: "#72301B",
    backBoardBg: "#843A22",
    backBoardBorder: "#682B17",
    spineGradient: "linear-gradient(90deg, #6B2C18 0%, #863B23 55%, #9E482C 100%)",
    ribbonFill: "#F2C265",
    ribbonStroke: "#B88125",
    ribbonStitch: "#FFF0C2",
    strapGradient: "linear-gradient(90deg, #D69B38 0%, #F4C56A 45%, #C48929 100%)",
    strapBorder: "rgba(150, 102, 24, 0.5)",
    accentLeaf: "#B8593A",
  },
  {
    id: "cocoa",
    swatch: "#6E4A36",
    swatchRing: "#452B1D",
    coverGradient: "linear-gradient(145deg, #855D46 0%, #6E4A36 52%, #533626 100%)",
    coverBorder: "#3E2619",
    backBoardBg: "#4B3021",
    backBoardBorder: "#382216",
    spineGradient: "linear-gradient(90deg, #3A2418 0%, #4E3223 55%, #60402E 100%)",
    ribbonFill: "#F3B84A",
    ribbonStroke: "#BD7E1D",
    ribbonStitch: "#FFE5A3",
    strapGradient: "linear-gradient(90deg, #D99B34 0%, #F4C25B 45%, #C98A24 100%)",
    strapBorder: "rgba(159, 106, 24, 0.5)",
    accentLeaf: "#855D46",
  },
  {
    id: "midnight",
    swatch: "#2B3856",
    swatchRing: "#161F33",
    coverGradient: "linear-gradient(145deg, #3B4C73 0%, #2B3856 52%, #1D273E 100%)",
    coverBorder: "#141C2E",
    backBoardBg: "#1A243A",
    backBoardBorder: "#111829",
    spineGradient: "linear-gradient(90deg, #12192B 0%, #1C2640 55%, #253252 100%)",
    ribbonFill: "#F4C45B",
    ribbonStroke: "#BA8420",
    ribbonStitch: "#FFF0C4",
    strapGradient: "linear-gradient(90deg, #D99B34 0%, #F4C25B 45%, #C98A24 100%)",
    strapBorder: "rgba(159, 106, 24, 0.5)",
    accentLeaf: "#3B4C73",
  },
];

const COVER_COLOR_STORAGE_KEY = "island_ledger_cover_color";

function ChibiFlagIcon({ locale }: { locale: Locale }) {
  if (locale === "vi") {
    return (
      <svg aria-hidden="true" viewBox="0 0 32 24" className="h-[16px] w-[22px] shrink-0">
        <rect
          x="1.5"
          y="1.5"
          width="29"
          height="21"
          rx="7"
          fill="#E85046"
          stroke="#5B3E26"
          strokeWidth="2.2"
        />
        <path
          d="M5 5.5 C9 4, 15 4, 19 5"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.45"
        />
        <path
          d="M16 6.2 L17.6 10.2 L21.9 10.5 L18.5 13.2 L19.6 17.4 L16 15.1 L12.4 17.4 L13.5 13.2 L10.1 10.5 L14.4 10.2 Z"
          fill="#FFE055"
          stroke="#C98614"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 32 24" className="h-[16px] w-[22px] shrink-0">
      <defs>
        <clipPath id="onboarding-en-chibi-flag">
          <rect x="2.5" y="2.5" width="27" height="19" rx="6" />
        </clipPath>
      </defs>
      <g clipPath="url(#onboarding-en-chibi-flag)">
        <rect x="2" y="2" width="28" height="20" fill="#3B6CB7" />
        <path
          d="M2 2 L30 22 M30 2 L2 22"
          stroke="#FFFDF5"
          strokeWidth="4.4"
          strokeLinecap="round"
        />
        <path
          d="M2 2 L30 22 M30 2 L2 22"
          stroke="#E85A5A"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path d="M16 2 V22 M2 12 H30" stroke="#FFFDF5" strokeWidth="6.2" />
        <path d="M16 2 V22 M2 12 H30" stroke="#E85A5A" strokeWidth="3.2" />
        <path
          d="M6 5.5 C10 4.2, 16 4.2, 20 5"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.42"
        />
      </g>
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="21"
        rx="7"
        fill="none"
        stroke="#5B3E26"
        strokeWidth="2.2"
      />
    </svg>
  );
}

export function LedgerOnboardingScreen() {
  const {
    me,
    locale,
    setLocale,
    theme,
    toggleTheme,
    applyProfileUpdate,
    clearSession,
  } = useIslandApp();
  const t = getAppMessages(locale);

  // Always start blank for both Email and Google first-time users
  const [displayName, setDisplayName] = useState("");
  const [weekStartDay, setWeekStartDay] = useState<WeekStartDay>(
    me?.ledger.weekStartDay ?? DEFAULT_WEEK_START_DAY
  );
  const [coverId, setCoverId] = useState<CoverPaletteId>("forest");
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tilt, setTilt] = useState<{ rx: number; ry: number } | null>(null);

  // Zero-lag imperative sprite animation for Capa writing while user types name
  const capaIdleRef = useRef<HTMLDivElement>(null);
  const capaWritingImgRef = useRef<HTMLImageElement>(null);
  const writingActiveRef = useRef(false);
  const writingStepRef = useRef(0);
  const writingFrameTimerRef = useRef<number | null>(null);
  const writingStopTimerRef = useRef<number | null>(null);

  useEffect(() => {
    // Pre-decode writing sheet quietly so first keystroke has zero decode stutter
    const img = capaWritingImgRef.current;
    if (img) {
      void img.decode().catch(() => undefined);
    }
    return () => {
      if (writingFrameTimerRef.current !== null) {
        window.clearTimeout(writingFrameTimerRef.current);
      }
      if (writingStopTimerRef.current !== null) {
        window.clearTimeout(writingStopTimerRef.current);
      }
    };
  }, []);

  function triggerCapaWriting() {
    const idleEl = capaIdleRef.current;
    const writingImg = capaWritingImgRef.current;
    if (!idleEl || !writingImg) return;

    if (writingStopTimerRef.current !== null) {
      window.clearTimeout(writingStopTimerRef.current);
    }
    writingStopTimerRef.current = window.setTimeout(() => {
      writingStopTimerRef.current = null;
      if (writingFrameTimerRef.current !== null) {
        window.clearTimeout(writingFrameTimerRef.current);
        writingFrameTimerRef.current = null;
      }
      writingActiveRef.current = false;
      writingImg.style.visibility = "hidden";
      idleEl.style.visibility = "visible";
    }, CAPA_WRITING_IDLE_DEBOUNCE_MS);

    if (writingActiveRef.current) return;

    writingActiveRef.current = true;
    writingStepRef.current = 0;
    idleEl.style.visibility = "hidden";
    writingImg.style.visibility = "visible";

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      writingImg.style.transform = getWritingFrameTransform(0);
      return;
    }

    const tick = () => {
      if (!writingActiveRef.current || !capaWritingImgRef.current) return;
      const frame = CAPA_WRITING_ORDER[writingStepRef.current];
      const delay = CAPA_WRITING_DELAYS[writingStepRef.current];
      capaWritingImgRef.current.style.transform = getWritingFrameTransform(frame);
      writingStepRef.current = (writingStepRef.current + 1) % CAPA_WRITING_ORDER.length;
      writingFrameTimerRef.current = window.setTimeout(tick, delay);
    };
    tick();
  }

  const activePalette =
    COVER_PALETTES.find((p) => p.id === coverId) ?? COVER_PALETTES[0];

  const trimmedName = displayName.trim();
  const hasTypedName = trimmedName.length > 0;
  const coverNameSizeClass =
    trimmedName.length > 26
      ? "text-[13px] leading-snug"
      : trimmedName.length > 16
        ? "text-[15px] leading-snug"
        : "text-[18px] leading-snug";

  const capaMessage = hasTypedName
    ? t.onboarding.capaGreeting(
        trimmedName.length > 18 ? `${trimmedName.slice(0, 18)}…` : trimmedName
      )
    : t.onboarding.capaIdle;

  function handleSelectCover(id: CoverPaletteId) {
    setCoverId(id);
    try {
      window.localStorage.setItem(COVER_COLOR_STORAGE_KEY, id);
    } catch {
      // ignore storage errors
    }
  }

  function handleStagePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 10, ry: nx * 12 });
  }

  function handleStagePointerLeave() {
    setTilt(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!trimmedName) {
      setError(t.onboarding.missingNameError);
      return;
    }

    setSubmitting(true);
    try {
      const prevWeekStartDay = me?.ledger.weekStartDay ?? DEFAULT_WEEK_START_DAY;
      const updated = await apiFetch<SessionInfo>("/api/v1/me", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: trimmedName,
          weekStartDay,
        }),
      });
      applyProfileUpdate(updated, prevWeekStartDay !== weekStartDay);
    } catch (err) {
      setError(formatApiErrorMessage(err, locale, t.onboarding.saveFailedFallback));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    if (signingOut || submitting) return;
    setSigningOut(true);
    try {
      await apiFetch("/api/v1/sessions/logout", { method: "POST" }).catch(() => {});
    } finally {
      clearSession(null);
      setSigningOut(false);
    }
  }

  const baseRotateZ = hasTypedName ? -2.2 : -4.8;
  const notebookTransform = tilt
    ? `perspective(950px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) rotateZ(${(baseRotateZ * 0.45).toFixed(2)}deg) scale(1.02)`
    : `perspective(950px) rotateX(2deg) rotateY(-4deg) rotateZ(${baseRotateZ}deg) scale(${hasTypedName ? 1.015 : 1})`;

  return (
    <div className="min-h-screen px-4 py-5 sm:px-8 sm:py-7">
      {/* Compact single-line masthead */}
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#E6C88C] bg-[#FFFDF6] p-1 shadow-[0_3px_0_#E6C88C]">
            <img
              src="/brand-logo.png"
              alt={t.brand.logoAlt}
              className="h-full w-full object-contain"
            />
          </div>
          <span className="font-display text-[22px] font-extrabold tracking-tight text-island-bark">
            {t.brand.name}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Quick Language Toggle (Chibi Flag Option 1) */}
          <button
            type="button"
            onClick={() => setLocale(locale === "vi" ? "en" : "vi")}
            aria-label={locale === "vi" ? "Switch to English" : "Chuyển sang Tiếng Việt"}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border-2 border-island-border bg-island-card px-3 text-[13px] font-extrabold text-island-bark shadow-[0_2px_0_var(--island-border)] transition-transform duration-150 ease-out hover:bg-island-sand active:translate-y-[1px]"
          >
            <ChibiFlagIcon locale={locale} />
            <span>{locale === "vi" ? "VI" : "EN"}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? t.nav.switchToDay : t.nav.switchToNight}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-card text-island-bark shadow-[0_2px_0_var(--island-border)] transition-transform duration-150 ease-out hover:bg-island-sand active:translate-y-[1px]"
          >
            {theme === "dark" ? (
              <Sun className="h-[18px] w-[18px] text-island-honey" />
            ) : (
              <Moon className="h-[18px] w-[18px] text-island-bark-muted" />
            )}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut || submitting}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border-2 border-island-border bg-island-card px-3.5 text-[13px] font-extrabold text-island-bark-muted shadow-[0_2px_0_var(--island-border)] transition-colors duration-150 ease-out hover:bg-island-sand hover:text-island-bark disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.onboarding.signOutBtn}</span>
          </button>
        </div>
      </header>

      {/* Main Centered Framed Onboarding Card */}
      <main className="mx-auto flex min-h-[calc(100vh-96px)] max-w-5xl items-center justify-center py-6 sm:py-10">
        <IslandCard
          padding="lg"
          className="w-full rounded-[36px] p-5 sm:p-8 lg:p-10"
        >
          <div className="grid w-full grid-cols-1 items-center gap-8 md:grid-cols-[minmax(300px,400px)_minmax(300px,1fr)] md:gap-10 lg:gap-14">
            {/* Left Column: Mint Dot-Grid Journal Stage + Capa Greeting */}
            <div className="mx-auto flex w-full max-w-[400px] flex-col gap-3.5">
              <div
                onPointerMove={handleStagePointerMove}
                onPointerLeave={handleStagePointerLeave}
                className="relative flex aspect-[1/1.02] w-full items-center justify-center overflow-hidden rounded-[30px] border-2 border-island-leaf-soft-border bg-island-leaf-soft p-7 shadow-[0_5px_0_var(--island-border)]"
                style={{
                  backgroundImage:
                    theme === "dark"
                      ? "radial-gradient(rgba(167, 224, 184, 0.14) 1.5px, transparent 1.5px)"
                      : "radial-gradient(rgba(45, 114, 79, 0.14) 1.5px, transparent 1.5px)",
                  backgroundSize: "16px 16px",
                }}
              >
                {/* Soft grounded desk shadow beneath the journal */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-7 h-9 w-52 rounded-full blur-xl transition-transform duration-200 ease-out"
                  style={{
                    background:
                      theme === "dark"
                        ? "rgba(0, 0, 0, 0.45)"
                        : "rgba(28, 72, 52, 0.22)",
                    transform: tilt
                      ? `translate(${(-tilt.ry * 1.1).toFixed(1)}px, ${(tilt.rx * 0.6).toFixed(1)}px)`
                      : undefined,
                  }}
                />

                {/* 3D Linen Hardcover Journal */}
                <div
                  className="relative aspect-[3/3.88] w-[212px] sm:w-[232px] will-change-transform motion-reduce:transform-none"
                  style={{
                    transform: notebookTransform,
                    transition: "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                >
                  {/* Back cover board peek */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 translate-x-[10px] translate-y-[10px] rounded-[20px] rounded-l-[10px] border-2"
                    style={{
                      backgroundColor: activePalette.backBoardBg,
                      borderColor: activePalette.backBoardBorder,
                    }}
                  />

                  {/* Multi-layer fanned cream parchment pages */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 translate-x-[6px] translate-y-[6px] overflow-hidden rounded-[19px] rounded-l-[10px] border-2 bg-[#FCF7E8]"
                    style={{ borderColor: activePalette.coverBorder }}
                  >
                    <div className="absolute inset-y-2 right-[3px] w-[1.5px] bg-[#E8DEC4]" />
                    <div className="absolute inset-y-2 right-[6px] w-[1px] bg-[#EFE7D2]" />
                    <div className="absolute inset-x-3 bottom-[3px] h-[1.5px] bg-[#E8DEC4]" />
                  </div>

                  {/* Front Linen Hardcover */}
                  <div
                    className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-[19px] rounded-l-[9px] border-2 px-5 py-6"
                    style={{
                      borderColor: activePalette.coverBorder,
                      background: activePalette.coverGradient,
                      boxShadow:
                        "inset 0 2px 0 rgba(255,255,255,0.22), inset -4px -4px 14px rgba(10,36,25,0.28)",
                    }}
                  >
                    {/* Subtle linen fabric weave texture */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-[0.09]"
                      style={{
                        backgroundImage:
                          "repeating-linear-gradient(45deg, #ffffff 0px, #ffffff 1px, transparent 1px, transparent 5px), repeating-linear-gradient(-45deg, #000000 0px, #000000 1px, transparent 1px, transparent 5px)",
                      }}
                    />

                    {/* Leather-feel spine with raised binding ribs */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-[18px] border-r border-black/25"
                      style={{ background: activePalette.spineGradient }}
                    >
                      <div className="absolute inset-x-0.5 top-9 h-[3px] rounded-full bg-white/15 shadow-[0_1px_0_rgba(0,0,0,0.35)]" />
                      <div className="absolute inset-x-0.5 bottom-9 h-[3px] rounded-full bg-white/15 shadow-[0_1px_0_rgba(0,0,0,0.35)]" />
                    </div>

                    {/* Debossed groove + stitched seam next to spine */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-y-0 left-[18px] w-[3px] bg-gradient-to-r from-black/20 to-white/10"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-y-3.5 left-[25px] w-px border-l border-dashed border-white/30"
                    />

                    {/* Brass corner protectors */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 28 28"
                      className="pointer-events-none absolute right-0 top-0 h-7 w-7"
                    >
                      <path
                        d="M4 0H28V24C21 20 8 7 4 0Z"
                        fill="#E8B44C"
                        opacity="0.88"
                      />
                      <path
                        d="M9 0H28V19"
                        fill="none"
                        stroke="#FFF1C2"
                        strokeWidth="1"
                        opacity="0.65"
                      />
                    </svg>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 28 28"
                      className="pointer-events-none absolute bottom-0 right-0 h-7 w-7"
                    >
                      <path
                        d="M28 4V28H4C8 21 21 8 28 4Z"
                        fill="#D99F38"
                        opacity="0.88"
                      />
                    </svg>

                    {/* Vertical elastic closure strap */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 right-3.5 w-[10px] border-x shadow-[0_0_6px_rgba(0,0,0,0.25)]"
                      style={{
                        background: activePalette.strapGradient,
                        borderColor: activePalette.strapBorder,
                      }}
                    />

                    {/* Silk bookmark ribbon */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 30 62"
                      className="pointer-events-none absolute right-9 top-0 h-[54px] w-[25px] drop-shadow-[0_3px_3px_rgba(0,0,0,0.24)]"
                    >
                      <path
                        d="M2 0H28V57L15 46L2 57V0Z"
                        fill={activePalette.ribbonFill}
                        stroke={activePalette.ribbonStroke}
                        strokeWidth="1.5"
                      />
                      <path
                        d="M15 0V45"
                        stroke={activePalette.ribbonStitch}
                        strokeWidth="1.2"
                        strokeDasharray="2.5 2.5"
                        opacity="0.85"
                      />
                    </svg>

                    {/* Double-framed Cream Cotton Bookplate */}
                    <div className="relative z-10 ml-2 mr-3 w-[82%] rounded-[15px] border border-[#DFD2B5] bg-[#FFFDF6] p-[5px] shadow-[0_4px_0_rgba(14,45,33,0.3),0_10px_20px_rgba(10,36,25,0.18)]">
                      <div className="flex flex-col items-center rounded-[11px] border border-[#EDE3CB] bg-gradient-to-b from-[#FFFDF7] to-[#FAF3E1] px-3 py-4 text-center">
                        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-2xl border border-[#E6C88C]/90 bg-[#FFFDF6] p-1 shadow-[0_2px_0_#E6C88C]/50">
                          <img
                            src="/brand-logo.png"
                            alt=""
                            aria-hidden="true"
                            className="h-full w-full object-contain"
                          />
                        </div>

                        <p className="font-display text-[17px] font-extrabold leading-tight tracking-tight text-[#3A271B]">
                          {t.brand.name}
                        </p>

                        {/* Botanical leaf flourish divider */}
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 64 12"
                          className="my-2 h-3 w-14"
                          style={{ color: activePalette.accentLeaf }}
                        >
                          <line
                            x1="2"
                            y1="6"
                            x2="23"
                            y2="6"
                            stroke="#DFD2B5"
                            strokeWidth="1.2"
                            strokeLinecap="round"
                          />
                          <path
                            d="M32 10C29 7 28 4 32 1C36 4 35 7 32 10Z"
                            fill="currentColor"
                            opacity="0.85"
                          />
                          <line
                            x1="41"
                            y1="6"
                            x2="62"
                            y2="6"
                            stroke="#DFD2B5"
                            strokeWidth="1.2"
                            strokeLinecap="round"
                          />
                        </svg>

                        {/* Live typed owner signature slot */}
                        <div className="flex min-h-[30px] w-full flex-col items-center justify-center px-1">
                          <p
                            data-testid="notebook-live-name"
                            className={`max-w-full break-words font-extrabold transition-colors duration-150 line-clamp-2 ${coverNameSizeClass} ${
                              hasTypedName ? "text-[#2E2016]" : "text-[#AFA08D]"
                            }`}
                          >
                            {hasTypedName ? trimmedName : t.onboarding.coverPlaceholder}
                            {!hasTypedName ? (
                              <span
                                aria-hidden="true"
                                className="ml-0.5 inline-block h-[15px] w-[2px] animate-pulse rounded-full bg-island-leaf align-middle"
                              />
                            ) : null}
                          </p>
                          <div
                            aria-hidden="true"
                            className="mt-1 h-[1.5px] w-4/5 rounded-full transition-colors duration-150"
                            style={{
                              backgroundColor: hasTypedName
                                ? activePalette.accentLeaf
                                : "#E2D6BE",
                              opacity: hasTypedName ? 0.5 : 1,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Capa Companion Greeting Row */}
              <div className="flex items-center gap-3 rounded-[22px] border-2 border-island-border/80 bg-island-sand/75 px-3.5 py-2.5">
                <div
                  aria-hidden="true"
                  className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl border-2 border-island-border bg-island-card shadow-[0_2px_0_var(--island-border)]"
                >
                  <div
                    ref={capaIdleRef}
                    className="h-full w-full"
                    style={{
                      backgroundImage: "url('/capa/capa-sheet-96.webp')",
                      backgroundSize: "800% 100%",
                      backgroundPosition: "0% 0%",
                      backgroundRepeat: "no-repeat",
                      imageRendering: "pixelated",
                    }}
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    ref={capaWritingImgRef}
                    src={CAPA_WRITING_SHEET_SRC}
                    alt=""
                    draggable={false}
                    decoding="async"
                    className="pointer-events-none absolute left-0 top-0 h-[200%] w-[300%] max-w-none select-none"
                    style={{ visibility: "hidden", willChange: "transform" }}
                  />
                </div>
                <p className="min-w-0 text-[13.5px] font-bold leading-snug text-island-bark">
                  {capaMessage}
                </p>
              </div>
            </div>

            {/* Right Column: Clean Form + Cover Color Picker + Sync Footnote */}
            <div className="mx-auto w-full max-w-[420px] md:mx-0">
              <h1 className="font-display text-[34px] font-extrabold leading-[1.08] tracking-[-0.025em] text-island-bark sm:text-[42px]">
                {t.onboarding.title}
              </h1>
              <p className="mt-2.5 max-w-[38ch] text-[15px] font-semibold leading-relaxed text-island-bark-muted">
                {t.onboarding.subtitle}
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                <IslandInput
                  label={t.onboarding.displayNameLabel}
                  placeholder={t.onboarding.displayNamePlaceholder}
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    triggerCapaWriting();
                    if (error) setError(null);
                  }}
                  maxLength={60}
                  autoComplete="name"
                  autoFocus
                  required
                />

                {/* Interactive Cover Color Selector (8 tactile swatches) */}
                <div>
                  <div className="mb-2.5 flex items-baseline justify-between gap-2">
                    <span className="text-[13.5px] font-extrabold text-island-bark">
                      {t.onboarding.coverColorLabel}
                    </span>
                    <span className="text-[13px] font-bold text-island-bark-muted">
                      {t.onboarding.colors[coverId]}
                    </span>
                  </div>
                  <div
                    role="radiogroup"
                    aria-label={t.onboarding.coverColorLabel}
                    className="flex flex-wrap items-center gap-2.5"
                  >
                    {COVER_PALETTES.map((palette) => {
                      const selected = palette.id === coverId;
                      const label = t.onboarding.colors[palette.id];
                      return (
                        <button
                          key={palette.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          aria-label={label}
                          title={label}
                          onClick={() => handleSelectCover(palette.id)}
                          className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 transition-transform duration-150 ease-out hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf focus-visible:ring-offset-2 ${
                            selected
                              ? "scale-105 ring-2 ring-island-bark ring-offset-2 ring-offset-island-card"
                              : "opacity-90 hover:opacity-100"
                          }`}
                          style={{
                            backgroundColor: palette.swatch,
                            borderColor: palette.swatchRing,
                            boxShadow: selected
                              ? "0 3px 0 rgba(0,0,0,0.18)"
                              : "0 2px 0 rgba(0,0,0,0.12)",
                          }}
                        >
                          {selected ? (
                            <Check className="h-4 w-4 stroke-[3] text-white" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Week Start Day Picker */}
                <WeekStartDayPicker
                  value={weekStartDay}
                  onChange={setWeekStartDay}
                  label={t.onboarding.weekStartLabel}
                  locale={locale}
                  disabled={submitting}
                />

                {error ? (
                  <div className="rounded-[16px] border-2 border-island-coral-soft-border bg-island-coral-soft px-3.5 py-2.5 text-sm font-bold text-island-coral">
                    {error}
                  </div>
                ) : null}

                <div className="pt-1">
                  <IslandButton
                    type="submit"
                    variant="leaf"
                    size="lg"
                    fullWidth
                    disabled={submitting || !hasTypedName}
                  >
                    <span>
                      {submitting
                        ? t.onboarding.submittingBtn
                        : t.onboarding.submitBtn}
                    </span>
                    {!submitting ? <ArrowRight className="h-4 w-4" /> : null}
                  </IslandButton>

                  <p className="mt-3.5 flex items-center justify-center gap-1.5 text-[13px] font-bold text-island-bark-muted">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-island-leaf" />
                    <span>{t.onboarding.syncFootnote}</span>
                  </p>
                </div>
              </form>
            </div>
          </div>
        </IslandCard>
      </main>
    </div>
  );
}
