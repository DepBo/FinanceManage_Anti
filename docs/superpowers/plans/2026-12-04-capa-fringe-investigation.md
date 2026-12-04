# Capa: nguyên nhân và phương án xử lý viền sáng

## Kết quả kiểm tra 2026-12-04

Đối chiếu PNG nguồn và atlas hiện dùng trên cùng nền tối/sáng, phóng 2×
bằng nearest-neighbor. Các pixel có alpha > 0 khớp hoàn toàn giữa nguồn và atlas.
CSS của sprite không có filter làm trắng; đang dùng image-rendering: pixelated.

Mẫu đo khung mở mắt, 288×288: đếm pixel sát vùng trong suốt, ba kênh RGB
đều > 140 và độ chênh kênh < 60. Đây là phép tìm ứng viên, không phải mask
xóa ảnh tự động hoặc kết luận mọi pixel ứng viên đều thừa.

| Model | Pixel rìa nhạt ứng viên | Có alpha bán trong suốt |
| --- | ---: | ---: |
| Vui vẻ | 0 | 0 |
| Vui nhẹ | 175 | 0 |
| Lo lắng | 196 | 0 |
| Sắp cạn ví | 223 | 0 |

Ví dụ Vui nhẹ tại (116,9): RGBA (194,175,158,255). Viền sáng đã bị
ghi vào RGB của pixel đục hoàn toàn. Suy luận: màu nền sáng còn lẫn trong
pixel rìa khi tạo/tách ảnh; chưa đủ bằng chứng khẳng định công đoạn cụ thể.
Chỉ tăng ngưỡng alpha không xử lý được các pixel này.

## Phương án ưu tiên

1. Tạo mask riêng cho vùng viền lỗi từng model; chỉ xét pixel ngoài rìa
   tiếp giáp vùng trong suốt, kể cả kẽ tay. Khoanh riêng mảng sáng còn sót.
   Khóa mắt, má, giọt mồ hôi, ví, hoa và dấu chuyển động khỏi mask sửa.
2. Khử màu nền sáng lẫn vào pixel rìa: phục hồi màu viền nâu theo vùng
   lân cận. Chỉ bỏ alpha đối với pixel rác được xác định nằm ngoài đường bao.
   Giữ vị trí, kích thước canvas, tỷ lệ và đường bao của nhân vật.
3. Dùng cùng mask/thay đổi thân cho mọi khung của một model để tránh nhấp
   nháy viền giữa các tư thế mắt. Kiểm tra riêng các tư thế Happy/đi ngang;
   không mặc định chúng bị lỗi giống ba model này.
4. Kiểm chứng trước/sau ở nền tối, kem và nền tương phản, kích cỡ 80/112/224.
   So sánh pixel trong vùng được bảo vệ; xem lại animation thật.
5. Đóng gói WebP lossless, đổi hash cache, chạy test/build, build lại chính
   thư mục đang chạy localhost trước khi khởi động server.

Không xóa mọi màu trắng, không co alpha/erode toàn ảnh, không thêm CSS blur,
drop-shadow hoặc filter để che lỗi. Việc đồng bộ độ đậm/độ dày viền giữa các
model vẫn là tùy chọn riêng trong plan, không gộp vào sửa viền sáng.

## Trạng thái

Đã sửa ảnh nguồn: dùng cùng mask cho bốn tư thế mắt từng model; Vui nhẹ sửa
380 pixel/khung, Lo lắng 331, Sắp cạn ví 390 pixel rìa và xóa 39 pixel nền
thừa ở kẽ tay. Kiểm tra pixel cho thấy mọi thay đổi chỉ nằm trong mask; không
đụng đến vệt sáng mắt, má, giọt mồ hôi hoặc các chi tiết bên trong. Cả 12 khung
của ba model không còn pixel rìa nhạt theo phép đo trên. Tám khung Vui vẻ/đi
ngang cũng không phát hiện cùng lỗi và được giữ nguyên. Mask lưu tại
assets/capa/edge-cleanup; ảnh đối chiếu cuối ở
C:/Users/Acer/.codex/visualizations/capa-fringe-fix/final-backgrounds.png.
Ảnh đối chiếu: C:/Users/Acer/.codex/visualizations/capa-fringe-audit/background-comparison.png
Số liệu: C:/Users/Acer/.codex/visualizations/capa-fringe-audit/report.json
