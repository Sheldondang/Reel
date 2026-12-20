# Brief khuôn video Huyền thoại PC

Cập nhật 20/12/2026 · Chủ brief: Quang Đăng Trần · Khuôn: `tools/video-huyen-thoai-3d` (template_key `huyen-thoai-3d`)

Brief quy định nội dung (AI viết gì, giọng văn, nguồn, ảnh). Khuôn (code, `schema.json`) quy định hình và định dạng dữ liệu. Đổi khuôn thì cập nhật brief trong cùng PR.

## Mục tiêu và người xem

Mỗi tập Huyền thoại PC kể lại một linh kiện từng gắn với tuổi trẻ game thủ Việt, trong 35–60 giây, để kéo bình luận "điểm danh" và chia sẻ kỷ niệm.

| Mục | Nội dung |
| --- | --- |
| Người xem | Game thủ 9x, đầu 2k, từng ráp máy, ngồi quán nét giai đoạn 2014–2020 |
| Kênh | Reels Facebook, TikTok, YouTube Shorts · khung dọc 9:16 |
| Khuôn trên Studio | Video mẫu › Huyền thoại phần cứng 3D, nhóm PC Shopee |
| Cách làm | AI chỉ viết dữ liệu một tập (JSON), code dựng hình, Studio tạo giọng và dựng bản cuối |
| Đo thành công | Lượt bình luận điểm danh, tỉ lệ xem hết, lượt chia sẻ |
| Sản phẩm ưu tiên | Card đồ họa, sau đó CPU, SSD; ví dụ GTX 1060, GTX 1050 Ti, RX 580, GTX 970, Xeon E5-2680 v2 |

## Cấu trúc video 7 cảnh

Mọi tập đi đúng 7 cảnh theo thứ tự dưới đây; mỗi cảnh một đoạn lời đọc, cảnh tự dài ra theo giọng.

| # | Cảnh | Thời lượng gốc | Hình trên màn | Lời đọc nên nói | Dữ liệu cần |
| --- | --- | --- | --- | --- | --- |
| 1 | Mở đầu (`hook`) | 4,5 giây | Ảnh hộp thật hoặc card 3D, nhãn HUYỀN THOẠI #số, tên sản phẩm, tagline | Gợi thanh xuân, đọc tên sản phẩm | `product`, `tagline`, `hero_image` |
| 2 | Ra mắt (`launch`) | 5 giây | Năm ra mắt đếm lên, giá khởi điểm, nguồn giá | Thời điểm ra mắt, bối cảnh anh em lúc đó | `launch.year`, `launch.price`, `launch.source` |
| 3 | Thông số (`specs`) | 7 giây | Ảnh mặt trước, 5 đường chỉ thông số | Điểm đáng nhớ nhất của thông số | `specs[]` (5 ô, nhãn ≤ 32 ký tự), `spec_image`, `spec_footer` |
| 4 | So sánh (`compare`) | 5 giây | Hai thanh so sánh (giá hoặc điện năng), câu chốt | Vì sao nó thành huyền thoại, những tựa gêm nó gánh | `compare.a/b/unit/verdict/note` |
| 5 | Số lớn (`big_stat`) | 4,5 giây | Một số to (59 tháng, 10 năm…), mốc thời gian | Sức sống bền bỉ, quán nét, phòng trọ | `big_stat.value/label/from/to/note` |
| 6 | Hôm nay (`today`) | 4,5 giây | Số liệu hiện tại, các dòng ✓ ✗ | Bây giờ còn dùng được gì, giọng nhẹ nhàng | `today.stat_value`, `today.rows[]`, `today.verdict` |
| 7 | Kết (`poll`) | 4 giây | ANH EM ĐIỂM DANH, ảnh hộp nhỏ, nút ĐÃ DÙNG / CHƯA | Lời tạm biệt thanh xuân, rủ điểm danh và kể chuyện | `poll.title/question/a/b/note` |

Tổng thời lượng gốc 34,5 giây; với giọng Trí Phương tốc độ 1.1–1.25 thường ra 45–60 giây.

## Giọng văn và cách viết lời đọc

Giọng kể chuyện cũ của một người anh em: mềm mại, hoài niệm, chân thực, không phải bản tin thông số.

