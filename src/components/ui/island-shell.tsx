"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, CalendarClock, Download, Eye, Moon, Pencil, PiggyBank, Smartphone, Sun, Wallet } from "lucide-react";
import { IslandCompanionRail } from "@/components/island/island-companion-rail";
import { QuickPresetsBar } from "@/components/ledger/quick-presets-bar";
import { SavingsSummaryCard } from "@/components/savings/savings-summary-card";
import {
  useIslandApp,
  useResource,
  type WeekDashboardData,
} from "@/components/providers/island-app-provider";
import type { CategoryOption } from "@/components/ledger/transaction-composer-modal";
import { getWeekStartForDate, shiftWeek } from "@/lib/dates";
import { getAppMessages } from "@/lib/i18n";
import { ANDROID_APK_FILENAME, ANDROID_APK_PATH, ANDROID_APK_VERSION } from "@/lib/app-version";
import type { QuickPresetItem } from "@/lib/quick-presets";
import type { WeekSummary, WeekTransactionItem } from "@/lib/weeks";

export const TAB_PATHS = {
  weekly: "/",
  "fixed-bills": "/fixed-bills",
  savings: "/savings",
  reports: "/reports",
  settings: "/settings",
} as const;
export type IslandTab = keyof typeof TAB_PATHS;

interface IslandShellProps {
  activeTab?: IslandTab;
  onSelectTab?: (tab: IslandTab) => void;
  onPrefetchTab?: (tab: IslandTab) => void;
  displayName: string;
  /** Optional override (used on Weekly page when browsing past/future weeks). Omit on other pages to automatically display the persistent current-week companion rail. */
  rightRailSummary?: WeekSummary | null;
  /** Optional extra card rendered in the desktop left sidebar directly below navigation. */
  leftRailExtra?: ReactNode;
  /** Optional extra card rendered in the right sidebar directly below the companion rail. */
  rightRailExtra?: ReactNode;
  children: ReactNode;
}

function IslandRailSkeleton() {
  return (
    <div className="space-y-4">
      <div className="island-card-surface overflow-hidden">
        <div className="aspect-[16/10] w-full bg-island-sand/70" />
        <div className="space-y-3 p-4">
          <div className="h-16 rounded-[18px] bg-island-sand/60" />
          <div className="h-14 rounded-[16px] bg-island-sand/50" />
        </div>
      </div>
      <div className="island-card-surface h-28 bg-island-card" />
    </div>
  );
}

