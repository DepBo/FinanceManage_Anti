# Web Island Companion Rail Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the Right Companion Rail on the Web Sổ tuần page (`D:\FinanceManageAnti`) with the 5-state watercolor Island Status Card (0–25% / 26–75% / 76–95% / 96–100%+ / Đảo Đêm) and the 7-day Weekly Streak Card ("CHUỖI GHI SỔ TUẦN NÀY"), powered by real weekly ledger data with strict performance guardrails.

**Architecture:** Convert the 5 pixel-aligned master island JPEGs into content-hashed static WebP assets under `public/island/` with a generated manifest (`src/lib/island-assets.generated.ts`) so `immutable` 1-year caching is safe against future artwork updates. Isolate all tier-selection, daily-allowance, quote, and weekly-streak calculations into a pure TypeScript module (`src/lib/island-companion.ts`) backed by Vitest unit tests. Render both cards inside a strictly memoized `IslandCompanionRail` component (no direct context subscription) slotted into an optional `rightRail` prop on `IslandShell` (`xl:` 3-column sticky layout at `≥ 1280px`, stacking cleanly below `<main>` on `< 1280px`).

**Tech Stack:** Next.js 15.5.29 (App Router — do NOT upgrade), React 19, TypeScript, Tailwind CSS v4, `sharp` (asset build script), Vitest.

