"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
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
import {
  apiFetch,
  bumpClientSessionGeneration,
  ClientApiError,
  getClientSessionGeneration,
} from "@/lib/client-api";
import { CAPA_VISIBLE_STORAGE_KEY } from "@/lib/capa-state";
import { getTodayDate, getWeekStartMonday } from "@/lib/dates";
import {
  getAppMessages,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  type Locale,
} from "@/lib/i18n";
import type { WeekSummary } from "@/lib/weeks";
import type { CategoryOption } from "@/components/ledger/transaction-composer-modal";
import type { LedgerCreatedPayload } from "@/components/onboarding/welcome-screen";
import { LedgerOnboardingScreen } from "@/components/onboarding/ledger-onboarding-screen";

const CapaCompanion = dynamic(
  () => import("@/components/capa/capa-companion").then((m) => m.CapaCompanion),
  { ssr: false }
);

export interface SessionInfo {
  ledger: {
    id: string;
    displayName: string;
    email?: string | null;
    timezone: string;
    needsOnboarding?: boolean;
  };
  device: { id: string; deviceName: string; expiresAt: string };
}

export interface WeekDashboardData extends WeekSummary {
  categories: CategoryOption[];
}

interface IslandAppContextValue {
  me: SessionInfo | null;
  loadingMe: boolean;
  revokedNotice: string | null;
  pendingRecoveryCode: string | null;
  setPendingRecoveryCode: (code: string | null) => void;
  onAuthenticated: (payload: LedgerCreatedPayload) => void;
  updateSession: (next: SessionInfo) => void;
  clearSession: (notice?: string | null) => void;
  getCached: <T>(key: string) => T | undefined;
  setCached: <T>(key: string, value: T) => void;
  invalidatePrefix: (prefix: string) => void;
  fetchWeekDashboard: (
    targetWeekStart: string,
    opts?: { force?: boolean }
  ) => Promise<WeekDashboardData | null>;
  theme: "light" | "dark";
  themeHydrated: boolean;
  toggleTheme: () => void;
  locale: Locale;
  localeHydrated: boolean;
  setLocale: (next: Locale) => void;
  today: string;
  currentWeekStart: string;
  railWeekSummary: WeekSummary | null;
  ensureCurrentWeekSummary: () => void;
  refreshCurrentWeekSummary: () => Promise<void>;
  capaVisible: boolean;
  setCapaVisible: (visible: boolean) => void;
  isModalOpen: boolean;
  registerOpenModal: () => () => void;
}

const THEME_STORAGE_KEY = "island_finance_theme";
const IslandAppContext = createContext<IslandAppContextValue | null>(null);

function isWeekSummaryLike(value: unknown): value is WeekSummary {
  if (!value || typeof value !== "object") return false;
  const w = value as Partial<WeekSummary>;
  return (
    typeof w.weekStart === "string" &&
    typeof w.weekEnd === "string" &&
    typeof w.openingAmount === "number" &&
    typeof w.totalIncome === "number" &&
    typeof w.totalExpense === "number" &&
    typeof w.currentBalance === "number" &&
    Array.isArray(w.transactions)
  );
}

function calcSpentPercent(
  summary: Pick<WeekSummary, "openingAmount" | "totalIncome" | "totalExpense">
): number {
  const totalAvailable = summary.openingAmount + summary.totalIncome;
  return totalAvailable > 0
    ? Math.min(100, Math.round((summary.totalExpense / totalAvailable) * 100))
    : summary.totalExpense > 0
      ? 100
      : 0;
}

