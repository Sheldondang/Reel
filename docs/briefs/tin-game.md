# Brief khuôn "Tin game" (tin-game)

Bản tin game dựng hoàn toàn bằng code cho kênh PC Life: 3–5 tin, có số thứ tự, tiêu đề lớn, ảnh chuyển động, hình minh hoạ hiện đúng lúc đọc, băng tin và nhạc hiệu.

## 1. Mục tiêu và người xem

| Mục | Nội dung |
|---|---|
| Người xem | Game thủ PC, muốn biết nhanh có gì mới |
| Mục tiêu | Xem hết video, bình luận số thứ tự của tin |
| Tỉ lệ đăng gợi ý | Khoảng 2 trên 10 video của kênh; ưu tiên game đông người chơi, không đăng kết quả giải đấu |
| Thời lượng | 40 đến 65 giây, khung 1080×1920, 30 hình/giây |
| Cách dựng | Chỉ "Dựng bằng code", ảnh thật có ghi chú |

## 2. Cấu trúc cảnh

| Cảnh | Giây | Hình | Lời đọc | Dữ liệu |
|---|---|---|---|---|
| hook | 4,6 trở lên | Lướt nhanh ảnh các tin, chữ BẢN TIN GAME, ngày | App đọc ngày, rồi câu mở đầu | `date`, `hook` |
| s1–s5 | 7 trở lên | Vệt màu quét kèm số, ảnh phóng chậm, tiêu đề hai dòng, hình minh hoạ, nguồn | 2–4 câu | `stories[]` |
| end | 5 trở lên | Câu hỏi, các tin đánh số | Mời bình luận | `end` |

Màu theo loại tin: cảnh báo đỏ, sự kiện vàng, cập nhật xanh dương, tin vui xanh lá.

## 3. Luật nội dung (code chặn)

- Tin nào cũng có tên nguồn, ngày, link `https://`; nguồn không được ra sau ngày của bản tin.
- Ảnh nào cũng có ghi chú: của ai, hay chỉ là ảnh minh hoạ.
- Hình minh hoạ đủ dữ liệu của kiểu đã chọn, hiện ở câu có thật.
- Không chữ nào thấp hơn y 1530.

Người viết tự giữ: chỉ nói điều nguồn có nói; tin chưa xác nhận phải nói rõ; không gán tội, không bôi xấu ai.

## 4. Giọng văn

Giọng phát thanh viên: khách quan, câu ngắn, gọi người xem là "bạn", không xưng "mình", không cảm thán. Prompt cho AI nằm trong `tin_game.prompt`.

## 5. Ảnh

Cạnh ngắn từ 700 px, nên từ 1080 px. Ưu tiên ảnh trong bộ báo chí của hãng game. Phần giữa ảnh luôn thấy; hai bên bị cắt khi ảnh ngang; chữ đè lên từ nửa dưới.

## 6. Tiêu đề, caption

- Tiêu đề: `Tin game 24/12: Silksong có bản mở rộng mới`
- Caption tự ghép: tiêu đề, các tin đánh số, câu mời bình luận, danh sách nguồn.

## 7. Duyệt trước khi đăng

- [ ] Mở từng link nguồn, tiêu đề và con số khớp
- [ ] Ngày của bản tin là ngày đăng
- [ ] Ghi chú ảnh đúng
- [ ] Tên game, tên hãng đọc đúng

## 8. Tập mẫu

`tools/video-tin-game/data/tin-game-01.json`, chỉ để xem hình, không dùng để đăng: hai tin (Deadlock, Silksong) mới ghi trang chủ của nguồn. Ảnh minh hoạ từ Pexels, giấy phép miễn phí.
