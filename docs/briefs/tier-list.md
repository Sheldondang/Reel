# Brief khuôn Tier list

Cập nhật 20/12/2026 · Khuôn đề xuất: `tools/video-tier-list` (template_key `tier-list`)

Brief quy định nội dung (AI viết gì, giọng văn, tiêu chí, nguồn, ảnh). Khuôn (code, `schema.json`) quy định hình và định dạng dữ liệu. Đổi khuôn thì cập nhật brief trong cùng PR.

## Mục tiêu và người xem

Mỗi tập Tier list xếp hạng 5–6 sản phẩm (tối đa 7) cùng loại vào bảng S/A/B/C/D trong 50–65 giây (7 món tối đa khoảng 80 giây), để người xem cãi nhau ở bình luận về thứ hạng. Khuôn này thay series Tier list kiểu cũ (dựng cảnh ảnh, bảng tĩnh) và làm theo kiểu khuôn HTML như Huyền thoại PC, không dùng video slides hay xuyên suốt.

| Mục | Nội dung |
| --- | --- |
| Người xem | Game thủ và người đang định mua đồ công nghệ, 18–35 tuổi, hay so giá trên Shopee |
| Kênh | Reels Facebook, TikTok, YouTube Shorts · khung dọc 9:16 |
| Khuôn trên Studio | Video mẫu › Tier list (template\_key đề xuất `tier-list`), nhóm PC Shopee, thay series `tier_list` cũ |
| Cách làm | AI chỉ viết dữ liệu một tập (JSON), code dựng hình, Studio tạo giọng và dựng bản cuối |
| Chủ đề | Linh kiện PC (VGA, CPU, RAM, SSD, nguồn, case, tản nhiệt), gaming gear (chuột, bàn phím, tai nghe, màn hình, ghế), đồ công nghệ khác (laptop, điện thoại, sạc, phụ kiện), xếp hạng theo hãng |
| Đo thành công | Số bình luận (chính), tỉ lệ xem hết, lượt chia sẻ |
| Affiliate | Link món hạng S ở bình luận ghim; video vẫn ưu tiên tương tác |
| Lịch | Thứ Sáu hằng tuần (như series cũ) |

Hàng của bảng là chữ S/A/B/C/D to, kèm chú thích nhỏ. Chú thích mặc định dưới đây; mỗi tập được đổi nếu chủ đề cần (ví dụ tập xếp hạng hãng).

| Hàng | Chú thích mặc định | Màu gợi ý |
| --- | --- | --- |
| S | Đáng mua nhất | Đỏ |
| A | Ổn trong tầm giá | Cam |
| B | Tạm được | Vàng |
| C | Phí tiền | Xanh lá |
| D | Không nên mua | Xanh dương |

## Cấu trúc video 8–10 cảnh

Mỗi tập gồm mở đầu, 5–6 cảnh thả món (tối đa 7), cảnh cả bảng và cảnh kết. Mỗi cảnh một đoạn lời đọc, cảnh tự dài ra theo giọng.

| # | Cảnh | Thời lượng gốc | Hình trên màn | Lời đọc nên nói | Dữ liệu cần | Loại cảnh |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Mở đầu (`hook`) | 4 giây | Nhãn TIER LIST #số, hạng mục và tầm giá, bảng trống 5 hàng trượt vào, câu gây tranh cãi | Hạng mục, tầm giá, một câu gây tranh cãi ngay giây đầu | `category`, `price_range`, `hook_text`, `criteria` | Mở đầu (chung) + bảng trống (mới) |
| 2–8 | Thả món (`items[]`, 5–6 cảnh, tối đa 7) | 4,5 giây mỗi cảnh | Ảnh sản phẩm bay vào đúng hàng, tên, giá, một dòng lý do; các món trước vẫn nằm trên bảng | Tên món, hạng, lý do bằng một con số hoặc một chi tiết thật | `items[].name/tier/price/reason/image` | Thả món vào bảng (mới) |
| 8–9 | Cả bảng (`board`) | 4 giây | Toàn bộ bảng, món hạng S sáng lên, câu chốt | Tóm lại nên mua gì trong tầm giá này | `board_verdict` | Cả bảng (mới) |
| 9–10 | Kết (`poll`) | 3,5 giây | Câu hỏi, hai nút XẾP CHUẨN / SAI RỒI, gợi ý xem link ở bình luận ghim | Rủ cãi: anh em xếp lại thế nào, con nào bị oan | `poll.question/a/b` | Kết (chung) |

