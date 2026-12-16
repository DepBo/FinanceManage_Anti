"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useSyncExternalStore,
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
import { emitCapaEvent } from "@/lib/capa-events";
import type { QuickPresetItem } from "@/lib/quick-presets";
import type { SavingsGoalsSummary } from "@/lib/savings-goals";
import {
  DEFAULT_WEEK_START_DAY,
  getTodayDate,
  getWeekStartForDate,
  type WeekStartDay,
} from "@/lib/dates";
import {
  getAppMessages,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  type Locale,
} from "@/lib/i18n";
import type { WeekSummary } from "@/lib/weeks";
import type { CategoryOption } from "@/components/ledger/transaction-composer-modal";
import type { LedgerCreatedPayload } from "@/components/onboarding/welcome-screen";
import { WelcomeModal } from "@/components/onboarding/welcome-modal";
import { OnboardingModal } from "@/components/onboarding/onboarding-modal";
import { buildOnboardingSlides } from "@/components/onboarding/onboarding-steps";
import { useOnboarding } from "@/components/onboarding/use-onboarding";
import {
  EditProfileModal,
  type ProfileModalTab,
} from "@/components/profile/edit-profile-modal";
import { FeedbackLauncher } from "@/components/feedback/feedback-launcher";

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
    weekStartDay?: WeekStartDay;
    hasEmailAuth?: boolean;
    canChangePassword?: boolean;
    needsOnboarding?: boolean;
    guideCompletedVersion?: number;
    isAdmin?: boolean;
  };
  device: { id: string; deviceName: string; expiresAt: string };
}

export interface WeekDashboardData extends WeekSummary {
  categories: CategoryOption[];
}

interface IslandAppContextValue {
  me: SessionInfo | null;
  loadingMe: boolean;
  verified: boolean;
  bootstrapError: boolean;
  retryBootstrap: () => void;
  isFetching: (key: string) => boolean;
  subscribe: (listener: () => void) => () => void;
  getEntry: (key: string) => CacheEntry | undefined;
  isCacheFresh: (key: string, maxAgeMs?: number) => boolean;
  fetchCached: <T>(key: string, force?: boolean) => Promise<T | null>;
  revokedNotice: string | null;
  pendingRecoveryCode: string | null;
  setPendingRecoveryCode: (code: string | null) => void;
  onAuthenticated: (payload: LedgerCreatedPayload) => void;
  updateSession: (next: SessionInfo) => void;
  applyProfileUpdate: (next: SessionInfo, weekStartChanged?: boolean, broadcast?: boolean) => void;
  setCanChangePasswordCache: (canChange: boolean) => void;
  openProfileModal: (initialTab?: ProfileModalTab) => void;
  openGuideModal: () => void;
  openFeedbackModal: () => void;
  clearSession: (notice?: string | null) => void;
  getCached: <T>(key: string) => T | undefined;
  setCached: <T>(key: string, value: T) => void;
  beginMutation: (key: string) => () => void;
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
  weekStartDay: WeekStartDay;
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

type CacheEntry = { value: unknown; updatedAt: number };
type Bootstrap = {
  me: SessionInfo;
  week: WeekDashboardData;
  quickPresets: QuickPresetItem[];
  savingsGoals?: SavingsGoalsSummary;
};
const CACHE_TTL = 60_000;
const SESSION_KEY = "island_session_ids";

function sessionIds({ ledger, device }: SessionInfo) {
  return { ledgerId: ledger.id, deviceId: device.id };
}

async function requestResource(key: string, signal: AbortSignal): Promise<unknown> {
  const [kind, period, date] = key.split(":");
  const get = (url: string) => apiFetch<Record<string, unknown>>(url, { signal });
  switch (kind) {
    case "week": return get("/api/v1/weeks/" + period);
    case "quickPresets": return (await get("/api/v1/quick-presets")).presets;
    case "savingsGoals": return get("/api/v1/savings-goals");
    case "devices": return (await get("/api/v1/devices")).devices;
    case "bills": return get("/api/v1/bills?month=" + period);
    case "report": return get(period === "monthly"
      ? "/api/v1/reports/monthly?month=" + date
      : "/api/v1/reports/weekly?weekStart=" + date);
    default: throw new Error("Unknown cache key");
  }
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
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileModalTab, setProfileModalTab] = useState<ProfileModalTab>("profile");
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const openFeedbackModal = useCallback(() => setFeedbackModalOpen(true), []);
  const closeFeedbackModal = useCallback(() => setFeedbackModalOpen(false), []);
  const [today, setToday] = useState<string>(() => getTodayDate());
  const weekStartDay: WeekStartDay = me?.ledger.weekStartDay ?? DEFAULT_WEEK_START_DAY;
  const currentWeekStart = useMemo(
    () => getWeekStartForDate(today, weekStartDay),
    [today, weekStartDay]
  );
  const [railWeekSummary, setRailWeekSummary] = useState<WeekSummary | null>(null);

