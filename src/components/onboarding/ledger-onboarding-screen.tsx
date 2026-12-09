"use client";

import { useState, type FormEvent } from "react";
import { LogOut, Moon, Sparkles, Sun } from "lucide-react";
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

  const trimmedName = displayName.trim();
  const hasTypedName = trimmedName.length > 0;
  const coverNameSizeClass =
    trimmedName.length > 26
      ? "text-[13px] leading-snug"
      : trimmedName.length > 16
        ? "text-[15px] leading-snug"
        : "text-[17px] leading-snug";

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

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 sm:py-8">
      {/* Minimal top bar */}
      <header className="mx-auto flex max-w-4xl items-center justify-between border-b-2 border-island-border/60 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl border-2 border-[#F8A6B2] bg-[#FFF5F6] p-1 shadow-[0_2px_0_#F8A6B2]">
            <img
              src="/brand-logo.svg"
              alt={t.brand.logoAlt}
              className="h-full w-full object-contain"
            />
          </div>
          <span className="font-display text-xl font-extrabold text-island-bark">
            {t.brand.name}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? t.nav.switchToDay : t.nav.switchToNight}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-card text-island-bark shadow-[0_2px_0_var(--island-border)] transition-transform hover:bg-island-sand active:translate-y-[1px]"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-island-honey" />
            ) : (
              <Moon className="h-4 w-4 text-island-bark-muted" />
            )}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut || submitting}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border-2 border-island-border bg-island-card px-3 text-xs font-extrabold text-island-bark-muted shadow-[0_2px_0_var(--island-border)] transition-colors hover:bg-island-sand hover:text-island-bark disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t.onboarding.signOutBtn}</span>
          </button>
        </div>
      </header>

      {/* Main 2-column onboarding stage */}
      <main className="mx-auto flex min-h-[calc(100vh-112px)] max-w-4xl items-center justify-center py-8 sm:py-12">
        <div className="grid w-full grid-cols-1 items-center gap-8 md:grid-cols-[minmax(280px,380px)_minmax(300px,1fr)] md:gap-12">
          {/* Left: Interactive Illustrated Notebook */}
          <div className="mx-auto w-full max-w-[360px]">
            <div
              className="relative flex aspect-[1/1.02] w-full items-center justify-center overflow-hidden rounded-[32px] border-2 border-island-leaf-soft-border bg-island-leaf-soft p-8 shadow-[0_6px_0_var(--island-border)]"
              style={{
                backgroundImage:
                  theme === "dark"
                    ? "radial-gradient(rgba(167, 224, 184, 0.14) 1.5px, transparent 1.5px)"
                    : "radial-gradient(rgba(45, 114, 79, 0.14) 1.5px, transparent 1.5px)",
                backgroundSize: "16px 16px",
              }}
            >
              {/* Soft ground shadow under notebook */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-7 h-6 w-48 rounded-full bg-black/10 blur-md"
              />

              {/* Notebook body */}
              <div
                className={`group relative w-[206px] sm:w-[222px] aspect-[3/3.85] transition-transform duration-300 ease-out ${
                  hasTypedName ? "-rotate-[3deg] scale-[1.015]" : "-rotate-[5.5deg]"
                } hover:-rotate-[2deg]`}
              >
                {/* Stacked paper pages peeking at right & bottom */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 translate-x-[6px] translate-y-[6px] rounded-[18px] rounded-l-[10px] border-2 border-[#235440] bg-[#FBF6E8] shadow-[0_8px_18px_rgba(35,84,64,0.18)]"
                >
                  {/* Subtle page line grooves */}
                  <div className="absolute inset-y-3 right-[2px] w-[2px] rounded-full bg-[#E5DEC9]" />
                </div>

                {/* Front cover */}
                <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-[18px] rounded-l-[9px] border-2 border-[#1F4B39] bg-gradient-to-br from-[#357A5F] via-[#2B6850] to-[#235642] px-5 py-6 shadow-[inset_0_2px_0_rgba(255,255,255,0.18)]">
                  {/* Spine band on the left */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-4 border-r border-black/20 bg-gradient-to-r from-[#1D4837] to-[#275C47]"
                  />
                  {/* Subtle stitched line next to spine */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-y-3 left-[21px] w-px border-l border-dashed border-white/20"
                  />

                  {/* Golden honey bookmark ribbon */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 28 54"
                    className="absolute right-5 top-0 h-[48px] w-[24px] drop-shadow-[0_2px_2px_rgba(0,0,0,0.2)]"
                  >
                    <path
                      d="M2 0H26V50L14 40L2 50V0Z"
                      fill="#F2B449"
                      stroke="#C98622"
                      strokeWidth="1.5"
                    />
                    <path d="M6 0H10V42L6 45V0Z" fill="#FFD37A" opacity="0.55" />
                  </svg>

                  {/* Center cream paper label */}
                  <div className="relative z-10 ml-2 flex w-[84%] flex-col items-center rounded-[14px] border border-[#E7DEC4] bg-[#FFFBF0] px-3.5 py-4 text-center shadow-[0_3px_0_rgba(20,56,42,0.24)]">
                    <div className="mb-1.5 flex h-8 w-8 items-center justify-center rounded-xl border border-[#F8A6B2]/80 bg-[#FFF5F6] p-1">
                      <img
                        src="/brand-logo.svg"
                        alt=""
                        aria-hidden="true"
                        className="h-full w-full object-contain"
                      />
                    </div>

                    <p className="font-display text-[17px] font-extrabold leading-tight tracking-tight text-[#3E2B1E]">
                      {t.brand.name}
                    </p>

                    <div
                      aria-hidden="true"
                      className="my-2 h-px w-10 rounded-full bg-[#E5D7BC]"
                    />

                    {/* Live typed display name preview */}
                    <div className="flex min-h-[26px] w-full items-center justify-center px-1">
                      <p
                        data-testid="notebook-live-name"
                        className={`max-w-full break-words font-bold transition-all duration-150 line-clamp-2 ${coverNameSizeClass} ${
                          hasTypedName ? "text-[#3E2B1E]" : "text-[#A79886]"
                        }`}
                      >
                        {hasTypedName ? trimmedName : t.onboarding.coverPlaceholder}
                        {!hasTypedName ? (
                          <span
                            aria-hidden="true"
                            className="ml-0.5 inline-block h-[14px] w-[2px] animate-pulse rounded-full bg-island-leaf align-middle"
                          />
                        ) : null}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Display Name Form */}
          <div className="mx-auto w-full max-w-md md:mx-0">
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-island-bark sm:text-[38px] sm:leading-tight">
              {t.onboarding.title}
            </h1>
            <p className="mt-2 text-[15px] font-semibold text-island-bark-muted">
              {t.onboarding.subtitle}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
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
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-island-bark-muted">
                  <Sparkles className="h-3.5 w-3.5 text-island-honey" />
                  <span>{t.onboarding.liveHint}</span>
                </p>
              </div>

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
                {submitting ? t.onboarding.submittingBtn : t.onboarding.submitBtn}
              </IslandButton>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
