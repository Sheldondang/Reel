# Brief khuôn "Đại chiến VS" (dai-chien-vs)

Khuôn video dựng hoàn toàn bằng code. Hai phe hai màu chia đôi màn hình, thay nhau tung câu khịa kèm thanh số liệu có nguồn. Phe đang nói đẩy đường sét lấn sang phe kia. Không chấm điểm, không phân thắng thua: kết bằng câu hỏi để người xem cãi tiếp ở bình luận.

## 1. Mục tiêu và người xem

| Mục | Nội dung |
|---|---|
| Người xem | Anh em chơi PC, đang định mua hoặc có sẵn phe |
| Mục tiêu chính | Bình luận và chia sẻ |
| Mục tiêu phụ | Tỉ lệ xem hết, bấm link sản phẩm |
| Lịch đăng | Thứ 4 và thứ 7, thay cho kiểu slide của series So sánh 2 sản phẩm |
| Thời lượng | 35 đến 45 giây, khung 1080×1920, 30 hình/giây |
| Cách dựng | Chỉ "Dựng bằng code". Không dùng ảnh AI vì hay sai mẫu card, logo và chữ số |

## 2. Cấu trúc cảnh

| Cảnh | Giây | Hình | Lời đọc | Dữ liệu |
|---|---|---|---|---|
| hook | 3,4–4 | Hai sản phẩm lao vào nhau, bảng xung đột bật ra | Nêu chuyện vô lý nhất của cặp đấu | `hook.line1`, `line2` |
| 6–7 lượt khịa, hai phe xen kẽ | 4–5 mỗi lượt | Phe nói chiếm 2/3 màn hình, thanh hai phe nằm sát đường sét, huy hiệu đóng dấu | Một câu khịa, đáp lại câu ngay trước | `turns[]`: `side`, `line1`, `line2`, `bars`, `badge1`, `badge2`, `source` |
| end | 4,5–5 | Đường sét về giữa, hai sản phẩm húc nhau | "Phe nào đang tự an ủi mình?" hoặc câu cùng ý | `end.line1`, `line2` |

Mạch cãi: giá → thông số → FPS → điểm mạnh riêng của phe kia → phản đòn → đòn mạnh nhất → lật kèo. Câu sau phải bẻ câu trước.

### Kiểu thanh số liệu
Đã có (`bars[].style`): thanh liền (`thanh`) và thanh chia ô (`o`, hợp với VRAM và số khe). Số thấp hơn là tốt hơn (giá, nhiệt độ, điện) thì bật `low_wins`.
Làm thêm dần, ưu tiên hơn thêm phong cách: dãy khung hình, cân giá, đồng hồ nhiệt độ, công tơ điện, đường FPS theo thời gian, chi phí trên mỗi FPS.

### Bộ màu theo cặp đấu (`tools/video-dai-chien-vs/palettes.json`)
| Cặp | Phe a (trên) | Phe b (dưới) |
|---|---|---|
| AMD và RTX | do | xanh_la |
| AMD và Intel (CPU) | do | xanh_duong |
| Tản khí và tản nước | cam | xanh_duong |

## 3. Giọng văn
- Mỗi phe là một nhân vật cố chấp: nói ngắn, khịa vào lựa chọn, không xúc phạm người xem, không bịa lỗi cho hãng.
- Câu khịa đúng 2 dòng (`line1`, `line2`), mỗi dòng khoảng 14 đến 21 ký tự. Dòng 2 là câu đâm.
- `voice` viết toàn bằng chữ đọc được: số thành chữ, tên hãng và từ tiếng Anh phiên âm. Dùng bảng phiên âm của khuôn Huyền thoại, thêm: AMD "a em đê", RTX "rờ tê ích", RX "rờ ích", FPS "ép pê ét", ray tracing "rây trây xing", 16GB "mười sáu gờ".
- Được phép: "Rẻ là có lý do", "Toàn lựa game dễ". Không được: gọi người mua là ngu, nói sản phẩm hỏng khi không có nguồn.

## 4. Số liệu và nguồn
- Mỗi lượt khịa phải có số liệu và dòng nguồn trên màn hình. Mỗi phe phải thắng thật ít nhất một chỉ số ngoài giá.
- FPS ghi rõ game, độ phân giải và điều kiện (ray tracing, tạo khung hình). Hai số trên cùng một thanh phải cùng một bài đo.
- Số tự tính thì thêm dấu ≈ và ghi cách tính.
- Giá: cùng một cửa hàng, cùng dòng sản phẩm, kiểm trong vòng 2 ngày trước khi đăng, ghi ngày vào `sources[].checked`.
- Không dùng số "nghẽn X%" của trang tính bottleneck.

