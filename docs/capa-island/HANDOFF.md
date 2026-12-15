# HANDOFF — Nhật Ký Phối Hợp Antigravity × OpenAI Codex

## 1. Phiên bản hiện tại
- **Baseline gốc (đã khóa & bảo toàn):** `Capa Island V1.0`
  - `C:\Users\Acer\Downloads\Capa-Island.html`
  - `docs/capa-island/prototypes/Capa-Island-v1-source.html`
- **Phiên bản hiện tại (Đã đóng gói Offline & Kiểm chứng):** `Capa Island V2.0-proto`
  - Source làm việc chung: `docs/capa-island/prototypes/Capa-Island-v2-source.html`
  - File demo độc lập (đã nhúng Nunito woff2 offline): `C:\Users\Acer\Downloads\Capa-Island-v2.html`

## 2. Các quyết định thiết kế đã được User duyệt
1. Giữ nguyên tạo hình nhân vật & bối cảnh **Capa Island V1** của Codex (Capybara cam caramel ngâm biển, đội hòn đảo có cây dừa, nhà gỗ, lá cờ, đồng xu vàng, thuyền buồm, mây trôi, chế độ Ngày/Đêm, âm thanh Web Audio).
2. **Sửa lỗi nghiêng quá lố khi click:** Khử lỗi xoay `13°` và `24°` ở mảng `patterns`, giữ chuyển động nhún nổi tự nhiên quanh đường mớn nước (`|r| <= 2.2°`, lún dọc theo trục `y`).
3. **Gộp bộ biểu cảm mượt của Antigravity vào cơ chế morph WAAPI của Codex:** Nâng từ 3 biểu cảm click lên **8 biểu cảm tương tác** (`chill`, `laugh`, `love`, `surprised`, `cool`, `shy`, `rich`, `dizzy` khi click nhanh 6+ lần/2s) + `idle` chớp mắt + `wink` khi hover + phản ứng khi click trực tiếp đồng xu/nhà gỗ trên đảo.
4. **Dịch Capa sang phải cho màn hình Auth:** Trên desktop (`>= 1024px`), nhích sân khấu Capa sang phải (`~68%`) để đặt form **Đăng nhập / Tạo sổ mới** ở bên trái, kèm phản ứng dễ thương khi user tương tác với form (đặc biệt nhắm mắt/ngại ngùng khi gõ mật khẩu).
5. **Chưa sửa code sản phẩm chính (`src/`):** Hoàn thiện prototype V2 + tài liệu bàn giao và báo cáo để User duyệt trước khi đưa vào `WelcomeScreen`.

## 3. Công việc đã hoàn thành
- **Codex:** Thiết kế & xây dựng `Capa Sun V3` và `Capa Island V1` baseline.
- **Antigravity:**
  - Đọc và phân tích toàn bộ source `Capa-Island-source.html`, `Capa-Island.html`, `Capa-Sun-v3.html` và 3 ảnh preview.
  - Xác định chính xác nguyên nhân lỗi nghiêng `24°` trong `patterns` (`[sx, sy, y, r]` bị đảo vị trí `y` và `r`) và quy tắc chống trôi tọa độ SVG cho biểu cảm động (`love`, `dizzy`).
  - Khảo sát `WelcomeScreen` trong `D:\FinanceManageAnti` và khởi tạo trọn bộ tài liệu `docs/capa-island/{README,DESIGN,ANIMATION,ARCHITECTURE,ROADMAP,HANDOFF}.md`.

- **Codex, 16/12/2026** — Hoàn thành [source V2](prototypes/Capa-Island-v2-source.html), rà soát sáu tài liệu, cập nhật [chuyển động](ANIMATION.md) và [kiến trúc](ARCHITECTURE.md). V1 và `src/` giữ nguyên.

## 4. Việc tiếp theo
- **Antigravity, 16/12/2026** — Đã nhúng khối `@font-face` Nunito woff2 offline từ V1 vào bản xuất `C:\Users\Acer\Downloads\Capa-Island-v2.html` (giữ nguyên marker `/*FONTS*/` trong `Capa-Island-v2-source.html`), kiểm tra toàn vẹn JS/CSS/HTML và xác nhận `src/` chưa bị thay đổi.
- **Chờ User duyệt V2** — Sau khi User mở thử `Capa-Island-v2.html` và chốt trải nghiệm, tiến hành Giai đoạn 3 (tách module `src/components/capa-island/*` và tích hợp vào `WelcomeScreen`).

