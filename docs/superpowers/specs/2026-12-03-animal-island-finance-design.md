# Thiết Kế Hệ Thống: Sổ Chi Tiêu Đảo Xanh (Animal Island Finance)

**Ngày:** 2026-12-03  
**Phạm vi:** Ứng dụng Web/PWA quản lý chi tiêu cá nhân (ưu tiên giao diện di động, sẵn sàng mở rộng lên Mobile native giai đoạn 2)  
**Cơ sở dữ liệu:** Supabase PostgreSQL 17 (`yamihakuto1@gmail.com's Project` — ref `kegndfhnwlbqpvanmxyt`)

---

## 1. Mục tiêu & Bài toán cốt lõi

Khách hàng cần một ứng dụng quản lý tài chính cá nhân **cực kỳ nhẹ nhàng, không rào cản đăng ký/mật khẩu** nhưng vẫn **đồng bộ đa thiết bị trên Cloud** và **chính xác tuyệt đối về số tiền & quyền truy cập**:

- **Không cần đăng nhập — đặt tên là vào:** Nhập tên hiển thị để tạo sổ ngay lập tức.
- **Dòng tiền theo tuần:** Nhập số tiền có đầu tuần → ghi khoản chi (trừ đi) / ghi khoản thu (cộng thêm) → xem số dư còn lại ngay lập tức.
- **Khoản chi cố định hàng tháng:** Quản lý đầy đủ vòng đời khoản cố định (tháng bắt đầu, tự tạo bù kỳ khi lâu không mở app, sửa/ngừng lặp không làm sai lịch sử, V1 thanh toán 1 lần/kỳ).
- **Phân loại chi tiêu:** Danh mục mặc định thân thiện tiếng Việt + tùy chỉnh thêm/sửa/lưu trữ.
- **Tổng kết & So sánh:** Tổng kết tuần, tổng kết tháng, thống kê cơ cấu chi tiêu và so sánh trực quan với tháng trước.

### Phi mục tiêu (Non-goals của V1)
- Không hỗ trợ thanh toán từng phần (partial payment) cho khoản chi cố định.
- Không hỗ trợ đa tiền tệ (chỉ hỗ trợ VNĐ số nguyên).
- Không xây app Mobile native trong V1 (nhưng toàn bộ API `/api/v1/*` và cơ chế `Bearer` token được thiết kế để app Mobile dùng lại 100%).
- Không hỗ trợ chia sẻ 1 sổ cho nhiều người với phân quyền vai trò phức tạp (1 sổ thuộc 1 cá nhân dùng trên nhiều thiết bị của họ).

---

## 2. Phương án kiến trúc đã chọn

### Các phương án đã cân nhắc
1. **Local-first (IndexedDB/localStorage):** Không cần backend, nhanh, nhưng không đồng bộ giữa Web và Mobile sau này, dễ mất dữ liệu khi xóa trình duyệt. → *Loại.*
2. **Vite SPA gọi thẳng Supabase PostgREST bằng Anon Key:** Đơn giản lúc đầu nhưng không thể thu hồi thiết bị tức thì khi token chưa hết hạn, không bảo vệ được mã khôi phục chỉ lưu bản băm (pepper phía server) và dễ lộ dữ liệu nếu cấu hình RLS không có Supabase Auth. → *Loại.*
3. **Next.js (App Router, TypeScript) + Tailwind CSS + Route Handlers `/api/v1/*` + Supabase PostgreSQL (RLS deny-all cho client công khai, truy cập qua Server Admin Client sau khi xác thực phiên thiết bị)** *(Đã chọn)*:
   - Kiểm tra `device_sessions.revoked_at IS NULL` ở **mọi request đọc/ghi** → ngắt thiết bị mất quyền ngay lập tức.
   - Mã khôi phục chỉ được tạo/băm ở server (`HMAC-SHA256` tra cứu + `scrypt` xác thực), không bao giờ lưu plaintext.
   - Chuẩn REST `/api/v1/*` hỗ trợ song song `HttpOnly Cookie` (Web) và `Authorization: Bearer` (Mobile giai đoạn 2).
   - Hỗ trợ PWA (`manifest.webmanifest`) để khách cài ra màn hình chính điện thoại dùng ngay trong V1.

