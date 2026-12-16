# Sổ Đảo Capa — Project Context (Save Game)

> Concise single source of truth for starting a new chat or after `/compact` without losing project rules or state. Keep this file under ~90 lines and update it after major milestones. **Never store secrets or tokens here.**

## 1. Brand & Design Rules
- **App Name:** **Sổ Đảo Capa** (`so-dao-capa`, mobile URL scheme `sodaocapa://`, "Capa" = Capybara mascot).
- **Theme Labels:** Light mode = `"Đảo sáng"` (`#F8F8F0` parchment), Dark mode = `"Đảo Đêm"` (`#231D17` warm cocoa, `[data-theme="dark"]` — never cold black).
- **Key Visual Rules:**
  - Primary expense CTA (`TrendingDown` "Ghi chi tiêu") & mobile FAB use **warm honey gold `#F2B84B`** (never danger red); income CTA uses `TrendingUp` "Nhận thêm tiền" in leaf green.
  - Keep `/brand-logo.svg` intact; prefer crisp **Lucide SVG icons** (never blurry Windows raster emojis in UI badges/headers). Modals use the **sewing-button close icon** (`SewingCloseButton`).
  - Style: **Animal Island UI (AIU)** — tactile `2px` warm borders, subtle bottom lip shadows, Baloo 2 headings + Nunito body, tabular-nums for VND.
  - **Persistent Side Rails (Web — ALL Pages):** Everything in the left rail (`QuickPresetsBar`) and right rail (`IslandCompanionRail`, `SavingsSummaryCard`, and any future side-rail cards) MUST live inside `IslandShell` so it stays visible across **all** 5 tabs (`/`, `/fixed-bills`, `/savings`, `/reports`, `/settings`).

## 2. Workspaces & Strict Boundaries
- **Web + Backend (Primary):** `D:\FinanceManageAnti` (HEAD `ee66ca0`, `v1.0.0`)
  - Stack: Next.js `15.5.29` (App Router — do NOT upgrade), React 19, TypeScript, Tailwind CSS v4, Supabase (single-hop RPCs), Vitest.
  - Deploy: Vercel `https://sochitieu-ten.vercel.app` (GitHub `DepBo/FinanceManage_Anti`, `main`).
  - Supabase Project Ref: `kegndfhnwlbqpvanmxyt` (`https://kegndfhnwlbqpvanmxyt.supabase.co`).
  - Env var needed on Vercel: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (already in local `.env.local`).
- **Mobile Native App:** `D:\FinanceManageMobile` (HEAD `b58aafc`, `v1.0.0`)
  - Stack: Expo SDK 58 + Expo Router + React Native `0.88.1` + TypeScript + Vitest (`npx expo start --tunnel`, Expo account `reaper1621`).
  - Calls Web Backend API (`https://sochitieu-ten.vercel.app`) with header `X-Client-Platform: mobile` + `Authorization: Bearer <token>`.
  - **Versioning & Release APK:** `npm run bump -- <patch|minor|major|X.Y.Z [versionCode]>` (`scripts/bump-version.mjs`) updates `app.json` + `package.json`; `android/app/build.gradle` reads `app.json` live and outputs `SoDaoCapa-v${versionName}.apk`.
- **Official Custom Cursor (Web, Implemented):** **Capa Cursor V3** (`docs/capa-cursor-v3.md`, `src/lib/capa-cursor-art.ts`, `src/lib/capa-cursor-engine.ts`, `src/components/capa/capa-cursor-controller.tsx`). Direct explicit-size HiDPI SVG data URLs (0ms native OS cursor, no `<canvas>`), 6 states (`Default`, `Pointer` — **no hand icon**, `Text`, `Grab`, `Grabbing` directional flip, `Loading` 48-frame coin), `32px` default (`24/32/40/48px`), click sparkles removed per user request, mouse-only, toggle + size paired side-by-side with Linh vật Capa in Settings.
- **DO NOT TOUCH:** `C:\Users\Acer\Downloads\FinananceManage` (unrelated `tieu-vat` project) or `docs/design-assets/` (local untracked master art).

