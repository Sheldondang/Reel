# Brief khuôn "Review 3D" (review-3d)

Chủ kênh đã duyệt phần hình ngày 2026-12-24 từ bản mẫu AULA F75 dài 69 giây. Quyết định: [2026-12-24-review-3d-template](../decisions/2026-12-24-review-3d-template.md).

## 1. Mục tiêu và người xem

| Mục | Nội dung |
| --- | --- |
| Dạng video | Review một sản phẩm, dọc 9:16, 45–80 giây, không bao giờ quá 90 giây |
| Người xem | Người đang phân vân có nên mua món này không |
| Người xem nhận được | Điểm hay, điểm chưa ổn, ai nên mua và ai nên tìm món khác |
| Đo bằng | Xem hết, bình luận chọn màu hoặc phiên bản, bấm link |
| Loại hàng | Mọi loại: bàn phím, chuột, card, màn hình, tai nghe, vỏ máy, ghế… |

## 2. Cấu trúc cảnh

| Cảnh | Hình | Lời đọc |
| --- | --- | --- |
| `hook` | Sản phẩm bay vào cùng tên lớn, rồi bức tường màu và câu hỏi lớn | Món gì, vì sao đáng xem, nói rõ là chưa cầm tận tay |
| `p1`…`p6` (3–6 ý, nên 4–5) | 1–4 ảnh thật mỗi ý, dưới ảnh có thể có bảng số | Mỗi ý một điều người mua thật sự hỏi |
| Ý chê (đặt cuối) | Nền ngả đỏ, ô đỏ chỉ chỗ chưa ổn | Chê theo nguồn nào thì nói tên nguồn đó |
| `end` | Hai cột "Nên xem nếu" và "Tìm món khác nếu", rồi bức tường màu đánh số | Trả lời có nên mua, rồi mời bình luận |

Bảng số (`panel`): `rows` dòng tên và giá trị, `bars` thanh có số (FPS), `numbers` 2–3 số lớn, `steps` danh sách đánh số, `big` một dòng lớn.

### Chọn ý theo loại hàng

| Loại | Ý nên có | Bảng hợp |
| --- | --- | --- |
| Bàn phím | Kích thước, cảm giác gõ, tiếng, kết nối | `numbers` lực nhấn, hành trình |
| Chuột | Cỡ tay và kiểu cầm, cảm biến, pin, độ nặng | `numbers` gam, DPI, giờ pin |
| Card đồ họa | FPS từng game kèm độ phân giải, chiều dài, đầu nguồn | `bars` FPS |
| Màn hình | Tấm nền, tần số quét, độ sáng, cổng cắm | `rows` |
| Tai nghe | Chất âm theo bài đo, mic, đeo lâu, pin | `rows` |
| Vỏ máy, tản nhiệt | Vừa main và card nào, luồng gió, độ ồn | `rows`, `steps` |

## 3. Giọng văn

- Xưng mình, gọi anh em, như kể cho bạn nghe. Câu nào cũng đủ ý, không cộc lốc, không đọc như bảng thông số.
- Mỗi cảnh 25–45 từ. Số viết thành chữ; tiếng Anh viết theo cách đọc: switch = suýt, FPS = ép pê ét, Type-C = tai xi, PBT = pê bê tê, 16GB = mười sáu gờ, 1080p = mười tám mươi pê, Windows = Uyn đâu, Mac = mác, Bluetooth = blu tút.
- `|` sang câu mới và đổi hình; `/` chỉ đổi phụ đề. Phụ đề viết đúng chính tả, có số và tên gốc, chia bằng đúng các dấu đó.
- Không giả vờ đã cầm hay đã dùng. Không dùng: đỉnh cao, vượt trội, siêu phẩm, không chỉ… mà còn, quá xứng đáng.

## 4. Số liệu và nguồn

- Thông số lấy ở trang hãng. Lời khen chê lấy ở bài đánh giá có tên, mở bài gốc mà đọc.
- FPS ghi tên game, độ phân giải và có bật ray tracing không.
- Có dòng "Giá" thì phải có nguồn giá và ngày kiểm trong vòng 2 ngày.
- Chỉ một nguồn gặp lỗi thì nói "có người gặp", không nói như lỗi chung.

## 5. Ảnh

- 10–16 ảnh khác nhau từ trang của hãng: mặt trước, cạnh, sau, đáy, cận chi tiết, từng màu. Dưới 8 ảnh thì Studio cảnh báo.
- Ưu tiên ảnh nền trong cho cảnh mở đầu, kết và tường màu; ảnh có nền dùng cho chi tiết và cảnh sử dụng.
- Bật "Khối 3D" cho món dẹt chụp thẳng từ trên (bàn phím, bàn di). Ảnh chụp nghiêng sẵn thì để tắt.
- Tường màu chỉ để loại shop đang bán.

## 6. Prompt cho AI viết kịch bản

Prompt nằm trong code (`review_3d.prompt`) vì gắn với định dạng dữ liệu; nhóm chỉ dán tên sản phẩm và nguồn vào ô Ý tưởng:

```text
Review [tên sản phẩm, đúng phiên bản].
Thông số hãng: [dán thông số] (link)
Bài đánh giá 1: [ý khen, ý chê] (link)
Bài đánh giá 2: [ý khen, ý chê] (link)
Giá đang bán: [số] kiểm ngày [2026-12-24] (link)
```

## 7. Tiêu đề, caption, bình luận ghim

- Tiêu đề: "Review [tên]: [câu hỏi người mua hay hỏi]?"
- Caption app tự ghép từ các ý, mục nên xem và câu hỏi; sửa lại trước khi gửi duyệt.
- Bình luận ghim: link sản phẩm và câu "Anh em chọn số mấy?".

## 8. Hai vòng QC

| Vòng | Máy chặn | Người xác nhận |
| --- | --- | --- |
| 1, trước bản nháp và giọng | Thiếu ảnh, chữ số trong lời đọc, dấu lời đọc và phụ đề lệch, giá quá 2 ngày, từ cấm, quá 90 giây, chữ bị thu quá nhỏ | Lời đọc gần gũi, đúng nguồn, đúng ảnh, đúng màu đang bán |
| 2, trước khi gửi duyệt | Khung hình, 30–90 giây, đoạn đen, đứng hình, mất tiếng, độ to | Mở đầu cuốn, ảnh khớp lời, giọng rõ hơn nhạc, tắt tiếng vẫn hiểu |

## 9. Tập mẫu

| Tập | File | Tình trạng |
| --- | --- | --- |
| AULA F75 (bàn phím) | `tools/video-review-3d/data/aula-f75.json` | Chủ kênh đã duyệt hình và lời đọc |
| ASUS Dual RX 9060 XT (card) | `tools/video-review-3d/data/rx-9060-xt.json` | Chứng minh khuôn hợp hàng khác; mới có 5 ảnh, lời đọc chưa duyệt |

## Vùng an toàn

Mọi chữ nằm trên y 1530 (đáy phụ đề của mọi video, `reels_render/layout.py`), vì dưới đó tên trang và chú thích của Reels, TikTok che mất. Khung nào có chữ thấp hơn thì bước ảnh tĩnh báo lỗi và chặn vòng QC 1.
