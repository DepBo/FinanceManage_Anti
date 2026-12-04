# Tích Hợp Linh Vật Capa Pixel (`v5`) Vào Web Sổ Đảo Capa — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tích hợp trọn vẹn linh vật pixel **Capa (`v5`)** vào Web **Sổ Đảo Capa** (`D:\FinanceManageAnti`) giữ nguyên **100% thiết kế & tương tác đã duyệt**, bổ sung quy tắc **ẩn bong bóng thoại khi đang kéo/nhảy (chỉ hiện lúc `idle`)**, và đảm bảo cuộn trang, chuyển tab, nhập giao dịch mượt trên thiết bị yếu.

**Architecture:**
- **Asset Dual-Sheet WebP Lossless:** Đóng 12 khung sản xuất (từ 13 PNG nguồn của `v5`, dùng `fuller-v2-96` cho tư thế chân xòe khi nhảy) thành 2 sprite sheet WebP lossless (`capa-sheet-96.webp` 23.7 KB + `capa-sheet-288.webp` 145.3 KB) lưu tại `public/capa/`, đổi khung bằng `transform: translate3d(...)` trên `<img>` trong khung `overflow: hidden` (100% compositor, 0 `img.src` swap, 0 Paint).
- **Zero-Reflow Anchor + Idle-Only Speech Bubble:** Gom `.pet` và `#capa-speech` trong cùng wrapper `.capa-anchor` (`position: fixed` trong lớp overlay `pointer-events: none`, chỉ vùng hiển thị Capa nhận `pointer-events: auto`). Bong bóng thoại **tự ẩn ngay khi bắt đầu kéo/nhảy hoặc mở dialog chỉnh size**, chỉ hiện lại khi về `idle` và định vị 1 lần bằng `transform: translate3d(...)` → **0 `scroll` listener, 0 `MutationObserver`, 0 layout khi cuộn/kéo/nhảy**.
- **React Isolation:** Mount `<CapaCompanion />` bền vững bên trong `IslandAppProvider` (via `next/dynamic(..., { ssr: false })`) để chuyển giữa 4 tab không unmount/decode lại ảnh. Mọi modal đi qua `IslandModal` tự động báo `paused=true` khi mở để nhường 100% CPU cho việc gõ số tiền/ghi chú.

**Tech Stack:** Next.js App Router, React 19 (`React.memo`), TypeScript strict, Tailwind CSS, `sharp` (build-time script đóng sprite sheet), Web Animations API (WAAPI), Vitest, Headless Chrome CDP (đo kiểm chứng trước/sau).

**Nguồn thiết kế gốc (không chỉnh sửa):** `C:\Users\Acer\.codex\visualizations\2026\12\03\01a23a37-c517-7583-a596-7bf5378266d6\capybara-pixel-preview\capa-four-states-speech-bubble-v5.html`

## Global Constraints

- **Giữ nguyên 100% thiết kế & hành vi đã chốt:**
  - 4 trạng thái theo `%` đã chi của tuần hiện tại: `0–25%` **Vui vẻ** (`happy`), `26–75%` **Vui nhẹ** (`mild`), `76–95%` **Lo lắng** (`worried`), `96–100%` **Ví gần cạn** (`empty`).
  - **Hover (chuột):** tạm chuyển sang Vui vẻ, nhảy 1 lần (dùng chân xòe `fuller-v2-96`), rồi trở về trạng thái theo `%` đã chi.
  - **Double-click (hoặc chạm 2 lần trên cảm ứng / phím `Enter`):** hiện 2 trái tim bay lên.
  - **Kéo (drag):** quay ngang trái/phải theo hướng kéo và đi bộ 2 khung (`walkA`/`walkB`), giới hạn trong khung nhìn viewport.
  - **Chuột phải (hoặc `ContextMenu` / `Shift+F10`):** mở menu ngữ cảnh gọn gồm **2 nút**:
    1. **"Chỉnh sửa kích thước"** → mở hộp thoại chỉnh kích thước `80–224 px`, mặc định `112 px`, lưu `localStorage`.
    2. **"Ẩn Capa"** → ẩn hoàn toàn Capa, dừng toàn bộ timer/animation, lưu `localStorage` (và cho phép bật lại 1 chạm trong tab **Thiết bị** hoặc nút nhỏ trong sidebar).
  - **Bong bóng thoại:** đi theo Capa, **tự ẩn khi kéo/nhảy/chỉnh size và chỉ hiện khi `idle`**; chưa thêm lịch tự hiện quote (chỉ giữ cơ chế hiện/ẩn sẵn sàng cho bước nội dung sau).
  - Tôn trọng `prefers-reduced-motion: reduce`.
