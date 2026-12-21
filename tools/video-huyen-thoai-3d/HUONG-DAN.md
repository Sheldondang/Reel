# Bộ dựng "Huyền thoại phần cứng 3D" (Video mẫu)

Cả video dựng bằng code: card đồ họa 3D (three.js), 18 bộ màu (`theme`), kiểu mở đầu, nền và chuyển cảnh (`style`),
7 cảnh, tiếng động riêng.
AI chỉ viết **dữ liệu của tập** theo `schema.json`; trang `huyen_thoai.html` vẽ từng khung theo thời gian (`render(t)`).
Quyết định: `docs/decisions/2026-12-19-template-video-huyen-thoai-3d.md`.

## File
| File | Vai trò |
|---|---|
| `huyen_thoai.html` | Trang dựng: `render(t)`, `SCENES`, `TOTAL`, `checkLayout()` |
| `schema.json` | Ô dữ liệu: trường bắt buộc, giới hạn ký tự, số mục |
| `cues.json` | Tiếng động theo cảnh (giây tính từ đầu cảnh, dB), nhạc, chuyển cảnh |
| `render.mjs` | Kiểm bố cục, ảnh tĩnh, render đủ, trộn tiếng (−14 LUFS), ghép MP4 |
| `data/gtx1060.json` | Tập mẫu, cùng 2 ảnh thật của nó (`data/*.png`, PNG nền trong) |
| `sfx/` | 7 tiếng của bộ Săn Sale + 29 tiếng tổng hợp bằng `synth_sfx.py` (seed cố định) |
| `fonts/` | Oswald, Be Vietnam Pro và font tiêu đề của các bộ màu: Chakra Petch, Bai Jamjuree, Lexend, Bungee, Montserrat (OFL) |

## Chạy
Cần Node 18+, ffmpeg, Chrome/Chromium (`CHROME_PATH`).
```
npm ci
node render.mjs data/gtx1060.json --check                         # kiểm bố cục
node render.mjs data/gtx1060.json --stills auto --out-dir out/s    # 16 ảnh tĩnh
node render.mjs data/gtx1060.json --voice-dir giong/ --out out/a.mp4
node render.mjs data/gtx1060.json --voice-dir giong/ --audio-only --out out/a.wav
node render.mjs data/gtx1060.json --voice-dir giong/ --music bai.mp3 --out out/a.mp4  # nhạc nền riêng của tập
```
Giọng: `giong/<mã cảnh>.mp3|.wav` với mã `hook, launch, specs, compare, big_stat, today, poll`.
Cảnh = max(thời lượng gốc, 0,25 + giọng + 0,35 giây); chuyển động giữ mốc gốc, phần dư giữ khung cuối.

## 7 cảnh (giây gốc)
hook 4,5 · launch 5 · specs 7 · compare 5 · big_stat 4,5 · today 4,5 · poll 4 (tổng 34,5).

## Bộ màu và kiểu hiệu ứng
`theme`: 18 mã của `remotion/sansale/src/themes.ts` (mặc định `vangDen`). `style`: `"auto"` hoặc
`{"hook": ..., "bg": ..., "transition": ...}`, mỗi ô một kiểu hoặc `"auto"`; ô thiếu giữ kiểu gốc.
- `hook`: `scan` · `holo` · `sweep` · `bounce` · `shatter`
- `bg`: `grid` · `floor` · `rays` · `dust` · `circuit`
- `transition`: `scanT` · `glitch` · `pixel` · `zoom`

`auto` chọn theo tên sản phẩm (băm), cùng sản phẩm luôn cùng kiểu. Kiểu đã dùng in ở dòng `Kiểu:` và trong `TIMELINE`.

## Phong cách dùng chung (`style_pack`)
`style_pack` lấy một phong cách của thư viện `tools/video-styles` (xem README ở đó): `vhs` · `tap_chi` · `phim_tai_lieu` ·
`the_bai` · `game_8bit` · `ho_so_mat` · `bios` · `tier` (danh sách đã duyệt cho khuôn này, `templates.json`),
`auto` (băm tên sản phẩm, chọn trong enum của `schema.json` trừ `classic`/`auto`) hoặc `classic`/không có (vẽ như trên).
Có phong cách thì `theme`, `style`, bloom, nền lưới và sàn không dùng: card 3D vẽ nền trong suốt, đặt vào khung của phong
cách; nền, chữ từng cảnh, lớp phủ và chuyển cảnh do phong cách vẽ; tiếng mở đầu và chuyển cảnh lấy từ `sfx.json` của nó.
Danh sách phong cách khuôn này nhận là enum `style_pack` trong `schema.json`.
`render.mjs` tìm thư viện ở `HT3D_STYLES_DIR`, rồi `video-styles/` trong thư mục này (gói máy render), rồi
`../video-styles`; không thấy thì in cảnh báo và dựng kiểu gốc. Dòng `Phong cách:` in phong cách đã dùng.
`--bench 60` dựng thử 60 khung rải đều và in `BENCH <giây/khung>`.
`--preview-style <tên>` xem thử bất kỳ phong cách nào của thư viện (cả 18), kể cả phong cách khuôn này không cho chọn;
Studio không dùng cờ này.

