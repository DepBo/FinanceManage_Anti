# Sổ Chi Tiêu Đảo Xanh (Animal Island Finance) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây dựng ứng dụng Web/PWA quản lý chi tiêu cá nhân theo phong cách Animal Island UI, không cần đăng nhập (chỉ nhập tên), lưu trữ Cloud trên Supabase với mã khôi phục hiển thị 1 lần, quản lý thu/chi theo tuần, vòng đời khoản chi cố định hàng tháng, phân quyền & thu hồi tức thì theo từng thiết bị, và thống kê tuần/tháng so sánh với tháng trước.

**Architecture:** Ứng dụng dùng Next.js (App Router, TypeScript strict) + Tailwind CSS v4. Toàn bộ dữ liệu lưu trên Supabase PostgreSQL 17 (`kegndfhnwlbqpvanmxyt`) với RLS bật mặc định từ chối truy cập công khai; mọi thao tác đọc/ghi đi qua Route Handlers `/api/v1/*` xác thực phiên thiết bị trực tiếp trong bảng `device_sessions` (hỗ trợ cả HttpOnly Cookie cho Web và `Authorization: Bearer` cho app Mobile giai đoạn 2). Triển khai theo 7 lát cắt dọc (vertical slices), mỗi lát cắt gồm DB + API + UI chạy thật theo Animal Island UI và có kiểm thử tự động ngay.

**Tech Stack:** Next.js 15/16 (App Router, React 19, TypeScript), Tailwind CSS v4, `lucide-react`, `zod`, `@supabase/supabase-js`, `vitest`, PostgreSQL 17 (Supabase).

**Spec:** `docs/superpowers/specs/2026-12-03-animal-island-finance-design.md`

## Global Constraints

- Mọi giao dịch UI sử dụng hệ thiết kế **Animal Island UI** từ Task 1 (`--island-cream #FBF6E9`, `--island-sand #F3E9D2`, `--island-card #FFFDF7`, `--island-leaf #4E9F68`, `--island-leaf-deep #347A4C`, `--island-sky #6BBCD1`, `--island-honey #F2B84B`, `--island-coral #E56B55`, `--island-bark #4B382A`, `--island-bark-muted #7C6655`, `--island-border #DFD1B5`, font `Baloo 2` + `Nunito`).
- Đơn vị tiền tệ là **VNĐ nguyên (`BIGINT`)**: giao dịch thu/chi & khoản cố định trong `[1, 1_000_000_000_000]`, tiền đầu tuần trong `[0, 1_000_000_000_000]`; tổng hợp kiểm tra an toàn dưới `9_000_000_000_000_000` thông qua `BigInt` → `Number.isSafeInteger`, tuyệt đối không dùng `parseFloat`.
- Múi giờ mặc định `Asia/Ho_Chi_Minh`, ngày nghiệp vụ lưu kiểu `DATE` (`YYYY-MM-DD`), tuần chuẩn ISO bắt đầu từ Thứ 2 (`ISODOW = 1`).
- Mã khôi phục 16 ký tự Crockford/unambiguous (`XXXX-XXXX-XXXX-XXXX`) **chỉ hiển thị 1 lần** khi tạo sổ hoặc khi đổi mã; server chỉ lưu `recovery_code_lookup` (HMAC-SHA256 + `APP_PEPPER`) và `recovery_code_hash` (`scrypt` + salt ngẫu nhiên).
- Mỗi thiết bị có 1 dòng riêng trong `device_sessions`; mọi API đọc/ghi kiểm tra `revoked_at IS NULL AND expires_at > now()` trong DB để thu hồi quyền **tức thì** bất kể hạn cookie.
- Khoản chi cố định hỗ trợ `start_month`, tự sinh bù kỳ idempotent, sửa không làm thay đổi lịch sử/kỳ đã đóng, ngừng lặp giữ lịch sử, và V1 thanh toán **1 lần duy nhất mỗi kỳ** (khóa `FOR UPDATE`, không trả từng phần).
- Mọi bảng Supabase bật `ENABLE ROW LEVEL SECURITY` không cấp policy cho `anon`/`authenticated`; `SUPABASE_SERVICE_ROLE_KEY` và `APP_PEPPER` chỉ dùng ở server.

## Review Focus

1. **Biên số tiền & chuyển đổi `BIGINT` ↔ JS `Number`:** Giá trị `0`, `-1`, `1_000_000_000_001`, số thập phân `10.5`, chuỗi rác, và tổng `SUM(BIGINT)` trả về dạng string từ Postgres phải được chặn đúng ở biên và không bao giờ mất chính xác số học → pinned trong **Task 1, Task 3, Task 6**.
2. **Thu hồi thiết bị tức thì khi token/cookie chưa hết hạn:** Thiết bị B đang giữ cookie hợp lệ còn hạn 180 ngày, sau khi Thiết bị A gọi revoke thì cả request `GET` lẫn `POST` kế tiếp của Thiết bị B phải trả `401 SESSION_REVOKED` ngay lập tức → pinned trong **Task 2, Task 3, Task 7**.
3. **Bấm thanh toán khoản cố định đồng thời (double-click / race condition):** Hai request `POST /api/v1/bill-occurrences/:id/pay` gửi song song cho cùng 1 kỳ chỉ được tạo đúng 1 giao dịch, request còn lại nhận `409 ALREADY_PAID` → pinned trong **Task 5**.
4. **Tạo bù kỳ khi lâu không mở app & ngày đến hạn 29/30/31:** Khoản cố định `due_day = 31` tạo từ `2025-11` đến `2026-03` mới mở app phải tự tạo bù đủ 5 kỳ với `due_date` hợp lệ (`2025-11-30`, `2025-12-31`, `2026-01-31`, `2026-02-28`, `2026-03-31`) và không trùng khi gọi lặp lại → pinned trong **Task 5**.
5. **So sánh tháng trước qua ranh giới năm & tháng trước = 0đ:** Thống kê `2026-01` phải so sánh với `2025-12`; khi tháng trước có tổng chi `0`đ thì phần trăm thay đổi trả `null` (UI hiển thị `"Mới"`), không bao giờ trả `Infinity` hay `NaN` → pinned trong **Task 6**.