- **Không làm tăng JS bundle SSR / LCP ban đầu:** Tải `<CapaCompanion />` bằng `next/dynamic(..., { ssr: false })` sau khi `me` sẵn sàng.
- **Không dùng React `useState` cho animation/kéo/chớp mắt/nhảy:** Toàn bộ chạy thuần DOM/ref + WAAPI.

## Review Focus

1. **Độ nét pixel 100% lossless:** Kiểm tra bằng mắt và hash/so sánh pixel rằng `capa-sheet-96.webp` và `capa-sheet-288.webp` giữ nguyên màu mắt/má/bóng sáng của từng khung gốc, hiển thị đúng `image-rendering: pixelated` → pinned trong **Task 1**.
2. **Hitbox không chắn nút của Sổ Đảo Capa:** Kiểm tra ở cả 3 mức kích thước `80px`, `112px`, `224px` trên Desktop & Mobile rằng người dùng vẫn bấm bình thường các nút `Ghi chi tiêu`, `Tiền đầu tuần`, danh sách giao dịch và thanh Bottom Nav xung quanh Capa → pinned trong **Task 3**.
3. **Bong bóng thoại không tràn màn hình & tự ẩn khi kéo/nhảy:** Khi Capa ở sát mép trên/trái/phải màn hình, bong bóng tự lật xuống dưới (`data-side="below"`) và clamp `12px` trong viewport; khi kéo/nhảy ẩn tức thì, thả tay về `idle` hiện lại đúng vị trí mới với `0` layout trong lúc kéo/cuộn → pinned trong **Task 2 & Task 3**.
4. **Không làm khựng lúc nhập giao dịch & chuyển tab:** Mở `TransactionComposerModal` tự động bật `paused=true` (dừng blink/hover); gõ tìm kiếm trong `HomeLedgerApp` không làm re-render `<CapaCompanion />` → pinned trong **Task 4**.
5. **Đo kiểm chứng trước/sau trên web thật:** Chạy benchmark CDP (`CPU 4×/6×`) trực tiếp trên `next start` của Sổ Đảo Capa (bật Capa vs tắt Capa) cho các thao tác cuộn, nhập giao dịch, chuyển tab, kéo, nhảy, kéo slider size → pinned trong **Task 5**.

---

## Task 1: Đóng Gói Dual-Sheet WebP Lossless & Pure State Logic (TDD)

**Files:**
- Create: `scripts/pack-capa-sprites.cjs` (script tái lập đóng gói 2 sheet WebP lossless từ thư mục nguồn PNG)
- Create: `public/capa/capa-sheet-96.webp` (`576×96`, 6 khung: `happy` normal/happy/crouch/fuller-v2-96 + `walkA`/`walkB`)
- Create: `public/capa/capa-sheet-288.webp` (`864×576`, 6 khung: `mild`/`worried`/`empty` normal & blink)
- Create: `src/lib/capa-state.ts` (hàm thuần: `getCapaStateForPercent`, `clampPetSize`, `clampDragOffset`, `computeBubbleTransform`, `ATLAS_FRAMES`, `JUMP_SEQUENCE`)
- Test: `tests/capa-state.test.ts`

