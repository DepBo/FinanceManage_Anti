"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CalendarClock, Eye, Moon, ShieldCheck, Sun, Wallet } from "lucide-react";
import { useIslandApp } from "@/components/providers/island-app-provider";

interface IslandShellProps {
  displayName: string;
  rightRail?: ReactNode;
  children: ReactNode;
}

const NAV_ITEMS = [
  { href: "/", label: "Sổ tuần", icon: Wallet },
  { href: "/fixed-bills", label: "Cố định", icon: CalendarClock },
  { href: "/reports", label: "Thống kê", icon: BarChart3 },
  { href: "/settings", label: "Thiết bị", icon: ShieldCheck },
] as const;

export function IslandShell({ displayName, rightRail, children }: IslandShellProps) {
  const pathname = usePathname();
  const { theme, toggleTheme, capaVisible, setCapaVisible } = useIslandApp();

  return (
    <div className="min-h-screen pb-24 md:pb-10">
      <div
        className={`mx-auto flex flex-col md:flex-row md:gap-6 md:px-6 md:pt-6 ${
          rightRail ? "max-w-5xl xl:max-w-[1320px]" : "max-w-5xl"
        }`}
      >
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex md:w-56 md:shrink-0 md:flex-col md:gap-4">
          <div className="island-card-surface p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-[#F8A6B2] bg-[#FFF5F6] p-1.5 shadow-[0_3px_0_#F8A6B2]">
                <img src="/brand-logo.svg" alt="Logo Sổ Đảo Capa" className="h-full w-full object-contain" />
              </div>
              <div className="min-w-0">
                <p className="whitespace-nowrap font-display text-lg font-extrabold leading-tight text-island-bark">
                  Sổ Đảo Capa
                </p>
                <p className="truncate text-xs font-bold text-island-bark-muted">
                  Sổ của {displayName}
                </p>
              </div>
            </div>
          </div>

          <nav aria-label="Điều hướng chính" className="island-card-surface flex flex-col gap-1.5 p-2.5">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex min-h-[44px] items-center gap-3 rounded-[16px] px-3.5 py-2.5 text-[15px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf ${
                    active
                      ? "border-2 border-island-leaf-deep bg-island-leaf text-white shadow-[0_3px_0_var(--island-leaf-deep)]"
                      : "border-2 border-transparent text-island-bark-muted hover:bg-island-sand hover:text-island-bark"
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span>{label}</span>
                </Link>
              );
            })}

            <div className="island-dashed-divider my-1" />

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Chuyển sang Đảo sáng" : "Chuyển sang Đảo Đêm"}
              className="flex min-h-[42px] w-full cursor-pointer items-center gap-3 rounded-[16px] border-2 border-transparent px-3.5 py-2 text-sm font-bold text-island-bark-muted transition-colors hover:bg-island-sand hover:text-island-bark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="h-5 w-5 shrink-0 text-island-honey" />
                  <span>Đảo sáng</span>
                </>
              ) : (
                <>
                  <Moon className="h-5 w-5 shrink-0" />
                  <span>Đảo Đêm</span>
                </>
              )}
            </button>

            {!capaVisible ? (
              <button
                type="button"
                onClick={() => setCapaVisible(true)}
                aria-label="Hiện linh vật Capa"
                className="flex min-h-[42px] w-full cursor-pointer items-center gap-3 rounded-[16px] border-2 border-transparent px-3.5 py-2 text-sm font-bold text-island-leaf transition-colors hover:bg-island-leaf-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf"
              >
                <Eye className="h-5 w-5 shrink-0" />
                <span>Hiện Capa</span>
              </button>
            ) : null}
          </nav>
        </aside>

        {/* Main Content (+ optional Right Companion Rail: sticky at xl >= 1280px, stacked below on < xl) */}
        <div className="flex min-w-0 flex-1 flex-col xl:flex-row xl:items-start xl:gap-6">
          <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-4 md:max-w-none md:px-0 md:pt-0 xl:min-w-0">
            {/* Mobile Header */}
            <header className="mb-4 flex items-center justify-between md:hidden">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[#F8A6B2] bg-[#FFF5F6] p-1.5 shadow-[0_3px_0_#F8A6B2]">
                  <img src="/brand-logo.svg" alt="Logo Sổ Đảo Capa" className="h-full w-full object-contain" />
                </div>
                <div>
                  <p className="whitespace-nowrap font-display text-lg font-extrabold leading-none text-island-bark">
                    Sổ Đảo Capa
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-island-bark-muted">
                    Chào {displayName}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === "dark" ? "Chuyển sang Đảo sáng" : "Chuyển sang Đảo Đêm"}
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

          {rightRail ? (
            <aside
              aria-label="Đảo và chuỗi ghi sổ"
              className="mx-auto mt-5 w-full max-w-xl px-4 md:mx-0 md:max-w-none md:px-0 xl:mt-0 xl:w-[328px] xl:shrink-0 2xl:w-[340px]"
            >
              <div className="xl:sticky xl:top-6">{rightRail}</div>
            </aside>
          ) : null}
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-island-border bg-island-card/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-sm md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-xs font-bold transition-colors ${
                  active
                    ? "bg-island-leaf-soft text-island-leaf"
                    : "text-island-bark-muted hover:bg-island-sand/60"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
