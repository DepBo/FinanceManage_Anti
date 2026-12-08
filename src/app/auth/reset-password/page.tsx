"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { IslandInput } from "@/components/ui/island-input";
import { PasswordRulesChecklist } from "@/components/onboarding/password-rules-checklist";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { apiFetch } from "@/lib/client-api";
import { formatApiErrorMessage, getAppMessages } from "@/lib/i18n";
import { evaluatePasswordStrength } from "@/lib/password-policy";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { locale } = useIslandApp();
  const t = getAppMessages(locale);

  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const startedRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    async function extractToken() {
      try {
        const supabase = getSupabaseBrowserClient();
        const params = new URLSearchParams(window.location.search);
        const code = params.get("code");
        let token: string | null = null;

        if (code && supabase) {
          const { data } = await supabase.auth.exchangeCodeForSession(code);
          token = data.session?.access_token ?? null;
        }
        if (!token && supabase) {
          const { data } = await supabase.auth.getSession();
          token = data.session?.access_token ?? null;
        }
        if (!token) {
          const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
          token = hash.get("access_token");
        }
        if (mountedRef.current) setAccessToken(token);
      } finally {
        if (mountedRef.current) setChecking(false);
      }
    }
    extractToken();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!accessToken) {
      setError(t.authPages.resetInvalid);
      return;
    }
    const pwCheck = evaluatePasswordStrength(password, locale);
    if (!pwCheck.valid) {
      setError(pwCheck.errorMessage ?? t.welcome.weakPasswordFallback);
      return;
    }
    if (password !== confirmPassword) {
      setError(t.welcome.confirmMismatch);
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch("/api/v1/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ accessToken, password, confirmPassword }),
      });
      const supabase = getSupabaseBrowserClient();
      if (supabase) await supabase.auth.signOut().catch(() => {});
      setDone(true);
    } catch (err) {
      setError(formatApiErrorMessage(err, locale, t.authPages.resetUpdateFailed));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
      <IslandCard padding="lg" className="w-full">
        <h1 className="font-display text-2xl font-extrabold text-island-bark">
          {t.authPages.resetTitle}
        </h1>

        {checking ? (
          <p className="mt-3 text-sm font-semibold text-island-bark-muted">
            {t.authPages.resetChecking}
          </p>
        ) : done ? (
          <div className="mt-4 space-y-4">
            <p className="rounded-[16px] border-2 border-island-leaf-soft-border bg-island-leaf-soft px-3.5 py-2.5 text-sm font-bold text-island-leaf">
              {t.authPages.resetSuccess}
            </p>
            <IslandButton variant="leaf" fullWidth onClick={() => router.replace("/")}>
              {t.authPages.resetGoLogin}
            </IslandButton>
          </div>
        ) : !accessToken ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm font-bold text-island-coral">{t.authPages.resetExpired}</p>
            <IslandButton variant="sand" fullWidth onClick={() => router.replace("/")}>
              {t.authPages.resetBackLogin}
            </IslandButton>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <IslandInput
                label={t.authPages.resetNewPasswordLabel}
                type="password"
                placeholder={t.welcome.passwordPlaceholderRegister}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                required
              />
              <PasswordRulesChecklist password={password} />
            </div>
            <IslandInput
              label={t.authPages.resetConfirmLabel}
              type="password"
              placeholder={t.authPages.resetConfirmPlaceholder}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              required
            />
            {error ? (
              <div className="rounded-[16px] border-2 border-island-coral-soft-border bg-island-coral-soft px-3.5 py-2.5 text-sm font-bold text-island-coral">
                {error}
              </div>
            ) : null}
            <IslandButton type="submit" variant="leaf" size="lg" fullWidth disabled={submitting}>
              {submitting ? t.common.saving : t.authPages.resetSaveBtn}
            </IslandButton>
          </form>
        )}
      </IslandCard>
    </main>
  );
}