---

## File Structure Map

```text
c:\Users\Acer\Downloads\FinananceManage\
├── package.json
├── next.config.ts
├── tsconfig.json
├── vitest.config.ts
├── .env.example
├── supabase/
│   └── migrations/
│       └── 20261203000001_initial_finance_schema.sql
├── public/
│   ├── manifest.webmanifest
│   └── icons/
├── src/
│   ├── lib/
│   │   ├── money.ts              # Bounds, parseSafeVnd, formatVnd, calcDeltaPercent
│   │   ├── dates.ts              # Asia/Ho_Chi_Minh date, ISO Monday week_start, YYYY-MM helpers
│   │   ├── supabase-admin.ts     # Server-only Supabase service-role client
│   │   ├── auth.ts               # Recovery code gen/hash/verify, device token, requireActiveSession, rate limit
│   │   ├── api-response.ts       # Typed JSON errors & helpers
│   │   ├── default-categories.ts # Seed categories tiếng Việt theo Animal Island palette
│   │   ├── weeks.ts              # Weekly budget & balance aggregation
│   │   ├── bills.ts              # Recurring bills catch-up, edit/stop lifecycle, pay/unpay/skip
│   │   └── analytics.ts          # Weekly & monthly reports + MoM comparison
│   ├── components/
│   │   ├── ui/
│   │   │   ├── island-card.tsx
│   │   │   ├── island-button.tsx
│   │   │   ├── island-input.tsx
│   │   │   ├── island-modal.tsx
│   │   │   ├── money-text.tsx
│   │   │   └── island-shell.tsx  # Mobile bottom nav + desktop sidebar
│   │   ├── onboarding/
│   │   │   ├── welcome-screen.tsx
│   │   │   └── recovery-code-modal.tsx
│   │   ├── ledger/
│   │   │   ├── week-balance-hero.tsx
│   │   │   ├── opening-balance-modal.tsx
│   │   │   ├── transaction-composer-modal.tsx
│   │   │   └── transaction-list.tsx
│   │   ├── categories/
│   │   │   └── category-manager-modal.tsx
│   │   ├── bills/
│   │   │   ├── fixed-bills-view.tsx
│   │   │   └── bill-form-modal.tsx
│   │   ├── reports/
│   │   │   ├── reports-view.tsx
│   │   │   ├── category-breakdown.tsx
│   │   │   └── mom-comparison-card.tsx
│   │   └── settings/
│   │       └── devices-and-recovery-view.tsx
│   └── app/
│       ├── layout.tsx            # Baloo 2 + Nunito fonts, metadata, PWA link
│       ├── globals.css           # Animal Island UI tokens & tactile utilities
│       ├── page.tsx              # Auth gate → WelcomeScreen hoặc Sổ tuần (/)
│       ├── fixed-bills/page.tsx  # Màn hình Khoản cố định
│       ├── reports/page.tsx      # Màn hình Tổng kết & Thống kê
│       ├── settings/page.tsx     # Màn hình Thiết bị & Mã khôi phục
│       └── api/v1/
│           ├── ledgers/route.ts
│           ├── me/route.ts
│           ├── sessions/recover/route.ts
│           ├── sessions/logout/route.ts
│           ├── weeks/[weekStart]/route.ts
│           ├── transactions/route.ts
│           ├── transactions/[id]/route.ts
│           ├── categories/route.ts
│           ├── categories/[id]/route.ts
│           ├── bills/route.ts
│           ├── bills/[id]/route.ts
│           ├── bills/[id]/stop/route.ts
│           ├── bill-occurrences/[id]/pay/route.ts
│           ├── bill-occurrences/[id]/unpay/route.ts
│           ├── bill-occurrences/[id]/skip/route.ts
│           ├── reports/weekly/route.ts
│           ├── reports/monthly/route.ts
│           ├── devices/route.ts
│           ├── devices/[id]/revoke/route.ts
│           ├── devices/revoke-others/route.ts
│           └── recovery-code/rotate/route.ts
└── tests/
    ├── money.test.ts
    ├── dates.test.ts
    ├── auth-and-isolation.integration.test.ts
    ├── weeks-and-transactions.integration.test.ts
    ├── categories.integration.test.ts
    ├── bills-lifecycle.integration.test.ts
    ├── reports-and-mom.integration.test.ts
    └── devices-revocation.integration.test.ts
```

---

### Task 1: Khởi tạo dự án, Animal Island Design System & Core Tiền tệ / Ngày tháng

**Files:**
- Create: `package.json`, `next.config.ts`, `tsconfig.json`, `vitest.config.ts`, `.env.example`
- Create: `src/app/globals.css`, `src/app/layout.tsx`
- Create: `src/components/ui/island-card.tsx`, `src/components/ui/island-button.tsx`, `src/components/ui/island-input.tsx`, `src/components/ui/island-modal.tsx`, `src/components/ui/money-text.tsx`, `src/components/ui/island-shell.tsx`
- Create: `src/lib/money.ts`, `src/lib/dates.ts`
- Test: `tests/money.test.ts`, `tests/dates.test.ts`

