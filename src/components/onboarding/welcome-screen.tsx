"use client";

import { useRef, useState, type FocusEvent, type FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff, LogIn, Mail, UserPlus } from "lucide-react";
import {
  CapaIslandStage,
  type CapaIslandHandle,
} from "@/components/capa-island/capa-island-stage";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { IslandInput } from "@/components/ui/island-input";
import { PasswordRulesChecklist } from "@/components/onboarding/password-rules-checklist";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { apiFetch } from "@/lib/client-api";
import { formatApiErrorMessage, getAppMessages } from "@/lib/i18n";
import { evaluatePasswordStrength } from "@/lib/password-policy";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

export interface LedgerCreatedPayload {
  ledger: {
    id: string;
    displayName: string;
    email?: string | null;
    timezone: string;
    needsOnboarding?: boolean;
    guideCompletedVersion?: number;
  };
  device: { id: string; deviceName: string; expiresAt: string };
  recoveryCode?: string;
}

interface WelcomeScreenProps {
  revokedNotice?: string | null;
  onAuthenticated: (payload: LedgerCreatedPayload) => void;
}

function SproutIcon({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={26}
      height={26}
      aria-hidden="true"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-[26px] w-[26px] shrink-0 ${flip ? "-scale-x-100" : ""}`}
    >
      <path d="M16 28V17" stroke="#3c7a49" strokeWidth="2.6" />
      <path
        d="M16 19C7.5 19.5 4.2 13 6 7.5C11.8 6.8 16.5 11.2 16 19Z"
        fill="#4da862"
        stroke="#2d633b"
        strokeWidth="2"
      />
      <path
        d="M16 18C15.8 10.5 20.6 6.2 26.5 7.2C27.8 12.8 24 18.8 16 18Z"
        fill="#9ce059"
        stroke="#2d633b"
        strokeWidth="2"
      />
      <path
        d="M14.5 17.2Q11.2 13.8 9.2 10.6M17.5 16.4Q20.8 13.2 23.2 10.4"
        stroke="#e9ffbc"
        strokeWidth="1.5"
        opacity=".8"
      />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={20} height={20} className="h-5 w-5 shrink-0">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.09C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}

export function WelcomeScreen({ revokedNotice, onAuthenticated }: WelcomeScreenProps) {
  const { locale, theme, toggleTheme } = useIslandApp();
  const t = getAppMessages(locale);
  const capaRef = useRef<CapaIslandHandle | null>(null);

  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (mode === "register") {
      const pwCheck = evaluatePasswordStrength(password, locale);
      if (!pwCheck.valid) {
        setError(pwCheck.errorMessage ?? t.welcome.weakPasswordFallback);
        capaRef.current?.notifyAuth("submitError");
        return;
      }
      if (password !== confirmPassword) {
        setError(t.welcome.confirmMismatch);
        capaRef.current?.notifyAuth("submitError");
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === "register") {
        const res = await apiFetch<LedgerCreatedPayload>("/api/v1/auth/register", {
          method: "POST",
          body: JSON.stringify({
            email,
            password,
            confirmPassword,
          }),
        });
        onAuthenticated(res);
      } else if (mode === "login") {
        const res = await apiFetch<LedgerCreatedPayload>("/api/v1/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        onAuthenticated(res);
      } else {
        const res = await apiFetch<{ message: string }>("/api/v1/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email }),
        });
        setInfoMessage(locale === "en" ? t.welcome.forgotSentMsg : res.message);
        capaRef.current?.notifyAuth("forgotSent");
      }
    } catch (err) {
      setError(formatApiErrorMessage(err, locale, t.common.retryError));
      capaRef.current?.notifyAuth("submitError");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setError(null);
    setInfoMessage(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError(t.welcome.missingSupabaseKey);
      capaRef.current?.notifyAuth("submitError");
      return;
    }

    setGoogleBusy(true);
    capaRef.current?.notifyAuth("googleBusy");
    try {
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (oauthErr) {
        setError(t.welcome.googleOpenFailed);
        capaRef.current?.notifyAuth("submitError");
        setGoogleBusy(false);
      }
    } catch {
      setError(t.welcome.googleConnectFailed);
      capaRef.current?.notifyAuth("submitError");
      setGoogleBusy(false);
    }
  }

  const switchMode = (next: "login" | "register" | "forgot") => {
    setMode(next);
    setError(null);
    setInfoMessage(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
    if (next === "register") capaRef.current?.notifyAuth("modeRegister");
    else if (next === "forgot") capaRef.current?.notifyAuth("modeForgot");
    else capaRef.current?.notifyAuth("modeLogin");
  };

  const handleFieldBlur = (e: FocusEvent<HTMLFormElement>) => {
    const nextFocused = e.relatedTarget as HTMLElement | null;
    if (!nextFocused || !nextFocused.matches("input, [data-capa-reveal='true']")) {
      capaRef.current?.notifyAuth("blur");
    }
  };

  const headingTitle =
    mode === "register"
      ? locale === "en"
        ? "Start your ledger!"
        : "Mở sổ cùng Capa!"
      : locale === "en"
        ? "Welcome back!"
        : "Mừng bạn về đảo!";

  return (
    <CapaIslandStage
      ref={capaRef}
      brandName={t.brand.name}
      locale={locale}
      isNight={theme === "dark"}
      onToggleTheme={toggleTheme}
    >
      {revokedNotice ? (
        <IslandCard variant="honey" padding="sm" className="mb-3">
          <p className="text-sm font-bold text-island-bark">{revokedNotice}</p>
        </IslandCard>
      ) : null}

      <div className="rounded-[32px] border-2 border-island-border bg-island-card p-[clamp(20px,2vw,28px)] shadow-[0_5px_0_var(--island-border)]">
        {mode !== "forgot" ? (
          <>
            <h1 className="mb-4 flex items-center justify-center gap-2.5 whitespace-nowrap font-display text-[clamp(21px,1.85vw,27px)] font-extrabold tracking-tight text-island-bark">
              <SproutIcon />
              <span>{headingTitle}</span>
              <SproutIcon flip />
            </h1>

            {/* Segmented pill toggle */}
            <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-full border-2 border-island-border bg-island-sand p-1">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full text-sm font-bold transition-colors ${
                  mode === "login"
                    ? "bg-island-card text-island-bark shadow-[0_2px_0_var(--island-border)]"
                    : "text-island-bark-muted hover:text-island-bark"
                }`}
              >
                <LogIn className="h-4 w-4 text-island-leaf" />
                <span>{t.welcome.loginTab}</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode("register")}
                className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full text-sm font-bold transition-colors ${
                  mode === "register"
                    ? "bg-island-card text-island-bark shadow-[0_2px_0_var(--island-border)]"
                    : "text-island-bark-muted hover:text-island-bark"
                }`}
              >
                <UserPlus className="h-4 w-4 text-island-sky-deep" />
                <span>{t.welcome.registerTab}</span>
              </button>
            </div>

            {/* Google Sign-In button */}
            <button
              type="button"
              disabled={googleBusy || submitting}
              onClick={handleGoogleSignIn}
              className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-full border-2 border-island-border bg-island-card px-4 py-2.5 text-sm font-extrabold text-island-bark shadow-[0_3px_0_var(--island-border)] transition-transform hover:bg-island-sand/50 active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <GoogleIcon />
              <span>{googleBusy ? t.welcome.googleBusy : t.welcome.continueWithGoogle}</span>
            </button>

            <div className="my-3.5 flex items-center gap-3 text-xs font-bold text-island-bark-muted">
              <span className="h-[2px] flex-1 rounded-full bg-island-border/70" />
              <span>{t.welcome.orEmail}</span>
              <span className="h-[2px] flex-1 rounded-full bg-island-border/70" />
            </div>
          </>
        ) : (
          <div className="mb-4 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => switchMode("login")}
              aria-label={t.welcome.backToLoginAria}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-sand text-island-bark hover:bg-island-cream"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="font-display text-xl font-extrabold text-island-bark">
                {t.welcome.forgotTitle}
              </h1>
              <p className="text-xs font-semibold text-island-bark-muted">
                {t.welcome.forgotDesc}
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} onBlur={handleFieldBlur} className="space-y-3">
          <IslandInput
            label={t.welcome.emailLabel}
            type="email"
            placeholder={t.welcome.emailPlaceholder}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onFocus={() => capaRef.current?.notifyAuth("emailFocus")}
            maxLength={120}
            autoComplete="email"
            required
          />

          {mode !== "forgot" ? (
            <div>
              <div className="relative">
                {mode === "login" ? (
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="absolute right-1 top-0.5 z-10 cursor-pointer text-xs font-extrabold text-island-leaf hover:underline"
                  >
                    {t.welcome.forgotLink}
                  </button>
                ) : null}
                <IslandInput
                  label={t.welcome.passwordLabel}
                  type={showPassword ? "text" : "password"}
                  placeholder={
                    mode === "register"
                      ? t.welcome.passwordPlaceholderRegister
                      : t.welcome.passwordPlaceholderLogin
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() =>
                    capaRef.current?.notifyAuth(showPassword ? "passwordReveal" : "passwordFocus")
                  }
                  minLength={mode === "register" ? 8 : 1}
                  maxLength={72}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  className="pr-11"
                  required
                />
                <button
                  type="button"
                  data-capa-reveal="true"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    const nextShow = !showPassword;
                    setShowPassword(nextShow);
                    capaRef.current?.notifyAuth(nextShow ? "passwordReveal" : "passwordFocus");
                  }}
                  aria-label={showPassword ? t.welcome.hidePasswordAria : t.welcome.showPasswordAria}
                  className="absolute bottom-2.5 right-3 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-island-bark-muted hover:bg-island-sand"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {mode === "register" ? <PasswordRulesChecklist password={password} /> : null}
            </div>
          ) : null}

          {mode === "register" ? (
            <div className="relative">
              <IslandInput
                label={t.welcome.confirmPasswordLabel}
                type={showConfirmPassword ? "text" : "password"}
                placeholder={t.welcome.confirmPasswordPlaceholder}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onFocus={() =>
                  capaRef.current?.notifyAuth(
                    showConfirmPassword ? "passwordReveal" : "passwordFocus"
                  )
                }
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                className="pr-11"
                required
              />
              <button
                type="button"
                data-capa-reveal="true"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  const nextShow = !showConfirmPassword;
                  setShowConfirmPassword(nextShow);
                  capaRef.current?.notifyAuth(nextShow ? "passwordReveal" : "passwordFocus");
                }}
                aria-label={
                  showConfirmPassword ? t.welcome.hidePasswordAria : t.welcome.showPasswordAria
                }
                className="absolute bottom-2.5 right-3 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-island-bark-muted hover:bg-island-sand"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          ) : null}

          {error ? (
            <div className="rounded-[16px] border-2 border-island-coral-soft-border bg-island-coral-soft px-3.5 py-2.5 text-sm font-bold text-island-coral">
              {error}
            </div>
          ) : null}

          {infoMessage ? (
            <div className="rounded-[16px] border-2 border-island-leaf-soft-border bg-island-leaf-soft px-3.5 py-2.5 text-sm font-bold text-island-leaf">
              {infoMessage}
            </div>
          ) : null}

          <IslandButton
            type="submit"
            variant={mode === "register" ? "honey" : "leaf"}
            size="lg"
            fullWidth
            disabled={submitting || googleBusy}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") {
                capaRef.current?.notifyAuth("submitHover");
              }
            }}
          >
            {mode === "forgot" ? <Mail className="h-4 w-4" /> : null}
            <span>
              {submitting
                ? t.common.processing
                : mode === "register"
                  ? t.welcome.submitRegister
                  : mode === "login"
                    ? t.welcome.submitLogin
                    : t.welcome.submitForgot}
            </span>
          </IslandButton>
        </form>
      </div>
    </CapaIslandStage>
  );
}
