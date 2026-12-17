# SPEC: Mẫu "Mặt cắt 2D" trong mục **Video mẫu** của Reels Studio

Phiên bản 1.1 · 17/12/2026 (giọng đọc dùng dịch vụ giọng có sẵn của Reels Studio) · Mã tham chiếu: thư mục `video-mat-cat-2d/` (engine + render + kịch bản mẫu) đi kèm spec này.

## 1. Mục tiêu

Thêm vào mục **Video mẫu** một mẫu mới tên **"Mặt cắt 2D – Tèo Tự Chế"**. Mẫu này dựng video ngắn 1080×1920, dài 50–70 giây, hoàn toàn bằng code, không cần ảnh hay clip nguồn:

- Minh họa 2D phẳng có đổ bóng, nhìn ngang mặt cắt (thấy bên trong đất, bể, hầm).
- Lời đọc theo vòng "Nhưng… / nên…". Mỗi câu có vật mọc ra đúng lúc đọc tới từ khóa.
- Nhân vật riêng **Tèo** làm từng việc trong video.
- Phụ đề 1–3 chữ, từ khóa đổi màu. Có mũi tên, nhãn, ✓/✗, đồng hồ đếm, thẻ câu hỏi bình luận ở cuối.
- Âm thanh = lời đọc + hiệu ứng tự sinh theo hành động trên hình. Không có nhạc nền (tùy chọn thêm sau).

Kết quả cuối là một video "MP4 tải lên" ở trạng thái **Chờ duyệt**, dùng lại luồng duyệt/hẹn giờ hiện có.

## 2. Luồng người dùng

```
[1] Nhập ý tưởng ──► [2] Kịch bản (AI viết / người sửa) ──► [3] Xem ảnh tĩnh
        ──► [4] Dựng bản nháp (tùy chọn) ──► [5] Tạo giọng bằng dịch vụ giọng của Studio
        ──► [6] Dựng bản cuối ──► [7] Gửi sang Chờ duyệt (video thường)

Chế độ Tự động: [1] → [2] → kiểm tra → [3] → [5] → [6] → [7] chạy liền, bỏ bản nháp,
người dùng chỉ gõ ý tưởng rồi nhận video ở Chờ duyệt. Chế độ Từng bước: dừng sau mỗi bước.
```

| Bước | Màn hình | Hành động |
|---|---|---|
| 1 | Video mẫu › Mặt cắt 2D › **Tạo mới** | Nhập ý tưởng (vd "Bếp Hoàng Cầm"), chọn nhóm chủ đề, (tùy chọn) ý tưởng của kế hoạch 30 ngày, giọng (mặc định theo "Giọng đọc theo vai" của nhóm), chế độ Tự động / Từng bước |
| 2 | **Kịch bản** | Bảng câu: lời đọc, camera, vật xuất hiện, động tác của Tèo. Có chế độ sửa JSON thô. Nút "AI viết kịch bản", "Kiểm tra" |
| 3 | **Xem trước** | Lưới ảnh tĩnh, mỗi câu một ảnh (ở 75% thời lượng câu). Bấm ảnh để xem lớn, sửa câu tương ứng |
| 4 | **Bản nháp** | Video theo nhịp ước tính (5 âm tiết/giây), có phụ đề và hiệu ứng âm thanh, chưa có giọng |
| 5 | **Giọng đọc** | Chọn giọng + tốc độ, nút nghe thử, nút **Tạo giọng** (gọi dịch vụ giọng có sẵn, mỗi câu một lần). Hiện "Đã tạo n/N câu · tổng giây", dạng sóng chia theo câu. Phụ: link "tải giọng của bạn lên" (giọng thu, clone) |
| 6 | **Bản cuối** | Dựng lại theo giọng thật, xem video |
| 7 | **Gửi duyệt** | Tạo video "MP4 tải lên" ở Chờ duyệt, kèm tiêu đề, caption, hashtag, bình luận ghim |

## 3. Kiến trúc

```
Web (React)  ──REST──►  API  ──queue──►  Render worker (Node 18, Chrome headless, ffmpeg)
                         │                    │  node render.mjs <kich-ban.json> [--voice] [--stills] [--out]
                         ▼                    ▼
                     Database             Storage (S3/R2/disk): kich-ban.json, stills/*.jpg,
                                          draft.mp4, voice.wav, final.mp4, timeline.json
```

