# ARCHITECTURE — Phương Án Tích Hợp Capa Island V2 Vào Website `Sổ Đảo Capa`

## 1. Đề Xuất Vị Trí Tích Hợp Trên Website (`D:\FinanceManageAnti`)

Qua khảo sát kiến trúc thực tế của `D:\FinanceManageAnti` (Next.js `15.5.29` App Router, React 19, Tailwind CSS v4):

1. **Vị trí số 1 (Chính thức & Giá trị cao nhất): Màn hình Đăng nhập / Đăng ký (`WelcomeScreen`)**
   - Hiện tại `src/components/onboarding/welcome-screen.tsx` chỉ là một thẻ form đơn giản nằm giữa nền trơn (`max-w-md`).
   - Nâng cấp `WelcomeScreen` thành sân khấu **Capa Island V2 Split Layout**:
     - **Bên trái:** Thẻ `WelcomeScreen` (Đăng nhập / Tạo sổ mới / Quên mật khẩu / Google OAuth) giữ nguyên 100% logic xác thực Supabase & kiểm tra mật khẩu mạnh hiện có.
     - **Bên phải:** Linh vật **Capa Island V2** sống động ngâm biển nhiệt đới, tự đồng bộ chế độ **Đảo Sáng / Đảo Đêm** (`data-theme="dark"`) và ngôn ngữ **VI / EN** (`useIslandApp().locale`).
     - **Tương tác hai chiều giữa Form & Capa:**
       - Focus ô **Email**: Capa mỉm cười chăm chú nhìn sang trái (`"Chào mừng bạn về đảo! Nhập email mở sổ nha!"`).
       - Focus ô **Mật khẩu**: Capa chuyển sang biểu cảm **Ngại ngùng / Nhắm mắt (`shy`)** (`"Suỵt! Capa nhắm mắt lại rồi, bạn yên tâm nhập mật khẩu nhé!"`).
       - Chuyển sang tab **Tạo sổ mới** hoặc hover nút Submit: Capa hào hứng cười tít (`laugh` / `cool`).
       - Đăng nhập sai / lỗi mạng: Capa bất ngờ nhẹ (`surprised`) an ủi người dùng thử lại.
2. **Vị trí số 2 (Tùy chọn mở rộng gọn nhẹ):**
   - Trang `404 Not Found` (`src/app/not-found.tsx`) với chế độ căn giữa (`layout="center"`) kèm câu thoại `"Ủa, bạn bơi lạc ra đảo hoang rồi! Quay về Sổ tuần cùng Capa nha!"`.
3. **Không nhúng đè vào Workspace 5 tab chính (`IslandShell`):**
   - Bên trong ứng dụng sau đăng nhập đã có **Persistent Side Rails** (`QuickPresetsBar` bên trái, `IslandCompanionRail` + `SavingsSummaryCard` bên phải), **Pixel Capa Mascot** ở góc dưới và **Capa Cursor V3**. Giữ nguyên sự gọn nhẹ, tốc độ chuyển tab tức thì (`0ms`) cho khu vực ghi chép hàng ngày.

---

## 2. Kiến Trúc Component & Imperative Hooks (Zero Frame Re-render)

Khi chuyển từ prototype HTML sang Next.js, áp dụng nguyên tắc **Imperative DOM/SVG Animation** (tương tự `capa-cursor-engine.ts` và `capa-engine.ts` đang chạy rất mượt trong dự án):