- [ ] **Step 1:** Viết failing test `tests/capa-state.test.ts` kiểm tra:
  - Phân ngưỡng `%`: `0`, `25` → `happy`; `26`, `75` → `mild`; `76`, `95` → `worried`; `96`, `100`, `120` → `empty`; giá trị âm/NaN → `happy`.
  - `clampPetSize`: `80..224`, mặc định `112`, làm tròn số nguyên, chống `NaN`.
  - `clampDragOffset`: giữ Capa không trôi ra ngoài viewport `8px` ở mọi kích thước `80..224`.
  - `computeBubbleTransform`: tính tọa độ `translate3d` phía trên đầu Capa, tự lật xuống dưới (`below`) khi sát mép trên `< 12px`, clamp mép trái/phải `12px`, và tính `--tail-x` chuẩn.
- [ ] **Step 2:** Chạy `npx vitest run tests/capa-state.test.ts` xác nhận FAIL (RED).
- [ ] **Step 3:** Tạo `scripts/pack-capa-sprites.cjs`, chạy để sinh `public/capa/capa-sheet-96.webp` (~24 KB) và `public/capa/capa-sheet-288.webp` (~145 KB); implement `src/lib/capa-state.ts`.
- [ ] **Step 4:** Chạy `npx vitest run tests/capa-state.test.ts` xác nhận PASS (GREEN) và commit.

---

## Task 2: Engine Thuần DOM/WAAPI (`capa-engine.ts`) & CSS (`capa-companion.css`)

**Files:**
- Create: `src/lib/capa-engine.ts` (class/controller quản lý vòng đời DOM & tương tác, không phụ thuộc React)
- Create: `src/components/capa/capa-companion.css` (chuyển trọn vẹn style pixel, 2 trái tim, bóng đổ, bong bóng thoại, dialog chỉnh size `80–224`, tương thích cả **Đảo sáng** & **Đảo Đêm**)

- [ ] **Step 1:** Cài đặt `CapaController` trong `src/lib/capa-engine.ts`:
  - **Smart Lazy Decode:** Decode ngay sheet của trạng thái hiện tại để hiển thị tức thì; sheet còn lại gọi `decode()` nền sau `requestIdleCallback` (`fetchpriority="low"`).
  - **Compositor Frame Switching:** Hàm `setFrame(frameId, facing)` chỉ đổi `visibility` (khi đổi giữa sheet 96 ↔ 288) và `transform: translate3d(...) scaleX(...)` trên `<img class="atlas">` — 0 đổi `img.src`, 0 Paint.
  - **Hover Jump (WAAPI Synced):** Dùng WAAPI cho `sprite` (`translateY`), `shadow` (`scaleX`/`opacity`), và WAAPI `steps(1, end)` cho `.atlas-96` (cùng `total` duration & offset với `JUMP_SEQUENCE`) — bỏ hoàn toàn 12 `setTimeout` rời.
  - **Double-click / Double-tap / `Enter`:** Chạy WAAPI 2 trái tim y nguyên bản `v5`.
  - **Drag Walk:** Đổi `walkA`/`walkB` ngay trong `rAF` của `pointermove` + 1 `setTimeout(190)` dừng chân (bỏ `setInterval(60)`). Giới hạn biên từ `baseRect` cache 1 lần lúc `pointerdown`.
  - **Idle-Only Speech Bubble:** Khi bắt đầu `jump()`, `startDrag()`, `openSizeDialog()`, hoặc `setPaused(true)` → ẩn bong bóng thoại ngay lập tức (`visibility: hidden` + không chạy bất kỳ `rAF`/đọc DOM nào); khi kết thúc về `idle` (và user chưa tắt bong bóng) → tính lại `computeBubbleTransform` 1 lần và hiện lại bằng `transform: translate3d(...)`. **0 `scroll` listener, 0 `MutationObserver`.**
  - **Right-click Context Menu (2 nút) & Size Dialog (`80–224`, default `112`):**
    - Chuột phải (hoặc `ContextMenu` / `Shift+F10`) mở popover menu nhỏ tại vị trí con trỏ (tự clamp trong viewport, ẩn bong bóng thoại, đóng khi bấm ngoài hoặc `Esc`) với 2 nút: **"Chỉnh sửa kích thước"** và **"Ẩn Capa"**.
    - Bấm **"Chỉnh sửa kích thước"** → đóng menu, mở dialog chỉnh size (`stopAll()` 1 lần, kéo slider chỉ cập nhật `--capa-scale` + clamp toán học, chỉ ghi `localStorage` ở `change`/`close`).
    - Bấm **"Ẩn Capa"** → đóng menu, gọi callback `onHide()` để ẩn hoàn toàn Capa + lưu `localStorage` (giải phóng toàn bộ timer/animation).
  - **Clean Destroy:** Phương thức `destroy()` dọn sạch mọi event listener, timer, `rAF` và WAAPI animation.
