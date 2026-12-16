# Sổ Đảo Capa — Project Context (Save Game)

> Concise single source of truth for starting a new chat or after `/compact` without losing project rules or state. Keep this file under ~100 lines and update it after major milestones. **Never store secrets or tokens here.**

## 1. Brand & Design Rules
- **App Name:** **Sổ Đảo Capa** (`so-dao-capa`, mobile URL scheme `sodaocapa://`, "Capa" = Capybara mascot).
- **Theme Labels:** Light mode = `"Đảo sáng"` (`#F8F8F0` parchment), Dark mode = `"Đảo Đêm"` (`#231D17` warm cocoa, `[data-theme="dark"]` — never cold black).
- **Key Visual Rules:**
  - Primary expense CTA ("+ Ghi chi tiêu") & mobile FAB use **warm honey gold `#F2B84B`** (never danger red).
  - Keep `/brand-logo.svg` intact; prefer crisp **Lucide SVG icons** (never blurry Windows raster emojis in UI badges/headers).
  - Style: **Animal Island UI (AIU)** — tactile `2px` warm borders, subtle bottom lip shadows, Baloo 2 headings + Nunito body, tabular-nums for VND.
  - **Persistent Side Rails (Web — ALL Pages):** Everything placed in the left rail (e.g., `QuickPresetsBar`) and right rail (e.g., `IslandCompanionRail`, `SavingsSummaryCard`, and any future side-rail cards) MUST live inside `IslandShell` so it stays visible across **all** tabs/routes (`/`, `/fixed-bills`, `/savings`, `/reports`, `/settings`), never hidden when switching pages.

## 2. Workspaces & Strict Boundaries
- **Web + Backend (Primary):** `D:\FinanceManageAnti`
  - Stack: Next.js `15.5.29` (App Router — do NOT upgrade), React 19, TypeScript, Tailwind CSS v4, Supabase, Vitest.
  - Deploy: Vercel `https://sochitieu-ten.vercel.app` (GitHub `DepBo/FinanceManage_Anti`, `main`).
  - Supabase Project Ref: `kegndfhnwlbqpvanmxyt` (`https://kegndfhnwlbqpvanmxyt.supabase.co`).
  - Env var needed on Vercel: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (already added to local `.env.local`).
- **Mobile Native App:** `D:\FinanceManageMobile`
  - Stack: Expo SDK 58 + Expo Router + TypeScript + Vitest (`npx expo start --tunnel`, Expo account `reaper1621`).
  - Calls Web Backend API (`https://sochitieu-ten.vercel.app`) with header `X-Client-Platform: mobile` + `Authorization: Bearer <token>`.
- **Official Custom Cursor (Web, Implemented):** **Capa Cursor V3** (`docs/capa-cursor-v3.md`, `src/lib/capa-cursor-art.ts`, `src/lib/capa-cursor-engine.ts`, `src/components/capa/capa-cursor-controller.tsx`). Direct explicit-size HiDPI SVG data URLs (0ms native OS cursor, no `<canvas>`), 6 states (`Default`, `Pointer` — **no hand icon**, `Text`, `Grab`, `Grabbing` directional flip via `CapaController`, `Loading` 48-frame coin on localized busy surface), `32px` default (`24/32/40/48px`), click sparkles, mouse-only (`any-hover`/`any-pointer`), toggle + size in Settings.
- **DO NOT TOUCH:** `C:\Users\Acer\Downloads\FinananceManage` (unrelated `tieu-vat` project) or `docs/design-assets/` (local untracked master art).

