"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff, LogIn, Mail, UserPlus } from "lucide-react";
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
  ledger: { id: string; displayName: string; email?: string | null; timezone: string };
  device: { id: string; deviceName: string; expiresAt: string };
  recoveryCode?: string;
}

interface WelcomeScreenProps {
  revokedNotice?: string | null;
  onAuthenticated: (payload: LedgerCreatedPayload) => void;
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0">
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
  const { locale } = useIslandApp();
  const t = getAppMessages(locale);

  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
        return;
      }
      if (password !== confirmPassword) {
        setError(t.welcome.confirmMismatch);
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === "register") {
        const res = await apiFetch<LedgerCreatedPayload>("/api/v1/auth/register", {
          method: "POST",
          body: JSON.stringify({
            displayName,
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
      }
    } catch (err) {
      setError(formatApiErrorMessage(err, locale, t.common.retryError));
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
      return;
    }

    setGoogleBusy(true);
    try {
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (oauthErr) {
        setError(t.welcome.googleOpenFailed);
        setGoogleBusy(false);
      }
    } catch {
      setError(t.welcome.googleConnectFailed);
      setGoogleBusy(false);
    }
  }

  const switchMode = (next: "login" | "register" | "forgot") => {
    setMode(next);
    setError(null);
    setInfoMessage(null);
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      {/* Island emblem header */}
      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-[24px] border-2 border-[#F8A6B2] bg-[#FFF5F6] p-2 shadow-[0_5px_0_#F8A6B2]">
          <img src="/brand-logo.svg" alt={t.brand.logoAlt} className="h-full w-full object-contain" />
        </div>
        <h1 className="font-display text-3xl font-extrabold text-island-bark">
          {t.brand.name}
        </h1>
        <p className="mt-1.5 text-[15px] font-semibold text-island-bark-muted">
          {t.welcome.subtitle}
        </p>
      </div>

      {revokedNotice ? (
        <IslandCard variant="honey" padding="sm" className="mb-4">
          <p className="text-sm font-bold text-island-bark">{revokedNotice}</p>
        </IslandCard>
      ) : null}

      <IslandCard padding="lg">
        {mode !== "forgot" ? (
          <>
            {/* Segmented pill toggle */}
            <div className="mb-5 grid grid-cols-2 gap-2 rounded-full border-2 border-island-border bg-island-sand p-1">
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

            <div className="my-4 flex items-center gap-3 text-xs font-bold text-island-bark-muted">
              <span className="h-[2px] flex-1 rounded-full bg-island-border/70" />
              <span>{t.welcome.orEmail}</span>
              <span className="h-[2px] flex-1 rounded-full bg-island-border/70" />
            </div>
          </>
        ) : (
          <div className="mb-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => switchMode("login")}
              aria-label={t.welcome.backToLoginAria}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-sand text-island-bark hover:bg-island-cream"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h2 className="font-display text-xl font-extrabold text-island-bark">
                {t.welcome.forgotTitle}
              </h2>
              <p className="text-xs font-semibold text-island-bark-muted">
                {t.welcome.forgotDesc}
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "register" ? (
            <IslandInput
              label={t.welcome.displayNameLabel}
              placeholder={t.welcome.displayNamePlaceholder}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={60}
              autoComplete="name"
              required
            />
          ) : null}

          <IslandInput
            label={t.welcome.emailLabel}
            type="email"
            placeholder={t.welcome.emailPlaceholder}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={120}
            autoComplete="email"
            required
          />

          {mode !== "forgot" ? (
            <div>
              <div className="relative">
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
                  minLength={mode === "register" ? 8 : 1}
                  maxLength={72}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  className="pr-11"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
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
            <IslandInput
              label={t.welcome.confirmPasswordLabel}
              type={showPassword ? "text" : "password"}
              placeholder={t.welcome.confirmPasswordPlaceholder}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              required
            />
          ) : null}

          {mode === "login" ? (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => switchMode("forgot")}
                className="cursor-pointer text-xs font-extrabold text-island-leaf hover:underline"
              >
                {t.welcome.forgotLink}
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
      </IslandCard>
    </main>
  );
}
