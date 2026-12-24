# Brief khuôn "Hàng rẻ có dùng được không" (hang-re)

Khuôn video dựng hoàn toàn bằng code cho series Hàng rẻ: một món giá rẻ đặt trên bàn kiểm, từng mục được đánh ✓ hoặc ✕, cuối cùng đóng dấu lớn. Ảnh không nền, cố ý ít chuyển động (chủ kênh chốt hướng này ở khuôn Deal tuần, 24/12/2026).

## 1. Mục tiêu và người xem

| Mục | Nội dung |
|---|---|
| Người xem | Anh em ít tiền, sợ mua phải đồ dở |
| Mục tiêu | Xem hết video, bấm link |
| Lịch đăng | Thứ 5 |
| Thời lượng | 35 đến 55 giây, khung 1080×1920, 30 hình/giây |
| Cách dựng | Chỉ "Dựng bằng code", ảnh sản phẩm thật |

## 2. Cấu trúc cảnh

| Cảnh | Giây | Hình | Lời đọc | Dữ liệu |
|---|---|---|---|---|
| hook | 4,4 trở lên | Ảnh món, tên, giá hiện đúng lúc đọc | Món gì, dùng được không, rồi app đọc giá | `product`, `hook` |
| c1–c4 | 5,4 trở lên | Ảnh của mục, vệt quét, dòng của mục, dấu ✓/✕ | Kiểm gì, vì sao, rồi app đọc "Đạt." hoặc "Không đạt." | `checks[]` |
| final | 6 trở lên | Dấu lớn, hợp với ai, không hợp với ai | App đọc kết luận, rồi câu giải thích | `final` |
| end | 3,6 trở lên | Giữ dấu, câu hỏi | Câu khảo sát | `end` |

Màu dấu: ĐÁNG MUA xanh, TẠM ĐƯỢC cam, BỎ QUA đỏ.

## 3. Luật nội dung (code chặn)

- Mỗi mục kiểm có `source`: link, hoặc "tự thử".
- Ít nhất một mục không đạt, hoặc ghi `no_fail_reason`.
- Không nói đã dùng thử nếu không mục nào có nguồn "tự thử".
- BỎ QUA thì caption không mời mua món đó, chỉ nhắc `replacement`.
- Giá kiểm hôm nay hoặc hôm qua.

## 4. Giọng văn

Xưng mình, gọi anh em. Câu ngắn, giải thích thuật ngữ trong nửa câu, nói thẳng điểm yếu. Prompt cho AI nằm trong `hang_re.prompt`.

## 5. Ảnh

PNG nền trong, viền sạch, ưu tiên ảnh Gallery của hãng. Một ảnh chính, thêm ảnh riêng cho mục cần nhìn kỹ (đế tản, cổng cắm). Món đứng sát mặt bàn, nên ảnh bị cắt ngang ở cạnh dưới vẫn dùng được.

Món có quạt thì điền `fan` để cánh quay trên ảnh; cần ảnh thấy trọn vòng cánh.

## 6. Tiêu đề, caption

- Tiêu đề: `Hàng rẻ #01: Tản 490 nghìn dùng được không?`
- Caption tự ghép: tiêu đề, món và giá, từng mục kèm ✅/❌, kết luận, câu hỏi, "(có link tiếp thị)".

## 7. Duyệt trước khi đăng

- [ ] Nguồn từng mục mở được và khớp chữ trên màn
- [ ] Có ít nhất một điểm trừ thật
- [ ] Dấu hiện đúng lúc đọc
- [ ] Giá và phân loại đúng với link

## 8. Tập mẫu

`tools/video-hang-re/data/hang-re-01.json`. Thông số lấy từ trang ID-COOLING và Intel. Giá là giá lưu trong kho ngày 4/12/2026, chỉ để xem hình, không dùng để đăng.