**Interfaces:**
- Produces (`src/lib/money.ts`):
  - `MIN_TX_AMOUNT_VND = 1`, `MIN_OPENING_BALANCE_VND = 0`, `MAX_AMOUNT_VND = 1_000_000_000_000`, `MAX_SAFE_AGGREGATE_VND = 9_000_000_000_000_000`
  - `parseSafeVnd(input: string | number | bigint): number` (throws `MoneyError` on non-integer, unsafe integer, NaN, float)
  - `assertTxAmount(amount: number): number` (enforces `[1, MAX_AMOUNT_VND]`)
  - `assertOpeningAmount(amount: number): number` (enforces `[0, MAX_AMOUNT_VND]`)
  - `sumVnd(values: ReadonlyArray<string | number | bigint>): number` (uses `BigInt` internally, asserts safe aggregate)
  - `formatVnd(amount: number, opts?: { signed?: boolean }): string` (e.g., `150.000đ`, `-50.000đ`, `+2.000.000đ`)
  - `calcDeltaPercent(current: number, previous: number): number | null` (returns `null` when `previous === 0`, rounded to 1 decimal place)
- Produces (`src/lib/dates.ts`):
  - `DEFAULT_TIMEZONE = 'Asia/Ho_Chi_Minh'`
  - `getTodayDate(tz?: string, now?: Date): string` (`YYYY-MM-DD`)
  - `getCurrentMonth(tz?: string, now?: Date): string` (`YYYY-MM`)
  - `getWeekStartMonday(dateStr: string): string` (`YYYY-MM-DD`, ISO Monday)
  - `getWeekEndSunday(weekStart: string): string` (`YYYY-MM-DD`, ISO Sunday)
  - `shiftWeek(weekStart: string, deltaWeeks: number): string`
  - `shiftMonth(monthStr: string, deltaMonths: number): string` (handles year boundary `2026-01` → `2025-12`)
  - `getMonthDateRange(monthStr: string): { start: string; end: string }`
  - `clampDueDate(monthStr: string, dueDay: number): string` (clamps `dueDay=31` in `2026-02` → `2026-02-28`, `2028-02` → `2028-02-29`)
  - `enumerateMonthsInclusive(startMonth: string, endMonth: string, maxMonths?: number): string[]`
- Produces (`src/components/ui/*`): `IslandCard`, `IslandButton`, `IslandInput`, `IslandModal`, `MoneyText`, `IslandShell`.

- [ ] **Step 1: Khởi tạo Git repo & scaffold Next.js + Tailwind v4 + Vitest + Zod + Supabase SDK**

Khởi tạo `git init`, cài `next`, `react`, `react-dom`, `lucide-react`, `zod`, `@supabase/supabase-js`, và devDependencies `typescript`, `@types/node`, `@types/react`, `tailwindcss`, `@tailwindcss/postcss`, `vitest`. Cấu hình `vitest.config.ts` với path alias `@/* -> ./src/*`, tạo `.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_PEPPER`).

- [ ] **Step 2: Viết failing tests cho `src/lib/money.ts` và `src/lib/dates.ts`**

Trong `tests/money.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import {
  MAX_AMOUNT_VND,
  parseSafeVnd,
  assertTxAmount,
  assertOpeningAmount,
  sumVnd,
  formatVnd,
  calcDeltaPercent,
} from '@/lib/money';

describe('money bounds & precision', () => {
  it('parses Postgres BIGINT strings accurately without float drift', () => {
    expect(parseSafeVnd('1000000000000')).toBe(1_000_000_000_000);
    expect(parseSafeVnd(0n)).toBe(0);
    expect(parseSafeVnd(-50000)).toBe(-50000);
  });

  it('rejects decimals, NaN, and unsafe integers', () => {
    expect(() => parseSafeVnd('100.5')).toThrow();
    expect(() => parseSafeVnd(10.5)).toThrow();
    expect(() => parseSafeVnd('9007199254740992')).toThrow();
    expect(() => parseSafeVnd('abc')).toThrow();
  });

  it('enforces transaction bounds [1, MAX_AMOUNT_VND] and opening bounds [0, MAX_AMOUNT_VND]', () => {
    expect(assertTxAmount(1)).toBe(1);
    expect(assertTxAmount(MAX_AMOUNT_VND)).toBe(MAX_AMOUNT_VND);
    expect(() => assertTxAmount(0)).toThrow();
    expect(() => assertTxAmount(-1)).toThrow();
    expect(() => assertTxAmount(MAX_AMOUNT_VND + 1)).toThrow();
    expect(assertOpeningAmount(0)).toBe(0);
    expect(() => assertOpeningAmount(-1)).toThrow();
  });

  it('sums BIGINT strings safely and calculates delta percent with zero guard', () => {
    expect(sumVnd(['500000000000', '500000000000'])).toBe(1_000_000_000_000);
    expect(formatVnd(150000)).toBe('150.000đ');
    expect(formatVnd(-50000, { signed: true })).toBe('-50.000đ');
    expect(calcDeltaPercent(200000, 0)).toBeNull();
    expect(calcDeltaPercent(150000, 100000)).toBe(50);
  });
});
```