## 3. Completed Milestones (Committed Locally — User Pushes via `Push-SoDaoCapa.bat`)
- **Core Ledger, Bills & Savings (Web + Mobile):** Weekly budget (`Sổ tuần`), recurring fixed bills (`Cố định` with atomic pay/skip/unpay), **Heo đất mục tiêu** (`Savings` tab + scrollable `SavingsSummaryCard` showing up to 3 goals with edit/delete + direct piggy-bank deposits from expense logging), custom categories, `.xlsx/.csv/.json` export.
- **Reports & Hand-Drawn Bamboo Charts (Web + Mobile):**
  - Baked Pie Chart (`category-pie-chart.tsx`) with **Eye button** on each category row to jump directly to `Sổ tuần` filtered by that category.
  - **Bamboo Cashflow Chart** (`weekly-beanstalk-chart.tsx`, fresh green bamboo = income, wilted gold bamboo = expense, memoized SVG subtrees) in BOTH **Weekly Summary (7 days)** and **Monthly Summary (4 fixed weeks: `Tuần 1`–`Tuần 4` = `1–7`, `8–14`, `15–21`, `22–end`)** computed in `analytics.ts` with zero extra DB queries.
- **Web ↔ Mobile UI & Icon Parity:** Synced weekly CTAs (`TrendingDown`/`TrendingUp`, "Nhận thêm tiền"), `Tags` category buttons, `Smartphone` Settings tab, `CheckCircle2` paid bill button, `TrendingUp`/`TrendingDown` MoM badges, and weekly Vietnamese labels.
- **Pixel Capa Mascot & 179-Quote Personality Engine (Web — Post-Login Only):** Lossless WebP sprite sheets (`public/capa/capa-sheet-{96,288}.webp`), WAAPI jump, rAF drag (drag quotes throttled to 60s cooldown + 28% chance), right-click resize (`80–224px`) & hide; pre-indexed 179-quote bank (`src/lib/capa-quotes.ts`, `capa-speech.ts`, `capa-context.ts`, `capa-events.ts`) loaded strictly inside the lazy `CapaCompanion` chunk (**0 bytes on Login page**).
- **Persistent Right Companion Rail (Web) + Mobile Compact Island Card (`Sổ tuần`):** Mood pill overlay removed per user request; shows island art, contextual quote, daily allowance, and 7-day streak.
- **Full Bilingual VI ↔ EN Support (Web + Mobile):** 100% UI translated (`src/lib/i18n.ts`), language selector only in Settings (`localStorage` / `AsyncStorage`), `isDefault`-gated default category names.
- **Quick-Type Banking Amount Chips & Strong Password Policy (Web + Mobile):** `QuickAmountChips` in amount modals + 8–72 char Unicode password policy.
- **Supabase Auth, Capa Island V2 Auth Stage & First-Login Onboarding (Web + Mobile):**
  - Email + Password, Google OAuth, Forgot/Reset Password, Delete Account (`DELETE /api/v1/account`).
  - Web `WelcomeScreen` runs inside **Capa Island V2** (`src/components/capa-island/*`, `docs/capa-island/`): right-shifted giant Capybara island, 10 WAAPI-morphed SVG expressions, privacy-safe `ref` reactions, synced Day/Night & VI/EN, optimized click latency & SVG pooling for 4–8 GB RAM low-end devices.
  - **"Mở sổ của bạn"** first-login notebook screen (`LedgerOnboardingScreen` / `/onboarding`).
- **App Version Display (Web + Mobile):** `v1.0.0` shown in Settings footers (`src/lib/app-version.ts` on Web, `app.json` + `versionCode` on Mobile).

## 4. Pending Roadmap
- **Release:** Run `Push-SoDaoCapa.bat` to deploy latest Web/API commits to Vercel, then bump Mobile version & build `SoDaoCapa-v1.0.x.apk`.
- **Mobile Phase 2A/2B (Optional Future):**
  - Full devices list + `expo-notifications` bill reminders in `SettingsTab`.
  - EAS Build `.aab` for CH Play release.
  - Android `NotificationListenerService` for MoMo/Bank auto-expense capture.

## 5. Workflow Reminders
- Ask concise clarifying questions when requirements are ambiguous.
- Only write formal detailed plans when user requests `plan` / `/plan`.
- Only run `codex-perf-loop` (max 3 rounds, omit `--ephemeral` so sessions show in Codex Desktop history, redirect logs) when user requests `collab` / `/collab`.
- **Never run `git push` automatically** — commit cleanly locally and let the user push.