## 5. Ảnh
- Lấy ở Gallery trang hãng: ảnh chính diện mặt trước và mặt sau, PNG nền trong, tối thiểu 800 px.
- `front` bắt buộc, `back` không có thì dùng lại mặt trước. Studio tự canh giữa và chỉnh cỡ ảnh khi chọn từ Kho tư liệu.
- `fans`: tâm và bán kính từng quạt trên ảnh 800×800, đặt bằng cách bấm lên ảnh ở form. Sản phẩm không có quạt thì để trống.
- Ảnh hãng chỉ có nền đen hay trắng thì tách nền trước rồi mới đưa vào Kho tư liệu.

## 6. Prompt cho AI viết kịch bản
```
Viết kịch bản "Đại chiến VS" giữa {A} và {B} cho anh em chơi PC Việt Nam.
Chỉ dùng số liệu trong phần NGUỒN bên dưới, không thêm số nào khác.
Mở bằng chuyện vô lý nhất giữa hai món. Sau đó 6 đến 7 lượt, hai phe xen kẽ, câu sau bẻ câu trước.
Mỗi lượt: một câu khịa 2 dòng (dòng 2 là câu đâm), 1 đến 2 chỉ số để vẽ thanh, một huy hiệu ngắn, dòng nguồn, lời đọc một câu 12 đến 17 từ.
Mỗi phe phải thắng thật ít nhất một chỉ số ngoài giá. Không chấm điểm, không kết luận phe nào hơn.
Không xúc phạm người xem, không nói sản phẩm lỗi nếu nguồn không nói.
Lời đọc: số viết thành chữ, tiếng Anh phiên âm. Kết bằng câu hỏi khiến hai phe muốn vào cãi tiếp.
NGUỒN: {số liệu kèm link}
```

## 7. Tiêu đề, caption, bình luận ghim
- Tiêu đề: `{A} vs {B}: {chuyện vô lý}?`
- Caption: 1 câu xung đột, 1 dòng cho mỗi phe, nguồn và ngày kiểm giá, "giá có thể thay đổi", câu mời cãi.
- Bình luận ghim: "Phe đỏ hay phe xanh? Vào đây cãi tiếp 👇", kèm link hai sản phẩm nếu có.
- Hashtag: #sosanh #pcgaming và tên hai sản phẩm.

## 8. Hai vòng QC
Lỗi thì Studio không cho đi tiếp. Cảnh báo thì người duyệt quyết định. Mã: `dai_chien_vs.validate` (vòng 1), `template_qc.py` (vòng 2 và phần xác nhận).

### Vòng 1: trước khi dựng video (kịch bản và ảnh tĩnh)
Máy chấm khi lưu kịch bản và trước mỗi lần dựng; người duyệt xác nhận ở bước Xem trước, chưa xác nhận thì chưa dựng nháp và chưa tạo giọng.

| Máy chấm | Người duyệt xem |
|---|---|
| Hai phe khác màu, số lượt chênh tối đa 1 | Câu khịa có làm mình muốn cãi không |
| Chữ và số không tràn khung, phông đủ ký tự | Số liệu mở link nguồn ra thấy đúng |
| Mỗi lượt có thanh và nguồn, không phe nào thua hết | Đúng mẫu sản phẩm, đúng phiên bản |
| Lời đọc không còn chữ số, không có từ cấm | Ảnh tĩnh mỗi cảnh: chữ rõ, không đè sản phẩm |
| Giá có ngày kiểm trong 2 ngày | |

### Vòng 2: hình và tiếng
Máy đo trên bản nháp (chưa giọng) rồi đo lại trên bản cuối có giọng; người duyệt xác nhận ở bước Bản cuối, chưa xác nhận thì chưa gửi được sang Chờ duyệt, kể cả khi chạy Tự động.

| Máy đo | Người duyệt xem |
|---|---|
| Đúng khung hình, 30 hình/giây, 30–60 giây | 2 giây đầu có giữ được mình lại không |
| Không đoạn đen, không đứng hình, khung mở đầu không trống | Hình khớp lời đọc, thanh chạy đúng lúc đọc số |
| Độ to −16 đến −13 LUFS, đỉnh dưới −1 dBFS, không mất tiếng | Nghe bằng loa điện thoại: giọng rõ hơn nhạc, phát âm đúng |
| Giọng đọc đủ mọi cảnh (bản cuối) | Tắt tiếng vẫn hiểu nội dung |

Dựng lại bản cuối hoặc đổi nhạc thì phải xác nhận lại vòng 2.

## 9. Ví dụ đã duyệt phần hình
Tập AMD RX 9060 XT đấu RTX 5060 Ti: `tools/video-dai-chien-vs/data/amd-vs-rtx.json`, video `media/sample.mp4` (chưa có giọng). Lời đọc trong file là đề xuất, chủ kênh chưa duyệt; giá chưa kiểm lại nên muốn làm thành tập thật phải kiểm giá trước.
