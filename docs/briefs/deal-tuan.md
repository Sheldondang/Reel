# Brief khuôn "Deal tuần" (deal-tuan)

Khuôn video dựng hoàn toàn bằng code cho series Deal tuần: mỗi món một màn dưới dây đèn, ảnh không nền nổi thẳng trên video, tem giá hiện đúng lúc đọc giá. Cố ý ít chuyển động (chủ kênh chốt 24/12/2026): người xem cần nhìn rõ món và giá.

## 1. Mục tiêu và người xem

| Mục | Nội dung |
|---|---|
| Người xem | Anh em muốn biết tuần này món PC nào đáng mua |
| Mục tiêu chính | Bấm link sản phẩm |
| Mục tiêu phụ | Lưu video, bình luận món muốn săn tuần sau |
| Lịch đăng | Thứ 6 |
| Thời lượng | 35 đến 50 giây, khung 1080×1920, 30 hình/giây |
| Cách dựng | Chỉ "Dựng bằng code", ảnh sản phẩm thật |

## 2. Cấu trúc cảnh

| Cảnh | Giây | Hình | Lời đọc | Dữ liệu |
|---|---|---|---|---|
| hook | 3,4 trở lên | Tên series, số món, hạn deal | Tuần này mấy món, đến ngày nào | `hook`, `valid_until` |
| i1–i5 | 5 trở lên | Ảnh món không nền, 1–2 nhãn, tem giá đóng xuống | Câu giới thiệu, rồi app tự đọc giá | `items[]` |
| end | 5,4 trở lên | Bảng giá cả tuần, câu hỏi | Nhắc link, hỏi tuần sau săn gì | `end` |

## 3. Luật nội dung (code chặn)

- Giá phải kiểm hôm nay hoặc hôm qua (`checked`); deal chưa quá hạn (`valid_until`).
- Giá tham khảo chỉ điền khi có thật và cao hơn giá deal. Gọi là "giá tham khảo", không gọi "giá gốc".
- 3–5 món, không trùng link, món nào cũng có ảnh. Tên trên màn đúng phân loại của giá.
- Lời đọc không còn chữ số, không có từ cấm của nhóm.

## 4. Giọng văn

Xưng mình, gọi anh em. Câu ngắn, nói thật điều cần lưu ý (chưa kèm quạt, phải có card rời). Không nói "rẻ nhất", không nói phần trăm giảm khi không có giá tham khảo. Không đọc giá trong câu giới thiệu vì app đọc ngay sau đó.

Prompt cho AI nằm trong `deal_tuan.prompt`.

## 5. Ảnh

PNG nền trong, ưu tiên theo thứ tự: Kho tư liệu, trang sản phẩm của hãng, nhà phân phối, ảnh shop. Cạnh dài từ 1200 px, viền tách sạch vì ảnh không có khung nền che. Đúng phân loại đang bán: case bán không quạt thì không dùng ảnh có quạt.

## 6. Tiêu đề, caption

- Tiêu đề: `Deal tuần #02: 5 món ráp PC, đến hết 3/1`
- Caption tự ghép: tiêu đề, hạn, giá từng món, "Giá sau ưu đãi có thể thay đổi.", câu hỏi, "(có link tiếp thị)".

## 7. Duyệt trước khi đăng

- [ ] Mở từng link: đúng giá, đúng phân loại
- [ ] Ảnh đúng mẫu
- [ ] Tem giá hiện đúng lúc đọc giá
- [ ] Đủ link ở bình luận

## 8. Tập mẫu

`tools/video-deal-tuan/data/deal-tuan-01.json`. Giá trong tập mẫu là giá lưu trong kho ngày 4/12/2026, chỉ để xem hình, không dùng để đăng.
