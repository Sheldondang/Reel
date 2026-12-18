# Khuôn video mặt cắt 2D (kiểu "tự chế" vấn đề → giải pháp)

Một ý tưởng mới = **một file kịch bản `.json`** + (tùy chọn) **một file giọng đọc**. Không phải vẽ tay, không phải dựng trong phần mềm.

```
node render.mjs kich-ban/ten-y-tuong.json --voice giong.mp3
```

Ra file `out/ten-y-tuong.mp4` (1080×1920, 30fps). Video 60 giây dựng mất khoảng 2 phút.

## Cài đặt (một lần)

- Node 18+ và ffmpeg
- Google Chrome hoặc Chromium (trong `render.mjs` sửa đường dẫn `exe` nếu cần)
- `npm install` trong thư mục này
- Font: engine dùng Montserrat. Nếu máy bạn không có sẵn đường dẫn trong `render.mjs`, chép file `Montserrat[wght].ttf` vào `fonts/Montserrat.ttf`.

## Các lệnh

| Lệnh | Tác dụng |
|---|---|
| `node render.mjs kb.json` | Dựng video chưa có giọng, chạy theo nhịp ước tính (5 âm tiết/giây) |
| `node render.mjs kb.json --voice giong.mp3` | Khớp hình và phụ đề vào giọng thật |
| `node render.mjs kb.json --stills 3,12.5,40` | Chỉ xuất ảnh tĩnh ở các giây đó để duyệt nhanh |
| `--music nhac.mp3` | Thêm nhạc nền của bạn (mặc định không có nhạc, chỉ hiệu ứng + lời đọc) |
| `--music-synth` | Thêm nhạc nền gảy dây tự tổng hợp |
| `--silence-db -30 --silence-min 0.15` | Chỉnh độ nhạy tách câu khi giọng có nhạc/ồn |

### Giọng đọc

Đọc (hoặc xuất TTS) **đúng từng câu trong kịch bản, theo thứ tự, mỗi câu ngắt nghỉ ~0,3 giây**. Engine tìm các khoảng lặng, gán mỗi câu vào một đoạn, rồi rải thời gian từng chữ trong câu theo số âm tiết. Khi chạy, nó in thời gian từng câu ra màn hình để bạn kiểm.

Nếu tách sai, tạo file `kich-ban/ten-y-tuong.timing.json` ghi tay `[[bắt đầu, kết thúc], ...]` theo giây cho từng câu. File này được ưu tiên hơn việc tự tách.

## Cấu trúc kịch bản

```json
{
  "meta": { "watermark": "Tèo Tự Chế", "endCard": "Câu hỏi cuối video?", "subY": 0.775 },
  "world": {
    "camera": { "x": 0, "y": -260, "zoom": 1 },
    "objects": [ ...bối cảnh có sẵn từ đầu: mây, đồi, cây, nhà, mặt đất, nhân vật... ]
  },
  "sentences": [
    {
      "text": "Nhưng nước *đục ngầu* vì đầy bùn đất lơ lửng,",
      "cam":    { "x": 380, "y": -170, "zoom": 2.3 },
      "add":    [ { "id": "lb", "type": "label", "text": "Bùn đất!", "x": 370, "y": -250, "at": "@bùn đất" } ],
      "remove": [ "id_cu" ],
      "tween":  [ { "id": "teo", "at": 0, "dur": 1.2, "set": { "x": 690, "pose": "point" } } ],
      "fx":     [ { "type": "shake", "at": "@đục ngầu" } ]
    }
  ]
}
```

**Tọa độ:** mặt đất ở `y = 0`, đi lên là `y` âm, sang phải là `x` dương. Mỗi vật neo ở **giữa cạnh đáy**. Ở zoom 1 khung hình rộng 1080 × cao 1920 đơn vị.

**Tô màu từ khóa trong câu:** `*đỏ*`, `^vàng^`, `~xanh lá~`. Phụ đề tự chia cụm 1–3 chữ, cụm có từ khóa sẽ đổi màu.

**Thời điểm `at`** (tính trong câu đó):
- `0.5`: 0,5 giây sau khi câu bắt đầu
- `"@sỏi to"`: đúng lúc đọc tới chữ "sỏi to" (đây là cách làm vật mọc khớp lời)
- `"@sỏi to+0.3"`, `"end-0.5"`, `{ "abs": 12.3 }`

**Kiểu xuất hiện `anim`:** `pop` (bật ra), `drop` (rơi xuống nảy), `grow` (mọc từ đáy lên), `growX`, `wipe` (lấp đầy từ dưới), `rise`, `slideL`, `slideR`, `fade`, `draw` (ống/mũi tên vẽ dần), `none`.

**Âm thanh:** mặc định không có nhạc nền. Engine tự tạo hiệu ứng bám theo hình: bước chân khi nhân vật đi, xẻng khi `dig`, ho khi `cough`, phành phạch khi `fan`, lanh canh khi `stir`, nhai khi `eat`, lửa lách tách khi có `fire`, bọt sôi theo `boil` của nồi, gió khi có `haze`, dế kêu khi có `tint` (đêm), gió lướt khi máy quay đổi khung lớn. Mỗi vật xuất hiện còn có tiếng pop/thud/whoosh. Có thể đặt `"sfx": "ding" | "pop" | "thud" | "whoosh" | "boom"` hoặc `false` để tắt.