Trong `tests/dates.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import {
  getWeekStartMonday,
  getWeekEndSunday,
  shiftMonth,
  clampDueDate,
  enumerateMonthsInclusive,
} from '@/lib/dates';

describe('dates & ISO week/month boundaries', () => {
  it('computes ISO Monday and Sunday accurately', () => {
    expect(getWeekStartMonday('2026-12-03')).toBe('2026-11-30');
    expect(getWeekEndSunday('2026-11-30')).toBe('2026-12-06');
    expect(getWeekStartMonday('2026-12-06')).toBe('2026-11-30'); // Sunday stays in same ISO week
  });

  it('handles year boundary shifts and leap-year due_day clamping', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2025-12', 1)).toBe('2026-01');
    expect(clampDueDate('2026-02', 31)).toBe('2026-02-28');
    expect(clampDueDate('2028-02', 31)).toBe('2028-02-29');
    expect(enumerateMonthsInclusive('2025-11', '2026-03')).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
      '2026-03',
    ]);
  });
});
```

- [ ] **Step 3: Chạy test xác nhận FAIL**

Run: `npx vitest run tests/money.test.ts tests/dates.test.ts`  
Expected: FAIL vì chưa có `src/lib/money.ts` và `src/lib/dates.ts`.

- [ ] **Step 4: Cài đặt `src/lib/money.ts`, `src/lib/dates.ts` và bộ Animal Island UI primitives**

- Implement `src/lib/money.ts` và `src/lib/dates.ts` đúng các chữ ký trong mục Interfaces.
- Thiết lập `src/app/globals.css` với toàn bộ CSS variables của Animal Island UI và `src/app/layout.tsx` tải `Baloo 2` + `Nunito` qua `next/font/google`.
- Dựng bộ UI primitives (`IslandCard`, `IslandButton`, `IslandInput`, `IslandModal`, `MoneyText`, `IslandShell`) để mọi lát cắt sau dùng trực tiếp mà không phải viết lại CSS.

- [ ] **Step 5: Chạy test & build kiểm tra**

Run: `npx vitest run tests/money.test.ts tests/dates.test.ts && npm run build`  
Expected: PASS tất cả test và `next build` thành công không lỗi TypeScript.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: scaffold Next.js app, Animal Island UI kit, and safe money/date core"
```

---

### Task 2: Database Migration (Supabase), Mã Khôi Phục 1 Lần & Phiên Thiết Bị

**Files:**
- Create: `supabase/migrations/20261203000001_initial_finance_schema.sql`
- Create: `src/lib/supabase-admin.ts`, `src/lib/auth.ts`, `src/lib/api-response.ts`, `src/lib/default-categories.ts`
- Create: `src/app/api/v1/ledgers/route.ts`, `src/app/api/v1/me/route.ts`, `src/app/api/v1/sessions/recover/route.ts`, `src/app/api/v1/sessions/logout/route.ts`
- Create: `src/components/onboarding/welcome-screen.tsx`, `src/components/onboarding/recovery-code-modal.tsx`
- Create: `src/app/page.tsx` (tạm render WelcomeScreen hoặc vỏ Sổ tuần khi đã có phiên)
- Test: `tests/auth-and-isolation.integration.test.ts`

**Interfaces:**
- Produces (`src/lib/auth.ts`):
  - `generateRecoveryCode(): string` (returns `XXXX-XXXX-XXXX-XXXX`, 16 chars from 32-char unambiguous alphabet)
  - `normalizeRecoveryCode(code: string): string` (strips hyphens/spaces, uppercases)
  - `computeRecoveryLookup(code: string): string` (HMAC-SHA256 with `APP_PEPPER`)
  - `hashRecoveryCode(code: string): string` (`scrypt$<saltHex>$<hashHex>`)
  - `verifyRecoveryCode(code: string, storedHash: string): boolean` (`timingSafeEqual`)
  - `createDeviceSession(ledgerId: string, deviceName: string): Promise<{ sessionId: string; rawToken: string; expiresAt: string }>`
  - `requireActiveSession(request: Request): Promise<ActiveSession>` (throws `AuthError('UNAUTHORIZED' | 'SESSION_REVOKED')`)
  - `attachSessionCookie(response: NextResponse, rawToken: string, expiresAt: string): void`
  - `clearSessionCookie(response: NextResponse): void`
- Produces (API):
  - `POST /api/v1/ledgers` `{ displayName, deviceName? }` → `201` `{ ledger, device, recoveryCode }` + `Set-Cookie: island_session`
  - `GET /api/v1/me` → `200` `{ ledger, device }` (TUYỆT ĐỐI không chứa `recoveryCode` hay hash)
  - `POST /api/v1/sessions/recover` `{ recoveryCode, deviceName? }` → `200` `{ ledger, device }` + `Set-Cookie` (rate-limited `429` sau 5 lần sai/15 phút)
  - `POST /api/v1/sessions/logout` → `200` `{ ok: true }` (revokes current session + clears cookie)

- [ ] **Step 1: Tạo & áp dụng migration `20261203000001_initial_finance_schema.sql` lên Supabase (`kegndfhnwlbqpvanmxyt`)**

Gồm đủ 8 bảng (`ledgers`, `device_sessions`, `recovery_attempts`, `categories`, `weekly_budgets`, `recurring_bills`, `transactions`, `bill_occurrences`), toàn bộ `CHECK` constraints (biên tiền `1..1000000000000` / `0..1000000000000`, `ISODOW = 1`, `YYYY-MM`, `due_day 1..31`), indexes cho khóa ngoại & truy vấn `(ledger_id, occurred_on DESC)`, `(ledger_id, billing_month)`, `ENABLE ROW LEVEL SECURITY` trên cả 8 bảng, và 2 hàm Postgres nguyên tử `pay_bill_occurrence` + `unpay_bill_occurrence`.  
Áp dụng trực tiếp qua Supabase MCP `apply_migration`, lấy Project URL & key vào `.env.local` (bỏ qua trong `.gitignore`).

- [ ] **Step 2: Viết failing integration tests cho `tests/auth-and-isolation.integration.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
// Tests against real Supabase test ledger (cleaned up in afterAll):
// 1. generateRecoveryCode -> computeRecoveryLookup & hashRecoveryCode -> verifyRecoveryCode passes, wrong code fails
// 2. POST /api/v1/ledgers returns one-time recoveryCode; GET /api/v1/me never returns recoveryCode or hashes
// 3. POST /api/v1/sessions/recover with valid code issues a second independent device_session
// 4. Revoking device B in DB immediately makes requireActiveSession reject device B with SESSION_REVOKED
// 5. 6 consecutive wrong recovery codes from same IP return 429 TOO_MANY_REQUESTS
```

- [ ] **Step 3: Chạy test xác nhận FAIL**

Run: `npx vitest run tests/auth-and-isolation.integration.test.ts`  
Expected: FAIL vì chưa implement `src/lib/auth.ts` và các API route.

- [ ] **Step 4: Cài đặt `supabase-admin.ts`, `auth.ts`, `default-categories.ts`, các API route và UI Welcome + RecoveryCodeModal**

- Seed 8 danh mục chi mặc định (`Ăn uống`, `Đi lại`, `Nhà cửa & Điện nước`, `Mua sắm`, `Giải trí`, `Sức khỏe`, `Học tập`, `Khác`) và 3 danh mục thu (`Lương / Trợ cấp`, `Thưởng / Làm thêm`, `Thu nhập khác`) khi tạo sổ mới.
- Dựng `WelcomeScreen` (Animal Island UI: 2 tab "Tạo sổ mới" chỉ nhập tên & "Mở sổ đã có" nhập mã khôi phục) và `RecoveryCodeModal` (chỉ đóng được sau khi tick xác nhận đã lưu mã, có nút Copy 1 chạm).

- [ ] **Step 5: Chạy integration tests xác nhận PASS**

Run: `npx vitest run tests/auth-and-isolation.integration.test.ts`  
Expected: PASS toàn bộ test.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: add Supabase schema, one-time recovery code, device auth, and onboarding UI"
```

