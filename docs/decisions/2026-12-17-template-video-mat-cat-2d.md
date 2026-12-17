# "Video mẫu" › "Mặt cắt 2D – Tèo Tự Chế" (2026-12-17)

From the owner's spec `tools/video-mat-cat-2d/SPEC-video-mau-mat-cat-2d.md` (v1.0). A video of 50–70 s drawn only by code
(Canvas 2D in headless Chrome, FFmpeg), made from a JSON script, ending as an "MP4 tải lên" video in Chờ duyệt.

- **The render core is the owner's, run as it is.** `tools/video-mat-cat-2d/` (`engine/`, `render.mjs`) is spawned with Node by
  the worker (`mat_cat.run_render`); nothing of it is rewritten in Python. Two edits to `render.mjs` only: the Chrome path
  (`CHROME_PATH`, then `C:\Program Files\Google\Chrome\Application\chrome.exe`, then the Linux paths) and
  `fileURLToPath` for its own folder (`new URL(...).pathname` gives `/E:/...` on Windows). `MATCAT_DIR` moves the folder,
  `NODE_BIN` the Node binary.
- **Data.** `template_video_jobs` (the spec's table; files are storage keys, `*_key`, not URLs) and `template_video_renders`
  (a row and a log per stills / draft / final / timing / script run), migration 0171. `template_key` is `"mat-cat-2d"`,
  so another template can join "Video mẫu" later.
- **One queue.** A step is a `jobs` row of kind `matcat` (`params`: `tv`, `step`, `version`, `progress`), so the worker's
  timeout, restart and "Nhật ký job" all apply. A video runs one step at a time (409 `template_video_busy`); a failed step
  marks only its video `failed` with the log. The 15-minute job limit stays (the spec's 10 minutes for a render is
  inside it).
- **Checks** (spec section 5) are `mat_cat.validate`: errors block saving (`PUT .../script` answers 422 naming the sentence
  and the keyword), warnings only show. The `type`, `pose` and `tool` lists are read from `engine.js` itself
  (`GET /api/template-videos/lists`), never fixed. The estimated times repeat the engine's own formula (`syl()`), so
  the stills' seconds and the 50–70 s check agree with the render.
- **Voice matching is the renderer's own.** `POST .../voice` keeps the file and queues a `timing` step that runs
  `render.mjs --voice ... --stills 0` and reads the table it prints, so the page shows exactly what the final render
  will use (the matching is not ported to Python). It therefore answers 202 and the page polls, not the spec's
  synchronous "returns the timing".
- **Send to Chờ duyệt** reuses `upload_mp4.create` through `routes_video_upload.create_from_path`. Idempotency:
  `tv.video_id` + `published_version == script_version` returns the video made before (any time later, not only 24 h), and
  the upload key is `matcat-<id>-v<script_version>`. A changed script may be rendered and sent as a new video.
- **AI script.** One call (never looped) with a prompt that is code (`mat_cat.prompt`: the rules of spec section 7, the lists
  from the engine and `vuon-ao-chuong.json` as the example). A script that fails the checks is still kept so a member
  fixes it on the page.

## Later the same day

- `api/Dockerfile.worker` and `.dockerignore` now carry the tool (its pinned `npm ci`, render.mjs, engine, font, the sample
  scripts), `MATCAT_DIR` and `CHROME_PATH` (HyperFrames' Chrome), and the build draws one still through render.mjs.
  Not built (no Docker on the dev machine): the first Coolify build is its test. CI (`.github/`) is unchanged.
- "Giọng đọc" shows the voice's waveform with a draggable handle at each sentence's start and end
  (`VoiceWave.tsx`); the number fields stay. Not tried in a browser yet.
- A voice can be made by the Studio's own voice service (`generate-voice`): the group's voice (its backup when every key is
  spent), one TTS call per sentence, 0.7 s of silence after each, then the same matching as an uploaded file.

## Left for later

- A person has not yet watched a sample MP4 (AGENTS.md "A person watches the render").
- No group prompt for this template, by the owner's choice: through MCP, Claude writes the script itself, and the web
  button "AI viết kịch bản" uses the default prompt in code (`mat_cat.prompt`).
- The sample voice `vuon-ao-chuong.wav` of the spec's acceptance 2 and the reference stills of acceptance 1 are not in the
  folder, so those two comparisons are open (a synthetic 15-sentence voice matched within 0.1 s).