- [ ] **Step 2:** Viết `src/components/capa/capa-companion.css` giữ nguyên hình dáng 2 trái tim, bóng đổ pixel, bong bóng thoại và dialog chỉnh cỡ `80–224`, bổ sung biến màu cho chế độ **Đảo Đêm**.
- [ ] **Step 3:** Chạy `npm run typecheck` xác nhận sạch 0 lỗi và commit.

---

## Task 3: Component `<CapaCompanion />` (React.memo + Overlay Hitbox Chuẩn)

**Files:**
- Create: `src/components/capa/capa-companion.tsx`

- [ ] **Step 1:** Xây dựng `CapaCompanion` bọc `React.memo`:
  - Nhận prop nhẹ: `spentPercent: number`, `paused: boolean`, và callback ổn định `onHide: () => void` (được bọc `useCallback` từ provider).
  - Lớp ngoài cùng `position: fixed; inset: 0; pointer-events: none; z-index: 35`: chỉ đúng hộp hiển thị nhân vật (và bong bóng thoại khi hiện) có `pointer-events: auto`, đảm bảo **không bao giờ chắn click** vào nút `Ghi chi tiêu`, thanh điều hướng đáy mobile hay danh sách giao dịch.
  - Vị trí mặc định gọn gàng ở góc dưới phải (trên thanh Bottom Nav mobile, không đè FAB `+`), nhớ vị trí kéo gần nhất trong phiên và tự clamp khi `resize`.
  - Đồng bộ `spentPercent` → `controller.setSpentPercent(spentPercent)` và `paused` → `controller.setPaused(paused)` qua `useEffect` nhẹ.
- [ ] **Step 2:** Kiểm tra `npm run typecheck` sạch và commit.

---

## Task 4: Tích Hợp Bền Vững Vào Sổ Đảo Capa & Tự Động `pause` Khi Nhập Giao Dịch

**Files:**
- Modify: `src/components/providers/island-app-provider.tsx` (thêm `activeModalCount` + `registerOpenModal()`, trạng thái `capaVisible` lưu `localStorage` kèm `setCapaVisible`, tính `currentSpentPercent` từ `weekCache` của tuần hiện tại, mount `<CapaCompanion />` bằng `next/dynamic(..., { ssr: false })` chỉ khi `me !== null && capaVisible`)
- Modify: `src/components/ui/island-shell.tsx` (hiện nút nhỏ **"Hiện Capa"** dưới nút **Đảo Đêm** khi `capaVisible === false` để bật lại 1 chạm)
- Modify: `src/components/settings/devices-and-recovery-view.tsx` (thêm công tắc **Hiện linh vật Capa** trong mục Thiết bị để bật/tắt bất cứ lúc nào trên cả Mobile & Desktop)
- Modify: `src/components/ui/island-modal.tsx` (gọi `registerOpenModal()` trong `useEffect` khi `open === true` để tự động pause Capa khi mở bất kỳ modal nhập giao dịch / đặt tiền đầu tuần / quản lý danh mục / khoản cố định nào)
- Modify: `src/components/ledger/home-ledger-app.tsx` (bọc `useCallback` các handler truyền vào `WeekBalanceHero` để gõ tìm kiếm `searchQuery` không gây render thừa phần Hero)
- Modify: `next.config.ts` (thêm header `Cache-Control: public, max-age=31536000, immutable` cho `/capa/:path*`)