---

### Task 3: Lát Cắt Dọc — Tiền Đầu Tuần, Ghi Thu/Chi & Số Dư Realtime

**Files:**
- Create: `src/lib/weeks.ts`
- Create: `src/app/api/v1/weeks/[weekStart]/route.ts`, `src/app/api/v1/transactions/route.ts`, `src/app/api/v1/transactions/[id]/route.ts`
- Create: `src/components/ledger/week-balance-hero.tsx`, `src/components/ledger/opening-balance-modal.tsx`, `src/components/ledger/transaction-composer-modal.tsx`, `src/components/ledger/transaction-list.tsx`
- Modify: `src/app/page.tsx`
- Test: `tests/weeks-and-transactions.integration.test.ts`

**Interfaces:**
- Consumes: `requireActiveSession` (`src/lib/auth.ts`), `assertTxAmount`, `assertOpeningAmount`, `sumVnd`, `parseSafeVnd` (`src/lib/money.ts`), `getWeekStartMonday`, `getWeekEndSunday`, `shiftWeek` (`src/lib/dates.ts`).
- Produces (`src/lib/weeks.ts`):
  - `getWeekSummary(ledgerId: string, weekStart: string): Promise<WeekSummary>` trả `{ weekStart, weekEnd, openingAmount, hasOpeningBudget, suggestedCarryOver, totalIncome, totalExpense, currentBalance, transactions }`
  - `upsertOpeningBalance(ledgerId: string, weekStart: string, openingAmount: number, note?: string): Promise<{ weekStart: string; openingAmount: number }>`
- Produces (API):
  - `GET /api/v1/weeks/[weekStart]` → `200` `WeekSummary` (chặn `400` nếu `weekStart` không phải Thứ 2)
  - `PUT /api/v1/weeks/[weekStart]` `{ openingAmount, note? }` → `200`
  - `POST /api/v1/transactions` `{ type, amount, categoryId, occurredOn, note? }` → `201`
  - `PATCH /api/v1/transactions/[id]` `{ type?, amount?, categoryId?, occurredOn?, note? }` → `200`
  - `DELETE /api/v1/transactions/[id]` → `200` (chặn xóa trực tiếp giao dịch gắn khoản cố định với `409 LINKED_TO_BILL`, hướng dẫn dùng nút Hoàn tác ở Khoản cố định)

- [ ] **Step 1: Viết failing integration tests cho `tests/weeks-and-transactions.integration.test.ts`**

Bao phủ:
1. Đặt tiền đầu tuần `2.000.000đ` → ghi chi `150.000đ` → ghi thu `500.000đ` → `currentBalance === 2_350_000`.
2. Gợi ý chuyển số dư tuần trước sang tuần kế tiếp (`suggestedCarryOver === 2_350_000`).
3. Từ chối `amount = 0`, `amount = -100`, `amount = 1_000_000_000_001`, `amount = 10.5` với `400`.
4. Sổ B không thể đọc/sửa/xóa giao dịch của Sổ A (`404`).
5. Thiết bị bị revoke nhận `401 SESSION_REVOKED` ngay khi gọi `GET /api/v1/weeks/...` và `POST /api/v1/transactions`.

- [ ] **Step 2: Chạy test xác nhận FAIL**

Run: `npx vitest run tests/weeks-and-transactions.integration.test.ts`  
Expected: FAIL.

