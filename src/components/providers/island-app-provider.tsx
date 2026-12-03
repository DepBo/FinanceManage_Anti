"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import type { LedgerCreatedPayload } from "@/components/onboarding/welcome-screen";

export interface SessionInfo {
  ledger: { id: string; displayName: string; timezone: string };
  device: { id: string; deviceName: string; expiresAt: string };
}

interface IslandAppContextValue {
  me: SessionInfo | null;
  loadingMe: boolean;
  revokedNotice: string | null;
  pendingRecoveryCode: string | null;
  setPendingRecoveryCode: (code: string | null) => void;
  onAuthenticated: (payload: LedgerCreatedPayload) => void;
  clearSession: (notice?: string | null) => void;
  getCached: <T>(key: string) => T | undefined;
  setCached: <T>(key: string, value: T) => void;
  invalidatePrefix: (prefix: string) => void;
  theme: "light" | "dark";
  toggleTheme: () => void;
}

const THEME_STORAGE_KEY = "island_finance_theme";
const IslandAppContext = createContext<IslandAppContextValue | null>(null);

export function IslandAppProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<SessionInfo | null>(null);
  const [loadingMe, setLoadingMe] = useState(true);
  const [revokedNotice, setRevokedNotice] = useState<string | null>(null);
  const [pendingRecoveryCode, setPendingRecoveryCode] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const cacheRef = useRef<Map<string, unknown>>(new Map());

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      const initial = saved === "dark" ? "dark" : "light";
      setTheme(initial);
      document.documentElement.setAttribute("data-theme", initial);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearSession = useCallback((notice: string | null = null) => {
    cacheRef.current.clear();
    setMe(null);
    setRevokedNotice(notice);
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<SessionInfo>("/api/v1/me")
      .then((data) => {
        if (active) setMe(data);
      })
      .catch((err) => {
        if (!active) return;
        setMe(null);
        if (err instanceof ClientApiError && err.code === "SESSION_REVOKED") {
          setRevokedNotice(err.message);
        }
      })
      .finally(() => {
        if (active) setLoadingMe(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onRevoked = (ev: Event) => {
      const detail = (ev as CustomEvent<{ message?: string }>).detail;
      clearSession(detail?.message ?? "Thiết bị này đã bị ngắt kết nối khỏi sổ.");
    };
    window.addEventListener("island:session-revoked", onRevoked);
    return () => window.removeEventListener("island:session-revoked", onRevoked);
  }, [clearSession]);

  const onAuthenticated = useCallback((payload: LedgerCreatedPayload) => {
    cacheRef.current.clear();
    setRevokedNotice(null);
    setMe({ ledger: payload.ledger, device: payload.device });
    if (payload.recoveryCode) {
      setPendingRecoveryCode(payload.recoveryCode);
    }
  }, []);

  const getCached = useCallback(<T,>(key: string): T | undefined => {
    return cacheRef.current.get(key) as T | undefined;
  }, []);

  const setCached = useCallback(<T,>(key: string, value: T) => {
    cacheRef.current.set(key, value);
  }, []);

  const invalidatePrefix = useCallback((prefix: string) => {
    for (const k of Array.from(cacheRef.current.keys())) {
      if (k.startsWith(prefix)) {
        cacheRef.current.delete(k);
      }
    }
  }, []);

  return (
    <IslandAppContext.Provider
      value={{
        me,
        loadingMe,
        revokedNotice,
        pendingRecoveryCode,
        setPendingRecoveryCode,
        onAuthenticated,
        clearSession,
        getCached,
        setCached,
        invalidatePrefix,
        theme,
        toggleTheme,
      }}
    >
      {children}
    </IslandAppContext.Provider>
  );
}

export function useIslandApp(): IslandAppContextValue {
  const ctx = useContext(IslandAppContext);
  if (!ctx) {
    throw new Error("useIslandApp must be used inside IslandAppProvider");
  }
  return ctx;
}