Độ dài thật do lời đọc quyết định (mỗi cảnh dài bằng câu đọc của nó). Mục tiêu: 50–65 giây cho 5–6 món, tối đa khoảng 80 giây cho 7 món. Ước tính trước khi có giọng: 4,5 âm tiết mỗi giây; quá 80 giây thì Studio cảnh báo (không chặn).

Thứ tự thả món quyết định người xem có ở lại không:

- Món thả đầu tiên là món gây tranh cãi nhất: món bán chạy hoặc nổi tiếng nhưng bị xếp hạng thấp (C hoặc D), hoặc món rẻ bất ngờ lên hạng cao.
- Các món giữa xen kẽ hạng cao và thấp, không xếp lần lượt từ D lên S.
- Món thả cuối cùng là món hạng S (đáng mua nhất), cũng là món gắn link ở bình luận ghim.
- Mỗi hàng chứa tối đa 3 món; hàng trống vẫn hiện để bảng đủ 5 hàng.

Cả ba cảnh bảng trống, thả món và cả bảng là **một loại cảnh mới** (bảng tier) phải thêm vào thư viện phong cách, có cách diễn cho mọi phong cách được phép. Mở đầu và kết dùng loại cảnh chung đã có.

## Tiêu chí xếp hạng và nguồn

Hạng của mỗi món là tổng điểm theo 5 tiêu chí cố định, không phải cảm tính. Lý do đọc trong video là tiêu chí kéo điểm món đó lên hoặc xuống nhiều nhất.

1. Mỗi tập chốt **một câu hỏi xếp hạng**, ví dụ “Đáng tiền nhất để chơi game 1080p, tầm 15–20 triệu”. Câu này hiện ở màn mở đầu.
2. Chấm từng tiêu chí 3 mức: **Tốt** (đủ điểm), **Được** (nửa điểm), **Kém** (0 điểm). Mỗi mức phải dựa trên một dữ kiện có nguồn.
3. Cộng điểm theo trọng số rồi quy ra hạng: **S** từ 75, **A** 60–74, **B** 50–59, **C** 35–49, **D** dưới 35.
4. Tiêu chí “hiệu năng trên giá” chấm **so với các món khác trong cùng bảng**: món nào chậm hơn mà đắt hơn món khác thì Kém.

| Loại | Tiêu chí (trọng số) |
| --- | --- |
| VGA | Hiệu năng trên giá (40%), VRAM (20%), Công nghệ DLSS/FSR, ray tracing (15%), Bảo hành và ổn định (15%), Điện, nhiệt, kích thước (10%) |
| CPU | Hiệu năng game trên giá (40%), Nền tảng và nâng cấp (20%), Đa nhân cho làm việc (15%), Bảo hành (15%), Điện và nhiệt (10%) |
| Chuột | Cảm biến (25%), Trọng lượng và form (25%), Độ bền nút (20%), Kết nối và pin (15%), Giá (15%) |
| Tai nghe | Âm thanh (30%), Mic (20%), Đeo lâu có đau không (20%), Kết nối (15%), Giá (15%) |
| Màn hình | Tấm nền và màu (30%), Tần số quét và độ trễ (25%), Độ sáng (15%), Bảo hành điểm chết (15%), Giá (15%) |
| Xếp hạng hãng | Bảo hành ở Việt Nam (30%), Tỉ lệ lỗi được báo cáo (25%), Chất lượng hoàn thiện (20%), Dải sản phẩm (10%), Giá (15%) |

Quy tắc để lý do nghe thuyết phục:

- Mỗi tập **tối đa 2 món dùng lý do giá thuần**. Các món còn lại mỗi món một tiêu chí khác (VRAM, nhiệt, công nghệ, độ bền…).
- Lý do luôn có **một con số hoặc một phép so sánh**: “Cyberpunk 1080p chỉ 41 FPS, 5060 Ti 8GB được 52”, “thêm 5,1 triệu mà 1080p chỉ nhanh hơn 2%”.
- Món hạng C, D phải có ít nhất một điểm Kém ngoài giá.

Nguồn xếp hạng phải uy tín và hiện trên màn hình:

- **Hiệu năng, nhiệt, điện:** Tom’s Hardware, TechPowerUp, TechSpot (Hardware Unboxed), Gamers Nexus, PC Gamer, PCWorld; màn hình và tai nghe dùng RTINGS. Ưu tiên bài test nhiều game, cùng một bộ test cho cả bảng.
- **Giá:** GearVN, Phong Vũ, An Phát, Shopee Mall chính hãng; ghi tháng năm.
- **Thông số, bảo hành:** trang hãng, trang nhà phân phối ở Việt Nam.
- Không dùng diễn đàn, bình luận lẻ, video không rõ cách test.
- Màn thả món hiện dòng nhỏ “Nguồn: PC Gamer, GearVN”; màn cả bảng hiện danh sách nguồn; bình luận ghim kèm bảng điểm đầy đủ và link nguồn.

## Giọng văn và cách viết lời đọc

Giọng một người anh em rành đồ, ngồi phán thẳng như đang cà phê với bạn: dứt khoát, vui, hơi gắt, nhưng chê bằng lý lẽ chứ không chê bừa.

- Xưng “mình”, gọi “anh em”. Câu ngắn, nhịp nhanh, mỗi món chỉ một lý do chính.
- Câu mở phải tạo tranh cãi ngay giây đầu: một nhận định trái số đông, hoặc nói trước món nổi tiếng sẽ bị xếp thấp.
- Mỗi lý do có một con số hoặc một chi tiết thật: giá, hiệu năng, bảo hành, lỗi đã được nhiều review ghi nhận, so với món khác cùng tầm giá.
- Được chê mạnh về giá trị (“phí tiền”, “không đáng”, “mua con kia lợi hơn”); không xúc phạm hãng hay người mua, không nói “lừa đảo”, “hàng dỏm” khi không có nguồn.
- Mỗi cảnh thả món 100–150 ký tự lời đọc (dưới 80 thì cảnh báo, trên 150 thì lỗi); mở đầu, cả bảng và kết tối đa 180 ký tự. Chữ trên màn giữ ngắn (lý do ≤ 40, dữ kiện ≤ 34); chi tiết nằm ở lời đọc.
- Kịch bản người dùng tự viết thì giữ nguyên văn, chỉ chia vào cảnh và đổi cách viết cho giọng đọc.

Lời đọc viết đúng như cần đọc: số viết thành chữ (“tám triệu rưỡi”), số hiệu đọc từng chữ số (RTX 5060 là “rờ tê ích năm không sáu không”). Chữ trên màn hình vẫn viết bình thường (RTX 5060, 8GB). Hạng đọc là “hạng ét”, “hạng a”, “hạng bê”, “hạng xê”, “hạng đê”.

Dùng lại toàn bộ bảng phiên âm của brief Huyền thoại PC (GTX, RTX, card, PC, NVIDIA, GB, VRAM, game, AAA, DLSS…), thêm các từ hay gặp ở Tier list:

| Gốc | Đọc | Gốc | Đọc |
| --- | --- | --- | --- |
| tier list | tia lít | RX | rờ ích |
| AMD | a em đê | Intel | in teo |
| Ryzen | rai dần | Core i5 | co i năm |
| SSD | ét ét đê | NVMe | en vi em i |
| RAM | ram | TB | tê bê |
| CPU | xi pi u | VGA | vê gờ a |
| FPS | ép pi ét | Hz | héc |
| DPI | đê pi ai | wireless | oai lét |
| gaming | ghêm minh | gear | gia |
| Logitech | lô gi tếch | Razer | rây dơ |
| Shopee | sốp pi | laptop | láp tốp |
| iPhone | ai phôn | Samsung | sam sung |
| watt (W) | oát | PSU | pi ét du |