  const cacheRef = useRef<Map<string, CacheEntry>>(new Map());
  const pendingMutations = useRef(new Map<string, number>());
  const currentWeekStartRef = useRef(currentWeekStart);
  currentWeekStartRef.current = currentWeekStart;
  const meRef = useRef<SessionInfo | null>(null);
  const userSelectedLocaleRef = useRef(false);
  const sessionGenRef = useRef(0);

  useLayoutEffect(() => {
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
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    setTheme(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Theme still applies when storage is disabled.
    }
    if (verifiedRef.current) emitCapaEvent({ trigger: next === "dark" ? "theme_dark" : "theme_light" });
  }, []);

  const listeners = useRef(new Set<() => void>());
  const subscribe = useCallback((listener: () => void) => {
    listeners.current.add(listener);
    return () => { listeners.current.delete(listener); };
  }, []);
  const [verified, setVerified] = useState(false);
  const verifiedRef = useRef(false);
  const sync = useRef<BroadcastChannel | null>(null);
  const bootstrapRef = useRef<AbortController | null>(null);
  const [bootstrapError, setBootstrapError] = useState(false);
  const inflight = useRef(new Map<string, {
    controller: AbortController;
    promise: Promise<unknown>;
  }>());
  const getEntry = useCallback((key: string) => cacheRef.current.get(key), []);
  const getCached = useCallback(<T,>(key: string) => getEntry(key)?.value as T | undefined, [getEntry]);
  const isCacheFresh = useCallback((key: string, maxAgeMs = CACHE_TTL) => {
    const updatedAt = getEntry(key)?.updatedAt;
    return !!updatedAt && Date.now() - updatedAt < maxAgeMs;
  }, [getEntry]);

  const isFetching = useCallback((key: string) => inflight.current.has(key), []);

  const cancel = useCallback((key: string) => {
    inflight.current.get(key)?.controller.abort();
    inflight.current.delete(key);
  }, []);

  const setCached = useCallback(<T,>(key: string, value: T) => {
    if (!meRef.current) return;
    cancel(key);
    cacheRef.current.set(key, { value, updatedAt: Date.now() });
    if (key === "week:" + currentWeekStartRef.current && isWeekSummaryLike(value)) {
      setRailWeekSummary(value);
      setCapaSpentPercent(calcSpentPercent(value));
    }
    listeners.current.forEach((notify) => notify());
  }, [cancel]);

  const invalidatePrefix = useCallback((prefix: string) => {
    for (const key of inflight.current.keys()) {
      if (!key.startsWith(prefix)) continue;
      cancel(key);
      // Wake active subscribers even if the first GET had not produced a value.
      if (!cacheRef.current.has(key)) cacheRef.current.set(key, { value: undefined, updatedAt: 0 });
    }
    for (const [key, entry] of cacheRef.current) {
      if (key.startsWith(prefix)) cacheRef.current.set(key, { ...entry, updatedAt: 0 });
    }
    listeners.current.forEach((notify) => notify());
  }, [cancel]);

  const reset = useCallback(() => {
    sessionGenRef.current = bumpClientSessionGeneration();
    verifiedRef.current = false;
    setVerified(false);
    bootstrapRef.current?.abort();
    bootstrapRef.current = null;
    for (const key of inflight.current.keys()) cancel(key);
    cacheRef.current.clear();
    pendingMutations.current.clear();
    meRef.current = null;
    setMe(null);
    setRailWeekSummary(null);
    setCapaSpentPercent(0);
    setPendingRecoveryCode(null);
    setBootstrapError(false);
    listeners.current.forEach((notify) => notify());
  }, [cancel]);