```text
src/components/capa-island/
├── capa-island-stage.tsx          # Layout wrapper (split-auth vs center, đồng bộ theme & i18n)
├── capa-island-scene-svg.tsx      # React.memo SVG nhân vật (#float, #tilt, #bob, #body, #isle, #move, #paws, #spray)
├── capa-island-backdrop.tsx       # Bầu trời, sao/sóng deterministic PRNG, đảo xa, mây, thuyền buồm
├── capa-speech-bubble.tsx         # Bong bóng hội thoại accessible (role="status", aria-live="polite")
├── hooks/
│   ├── use-capa-pointer-spring.ts # rAF lò xo giảm chấn tới hạn, ghi thẳng style.transform qua ref
│   ├── use-capa-expression.ts     # WAAPI 2-phase morph, auto-blink, rapid-click dizzy, imperative API
│   └── use-capa-audio.ts          # Web Audio API synthesizer (lazy init khi user bật loa)
└── config/
    ├── expressions.ts             # 10 trạng thái gồm idle, 8 phản ứng và wink
    ├── animations.ts              # Hằng số lò xo & bảng keyframe squash-stretch đã khử lỗi nghiêng
    └── dialogues.ts               # Bộ lời thoại song ngữ VI / EN theo biểu cảm, thời gian & trạng thái form
```

### Cam kết hiệu năng & Tương thích hệ thống
- **Không dùng React `useState` cho tọa độ chuột hay từng frame animation:** `CapaIslandSceneSvg` được bọc `React.memo` để không re-render khi user gõ từng ký tự Email/Mật khẩu ở form bên trái.
- **Giao tiếp Form → Capa qua Imperative Handle (`CapaIslandControllerRef`):** `WelcomeScreen` chỉ gọi `capaRef.current?.react("shy", "passwordFocus")` khi `onFocus` / `onBlur` / `onSubmit`, hoàn toàn tách biệt khỏi state gõ phím.
- **Tương thích Capa Cursor V3** — Kiểm tra cả vùng Capa, nhà và xu khi tích hợp. Giữ đường vào bằng phím Enter và Space, cho phép dùng cảm ứng. Thanh thử `#dock` và nút đổi bố cục dành riêng cho prototype.
- **Vòng đời** — Khi cleanup, hủy rAF, timer, listener, observer và animation thuộc riêng instance, vô hiệu hóa callback cũ và đóng `AudioContext`. Kiểm thử chu trình mount → cleanup → mount trong Strict Mode.

## 3. Ghi chú review của Codex cho lần tích hợp sau duyệt

1. Giữ một bản `WelcomeScreen` ở mọi breakpoint để tránh mất focus hoặc mất nội dung khi đổi kích thước. Giữ nguyên luồng quên mật khẩu, Google OAuth, kiểm tra độ mạnh, thông báo lỗi và `onAuthenticated`. Prototype chỉ mô phỏng các thao tác này.
2. Chỉ truyền tên sự kiện như `passwordFocus`, `reveal`, `blur` hoặc `submitError` qua ref. Không truyền nội dung input, lỗi thô hoặc thông tin phiên vào lời thoại. Lúc nhập mật khẩu, ưu tiên nhắm mắt hơn hover trang trí. Luôn để form tự hiển thị lỗi, kể cả khi sân khấu chưa tải.
3. Dùng component client nhỏ cho hành vi. Render cảnh tĩnh với cùng seed trên server và client. Chọn lời chào theo giờ địa phương sau khi mount để tránh chênh lệch giờ lúc hydration. Dùng locale và theme hiện có của ứng dụng.
4. Dùng `useId()` làm tiền tố cho các ID SVG được tham chiếu bởi `href` và `url(#…)`. Giới hạn truy vấn theo ref gốc. Chọn một chủ sở hữu cho mỗi nhóm mắt và miệng. Có thể render sẵn các vector bằng JSX rồi đổi nhóm hiển thị lúc khép mắt, tránh để React và WAAPI cùng thay đổi cây con.
5. Trước khi duyệt production, thử gõ trên thiết bị có bàn phím ảo, chuyển theme, tab nền, đăng nhập lỗi, điều hướng ra khỏi màn hình và quay lại. Đo thời gian khung hình riêng cho lúc nghỉ và lúc nhiều hạt. Kết quả của HTML độc lập chưa phản ánh chi phí khi chạy chung với ứng dụng.