---

## 3. Hệ thống thiết kế giao diện: Animal Island UI (Design-First)

Giao diện được chốt từ đầu trước khi dựng tính năng, mang cảm giác ấm áp, gần gũi như một cuốn sổ tay trên hòn đảo xanh (lấy cảm hứng từ giao diện NookPhone/Animal Island: bề mặt kem ấm, nút bấm có độ dày xúc giác, đường kẻ nét đứt kiểu sổ tay, chữ tròn rõ dấu tiếng Việt).

### Bảng màu (CSS Variables trong `src/app/globals.css`)
| Token | Mã màu | Vai trò |
|---|---|---|
| `--island-cream` | `#FBF6E9` | Nền chính toàn trang (kem giấy ấm) |
| `--island-sand` | `#F3E9D2` | Nền phụ, ô nhập liệu, thanh điều hướng, thẻ phụ |
| `--island-card` | `#FFFDF7` | Nền thẻ nổi, modal, danh sách giao dịch |
| `--island-leaf` | `#4E9F68` | CTA chính, khoản thu, thanh tiến độ tích cực |
| `--island-leaf-deep` | `#347A4C` | Viền đáy nổi 3D của nút chính, trạng thái nhấn |
| `--island-sky` | `#6BBCD1` | Nhấn thông tin tuần, huy hiệu đồng bộ, nút phụ |
| `--island-honey` | `#F2B84B` | Cảnh báo mã khôi phục 1 lần, khoản cố định chờ đóng |
| `--island-coral` | `#E56B55` | Khoản chi, cảnh báo vượt ngân sách, nút ngắt thiết bị/xóa |
| `--island-bark` | `#4B382A` | Chữ chính (độ tương phản > 9:1 trên nền kem/trắng) |
| `--island-bark-muted` | `#7C6655` | Chữ phụ, nhãn ngày tháng (tương phản > 4.8:1 trên `#FFFDF7`) |
| `--island-border` | `#DFD1B5` | Viền nét liền/nét đứt `2px` tạo cảm giác sổ tay thủ công |

### Kiểu chữ (Hỗ trợ đầy đủ tiếng Việt)
- **Tiêu đề & Con số tiền tệ:** `Baloo 2` (600, 700, 800), luôn bật `font-variant-numeric: tabular-nums` cho mọi con số tiền để căn thẳng hàng.
- **Nội dung & Nút bấm:** `Nunito` (500, 600, 700), cỡ chữ cơ sở `15px–16px`, line-height `1.5`.

### Quy chuẩn Component & Bố cục
- **Bo góc mềm hữu cơ:** Thẻ `24px`, ô nhập `16px`, nút & chip danh mục `9999px` (pill).
- **Nút xúc giác (Tactile Button):** Viền `2px` + bóng cứng phía dưới (`0 4px 0`), khi nhấn dịch xuống `2px` (`active:translate-y-[2px]`).
- **Bố cục ưu tiên di động (Mobile-First):**
  - Điện thoại: 1 cột tối đa `480px`, có **Bottom Navigation Bar** cố định gồm 4 tab: `Sổ tuần`, `Cố định`, `Thống kê`, `Thiết bị`.
  - Máy tính: Thanh điều hướng bên trái gọn + vùng nội dung tối đa `960px` chia bố cục cân đối (không kéo giãn thành 1 dải dài khó đọc).
- **Trợ năng:** Focus ring rõ ràng bằng `--island-leaf`, tôn trọng `prefers-reduced-motion`, kích thước vùng chạm tối thiểu `44×44px`.

---

## 4. Kiến trúc bảo mật: Mã khôi phục 1 lần & Phiên theo thiết bị

