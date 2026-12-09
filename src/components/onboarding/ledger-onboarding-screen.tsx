"use client";

import { useState, type FormEvent, type PointerEvent } from "react";
import { ArrowRight, LogOut, Moon, Sun } from "lucide-react";
import { IslandButton } from "@/components/ui/island-button";
import { IslandInput } from "@/components/ui/island-input";
import {
  useIslandApp,
  type SessionInfo,
} from "@/components/providers/island-app-provider";
import { apiFetch } from "@/lib/client-api";
import { formatApiErrorMessage, getAppMessages } from "@/lib/i18n";

export function LedgerOnboardingScreen() {
  const { locale, theme, toggleTheme, updateSession, clearSession } = useIslandApp();
  const t = getAppMessages(locale);

  // Always start blank for both Email and Google first-time users
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tilt, setTilt] = useState<{ rx: number; ry: number } | null>(null);

  const trimmedName = displayName.trim();
  const hasTypedName = trimmedName.length > 0;
  const coverNameSizeClass =
    trimmedName.length > 26
      ? "text-[13px] leading-snug"
      : trimmedName.length > 16
        ? "text-[15px] leading-snug"
        : "text-[18px] leading-snug";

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
      const updated = await apiFetch<SessionInfo>("/api/v1/me", {
        method: "PATCH",
        body: JSON.stringify({ displayName: trimmedName }),
      });
      updateSession(updated);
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
    <div className="relative min-h-screen overflow-hidden px-4 py-5 sm:px-8 sm:py-7">
      {/* Subtle sunlit island ambient backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            theme === "dark"
              ? "radial-gradient(640px circle at 24% 46%, rgba(78, 159, 104, 0.16), transparent 68%), radial-gradient(520px circle at 82% 22%, rgba(242, 184, 75, 0.10), transparent 64%)"
              : "radial-gradient(680px circle at 24% 48%, rgba(169, 224, 184, 0.36), transparent 66%), radial-gradient(560px circle at 82% 18%, rgba(250, 214, 134, 0.24), transparent 62%)",
        }}
      />

      {/* Compact single-line borderless masthead */}
      <header className="mx-auto flex max-w-5xl items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#F8A6B2] bg-[#FFF5F6] p-1.5 shadow-[0_3px_0_#F8A6B2]">
            <img
              src="/brand-logo.svg"
              alt={t.brand.logoAlt}
              className="h-full w-full object-contain"
            />
          </div>
          <span className="font-display text-[22px] font-extrabold tracking-tight text-island-bark">
            {t.brand.name}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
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
            <span>{t.onboarding.signOutBtn}</span>
          </button>
        </div>
      </header>

      {/* Main asymmetric editorial onboarding stage */}
      <main className="mx-auto flex min-h-[calc(100vh-96px)] max-w-5xl items-center justify-center py-8 sm:py-10">
        <div className="grid w-full grid-cols-1 items-center gap-10 md:grid-cols-[minmax(310px,430px)_minmax(300px,1fr)] md:gap-14 lg:gap-16">
          {/* Left: Tactile Sunlit Island Journal Stage */}
          <div className="mx-auto w-full max-w-[420px]">
            <div
              onPointerMove={handleStagePointerMove}
              onPointerLeave={handleStagePointerLeave}
              className="relative flex aspect-[1/1.02] w-full items-center justify-center overflow-hidden rounded-[36px] border-2 border-island-border p-8 shadow-[0_10px_0_var(--island-border)]"
              style={{
                background:
                  theme === "dark"
                    ? "linear-gradient(150deg, #27372D 0%, #1F2B24 55%, #2A251D 100%)"
                    : "linear-gradient(150deg, #E2F4E6 0%, #EDF8EC 52%, #FBF3DF 100%)",
              }}
            >
              {/* Subtle craft dot-grid overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-70"
                style={{
                  backgroundImage:
                    theme === "dark"
                      ? "radial-gradient(rgba(182, 232, 198, 0.16) 1.35px, transparent 1.35px)"
                      : "radial-gradient(rgba(38, 104, 73, 0.13) 1.35px, transparent 1.35px)",
                  backgroundSize: "18px 18px",
                }}
              />

              {/* Subtle botanical silhouette flourishes in opposite corners */}
              <svg
                aria-hidden="true"
                viewBox="0 0 120 120"
                className="pointer-events-none absolute -left-3 -top-3 h-28 w-28 opacity-25"
              >
                <path
                  d="M16 96C26 56 56 26 98 18C90 58 60 88 16 96Z"
                  fill={theme === "dark" ? "#7AD098" : "#3E8F64"}
                />
                <path
                  d="M22 92C44 68 68 44 92 24"
                  stroke={theme === "dark" ? "#1F2B24" : "#E8F6EA"}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
              <svg
                aria-hidden="true"
                viewBox="0 0 100 100"
                className="pointer-events-none absolute -bottom-3 -right-2 h-24 w-24 opacity-25"
              >
                <circle
                  cx="62"
                  cy="62"
                  r="34"
                  fill={theme === "dark" ? "#F2B84B" : "#F5C45E"}
                />
              </svg>

              {/* Soft grounded desk shadow beneath the journal */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-7 h-9 w-56 rounded-full blur-xl transition-transform duration-200 ease-out"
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
                className="relative aspect-[3/3.88] w-[224px] sm:w-[244px] will-change-transform motion-reduce:transform-none"
                style={{
                  transform: notebookTransform,
                  transition: "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              >
                {/* Back cover board peek */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 translate-x-[10px] translate-y-[10px] rounded-[20px] rounded-l-[10px] border-2 border-[#183E2E] bg-[#1E4A38]"
                />

                {/* Multi-layer fanned cream parchment pages */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 translate-x-[6px] translate-y-[6px] overflow-hidden rounded-[19px] rounded-l-[10px] border-2 border-[#204C3A] bg-[#FCF7E8]"
                >
                  <div className="absolute inset-y-2 right-[3px] w-[1.5px] bg-[#E8DEC4]" />
                  <div className="absolute inset-y-2 right-[6px] w-[1px] bg-[#EFE7D2]" />
                  <div className="absolute inset-x-3 bottom-[3px] h-[1.5px] bg-[#E8DEC4]" />
                </div>

                {/* Front Linen Hardcover */}
                <div
                  className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-[19px] rounded-l-[9px] border-2 border-[#183F2F] px-5 py-6"
                  style={{
                    background:
                      "linear-gradient(145deg, #3A8567 0%, #2B6D53 52%, #1F543F 100%)",
                    boxShadow:
                      "inset 0 2px 0 rgba(255,255,255,0.22), inset -4px -4px 14px rgba(10,36,25,0.32)",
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
                    className="absolute inset-y-0 left-0 w-[18px] border-r border-black/25 bg-gradient-to-r from-[#163B2C] via-[#1F503C] to-[#265F48]"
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
                    className="absolute inset-y-3.5 left-[25px] w-px border-l border-dashed border-[#D7F0DF]/30"
                  />

                  {/* Brass corner protectors (top-right & bottom-right) */}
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
                    <path d="M9 0H28V19" fill="none" stroke="#FFF1C2" strokeWidth="1" opacity="0.65" />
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

                  {/* Vertical elastic closure strap near right edge */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-3.5 w-[10px] border-x border-[#9F6A18]/50 shadow-[0_0_6px_rgba(0,0,0,0.28)]"
                    style={{
                      background:
                        "linear-gradient(90deg, #D99B34 0%, #F4C25B 45%, #C98A24 100%)",
                    }}
                  />

                  {/* Silk honey bookmark ribbon */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 30 62"
                    className="pointer-events-none absolute right-9 top-0 h-[56px] w-[26px] drop-shadow-[0_3px_3px_rgba(0,0,0,0.26)]"
                  >
                    <path
                      d="M2 0H28V57L15 46L2 57V0Z"
                      fill="#F3B84A"
                      stroke="#BD7E1D"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M15 0V45"
                      stroke="#FFE5A3"
                      strokeWidth="1.2"
                      strokeDasharray="2.5 2.5"
                      opacity="0.85"
                    />
                  </svg>

                  {/* Double-framed Cream Cotton Bookplate */}
                  <div className="relative z-10 ml-2 mr-3 w-[82%] rounded-[15px] border border-[#DFD2B5] bg-[#FFFDF6] p-[5px] shadow-[0_4px_0_rgba(14,45,33,0.34),0_10px_20px_rgba(10,36,25,0.22)]">
                    <div className="flex flex-col items-center rounded-[11px] border border-[#EDE3CB] bg-gradient-to-b from-[#FFFDF7] to-[#FAF3E1] px-3 py-4 text-center">
                      {/* Emblem medallion */}
                      <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-2xl border border-[#F8A6B2]/90 bg-[#FFF5F6] p-1 shadow-[0_2px_0_#F8A6B2]/50">
                        <img
                          src="/brand-logo.svg"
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
                        className="my-2 h-3 w-14 text-[#4E9F68]"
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
                          className={`mt-1 h-[1.5px] w-4/5 rounded-full transition-colors duration-150 ${
                            hasTypedName ? "bg-[#4E9F68]/45" : "bg-[#E2D6BE]"
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Clean, Focused Typography & Form */}
          <div className="mx-auto w-full max-w-[420px] md:mx-0">
            <h1 className="font-display text-[36px] font-extrabold leading-[1.08] tracking-[-0.025em] text-island-bark sm:text-[44px]">
              {t.onboarding.title}
            </h1>
            <p className="mt-3 max-w-[38ch] text-[15px] font-semibold leading-relaxed text-island-bark-muted">
              {t.onboarding.subtitle}
            </p>

            <form onSubmit={handleSubmit} className="mt-7 space-y-5">
              <IslandInput
                label={t.onboarding.displayNameLabel}
                placeholder={t.onboarding.displayNamePlaceholder}
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  if (error) setError(null);
                }}
                maxLength={60}
                autoComplete="name"
                autoFocus
                required
              />

              {error ? (
                <div className="rounded-[16px] border-2 border-island-coral-soft-border bg-island-coral-soft px-3.5 py-2.5 text-sm font-bold text-island-coral">
                  {error}
                </div>
              ) : null}

              <IslandButton
                type="submit"
                variant="leaf"
                size="lg"
                fullWidth
                disabled={submitting || !hasTypedName}
              >
                <span>
                  {submitting ? t.onboarding.submittingBtn : t.onboarding.submitBtn}
                </span>
                {!submitting ? <ArrowRight className="h-4 w-4" /> : null}
              </IslandButton>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