- [ ] **Step 3: Cài đặt `src/lib/weeks.ts`, API tuần & giao dịch, và giao diện Sổ tuần (Animal Island UI)**

- Dựng `WeekBalanceHero` (thẻ số dư lớn phong cách đảo xanh, thanh tiến độ chi/tổng nguồn tuần, nút chỉnh "Tiền đầu tuần", điều hướng tuần trước/sau).
- Dựng `OpeningBalanceModal` (có chip 1 chạm *"Lấy số dư tuần trước"* nếu dương).
- Dựng `TransactionComposerModal` (chuyển nhanh Chi tiêu / Thu nhập, input số tiền tự format dấu chấm phân cách nghìn khi gõ, lưới chip danh mục, chọn ngày mặc định hôm nay theo VN).
- Dựng `TransactionList` nhóm theo ngày, hỗ trợ sửa/xóa nhanh.

- [ ] **Step 4: Chạy test & kiểm tra luồng đầu-cuối ("tạo sổ → ghi chi → xem số dư")**

Run: `npx vitest run tests/weeks-and-transactions.integration.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add weekly budget, income/expense transactions, and Animal Island home ledger"
```

---

### Task 4: Phân Loại Chi Tiêu (Quản Lý Danh Mục & Lọc Theo Danh Mục)

**Files:**
- Create: `src/app/api/v1/categories/route.ts`, `src/app/api/v1/categories/[id]/route.ts`
- Create: `src/components/categories/category-manager-modal.tsx`
- Modify: `src/components/ledger/transaction-list.tsx`, `src/components/ledger/transaction-composer-modal.tsx`
- Test: `tests/categories.integration.test.ts`

**Interfaces:**
- Consumes: `requireActiveSession` (`src/lib/auth.ts`).
- Produces (API):
  - `GET /api/v1/categories?includeArchived=false` → `200` `{ categories }`
  - `POST /api/v1/categories` `{ name, kind, icon, color }` → `201`
  - `PATCH /api/v1/categories/[id]` `{ name?, icon?, color?, isArchived? }` → `200`
  - `DELETE /api/v1/categories/[id]` → `200` `{ deleted?: true, archived?: true }` (nếu danh mục đã có giao dịch hoặc khoản cố định liên kết thì tự động chuyển `is_archived = true` để bảo toàn lịch sử, chỉ hard-delete khi chưa được dùng).

- [ ] **Step 1: Viết failing integration tests cho `tests/categories.integration.test.ts`**

Kiểm tra: tạo danh mục tùy chỉnh, chặn trùng tên cùng loại trong 1 sổ (`409`), xóa danh mục đang có giao dịch chỉ soft-archive (`is_archived = true`) không làm hỏng giao dịch cũ, chặn Sổ B sửa danh mục của Sổ A.

- [ ] **Step 2: Chạy test xác nhận FAIL**

Run: `npx vitest run tests/categories.integration.test.ts`  
Expected: FAIL.

- [ ] **Step 3: Cài đặt API danh mục, `CategoryManagerModal` và bộ lọc danh mục trên `TransactionList`**

- Cho phép chọn icon (Lucide) + bảng màu pastel hài hòa với Animal Island UI, thêm nhanh danh mục mới ngay từ màn hình ghi chi tiêu.
- Thêm thanh chip lọc theo danh mục & loại (Tất cả / Chi / Thu) trên `TransactionList`.

- [ ] **Step 4: Chạy test xác nhận PASS**

Run: `npx vitest run tests/categories.integration.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add custom category management, safe archiving, and transaction filtering"
```

---

### Task 5: Vòng Đời Khoản Chi Cố Định Hàng Tháng (Catch-up, Sửa/Ngừng Lặp, Thanh Toán 1 Lần)

**Files:**
- Create: `src/lib/bills.ts`
- Create: `src/app/api/v1/bills/route.ts`, `src/app/api/v1/bills/[id]/route.ts`, `src/app/api/v1/bills/[id]/stop/route.ts`
- Create: `src/app/api/v1/bill-occurrences/[id]/pay/route.ts`, `src/app/api/v1/bill-occurrences/[id]/unpay/route.ts`, `src/app/api/v1/bill-occurrences/[id]/skip/route.ts`
- Create: `src/components/bills/fixed-bills-view.tsx`, `src/components/bills/bill-form-modal.tsx`
- Create: `src/app/fixed-bills/page.tsx`
- Test: `tests/bills-lifecycle.integration.test.ts`

**Interfaces:**
- Consumes: `requireActiveSession` (`src/lib/auth.ts`), `assertTxAmount`, `parseSafeVnd` (`src/lib/money.ts`), `clampDueDate`, `enumerateMonthsInclusive`, `getCurrentMonth`, `getTodayDate` (`src/lib/dates.ts`), RPC `pay_bill_occurrence` & `unpay_bill_occurrence`.
- Produces (`src/lib/bills.ts`):
  - `ensureBillOccurrencesUpTo(ledgerId: string, targetMonth: string): Promise<number>` (idempotent catch-up)
  - `listBillsForMonth(ledgerId: string, month: string): Promise<MonthlyBillsPayload>`
  - `updateRecurringBill(ledgerId: string, billId: string, patch, currentMonth: string): Promise<void>` (chỉ cập nhật kỳ `pending` có `billing_month >= currentMonth`)
  - `stopRecurringBill(ledgerId: string, billId: string, effectiveMonth: string): Promise<void>` (đặt `stopped_from_month`, xóa kỳ `pending >= effectiveMonth`, giữ nguyên `paid`/`skipped`/quá khứ)
  - `payOccurrence(ledgerId: string, occurrenceId: string, occurredOn: string): Promise<{ occurrenceId: string; transactionId: string }>` (trả `409 ALREADY_PAID` nếu đã đóng)
  - `unpayOccurrence(ledgerId: string, occurrenceId: string): Promise<void>`
  - `setOccurrenceSkip(ledgerId: string, occurrenceId: string, skipped: boolean): Promise<void>`

