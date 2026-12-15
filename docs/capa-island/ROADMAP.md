# ROADMAP — Lộ Trình Phát Triển Capa Island

## Giai đoạn 1 — Nghiên cứu & Baseline V1 (Đã hoàn thành)
- [x] Phân tích cơ chế vật lý nhìn chuột và đàn hồi (`Capa Sun V3` — Codex).
- [x] Thiết kế và duyệt concept gốc **Capa Island V1** (Codex): Capybara khổng lồ ngâm biển đội đảo sinh thái, cây dừa, nhà gỗ, đồng xu, thuyền buồm, Ngày/Đêm, Web Audio.
- [x] Thử nghiệm bộ 8 biểu cảm mượt mà, easter egg chóng mặt `@@` không trôi tọa độ SVG và lời thoại theo khung giờ (`Capa Onsen V2` — Antigravity).

## Giai đoạn 2 — Capa Island V2 Prototype & Handoff (Hiện tại)
- [x] Khám nghiệm source V1, xác định và sửa triệt để lỗi nhầm cột tuple `[sx, sy, y, r]` gây nghiêng lố `24°`.
- [x] Hợp nhất bộ **8+ biểu cảm mượt mà** vào kiến trúc WAAPI morph 2 pha của V1 (thêm `love`, `cool`, `shy`, `rich`, `dizzy` khi click nhanh, cộng phản ứng riêng khi click đồng xu / nhà gỗ trên đảo).
- [x] Thiết kế bố cục **dịch Capa sang phải trên Desktop** kèm bản mẫu **Form Đăng nhập / Tạo sổ mới Sổ Đảo Capa bên trái** (có tương tác hai chiều khi nhập Email / Mật khẩu / hover CTA và nút ẩn/hiện form để test).
- [x] Thiết lập bộ tài liệu phối hợp chung `docs/capa-island/` cho Antigravity & OpenAI Codex.

## Giai đoạn 3 — Tích hợp Production vào `Sổ Đảo Capa` (Đã hoàn thành)
- [x] Tách module `src/components/capa-island/*` theo chuẩn `ARCHITECTURE.md` (`capa-island.module.css`, `capa-island-config.ts`, `capa-island-stage.tsx`).
- [x] Tích hợp vào `WelcomeScreen` (`src/components/onboarding/welcome-screen.tsx`) với hỗ trợ song ngữ `VI / EN`, đồng bộ `data-theme` (`Đảo Sáng` / `Đảo Đêm`), chế độ nhẹ cho máy yếu 4–8 GB RAM và tương tác 2 chiều với form Auth thật.
- [ ] Tích hợp tùy chọn vào trang `404 Not Found`.
- [x] Viết unit tests (`vitest`) cho cấu hình biểu cảm, ID prefix, reduced-motion halo và bộ lời thoại song ngữ.

## Giai đoạn 4 — Mở rộng Hệ sinh thái Linh vật Tài chính (Tương lai)
- [ ] Chào người dùng theo khung giờ thực tế (Sáng / Trưa / Chiều / Tối / Khuya) và thời tiết trên đảo.
- [ ] Phản hồi sự kiện tài chính trực tiếp (nhận lương/thu nhập, ghi chi tiêu, đạt cột mốc Heo đất tiết kiệm, nhắc nhẹ khi sắp vượt ngân sách tuần).
- [ ] Micro-interactions nâng cao: Ngáp ngủ khi không tương tác lâu, hắt xì khi rê chuột sát mũi chữ `Y`, lặn xuống biển rồi trồi lên.
- [ ] Hòn đảo trên đầu phát triển theo chuỗi ngày ghi sổ (`streak`) và mở khóa vật phẩm trang trí đảo.