### 4.1. Mã khôi phục (One-Time Recovery Code)
- **Định dạng:** 16 ký tự từ bảng 32 ký tự không gây nhầm lẫn (`23456789ABCDEFGHJKMNPQRSTUVWXYZ`, bỏ `0/O/1/I/L`), hiển thị dạng `XXXX-XXXX-XXXX-XXXX` (80-bit entropy).
- **Lưu trữ phía server (không bao giờ lưu plaintext):**
  - `recovery_code_lookup`: `HMAC-SHA256(APP_PEPPER, normalized_code)` để tra cứu `O(1)` qua unique index mà không lộ mã gốc ngay cả khi lộ DB.
  - `recovery_code_hash`: `scrypt(normalized_code, random_16b_salt)` xác thực bằng `crypto.timingSafeEqual`.
- **Quy tắc hiển thị:**
  - Chỉ trả mã plaintext **duy nhất 1 lần** trong response của `POST /api/v1/ledgers` (tạo sổ) và `POST /api/v1/recovery-code/rotate` (thay mã mới).
  - Giao diện khóa nút đóng modal cho đến khi người dùng tick xác nhận *"Tôi đã lưu mã khôi phục này"*.
  - Khi tạo mã mới: ghi đè ngay lập tức `recovery_code_lookup` và `recovery_code_hash` → mã cũ vô hiệu hóa 100%. Kèm tùy chọn *"Ngắt kết nối các thiết bị khác khi đổi mã"*.
- **Chống dò mã (Rate Limit):** Bảng `recovery_attempts` ghi lại lần thử sai theo hash IP; quá 5 lần sai trong 15 phút trả `429 TOO_MANY_REQUESTS`.

### 4.2. Quyền truy cập riêng theo thiết bị & Thu hồi tức thì
- Mỗi thiết bị đăng nhập (tạo sổ hoặc nhập mã khôi phục) được cấp 1 bản ghi riêng trong `device_sessions` với `token_hash = SHA-256(32-byte random token)`.
- Token thô chỉ gửi 1 lần qua cookie `island_session` (`HttpOnly`, `SameSite=Lax`, `Secure` ở production, hạn 180 ngày) hoặc header `Authorization: Bearer <token>` cho Mobile sau này.
- **Mọi API đọc/ghi** đều chạy qua `requireActiveSession(req)`:
  ```sql
  SELECT ds.*, l.display_name, l.timezone
  FROM device_sessions ds
  JOIN ledgers l ON l.id = ds.ledger_id
  WHERE ds.token_hash = $1
    AND ds.revoked_at IS NULL
    AND ds.expires_at > now();
  ```
- Khi Thiết bị A ngắt Thiết bị B (`POST /api/v1/devices/:id/revoke`): DB cập nhật `revoked_at = now()`, `revoked_by_session_id = sessionA.id` (chỉ được phép ngắt phiên cùng `ledger_id`).
- Ngay ở request đọc hoặc ghi kế tiếp của Thiết bị B (dù cookie còn 179 ngày hạn), `requireActiveSession` lập tức trả `401` kèm mã lỗi `SESSION_REVOKED` và xóa cookie phía trình duyệt.

---

## 5. Mô hình dữ liệu & Quy tắc nghiệp vụ cốt lõi

### 5.1. Giới hạn số tiền & Độ chính xác PostgreSQL ↔ JavaScript
- Đơn vị tiền tệ: **VNĐ nguyên (integer)**, không có phần thập phân.
- Hằng số đồng bộ giữa PostgreSQL (`CHECK`), API (`Zod`) và UI:
  - `MIN_TX_AMOUNT_VND = 1` (giao dịch thu/chi & khoản cố định tối thiểu `1`đ)
  - `MIN_OPENING_BALANCE_VND = 0` (tiền đầu tuần cho phép `0`đ)
  - `MAX_AMOUNT_VND = 1_000_000_000_000` (`1.000 tỷ VNĐ` mỗi bản ghi)
  - `MAX_SAFE_AGGREGATE_VND = 9_000_000_000_000_000` (dưới `Number.MAX_SAFE_INTEGER = 9_007_199_254_740_991`)
