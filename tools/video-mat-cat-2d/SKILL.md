---
name: video-mat-cat-2d
description: Dùng khi làm video ngắn kiểu "tự chế" minh họa 2D mặt cắt (vấn đề → giải pháp, nhân vật Tèo làm từng bước) từ một ý tưởng, dựng MP4 bằng khuôn có sẵn, ghép giọng VieNeu và đưa vào Reel Studio chờ duyệt.
---

# Video mặt cắt 2D "Tèo Tự Chế"

Kiểu video: minh họa 2D phẳng có đổ bóng, nhìn ngang mặt cắt (thấy được bên trong đất, thùng, hầm). Lời đọc theo vòng **"Nhưng… / nên…"**. Mỗi câu có một thứ mọc ra trên hình, đúng lúc đọc tới từ khóa. Phụ đề 1–3 chữ, từ khóa đổi màu. Chỉ có hiệu ứng âm thanh và lời đọc, không có nhạc nền. Khung 1080×1920, 50–70 giây.

Toàn bộ khuôn nằm trong thư mục skill này:
- `engine/engine.js`: thư viện hình, nhân vật, camera, phụ đề
- `render.mjs`: dựng MP4, khớp giọng, tổng hợp âm thanh
- `HUONG-DAN.md`: cú pháp kịch bản và danh sách hình (đọc trước khi viết kịch bản)
- `kich-ban-mau/`: 3 kịch bản mẫu (lọc nước, bếp Hoàng Cầm, vườn ao chuồng). Mở một bản để làm theo cách chia cảnh và camera.
- `tao-giong.py`: script người dùng chạy trên máy họ để tạo giọng VieNeu-TTS

## Quy trình

1. **Chuẩn bị khuôn.** Chép cả thư mục skill vào thư mục làm việc, rồi `npm install`. Cần `ffmpeg` và Chrome/Chromium; nếu đường dẫn khác `/usr/bin/google-chrome` hoặc `/usr/bin/chromium` thì sửa biến `exe` trong `render.mjs`.
2. **Tìm kiến thức.** Tra web, ưu tiên nguồn chính thống: tài liệu kỹ thuật, FAO, cơ quan nhà nước. Lấy con số thật (kích thước, thời gian). Ghi lại nguồn để báo người dùng. Điều gì có giới hạn an toàn thì đưa vào lời đọc.
3. **Viết kịch bản** `kich-ban/<ten>.json`, 13–15 câu:
   - Câu 1 là giải pháp ngây thơ nhất. Các câu sau mở bằng "Nhưng…" hoặc "nên/vậy…". Có 1–2 chi tiết hài. Câu cuối "Chúc mừng, bạn đã có…". `meta.endCard` là câu hỏi mời bình luận.
   - **Câu nào nhân vật Tèo cũng phải làm việc** đúng với lời đọc, đừng chỉ đứng chỉ tay. Dùng `pose` động (dig, stir, fan, cough, carry, tuck, chop, hammer, scatter, pour, eat, wipe, yoke, happy) và `tool` phù hợp. Cho Tèo đi lại bằng tween `x`.
   - Vật xuất hiện bằng `"at": "@từ khóa"`. Từ khóa tô màu bằng `*đỏ*`, `^vàng^`, `~xanh~`.
   - Thiếu hình thì viết thêm hàm `D.ten = (ctx, o, t, p) => {}` vào `engine.js`: vẽ quanh gốc giữa-đáy, đi lên là y âm, có đổ bóng và viền như các hình sẵn có.
4. **Duyệt ảnh tĩnh trước.** `node render.mjs kich-ban/<ten>.json --stills 0.1`, đọc `tmp/<ten>/timeline.json`, xuất một ảnh ở khoảng 75% mỗi câu rồi ghép lại để xem. Sửa chỗ chữ bị cắt, vật che nhau, camera lệch, rồi mới dựng cả video.
5. **Bản nháp** (chưa có giọng): `node render.mjs kich-ban/<ten>.json`. Gửi MP4 kèm file lời đọc `kich-ban/<ten>.loi-doc.txt` (bỏ ký hiệu `* ^ ~`, mỗi câu một dòng).
6. **Giọng đọc.** Người dùng tạo giọng VieNeu trên máy họ (ứng dụng VieNeu, hoặc `tao-giong.py`, có `--nano` cho máy yếu) rồi gửi .wav. Dựng bản cuối: `node render.mjs kich-ban/<ten>.json --voice giong.wav --out out/<ten>-co-giong.mp4`. Kiểm tra log: số câu tách ra phải đúng số câu trong kịch bản. Sai thì chỉnh `--silence-db` / `--silence-min`, hoặc ghi tay file `<ten>.timing.json`.
7. **Đưa vào Reel Studio** khi người dùng muốn:
   - Đưa MP4 lên Google Drive của người dùng và lấy link chia sẻ. Nếu không làm được, nhờ người dùng tải lên rồi gửi link.
   - Gọi chức năng tải video dựng sẵn lên Reel Studio (`upload_finished_video`) với `topic_id` của nhóm người dùng chọn, `mp4_url`, tiêu đề, caption, hashtag, bình luận ghim. Có ý tưởng trong kế hoạch 30 ngày thì gắn `plan_item_id`.
   - Báo người dùng các cảnh báo trả về. Chỉ duyệt hoặc hẹn giờ đăng khi người dùng đồng ý.

## Giữ nguyên tắc

- Nhân vật là **Tèo** của kênh: mũ lưỡi trai đỏ chữ T, kính tròn, ria mép, quần yếm xanh. Không vẽ lại hay vẽ "gần giống" nhân vật, tên, câu thoại đặc trưng của kênh khác.
- Kiến thức phải đúng và kiểm chứng được. Sai kỹ thuật là mất uy tín cả series.
- Video 50–70 giây, không quá 90 giây.
- Mặc định không có nhạc nền. Chỉ thêm `--music` khi người dùng đưa nhạc.