- **Render worker** chạy đúng `render.mjs` + `engine/` trong gói mã đi kèm, không viết lại. Worker spawn process, đọc stdout để lấy tiến độ (dòng `khung i/N`), ghi file ra thư mục job rồi đẩy lên storage.
- Engine là một trang HTML Canvas 2D chạy trong Chrome headless. Mỗi khung gọi `ENGINE.frame(t)` trả về JPEG, ghép thành MP4 bằng ffmpeg. Âm thanh tổng hợp trong Node (PCM), trộn bằng ffmpeg.
- **Phụ thuộc trên máy worker:** Node ≥ 18, `playwright-core`, Google Chrome hoặc Chromium (sửa biến `exe` trong `render.mjs` nếu khác `/usr/bin/google-chrome`), ffmpeg/ffprobe, font Montserrat (đã kèm trong `fonts/`).
- **Hiệu năng đo được:** 2 nhân CPU, không GPU: video 60 giây dựng khoảng 100–120 giây, 15 ảnh tĩnh khoảng 10 giây. Mỗi job dùng khoảng 1,5 nhân, nên chạy tối đa (số nhân / 2) job cùng lúc. Timeout gợi ý: bản dựng 10 phút, ảnh tĩnh 2 phút.

## 4. Dữ liệu

### Bảng `template_video_jobs`

| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | bigint PK | |
| template_key | text | `"mat-cat-2d"` (để sau này thêm mẫu khác vào mục Video mẫu) |
| topic_id | int FK | nhóm chủ đề |
| plan_item_id | int null | ý tưởng kế hoạch 30 ngày |
| idea | text | ý tưởng gốc người nhập |
| title | text | |
| script_json | jsonb | kịch bản (mục 5) |
| script_version | int | tăng mỗi lần lưu |
| voice_id | text | mã giọng theo chuẩn Studio: `vieneu:<tên>`, mã ElevenLabs, `gemini:<tên>`, `google:<tên>`. Mặc định lấy vai `all` trong "Giọng đọc theo vai" của nhóm |
| voice_speed | numeric | 0,7–1,5, mặc định 1,1 |
| voice_lines | jsonb null | `[{i, text_read, url, duration_s}]`: giọng từng câu do dịch vụ giọng trả về. `text_read` là lời đọc (số, tên tiếng Anh viết theo cách đọc), khác phụ đề |
| voice_url | text null | file giọng đã ghép (hoặc file người dùng tải lên) |
| timing_json | jsonb null | `[[t0,t1],…]` theo giây. Có thì dùng thay cho tự khớp |
| timeline_json | jsonb null | do worker trả: thời lượng, thời gian từng câu |
| stills | jsonb null | `[{t, url}]` |
| draft_url, final_url | text null | |
| status | enum | `draft`, `stills_running`, `stills_ready`, `rendering`, `rendered`, `final_rendering`, `final_ready`, `published`, `failed` |
| error | text null | |
| video_id | int null FK | video "MP4 tải lên" tạo ra ở bước 7 |
| created_by, created_at, updated_at | | |

Mỗi lần dựng ghi một dòng vào `template_video_renders` (job_id, kind = stills/draft/final, script_version, started_at, finished_at, duration_s, log) để dễ tìm lỗi.

## 5. Định dạng kịch bản (`script_json`)

Đây là hợp đồng giữa AI, giao diện và engine. Bản đầy đủ có trong `HUONG-DAN.md`, 3 ví dụ thật trong `kich-ban-mau/`.

```jsonc
{
  "meta": {
    "title": "…",
    "watermark": "Tèo Tự Chế",
    "endCard": "Câu hỏi mời bình luận?",
    "endCta": "Bình luận nhé!",
    "syllablesPerSec": 5.0,   // nhịp ước tính khi chưa có giọng
    "gap": 0.25, "lead": 0.3, "tail": 3.2,
    "subY": 0.72               // vị trí phụ đề theo chiều cao khung (0–1)
  },
  "world": {
    "camera": { "x": 0, "y": 60, "zoom": 1.4 },
    "sky1": "#5f9fd8", "sky2": "#cfe6f5",
    "objects": [ /* vật có từ đầu: mây, đồi, cây, nhà, ground, nhân vật "teo" … */ ]
  },
  "sentences": [
    {
      "text": "Nhưng nước *đục ngầu* vì đầy bùn đất,",   // *đỏ* ^vàng^ ~xanh lá~
      "cam":   { "x": 380, "y": -170, "zoom": 2.3, "dur": 0.8, "at": 0 },  // hoặc mảng nhiều điểm
      "add":   [ { "id": "lb", "type": "label", "text": "Bùn!", "x": 370, "y": -250, "anim": "pop", "at": "@bùn đất" } ],
      "remove":[ "id_cu", { "id": "x", "at": "@từ", "dur": 0.4 } ],
      "tween": [ { "id": "teo", "at": 0, "dur": 1.2, "set": { "x": 690, "pose": "dig", "tool": "shovel" }, "ease": "inOut" } ],
      "fx":    [ { "type": "shake", "at": "@đục ngầu", "amp": 10, "dur": 0.4 } ]
    }
  ]
}
```

