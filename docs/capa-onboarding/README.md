# Capa Onboarding V1 — Handoff & Architecture Notes

## Baseline Prototype (Codex)
Preserved untouched outside repo:
- `C:\Users\Acer\Downloads\Capa-Huong-Dan.html`
- `C:\Users\Acer\Downloads\Capa-guide-base.html`
- `C:\Users\Acer\Downloads\Capa-Welcome.png`
- `C:\Users\Acer\Downloads\Capa-Guide.png`
- `C:\Users\Acer\Downloads\Capa-Guide-Mobile.png`

## Production Integration Summary
- **Two Separate Persistent States (Supabase `public.ledgers`):**
  1. `onboarding_completed_at` (`needsOnboarding`): First-login name + `weekStartDay` setup via **WelcomeModal**.
  2. `guide_completed_version` / `guide_completed_at`: Versioned tutorial completion (`CURRENT_ONBOARDING_GUIDE_VERSION = 1`), synced across Web & Mobile via `GET/PATCH /api/v1/me` and `get_app_bootstrap_rpc`. Existing users are backfilled to version `1` so only brand-new users see the automatic tour.
  3. **In-progress resume:** Current slide index (`0..5`) is persisted locally (`localStorage` on Web / `AsyncStorage` on Mobile) per `(ledgerId, version)` so closing mid-tour resumes where the user left off.
- **6 Real-Feature Tutorial Slides (Data-Driven, VI/EN, Light/Dark):**
  1. Sổ tuần & Số dư (personalized with `{name}`)
  2. Ghi thu chi, Chi tiêu nhanh & Danh mục
  3. Heo đất mục tiêu
  4. Khoản cố định hàng tháng
  5. Thống kê cây trúc 7 ngày / 4 tuần & Biểu đồ bánh (personalized with `{firstDay} → {lastDay}`)
  6. Tiện ích Đảo Capa & Hoàn thành
- **Settings Replay:** Tab `Thiết bị` includes **Hướng dẫn sử dụng** (`Xem lại hướng dẫn`), opening the tutorial from page 1 without re-asking for name or week start day. The prototype's `"Thử lại từ đầu"` reset button is intentionally excluded from production.