- [ ] **Step 1: Viết failing integration tests cho `tests/bills-lifecycle.integration.test.ts`**

Bao phủ toàn bộ vòng đời & Review Focus #3, #4:
1. Tạo khoản cố định `Tiền nhà 3.500.000đ`, `due_day = 31`, `start_month = '2025-11'`. Gọi `ensureBillOccurrencesUpTo(ledgerId, '2026-03')` → tạo đủ 5 kỳ với `due_date`: `2025-11-30`, `2025-12-31`, `2026-01-31`, `2026-02-28`, `2026-03-31`; gọi lại lần 2 không tạo trùng.
2. Thanh toán kỳ `2025-11` → tạo đúng 1 transaction `3.500.000đ` và trừ vào số dư.
3. Gửi **2 request `pay` song song (`Promise.all`)** cho kỳ `2025-12` → đúng 1 request thành công (`200`), 1 request trả `409 ALREADY_PAID`, tổng số transaction tạo ra cho kỳ `2025-12` đúng bằng `1`.
4. Sửa khoản cố định lên `4.000.000đ` ở `currentMonth = '2026-03'` → kỳ `2025-11` và `2025-12` đã đóng vẫn giữ `amount_snapshot = 3.500.000đ`; kỳ `2026-01`, `2026-02` quá khứ giữ nguyên `3.500.000đ`; kỳ `2026-03` (`pending`) cập nhật lên `4.000.000đ`.
5. Ngừng lặp từ `2026-03` → kỳ `2026-03` (`pending`) bị gỡ bỏ, không sinh kỳ `2026-04`, nhưng toàn bộ lịch sử `2025-11` và `2025-12` đã đóng vẫn còn nguyên.
6. Hoàn tác (`unpay`) kỳ đã đóng xóa giao dịch liên kết và đưa kỳ về `pending`.

- [ ] **Step 2: Chạy test xác nhận FAIL**

Run: `npx vitest run tests/bills-lifecycle.integration.test.ts`  
Expected: FAIL.

- [ ] **Step 3: Cài đặt `src/lib/bills.ts`, API routes và giao diện `/fixed-bills` (Animal Island UI)**

- Giao diện hiển thị tóm tắt tháng (`Đã đóng / Tổng dự kiến cố định`), danh sách checklist phân tách "Cần đóng tháng này" và "Đã hoàn thành", nút 1 chạm "Đã đóng" (trừ tiền ngay), nút "Hoàn tác" / "Bỏ qua", và form tạo/sửa/ngừng lặp ghi rõ tháng bắt đầu & tháng áp dụng.

- [ ] **Step 4: Chạy test xác nhận PASS**

Run: `npx vitest run tests/bills-lifecycle.integration.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add recurring monthly bills lifecycle with catch-up and atomic single-pay"
```

---

### Task 6: Tổng Kết Tuần, Tổng Kết Tháng & So Sánh Với Tháng Trước

**Files:**
- Create: `src/lib/analytics.ts`
- Create: `src/app/api/v1/reports/weekly/route.ts`, `src/app/api/v1/reports/monthly/route.ts`
- Create: `src/components/reports/reports-view.tsx`, `src/components/reports/category-breakdown.tsx`, `src/components/reports/mom-comparison-card.tsx`
- Create: `src/app/reports/page.tsx`
- Test: `tests/reports-and-mom.integration.test.ts`

**Interfaces:**
- Consumes: `requireActiveSession` (`src/lib/auth.ts`), `sumVnd`, `calcDeltaPercent` (`src/lib/money.ts`), `getWeekEndSunday`, `getMonthDateRange`, `shiftMonth` (`src/lib/dates.ts`), `ensureBillOccurrencesUpTo` (`src/lib/bills.ts`).
- Produces (`src/lib/analytics.ts`):
  - `getWeeklyReport(ledgerId: string, weekStart: string): Promise<WeeklyReport>` (opening, income, expense, endingBalance, dailySeries 7 ngày T2–CN, categoryBreakdown)
  - `getMonthlyReport(ledgerId: string, month: string): Promise<MonthlyReport>` (month, previousMonth, totals, fixedBillsSummary `{ paidTotal, pendingTotal, paidCount, pendingCount }`, categoryBreakdown, comparison `{ expenseDelta, expenseDeltaPercent, incomeDelta, incomeDeltaPercent, netDelta, categoryDeltas }`)

- [ ] **Step 1: Viết failing integration tests cho `tests/reports-and-mom.integration.test.ts`**

Bao phủ Review Focus #1, #5:
1. Tuần vắt qua 2 tháng (`2025-12-29` → `2026-01-04`): tổng kết tuần gồm đủ 7 ngày, trong khi tổng kết tháng `2025-12` chỉ tính các giao dịch `occurred_on <= 2025-12-31` và `2026-01` chỉ tính từ `2026-01-01`.
2. So sánh `2026-01` với `2025-12`: tính chính xác `expenseDelta`, `expenseDeltaPercent`, `incomeDelta`, và chênh lệch từng danh mục.
3. Khi tháng trước có tổng chi `0`đ → `expenseDeltaPercent === null` (không trả `Infinity`/`NaN`).
4. Tổng cộng nhiều giao dịch lớn (`600_000_000_000` × 2 = `1_200_000_000_000`) không bị sai số float.