Từ mới chưa có trong bảng: phiên âm theo cách anh em Việt hay nói và báo người duyệt.

## Dữ liệu, số liệu và nguồn

Thứ hạng là ý kiến của kênh, nhưng mọi con số làm lý do (giá, hiệu năng, bảo hành, lỗi) phải có nguồn kiểm chứng được, ghi trong `sources`.

- **Tiêu chí ghi rõ mỗi tập**, ví dụ “hiệu năng trên giá tiền”, “độ bền và bảo hành”, “đáng tiền cho người mới”. Tiêu chí hiện nhỏ ở cảnh mở đầu.
- **Giá:** lấy giá đang bán thật (trang hãng, Shopee Mall, cửa hàng lớn), ghi “giá tham khảo tháng MM/YYYY” trên màn và trong `sources`. Giá thay đổi nhanh, nên kiểm lại ngay trước khi dựng.
- **Hiệu năng:** lấy từ review lớn (Tom’s Hardware, TechPowerUp, Gamers Nexus, RTINGS cho màn hình và tai nghe) hoặc trang hãng. Ghi đúng điều kiện đo (độ phân giải, game).
- **Lỗi và độ bền:** chỉ nêu lỗi đã được nhiều review hoặc hãng xác nhận (thu hồi, cập nhật firmware sửa lỗi). Không dựa vào một bình luận lẻ.
- **Cùng một tập phải so cùng loại và cùng tầm giá**, để thứ hạng công bằng.
- **Món hạng C và D** phải có lý do so sánh cụ thể, ví dụ “cùng giá mua được con X mạnh hơn hai mươi phần trăm”.
- **Không bịa số** kiểu “ai cũng chê”, “hàng triệu người dùng”. Câu cảm xúc của người viết thì giữ; số chưa kiểm chứng thì báo người duyệt.
- **Tập xếp hạng hãng:** dựa trên tiêu chí cụ thể (bảo hành ở Việt Nam, tỉ lệ lỗi được báo cáo, dải sản phẩm), ghi rõ là đánh giá của kênh.

## Ảnh sản phẩm và phong cách dựng

Mỗi món cần một ảnh PNG nền trong; thiếu ảnh thì khuôn tự dùng thẻ chữ (tên món và biểu tượng loại sản phẩm).

| Ảnh | Dùng ở cảnh | Cách lấy |
| --- | --- | --- |
| Ảnh chính diện từng món | Thả món, cả bảng | Gallery trang hãng; hoặc ảnh sản phẩm trong kho affiliate, không có logo shop, không có chữ khuyến mãi |
| Ảnh món hạng S cỡ lớn | Cả bảng, kết | Cùng ảnh trên, khuôn tự phóng to |

- Khuôn chỉ nhận PNG nền trong, cắt sát viền. Ảnh webp đổi sang PNG, giữ kênh trong suốt; ảnh nền trắng thì xóa nền trước.
- Tên file `<sanpham>_<vai-tro>.png` (ví dụ `rtx5060_matruoc.png`), thư mục `tier-list` trong Kho tư liệu.
- Không lấy ảnh trang review, Google Ảnh hay ảnh có watermark.
- Tập xếp hạng hãng: dùng tên hãng bằng chữ, không chèn logo hãng.
- Phong cách được phép cho khuôn này (trường `style_pack`, `auto` thì chọn theo hạng mục): Bảng xếp hạng Tier, Giám khảo chấm điểm (mới), Thẻ bài sưu tầm, Màn chọn nhân vật, Game 8-bit pixel, Neon game thủ, Bảng xếp hạng eSport (mới); theo chủ đề tập: Bảng đo FPS, Biên lai in, Tạp chí công nghệ. Không dùng cho Tier list: VHS, Phim tài liệu, Hồ sơ mật, BIOS, Windows quán net, Đập hộp, Đèn RGB, Bản vẽ kỹ thuật, Phần mềm đo GPU, Bản tin thời sự.
- Gợi ý `auto`: VGA và CPU dùng Bảng đo FPS hoặc Neon; gaming gear dùng Màn chọn nhân vật hoặc Game 8-bit; tập về giá dùng Biên lai in; tập xếp hạng hãng dùng Tạp chí công nghệ.