## 5. Các vấn đề kỹ thuật cần lưu ý
- Không bao giờ gắn CSS `transform` trực tiếp lên thẻ SVG `<g transform="translate(...)">` (phải bọc thêm `<g>` con tại tâm cục bộ `(0, 0)`).
- Đo lại `getBoundingClientRect()` của vùng mặt Capa thông qua `ResizeObserver` khi chuyển đổi ẩn/hiện form bên trái hoặc thay đổi kích thước cửa sổ.
- Bong bóng lời thoại `#speech` khi Capa dịch sang phải cần đặt ở khoảng thoáng phía trên-trái hòn đảo (hoặc tự co giãn responsive) để không bị cắt ở mép phải màn hình 1366×768 / 1440×900 và không đè lên thẻ Đăng nhập bên trái.

## 6. Danh sách file đã tạo / thay đổi
| File | Trạng thái | Phụ trách |
|---|---|---|
| `docs/capa-island/README.md` | Đã tạo | Antigravity |
| `docs/capa-island/DESIGN.md` | Đã tạo | Antigravity |
| `docs/capa-island/ANIMATION.md` | Đã đối chiếu với V2 | Antigravity & Codex |
| `docs/capa-island/ARCHITECTURE.md` | Đã review phương án tích hợp | Antigravity & Codex |
| `docs/capa-island/ROADMAP.md` | Đã tạo | Antigravity |
| `docs/capa-island/HANDOFF.md` | Đã tạo (cập nhật chung) | Antigravity & Codex |
| `docs/capa-island/prototypes/Capa-Island-v1-source.html` | Bản sao bảo toàn V1 | Codex (tác giả) / Antigravity (lưu trữ) |
| `docs/capa-island/prototypes/Capa-Island-v2-source.html` | Hoàn tất & kiểm chứng 44/44 checks | Codex (`gpt-6.3-astra` High) & Antigravity |
| `C:\Users\Acer\Downloads\Capa-Island-v2.html` | Đã đóng gói Nunito woff2 offline | Antigravity & Codex |

## 7. Ghi chú triển khai của Codex

- Mở file HTML trực tiếp. Từ 1024px, tâm sân khấu ở 69%, thẻ rộng tối đa 410px. Nút **Ẩn biểu mẫu** đưa tâm về 50%. Màn hình hẹp xếp Capa và lời thoại phía trên form, thanh biểu cảm ở dưới. Trên màn hình thấp có thể cuộn dọc.
- Bấm Capa để đi lần lượt từ 1 đến 7. Sáu lần trong cửa sổ trượt 2 giây kích hoạt 8. Bấm tiếp khi đã chóng mặt sẽ kéo dài thời gian giữ mặt thay vì đóng mắt liên tục. Dock chọn thẳng 1–8. Trạng thái 0 nghỉ, 9 nháy mắt. Nhà và xu có vùng chạm và phím kích hoạt riêng.
- Mỗi lần đổi biểu cảm, WAAPI khép trong 125 ms, thay nhóm con, mở trong 255 ms. Khung định vị mắt và miệng bất biến. Kính có cầu nối riêng ở giữa, chạy cùng pha với hai tròng. Chỉ `#tilt` xoay thân. `#bob` nhún theo chiều dọc, tránh cộng hai góc.
- Bản mẫu dùng nhãn **Tạo sổ mới** và **Nhập lại mật khẩu** theo brief. Hai nút mắt hoạt động độc lập. Mật khẩu đang được nhập được ưu tiên hơn hover nút gửi. Google, quên mật khẩu và submit chỉ hiện lời thoại. Mã demo không đọc giá trị ô nhập, không lưu và không gửi dữ liệu. Không nhập mật khẩu thật để thử.
- Khi chuyển sang Next.js, giữ nguyên logic xác thực, kiểm tra độ mạnh và thông báo lỗi của form sản phẩm. Để Capa nhận tên sự kiện qua ref. Chi tiết về SSR, phạm vi ID và cleanup nằm ở mục 3 của `ARCHITECTURE.md`.

## 8. Kết quả kiểm tra source ngày 16/12/2026

