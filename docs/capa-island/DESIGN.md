# DESIGN — Ngôn Ngữ Thiết Kế & Bố Cục Capa Island V2

## 1. Bản sắc nhân vật & Môi trường (Bảo toàn từ V1)
- **Nhân vật chính:** Chú Capybara khổng lồ màu cam caramel (`#ffca84 → #ffac67 → #ee8046`), viền nâu chocolate bo tròn (`#542d20`), hai tai tròn cử động độc lập (`#earL`, `#earR`), mõm nâu ấm chữ `Y` đặc trưng và hai bàn chân (`#paws`) nhô lên khỏi mặt biển.
- **Hòn đảo sinh thái trên đầu (`#isle`):** Bãi cát vàng ấm, thảm cỏ xanh non, cây dừa nghiêng có 3 trái dừa (`#trunk` / `#palm`), căn nhà gỗ mái cam đỏ với lá cờ bay (`.flag`) và cửa sổ phát sáng ấm vào ban đêm (`.window`), bụi cây, hoa nhiệt đới và đồng xu vàng tài chính (`.coin`).
- **Môi trường Ngày & Đêm:**
  - **Ban ngày (`Đảo Sáng`):** Bầu trời xanh ngọc `#76d9fb → #fff6ce`, mặt trời tỏa sáng `#orb`, mây trôi 3 lớp, dãy đảo xa, thuyền buồm đung đưa và mặt biển xanh ngọc lấp lánh.
  - **Ban đêm (`Đảo Đêm` - `.night`):** Bầu trời hoàng hôn tím thẫm `#142350 → #535897 → #eca4a7`, mặt trăng dịu, 49 ngôi sao lấp lánh `#skyLights`, biển xanh thẫm `#166a8d → #082f58` và cửa sổ nhà gỗ sáng đèn vàng ấm `#fff8ad`.

## 2. Bố cục Lệch Phải cho Trang Đăng Nhập / Đăng Ký (V2 Layout)
Để tích hợp làm màn hình chào đón (`WelcomeScreen` — Đăng nhập / Tạo sổ mới) của **Sổ Đảo Capa**:

### Desktop (`min-width: 1024px`)
- ** Vùng Trái (`Auth Zone` — `left: clamp(28px, 6vw, 92px)`, `width: min(416px, 36vw)`):**
  - Đặt thẻ **Đăng nhập / Tạo sổ mới** theo chuẩn **Animal Island UI (AIU)**: nền giấy kem ấm `#FFFDF5` (`#2E261F` ở chế độ Đảo Đêm), viền `2px` nâu ấm, đổ bóng đáy `0 5px 0`, nút Google OAuth, ô Email, Mật khẩu và nút CTA chính (`#4E9F68` lá rừng cho Đăng nhập, `#F2B84B` mật ong cho Tạo sổ mới).
- **Vùng Phải (`Capa Stage` — `--stage-x: 68%`, `--w: min(104dvh, 66vw)`):**
  - Dịch tâm `#stage` từ `50%` sang `~68%` chiều ngang màn hình.
  - `#orb` (mặt trời / mặt trăng) đặt tinh tế ở vùng trời thoáng phía trên bên trái hòn đảo (`left: 43%–46%`, `top: 14%–18%`) để không bị thẻ Đăng nhập che khuất.
  - `#speech` (bong bóng lời thoại) neo phía trên bên trái hoặc đỉnh hòn đảo trong vùng thoáng giữa form và cây dừa, đảm bảo **không tràn mép phải màn hình** và **không đè lên form bên trái**.
  - Thuyền buồm `.boat` neo ở đường chân trời bên phải (`right: 3.5%`), tán lá tiền cảnh trái `.folL` hạ thấp nhẹ để tôn khung form mà không chắn thao tác click.
- **Chế độ Xem Thử trong Prototype V2:** Có nút bật/tắt nhanh **"Ẩn/Hiện Form Đăng nhập"** để kiểm thử cả bố cục Split Auth lẫn bố cục Full Stage.

### Tablet & Mobile (`max-width: 1023px`)
- Trên màn hình hẹp, form Đăng nhập nằm gọn ở nửa trên/giữa màn hình và Capa tự thu về trung tâm (`--stage-x: 50%`) lấp ló ở vùng biển phía dưới hoặc hiển thị độc lập không gây chật chội hay tràn ngang.

## 3. Bảng Biểu Cảm Mở Rộng (V2 — 8 Biểu cảm chính + Phản hồi ngữ cảnh)
Tất cả biểu cảm đều vẽ bằng **純 inline SVG vector** (không dùng emoji hệ thống) đặt trong hệ tọa độ mắt `(-24..24)` tại `#left (335, 474)`, `#right (665, 474)` và miệng `#mouth (500, 552)`:

| Mã | Tên hiển thị | Mắt (`#left` / `#right`) | Miệng (`#mouth`) | Má hồng & Hạt phụ trợ | Ngữ cảnh kích hoạt |
|---|---|---|---|---|---|
| `0` | **Bình yên (`idle`)** | Mắt hạt đậu nâu đen bóng + đốm sáng trắng; tự chớp mỗi `4.4s` | Miệng chữ `w` hiền lành | Má hồng dịu mặc định | Trạng thái nghỉ mặc định |
| `1` | **Thích thú (`chill`)** | Mắt nheo chữ `> <` vui vẻ | Miệng cười `w` mở rộng | Má hồng đậm `0.85` + nước bắn nhẹ | Click chu kỳ / Chào hỏi |
| `2` | **Cười tít (`laugh`)** | Mắt cong vầng trăng `^ ^` | Miệng cười hở răng trắng & lưỡi hồng | Má hồng `0.85` + sao lấp lánh | Click chu kỳ / Hover nút CTA |
| `3` | **Thương ví (`love`)** | Đôi mắt trái tim hồng đập nhịp nhàng (local `<animateTransform>`) | Miệng cười mỉm ngọt ngào | Má hồng `0.9` + tim hồng bay lên | Click chu kỳ / Đạt mục tiêu |
| `4` | **Bất ngờ (`surprised`)** | Mắt mở tròn to + chân mày nhướn cao | Miệng chữ `O` nhỏ ngạc nhiên | Nước bắn cao `1.35x` | Click chu kỳ / Sóng lớn |
| `5` | **Đại gia (`cool`)** | Kính râm nâu đen bóng loáng hạ nhẹ xuống mắt | Miệng nhếch mép tự tin | Đồng xu vàng lấp lánh | Click chu kỳ / Hover tạo sổ |
| `6` | **Ngại ngùng (`shy`)** | Mắt cụp cong mềm + lông mi hiền / che mắt | Miệng `w` nhỏ xíu | Má đỏ ửng `0.95`, nhún nhẹ xuống nước | Click chu kỳ / **Khi nhập Mật khẩu** |
| `7` | **Bỏ heo (`rich`)** | Mắt trái nháy cong `^`, mắt phải tròn long lanh | Cười lém lỉnh thè nhẹ lưỡi bên | Đồng xu vàng bật parabol khỏi đảo | Click chu kỳ / Click đồng xu trên đảo |
| `8` | **Chóng mặt (`dizzy`)** | Mắt xoắn ốc `@@` xoay mượt tại đúng hốc mắt | Miệng lượn sóng `~` | Vòng hào quang sao & xu xoay trên đỉnh đảo | **Click liên tục `>= 6` lần trong `2s`** |
| `9` | **Nháy mắt (`wink`)** | Mắt trái nháy nhẹ, mắt phải mở | Miệng cười `w` thân thiện | Má hồng ấm `0.45` | Rê chuột hover vào Capa |