## Ảnh thật sản phẩm (không bắt buộc)
- `hero_image`: PNG nền trong. Cảnh mở đầu: ảnh hiện theo kiểu mở đầu (mặc định bay lên), lóe sáng quét ngang, mờ dần
  nhường card 3D lúc 3,3–4,5 giây; cảnh điểm danh: ảnh nhỏ thay card 3D. Quầng sáng sau ảnh lấy màu chính của bộ màu.
- `spec_image`: `{"src": PNG mặt trước, "anchors": {"fan_l": [x%, y%], ...}}`. Cảnh thông số: ảnh thay card 3D, đường chỉ
  trỏ vào điểm neo (% rộng × cao của ảnh); điểm neo thiếu thì lấy chỗ đó trên card 2 quạt.
- `scene_images`: `{"launch", "compare", "big_stat", "today"}`, mỗi ô một PNG nền trong, đều không bắt buộc. Cảnh có
  ảnh thì card 3D ẩn và ảnh đứng đúng khung bao card của cảnh đó (kiểu gốc: cùng tâm, cùng bề rộng, cao 0,7 bề rộng;
  cảnh Số liệu lớn mờ 0,35 như card). Có phong cách thì ảnh vào ô `card()` của phong cách, như `hero_image` ở cảnh mở
  đầu; phong cách không đặt card ở cảnh đó (BIOS, cảnh Số liệu lớn) thì ảnh cũng không hiện. Ô thiếu thì giữ card 3D.
- Đường dẫn: tuyệt đối, hoặc tính từ thư mục file dữ liệu, rồi từ thư mục này (ảnh mẫu ở `data/`). `render.mjs` dừng với
  `LỖI ẢNH: ...` (mã 2) khi không thấy file, file không phải PNG, PNG không có kênh alpha, hoặc ảnh không có điểm nào trong.
- Tập mẫu dùng `data/gtx1060_hop.png` và `data/gtx1060_mat_truoc.png`. Trên Studio, ảnh được chọn từ Kho tư liệu.

## Logo góc
- `brand_logo` (do Studio điền, không nằm trong schema): huy hiệu tròn của Kênh của series (Cài đặt › Kênh), hiện ở góc phải
  trên mọi cảnh, kiểu gốc và mọi phong cách. Không có logo thì không vẽ gì, không có logo tạm. Tự dựng bằng tay thì thêm
  `"brand_logo": "<file PNG>"` vào file dữ liệu.

## Luật tiếng (`cues.json`)
Mốc tiếng = mốc chuyển động thật; tối đa 3 tiếng đập trầm; tiếng lặp nhỏ hơn tiếng chốt. Dòng ✓/✗ cảnh 6 dùng tên
`ROW`, tự thành chuông đúng hoặc còi sai theo dữ liệu. `hook_styles` thay tiếng quét ở giây 0 theo kiểu mở đầu,
`transition_styles` là tiếng chuyển cảnh của từng kiểu (trừ `scanT` dùng danh sách `transition`).
Nhạc nền: khuôn không có nhạc riêng (`music` không có `file`), không `--music` thì chỉ có tiếng động và giọng.
`--music <file>` (tuyệt đối, hoặc tính từ thư mục file dữ liệu) là bài của tập; bài đó được đưa về `music.library_lufs`
(−19) rồi hạ `gain_with_voice` (−12 dB) khi có giọng, vẫn bị nén theo giọng, cả bản vẫn −14 LUFS. File không có thì in
`LỖI NHẠC: ...`, thoát mã 2. Đổi nhạc chỉ cần `--audio-only` rồi ghép tiếng mới vào video cũ (Studio làm vậy ở bước `music`).

## Tốc độ
Máy không GPU (WebGL phần mềm): khoảng 0,35–0,45 giây một khung ở 1080×1920, tức 6–9 phút cho 35–41 giây video.