- [ ] **Step 1:** Cập nhật `IslandAppProvider` + `IslandModal` để Capa:
  - Tồn tại bền vững khi chuyển giữa `Sổ tuần ↔ Cố định ↔ Thống kê ↔ Thiết bị` (0 unmount, 0 tải/decode lại ảnh).
  - Tự cập nhật biểu cảm tức thì khi `weekCache` thay đổi (sau khi ghi chi tiêu / thêm thu / đánh dấu đã đóng khoản cố định).
  - Tự động `paused=true` khi bất kỳ `IslandModal` nào đang mở (nhường 100% CPU khi gõ giao dịch).
- [ ] **Step 2:** Bọc `useCallback` các callback của `WeekBalanceHero` trong `home-ledger-app.tsx`.
- [ ] **Step 3:** Chạy `npx vitest run`, `npm run typecheck`, và `npm run build` xác nhận 100% PASS. Commit.

---

## Việc để sau: Mắt tròn cho ba trạng thái còn lại (2026-12-04)

- [x] **Vui nhẹ:** đổi sang mắt tròn có vệt sáng; giữ màu sắc, viền ngoài, chiều cao và tương tác. Khung nhắm mắt được làm lại cùng animation ở mục bên dưới (2026-12-04).
- [x] **Animation Vui nhẹ:** làm lại khung khép 1/4, khép 1/2 và nhắm hoàn toàn từ mắt tròn; mở lại theo thứ tự ngược, tổng chớp 470ms, nghỉ 3200ms. Giữ nguyên thân, viền, kích thước và tương tác; mở rộng atlas và cập nhật cache (2026-12-04).
- [x] **Animation Lo lắng:** làm lại khung khép nhẹ, khép nửa và nhắm hoàn toàn theo mắt tròn; mở lại theo thứ tự ngược, tổng chớp 470ms, nghỉ 3600ms. Giữ nguyên chân mày, miệng, giọt mồ hôi, thân và viền ngoài; atlas mở rộng bốn hàng, cập nhật cache (2026-12-04).
- [x] **Lo lắng:** đổi sang mắt tròn có vệt sáng và làm lại animation chớp mắt; giữ chân mày, miệng, giọt mồ hôi, viền ngoài và kích thước (2026-12-04).
- [x] **Ví gần cạn / Sắp cạn ví:** đổi sang mắt tròn có vệt sáng và làm lại animation 4 tư thế mắt (mở, khép nhẹ, khép nửa, nhắm), chớp 470ms, nghỉ 3600ms. Giữ tai cụp, chân mày, miệng run, ví một đồng, màu sắc, viền và kích thước; chỉ sửa hai vùng mắt (2026-12-04).
- Giữ chân mày, miệng và biểu cảm riêng của từng trạng thái; giữ màu sắc, chiều cao hiển thị hiện tại, tư thế và tương tác.
- Giữ vệt sáng cân đối trong hai mắt và các vệt sáng so le trên má hồng.
- Khi triển khai, cập nhật cả khung mở mắt và các khung chớp mắt, kiểm tra chuyển khung không rung hoặc biến dạng; đóng gói lại atlas và đổi phiên bản cache.
- Ảnh tham khảo: `C:/Users/Acer/.codex/generated_images/01a23a37-c517-7583-a596-7bf5378266d6/exec-d184b2c6-fa9f-4826-969e-cc25ab330683.png`.

## Việc để sau: Xử lý viền trắng còn sót quanh Capa (2026-12-04)

