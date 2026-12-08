# Sổ Đảo Capa — Project Context (Save Game)

> Concise single source of truth for starting a new chat or after `/compact` without losing project rules or state. Keep this file under ~100 lines and update it after major milestones. **Never store secrets or tokens here.**

## 1. Brand & Design Rules
- **App Name:** **Sổ Đảo Capa** (`so-dao-capa`, mobile URL scheme `sodaocapa://`, "Capa" = Capybara mascot).
- **Theme Labels:** Light mode = `"Đảo sáng"` (`#F8F8F0` parchment), Dark mode = `"Đảo Đêm"` (`#231D17` warm cocoa, `[data-theme="dark"]` — never cold black).
- **Key Visual Rules:**
  - Primary expense CTA ("+ Ghi chi tiêu") & mobile FAB use **warm honey gold `#F2B84B`** (never danger red).
  - Keep `/brand-logo.svg` intact; prefer crisp **Lucide SVG icons** (never blurry Windows raster emojis in UI badges/headers).
  - Style: **Animal Island UI (AIU)** — tactile `2px` warm borders, subtle bottom lip shadows, Baloo 2 headings + Nunito body, tabular-nums for VND.

## 2. Workspaces & Strict Boundaries
- **Web + Backend (Primary):** `D:\FinanceManageAnti`
  - Stack: Next.js `15.5.29` (App Router — do NOT upgrade), React 19, TypeScript, Tailwind CSS v4, Supabase, Vitest.
  - Deploy: Vercel `https://sochitieu-ten.vercel.app` (GitHub `DepBo/FinanceManage_Anti`, `main`).
  - Supabase Project Ref: `kegndfhnwlbqpvanmxyt` (`https://kegndfhnwlbqpvanmxyt.supabase.co`).
  - Env var needed on Vercel: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (already added to local `.env.local`).
- **Mobile Native App:** `D:\FinanceManageMobile`
  - Stack: Expo SDK 58 + Expo Router + TypeScript + Vitest (`npx expo start --tunnel`, Expo account `reaper1621`).
  - Calls Web Backend API (`https://sochitieu-ten.vercel.app`) with header `X-Client-Platform: mobile` + `Authorization: Bearer <token>`.
- **DO NOT TOUCH:** `C:\Users\Acer\Downloads\FinananceManage` (unrelated `tieu-vat` project) or `docs/design-assets/` (local untracked master art).

## 3. Completed Milestones (Ready Locally — User Pushes Manually)
- **Core Ledger & Analytics (Web + Mobile):** Weekly budget (`Sổ tuần`), recurring fixed bills (`Cố định` with atomic pay/skip/unpay), monthly MoM + weekly reports (`Thống kê`), custom categories, `.xlsx/.csv/.json` export.
- **Pixel Capa Mascot (Web):** Lossless WebP sprite sheets (`public/capa/capa-sheet-{96,288}.webp`), WAAPI jump, rAF drag, idle-only bubble, right-click resize (`80–224px`) & hide, restore button in sidebar/settings.
- **Right Companion Rail (Web Sổ tuần):** 5 pixel-aligned WebP island dioramas (`0–25%` Sáng trong lành, `26–75%` Nắng chiều dịu, `76–95%` Hoàng hôn vàng ấm, `96–100%+` Mưa nhẹ, `Đảo Đêm`) with SHA-256 content hashes in `public/island/` + `src/lib/island-assets.generated.ts`, race-safe `Image.decode()` crossfade, GPU-only particles paused on modal/hidden/offscreen/mobile, 7-day weekly streak card (`T2–CN` with mid-day grace), sticky 3-column at `xl >= 1280px`.
- **Baked Pie Chart (Web Thống kê):** `src/components/reports/category-pie-chart.tsx` — Animal Island baked pie on ceramic plate with scalloped crust, pop-out slices, synced with category bars (Monthly & Weekly).
- **Supabase Auth Migration (Web + Mobile, Codex 3-Round PASS):**
  - Replaced legacy recovery-code UI with **Email + Password** (`Tên hiển thị`, `Email`, `Mật khẩu ≥8`, `Xác nhận mật khẩu`, immediate activation) + **Google OAuth** + **Quên/Đặt lại mật khẩu** + **Xóa tài khoản** (`DELETE /api/v1/account`, CH Play compliant).
  - Hardened with atomic Postgres RPC `provision_auth_ledger`, distributed DB rate limits, allowlisted reset origin, session revocation on password reset, Auth-first cascade delete, and Mobile `/auth/callback` deep-link route.
  - Pending user setup in Supabase Dashboard for Google Sign-In: enable Google Provider + add Redirect URLs (`http://localhost:3000/auth/callback`, `https://sochitieu-ten.vercel.app/auth/callback`, `sodaocapa://auth/callback`).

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
