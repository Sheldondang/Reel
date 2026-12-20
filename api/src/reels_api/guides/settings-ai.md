<!-- screen: settings-ai -->
# Hướng dẫn: AI viết kịch bản bằng máy của thành viên

Mục **AI viết kịch bản** ở **Cài đặt › AI và nguồn tư liệu** chọn AI viết cho cả nhóm. Ngoài các nhà cung cấp dùng API key, có hai lựa chọn **không cần API key**: AI chạy trên máy tính của một thành viên, bằng tài khoản đã đăng nhập trên máy đó.

## Hai lựa chọn chạy trên máy
- **Claude trên máy (Claude Code):** máy có Claude Code đã đăng nhập gói Claude. Model: để trống là `sonnet` (hoặc `opus`, `haiku`).
- **Gemini trên máy (Gemini CLI):** máy có Gemini CLI đã đăng nhập bằng **tài khoản Google** (chọn "Login with Google", không dùng API key). Model: để trống là `auto` (hoặc `pro`, `flash`, `flash-lite`).

Chọn xong ở ô **Đang dùng để viết kịch bản**, mọi việc viết bằng AI của app (kịch bản, làm lại video mẫu, Mặt cắt 2D, lời Build PC…) đều gửi sang máy đó.

## Bật máy
1. Mở **Cài đặt › Máy render**, thêm máy và chép lệnh chạy (như máy render).
2. Thêm vào cuối lệnh: `--claude` cho Claude, `--gemini` cho Gemini. Máy chỉ viết, không render thì thêm `--no-render`. Một máy chạy được cả `--claude --gemini`.
3. Để cửa sổ lệnh mở. Ở **Cài đặt › Máy render**, máy hiện **Đang chạy Claude** hoặc **Đang chạy Gemini**.
4. Quay lại thẻ của nhà cung cấp ở trang này, bấm **Kiểm tra kết nối**: app báo có máy sẵn sàng viết, kèm tên máy.

## Cần biết
- Máy phải bật khi bấm AI viết. Không có máy nào đang chạy đúng loại (Claude hoặc Gemini) thì nút báo lỗi ngay, kèm lệnh cần chạy.
- Một lần viết chờ tối đa 10 phút. Máy tắt giữa chừng thì việc viết báo lỗi, bấm lại sau.
- AI trên máy chưa xem được ảnh: **chọn clip bằng AI** cần nhà cung cấp khác.
- Cả nhóm viết bằng hạn mức của tài khoản trên máy đó (gói Claude, hoặc hạn mức của tài khoản Google với Gemini).
- AI trên máy chỉ viết chữ: nó không đọc file, không chạy lệnh, không lên mạng trên máy đó.