- [x] Đã sửa viền trắng/nhạt trong ảnh nguồn của Vui nhẹ, Lo lắng và Sắp cạn ví trên cả bốn khung mắt; phục hồi màu nâu tại rìa, bỏ 39 pixel nền thừa ở kẽ tay Sắp cạn ví. Giữ nguyên nội dung bên trong, kích thước và các tương tác. Vui vẻ/đi ngang không có cùng lỗi theo phép kiểm tra rìa, giữ nguyên (2026-12-04).
- Ảnh báo lỗi: `C:/Users/Acer/AppData/Local/Temp/codex-clipboard-399647ce-09e3-4ea7-b3af-6373f7f2ddb0.png` (ảnh đính kèm đang hiển thị trên nền tối; cần kiểm tra lại cả hai chế độ khi xử lý).
- Khi sửa, kiểm tra alpha, pixel mép ảnh nguồn và atlas để xác định nguyên nhân; làm sạch viền sót nhưng giữ viền nâu, nét pixel và các vệt sáng bên trong nhân vật.
- Kiểm tra đủ bốn model và các khung chớp mắt/nhảy/di chuyển trên nền sáng và tối, ở kích thước nhỏ, mặc định và lớn. Đóng gói lại atlas và cập nhật phiên bản cache nếu thay đổi asset.

## Optional — Đồng bộ viền ngoài của Vui vẻ (2026-12-04)

- [ ] **Optional, tạm hoãn:** Cân nhắc đồng bộ độ đậm/màu và độ dày đường viền bao ngoài toàn thân của Vui vẻ với ba model còn lại. Người dùng nhận thấy viền ngoài Vui vẻ đậm hơn Vui nhẹ, cả khi đứng và nhảy.
- Chỉ xét đường bao ngoài nhân vật; không dùng nét mắt, miệng hoặc các nét nội bộ để đánh giá. Khi thực hiện, đối chiếu ở cùng kích thước hiển thị và trên cả nền sáng/tối, giữ chiều cao và tỷ lệ hiện tại.
- Đây là tùy chọn chỉnh thẩm mỹ, không phải yêu cầu bắt buộc hay việc cần làm ngay. Chưa chỉnh asset hoặc code.
- Ảnh đối chiếu: `C:/Users/Acer/AppData/Local/Temp/codex-clipboard-547da54d-ed80-4bc3-ba17-f8458238cfb1.png`, `C:/Users/Acer/AppData/Local/Temp/codex-clipboard-2473f803-8bf8-431a-bb95-096e532d1d02.png`, `C:/Users/Acer/AppData/Local/Temp/codex-clipboard-37b9d481-644c-4bd3-9873-c3cbf497dab8.png`.

## Task 5: Đo Kiểm Chứng Thực Tế Trên Web Thật (`next start`) & Thiết Bị Yếu

**Files:**
- Create (optional scratch / report): `docs/superpowers/plans/capa-perf-verification.md` (ghi lại bảng đo trước/sau thực tế trên `next start`)

- [ ] **Step 1:** Chạy `npm run build && npm start` trong `D:\FinanceManageAnti`.
- [ ] **Step 2:** Chạy script đo CDP trên Headless Chrome (`CPU 4×` và `CPU 6×`, viewport Mobile `412×915` & Desktop `1280×800`) so sánh **bật Capa vs tắt Capa** trên trang thật cho 5 thao tác:
  1. Tải trang đầu & LCP/FCP.
  2. Cuộn danh sách giao dịch dài (có bong bóng thoại đang mở ở `idle`).
  3. Mở modal **Ghi chi tiêu** và gõ 30 ký tự liên tục (đo INP / main-thread task).
  4. Chuyển tab `Sổ tuần → Cố định → Thống kê → Sổ tuần` (xác nhận 0 request ảnh lặp lại).
  5. Hover nhảy, double-click 2 tim, kéo Capa đi ngang, chuột phải kéo slider size `80 → 224` (xác nhận bong bóng ẩn khi kéo/nhảy và `0` layout khi cuộn/kéo).
- [ ] **Step 3:** Xác nhận thủ công trên điện thoại Android thật (mở trực tiếp URL Vercel sau khi deploy hoặc LAN) để chốt độ mượt thực tế (GPU, cảm ứng chạm 2 lần, kéo tay).