export function IslandShell({
  activeTab, onSelectTab, onPrefetchTab,
  displayName,
  rightRailSummary,
  leftRailExtra,
  rightRailExtra,
  children,
}: IslandShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    theme,
    themeHydrated,
    toggleTheme,
    locale,
    today,
    weekStartDay,
    currentWeekStart,
    capaVisible,
    setCapaVisible,
    isModalOpen,
    openProfileModal,
    setCached,
    invalidatePrefix,
    ensureCurrentWeekSummary,
  } = useIslandApp();

  const t = getAppMessages(locale);

  const usesSharedRail = rightRailSummary === undefined;
  const railWeekSummary = useResource<WeekDashboardData>("week:" + currentWeekStart, usesSharedRail);
  const effectiveRailSummary = usesSharedRail ? railWeekSummary : rightRailSummary;

  const quickPresets = useResource<QuickPresetItem[]>("quickPresets", true) ?? [];
  const cachedCategories = useResource<CategoryOption[]>("categories", false);
  const railCategories =
    cachedCategories ??
    (effectiveRailSummary && "categories" in effectiveRailSummary
      ? (effectiveRailSummary as WeekDashboardData).categories
      : railWeekSummary?.categories ?? []);

  function handleRailQuickPresetLogged(tx: WeekTransactionItem) {
    const targetWeek = getWeekStartForDate(tx.occurredOn, weekStartDay);
    invalidatePrefix("week:" + targetWeek);
    invalidatePrefix("week:" + shiftWeek(targetWeek, 1, weekStartDay));
    invalidatePrefix("week:" + shiftWeek(targetWeek, 2, weekStartDay));
    invalidatePrefix("report:");
    if (tx.savingsGoalId) {
      invalidatePrefix("savingsGoals");
    }
    ensureCurrentWeekSummary();
  }

  function handleOpenSavingsTab() {
    if (onSelectTab) {
      onSelectTab("savings");
    } else {
      router.push(TAB_PATHS.savings);
    }
  }

  const NavLink = onSelectTab ? "a" : Link;
  const navProps = (tab: IslandTab) => ({
    href: TAB_PATHS[tab],
    onPointerEnter: () => onPrefetchTab?.(tab),
    onTouchStart: () => onPrefetchTab?.(tab),
    onFocus: () => onPrefetchTab?.(tab),
    onClick: (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (!onSelectTab || event.defaultPrevented || event.button !== 0 ||
          event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      onSelectTab(tab);
    },
  });

  const navItems = [
    { tab: "weekly", label: t.nav.weekly, icon: Wallet },
    { tab: "fixed-bills", label: t.nav.fixedBills, icon: CalendarClock },
    { tab: "savings", label: t.nav.savings, icon: PiggyBank },
    { tab: "reports", label: t.nav.reports, icon: BarChart3 },
    { tab: "settings", label: t.nav.settings, icon: Smartphone },
  ] as const;

  return (
    <div className="min-h-screen pb-24 md:pb-10">
      <div className="mx-auto flex max-w-5xl flex-col md:flex-row md:gap-6 md:px-6 md:pt-6 xl:max-w-[1320px]">
        {/* Desktop Sidebar */}
        <aside className="hidden md:sticky md:top-6 md:flex md:w-56 md:shrink-0 md:self-start md:flex-col md:gap-4">
          <button
            type="button"
            onClick={() => openProfileModal("profile")}
            aria-label={t.profile.editProfileAria}
            title={t.profile.editProfileAria}
            className="island-card-surface group w-full cursor-pointer p-4 text-left transition-colors hover:bg-island-sand/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-[#E6C88C] bg-[#FFFDF6] p-1 shadow-[0_3px_0_#E6C88C]">
                <img src="/brand-logo.png" alt={t.brand.logoAlt} className="h-full w-full object-contain" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="whitespace-nowrap font-display text-lg font-extrabold leading-tight text-island-bark">
                  {t.brand.name}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-xs font-bold text-island-bark-muted">
                  <span className="truncate">{t.brand.ledgerOf(displayName)}</span>
                  <Pencil className="h-3 w-3 shrink-0 opacity-60 transition-opacity group-hover:opacity-100" />
                </p>
              </div>
            </div>
          </button>

          <nav aria-label={t.nav.mainAria} className="island-card-surface flex flex-col gap-1.5 p-2.5">
            {navItems.map(({ tab, label, icon: Icon }) => {
              const active = activeTab ? activeTab === tab : pathname === TAB_PATHS[tab];
              return (
                <NavLink
                  key={tab}
                  {...navProps(tab)} aria-current={active ? "page" : undefined}
                  className={`flex min-h-[44px] items-center gap-3 rounded-[16px] px-3.5 py-2.5 text-[15px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf ${
                    active
                      ? "border-2 border-island-leaf-deep bg-island-leaf text-white shadow-[0_3px_0_var(--island-leaf-deep)]"
                      : "border-2 border-transparent text-island-bark-muted hover:bg-island-sand hover:text-island-bark"
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span>{label}</span>
                </NavLink>
              );
            })}

            <div className="island-dashed-divider my-1" />

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? t.nav.switchToDay : t.nav.switchToNight}
              className="flex min-h-[42px] w-full cursor-pointer items-center gap-3 rounded-[16px] border-2 border-transparent px-3.5 py-2 text-sm font-bold text-island-bark-muted transition-colors hover:bg-island-sand hover:text-island-bark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="h-5 w-5 shrink-0 text-island-honey" />
                  <span>{t.nav.dayIsland}</span>
                </>
              ) : (
                <>
                  <Moon className="h-5 w-5 shrink-0" />
                  <span>{t.nav.nightIsland}</span>
                </>
              )}
            </button>

            <a
              href={ANDROID_APK_PATH}
              download={ANDROID_APK_FILENAME}
              title={
                locale === "en"
                  ? `Download Android App (v${ANDROID_APK_VERSION})`
                  : `Tải app Android (v${ANDROID_APK_VERSION})`
              }
              className="flex min-h-[42px] w-full cursor-pointer items-center gap-3 rounded-[16px] border-2 border-transparent px-3.5 py-2 text-sm font-bold text-island-leaf transition-colors hover:bg-island-leaf-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf"
            >
              <Download className="h-5 w-5 shrink-0" />
              <span className="truncate">
                {locale === "en" ? "Android App" : "Tải app Android"}
              </span>
            </a>

            {!capaVisible ? (
              <button
                type="button"
                onClick={() => setCapaVisible(true)}
                aria-label={t.nav.showCapaAria}
                className="flex min-h-[42px] w-full cursor-pointer items-center gap-3 rounded-[16px] border-2 border-transparent px-3.5 py-2 text-sm font-bold text-island-leaf transition-colors hover:bg-island-leaf-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf"
              >
                <Eye className="h-5 w-5 shrink-0" />
                <span>{t.nav.showCapa}</span>
              </button>
            ) : null}
          </nav>

          {/* Persistent Left Rail: Quick Expense Presets (visible on all pages) */}
          <QuickPresetsBar
            layout="rail"
            presets={quickPresets}
            categories={railCategories}
            defaultDate={effectiveRailSummary && effectiveRailSummary.weekStart !== currentWeekStart
              ? effectiveRailSummary.weekStart
              : today}
            onPresetsChange={(next) => setCached("quickPresets", next)}
            onTransactionLogged={handleRailQuickPresetLogged}
          />

          {leftRailExtra}
        </aside>

        {/* Main Content + Persistent Right Companion Rail (sticky at xl >= 1280px, stacked below on < xl) */}
        <div className="flex min-w-0 flex-1 flex-col xl:flex-row xl:items-start xl:gap-6">
          <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-4 md:max-w-none md:px-0 md:pt-0 xl:min-w-0">
            {/* Mobile Header */}
            <header className="mb-4 flex items-center justify-between md:hidden">
              <button
                type="button"
                onClick={() => openProfileModal("profile")}
                aria-label={t.profile.editProfileAria}
                className="group flex min-w-0 cursor-pointer items-center gap-2.5 rounded-2xl pr-2 text-left transition-colors hover:bg-island-sand/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[#E6C88C] bg-[#FFFDF6] p-1 shadow-[0_3px_0_#E6C88C]">
                  <img src="/brand-logo.png" alt={t.brand.logoAlt} className="h-full w-full object-contain" />
                </div>
                <div className="min-w-0">
                  <p className="whitespace-nowrap font-display text-lg font-extrabold leading-none text-island-bark">
                    {t.brand.name}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs font-bold text-island-bark-muted">
                    <span className="truncate">{t.brand.greeting(displayName)}</span>
                    <Pencil className="h-3 w-3 shrink-0 opacity-65" />
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === "dark" ? t.nav.switchToDay : t.nav.switchToNight}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-card text-island-bark shadow-[0_3px_0_var(--island-border)]"
              >
                {theme === "dark" ? (
                  <Sun className="h-5 w-5 text-island-honey" />
                ) : (
                  <Moon className="h-5 w-5" />
                )}
              </button>
            </header>

            {children}
          </main>

          <aside
            aria-label={t.nav.railAria}
            className="mx-auto mt-5 w-full max-w-xl px-4 md:mx-0 md:max-w-none md:px-0 xl:mt-0 xl:w-[328px] xl:shrink-0 2xl:w-[340px]"
          >
            <div className="space-y-4 xl:sticky xl:top-6">
              {effectiveRailSummary ? (
                <IslandCompanionRail
                  summary={effectiveRailSummary}
                  displayName={displayName}
                  today={today}
                  theme={theme}
                  themeHydrated={themeHydrated}
                  isModalOpen={isModalOpen}
                  locale={locale}
                />
              ) : (
                <IslandRailSkeleton />
              )}

              {/* Persistent Right Rail: Savings Goals Summary (visible on all pages) */}
              <SavingsSummaryCard active onOpenSavingsTab={handleOpenSavingsTab} />

              {rightRailExtra}
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label={t.nav.mobileAria}
        className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-island-border bg-island-card/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-sm md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          {navItems.map(({ tab, label, icon: Icon }) => {
            const active = activeTab ? activeTab === tab : pathname === TAB_PATHS[tab];
            return (
              <NavLink
                key={tab}
                {...navProps(tab)} aria-current={active ? "page" : undefined}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-xs font-bold transition-colors ${
                  active
                    ? "bg-island-leaf-soft text-island-leaf"
                    : "text-island-bark-muted hover:bg-island-sand/60"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
