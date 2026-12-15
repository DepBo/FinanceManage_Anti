# Capa Island — Hòn Đảo Biết Nói (`Sổ Đảo Capa`)

Tài liệu kỹ thuật & thiết kế dùng chung giữa **Antigravity** và **OpenAI Codex** cho linh vật tương tác **Capa Island** của website **Sổ Đảo Capa**.

## 1. Tổng quan & Nguồn gốc
- **Ý tưởng gốc:** Nghiên cứu cơ chế vật lý nhìn theo chuột, đổi biểu cảm đàn hồi và phản hồi click từ nhân vật mặt trời trên `https://theieltsdictionary.com/` (chỉ học cảm giác chuyển động, **tuyệt đối không dùng lại mặt trời hay giao diện web tham khảo**).
- **Quá trình tiến hóa:**
  1. `Capa Sun V3` (Codex): Prototype nghiên cứu lò xo giảm chấn tới hạn (critically damped spring) và morph biểu cảm WAAPI.
  2. `Capa Onsen V2` (Antigravity): Prototype nghiên cứu bộ **8 biểu cảm tài chính mượt mà**, easter egg click liên tục (`Chóng mặt 🌀`), hiệu ứng hạt cục bộ không trôi tọa độ SVG và tương tác theo nút CTA.
  3. `Capa Island V1` (Codex — **Baseline Concept đã duyệt**): Chú capybara khổng lồ màu cam caramel ngâm mình giữa đại dương nhiệt đới, đội hòn đảo sinh thái thu nhỏ (cây dừa, nhà gỗ, lá cờ, hoa, bụi cỏ, đồng xu vàng), thuyền buồm, mây trôi, chế độ Ngày/Đêm và âm thanh Web Audio API.
  4. `Capa Island V2` (Collab **Codex GPT-6.3 Astra High × Antigravity**): Gộp trọn vẹn thế mạnh của hai bên — giữ nguyên bối cảnh đại dương/đảo/âm thanh/ngày-đêm của V1, **sửa triệt để lỗi nghiêng lố `24°` khi click**, nâng cấp từ **3 lên 8+ biểu cảm mượt mà** (kèm phản ứng với ô nhập Email/Mật khẩu), và **dịch chuyển Capa sang phải trên desktop** để nhường không gian bên trái cho form Đăng nhập / Đăng ký.

## 2. Cấu trúc thư mục tài liệu
```text
docs/capa-island/
├── README.md          # Tổng quan, quy ước bảo toàn V1 & hướng dẫn build demo
├── DESIGN.md          # Ngôn ngữ hình ảnh, bảng biểu cảm V2 & bố cục lệch phải cho Auth
├── ANIMATION.md       # Cơ chế lò xo, WAAPI morph, phân tích & fix lỗi nghiêng V1
├── ARCHITECTURE.md    # Phương án tách React Component / Hook tích hợp vào Next.js 15
├── ROADMAP.md         # Lộ trình phát triển V1 → V2 → Production → Hệ sinh thái tài chính
├── HANDOFF.md         # Nhật ký bàn giao, trạng thái file & checklist review giữa 2 AI
└── prototypes/
    ├── Capa-Island-v1-source.html  # Bản gốc V1 bảo toàn (không chỉnh sửa)
    └── Capa-Island-v2-source.html  # Bản nâng cấp V2 (trước khi nhúng font offline)
```

## 3. Bảo toàn Baseline & Xuất bản Demo Offline
- Bản gốc `C:\Users\Acer\Downloads\Capa-Island.html` và `prototypes/Capa-Island-v1-source.html` được **giữ nguyên 100%** làm chuẩn tham chiếu.
- Mọi cải tiến prototype thực hiện trên `prototypes/Capa-Island-v2-source.html` (giữ token `/*FONTS*/` ở đầu thẻ `<style>` để file gọn nhẹ ~35–45 KB khi hai AI đọc/sửa).
- Khi xuất file trải nghiệm độc lập 100% offline (`C:\Users\Acer\Downloads\Capa-Island-v2.html`), thay `/*FONTS*/` bằng khối `@font-face` Nunito woff2 nhúng sẵn từ `Capa-Island.html`.