**`tween`** đổi bất kỳ thuộc tính nào theo thời gian: vị trí, mực nước `level`, màu `color`, độ đục `murk`, `alpha`... Khi `x` thay đổi, nhân vật tự bước đi. `pose`, `face`, `mouth`, `lid`, `lemon` đổi tức thì.

**Ánh sáng:** tự có nắng chéo và viền tối nhẹ; lửa (`fire`, `campfire`) tự hắt sáng cam ra xung quanh. `meta.mood`: day (mặc định) · sunset · night; `meta.vignette`: 0–0.5. Thêm đèn riêng: `{ "type": "light", "r": 400, "color": "255,150,50" }`.

**Tư thế mới:** `saw` (kéo cung khoan, đứng cách `bowdrill` 240 về phía mặt, cung kê trên gốc gỗ cao 80), `kneel`. **Dụng cụ mới:** `tool: "magnifier"` (cầm kính lúp).

**`fx`:** `flash` (chớp trắng, kèm tiếng nổ), `shake` (rung máy quay).

## Thư viện hình có sẵn

| Nhóm | Kiểu (`type`) và thuộc tính chính |
|---|---|
| Bối cảnh | `ground` (cỏ + đất có sỏi), `hills`, `tree` (h), `bush`, `house`, `cloud`, `sun`, `river` (w, depth). Đặt `parallax: 0.15–0.6` cho mây/đồi để có chiều sâu |
| Khối chung | `box` (w, h, fill, radius, texture, rivets, label), `circle`, `stand` (chân kê gỗ), `table`, `roof` (chái mái tôn) |
| Mặt cắt | `tank` (thùng/bể cắt đôi: w, h, wall, color, label), `layer` (lớp vật liệu: kind = sand · gravel · bigGravel · charcoal · mud · concrete, label), `water` (w, h, level, color, murk, opacity), `pipe` (points, thick, flow), `tap` (vòi, flow, flowLen, flip) |
| Đồ vật | `bucket`, `bottle`, `jar` (chum), `cup` (lemon), `pot` (nồi, boil 0–1), `fire`, `smoke`, `alum`, `lemon` |
| Hạt, chuyển động | `particles` (mode: fall · rise · float · sink), `drips`, `bubbles`, `bacteria`, `mosquito`, `rays` (tia nắng/UV), `lens` (kính lúp phóng to) |
| Lửa, củi, sinh tồn | `log` (w, h, kind: round · split = củi bổ, rot), `fire` (w, h, logs: false bỏ củi dưới lửa, sparks), `campfire` (bếp đá + lửa), `tinder` (tổ bùi nhùi, glow 0–1), `bowdrill` (bộ cung khoan tự kéo, run: false để dừng), `teepee` (củi chóp nón, part: back · front kẹp lửa ở giữa), `magnifier` (kính lúp, r, angle) |
| Chú thích | `label` (text, size, color, box), `arrow` (dx, dy, color), `check` ✓, `cross` ✗, `timer` (text, value 0–1 thành thanh tiến độ, sub) |
| Nhân vật | `character`: pose = stand · cheer · point · hold · think · shrug; face = 1 (phải) / -1 (trái); mouth = open; size |

Thêm hình mới: viết thêm một hàm `D.ten_hinh = (ctx, o, t, p) => {...}` trong `engine/engine.js`, vẽ quanh gốc (0,0) là giữa-đáy, đi lên là y âm.

## Công thức kịch bản (từ phân tích kênh)

1. Câu 1: giải pháp ngây thơ nhất ("Múc 1 xô nước sông, thế là có nước uống").
2. Mỗi câu sau mở bằng **"Nhưng…"** (vấn đề) hoặc **"nên/vậy…"** (giải pháp). Mỗi câu = 1 ý = 1 thứ mọc thêm trên hình.
3. 12–15 câu, tổng **50–70 giây**. Có con số thật (1 phút, 6 tiếng, 0,001 mm).
4. 2–3 chi tiết hài để xả căng.
5. Câu cuối "Chúc mừng, bạn đã có…" + thẻ câu hỏi bình luận (`meta.endCard`).
6. Kiến thức phải kiểm chứng được. Có giới hạn an toàn thì nói ra.

## Quy trình làm một ý tưởng mới với Claude

Gửi Claude: **ý tưởng** (ví dụ "Tủ lạnh không điện bằng nồi đất và cát ướt"), kèm file giọng nếu có. Claude sẽ viết kịch bản, thêm hình còn thiếu vào thư viện, duyệt ảnh tĩnh rồi dựng video. Nếu chưa có giọng: dựng bản theo nhịp ước tính trước, đọc theo phụ đề, gửi giọng lại để dựng bản cuối.