**Spec:** Approved interactive mockup at `C:\Users\Acer\.gemini\antigravity\brain\9f6fe894-1d44-40ae-816f-04bb741f5f5e\desktop-island-studio-mockup.html`, master aligned assets in `D:\FinanceManageAnti\docs\design-assets\island-diorama\`, and Codex performance review at `C:\Users\Acer\.codex\visualizations\island-rail-plan-review-2026-12-05.md`.

## Global Constraints

- Brand name is **Sổ Đảo Capa**; theme labels remain `"Đảo sáng"` (light) and `"Đảo Đêm"` (dark).
- Keep all existing Web routes (`/`, `/fixed-bills`, `/reports`, `/settings`), Capa floating mascot, API endpoints, and modals untouched in behavior. Zero new API calls or polling.
- **Content-hashed immutable assets:** Every WebP in `public/island/` MUST include an 8-char SHA-256 content hash in its filename (e.g. `island-0-25.<hash>.webp`) before applying `Cache-Control: public, max-age=31536000, immutable`.
- **Single-image initial load & dark-mode hydration safety:** Never preload all 5 images. Wait for `themeHydrated` from `IslandAppProvider` before mounting the first `<img>` so Dark Mode users do NOT fetch a daytime image and immediately discard it for `island-night`. On `< xl` (mobile/tablet below the fold), set `loading="lazy"`.
- **Race-safe 2-layer crossfade:** Keep the current image visible until the incoming image finishes `img.decode()`. Cancel/ignore stale loads on rapid state switches, preserve current image on error, clean up all timers/listeners on unmount, and never exceed 2 `<img>` DOM nodes.
- **Particle budget & pause discipline:** At most 6–8 lightweight CSS elements for the active state on desktop (`xl:`) only; no dynamic `blur`/`filter`, no blanket `will-change`, no per-frame React state. Pause animations (`animation-play-state: paused`) whenever `isModalOpen`, `document.hidden`, rail is outside viewport (`IntersectionObserver`), or `prefers-reduced-motion: reduce`. On mobile/tablet (`< xl`), render static artwork only (no particles).
- **No timer polling for `today`:** Update `today` only via `visibilitychange` (when returning to tab) or a single midnight timeout — never a per-second/per-minute `setInterval`.
- Do NOT run `git push` automatically; leave clean local commits for the user to push.

## Review Focus

- `totalFunds === 0` (user has not set an opening balance yet for the week): must never divide by zero or show `NaN%`; if `totalExpense === 0` show `0–25%` bloom with a gentle prompt to set opening balance, if `totalExpense > 0` show `rain` with an overspent prompt.
- `spentPercent > 100%` or `currentBalance < 0`: badge must show `"Vượt ngân sách"` and daily allowance must clamp at `0đ/ngày` (never negative).
- Viewing a **past week** (`today > weekEnd`) or **future week** (`today < weekStart`): remaining days calculation must never divide by zero or show negative days; past weeks show `"Tổng kết tuần đã qua"`.
- **Mid-day streak fairness**: if the user logged Mon–Wed and today is Thu (0 transactions yet today), keep `3 ngày liên tiếp` (don't reset to 0 at 00:01 AM) while showing a subtle dashed honey ring on Thu (`today_empty`).
- **Memoization & rapid-toggle resilience**: typing in search must NOT re-render `IslandCompanionRail` or recompute streak; toggling Dark/Light 10× rapidly must not flash white, let stale images win races, or leak DOM nodes/timers; `theme` toggle must NOT recompute weekly streak.

---

## File Structure

- **Create:** `scripts/optimize-island-assets.cjs` — Node + `sharp` script converting the 5 master JPEGs from `docs/design-assets/island-diorama/` into 5 content-hashed WebP files in `public/island/` (`768×429`, quality 84, ~41–56 KB each), pruning stale hashes, and generating `src/lib/island-assets.generated.ts`.
- **Create:** `public/island/island-0-25.<hash>.webp`, `island-26-75.<hash>.webp`, `island-76-95.<hash>.webp`, `island-96-100.<hash>.webp`, `island-night.<hash>.webp` — Content-hashed WebP scenes.
- **Create:** `src/lib/island-assets.generated.ts` — Generated typed map of the 5 hashed URLs + intrinsic `width`/`height` (`768`, `429`).
- **Modify:** `next.config.ts` — Add immutable `Cache-Control` header for `/island/:path*`.
- **Create:** `src/lib/island-companion.ts` — Pure domain logic: tier resolution (`0–25`, `26–75`, `76–95`, `96–100+`), daily allowance calculation, personalized quote builder, and single-pass 7-day weekly streak calculator.
- **Create:** `tests/island-companion.test.ts` — Comprehensive Vitest unit tests covering all 4 tiers, boundaries (25/26, 75/76, 95/96), dark mode, zero-funds, overspent, past/future weeks, and mid-day streak rules.
- **Create:** `src/components/island/island-companion.css` — GPU-only keyframes (`transform`/`opacity`) for petals, rain, and fireflies + pause class `.island-fx-paused` + `@media (prefers-reduced-motion: reduce)`.
- **Create:** `src/components/island/island-companion-rail.tsx` — Memoized right rail (`React.memo`, props-only, zero context subscription) with race-safe `Image.decode()` 2-layer crossfade, `IntersectionObserver` + `document.hidden` + `isModalOpen` pause control, split `useMemo` for streak vs companion, Island Status Card, and Weekly Streak Card.
- **Modify:** `src/components/providers/island-app-provider.tsx` — Expose `themeHydrated: boolean` and `isModalOpen: boolean` (`openModalCount > 0`) on `IslandAppContextValue` so `HomeLedgerApp` can pass them cleanly as props to `IslandCompanionRail`.
- **Modify:** `src/components/ui/island-shell.tsx` — Add optional `rightRail?: ReactNode` prop; widen outer container on `xl:` (`≥ 1280px`, `max-w-[1320px]`) only when `rightRail` is provided; render sticky right column (`xl:w-[328px] 2xl:w-[340px]`) on `xl:` and stacked section below `<main>` on `< xl`.
- **Modify:** `src/components/ledger/home-ledger-app.tsx` — Track `today` with `visibilitychange` (zero timer polling), pass `weekSummary` reference directly (no copying) + `displayName`, `today`, `theme`, `themeHydrated`, `isModalOpen` to `<IslandCompanionRail />` via `IslandShell`'s `rightRail`.

---

### Task 1: Content-Hashed WebP Island Assets & Immutable Cache

**Files:**
- Create: `scripts/optimize-island-assets.cjs`
- Create: `public/island/island-*.<hash>.webp` (5 files)
- Create: `src/lib/island-assets.generated.ts`
- Modify: `next.config.ts:21-31`

**Interfaces:**
- Produces `src/lib/island-assets.generated.ts`:
  ```ts
  export const ISLAND_ASSET_WIDTH = 768;
  export const ISLAND_ASSET_HEIGHT = 429;
  export const ISLAND_ASSET_URLS = {
    bloom: "/island/island-0-25.<hash>.webp",
    afternoon: "/island/island-26-75.<hash>.webp",
    sunset: "/island/island-76-95.<hash>.webp",
    rain: "/island/island-96-100.<hash>.webp",
    night: "/island/island-night.<hash>.webp",
  } as const;
  ```

- [ ] **Step 1: Write `scripts/optimize-island-assets.cjs`**
  - Convert the 5 source files from `docs/design-assets/island-diorama/` (`island-25-bloom.jpg`, `island-50-afternoon.jpg`, `island-75-sunset.jpg`, `island-95-rain.jpg`, `island-night.jpg`) via `sharp` (`resize({ width: 768, withoutEnlargement: true })`, `webp({ quality: 84, effort: 5 })`).
  - Hash each WebP buffer (`sha256` first 8 hex chars), remove any previous `public/island/island-*.webp` files, write hashed `.webp` files, and generate `src/lib/island-assets.generated.ts` with exact dimensions and URLs.
- [ ] **Step 2: Run the optimization script**
  - Run: `node scripts/optimize-island-assets.cjs`
  - Expected: 5 hashed `.webp` files in `public/island/` (~41–57 KB each) + valid `src/lib/island-assets.generated.ts`.
- [ ] **Step 3: Add `/island/:path*` immutable cache header in `next.config.ts`**
  - Add `Cache-Control: public, max-age=31536000, immutable` for `/island/:path*`.
- [ ] **Step 4: Commit**
  - Commit `scripts/optimize-island-assets.cjs`, `public/island/*.webp`, `src/lib/island-assets.generated.ts`, and `next.config.ts`.

---

### Task 2: Pure Companion State & Weekly Streak Logic (TDD)

**Files:**
- Create: `src/lib/island-companion.ts`
- Test: `tests/island-companion.test.ts`

**Interfaces:**
- Consumes: `addDays`, `getIsoDayOfWeek` from `@/lib/dates`; `formatVnd` from `@/lib/money`; `WeekSummary`, `WeekTransactionItem` from `@/lib/weeks`; `ISLAND_ASSET_URLS` from `@/lib/island-assets.generated`.
- Produces:
  ```ts
  export type IslandTier = "bloom" | "afternoon" | "sunset" | "rain";

  export interface IslandAllowanceInfo {
    label: string;
    valueText: string;
    badgeText: string;
    badgeTone: "leaf" | "sky" | "honey" | "coral" | "muted";
  }

  export interface IslandCompanionModel {
    tier: IslandTier;
    imageSrc: string;
    spentPercent: number;
    pillText: string;
    quote: string;
    allowance: IslandAllowanceInfo;
    showPetals: boolean;
    showRain: boolean;
    showFireflies: boolean;
  }

  export type StreakDayState = "logged" | "today_logged" | "today_empty" | "missed" | "future";

  export interface WeeklyStreakDay {
    date: string;
    shortLabel: string;
    state: StreakDayState;
    txCount: number;
  }

  export interface WeeklyStreakModel {
    days: WeeklyStreakDay[];
    consecutiveDays: number;
    loggedDaysCount: number;
    badgeText: string;
  }

  export function resolveIslandTier(spentPercent: number, totalFunds: number, totalExpense: number): IslandTier;
  export function computeIslandCompanion(params: {
    summary: Pick<WeekSummary, "weekStart" | "weekEnd" | "openingAmount" | "totalIncome" | "totalExpense" | "currentBalance">;
    displayName: string;
    today: string;
    theme: "light" | "dark";
  }): IslandCompanionModel;
  export function computeWeeklyStreak(
    weekStart: string,
    transactions: ReadonlyArray<Pick<WeekTransactionItem, "occurredOn">>,
    today: string
  ): WeeklyStreakModel;
  ```

- [ ] **Step 1: Write failing unit tests in `tests/island-companion.test.ts`**
  - Exact tier boundaries: `0%`, `25%` → `bloom`; `26%`, `75%` → `afternoon`; `76%`, `95%` → `sunset`; `96%`, `100%`, `120%` → `rain`.
  - `totalFunds === 0` with `totalExpense === 0` (`"Chưa đặt nguồn"`) and `totalExpense > 0` (`rain` + `"Vượt ngân sách"`).
  - `theme === "dark"` selects `ISLAND_ASSET_URLS.night`, sets `showFireflies: true`, `showPetals: false`, `showRain: false`.
  - Daily allowance for current week (Thu = 4 days left), Sunday (1 day left), negative balance (`0đ/ngày`), past week (`Tổng kết tuần đã qua`), future week (`Dự kiến 7 ngày tới`).
  - `computeWeeklyStreak`: Mon–Thu logged on Thu (`4`), Mon–Wed logged + Thu empty on Thu (`3` with mid-day grace, Thu=`today_empty`, Fri–Sun=`future`), Mon logged + Tue missed + Wed–Thu logged (`2`), past week with Mon–Fri logged (`5`, zero `future` days).
- [ ] **Step 2: Run Vitest to confirm RED**
  - Run: `npx vitest run tests/island-companion.test.ts`
- [ ] **Step 3: Implement `src/lib/island-companion.ts`**
  - Single-pass `Map<string, number>` count over `transactions` for streak calculation.
- [ ] **Step 4: Run Vitest to confirm GREEN**
  - Run: `npx vitest run`
- [ ] **Step 5: Commit**
  - Commit `src/lib/island-companion.ts` and `tests/island-companion.test.ts`.

---

### Task 3: Build `IslandCompanionRail` Component & GPU-Only Atmospheric CSS

**Files:**
- Create: `src/components/island/island-companion.css`
- Create: `src/components/island/island-companion-rail.tsx`

**Interfaces:**
- Consumes: `computeIslandCompanion`, `computeWeeklyStreak` from `@/lib/island-companion`; `ISLAND_ASSET_WIDTH`, `ISLAND_ASSET_HEIGHT` from `@/lib/island-assets.generated`; `IslandCard` from `@/components/ui/island-card`; `WeekSummary` from `@/lib/weeks`.
- Produces:
  ```tsx
  export interface IslandCompanionRailProps {
    summary: WeekSummary;
    displayName: string;
    today: string;
    theme: "light" | "dark";
    themeHydrated: boolean;
    isModalOpen: boolean;
  }
  export const IslandCompanionRail: React.NamedExoticComponent<IslandCompanionRailProps>;
  ```

- [ ] **Step 1: Create `src/components/island/island-companion.css`**
  - Define `@keyframes islandPetalFall`, `islandRainDrop`, `islandFireflyFloat` using strictly `transform` and `opacity` (no `filter`, no `blur`, no blanket `will-change`).
  - Add `.island-fx-paused * { animation-play-state: paused !important; }` and `@media (prefers-reduced-motion: reduce)` rule disabling particle animations and crossfade transitions.
- [ ] **Step 2: Create `src/components/island/island-companion-rail.tsx`**
  - Wrap component in `React.memo`; do NOT call `useIslandApp()` inside so context changes never bypass memoization.
  - Split `useMemo`:
    - `streak` depends ONLY on `[summary.weekStart, summary.transactions, today]` (switching Light/Dark does NOT recompute streak).
    - `companion` depends on `[summary, displayName, today, theme]`.
  - **Hydration-safe & race-safe 2-layer crossfade:**
    - When `!themeHydrated`: render stable `aspect-[16/10]` placeholder background (0 `<img>` mounted, 0 wasted daytime fetch for dark-mode users).
    - Once `themeHydrated`: use `displayedSrc` + `incomingSrc` + monotonic `loadSeqRef` + `new Image()` + `img.decode()`. Keep `displayedSrc` visible until `incomingSrc` is decoded; ignore stale results if `loadSeqRef.current` changed; keep `displayedSrc` on error; clean up transition timer on unmount; max 2 `<img>` elements in DOM at any time.
    - Set `width={ISLAND_ASSET_WIDTH} height={ISLAND_ASSET_HEIGHT} decoding="async"` and `loading={isDesktop ? "eager" : "lazy"}` (detected via `matchMedia("(min-width: 1280px)")` once on mount + listener).
  - **Pause discipline:** Track `inViewport` via `IntersectionObserver` on the diorama frame and `docHidden` via `document.visibilitychange`. Render particles ONLY on desktop (`isDesktop`) and pause whenever `isModalOpen || docHidden || !inViewport`.
  - **Card 1 (Island Status Card) & Card 2 (Weekly Streak Card):** Match the approved mockup styling, warm honey quote bubble, `tabular-nums` daily allowance box, and 7 accessible `T2–CN` day stamps.
- [ ] **Step 3: Typecheck**
  - Run: `npx tsc --noEmit`
- [ ] **Step 4: Commit**
  - Commit `src/components/island/island-companion.css` and `src/components/island/island-companion-rail.tsx`.

---

### Task 4: Wire into `IslandAppProvider`, `IslandShell`, `HomeLedgerApp` + A/B Perf & Visual Verification

**Files:**
- Modify: `src/components/providers/island-app-provider.tsx:29-76,200-235`
- Modify: `src/components/ui/island-shell.tsx:9-30,100-136`
- Modify: `src/components/ledger/home-ledger-app.tsx:1-25,52-75,435-450`

**Interfaces:**
- Produces on `IslandAppContextValue`: `themeHydrated: boolean`, `isModalOpen: boolean`.
- Produces on `IslandShellProps`: `rightRail?: ReactNode`.

- [ ] **Step 1: Expose `themeHydrated` and `isModalOpen` in `IslandAppProvider`**
  - Add `const [themeHydrated, setThemeHydrated] = useState(false);` and set `setThemeHydrated(true)` at the end of the initial `localStorage` `useEffect`.
  - Expose `isModalOpen: openModalCount > 0`.
- [ ] **Step 2: Extend `IslandShell` with optional `rightRail?: ReactNode`**
  - When `rightRail` is provided:
    - Outer flex wrapper switches to `max-w-5xl xl:max-w-[1320px] xl:flex-row` (keeping 2-column sidebar+main on `md`/`lg` with stacked rail below `<main>`, and roomy 3-column `224px | 1fr | 328–340px` on `xl:`/`2xl:` so `1024px` is never cramped).
    - Sticky right column on `xl:` (`xl:sticky xl:top-6`).
  - When `rightRail` is omitted (Fixed Bills, Reports, Settings): layout remains 100% unchanged.
- [ ] **Step 3: Wire `IslandCompanionRail` in `HomeLedgerApp`**
  - Keep `today` in state, refreshed on `document.visibilitychange` when tab becomes visible (no `setInterval`).
  - Pass `weekSummary` reference directly to `<IslandCompanionRail />` inside a `useMemo` dependent on `[weekSummary, me.ledger.displayName, today, theme, themeHydrated, isModalOpen]`, so typing in `searchQuery` or changing filters does NOT trigger a rail re-render.
- [ ] **Step 4: Run build, tests & real production A/B performance verification (`next start`)**
  - `npx tsc --noEmit` → 0 errors.
  - `npx vitest run` → All unit tests PASS.
  - `npm run build` → Clean production Next.js 15.5.29 build.
  - Headless Chrome CDP verification against live `next start` (desktop `1440×900`, `1280×800`, `1024×768`, and mobile `390×844` at 6× CPU throttle):
    - Waterfall check: only 1 hashed `/island/*.webp` fetched on initial load (both Light and persisted Dark mode reload); 0 new API calls; 0 `/island/*` re-requests across tab switches.
    - Typing 30 chars in search input: 0 long tasks `> 50ms` from rail, CLS `≤ 0.1`.
    - Rapid 10× Light/Dark toggle: max 2 `<img>` nodes in diorama, no white flash, no console/network errors.
    - Visual screenshots: Desktop Light (`1440×900`), Desktop Đảo Đêm (`1440×900`), Laptop (`1024×768`), Mobile (`390×844`).
- [ ] **Step 5: Commit**
  - Commit provider, shell, and home-ledger changes locally (do NOT push; hand over to user for review & push).