- Mọi cột tiền trong PostgreSQL dùng **`BIGINT`**.
- Helper `parseSafeVnd(raw)` ở tầng server luôn ép qua `BigInt(raw)` trước khi kiểm tra nằm trong `[MIN_SAFE_INTEGER, MAX_SAFE_INTEGER]` rồi mới trả về `number` — tuyệt đối không dùng `parseFloat` hay phép chia số thực cho tiền tệ.

### 5.2. Múi giờ, Tuần & Tháng
- Múi giờ mặc định của sổ: `Asia/Ho_Chi_Minh` (`UTC+7`).
- Mọi ngày nghiệp vụ (`occurred_on`, `week_start`, `due_date`) lưu bằng kiểu **`DATE`** (`YYYY-MM-DD`) theo lịch địa phương để tránh lệch ngày lúc 0h–7h sáng.
- **Tuần chuẩn ISO (Thứ 2 → Chủ Nhật):** `week_start` luôn là Thứ 2 (`CHECK (EXTRACT(ISODOW FROM week_start) = 1)`).
- **Công thức số dư tuần:**
  $$\text{Số dư hiện tại} = \text{Tiền đầu tuần} + \sum \text{Thu trong tuần} - \sum \text{Chi trong tuần}$$
  Khi sang tuần mới chưa thiết lập `opening_amount`, hệ thống gợi ý nút 1 chạm *"Chuyển số dư tuần trước sang"* nếu tuần trước còn dương.

### 5.3. Vòng đời khoản chi cố định hàng tháng (Fixed Bills Lifecycle)
Gồm 2 bảng tách biệt: `recurring_bills` (quy tắc lặp) và `bill_occurrences` (các kỳ thực tế theo từng tháng `YYYY-MM`).
- **Tháng bắt đầu (`start_month`):** Định dạng `YYYY-MM`, mặc định là tháng hiện tại (cho phép chọn lại). Không sinh kỳ trước `start_month`.
- **Tháng ngừng lặp (`stopped_from_month`):** Nửa mở `[start_month, stopped_from_month)`. Khi `NULL` thì lặp vô thời hạn; khi bằng `2026-12` thì chỉ có hiệu lực cho các tháng `< 2026-12`.
- **Tạo bù kỳ tự động (Catch-up Idempotent):** Khi mở màn hình Khoản cố định hoặc Thống kê tháng `M`, server tự chạy `ensureBillOccurrencesUpTo(ledgerId, M)` sinh mọi kỳ còn thiếu từ `start_month` đến `min(M, tháng trước stopped_from_month)` (giới hạn tối đa 60 tháng/lần để chống lạm dụng) bằng `INSERT ... ON CONFLICT (bill_id, billing_month) DO NOTHING`. Ngày đến hạn `due_day` được kẹp vào số ngày thực tế của tháng (VD: `due_day = 31` ở tháng 2/2026 → `2026-02-28`).
- **Hiệu lực khi sửa khoản cố định:**
  - Cập nhật thông tin quy tắc trong `recurring_bills`.
  - Chỉ cập nhật các kỳ `bill_occurrences` có `status = 'pending'` và `billing_month >= currentMonth`.
  - **Không bao giờ sửa** snapshot (`title_snapshot`, `amount_snapshot`, `category_id_snapshot`) của các kỳ đã `paid`, `skipped` hoặc thuộc tháng quá khứ.
- **Hiệu lực khi ngừng lặp:**
  - Đặt `is_active = false`, `stopped_from_month = effectiveMonth` (mặc định tháng hiện tại).
  - Xóa các kỳ `pending` có `billing_month >= effectiveMonth`; **giữ nguyên toàn bộ lịch sử** các kỳ đã `paid`, `skipped` và các tháng trước đó.