**Tọa độ:** mặt đất `y = 0`, đi lên là `y` âm. Mỗi vật neo ở giữa cạnh đáy. Ở zoom 1, khung nhìn rộng 1080 × cao 1920 đơn vị.

**Thời điểm `at`** (tính trong câu): số giây từ đầu câu · `"@từ khóa"` · `"@từ khóa+0.3"` · `"start"`, `"end-0.5"` · `{ "abs": 12.3 }`.

**Thuộc tính chung của vật:** `id, type, x, y, z (thứ tự vẽ), scale, alpha, rot, parallax (0–1), anim, dur, at, sfx (pop|thud|whoosh|ding|boom|false)`.

**`anim`:** `pop, drop, grow, growX, wipe, dig, rise, slideL, slideR, fade, draw, none`.

**`tween.set`:** đổi bất kỳ thuộc tính nào: số thì nội suy, màu `#hex` thì pha màu. Các thuộc tính `face, pose, mouth, lid, lemon, tool, toolBack, holding, hat` đổi tức thì. Tween `x` của nhân vật hoặc con chó tự chuyển sang dáng đi.

**`fx`:** `flash` (chớp trắng + tiếng nổ), `shake` (rung camera), `tint` (phủ màu, dùng cho cảnh đêm: `alpha, dur, fade, color`).

### Thư viện kiểu vật (v1.0)

| Nhóm | `type` |
|---|---|
| Bối cảnh | ground, hills, tree, bush, house, cloud, sun, river, mound |
| Khối, kết cấu | box, circle, stand, table, roof, pen, tank, layer (sand, gravel, bigGravel, charcoal, mud, concrete), pit, chamber, tunnel, sticks, pond, biogas, stove |
| Chất lỏng, khí | water, pipe, tap, drips, particles (fall, rise, float, sink), bubbles, fire, campfire, smoke, column, haze, glow, beam, rays |
| Đồ vật | pot, bucket, bottle, jar, cup, alum, lemon, lens, veg |
| Sinh vật | character (Tèo), pig, chicken, dog, fish, bacteria, mosquito |
| Chú thích | label, arrow, check, cross, timer, cycle |

**Nhân vật `character`:**
- `pose`: stand, cheer, point, hold, think, shrug, carry, dig, stir, fan, cough, wipe, eat, tuck, pour, happy, hammer, chop, scatter, yoke
- `tool` / `toolBack`: shovel, ladle, fan, chopsticks, bowl, firewood, hammer, knife, pail, sack, lighter, yoke
- Thuộc tính khác: `face` (1 / -1), `mouth: "open"`, `sweat`, `size`, `hat` (cap / helmet), `capColor`, `shirt`, `overalls`, `skin`

Thêm kiểu mới bằng hàm `D.<ten> = (ctx, o, t, p) => {}` trong `engine.js`. Giao diện cần lấy danh sách kiểu từ engine (`Object.keys(D)`), không cố định cứng.

### Kiểm tra kịch bản (API làm trước khi cho dựng)

1. JSON đúng cấu trúc; mọi `id` là duy nhất; `tween` và `remove` chỉ trỏ tới `id` đã có.
2. Mọi `"@từ khóa"` phải có trong lời của câu đó (so sánh không phân biệt hoa thường, bỏ dấu câu). Engine chỉ cảnh báo trong console, API phải chặn.
3. `type`, `anim`, `pose`, `tool` thuộc danh sách hợp lệ.
4. 12–16 câu; thời lượng ước tính 50–70 giây (cảnh báo nếu ra ngoài, chặn nếu quá 90 giây).
5. Câu nào cũng phải có tween hoặc vật gắn với nhân vật (Tèo phải làm việc trong mọi câu). Thiếu thì cảnh báo.
6. Lời đọc qua bộ lọc từ cấm hiện có của Studio.

## 6. API

