# Cảnh Tính năng nhận clip ngắn

**Quyết định.** SPEC Review nhanh 1.2 (mục 2.1): ô ảnh của một tính năng nhận thêm **clip ngắn** (MP4/MOV/WebM, tối đa 50 MB). Người dùng chọn đoạn
bắt đầu và độ dài **2–4 giây**; server cắt đúng đoạn đó bằng `clips.cut_part` (mã hoá lại H.264, **bỏ tiếng**, cạnh ngắn tối thiểu như clip cảnh) và giữ
cùng chỗ với ảnh trong `videos.sansale["photos"]` với `kind: "video"` và `seconds`. Cảnh dùng nó qua `photo_media` như một ảnh, nên cảnh báo
"tính năng chưa có ảnh/clip" và việc chặn render coi clip là đủ.
- **Endpoint** `POST /api/sansale/{id}/clips` (file, `start`, `seconds`), cùng cách lưu như ảnh; cùng file và cùng đoạn thì trả lại clip đã có.
- **Render**: `copy_own_photos` chép clip vào `public/`; props của tính năng có `video: true` và `videoSeconds`; `OwnFeatureScene` phát bằng `OffthreadVideo`
  (tắt tiếng) trong `Loop` đúng `videoSeconds`, nên cảnh dài hơn clip thì clip lặp. Giọng và nhạc vẫn là của video.
- **Chỉ cảnh Tính năng**: cảnh Sản phẩm chỉ nhận ảnh (422 "chỉ nhận ảnh"); MCP "Xem ảnh của cảnh" báo cảnh dùng clip.
- **Chọn đoạn bằng thanh kéo** (`SansaleClipCutter`): clip chọn xong phát lặp giữa hai tay kéo, hai tay luôn cách nhau 2–4 giây và nằm trong clip; clip ngắn hơn 2 giây bị từ chối ngay trong cửa sổ.
- **Chưa làm**: clip không vào "Kho tư liệu" như ảnh.
- **Đổi 2026-12-14 (chủ dự án yêu cầu, để nghe tiếng gõ phím)**: clip được cắt **giữ tiếng**; mỗi tính năng có công tắc "Giữ tiếng clip"
  (`features[].clip_sound`, mặc định tắt). Bật: cảnh phát tiếng clip, không đọc giọng ở cảnh đó, nhạc còn 12%. Clip tải lên trước đó
  không có tiếng, phải tải lại.
Cần người xem một MP4 Review có cảnh clip (render template) theo `docs/ux-guidelines.md`.
