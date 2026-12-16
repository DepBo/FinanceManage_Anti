"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, LogOut, Moon, Sun } from "lucide-react";
import {
  CapaHeroMascot,
  WelcomeScenery,
} from "@/components/onboarding/capa-welcome-art";
import {
  useIslandApp,
  type SessionInfo,
} from "@/components/providers/island-app-provider";
import { DEFAULT_WEEK_START_DAY, type WeekStartDay } from "@/lib/dates";
import { apiFetch } from "@/lib/client-api";
import { formatApiErrorMessage, getAppMessages } from "@/lib/i18n";
import { getWeekdayName } from "@/components/onboarding/onboarding-steps";

const WEEK_DAYS: readonly WeekStartDay[] = [1, 2, 3, 4, 5, 6, 7];

export function WelcomeModal({
  isEditingFromGuide = false,
  onCompleted,
}: {
  isEditingFromGuide?: boolean;
  onCompleted: () => void;
}) {
  const {
    me,
    locale,
    theme,
    themeHydrated,
    toggleTheme,
    applyProfileUpdate,
    clearSession,
  } = useIslandApp();

  const t = getAppMessages(locale);
  const dark = themeHydrated && theme === "dark";

  const [displayName, setDisplayName] = useState(() =>
    isEditingFromGuide ? me?.ledger.displayName ?? "" : ""
  );
  const [weekStartDay, setWeekStartDay] = useState<WeekStartDay>(
    me?.ledger.weekStartDay ?? DEFAULT_WEEK_START_DAY
  );
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setWeekStartDay(me?.ledger.weekStartDay ?? DEFAULT_WEEK_START_DAY);
    if (isEditingFromGuide && me?.ledger.displayName) {
      setDisplayName(me.ledger.displayName);
    }
  }, [isEditingFromGuide, me?.ledger.displayName, me?.ledger.weekStartDay]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = displayName.trim();
    if (!cleaned) {
      setError(
        locale === "en"
          ? "Enter a name so Capa knows what to call you."
          : "Nhập tên để Capa biết cách gọi bạn nhé."
      );
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const prevWeekStart = me?.ledger.weekStartDay ?? DEFAULT_WEEK_START_DAY;
      const updated = await apiFetch<SessionInfo>("/api/v1/me", {
        method: "PATCH",
        body: JSON.stringify({ displayName: cleaned, weekStartDay }),
      });
      applyProfileUpdate(updated, weekStartDay !== prevWeekStart);
      onCompleted();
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
      await apiFetch("/api/v1/auth/logout", { method: "POST" });
    } catch {
      // Clear local session regardless
    } finally {
      clearSession(null);
      setSigningOut(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col">
      <WelcomeScenery dark={dark} />

      {/* Top Bar */}
      <header className="relative z-10 flex items-center justify-between gap-3 px-4 py-4 sm:px-8 sm:py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#E6C88C] bg-[#FFFDF6] p-1 shadow-[0_3px_0_#E6C88C]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand-logo.png"
              alt={t.brand.logoAlt}
              className="h-full w-full object-contain"
            />
          </div>
          <span
            className={`font-display text-xl font-black tracking-tight sm:text-2xl ${
              dark ? "text-[#F7EFE2]" : "text-[#432B21]"
            }`}
          >
            {t.brand.name}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              dark
                ? locale === "en"
                  ? "Switch to Day Island"
                  : "Chuyển sang Đảo sáng"
                : locale === "en"
                  ? "Switch to Night Island"
                  : "Chuyển sang Đảo Đêm"
            }
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-2xl border-2 border-island-border bg-island-card/95 px-3 text-xs font-extrabold text-island-bark shadow-[0_2px_0_var(--island-border)] transition-transform hover:brightness-95 active:scale-95"
          >
            {dark ? (
              <Sun className="h-4 w-4 text-island-honey" />
            ) : (
              <Moon className="h-4 w-4 text-island-bark-muted" />
            )}
            <span className="hidden sm:inline">
              {dark
                ? locale === "en"
                  ? "Day Island"
                  : "Đảo sáng"
                : locale === "en"
                  ? "Night Island"
                  : "Đảo Đêm"}
            </span>
          </button>

          {!isEditingFromGuide ? (
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut || submitting}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-2xl border-2 border-island-border bg-island-card/95 px-3 text-xs font-extrabold text-island-bark shadow-[0_2px_0_var(--island-border)] transition-transform hover:brightness-95 active:scale-95 disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">{t.onboarding.signOutBtn}</span>
            </button>
          ) : null}
        </div>
      </header>

      {/* Centered Codex Welcome Modal */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-3.5 pb-8 pt-2">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="capa-welcome-title"
          className="w-full max-w-[462px] overflow-hidden rounded-[32px] border-2 border-[#503828] bg-island-card text-island-bark shadow-[0_6px_0_#503828,0_22px_65px_rgba(16,63,66,0.22)] dark:border-island-border dark:shadow-[0_6px_0_var(--island-border),0_22px_65px_rgba(0,0,0,0.45)]"
        >
          {/* Capa Island Hero Banner */}
          <div
            className="relative h-[clamp(124px,23dvh,182px)] overflow-hidden"
            style={{
              background: dark
                ? "linear-gradient(#24355B, #304A6E 78%, #1F6D78 78%, #16515D)"
                : "linear-gradient(#AFEDFD, #EFFACF 78%, #57DFD9 78%, #35C4BF)",
            }}
          >
            {/* Soft Hero Clouds */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-12 top-[48%] h-11 w-36 rounded-full"
              style={{
                background: dark ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.68)",
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-14 top-[26%] h-11 w-36 rounded-full"
              style={{
                background: dark ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.68)",
              }}
            />
            <div className="relative z-10 h-full w-full">
              <CapaHeroMascot dark={dark} />
            </div>
          </div>

          {/* Setup Form */}
          <form onSubmit={handleSubmit} className="px-6 pb-7 pt-5 sm:px-8" noValidate>
            <h1
              id="capa-welcome-title"
              className="text-center font-display text-[26px] font-black leading-tight tracking-tight text-island-bark sm:text-[28px]"
            >
              {locale === "en" ? "Welcome to the island!" : "Chào mừng bạn lên đảo!"}
            </h1>
            <p className="mt-1.5 text-center text-sm font-bold text-island-bark-muted sm:text-[15px]">
              {locale === "en"
                ? "I'm Capa. Let's get acquainted!"
                : "Mình là Capa. Làm quen chút nhé!"}
            </p>

            <div className="mt-5">
              <label
                htmlFor="capa-welcome-name"
                className="mb-1.5 block text-[14.5px] font-extrabold text-island-bark"
              >
                {locale === "en" ? "What should Capa call you?" : "Capa gọi bạn là gì?"}
              </label>
              <input
                ref={inputRef}
                id="capa-welcome-name"
                type="text"
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  if (error) setError(null);
                }}
                maxLength={60}
                autoComplete="given-name"
                disabled={submitting}
                placeholder={
                  locale === "en" ? "Enter your name or nickname" : "Nhập tên hoặc biệt danh"
                }
                className="h-12 w-full rounded-[14px] border-2 border-island-border bg-island-input px-3.5 text-[15px] font-bold text-island-bark outline-none transition-colors placeholder:text-island-bark-muted/70 focus:border-island-leaf"
              />
              {error ? (
                <p role="alert" className="mt-1.5 text-xs font-extrabold text-island-coral">
                  {error}
                </p>
              ) : null}
            </div>

            <div className="mt-4">
              <label
                htmlFor="capa-welcome-day"
                className="mb-1.5 block text-[14.5px] font-extrabold text-island-bark"
              >
                {locale === "en" ? "Week starts on" : "Ngày bắt đầu tuần"}
              </label>
              <select
                id="capa-welcome-day"
                value={weekStartDay}
                onChange={(e) => setWeekStartDay(Number(e.target.value) as WeekStartDay)}
                disabled={submitting}
                className="h-12 w-full cursor-pointer rounded-[14px] border-2 border-island-border bg-island-input px-3.5 text-[15px] font-bold text-island-bark outline-none transition-colors focus:border-island-leaf"
              >
                {WEEK_DAYS.map((day) => (
                  <option key={day} value={day}>
                    {getWeekdayName(day, locale)}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs font-bold text-island-bark-muted">
                {locale === "en"
                  ? "Capa calculates your weekly cashflow starting from this day."
                  : "Capa sẽ tính thu chi hằng tuần từ ngày này."}
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-[16px] border-2 border-island-leaf-deep bg-island-leaf px-5 text-[15.5px] font-black text-white shadow-[0_3px_0_var(--island-leaf-deep)] transition-all hover:brightness-105 active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-65"
            >
              <span>
                {submitting
                  ? t.onboarding.submittingBtn
                  : locale === "en"
                    ? "Explore the island"
                    : "Khám phá đảo"}
              </span>
              {!submitting ? <ArrowRight className="h-4 w-4" /> : null}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