| Method | Đường dẫn | Mô tả |
|---|---|---|
| POST | `/api/template-videos` | Tạo job `{template_key, topic_id, idea, plan_item_id?, script_json?}` |
| GET | `/api/template-videos/:id` | Chi tiết job |
| POST | `/api/template-videos/:id/generate-script` | AI viết kịch bản theo prompt nhóm (mục 7). Báo chi phí trước nếu dùng API của nhóm |
| PUT | `/api/template-videos/:id/script` | Lưu kịch bản (chạy kiểm tra ở mục 5) |
| POST | `/api/template-videos/:id/stills` | `{times?: number[]}`. Bỏ trống thì mỗi câu một ảnh ở 75% |
| POST | `/api/template-videos/:id/render` | Dựng bản nháp (không có giọng) |
| POST | `/api/template-videos/:id/voice/generate` | `{voice_id?, voice_speed?}`. Gọi dịch vụ giọng có sẵn cho từng câu (chỉ tạo câu còn thiếu hoặc đã đổi lời), ghép file và tính `timing_json` chính xác (mục 8). Báo chi phí trước nếu giọng tính tiền (ElevenLabs tính ký tự; VieNeu không tính) |
| GET | `/api/template-videos/:id/voice-script.txt` | Lời đọc, mỗi câu một dòng, đã bỏ ký hiệu `* ^ ~` (cho người muốn tự thu) |
| POST | `/api/template-videos/:id/voice` | Phụ: tải giọng tự làm lên (wav/mp3 ≤ 50 MB). Trả về `timing` tự khớp theo khoảng lặng |
| PUT | `/api/template-videos/:id/timing` | Sửa tay thời gian từng câu |
| POST | `/api/template-videos/:id/render-final` | Dựng theo giọng |
| POST | `/api/template-videos/:id/publish` | `{title, caption, hashtags, pinned_comment_text}`. Tạo video "MP4 tải lên" ở Chờ duyệt từ `final_url` (dùng lại logic `upload_finished_video`) |

Các job dài trả về `202` + `job_run_id`. Tiến độ lấy bằng polling `GET /api/template-videos/:id` hoặc SSE.

**Công cụ MCP tương ứng** (để Claude điều khiển được qua connector Reel Studio): `template_video_create`, `template_video_update_script`, `template_video_stills` (trả ảnh để xem), `template_video_render`, `template_video_generate_voice`, `template_video_attach_voice`, `template_video_render_final`, `template_video_publish`.

## 7. Prompt viết kịch bản (lưu ở tài liệu nhóm, mục prompt)

Bắt buộc có trong prompt:

1. **Vai trò và định dạng:** trả về đúng JSON theo mục 5, không kèm chữ nào khác.
2. **Công thức lời đọc:**
   - Câu 1 là giải pháp ngây thơ nhất.
   - Mỗi câu sau mở bằng "Nhưng…" (vấn đề) hoặc "nên/vậy…" (giải pháp). Một câu một ý, khoảng 10–20 âm tiết.
   - Có con số thật, 1–2 chi tiết hài.
   - Kết bằng "Chúc mừng, bạn đã có…" và `endCard` là câu hỏi mời bình luận.
3. **Hình:** mỗi câu có ít nhất một vật mới hoặc thay đổi, gắn `at` vào từ khóa. Tèo làm hành động khớp lời trong mọi câu. Camera đổi khung khi chuyển cụm công trình.
4. **Kiến thức đúng và kiểm chứng được.** Nếu prompt chạy có công cụ tìm kiếm thì trả kèm danh sách nguồn trong `meta.sources`.
5. Danh sách `type`, `pose`, `tool` hợp lệ (sinh tự động từ engine).
6. Một kịch bản mẫu đầy đủ làm ví dụ (lấy từ `kich-ban-mau/vuon-ao-chuong.json`).

## 8. Giọng đọc và khớp thời gian

**Nguồn chính: dịch vụ giọng có sẵn của Reels Studio**, cùng module đang tạo giọng cho video thường và Săn Sale. Không cần máy chủ giọng riêng, người dùng không phải tải file.

1. Lấy `voice_id` của job. Mặc định là vai `all` trong "Giọng đọc theo vai" của nhóm, ví dụ `vieneu:Hải Đăng`.
2. Với mỗi câu i: `text_read` = lời đọc đã bỏ `* ^ ~`, số và tên tiếng Anh viết theo cách đọc (cùng quy tắc với `update_sansale_voice`: "hai củ chín", "đê đê rê bốn"). Phụ đề vẫn dùng câu gốc. Gọi dịch vụ giọng, nhận file và `duration_s`. Lưu cache theo (voice_id, speed, text_read) để sửa một câu thì chỉ tạo lại câu đó.
3. Ghép các câu theo thứ tự, chèn 0,7 giây im lặng giữa hai câu (cấu hình được) và 0,3 giây đầu video. Ghi file ghép vào `voice_url`.
4. **Thời gian chính xác, không cần dò khoảng lặng:** `t0[i]` = 0,3 + tổng (duration + 0,7) của các câu trước, `t1[i]` = `t0[i]` + `duration_s[i]`. Ghi vào `timing_json`. Khi dựng, worker ghi ra `<ten>.timing.json` cạnh kịch bản, rồi chạy `render.mjs --voice <file ghép>`. Engine ưu tiên file timing nên không chạy bước tách câu.
5. Giọng ElevenLabs lỗi hoặc hết ký tự thì chuyển sang giọng VieNeu mặc định của nhóm, giống luồng hiện có, và báo trong kết quả.

