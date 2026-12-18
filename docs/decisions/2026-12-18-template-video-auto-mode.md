# "Video mẫu" › Mặt cắt 2D: "Tự động" mode (2026-12-18)

The owner's spec (section 2) asks for two modes when a template video is made: "Từng bước" stops after each step,
"Tự động" runs idea → script → checks → stills → voice → final → Chờ duyệt in one go, without the draft.

- **The run is a chain of the normal jobs, not a new job kind.** Each `matcat` job of an automatic run carries
  `params.auto`; when one is done the worker queues the next step with the same flag (`mat_cat_ops.advance`). So each
  step keeps its own timeout, log, "Nhật ký job" row and failure handling, and a video still runs one step at a time.
  No column is added: the mode is only what the queued jobs say, and the page's `auto` is read from the active job.
- **Stops, never retries.** A failed step stops the run where it is (the video `failed` with its log, as in step mode).
  An AI script that fails the checks is kept for a member to fix and the run stops before any render or voice is paid
  for ("Chế độ Tự động dừng ở bước kịch bản: …"). After a stop the member carries on step by step.
- **What is sent.** The final render goes to Chờ duyệt through the same `publish` as the button, as the member who
  made the video; the title is the script's `meta.title` and the caption its end question (`meta.endCard` and
  `endCta`), no hashtags or pinned comment. The video waits for review like any upload, so a person checks it before
  it is posted.
- **Cost.** The create form warns, before "Tạo và chạy tự động", that the AI and a paid voice are called without asking
  again; the per-button cost boxes (step 2 and 5) are not shown in this mode.
- **Default is "Từng bước"**, so nothing is paid for by a member who only fills the idea and presses the button.
- MCP `template_video_create` takes `auto`, `voice_id` and `voice_speed` too.