- Gợi ký ức cụ thể: thanh xuân 9x, đầu 2k, quán nét, phòng trọ sinh viên, chắt chiu từng đồng nâng cấp máy, máy văn phòng lên đời chơi game, những đêm chạy bo, hai mùa bão coin.
- Đọc tên sản phẩm ở câu mở và câu kết; giữa chừng gọi "em nó", "con cạc này".
- Câu có nhịp chậm, ngắt bằng dấu ba chấm (…) như đang nhớ lại; kết bằng lời tạm biệt thanh xuân và rủ điểm danh.
- Mỗi câu một ý thật (một con số, một ký ức, một chi tiết của con card); không câu chốt lặp ý, không sáo rỗng.
- Mỗi cảnh tối đa 220 ký tự lời đọc.
- Kịch bản người dùng tự viết thì giữ nguyên văn, chỉ chia vào cảnh và đổi cách viết cho giọng đọc.

Lời đọc viết đúng như cần đọc: số viết thành chữ ("hai không mười sáu"), số hiệu đọc từng chữ số (1060 là "một không sáu không", 1050 Ti là "một không năm không ti ai"). Chữ trên màn hình vẫn viết bình thường (GTX 1060, 6GB).

| Gốc | Đọc | Gốc | Đọc |
| --- | --- | --- | --- |
| GTX | gờ tê ích | RTX | rờ tê ích |
| card | cạc | series | sê ri |
| PC | pi xi | NVIDIA | en vi đi a |
| CUDA | cu đa | GB | ghi ga bai |
| VRAM | vê ram | Steam | xờ tim |
| game | gêm | eSport | i xờ pót |
| AAA | tríp bồ ây | DLSS | đê e lờ ét ét |
| Ray Tracing | rây trây xinh | Pascal | pát xcan |
| driver | đrai vơ | mainboard | men bo |
| case | kây | team | tim |
| coin | coi | PUBG | pắp gi |
| GTA V | gờ tê a năm | CS:GO | xi ét gô |
| The Witcher 3 | Đờ Uýt chơ ba | | |

Từ mới chưa có trong bảng: phiên âm theo cách anh em Việt hay nói và báo người duyệt.

## Dữ liệu, số liệu và nguồn

Mọi con số trên màn hình và trong lời đọc phải có nguồn kiểm chứng được, ghi trong `sources`.

