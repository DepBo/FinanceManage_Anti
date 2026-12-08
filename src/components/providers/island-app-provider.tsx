"use client";

import dynamic from "next/dynamic";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { apiFetch, ClientApiError } from "@/lib/client-api";
import { CAPA_VISIBLE_STORAGE_KEY } from "@/lib/capa-state";
import { getTodayDate, getWeekStartMonday } from "@/lib/dates";
import type { LedgerCreatedPayload } from "@/components/onboarding/welcome-screen";

const CapaCompanion = dynamic(
  () => import("@/components/capa/capa-companion").then((m) => m.CapaCompanion),
  { ssr: false }
);

export interface SessionInfo {
  ledger: { id: string; displayName: string; email?: string | null; timezone: string };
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
  themeHydrated: boolean;
  toggleTheme: () => void;
  capaVisible: boolean;
  setCapaVisible: (visible: boolean) => void;
  isModalOpen: boolean;
  registerOpenModal: () => () => void;
}

const THEME_STORAGE_KEY = "island_finance_theme";
const IslandAppContext = createContext<IslandAppContextValue | null>(null);

export function IslandAppProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<SessionInfo | null>(null);
  const [loadingMe, setLoadingMe] = useState(true);
  const [revokedNotice, setRevokedNotice] = useState<string | null>(null);
  const [pendingRecoveryCode, setPendingRecoveryCode] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [themeHydrated, setThemeHydrated] = useState(false);
  const [capaVisible, setCapaVisibleState] = useState(true);
  const [capaSpentPercent, setCapaSpentPercent] = useState(0);
  const [openModalCount, setOpenModalCount] = useState(0);
  const cacheRef = useRef<Map<string, unknown>>(new Map());
  const currentWeekKeyRef = useRef(`week:${getWeekStartMonday(getTodayDate())}`);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      const initial = saved === "dark" ? "dark" : "light";
      setTheme(initial);
      document.documentElement.setAttribute("data-theme", initial);
      const savedCapa = window.localStorage.getItem(CAPA_VISIBLE_STORAGE_KEY);
      if (savedCapa === "false") {
        setCapaVisibleState(false);
      }
    } catch {
      // ignore storage errors
    } finally {
      setThemeHydrated(true);
    }
  }, []);

  const setCapaVisible = useCallback((visible: boolean) => {
    setCapaVisibleState(visible);
    try {
      window.localStorage.setItem(CAPA_VISIBLE_STORAGE_KEY, String(visible));
    } catch {
      // ignore
    }
  }, []);

  const handleHideCapa = useCallback(() => {
    setCapaVisible(false);
  }, [setCapaVisible]);

  const registerOpenModal = useCallback(() => {
    setOpenModalCount((c) => c + 1);
    return () => {
      setOpenModalCount((c) => Math.max(0, c - 1));
    };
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
    if (key === currentWeekKeyRef.current && value && typeof value === "object") {
      const w = value as {
        openingAmount?: number;
        totalIncome?: number;
        totalExpense?: number;
      };
      if (
        typeof w.openingAmount === "number" &&
        typeof w.totalIncome === "number" &&
        typeof w.totalExpense === "number"
      ) {
        const totalAvailable = w.openingAmount + w.totalIncome;
        const ratio =
          totalAvailable > 0
            ? Math.min(100, Math.round((w.totalExpense / totalAvailable) * 100))
            : w.totalExpense > 0
              ? 100
              : 0;
        setCapaSpentPercent(ratio);
      }
    }
  }, []);

  const invalidatePrefix = useCallback((prefix: string) => {
    for (const k of Array.from(cacheRef.current.keys())) {
      if (k.startsWith(prefix)) {
        cacheRef.current.delete(k);
      }
    }
  }, []);

  const contextValue = useMemo<IslandAppContextValue>(
    () => ({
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
      themeHydrated,
      toggleTheme,
      capaVisible,
      setCapaVisible,
      isModalOpen: openModalCount > 0,
      registerOpenModal,
    }),
    [
      me,
      loadingMe,
      revokedNotice,
      pendingRecoveryCode,
      onAuthenticated,
      clearSession,
      getCached,
      setCached,
      invalidatePrefix,
      theme,
      themeHydrated,
      toggleTheme,
      capaVisible,
      setCapaVisible,
      openModalCount,
      registerOpenModal,
    ]
  );

  return (
    <IslandAppContext.Provider value={contextValue}>
      {children}
      {me && capaVisible ? (
        <CapaCompanion
          spentPercent={capaSpentPercent}
          paused={openModalCount > 0}
          onHide={handleHideCapa}
        />
      ) : null}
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