## Prompt dán cho AI viết kịch bản

Dán khối dưới vào prompt của mẫu Tier list trên Studio. Định dạng JSON do code quy định (schema.json); prompt chỉ lo nội dung và giọng văn.

```markdown
Bạn viết dữ liệu cho một tập "Tier list": video dọc 50–65 giây (tối đa khoảng 80 giây nếu 7 món) xếp hạng 5–6 sản phẩm (tối đa 7) cùng loại, cùng tầm giá vào bảng S/A/B/C/D. Người xem là game thủ và người đang định mua đồ công nghệ, hay so giá trên Shopee. Mục tiêu: họ cãi nhau ở bình luận về thứ hạng.

HẠNG MỤC: {hạng mục} · TẦM GIÁ: {tầm giá} · TIÊU CHÍ: {tiêu chí} · TẬP: {số tập}
SẢN PHẨM GỢI Ý (nếu có): {danh sách}

HÀNG CỦA BẢNG (mặc định, đổi được nếu chủ đề cần):
S = Đáng mua nhất · A = Ổn trong tầm giá · B = Tạm được · C = Phí tiền · D = Không nên mua

CẤU TRÚC:
1. hook (tối đa 180 ký tự): nêu hạng mục và tầm giá, kèm MỘT câu gây tranh cãi ngay câu đầu (một nhận định trái số đông, hoặc nói trước món nổi tiếng sẽ bị xếp thấp).
2. items (5–6 cảnh, tối đa 7, mỗi cảnh 100–150 ký tự): mỗi cảnh thả một món: đọc tên, hạng, và MỘT lý do có số liệu hoặc chi tiết thật.
   - Món đầu tiên là món gây tranh cãi nhất (nổi tiếng hoặc bán chạy mà hạng thấp, hoặc rẻ bất ngờ mà hạng cao).
   - Các món giữa xen kẽ hạng cao và thấp, không xếp lần lượt từ D lên S.
   - Món cuối cùng là món hạng S.
   - Mỗi hàng tối đa 3 món. Có ít nhất một món hạng C hoặc D.
3. board (tối đa 180 ký tự): tóm lại trong tầm giá này nên mua gì, gọi tên món hạng S.
4. poll (tối đa 180 ký tự): rủ anh em cãi: con nào bị xếp oan, anh em sẽ xếp lại thế nào; nhắc link món hạng S ở bình luận ghim.

CHỮ TRÊN MÀN: tên món tối đa 24 ký tự, lý do tối đa 40 ký tự, giá tối đa 14 ký tự, tên tiêu chí tối đa 16 ký tự, câu gây tranh cãi ở mở đầu tối đa 40 ký tự. Viết bình thường: RTX 5060, 8GB.

GIỌNG VĂN: một người anh em rành đồ, phán thẳng như đang cà phê: dứt khoát, vui, hơi gắt. Xưng "mình", gọi "anh em". Câu ngắn, nhịp nhanh. Được chê mạnh về giá trị ("phí tiền", "mua con kia lợi hơn") nhưng không xúc phạm hãng hay người mua, không nói "lừa đảo", "hàng dỏm" khi không có nguồn. Không sáo rỗng, không câu chốt lặp ý.

LỜI ĐỌC VIẾT ĐÚNG NHƯ CẦN ĐỌC:
- Số viết thành chữ: "tám triệu rưỡi", "hai mươi phần trăm", "một trăm bốn mươi bốn héc".
- Số hiệu đọc từng chữ số: RTX 5060 = "rờ tê ích năm không sáu không", RX 9060 XT = "rờ ích chín không sáu không ích tê".
- Hạng đọc là "hạng ét", "hạng a", "hạng bê", "hạng xê", "hạng đê".
- Phiên âm: GTX=gờ tê ích, RTX=rờ tê ích, RX=rờ ích, card=cạc, PC=pi xi, NVIDIA=en vi đi a, AMD=a em đê, Intel=in teo, Ryzen=rai dần, Core i5=co i năm, CPU=xi pi u, VGA=vê gờ a, GB=ghi ga bai, TB=tê bê, VRAM=vê ram, RAM=ram, SSD=ét ét đê, NVMe=en vi em i, FPS=ép pi ét, Hz=héc, DPI=đê pi ai, W=oát, PSU=pi ét du, game=gêm, gaming=ghêm minh, gear=gia, wireless=oai lét, Logitech=lô gi tếch, Razer=rây dơ, Shopee=sốp pi, laptop=láp tốp, iPhone=ai phôn, AAA=tríp bồ ây, DLSS=đê e lờ ét ét, tier list=tia lít. Từ mới: phiên âm theo cách anh em Việt hay nói.

TIÊU CHÍ XẾP HẠNG: chấm mỗi món theo 5 tiêu chí của loại sản phẩm (bảng trong brief), mỗi tiêu chí Tốt / Được / Kém dựa trên một dữ kiện có nguồn; cộng điểm theo trọng số, S từ 75, A 60–74, B 50–59, C 35–49, D dưới 35. Hiệu năng trên giá chấm so với các món khác trong bảng. Lý do đọc là tiêu chí kéo điểm nhiều nhất, luôn có một con số hoặc một phép so sánh. Tối đa 2 món dùng lý do giá thuần; món hạng C, D có ít nhất một điểm Kém ngoài giá. Ghi điểm từng tiêu chí và nguồn của từng món vào dữ liệu.

SỐ LIỆU: thứ hạng là ý kiến của kênh, nhưng mọi con số làm lý do phải có nguồn kiểm chứng (trang hãng, Shopee Mall hoặc cửa hàng lớn cho giá; Tom's Hardware, TechPowerUp, Gamers Nexus, RTINGS cho hiệu năng), ghi vào sources kèm tháng năm. Giá ghi "giá tham khảo tháng MM/YYYY". Món hạng C, D phải có lý do so sánh cụ thể với món khác cùng tầm giá. Chỉ nêu lỗi đã được nhiều review hoặc hãng xác nhận. Không bịa số kiểu "ai cũng chê", "hàng triệu người".

Trước khi trả kết quả, tự rà lại: đủ cấu trúc, món đầu gây tranh cãi và món cuối hạng S, có ít nhất một món hạng C hoặc D, không còn từ tiếng Anh chưa phiên âm trong lời đọc, mọi cảnh đúng giới hạn ký tự, mọi con số có trong sources.
```