| Hạng mục | Kết quả |
|---|---|
| Tĩnh | Node phân tích được JavaScript, PostCSS đọc được stylesheet, thẻ HTML/SVG cân bằng, 58 ID tĩnh duy nhất, tham chiếu nội bộ hợp lệ. Marker font xuất hiện đúng một lần. |
| Bố cục | Đo 15 kích thước × 2 bố cục × 2 bộ font trong Chrome 158 headless. Có 1280×720, 1366×768, 1440×900, 1920×1080 và 390×844. Không phát hiện va chạm giữa form, lời thoại và các vùng chính tại thời điểm đo. Thử Nunito bằng bản tạm riêng, không xuất vào Downloads. |
| Tương tác | 44 kiểm tra qua chuột và trạng thái DOM đạt. Kiểm tra thêm Tab, Enter, cảm ứng giả lập 390×844, chớp mắt 195 ms sau khoảng 4,4 giây và chuyển tab lúc chóng mặt. Khi ẩn, rAF dừng, SMIL và WAAPI tạm dừng. Khi quay lại, biểu cảm tiếp tục rồi về 0. |
| Góc và tọa độ | Lấy mẫu khi đưa chuột ra biên. Đo được khoảng −2,2° ở `love` và từ −2,8° đến +2,8° ở `dizzy`. Độ lệch tâm giữa nhóm chuyển động và nhóm mắt là 0 px ở các khung đã đo. Sau khi đổi bố cục và đặt con trỏ ở tâm mắt, lò xo về 0 và rAF tự ngắt. |
| Hiệu năng | Tại 1366×768, tần số callback rAF xấp xỉ 60 Hz ở ba mẫu nghỉ, `love`, `dizzy` dài 1,56–2,4 giây. Khoảng cách khung lớn nhất 16,8 ms. Đây là số đo headless, chưa đo FPS hiển thị trên thiết bị thật. |
| Ngoại tuyến | Không có yêu cầu HTTP(S) trong các phiên thử. Đã xác nhận AudioContext hoạt động sau khi bật loa. Cần nghe thử âm sắc trên thiết bị thật. |


## Đo hiệu năng V2 ngày 16/12/2026

Chrome headless, kết xuất phần mềm, 1366×768, bản nguồn chưa nhúng Nunito. So sánh với bản Git trước chỉnh sửa. Giả lập thông tin phần cứng qua navigator, không giới hạn RAM hoặc tốc độ CPU. Chế độ nhẹ bật khi hardwareConcurrency ≤ 4 hoặc deviceMemory ≤ 4.

| Chỉ số | Gốc | V2 thường | V2 nhẹ |
|---|---:|---:|---:|
| Sao động ban ngày / đêm | 0 / 49 | 0 / 25 | 0 / 13 |
| Gợn sóng động / ánh nước động | 44 / 16 | 22 / 8 | 11 / 4 |
| Tổng phần tử CSS lặp vô hạn ngày / đêm | 69 / 118 | 39 / 64 | 24 / 37 |
| Tính lại style / layout khi gọi visit() 30 lần liên tiếp | 360 / 128 | 30 / 30 | 30 / 30 |
| Khoảng rAF lớn nhất ngày / đêm (ms) | 16,8 / 16,8 | 16,8 / 16,8 | 16,8 / 16,8 |

Mỗi chế độ lấy 120 khoảng rAF khi nghỉ sau 750 ms ổn định. Không mẫu nào vượt 25 ms. Đếm bằng document.getAnimations() với trạng thái running và iterations vô hạn, không tính SMIL. Đo style và layout qua chênh lệch bộ đếm CDP Performance trong cùng một lượt JS. Chưa đo FPS hiển thị, RAM hay GPU trên máy thật.

- Bản gốc đã tắt twinkle ban ngày. Giữ vị trí và mật độ 109 chi tiết, dùng chung hình SVG bốn cánh và chỉ chạy một phần. Giữ bóng tĩnh của mặt trời và mặt trăng. Dùng màu SVG ban đêm tính sẵn cho núi và lá, box-shadow cho lời thoại và đổi màu cửa sổ khi bấm nhà.
- Đọc trạng thái chuyển động trước khi cập nhật, thay thế hiệu ứng cũ, gom scroll và resize theo khung. Giới hạn 16 nốt đồng thời, ngắt kết nối khi kết thúc. Hủy hạt cũ khi đổi hiệu ứng. Chế độ nhẹ tối đa 12 hạt mỗi lượt so với 18 ban đầu.
- Node và PostCSS đọc được JS và CSS. Thẻ HTML/SVG cân bằng, 58 ID duy nhất. Giữ nguyên dòng 2 và h1. Đã thử lần lượt pose 0–9, đăng nhập và tạo sổ, ẩn và hiện form tại 1366×768 và 390×844, không tràn ngang trang.
- Sau 50 sự kiện bấm nhà liên tiếp ở chế độ nhẹ, ghi nhận 16 nốt và 12 hạt, sau 1,7 giây cả hai về 0. Giả lập visibilitychange khi chóng mặt cho 0 animation đang chạy, SMIL và âm thanh tạm dừng rồi tiếp tục khi hiện lại. Với reduced motion, pose 4 xuất hiện ngay, không hạt hay animation.
