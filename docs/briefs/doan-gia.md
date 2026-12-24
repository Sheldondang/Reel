# Brief khuôn "Đoán giá linh kiện" (doan-gia)

Khuôn video dựng hoàn toàn bằng code cho series Đoán giá: người xem chọn A, B hay C trước khi hết 3 giây, rồi mới mở giá. Ảnh không nền, ít chuyển động, quạt của card và tản thì quay.

## 1. Mục tiêu và người xem

| Mục | Nội dung |
|---|---|
| Người xem | Anh em thích đố vui, hay xem giá linh kiện |
| Mục tiêu chính | Bình luận đáp án và điểm |
| Mục tiêu phụ | Xem hết video |
| Lịch đăng | Chủ nhật |
| Thời lượng | 35 đến 60 giây, 3 món là vừa |
| Cách dựng | Chỉ "Dựng bằng code", ảnh sản phẩm thật |

## 2. Cấu trúc cảnh

| Cảnh | Giây | Hình | Lời đọc | Dữ liệu |
|---|---|---|---|---|
| hook | 3,6 trở lên | Tên trò, món thứ nhất, bảng giá che dấu hỏi | Luật chơi | `hook` |
| g1–g4 | 13 trở lên | Món trên bục, ba lựa chọn, đếm 3-2-1, số quay, đáp án xanh | Giới thiệu; app đọc lựa chọn, im lặng đếm ngược, app đọc đáp án và giá; câu bình | `items[]` |
| end | 4,2 trở lên | Bảng đáp án | Hỏi đúng mấy món | `end` |

## 3. Luật nội dung (code chặn)

- Không lộ giá trước lúc mở, kể cả tiêu đề, caption và ảnh bìa.
- Một lựa chọn là giá thật làm tròn; các lựa chọn cách nhau ít nhất 15% giá thật.
- Đáp án không phải món nào cũng cùng một chữ.
- Đếm ngược 2,7 giây. Giá kiểm hôm nay hoặc hôm qua.

## 4. Giọng văn

Xưng mình, gọi anh em. Mỗi món một câu dưới 12 từ, câu bình dưới 8 từ. Prompt cho AI nằm trong `doan_gia.prompt`.

## 5. Ảnh

PNG nền trong, viền sạch, ưu tiên ảnh hãng, đúng phân loại của giá. Ảnh thấy trọn vòng cánh thì đặt quạt quay được.

## 6. Tiêu đề, caption

- Tiêu đề: `Đoán giá linh kiện #01: Ba món này bao nhiêu tiền?`
- Caption tự ghép: tiêu đề, tên các món, câu hỏi, "(có link tiếp thị)". Không ghi giá.

## 7. Duyệt trước khi đăng

- [ ] Ảnh bìa không lộ giá
- [ ] Giá trên màn khớp link, đúng phân loại
- [ ] Số dừng đúng lúc đọc giá

## 8. Tập mẫu

`tools/video-doan-gia/data/doan-gia-01.json`. Giá là giá lưu trong kho ngày 4/12/2026, chỉ để xem hình, không dùng để đăng.