- [ ] **Step 2: Chạy test xác nhận FAIL**

Run: `npx vitest run tests/reports-and-mom.integration.test.ts`  
Expected: FAIL.

- [ ] **Step 3: Cài đặt `src/lib/analytics.ts`, API reports và giao diện `/reports` (Animal Island UI)**

- Bộ chuyển tab `Tổng kết tuần` / `Tổng kết tháng`.
- Biểu đồ cột 7 ngày & thanh cơ cấu danh mục thiết kế bằng SVG/Tailwind nhẹ theo màu Animal Island (không kéo thư viện biểu đồ nặng không cần thiết).
- `MomComparisonCard` hiển thị rõ: tháng này vs tháng trước, chênh lệch VNĐ + % (hoặc huy hiệu `"Mới"` khi tháng trước `0`đ), top danh mục tăng/giảm nhiều nhất.

- [ ] **Step 4: Chạy test xác nhận PASS**

Run: `npx vitest run tests/reports-and-mom.integration.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add weekly/monthly summaries and month-over-month comparison reports"
```

---

### Task 7: Quản Lý Thiết Bị, Thu Hồi Tức Thì, Đổi Mã Khôi Phục & Hoàn Thiện PWA

**Files:**
- Create: `src/app/api/v1/devices/route.ts`, `src/app/api/v1/devices/[id]/revoke/route.ts`, `src/app/api/v1/devices/revoke-others/route.ts`, `src/app/api/v1/recovery-code/rotate/route.ts`
- Create: `src/components/settings/devices-and-recovery-view.tsx`
- Create: `src/app/settings/page.tsx`
- Create: `public/manifest.webmanifest` và icon PWA Animal Island
- Test: `tests/devices-revocation.integration.test.ts`

**Interfaces:**
- Consumes: `requireActiveSession`, `generateRecoveryCode`, `computeRecoveryLookup`, `hashRecoveryCode` (`src/lib/auth.ts`).
- Produces (API):
  - `GET /api/v1/devices` → `200` `{ devices: DeviceItem[] }` (có cờ `isCurrent`, `revokedAt`, `lastSeenAt`)
  - `POST /api/v1/devices/[id]/revoke` → `200` `{ revoked: true }` (chặn tự revoke bằng endpoint này nếu muốn hoặc cho phép kèm xóa cookie; chặn revoke thiết bị của sổ khác với `404`)
  - `POST /api/v1/devices/revoke-others` → `200` `{ revokedCount: number }`
  - `POST /api/v1/recovery-code/rotate` `{ revokeOtherDevices?: boolean }` → `200` `{ recoveryCode, rotatedAt, revokedOthersCount }`

- [ ] **Step 1: Viết failing integration tests cho `tests/devices-revocation.integration.test.ts`**

Bao phủ toàn bộ chuỗi thu hồi & đổi mã (Review Focus #2):
1. Thiết bị A tạo sổ → nhận mã khôi phục `code1` → Thiết bị B nhập `code1` tạo phiên riêng → cả A và B đều đọc/ghi được.
2. Thiết bị A gọi `POST /api/v1/devices/:idB/revoke` → ngay lập tức:
   - Thiết bị B gọi `GET /api/v1/me` trả `401 SESSION_REVOKED`.
   - Thiết bị B gọi `POST /api/v1/transactions` trả `401 SESSION_REVOKED`.
   - Thiết bị A vẫn đọc/ghi bình thường.
3. Thiết bị A gọi `POST /api/v1/recovery-code/rotate` với `revokeOtherDevices: true` → nhận `code2`:
   - `code1` gọi `POST /api/v1/sessions/recover` trả `401 INVALID_RECOVERY_CODE`.
   - `code2` gọi `POST /api/v1/sessions/recover` thành công `200`.
   - `GET /api/v1/me` không bao giờ lộ `code2`.

- [ ] **Step 2: Chạy test xác nhận FAIL**

Run: `npx vitest run tests/devices-revocation.integration.test.ts`  
Expected: FAIL.

- [ ] **Step 3: Cài đặt API thiết bị/đổi mã, giao diện `/settings` và cấu hình PWA**

- Màn hình `/settings` hiển thị:
  - Danh sách thiết bị đang kết nối (badge `"Thiết bị này"`, thời điểm hoạt động gần nhất), nút `"Ngắt kết nối"` từng máy & `"Ngắt tất cả thiết bị khác"`.
  - Mục Mã khôi phục: ghi rõ *"Hệ thống không lưu mã cũ. Nếu làm mất hoặc muốn tăng bảo mật, hãy tạo mã mới (mã cũ sẽ ngừng hoạt động ngay)"* + nút `"Tạo mã khôi phục mới"` (tùy chọn kèm checkbox ngắt các thiết bị khác) mở lại `RecoveryCodeModal` 1 lần.
  - Client-side fetch wrapper thống nhất: khi bất kỳ API nào trả `401 SESSION_REVOKED`, tự chuyển về màn hình chào kèm thông báo thân thiện.
- Thêm `public/manifest.webmanifest` với theme `#FBF6E9` & `#4E9F68`.

- [ ] **Step 4: Chạy toàn bộ test suite & kiểm tra build production + Supabase security advisors**

Run: `npx vitest run && npm run build`  
Kiểm tra `get_advisors` trên Supabase MCP (`security` & `performance`) để xác nhận không có bảng nào bị hở RLS hoặc thiếu index.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add per-device revocation, recovery code rotation, and PWA manifest"
```
