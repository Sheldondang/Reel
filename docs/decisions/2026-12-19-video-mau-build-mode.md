# "Video mẫu": the build mode (AI or code) is a choice on the form (2026-12-19)

Spec: `spec-video-mau-cach-dung.md`, with the mockup the owner confirmed. "Dựng bằng code" stops being a kind of template;
every template is one card, and how it is built is chosen when the video is made.

- **Data.** A template may narrow `BUILD_MODES` (default `["ai", "code"]`); `GET /template-videos/templates` sends
  `build_modes` and `default_topic_name` (Mặt cắt 2D: "Tèo Tự Chế", found by name in the web because group ids differ between
  databases). A video keeps `build_mode` (migration 0174, default `ai`); `POST /template-videos` takes `build_mode` and
  `auto`, and refuses a mode the template does not list (422).
- **Both modes run the template's own flow today** (the AI writes the script, the engine draws the frame; no AI images, the
  owner said the templates are made by code). The mode is kept on the video for filtering and display later. A different
  flow for one mode is a later decision.
- **Form.** Cách dựng, Ý tưởng, a folded "Tùy chọn thêm" (group, 30-day idea, voice, speed) with a one-line summary, the main
  button ("Viết kịch bản" / "Tạo video") and the tick "Chạy tự động đến Chờ duyệt", which replaces the old "Chế độ". The last
  mode per template (`tpl-build-mode:<slug>`) and the tick (`tpl-auto`) are kept in localStorage; the link carries
  `?mau=<slug>&dung=ai|code`.
- **No conflict with earlier decisions;** the hub of [2026-12-19-video-mau-hub.md](2026-12-19-video-mau-hub.md) stands, only
  its filter tabs change ("Tất cả / Dựng bằng code / Build PC" → "Mẫu / Series").