- **Thanh toán 1 lần mỗi kỳ (V1 — không trả từng phần):**
  - Chạy qua hàm PostgreSQL nguyên tử `pay_bill_occurrence` có khóa dòng `FOR UPDATE`.
  - Kiểm tra `status = 'pending'`; nếu đã `paid` trả `409 ALREADY_PAID` (chống bấm đúp tạo 2 giao dịch).
  - Tạo đúng 1 giao dịch `expense` gắn `bill_occurrence_id` (unique) và cập nhật kỳ thành `paid`.
  - Hỗ trợ `unpay` (hoàn tác nếu bấm nhầm: xóa giao dịch liên kết và đưa kỳ về `pending`) và `skip` (bỏ qua kỳ không tạo giao dịch).

### 5.4. Sơ đồ các bảng PostgreSQL (Tất cả bật RLS mặc định từ chối anon/authenticated)
1. `ledgers` (`id`, `display_name`, `timezone`, `recovery_code_lookup` UNIQUE, `recovery_code_hash`, `recovery_code_rotated_at`, `created_at`)
2. `device_sessions` (`id`, `ledger_id`, `device_name`, `token_hash` UNIQUE, `created_at`, `last_seen_at`, `expires_at`, `revoked_at`, `revoked_by_session_id`)
3. `recovery_attempts` (`id`, `ip_hash`, `attempted_at`, `succeeded`)
4. `categories` (`id`, `ledger_id`, `name`, `kind` IN `('expense','income')`, `icon`, `color`, `is_default`, `is_archived`, `sort_order`, `created_at`)
5. `weekly_budgets` (`id`, `ledger_id`, `week_start` DATE, `opening_amount` BIGINT `0..MAX`, `note`, `updated_at`, UNIQUE `(ledger_id, week_start)`)
6. `recurring_bills` (`id`, `ledger_id`, `category_id`, `title`, `amount` BIGINT `1..MAX`, `due_day` `1..31`, `start_month`, `stopped_from_month`, `is_active`, `note`, `created_at`, `updated_at`)
7. `transactions` (`id`, `ledger_id`, `category_id`, `type` IN `('expense','income')`, `amount` BIGINT `1..MAX`, `occurred_on` DATE, `note`, `bill_occurrence_id` NULL UNIQUE, `created_at`, `updated_at`)
8. `bill_occurrences` (`id`, `ledger_id`, `bill_id`, `billing_month`, `title_snapshot`, `category_id_snapshot`, `amount_snapshot` BIGINT `1..MAX`, `due_date` DATE, `status` IN `('pending','paid','skipped')`, `paid_at`, `transaction_id` NULL UNIQUE, `created_at`, UNIQUE `(bill_id, billing_month)`)

---

## 6. Chiến lược kiểm thử xuyên suốt

Mỗi lát cắt dọc (vertical slice) đều phải có **kiểm thử tự động bằng Vitest** trước khi chuyển sang lát cắt tiếp theo:
- **Tiền tệ & ranh giới:** Unit test biên `0`, `-1`, `1`, `MAX_AMOUNT_VND`, `MAX_AMOUNT_VND + 1`, thập phân, chuỗi không hợp lệ, cộng dồn `BigInt`.
- **Phân quyền & thu hồi thiết bị:** Integration test tạo 2 thiết bị A & B, xác minh cách ly dữ liệu giữa 2 sổ khác nhau (IDOR = 404/403), ngắt Thiết bị B → đọc/ghi trả `401 SESSION_REVOKED` ngay lập tức.
- **Vòng đời khoản cố định:** Test tạo bù nhiều tháng liên tiếp (gồm tháng 2 nhuận/thường với `due_day = 31`), sửa giữ nguyên snapshot cũ, ngừng lặp giữ lịch sử, và gọi `pay` đồng thời 2 lần chỉ tạo đúng 1 giao dịch.
- **Thống kê & so sánh tháng trước:** Test ranh giới năm (`2026-01` vs `2025-12`), tháng trước = `0`đ (`deltaPercent = null`), tuần vắt qua 2 tháng tính đúng theo `occurred_on`.
