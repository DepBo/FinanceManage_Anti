# ANIMATION — Phân Tích Chuyển Động & Sửa Lỗi Kỹ Thuật V1 → V2

## 1. Đánh giá Kiến trúc Animation của Capa Island V1

### Ưu điểm xuất sắc cần bảo toàn
1. **Lò xo giảm chấn tới hạn (Critically Damped Spring — `follow` & `aim`):**
   - Nghiệm giải tích chính xác `m.x = m.to + (dist + q * dt) * exp(-k * dt)` giúp chuyển động nhìn theo chuột không bị vọt lố (overshoot) giả tạo và không phụ thuộc tần số quét màn hình (`60Hz` / `120Hz` / `144Hz`).
   - Tách hệ số lò xo khuôn mặt (`k = 19`, biên độ `±39px` ngang, `±24px` dọc) nhanh hơn độ nghiêng cơ thể (`k = 11`, biên độ `±2.2°`) tạo cảm giác khối lượng và chiều sâu 2.5D rất tự nhiên.
   - Tự ngắt `requestAnimationFrame` ngay khi `|x - to| + |v| <= 0.002` trên cả ba trục. Mây, sóng, lá và chớp mắt vẫn có chi phí riêng khi trang đang hiển thị.
2. **Chuyển tiếp biểu cảm 2 pha bằng WAAPI (`express` & `squash`):**
   - Pha đóng (`125ms`, `cubic-bezier(.53,.03,.89,.48)`): thu mắt `scaleY(0.1)` và miệng `scale(0.5)` kèm `opacity: 0`.
   - Đổi `innerHTML` đúng thời điểm mắt khép kín (có biến đếm `seq === transition` chống race-condition khi click nhanh).
   - Pha mở (`255ms`, `cubic-bezier(.2,.68,.36,1)`): bung trở lại với overshoot nhẹ (`1.06` ở mắt, `1.07` ở miệng), hòa quyện cùng má hồng (`460ms`).
3. **Chuyển động thứ cấp & Hạt SVG (`splash`):**
   - Nước bắn parabol đối xứng hai bên má, đồng xu nảy parabol từ đảo, cây dừa `#trunk` và hai tai `#earL`/`#earR` rung theo quán tính, âm thanh Web Audio nhẹ nhàng không cần tải file ngoài.

---

## 2. Phân Tích Nguyên Nhân Gốc Rễ Hạn Chế ở V1 & Cách Khắc Phục ở V2

### Lỗi 1 (Nghiêm trọng): Click vào Capa bị nghiêng quá lố (`13°` đến `24°`)
- **Triệu chứng:** Khi người dùng click vào Capa (đặc biệt ở phản ứng 1 và 3), toàn bộ đầu và hòn đảo của Capa nghiêng hẳn sang phải tới `24°` như sắp lật chìm xuống biển.
- **Nguyên nhân gốc rễ trong `Capa-Island-source.html` (dòng 210–220):**
  - Hàm `bounce(n)` đọc mảng `patterns` theo thứ tự tuple `[sx, sy, y, r]` và gán `translateY(${y}px) rotate(${r}deg) scale(${sx}, ${sy})`.
  - Khi chuyển từ `Capa-Sun-v3.html` sang `Capa-Island-source.html`, thông số nhún dọc `y` (`+13px` và `+24px`) bị đặt nhầm sang phần tử thứ 4 (`r` — góc xoay `deg`):
    ```js
    // V1 (LỖI: y=0, r=13deg và y=0, r=24deg!)
    [[1.04, .92, 0, 13], ...]
    [[1.035, .89, 0, 24], ...]
    ```
  - Ngoài ra, khi người dùng click liên tiếp lúc animation trước chưa kết thúc, `getComputedStyle(bodyMotion).transform` chụp lại ma trận đang xoay dở khiến cảm giác lệch càng rõ hơn.
- **Giải pháp chuẩn trong V2:**
  - V2 bỏ hẳn cột góc của `patterns`. `#bob` chỉ nhún theo Y và co giãn, với độ lún 10 đơn vị SVG khi ngại, 20 khi bất ngờ và 13 ở các phản ứng khác. Tỷ lệ hiển thị phụ thuộc vào chiều rộng sân khấu.
  - Chỉ `#tilt` xoay quanh tâm nổi `500 668`. Giới hạn đầu ra của lò xo ở ±2,2°. Khi chóng mặt, WAAPI thay thế góc này và lắc đến ±2,8°. Nếu bị ngắt, `settle()` đọc góc hiện tại, giới hạn lại, xóa vận tốc góc và trả quyền điều khiển cho lò xo. Khi con trỏ rời trang, góc đích về 0°.
  - `wiggle()` lấy ma trận tại khung hiện hành trước khi hủy chuyển động cũ và luôn kết thúc ở `none`. Xử lý riêng thứ tự đổi mặt bằng `transition` để callback đóng mắt cũ không thể ghi đè biểu cảm mới.

### Lỗi 2: Xung đột hệ tọa độ SVG khi làm biểu cảm động (`@@` xoay, tim đập)
- **Bài học kỹ thuật:** Trong SVG, nếu áp dụng CSS `@keyframes transform` trực tiếp lên thẻ `<g transform="translate(x y)">`, trình duyệt sẽ ghi đè thuộc tính `transform` của SVG và kéo phần tử bay về gốc `(0, 0)`.
- **Quy tắc bắt buộc trong V2:**
  - Mọi lớp định vị (`#left`, `#right`, `#mouth`, hạt sao/tim/xu) phải đặt ở thẻ `<g transform="translate(...)">` tĩnh bên ngoài.
  - Mọi chuyển động xoay vòng (`@@` ở trạng thái `dizzy`), nhịp đập (`love`), hay quỹ đạo vòng sao 3D đều chạy trên thẻ `<g>` con bên trong quanh tâm cục bộ `(0, 0)` bằng SVG `<animateTransform>` / `<animateMotion>` hoặc WAAPI cục bộ.

### Lỗi 3: Sai lệch tâm nhìn chuột (`box`) khi đổi bố cục hoặc cuộn/resize
- **Vấn đề:** Ở V1, `box = sun.getBoundingClientRect()` chỉ đo lúc tải trang và khi `window.resize`, đồng thời trục dọc chia cho `box.width` thay vì `box.height`. Khi bật/tắt panel bên trái hoặc đổi layout Split/Center, tâm mắt có thể lệch nhẹ.
- V2 dùng `ResizeObserver` trên `#stage`, đo lại sau cuộn, resize và khi WAAPI chuyển bố cục kết thúc. `aim()` tính lại đích ngay cả khi con trỏ đứng yên. Tâm trung tính là `(0.5 × width, 474 / 800 × height)` tính từ góc trên trái của sân khấu.

### Lỗi 4: Tiết kiệm tài nguyên khi ẩn tab (`document.hidden`)
- Khi trang bị ẩn, `visibilitychange` dừng timer chớp mắt, lưu thời gian giữ biểu cảm còn lại, hủy rAF và xóa lịch sử chạm. CSS, WAAPI, SVG SMIL và Web Audio có cơ chế tạm dừng riêng. Khi trở lại, đo lại sân khấu và tiếp tục phần còn lại của biểu cảm.
- Khi bật `prefers-reduced-motion`, đổi mặt ngay, bỏ hạt và lò xo, vẽ tĩnh sáu vật trên elip. Âm thanh vẫn do nút loa kiểm soát.