- Nguồn được dùng: trang NVIDIA, AMD, Intel; trang sản phẩm của hãng card (MSI, ASUS, Gigabyte); khảo sát phần cứng Steam; bài review lớn (AnandTech, Tom's Hardware…).
- Dùng số chung của cả dòng (bản gốc). Ảnh là bản tùy biến có chi tiết khác (đầu cấp nguồn, xung nhịp) thì ghi "bản gốc" trong nhãn và lời đọc.
- Không bịa con số kiểu "hàng triệu", "7/10 người". Câu cảm xúc của người viết thì giữ, số chưa kiểm chứng thì báo người duyệt.
- Số liệu thay đổi theo thời gian (tỉ lệ Steam, driver) ghi rõ tháng năm khảo sát.
- Cảnh So sánh chọn đúng một điểm làm nên huyền thoại: rẻ mà mạnh (giá), tiết kiệm điện (W), hay bền (năm tuổi).

## Ảnh thật sản phẩm và phong cách dựng

Mỗi tập dùng ảnh trang hãng (tab Gallery) và một phong cách dựng; thiếu ảnh thì khuôn tự dùng card 3D.

| Ảnh | Dùng ở cảnh | Cách lấy |
| --- | --- | --- |
| Hộp kèm card | Mở đầu, Kết | Gallery trang hãng, ưu tiên bản 2 quạt phổ biến (MSI Gaming X, ASUS Strix, Gigabyte G1) |
| Mặt trước chụp thẳng | Thông số (đường chỉ) | Cùng Gallery; đặt điểm neo quạt trái, quạt phải, PCIe, nguồn, RGB |
| Chụp nghiêng, mặt lưng, cổng | Dự phòng cho phong cách dùng nhiều ảnh | Cùng Gallery |

- Khuôn chỉ nhận PNG nền trong. Ảnh hãng thường đã trong suốt; webp thì đổi sang PNG, giữ kênh trong suốt, cắt sát viền.
- Tên file `<sanpham>_<vai-tro>.png` (ví dụ `gtx1050ti_hop.png`), thư mục `huyen-thoai` trong Kho tư liệu.
- Không lấy ảnh trang review, Google Ảnh hay ảnh có watermark.
- Phong cách được phép cho khuôn này: VHS hoài niệm, Tạp chí công nghệ, Phim tài liệu, Thẻ bài sưu tầm, Game 8-bit, Hồ sơ mật, BIOS khởi động, Bảng xếp hạng Tier (trường `style_pack`, `auto` thì chọn theo tên sản phẩm).

## Prompt dán cho AI viết kịch bản

Dán khối dưới vào prompt của mẫu Huyền thoại trên Studio. Định dạng JSON do code quy định (schema.json), prompt chỉ lo nội dung và giọng văn.

```markdown
Bạn viết dữ liệu cho một tập "Huyền thoại PC": video dọc 35–60 giây kể lại một linh kiện từng gắn với tuổi trẻ game thủ Việt 9x, đầu 2k. Người xem từng ráp máy, ngồi quán nét. Mục tiêu: họ nhớ lại và bình luận điểm danh.

SẢN PHẨM: {tên sản phẩm} · TẬP: {số tập}

CẤU TRÚC: đúng 7 cảnh, mỗi cảnh một đoạn lời đọc tối đa 220 ký tự:
1. hook: gợi thanh xuân, ĐỌC TÊN SẢN PHẨM ngay câu này.
2. launch: thời điểm ra mắt và giá, kèm bối cảnh anh em lúc đó (chắt chiu tiền nâng cấp máy...).
3. specs: điểm đáng nhớ nhất của thông số, không đọc hết 5 ô.
4. compare: vì sao thành huyền thoại (rẻ mà mạnh / tiết kiệm điện / bền), những tựa gêm nó gánh.
5. big_stat: một con số lớn có nguồn (tháng top Steam, năm tuổi...), gắn với quán nét, phòng trọ.
6. today: bây giờ còn dùng được gì, giọng nhẹ nhàng, không chê bai.
7. poll: lời tạm biệt thanh xuân, ĐỌC LẠI TÊN SẢN PHẨM, rủ điểm danh và kể chuyện (hồi đó mua giá bao nhiêu, ráp với gì).

GIỌNG VĂN: kể chuyện cũ của một người anh em, mềm mại, hoài niệm, chân thực. Xưng "anh em", "chúng ta"; gọi sản phẩm "em nó", "con cạc này". Câu có nhịp chậm, có thể ngắt bằng "…". Mỗi câu một ý thật (số liệu, ký ức, chi tiết sản phẩm). Không sáo rỗng, không câu chốt lặp ý, không giọng bản tin.

LỜI ĐỌC VIẾT ĐÚNG NHƯ CẦN ĐỌC:
- Số viết thành chữ: "hai không mười sáu", "hai trăm bốn mươi chín đô", "một phẩy bốn phần trăm".
- Số hiệu đọc từng chữ số: 1060 = "một không sáu không", 1050 Ti = "một không năm không ti ai", 980 = "chín tám không".
- Phiên âm: GTX=gờ tê ích, RTX=rờ tê ích, card=cạc, series=sê ri, PC=pi xi, NVIDIA=en vi đi a, CUDA=cu đa, GB=ghi ga bai, VRAM=vê ram, Steam=xờ tim, game=gêm, eSport=i xờ pót, AAA=tríp bồ ây, DLSS=đê e lờ ét ét, Ray Tracing=rây trây xinh, Pascal=pát xcan, driver=đrai vơ, mainboard=men bo, case=kây, team=tim, coin=coi, PUBG=pắp gi, GTA V=gờ tê a năm, CS:GO=xi ét gô, The Witcher 3=Đờ Uýt chơ ba.
- Chữ trên màn hình (product, specs, nhãn...) viết bình thường: GTX 1060, 6GB.

SỐ LIỆU: chỉ dùng số có nguồn kiểm chứng (NVIDIA/AMD/Intel, trang hãng, Steam Hardware Survey, review lớn), ghi từng nguồn vào sources kèm tháng năm. Dùng số bản gốc của dòng; chi tiết riêng của bản tùy biến thì ghi "bản gốc". Không bịa số kiểu "hàng triệu người". Nhãn thông số tối đa 32 ký tự.

VÍ DỤ CÂU MỞ ĐÃ DUYỆT:
- "Có một chiếc cạc đồ họa từng gánh cả tuổi trẻ của anh em chín x, mà chẳng cần đến một sợi dây nguồn phụ nào: gờ tê ích một không năm không ti ai."
- "Nếu phải chọn ra một chiếc cạc đồ họa đã định hình cả thanh xuân của thế hệ gêm thủ chín x, đầu hai k… thì câu trả lời chắc chắn chỉ có thể là: gờ tê ích một không sáu không bản sáu ghi ga bai."

Trước khi trả kết quả, tự rà lại: đủ 7 cảnh, câu mở và câu kết có tên sản phẩm, không còn từ tiếng Anh chưa phiên âm trong lời đọc, mỗi cảnh ≤ 220 ký tự, mọi con số có trong sources.
```

## Tiêu đề, caption, hashtag, bình luận ghim

Tiêu đề luôn có "Huyền thoại PC #số" và một lời rủ điểm danh.

| Ô | Mẫu (tập GTX 1060) |
| --- | --- |
| Tiêu đề | Ai từng ráp máy với GTX 1060 thì điểm danh! \| Huyền thoại PC #01 |
| Caption | Mở màn series Huyền thoại PC. GTX 1060 6GB ra mắt mùa hè 2016, giá chỉ từ 249 USD, đứng đầu khảo sát phần cứng Steam suốt 59 tháng liền… Anh em từng dùng bản 3GB hay 6GB? Hồi đó ráp chung với con chip gì? |
| Hashtag (6–8 cái) | #HuyenThoaiPC (luôn có) #GTX1060 #PCGaming #BuildPC #CardDoHoa #HoaiNiem #ThanhXuan #QuanNet |
| Bình luận ghim | Điểm danh nào anh em, ai từng dùng GTX 1060 thì comment "ĐÃ DÙNG" kèm cấu hình hồi đó nhé! |

Caption kết bằng một câu hỏi về kỷ niệm (giá mua, cấu hình, bản nào) để kéo bình luận dài.

## Checklist duyệt trước khi đăng

Gom mọi chỗ cần sửa rồi lưu kịch bản một lần, vì mỗi lần lưu là phải tạo lại giọng (tốn phí).

- [ ] Câu mở và câu kết có đọc tên sản phẩm
- [ ] Không còn từ tiếng Anh chưa phiên âm trong lời đọc; số hiệu đọc từng chữ số
- [ ] Mọi con số có nguồn trong sources; chi tiết bản tùy biến ghi "bản gốc"
- [ ] Ảnh hộp và ảnh mặt trước đã gắn, nền trong, không watermark
- [ ] Ảnh khung cảnh Thông số: đường chỉ trỏ đúng quạt, PCIe, nguồn
- [ ] Ảnh khung các cảnh khác: không tràn chữ, đủ dấu tiếng Việt
- [ ] Tạo giọng xong, nghe hết một lượt: đọc đúng tên, không vấp
- [ ] Bản cuối: xem hết video, nhạc đúng bài đã chọn, âm lượng giọng rõ
- [ ] Tiêu đề có "Huyền thoại PC #số", caption kết bằng câu hỏi, có #HuyenThoaiPC, bình luận ghim
- [ ] Gửi sang Chờ duyệt rồi hẹn giờ đăng

## Ví dụ lời đọc đã duyệt

Tập #02 GTX 1050 Ti, lời do người dùng viết, chia vào 7 cảnh và phiên âm cho giọng đọc.

| Cảnh | Lời đọc |
| --- | --- |
| hook | Có một chiếc cạc đồ họa từng gánh cả tuổi trẻ của anh em chín x, mà chẳng cần đến một sợi dây nguồn phụ nào: gờ tê ích một không năm không ti ai. |
| launch | Ra mắt cuối năm hai không mười sáu, giữa lúc anh em còn chắt chiu từng đồng nâng cấp máy… một không năm không ti ai xuất hiện như một vị cứu tinh đúng nghĩa. |
| specs | Chỉ bảy mươi lăm oát điện, cắm thẳng vào men bo là chạy. Không cần thay nguồn xịn, cũng chẳng kén thùng máy. |
| compare | Với bốn ghi ga bai vê ram, nó biến biết bao dàn pi xi học tập thành cỗ máy chiến gờ tê a năm, xi ét gô, Liên Minh và những đêm chạy bo pắp gi đến sáng. |
| big_stat | Từ phòng trọ sinh viên cho đến hàng nghìn quán nét khắp Việt Nam, một không năm không ti ai lặng lẽ gánh tim suốt nhiều năm trời. |
| today | Không hào nhoáng, không phô trương, nhưng cứ bật máy lên là nó chạy, bền bỉ, mát mẻ và gần như chẳng biết hỏng là gì. |
| poll | Gêm bây giờ đã nặng hơn xưa rất nhiều, những chiếc cạc mới cũng mạnh mẽ hơn gấp bội. Nhưng với nhiều người, gờ tê ích một không năm không ti ai vẫn mãi là một phần thanh xuân không thể thay thế. |