export function IslandAppProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [me, setMe] = useState<SessionInfo | null>(null);
  const [loadingMe, setLoadingMe] = useState(true);
  const [sessionRevokedFlag, setSessionRevokedFlag] = useState(false);
  const [customRevokedNotice, setCustomRevokedNotice] = useState<string | null>(null);
  const [pendingRecoveryCode, setPendingRecoveryCode] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [themeHydrated, setThemeHydrated] = useState(false);
  const [locale, setLocaleState] = useState<Locale>("vi");
  const [localeHydrated, setLocaleHydrated] = useState(false);
  const [capaVisible, setCapaVisibleState] = useState(true);
  const [capaSpentPercent, setCapaSpentPercent] = useState(0);
  const [openModalCount, setOpenModalCount] = useState(0);
  const [today, setToday] = useState<string>(() => getTodayDate());
  const currentWeekStart = useMemo(() => getWeekStartMonday(today), [today]);
  const [railWeekSummary, setRailWeekSummary] = useState<WeekSummary | null>(null);

  const cacheRef = useRef<Map<string, unknown>>(new Map());
  const currentWeekStartRef = useRef(currentWeekStart);
  currentWeekStartRef.current = currentWeekStart;
  const meRef = useRef<SessionInfo | null>(null);
  meRef.current = me;
  const userSelectedLocaleRef = useRef(false);
  const sessionGenRef = useRef(0);
  const weekReqSeqRef = useRef<Map<string, number>>(new Map());
  const inflightWeekRef = useRef<
    Map<string, { gen: number; seq: number; promise: Promise<WeekDashboardData | null> }>
  >(new Map());

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      const initialTheme = savedTheme === "dark" ? "dark" : "light";
      setTheme(initialTheme);
      document.documentElement.setAttribute("data-theme", initialTheme);

      if (!userSelectedLocaleRef.current) {
        const savedLocale = normalizeLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
        setLocaleState(savedLocale);
        document.documentElement.lang = savedLocale;
      }

      const savedCapa = window.localStorage.getItem(CAPA_VISIBLE_STORAGE_KEY);
      if (savedCapa === "false") {
        setCapaVisibleState(false);
      }
    } catch {
      // ignore storage errors
    } finally {
      setThemeHydrated(true);
      setLocaleHydrated(true);
    }
  }, []);

  // Keep `today` fresh across Vietnam (UTC+7, no DST) midnight while tab stays open, plus on visibilitychange
  useEffect(() => {
    let midnightTimer: number | null = null;
    const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
    const DAY_MS = 24 * 60 * 60 * 1000;

    const syncToday = () => {
      const next = getTodayDate();
      setToday((prev) => (prev === next ? prev : next));
    };

    const scheduleMidnight = () => {
      if (midnightTimer !== null) window.clearTimeout(midnightTimer);
      const vnMs = Date.now() + VN_OFFSET_MS;
      const remaining = DAY_MS - (vnMs % DAY_MS);
      const delay = Math.min(3_600_000, Math.max(5_000, remaining + 2_000));
      midnightTimer = window.setTimeout(() => {
        syncToday();
        scheduleMidnight();
      }, delay);
    };

    scheduleMidnight();

    const onVisibility = () => {
      if (document.hidden) return;
      syncToday();
      scheduleMidnight();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      if (midnightTimer !== null) window.clearTimeout(midnightTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const setLocale = useCallback((next: Locale) => {
    const normalized = normalizeLocale(next);
    userSelectedLocaleRef.current = true;
    setLocaleState(normalized);
    document.documentElement.lang = normalized;
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, normalized);
    } catch {
      // ignore storage errors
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
    sessionGenRef.current = bumpClientSessionGeneration();
    weekReqSeqRef.current.clear();
    inflightWeekRef.current.clear();
    cacheRef.current.clear();
    setRailWeekSummary(null);
    setCapaSpentPercent(0);
    setMe(null);
    if (notice === "__REVOKED__") {
      setSessionRevokedFlag(true);
      setCustomRevokedNotice(null);
    } else if (notice) {
      setSessionRevokedFlag(false);
      setCustomRevokedNotice(notice);
    } else {
      setSessionRevokedFlag(false);
      setCustomRevokedNotice(null);
    }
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
          setSessionRevokedFlag(true);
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
      const detail = (ev as CustomEvent<{ sessionGen?: number }>).detail;
      if (
        typeof detail?.sessionGen === "number" &&
        detail.sessionGen !== getClientSessionGeneration()
      ) {
        return;
      }
      clearSession("__REVOKED__");
    };
    window.addEventListener("island:session-revoked", onRevoked);
    return () => window.removeEventListener("island:session-revoked", onRevoked);
  }, [clearSession]);

  const onAuthenticated = useCallback((payload: LedgerCreatedPayload) => {
    sessionGenRef.current = bumpClientSessionGeneration();
    weekReqSeqRef.current.clear();
    inflightWeekRef.current.clear();
    cacheRef.current.clear();
    setRailWeekSummary(null);
    setCapaSpentPercent(0);
    setSessionRevokedFlag(false);
    setCustomRevokedNotice(null);
    setMe({ ledger: payload.ledger, device: payload.device });
    if (payload.recoveryCode) {
      setPendingRecoveryCode(payload.recoveryCode);
    }
  }, []);

  const updateSession = useCallback((next: SessionInfo) => {
    setMe(next);
  }, []);

  const getCached = useCallback(<T,>(key: string): T | undefined => {
    return cacheRef.current.get(key) as T | undefined;
  }, []);

  const setCached = useCallback(<T,>(key: string, value: T) => {
    cacheRef.current.set(key, value);
    if (key.startsWith("week:")) {
      const targetWeek = key.slice(5);
      // Bump per-week sequence so an older in-flight GET cannot overwrite a newer optimistic state
      const nextSeq = (weekReqSeqRef.current.get(targetWeek) ?? 0) + 1;
      weekReqSeqRef.current.set(targetWeek, nextSeq);
      if (targetWeek === currentWeekStartRef.current && isWeekSummaryLike(value)) {
        setRailWeekSummary(value);
        setCapaSpentPercent(calcSpentPercent(value));
      }
    }
  }, []);

  const invalidatePrefix = useCallback((prefix: string) => {
    for (const k of Array.from(cacheRef.current.keys())) {
      if (k.startsWith(prefix)) {
        cacheRef.current.delete(k);
      }
    }
    if (prefix === "week:") {
      for (const w of Array.from(inflightWeekRef.current.keys())) {
        const nextSeq = (weekReqSeqRef.current.get(w) ?? 0) + 1;
        weekReqSeqRef.current.set(w, nextSeq);
      }
      inflightWeekRef.current.clear();
    }
  }, []);

  const fetchWeekDashboard = useCallback(
    async (
      targetWeekStart: string,
      opts?: { force?: boolean }
    ): Promise<WeekDashboardData | null> => {
      if (!meRef.current) return null;
      const force = Boolean(opts?.force);
      const cacheKey = `week:${targetWeekStart}`;

      if (!force) {
        const cached = cacheRef.current.get(cacheKey);
        if (isWeekSummaryLike(cached) && Array.isArray((cached as WeekDashboardData).categories)) {
          if (targetWeekStart === currentWeekStartRef.current) {
            setRailWeekSummary((prev) => (prev === cached ? prev : cached));
            setCapaSpentPercent(calcSpentPercent(cached));
          }
          return cached as WeekDashboardData;
        }

        const existing = inflightWeekRef.current.get(targetWeekStart);
        if (existing && existing.gen === sessionGenRef.current) {
          return existing.promise;
        }
      }

      const gen = sessionGenRef.current;
      const seq = (weekReqSeqRef.current.get(targetWeekStart) ?? 0) + 1;
      weekReqSeqRef.current.set(targetWeekStart, seq);

      const promise = apiFetch<WeekDashboardData>(`/api/v1/weeks/${targetWeekStart}`)
        .then((res) => {
          // Guard against cross-session bleed and out-of-order stale responses
          if (
            gen !== sessionGenRef.current ||
            !meRef.current ||
            weekReqSeqRef.current.get(targetWeekStart) !== seq
          ) {
            return null;
          }
          cacheRef.current.set(cacheKey, res);
          if (Array.isArray(res.categories)) {
            cacheRef.current.set("categories", res.categories);
          }
          if (targetWeekStart === currentWeekStartRef.current) {
            setRailWeekSummary(res);
            setCapaSpentPercent(calcSpentPercent(res));
          }
          return res;
        })
        .catch((err) => {
          if (gen !== sessionGenRef.current) return null;
          if (err instanceof ClientApiError && err.status === 401) {
            clearSession(err.code === "SESSION_REVOKED" ? "__REVOKED__" : null);
            return null;
          }
          throw err;
        })
        .finally(() => {
          const cur = inflightWeekRef.current.get(targetWeekStart);
          if (cur && cur.promise === promise) {
            inflightWeekRef.current.delete(targetWeekStart);
          }
        });

      inflightWeekRef.current.set(targetWeekStart, { gen, seq, promise });
      return promise;
    },
    [clearSession]
  );

  const ensureCurrentWeekSummary = useCallback(() => {
    void fetchWeekDashboard(currentWeekStartRef.current, { force: false }).catch(() => {
      // ignore passive rail prefetch failures
    });
  }, [fetchWeekDashboard]);

  const refreshCurrentWeekSummary = useCallback(async () => {
    try {
      await fetchWeekDashboard(currentWeekStartRef.current, { force: true });
    } catch {
      // ignore passive rail refresh failures
    }
  }, [fetchWeekDashboard]);

  // If the calendar rolls over into a new week while the app is open, load the new current week
  useEffect(() => {
    if (!me) return;
    if (railWeekSummary && railWeekSummary.weekStart !== currentWeekStart) {
      void fetchWeekDashboard(currentWeekStart, { force: false }).catch(() => {});
    }
  }, [me, currentWeekStart, railWeekSummary, fetchWeekDashboard]);

  const revokedNotice = sessionRevokedFlag
    ? getAppMessages(locale).common.sessionRevokedDefault
    : customRevokedNotice;

  const contextValue = useMemo<IslandAppContextValue>(
    () => ({
      me,
      loadingMe,
      revokedNotice,
      pendingRecoveryCode,
      setPendingRecoveryCode,
      onAuthenticated,
      updateSession,
      clearSession,
      getCached,
      setCached,
      invalidatePrefix,
      fetchWeekDashboard,
      theme,
      themeHydrated,
      toggleTheme,
      locale,
      localeHydrated,
      setLocale,
      today,
      currentWeekStart,
      railWeekSummary,
      ensureCurrentWeekSummary,
      refreshCurrentWeekSummary,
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
      updateSession,
      clearSession,
      getCached,
      setCached,
      invalidatePrefix,
      fetchWeekDashboard,
      theme,
      themeHydrated,
      toggleTheme,
      locale,
      localeHydrated,
      setLocale,
      today,
      currentWeekStart,
      railWeekSummary,
      ensureCurrentWeekSummary,
      refreshCurrentWeekSummary,
      capaVisible,
      setCapaVisible,
      openModalCount,
      registerOpenModal,
    ]
  );

  const showOnboardingGate =
    !loadingMe &&
    Boolean(me?.ledger.needsOnboarding) &&
    !pathname?.startsWith("/auth/");

  return (
    <IslandAppContext.Provider value={contextValue}>
      {showOnboardingGate ? <LedgerOnboardingScreen /> : children}
      {me && !showOnboardingGate && capaVisible ? (
        <CapaCompanion
          spentPercent={capaSpentPercent}
          paused={openModalCount > 0}
          locale={locale}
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
