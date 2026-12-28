# Việc cần làm: thêm mẫu "Mặt cắt 3D" vào Reels Studio

Bạn đang ở trong mã nguồn Reels Studio. Thư mục này là bộ dựng video 3D đã chạy được độc lập. Hãy cắm nó vào màn **Video mẫu** thành một mẫu mới.

## Yêu cầu của chủ dự án
1. **Giữ nguyên mẫu "Mặt cắt 2D – Tèo Tự Chế"**: không sửa code, dữ liệu, giao diện hay video cũ của mẫu đó.
2. Thêm mẫu mới tên **"Mặt cắt 3D – Sa bàn"**: hình 3D thu nhỏ trên bàn gỗ, màu pastel, viền đen, có bàn tay làm việc. Không có nhân vật Tèo.
3. Giọng mặc định: `vieneu:hai-dang`, tốc độ 1.15.
4. Cho phép video dài tới **180 giây** ở mẫu này (không dùng mức chặn 90 giây).
5. Đi đủ 7 bước như các mẫu khác, dừng ở Chờ duyệt. Không tự đăng.

## Trước khi viết code
Đọc CLAUDE.md của repo nếu có, rồi tìm cách một mẫu "Code" đang có được đăng ký từ đầu đến cuối (gợi ý: "Huyền thoại phần cứng 3D", "Ráp PC cho game mới"): thẻ mẫu, kiểu dữ liệu kịch bản, hàng chờ dựng, tiến độ, máy render, file kết quả, hướng dẫn, "Có gì mới". Làm theo đúng cách đó. Nêu kế hoạch ngắn cho chủ dự án trước khi sửa.

## Bộ này gồm gì
| File | Việc |
|---|---|
| `build.mjs` | Lệnh dựng duy nhất: tiếng, hình, ghép, ra MP4 1080×1920, 30 fps |
| `lib/engine.js` | Phần dùng chung: vật liệu, viền, bàn tay, đàn mối, khói, nhãn, phụ đề, máy quay |
| `lib/mix.py` | Trộn tiếng động, nhạc nền tự viết, giọng (tự hạ nhạc khi có lời), khoảng −14 LUFS |
| `lib/words.py` | Giờ từng từ theo chỗ ngắt nghỉ thật trong giọng, cho phụ đề và hình khớp lời |
| `tap/moi/` | Tập đầu tiên: "Khi mối làm tổ dưới nền nhà bạn" (cảnh, tiếng, lời đọc 14 câu) |
| `tap/_trang/` | Khung trống để chép ra khi làm chủ đề mới |
| `tai-lieu/` | Công thức kịch bản và phong cách hình của chủ dự án (giữ riêng, không có trong repo) |

Cần: Node 20+, `npm i`, Python 3 với `pip install -r requirements.txt`, ffmpeg và ffprobe, Chrome. Đường dẫn khác thường thì đặt `CHROME_PATH`, `FFMPEG_PATH`, `FFPROBE_PATH`, `PYTHON_PATH`. Máy có card đồ họa: đặt `GPU=1`; không có thì tự dựng bằng CPU.

## Lệnh
```
node build.mjs --tap moi --stills out-anh
node build.mjs --tap moi --voice giong.mp3 --times thoi-gian.json --out final.mp4 --workers 2
```
`thoi-gian.json`: `{"lines":[{"text":"...","start":0,"end":3.37}]}`, `start`/`end` là giây trong file giọng. Nếu Studio có giờ từng từ thì thêm `"words":[["Bạn",0.0],["thấy",0.17]]` (đúng số từ của `text`) để phụ đề khớp hơn; thiếu thì tự chia theo âm tiết.
Thêm `--work <thư mục>` thì lần dựng bị ngắt sẽ chạy tiếp từ chỗ dở.
Mỗi dòng stdout là `{"step","percent"}`. Lỗi thì ghi stderr và thoát mã 1. Dựng 78 giây hình mất khoảng 10 phút trên 2 nhân CPU không có card.