## Tiêu đề, caption, hashtag, bình luận ghim

Tiêu đề luôn có “TIER LIST #số”, hạng mục, tầm giá và một câu khơi tranh cãi.

| Ô | Mẫu (tập VGA tầm 15–20 triệu) |
| --- | --- |
| Tiêu đề | RTX 5060 đắt hơn cả 5060 Ti? \| TIER LIST #01 VGA 15–20 TRIỆU |
| Caption | Xếp hạng 5 con card tầm 15–20 triệu theo 5 tiêu chí, đáng tiền nhất để chơi 1080p. Hiệu năng theo PC Gamer, Gamers Nexus, PCWorld; giá GearVN tháng 11/2026. Con hạng S có link ở bình luận ghim. Anh em thấy mình xếp sai con nào? Xếp lại giúp mình ở bình luận nhé. |
| Hashtag (6–8 cái) | #TierListPC (luôn có) #TierList #VGA #CardDoHoa #BuildPC #PCGaming #DangMua |
| Bình luận ghim | Hạng S hôm nay: {tên món}, giá đang tốt ở đây 👉 {link affiliate}. Anh em xếp lại bảng của mình theo dạng S: … A: … nhé! |

Caption kết bằng lời rủ xếp lại bảng, vì người xem thích gõ cả bảng của mình hơn là trả lời có hoặc không.

## Checklist duyệt trước khi đăng

Gom mọi chỗ cần sửa rồi lưu kịch bản một lần, vì mỗi lần lưu là phải tạo lại giọng (tốn phí).

