"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { useIslandApp } from "@/components/providers/island-app-provider";
import type { LedgerCreatedPayload } from "@/components/onboarding/welcome-screen";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import { formatApiErrorMessage, getAppMessages } from "@/lib/i18n";
import { getSupabaseBrowserClient } from "@/lib/supabase-browser";

export default function AuthCallbackPage() {
  const router = useRouter();
  const { onAuthenticated, locale } = useIslandApp();
  const t = getAppMessages(locale).authPages;
  const localeRef = useRef(locale);
  localeRef.current = locale;

  const [error, setError] = useState<string | null>(null);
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

    async function completeOAuth() {
      const msgs = getAppMessages(localeRef.current).authPages;
      try {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) {
          throw new Error(msgs.callbackMissingConfig);
        }

        const params = new URLSearchParams(window.location.search);
        const code = params.get("code");
        let accessToken: string | null = null;

        if (code) {
          const { data, error: exErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exErr || !data.session?.access_token) {
            throw new Error(msgs.callbackExchangeFailed);
          }
          accessToken = data.session.access_token;
        } else {
          const { data } = await supabase.auth.getSession();
          accessToken = data.session?.access_token ?? null;
        }

        if (!accessToken) {
          const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
          accessToken = hash.get("access_token");
        }

        if (!accessToken) {
          throw new Error(msgs.callbackMissingToken);
        }

        const payload = await apiFetch<LedgerCreatedPayload>("/api/v1/auth/oauth/exchange", {
          method: "POST",
          body: JSON.stringify({ accessToken }),
        });

        await supabase.auth.signOut().catch(() => {});

        if (!mountedRef.current) return;
        onAuthenticated(payload);
        router.replace("/");
      } catch (err) {
        if (!mountedRef.current) return;
        if (err instanceof ClientApiError) {
          setError(formatApiErrorMessage(err, localeRef.current, msgs.callbackFailedFallback));
        } else if (err instanceof Error) {
          setError(err.message);
        } else {
          setError(msgs.callbackFailedFallback);
        }
      }
    }

    completeOAuth();
  }, [onAuthenticated, router]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
      <IslandCard padding="lg" className="w-full text-center">
        {error ? (
          <div className="space-y-4">
            <h1 className="font-display text-2xl font-extrabold text-island-bark">
              {t.callbackErrorTitle}
            </h1>
            <p className="text-sm font-bold text-island-coral">{error}</p>
            <IslandButton variant="leaf" fullWidth onClick={() => router.replace("/")}>
              {t.backToLoginBtn}
            </IslandButton>
          </div>
        ) : (
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-extrabold text-island-bark">
              {t.openingLedger}
            </h1>
            <p className="text-sm font-semibold text-island-bark-muted">{t.verifyingGoogle}</p>
          </div>
        )}
      </IslandCard>
    </main>
  );
}