## Nối vào các bước của Studio
- **Kịch bản**: mỗi câu chỉ cần `text`. Thêm ô chọn **tập** (tên thư mục trong `tap/`, bỏ `_trang`).
- **Xem trước**: `--stills`. **Bản nháp**: chạy không có `--voice`.
- **Giọng đọc**: dùng dịch vụ giọng sẵn có; lấy file giọng và bảng Bắt đầu/Kết thúc từng câu làm `--voice` và `--times`.
- **Bản cuối**: chạy trong hàng chờ dựng, có giới hạn thời gian đủ dài (từ 30 phút).
- `scene.js` gọi `WD(n,'từ')`: từ đó phải có trong câu n. Sửa lời đọc mà mất từ khóa thì `build.mjs` báo "thiếu từ" và dừng. Chạy `--stills` ngay lúc lưu kịch bản để bắt lỗi sớm.
- Tham số `tap` chỉ nhận chữ, số, `-`, `_`. Gọi lệnh bằng mảng tham số, không nối chuỗi vào shell.

## Chủ đề mới
Mỗi chủ đề cần vẽ cảnh riêng: chép `tap/_trang` thành `tap/<ten>`, viết lời theo công thức kịch bản của chủ dự án, vẽ `scene.js` theo `tai-lieu/huong-dan-phong-cach-3d-sil3d.md`, xem `tap/moi/scene.js` làm mẫu. **Đừng** để ô "ý tưởng" chạy tự động đến Chờ duyệt khi tập chưa có `scene.js`: báo "chủ đề này chưa có cảnh 3D".

Trước khi dựng bản cuối, chủ dự án yêu cầu 2 vòng duyệt độc lập cho kịch bản và hình. Lỗi hay gặp: tay áo xuyên sàn, vật xuyên nhau, vật tự biến mất khi đổi cảnh, hình trái lời, phụ đề che vật chính, khung cuối không khớp khung đầu.

## Xong khi
1. Mẫu 2D chạy y như cũ (test cũ đạt).
2. Tạo một video "Mặt cắt 3D – Sa bàn", tập `moi`, dùng lại giọng của dự án mẫu số 44 (đủ 14 câu, Hải Đăng, 1.15). Dự án 44 không bị sửa.
3. Bản cuối dài khoảng 78 giây, có hình căn phòng và tổ mối, nghe rõ lời, phụ đề khớp.
4. Hướng dẫn trong app và "Có gì mới" có mục cho mẫu này.

Tiếng chim và tiếng mưa trong `tieng/` là CC0 (freesound.org #187769, #161127). Phông Montserrat theo giấy phép OFL.

## Tập dựng bằng Blender
Thư mục tập có `phim.blend` thì hình do Blender vẽ (ví dụ `tap/moi-blender`), các lệnh giữ nguyên:

    node build.mjs --tap moi-blender --out thu.mp4 --nhap 1     bản thử nhanh, chưa có giọng
    node build.mjs --tap moi-blender --out ket-qua.mp4 --voice giong.wav --times thoi-gian.json

- `scene.js` vẫn quyết định chuyển động, máy quay và nhãn. `blender.json` ghép từng vật của cảnh với vật trong `phim.blend`, `lib/phim.py` đặt vật rồi vẽ.
- Tập mới: viết `scene.js` như thường, đặt tên chất liệu bằng `material.name` (go, gach, son, kimloai, gian...; xem `lib/tao-blend.py`), rồi chạy `node lib/tao-blend.mjs <tập>` để tạo `phim.blend` và `blender.json`. Chỉ chạy lại khi thêm, bớt hay đổi hình vật.
- Cần Blender 5.3 trở lên. Cài từ blender.org thì được tự tìm; chỗ khác thì đặt `BLENDER_PATH`. Bản Microsoft Store không dùng được: Windows không cho tool gọi (EPERM).
- Dừng giữa chừng rồi chạy lại cùng lời, cùng giọng thì vẽ tiếp từ khung còn thiếu.