## 3. Completed Milestones (Ready Locally — User Pushes Manually)
- **Core Ledger & Analytics (Web + Mobile):** Weekly budget (`Sổ tuần`), recurring fixed bills (`Cố định` with atomic pay/skip/unpay), monthly MoM + weekly reports (`Thống kê`), custom categories, `.xlsx/.csv/.json` export.
- **Pixel Capa Mascot & 179-Quote Personality Engine (Web — Post-Login Only):** Lossless WebP sprite sheets (`public/capa/capa-sheet-{96,288}.webp`), WAAPI jump, rAF drag, right-click resize (`80–224px`) & hide, restore button in sidebar/settings; powered by pre-indexed 179-quote bank (`src/lib/capa-quotes.ts`, `capa-speech.ts`, `capa-context.ts`, zero-dep `capa-events.ts`) loaded strictly inside the lazy `CapaCompanion` chunk (**0 bytes on Login page**), reacting to clicks (incl. `>= 6` spam/2s), drag, AFK, theme, custom `weekStartDay` end-of-week, live week budget, transactions & piggy bank goals.
- **Persistent Right Companion Rail (Web All 4 Pages) + Mobile Compact Island Card (Sổ tuần):**
  - Web: `IslandCompanionRail` persistently rendered via `IslandShell` across all 4 pages (`/`, `/fixed-bills`, `/reports`, `/settings`), backed by session-safe & sequence-safe deduplicated `fetchWeekDashboard` in `IslandAppProvider`, Vietnam UTC+7 midnight rollover timer, and live refresh on bill pay/unpay.
  - Mobile: Compact `IslandCompanionCard` (5 bundled WebP assets in `assets/island/`, mood pill, quote, daily allowance, 7-day streak) on `Sổ tuần` tab only, WCAG AA verified contrast (`≥ 4.84:1`), auto-syncing via `useFocusEffect` + `weekCacheVersion`.
- **Full Bilingual VI ↔ EN Support (Web + Mobile, Codex `gpt-6.1-sol` High 3-Round Verified):**
  - 100% UI translated (`src/lib/i18n.ts`), Island status/quotes/streak (`T2–CN` ↔ `Mon–Sun`), Web Capa mascot, API/`MoneyError` codes, and canonical default categories (gated strictly by `isDefault === true` propagated from backend APIs; custom categories & VND `đ` preserved).
  - Language selector (`Tiếng Việt / English`) placed ONLY in Settings (`Thiết bị` / `Cài đặt`), persisted in `localStorage` (Web) and `AsyncStorage` (Mobile) with hydration guard.
- **Quick-Type Banking Amount Chips & Strong Password Policy (Web + Mobile):** Banking-style VND multiplier chips (`QuickAmountChips`) in all 3 amount modals + strong 8–72 char Unicode password policy with live AA-contrast checklist.
- **Baked Pie Chart (Web Thống kê):** `src/components/reports/category-pie-chart.tsx` — Animal Island baked pie on ceramic plate with scalloped crust, pop-out slices, synced with category bars (Monthly & Weekly).
- **Supabase Auth Migration, Capa Island V2 Auth Stage & First-Login Notebook Onboarding (Web + Mobile):**
  - Replaced legacy recovery-code UI with **Email + Password** + **Google OAuth** + **Forgot/Reset Password** + **Delete Account** (`DELETE /api/v1/account`, CH Play compliant).
  - Web `WelcomeScreen` (`src/components/onboarding/welcome-screen.tsx`) now runs inside **Capa Island V2** (`src/components/capa-island/*`, documented in `docs/capa-island/`): right-shifted giant Capybara island stage (`69%` desktop), 10 WAAPI-morphed SVG expressions (including rapid-click `dizzy` halo, cabin/coin clicks, and privacy-safe `ref` reactions on Email/Password/Reveal/Tab/Error), synced Day/Night & VI/EN, low-end 4–8 GB RAM optimizations, zero React re-renders per frame.
  - Removed display name from Sign-Up for Email/Google parity; added `onboarding_completed_at` on `public.ledgers` (backfilled for existing accounts), `PATCH /api/v1/me`, and **"Mở sổ của bạn"** first-login screen (`LedgerOnboardingScreen` on Web + `/onboarding` on Mobile) with an interactive illustrated notebook that updates the cover name live as you type (blank by default, no money input).
  - Live migrations applied on Supabase `kegndfhnwlbqpvanmxyt`; Google Provider + Redirect URLs configured by user in Supabase Dashboard.

## 4. Pending Roadmap
- **Web:** Push local commits on `D:\FinanceManageAnti` to Vercel + add `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` on Vercel + test live E2E Google OAuth.
- **Mobile Phase 2A/2B:**
  - Task 6: Full devices list + `expo-notifications` bill reminders in `SettingsTab`.
  - Task 7: EAS Build `.apk` / `.aab` for CH Play release.
  - Phase 2B (Tasks 8–9): Android `NotificationListenerService` for MoMo/Bank auto-expense capture.

## 5. Workflow Reminders
- Ask concise clarifying questions when requirements are ambiguous.
- Only write formal detailed plans when user requests `plan` / `/plan`.
- Only run `codex-perf-loop` (max 3 rounds, `--ephemeral`, log redirected) when user requests `collab` / `/collab`.
- **Never run `git push` automatically** — commit cleanly locally and let the user push.
