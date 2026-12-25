# Brief khuôn "Mẹo 30 giây" (meo-30s)

Mỗi tập trả lời đúng **một vấn đề** PC trong 30–40 giây: vấn đề, vì sao, cách sửa, kết quả bằng số, rồi khảo sát anh em. Ảnh sản phẩm thật trong cảnh 3D, luôn có chuyển động.

## Mục tiêu và người xem

| Mục | Chốt |
| --- | --- |
| Mục tiêu | Theo dõi kênh (theo cấu hình series `meo_30s`) |
| Người xem | Anh em tự ráp hoặc đang dùng PC chơi game, chưa rành kỹ thuật |
| Đo bằng | Lượt lưu, tỷ lệ xem hết, số bình luận trả lời khảo sát |
| Ngày đăng | Chủ nhật |

## Các cảnh

| Cảnh | Giây gốc | Hình | Dữ liệu |
| --- | --- | --- | --- |
| Vấn đề | 4 | Ảnh thật bay vào, số trên hộp rơi xuống số thực tế | `problem` |
| Vì sao (1–2) | 4 mỗi cảnh | Máy quay lướt vào chỗ lỗi, dấu ✕, hai thẻ thông số hoặc thanh số liệu | `causes[]` |
| Cách sửa (1–3) | 4,8 mỗi cảnh | Thanh RAM nhấc lên, cắm sang đúng khe; hoặc phím bấm và công tắc bật | `fixes[]` |
| Kết quả | 5 | Số lớn chạy tăng, tối đa 3 thanh trước và sau, tem | `result` |
| Khảo sát | 4,4 | "Anh em nào bị giống vậy không?" với hai nút | `survey` |

Cảnh dài theo giọng. Giọng ngắn hơn thì cảnh giữ giây gốc, nên tập nào cũng đủ chuyển động.

## Hai cảnh 3D (`stage`)

- `khe_ram`: main ASUS TUF B760M-PLUS D4, RAM Corsair LPX và CPU i5-14400F của khuôn Ráp PC. Dùng cho mẹo về khe RAM. Ảnh là RAM DDR4, nên số liệu của tập phải là DDR4.
- `anh`: ảnh sản phẩm chọn từ Kho tư liệu, xoay trong không gian. Dùng cho mọi mẹo khác; từng bước có thể có ảnh riêng.

## Nhịp chuyển động

- Máy quay luôn trôi, chuyển cảnh trong cùng không gian 3D, không cắt sang nền trống.
- Thanh RAM cắm xuống trong 0,3–0,5 giây, có rung nhẹ, tia sáng và tiếng cạch.
- Mỗi cảnh chữ hiện dần, thanh số liệu có vệt sáng quét; phụ đề hiện từng cụm, từ khoá màu vàng.

## Giọng và nhạc

Tập mới tự nhận giọng **Hải Đăng**, tốc độ **1.25** và bài **Nhạc GG Setup** trong Thư viện nhạc. Đổi được cho từng tập.

## Giọng văn

Gọi anh em, câu ngắn, không lên lớp, không chào hỏi. Cả tập 130–155 âm tiết. Phiên âm: XMP = ích em pi, EXPO = ếch pô, BIOS = bai ốt, CPU = xê pê u, Delete = đi lít. Prompt cho AI nằm trong `meo_30s.prompt`.

## Trước khi duyệt

- Mở từng link nguồn, đối chiếu với số trên màn.
- Số tính ra phải ghi "lý thuyết" và cách tính; không hứa mức tăng FPS khi không có bài đo.
- Việc tùy từng máy có câu nhắc xem sách của main; mẹo rủi ro có dòng cảnh báo.
- Nghe bằng loa điện thoại: phiên âm đúng, giọng rõ hơn nhạc.

## Tập mẫu

`tools/video-meo-30s/data/meo-01.json`: RAM 3200 sao chạy 2133. Mức SPD 2133 và 3200 theo trang Corsair Vengeance LPX, khe A2/B2 theo Corsair. Băng thông là số tính: MT/s × 8 byte × số kênh.