**Nguồn phụ: tải giọng tự làm lên** (giọng thu, giọng clone). Lúc này mới dùng bộ khớp theo khoảng lặng trong `render.mjs`:
- ffmpeg `silencedetect` mặc định -35 dB, tối thiểu 0,18 s.
- Nếu N−1 khoảng nghỉ dài nhất dài hơn hẳn phần còn lại (gấp 1,35 lần trở lên) thì cắt câu theo các khoảng đó. Nếu không, chọn khoảng nghỉ gần nhất với vị trí ước tính theo số chữ.

Giao diện hiện bảng câu + thời gian + dạng sóng, cho sửa mốc tay khi cần. Trong mọi trường hợp, thời gian từng chữ trong câu chia theo số âm tiết (dấu câu và chữ số được cộng thêm trọng số).

## 9. Âm thanh

- **Mặc định:** lời đọc + hiệu ứng, không có nhạc nền. Có giọng thì hiệu ứng hạ xuống 0,55; chưa có giọng thì để 0,9. Cuối chuỗi có limiter 0,95.
- **Hiệu ứng tự sinh**, không cần file âm thanh:
  - Theo vật xuất hiện: pop, thud, whoosh, ding, boom.
  - Theo dáng của Tèo: bước chân, xẻng, ho, quạt, khuấy, nhai, nhét củi.
  - Theo cảnh: lửa lách tách, nồi sôi, gió khi có khói tản, dế kêu ban đêm.
  - Theo camera: gió lướt khi máy quay đổi khung lớn.
- **Tùy chọn:** `--music <file>` (lặp và hạ nhỏ khi có giọng), `--music-synth` (nhạc gảy dây tự sinh).

## 10. Nguyên tắc nội dung (hiện trên màn hình tạo mới)

- Chỉ dùng nhân vật Tèo của kênh. Không vẽ lại hay vẽ "gần giống" nhân vật, tên, câu thoại đặc trưng của kênh khác.
- Kiến thức phải đúng. Có giới hạn an toàn thì nói trong lời đọc.
- Video 50–70 giây, không quá 90 giây.

## 11. Tiêu chí nghiệm thu

1. Ba kịch bản trong `kich-ban-mau/` dựng ra MP4 1080×1920 30 fps, giống bản Claude đã dựng (so ảnh tĩnh ở cùng thời điểm).
2. Bấm Tạo giọng cho kịch bản mẫu vườn ao chuồng bằng `vieneu:Hải Đăng`: đủ 15 file câu, `timing_json` khớp với độ dài file ghép (sai lệch dưới 0,05 giây), video cuối có phụ đề trùng tiếng. Với file tải lên `vuon-ao-chuong.wav` (54,2 giây), bộ khớp theo khoảng lặng tách đúng 15 câu.
3. Kịch bản có `"@từ khóa"` không tồn tại thì bị chặn ở bước lưu, báo đúng câu và từ khóa.
4. Bấm "Gửi duyệt" tạo đúng một video ở Chờ duyệt. Gửi lại với cùng job thì không tạo trùng (dùng idempotency key = job id + script_version).
5. Một job dựng lỗi không làm hỏng job khác. Trạng thái `failed` có log để xem.

## 12. Hạn chế đã biết

- `fx.tint` tính thời lượng bằng giây, chưa tự kéo theo độ dài câu. Khi có giọng thật nên đặt `dur` dài hơn một chút.
- Nhịp ước tính khi chưa có giọng là 5 âm tiết/giây. Giọng thật có thể nhanh hoặc chậm hơn, nhưng bản cuối luôn khớp theo giọng.
- Giọng tự thu hoặc clone vẫn cần người đọc nghỉ rõ giữa các câu để tách đúng.
- Engine vẽ bằng Canvas 2D. Hình mới cần lập trình viên hoặc Claude viết thêm hàm vẽ, giao diện chưa có trình vẽ kéo thả.