- [ ] Câu mở có tranh cãi ngay câu đầu; món đầu gây tranh cãi, món cuối hạng S
- [ ] Có ít nhất một món hạng C hoặc D, mỗi hàng tối đa 3 món
- [ ] Các món cùng loại, cùng tầm giá; tiêu chí hiện ở màn mở đầu
- [ ] Mọi con số có nguồn trong sources; giá ghi tháng năm và đã kiểm lại trong tuần dựng
- [ ] Điểm từng tiêu chí khớp với hạng; nguồn uy tín hiện trên màn từng món và ở bình luận ghim; tối đa 2 lý do giá thuần
- [ ] Lý do hạng C, D so sánh cụ thể, không có từ xúc phạm hay cáo buộc không nguồn
- [ ] Không còn từ tiếng Anh chưa phiên âm trong lời đọc; số hiệu đọc từng chữ số
- [ ] Ảnh từng món đã gắn, nền trong, không watermark hay logo shop
- [ ] Ảnh khung: tên và lý do không tràn chữ, đủ dấu tiếng Việt, món nằm đúng hàng
- [ ] Tạo giọng xong, nghe hết một lượt: đọc đúng tên và hạng, không vấp
- [ ] Bản cuối: xem hết video, nhạc đúng bài đã chọn, âm lượng giọng rõ
- [ ] Tiêu đề có “TIER LIST #số”, có #TierListPC, bình luận ghim có link món hạng S
- [ ] Món hạng S đã gắn sản phẩm affiliate trên Studio
- [ ] Gửi sang Chờ duyệt rồi hẹn giờ đăng

## Mẫu lời đọc

Các câu dưới là mẫu giọng, chỗ trong ngoặc nhọn điền số liệu thật có nguồn. Một tập mẫu đầy đủ với số liệu thật sẽ làm ở bước 3 (demo), anh duyệt xong thì chép vào đây.

| Cảnh | Mẫu lời đọc |
| --- | --- |
| hook | Rờ tê ích năm không sáu không đang đắt hơn cả bản ti ai… Tia lít vê gờ a tầm mười lăm đến hai mươi triệu, chấm năm tiêu chí, anh em ngồi vững nhé. |
| item (món tranh cãi, hạng C) | {Tên món}, hạng xê. Giá {giá}, trong khi thêm {số tiền} là lên được con mạnh hơn {số} phần trăm. Phí tiền. |
| item (hạng A) | {Tên món}, hạng a. Chơi {game} {số} ép pi ét, bảo hành {số} năm, ổn áp trong tầm giá. |
| item (hạng D) | {Tên món}, hạng đê. Chỉ {số} ghi ga bai vê ram mà giá ngang con {tên món khác}. Anh em đừng xuống tiền. |
| item (hạng S, cuối) | Và hạng ét… {tên món}. Rẻ hơn {số tiền}, mạnh ngang con đắt nhất bảng. Đáng tiền nhất lúc này. |
| board | Tóm lại tầm mười lăm đến hai mươi triệu, có tiền thì về {tên món hạng S}, ngân sách sát thì {tên món hạng A}. |
| poll | Bảng này anh em thấy có con nào bị xếp oan không? Xếp lại giúp mình ở bình luận, link con hạng ét mình để ở bình luận ghim. |


## Khác với bản gốc khi làm khuôn (PR #44)
- `reason` tối đa 40 ký tự (như brief); `price` ≤ 14, tên tiêu chí (`rubric[].name`) ≤ 16, `source` ≤ 40.
- Lời đọc là mảng `voice` đúng 1 + số món + 2 câu (8–10 câu, món 5–7), kiểm tra độ dài theo vị trí: mở đầu ≤ 180, mỗi món ≤ 150 (cảnh báo nếu dưới 80), chốt bảng ≤ 180, kết ≤ 180; tổng ước tính trên 80 giây thì cảnh báo.
- Cảnh cuối (câu hỏi bình chọn) vẽ bằng loại cảnh `tier_board` trên chính bảng đã xếp, không dùng cảnh kết chung.
- Ảnh món không có thì vẽ thẻ chữ; logo góc là logo thương hiệu của series (ẩn khi series không có logo).
- `style_pack`: `tier`, `judge` hoặc `auto` (judge khi có từ 2 món C/D, ngược lại tier). Gacha và Phòng xử án chưa làm.
