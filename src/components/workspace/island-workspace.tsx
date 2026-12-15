"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { FixedBillsView } from "@/components/bills/fixed-bills-view";
import { HomeLedgerApp } from "@/components/ledger/home-ledger-app";
import { WelcomeScreen } from "@/components/onboarding/welcome-screen";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { ReportsView } from "@/components/reports/reports-view";
import { SavingsGoalsView } from "@/components/savings/savings-goals-view";
import { DevicesAndRecoveryView } from "@/components/settings/devices-and-recovery-view";
import { IslandButton } from "@/components/ui/island-button";
import { IslandCard } from "@/components/ui/island-card";
import { ModalPanelActive } from "@/components/ui/island-modal";
import { IslandShell, TAB_PATHS, type IslandTab } from "@/components/ui/island-shell";
import { getAppMessages } from "@/lib/i18n";
import type { WeekSummary } from "@/lib/weeks";

const tabs = Object.keys(TAB_PATHS) as IslandTab[];
function locationTab() {
  return tabs.find((tab) => TAB_PATHS[tab] === window.location.pathname);
}

export function IslandWorkspace({ initialTab }: { initialTab: IslandTab }) {
  const { me, loadingMe, verified, bootstrapError, retryBootstrap, locale, revokedNotice, onAuthenticated } = useIslandApp();
  if (bootstrapError) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
        <IslandCard className="w-full space-y-4 text-center">
          <p role="alert" className="font-bold text-island-bark">
            {locale === "vi"
              ? "Chưa thể mở sổ. Bạn kiểm tra kết nối mạng rồi thử lại nhé."
              : "We couldn't open your ledger. Check your connection and try again."}
          </p>
          <IslandButton onClick={retryBootstrap}>
            {locale === "vi" ? "Thử lại" : "Try again"}
          </IslandButton>
        </IslandCard>
      </main>
    );
  }
  if (loadingMe || (me && !verified)) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
        <IslandCard className="w-full text-center">
          <p className="font-display text-xl font-extrabold text-island-bark">
            {getAppMessages(locale).ledger.openingApp}
          </p>
        </IslandCard>
      </main>
    );
  }
  if (!me) return <WelcomeScreen revokedNotice={revokedNotice} onAuthenticated={onAuthenticated} />;
  return <WorkspaceTabs key={me.ledger.id + ":" + me.device.id} initialTab={initialTab} />;
}

function WorkspaceTabs({ initialTab }: { initialTab: IslandTab }) {
  const { me, verified, fetchCached, today, currentWeekStart, railWeekSummary } = useIslandApp();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [visited, setVisited] = useState(() => new Set([initialTab]));
  const [railTarget, setRailTarget] = useState<HTMLDivElement | null>(null);
  const [rightRailTarget, setRightRailTarget] = useState<HTMLDivElement | null>(null);
  const [weeklyFilterRequest, setWeeklyFilterRequest] = useState<{
    id: number;
    categoryId: string;
    weekStart?: string;
  } | null>(null);
  const [summary, setSummary] = useState<WeekSummary | null>(railWeekSummary);
  const scroll = useRef<Partial<Record<IslandTab, number>>>({});
  const previous = useRef(initialTab);
  const switchTab = useCallback((tab: IslandTab, push = true) => {
    if (previous.current === tab) return;
    scroll.current[previous.current] = window.scrollY;
    previous.current = tab;
    setActiveTab(tab);
    setVisited((seen) => seen.has(tab) ? seen : new Set(seen).add(tab));
    if (push) window.history.pushState(null, "", TAB_PATHS[tab]);
  }, []);

  useLayoutEffect(() => {
    const old = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const sync = () => {
      const tab = locationTab();
      if (tab) switchTab(tab, false);
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      history.scrollRestoration = old;
    };
  }, [switchTab]);
  useLayoutEffect(() => {
    window.scrollTo({ top: scroll.current[activeTab] ?? 0, behavior: "instant" });
  }, [activeTab]);

  const canPrefetch = verified && me && !me.ledger.needsOnboarding;
  const month = today.slice(0, 7);
  const prefetch = useCallback((tab: IslandTab) => {
    if (!canPrefetch || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const keys = {
      weekly: ["week:" + currentWeekStart, "quickPresets", "savingsGoals"],
      "fixed-bills": ["bills:" + month],
      savings: ["savingsGoals"],
      reports: ["report:monthly:" + month],
      settings: ["devices"],
    };
    for (const key of keys[tab]) void fetchCached(key).catch(() => {});
  }, [canPrefetch, currentWeekStart, fetchCached, month]);

  useEffect(() => {
    if (!canPrefetch) return;
    const run = () => {
      prefetch("fixed-bills");
      prefetch("reports");
      prefetch("settings");
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(run);
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(run, 250);
    return () => window.clearTimeout(timer);
  }, [canPrefetch, prefetch]);

  if (!me) return null;
  return (
    <IslandShell
      displayName={me.ledger.displayName}
      activeTab={activeTab}
      onSelectTab={switchTab}
      onPrefetchTab={prefetch}
      rightRailSummary={activeTab === "weekly" ? summary : undefined}
      leftRailExtra={<div hidden={activeTab !== "weekly"} ref={setRailTarget} />}
      rightRailExtra={<div hidden={activeTab !== "weekly"} ref={setRightRailTarget} />}
    >
      {tabs.map((tab) => {
        if (!visited.has(tab)) return null;
        const active = activeTab === tab;
        return (
          <div key={tab} hidden={!active} aria-hidden={!active}>
            <ModalPanelActive.Provider value={active}>
              {tab === "weekly" && (
                <HomeLedgerApp
                  embedded
                  active={active}
                  railTarget={railTarget}
                  rightRailTarget={rightRailTarget}
                  filterRequest={weeklyFilterRequest}
                  onSummaryChange={setSummary}
                  onOpenSavingsTab={() => switchTab("savings")}
                />
              )}
              {tab === "fixed-bills" && <FixedBillsView embedded active={active} />}
              {tab === "savings" && <SavingsGoalsView embedded active={active} />}
              {tab === "reports" && (
                <ReportsView
                  embedded
                  active={active}
                  onOpenCategoryInWeekly={(categoryId, targetWeekStart) => {
                    setWeeklyFilterRequest({
                      id: Date.now(),
                      categoryId,
                      weekStart: targetWeekStart,
                    });
                    switchTab("weekly");
                  }}
                />
              )}
              {tab === "settings" && <DevicesAndRecoveryView embedded active={active} />}
            </ModalPanelActive.Provider>
          </div>
        );
      })}
    </IslandShell>
  );
}