  const clearSession = useCallback((notice: string | null = null, broadcast = true) => {
    reset();
    setLoadingMe(false);
    setSessionRevokedFlag(notice === "__REVOKED__");
    setCustomRevokedNotice(notice === "__REVOKED__" ? null : notice);
    if (broadcast) {
      try { localStorage.removeItem(SESSION_KEY); } catch { /* Storage disabled */ }
      sync.current?.postMessage({ type: "SESSION_CLEARED" });
    }
  }, [reset]);

  const updateSession = useCallback((next: SessionInfo) => {
    meRef.current = next;
    setMe(next);
  }, []);

  const openProfileModal = useCallback((initialTab: ProfileModalTab = "profile") => {
    setProfileModalTab(initialTab);
    setProfileModalOpen(true);
  }, []);

  const closeProfileModal = useCallback(() => {
    setProfileModalOpen(false);
  }, []);

  const announceSession = useCallback((session: SessionInfo) => {
    const ids = sessionIds(session);
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(ids)); } catch { /* Storage disabled */ }
    sync.current?.postMessage({ type: "SESSION_CHANGED", ...ids });
  }, []);

  const bootstrap = useCallback(async (fromPeer = false) => {
    if (bootstrapRef.current) return;
    setBootstrapError(false);
    setLoadingMe(true);
    const controller = new AbortController();
    bootstrapRef.current = controller;
    try {
      const data = await apiFetch<Bootstrap>("/api/v1/bootstrap", {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (!data?.me?.device?.id || !data.me.ledger?.id || !isWeekSummaryLike(data.week) ||
          !Array.isArray(data.week.categories)) throw new Error("Invalid bootstrap response");
      const prev = meRef.current;
      const ids = JSON.stringify(sessionIds(data.me));
      let changed = prev ? JSON.stringify(sessionIds(prev)) !== ids : false;
      if (changed) reset();
      if (!prev && !fromPeer) {
        try { changed = localStorage.getItem(SESSION_KEY) !== ids; } catch { /* Storage disabled */ }
      }
      if (changed && !fromPeer) announceSession(data.me);
      verifiedRef.current = true;
      setVerified(true);
      currentWeekStartRef.current = data.week.weekStart;
      updateSession(data.me);
      setCached("week:" + data.week.weekStart, data.week);
      setCached("categories", data.week.categories);
      setCached("quickPresets", data.quickPresets);
      if (data.savingsGoals) setCached("savingsGoals", data.savingsGoals);
      setLoadingMe(false);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof ClientApiError && error.status === 401) {
        clearSession(error.code === "SESSION_REVOKED" ? "__REVOKED__" : null);
      } else {
        bootstrapRef.current = null;
        setBootstrapError(true);
        setLoadingMe(false);
      }
    }
  }, [announceSession, clearSession, reset, setCached, updateSession]);

  const retryBootstrap = useCallback(() => { void bootstrap(); }, [bootstrap]);

  useEffect(() => {
    // Retire legacy snapshots without reading their contents.
    try { localStorage.removeItem("island_web_snapshot_v1"); } catch { /* Storage disabled */ }
    const changed = ({ ledgerId, deviceId }: ReturnType<typeof sessionIds>) => {
      if (!ledgerId || !deviceId) return;
      const current = meRef.current;
      if (current?.ledger.id === ledgerId && current.device.id === deviceId) return;
      reset();
      setLoadingMe(true);
      void bootstrap(true);
    };
    const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("island_session_sync") : null;
    sync.current = channel;
    if (channel) channel.onmessage = (event) => {
      if (event.data?.type === "SESSION_CLEARED") clearSession(null, false);
      if (event.data?.type === "SESSION_CHANGED") changed(event.data);
      if (event.data?.type === "PROFILE_UPDATED" && event.data.ledger && meRef.current) {
        if (event.data.ledger.id !== meRef.current.ledger.id) return;
        const prevDay = meRef.current.ledger.weekStartDay ?? DEFAULT_WEEK_START_DAY;
        const nextDay = event.data.ledger.weekStartDay ?? DEFAULT_WEEK_START_DAY;
        const nextSession: SessionInfo = {
          ...meRef.current,
          ledger: { ...meRef.current.ledger, ...event.data.ledger },
        };
        applyProfileUpdateRef.current(nextSession, prevDay !== nextDay, false);
      }
    };
    const onRevoked = (event: Event) => {
      const { sessionGen, code } = (event as CustomEvent).detail ?? {};
      if (sessionGen !== undefined && sessionGen !== getClientSessionGeneration()) return;
      clearSession(code === "SESSION_REVOKED" ? "__REVOKED__" : null);
    };
    const onStorage = (event: StorageEvent) => {
      if (channel || event.key !== SESSION_KEY) return;
      if (!event.newValue) return clearSession(null, false);
      try { changed(JSON.parse(event.newValue)); } catch { /* Ignore malformed storage */ }
    };
    window.addEventListener("island:session-revoked", onRevoked);
    window.addEventListener("storage", onStorage);
    return () => {
      channel?.close();
      sync.current = null;
      window.removeEventListener("island:session-revoked", onRevoked);
      window.removeEventListener("storage", onStorage);
      bootstrapRef.current?.abort();
      bootstrapRef.current = null;
      for (const key of inflight.current.keys()) cancel(key);
    };
  }, [bootstrap, cancel, clearSession, reset]);

  const authPage = pathname?.startsWith("/auth/");
  useEffect(() => {
    // OAuth starts its own bootstrap. Password reset can return via client navigation.
    if (authPage || bootstrapRef.current || !loadingMe) return;
    let mounted = true;
    // Defer through StrictMode's effect replay so only one GET reaches the network.
    queueMicrotask(() => {
      if (mounted && !bootstrapRef.current) void bootstrap();
    });
    return () => { mounted = false; };
  }, [authPage, bootstrap, loadingMe]);

  const onAuthenticated = useCallback((payload: LedgerCreatedPayload) => {
    reset();
    setSessionRevokedFlag(false);
    setCustomRevokedNotice(null);
    announceSession(payload);
    setPendingRecoveryCode(payload.recoveryCode ?? null);
    setLoadingMe(true);
    void bootstrap();
  }, [announceSession, bootstrap, reset]);

  const fetchCached = useCallback(async <T,>(key: string, force = false): Promise<T | null> => {
    if (!verifiedRef.current || !meRef.current) return null;
    if (pendingMutations.current.has(key)) return getCached<T>(key) ?? null;
    if (!force && isCacheFresh(key)) return getCached<T>(key) ?? null;
    const pending = inflight.current.get(key);
    if (!force && pending) return pending.promise as Promise<T | null>;
    cancel(key);
    const gen = sessionGenRef.current;
    const controller = new AbortController();
    const current = () => gen === sessionGenRef.current && !controller.signal.aborted;
    const promise = requestResource(key, controller.signal).then((value) => {
      if (!current()) return null;
      inflight.current.delete(key);
      // Monthly bills also return categories, but omit systemKey.
      if (key.startsWith("week:") && value && typeof value === "object" && "categories" in value && Array.isArray(value.categories))
        setCached("categories", value.categories);
      setCached(key, value);
      return value as T;
    }).catch((error) => {
      if (!current()) return null;
      throw error;
    }).finally(() => {
      if (inflight.current.get(key)?.controller === controller) {
        inflight.current.delete(key);
        listeners.current.forEach((notify) => notify());
      }
    });
    inflight.current.set(key, { controller, promise });
    listeners.current.forEach((notify) => notify());
    return promise;
  }, [cancel, getCached, isCacheFresh, setCached]);

  const beginMutation = useCallback((key: string) => {
    const gen = sessionGenRef.current;
    const pending = pendingMutations.current;
    pending.set(key, (pending.get(key) ?? 0) + 1);
    cancel(key);
    return () => {
      if (gen !== sessionGenRef.current) return;
      const remaining = (pending.get(key) ?? 1) - 1;
      if (remaining) {
        pending.set(key, remaining);
        return;
      }
      pending.delete(key);
      // Wake subscribers even if a rollback made the entry look fresh again.
      invalidatePrefix(key);
      if (key === "week:" + currentWeekStartRef.current) {
        void fetchCached(key).catch(() => {});
      }
    };
  }, [cancel, fetchCached, invalidatePrefix]);

  const fetchWeekDashboard = useCallback((start: string, opts?: { force?: boolean }) =>
    fetchCached<WeekDashboardData>("week:" + start, opts?.force), [fetchCached]);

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

  const setCanChangePasswordCache = useCallback((canChange: boolean) => {
    const current = meRef.current;
    if (!current || current.ledger.canChangePassword === canChange) return;
    updateSession({
      ...current,
      ledger: {
        ...current.ledger,
        canChangePassword: canChange,
      },
    });
  }, [updateSession]);

  const applyProfileUpdate = useCallback(
    (next: SessionInfo, weekStartChanged = false, broadcast = true) => {
      const merged: SessionInfo = {
        ...next,
        ledger: {
          ...meRef.current?.ledger,
          ...next.ledger,
        },
      };
      if (broadcast) {
        sync.current?.postMessage({
          type: "PROFILE_UPDATED",
          ledger: merged.ledger,
          weekStartChanged,
        });
      }
      if (weekStartChanged) {
        for (const key of Array.from(inflight.current.keys())) {
          if (key.startsWith("week:") || key.startsWith("report:weekly:")) {
            cancel(key);
          }
        }
        for (const key of Array.from(cacheRef.current.keys())) {
          if (key.startsWith("week:") || key.startsWith("report:weekly:")) {
            cacheRef.current.delete(key);
          }
        }
        const nextDay = merged.ledger.weekStartDay ?? DEFAULT_WEEK_START_DAY;
        const nextCurrentWeek = getWeekStartForDate(today, nextDay);
        currentWeekStartRef.current = nextCurrentWeek;
        setRailWeekSummary(null);
        updateSession(merged);
        listeners.current.forEach((notify) => notify());
        void fetchWeekDashboard(nextCurrentWeek, { force: true }).catch(() => {
          // ignore passive refresh failures
        });
        return;
      }
      updateSession(merged);
    },
    [cancel, fetchWeekDashboard, today, updateSession]
  );

  const applyProfileUpdateRef = useRef(applyProfileUpdate);
  applyProfileUpdateRef.current = applyProfileUpdate;

  // If the calendar rolls over into a new week while the app is open, load the new current week
  useEffect(() => {
    if (!verified || railWeekSummary?.weekStart === currentWeekStart) return;
    const cached = getCached<WeekDashboardData>("week:" + currentWeekStart);
    if (cached) {
      setRailWeekSummary(cached);
      setCapaSpentPercent(calcSpentPercent(cached));
    }
    ensureCurrentWeekSummary();
  }, [verified, currentWeekStart, railWeekSummary, ensureCurrentWeekSummary, getCached]);

  const revokedNotice = sessionRevokedFlag
    ? getAppMessages(locale).common.sessionRevokedDefault
    : customRevokedNotice;

  const onboardingSlides = useMemo(
    () =>
      buildOnboardingSlides({
        displayName: me?.ledger.displayName ?? "",
        weekStartDay,
        locale,
        platform: "web",
      }),
    [me?.ledger.displayName, weekStartDay, locale]
  );

  const handleGuideCompletedLocally = useCallback((version: number) => {
    setMe((prev) =>
      prev
        ? {
            ...prev,
            ledger: {
              ...prev.ledger,
              guideCompletedVersion: Math.max(prev.ledger.guideCompletedVersion ?? 0, version),
            },
          }
        : prev
    );
  }, []);

  const onboarding = useOnboarding({
    verified,
    loadingMe,
    authPage,
    ledger: me?.ledger ?? null,
    onGuideCompletedLocally: handleGuideCompletedLocally,
  });

  const openGuideModal = onboarding.openReplayGuide;

  const contextValue = useMemo<IslandAppContextValue>(
    () => ({
      me,
      loadingMe,
      verified,
      bootstrapError,
      retryBootstrap,
      isFetching,
      getEntry,
      subscribe,
      isCacheFresh,
      fetchCached,
      revokedNotice,
      pendingRecoveryCode,
      setPendingRecoveryCode,
      onAuthenticated,
      updateSession,
      applyProfileUpdate,
      setCanChangePasswordCache,
      openProfileModal,
      openGuideModal,
      openFeedbackModal,
      clearSession,
      getCached,
      setCached,
      beginMutation,
      invalidatePrefix,
      fetchWeekDashboard,
      theme,
      themeHydrated,
      toggleTheme,
      locale,
      localeHydrated,
      setLocale,
      today,
      weekStartDay,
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
      verified,
      bootstrapError,
      retryBootstrap,
      isFetching,
      getEntry,
      subscribe,
      isCacheFresh,
      fetchCached,
      revokedNotice,
      pendingRecoveryCode,
      onAuthenticated,
      updateSession,
      applyProfileUpdate,
      setCanChangePasswordCache,
      openProfileModal,
      openGuideModal,
      openFeedbackModal,
      clearSession,
      getCached,
      setCached,
      beginMutation,
      invalidatePrefix,
      fetchWeekDashboard,
      theme,
      themeHydrated,
      toggleTheme,
      locale,
      localeHydrated,
      setLocale,
      today,
      weekStartDay,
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

  const capaQuoteContext = useMemo(() => ({
    today, weekStartDay, week: railWeekSummary, spentPercent: capaSpentPercent,
    subscribe, getEntry,
  }), [today, weekStartDay, railWeekSummary, capaSpentPercent, subscribe, getEntry]);

  const showOnboardingGate = onboarding.needsWelcome;

  return (
    <IslandAppContext.Provider value={contextValue}>
      {showOnboardingGate ? (
        <WelcomeModal
          isEditingFromGuide={onboarding.editingWelcomeFromGuide}
          onCompleted={onboarding.finishWelcomeStep}
        />
      ) : (
        <div className="contents" inert={!!me && !verified}>{children}</div>
      )}
      {verified && me && !showOnboardingGate ? (
        <>
          <EditProfileModal
            open={profileModalOpen}
            initialTab={profileModalTab}
            onClose={closeProfileModal}
          />
          {onboarding.guideOpen && (
            <OnboardingModal
              key={me.ledger.id}
              ledgerId={me.ledger.id}
              isReplay={onboarding.isReplay}
              slides={onboardingSlides}
              onEditWelcome={onboarding.reopenWelcomeFromGuide}
              onFinish={onboarding.completeOrSkipGuide}
            />
          )}
        </>
      ) : null}
      {verified && me && !authPage && !showOnboardingGate && capaVisible ? (
        <CapaCompanion
          key={me.ledger.id}
          quoteContext={capaQuoteContext}
          spentPercent={capaSpentPercent}
          paused={openModalCount > 0}
          locale={locale}
          onHide={handleHideCapa}
        />
      ) : null}
      <FeedbackLauncher
        open={feedbackModalOpen}
        onOpen={openFeedbackModal}
        onClose={closeFeedbackModal}
        locale={locale}
        dark={themeHydrated && theme === "dark"}
        accountEmail={me?.ledger.email ?? ""}
        ledgerKey={me?.ledger.id ?? "guest"}
        registerOpenModal={registerOpenModal}
      />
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

export function useResource<T>(key: string, active: boolean, onError?: (error: unknown) => void) {
  const { verified, subscribe, getEntry, fetchCached, isCacheFresh } = useIslandApp();
  const entry = useSyncExternalStore(subscribe, () => getEntry(key), () => undefined);
  const errorRef = useRef(onError);
  errorRef.current = onError;
  useEffect(() => {
    if (!active || !verified) return;
    let watching = true;
    let timer: number;
    const revalidate = () => {
      window.clearTimeout(timer);
      if (document.hidden) return;
      if (entry && isCacheFresh(key)) {
        timer = window.setTimeout(revalidate, Math.max(1, entry.updatedAt + CACHE_TTL - Date.now()));
        return;
      }
      // Successful writes replace entry and schedule their own expiry.
      void fetchCached(key).catch((error) => {
        if (!watching) return;
        errorRef.current?.(error);
        window.clearTimeout(timer);
        timer = window.setTimeout(revalidate, CACHE_TTL);
      });
    };
    revalidate();
    window.addEventListener("focus", revalidate);
    document.addEventListener("visibilitychange", revalidate);
    return () => {
      watching = false;
      window.clearTimeout(timer);
      window.removeEventListener("focus", revalidate);
      document.removeEventListener("visibilitychange", revalidate);
    };
  }, [active, verified, key, entry, isCacheFresh, fetchCached]);
  return entry?.value as T | undefined;
}
