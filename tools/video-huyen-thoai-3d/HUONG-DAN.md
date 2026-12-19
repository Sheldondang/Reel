# Bộ dựng "Huyền thoại phần cứng 3D" (Video mẫu)

Cả video dựng bằng code: card đồ họa 3D (three.js), bộ màu Vàng Đen, lưới chạy xuống, 7 cảnh, tiếng động riêng.
AI chỉ viết **dữ liệu của tập** theo `schema.json`; trang `huyen_thoai.html` vẽ từng khung theo thời gian (`render(t)`).
Quyết định: `docs/decisions/2026-12-19-template-video-huyen-thoai-3d.md`.

## File
| File | Vai trò |
|---|---|
| `huyen_thoai.html` | Trang dựng: `render(t)`, `SCENES`, `TOTAL`, `checkLayout()` |
| `schema.json` | Ô dữ liệu: trường bắt buộc, giới hạn ký tự, số mục |
| `cues.json` | Tiếng động theo cảnh (giây tính từ đầu cảnh, dB), nhạc, chuyển cảnh |
| `render.mjs` | Kiểm bố cục, ảnh tĩnh, render đủ, trộn tiếng (−14 LUFS), ghép MP4 |
| `data/gtx1060.json` | Tập mẫu |
| `sfx/` | 7 tiếng của bộ Săn Sale + 29 tiếng tổng hợp bằng `synth_sfx.py` (seed cố định) |
| `fonts/` | Oswald, Be Vietnam Pro (OFL) |

## Chạy
Cần Node 18+, ffmpeg, Chrome/Chromium (`CHROME_PATH`).
```
npm ci
node render.mjs data/gtx1060.json --check                         # kiểm bố cục
node render.mjs data/gtx1060.json --stills auto --out-dir out/s    # 16 ảnh tĩnh
node render.mjs data/gtx1060.json --voice-dir giong/ --out out/a.mp4
node render.mjs data/gtx1060.json --voice-dir giong/ --audio-only --out out/a.wav
```
Giọng: `giong/<mã cảnh>.mp3|.wav` với mã `hook, launch, specs, compare, big_stat, today, poll`.
Cảnh = max(thời lượng gốc, 0,25 + giọng + 0,35 giây); chuyển động giữ mốc gốc, phần dư giữ khung cuối.

## 7 cảnh (giây gốc)
hook 4,5 · launch 5 · specs 7 · compare 5 · big_stat 4,5 · today 4,5 · poll 4 (tổng 34,5).

## Luật tiếng (`cues.json`)
Mốc tiếng = mốc chuyển động thật; tối đa 3 tiếng đập trầm; tiếng lặp nhỏ hơn tiếng chốt. Dòng ✓/✗ cảnh 6 dùng tên
`ROW`, tự thành chuông đúng hoặc còi sai theo dữ liệu.

## Tốc độ
Máy không GPU (WebGL phần mềm): khoảng 0,35–0,45 giây một khung ở 1080×1920, tức 6–9 phút cho 35–41 giây video.
