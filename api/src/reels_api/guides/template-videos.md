<!-- screen: template-videos -->
# Hướng dẫn: Video mẫu

**Video mẫu** là nơi bắt đầu các video dựng sẵn khung: mẫu dựng bằng code và các series của kênh. Bên trái là lưới thẻ, có hai tab **Mẫu / Series**; tab **Mẫu** chia hai nhóm **Kể chuyện** (Mặt cắt 2D, Mặt cắt 3D) và **PC và game** (các mẫu còn lại); mỗi thẻ có ảnh demo của mẫu hay series đó (thẻ mẫu có nút ▶: đưa chuột vào để xem video mẫu) và thẻ mẫu có nhãn cách dựng (**AI**, **Code**); bấm một thẻ thì khung bên phải đổi theo thẻ đó (mẫu đang chọn nằm trong địa chỉ trang, nên gửi link hay tải lại trang vẫn giữ). Bên dưới là bảng **Video đã làm**, chỉ hiện video của mẫu đang chọn (nút **Xem tất cả** bỏ lọc), và cuối màn là **Lịch tuần của series**.

- **Mặt cắt 2D** và **Huyền thoại phần cứng 3D**: video dựng hoàn toàn bằng code, không cần ảnh hay clip nguồn. Điền form ở khung bên phải. Cùng bảy bước, cùng danh sách video (cột **Mẫu** cho biết video làm bằng mẫu nào); mỗi mẫu có phần hướng dẫn riêng bên dưới.
- **Series** (Giải đáp thắc mắc Build PC, Setup góc máy…, cùng Săn sale build PC): khung bên phải có nút tạo video, công tắc bật/tắt, **Sửa cấu hình** và **Câu hỏi chờ**. Series đã có mẫu riêng (như Deal tuần, Tier list) không có thẻ ở tab này; các nút đó nằm ở mục **Series và lịch tuần** cuối khung bên phải của mẫu. Xem hướng dẫn "Series ở Video mẫu".

Video của series là video thường, nằm ở màn **Video**, không nằm trong bảng của màn này.

## Mặt cắt 2D – Tèo Tự Chế
Mẫu này làm video 1080×1920 dài 50–70 giây: minh họa 2D nhìn ngang mặt cắt (thấy bên trong đất, bể, hầm), lời đọc theo vòng "Nhưng… / nên…", mỗi câu có vật mọc ra đúng lúc đọc tới từ khóa, nhân vật Tèo làm từng việc. Âm thanh gồm lời đọc và hiệu ứng tự sinh theo hành động trên hình, không có nhạc nền.

## Tạo mới
Bấm thẻ mẫu, rồi ở khung bên phải chọn **Cách dựng** (**Dựng bằng AI** là mặc định, hoặc **Dựng bằng code**; đổi qua lại không mất chữ đã nhập, Studio nhớ lựa chọn cuối của từng mẫu, và cách dựng nằm trong địa chỉ trang), rồi nhập ý tưởng (ví dụ "Bếp Hoàng Cầm"). Khối **Tùy chọn thêm** đang đóng, dòng tiêu đề của nó tóm tắt nhóm, giọng, tốc độ đang dùng: nhóm chủ đề tự điền theo mẫu (nhãn **theo mẫu**, đổi được), ý tưởng của kế hoạch 30 ngày là không bắt buộc, **Giọng đọc** và **Tốc độ đọc** để trống là giọng của nhóm theo Giọng đọc theo vai (đổi lại được ở bước 5). Thiếu ý tưởng hoặc nhóm thì báo ngay dưới ô, chưa gửi. Rồi bấm **Viết kịch bản** hoặc, khi tick **Chạy tự động đến Chờ duyệt**, **Tạo video**:

- **Không tick (từng bước):** tạo video rồi dừng, bạn tự bấm từng bước bên dưới.
- **Có tick (tự động):** chỉ cần ý tưởng. Studio chạy liền AI viết kịch bản (một lần), dựng ảnh tĩnh, tạo giọng, dựng bản cuối rồi gửi sang **Chờ duyệt**, bỏ bản nháp, không hỏi lại từng bước. Có tốn phí AI và giọng đọc tính phí (VieNeu thì không). Trang hiện dòng "Chế độ Tự động" khi đang chạy. Bước nào lỗi, hoặc kịch bản AI viết chưa qua kiểm tra, thì dừng ở đó và báo lý do; sửa xong làm tiếp từng bước như thường. Video gửi đi lấy tiêu đề của kịch bản, caption là câu hỏi cuối video; sửa ở màn **Video** trước khi duyệt.

Chỉ dùng nhân vật Tèo của kênh; không vẽ lại hay vẽ gần giống nhân vật, tên, câu thoại đặc trưng của kênh khác.

## Bảy bước
Thanh bước ở đầu trang cho bấm sang bất kỳ bước nào.

1. **Ý tưởng:** xem lại ý tưởng và nhóm.
2. **Kịch bản:** bấm **AI viết kịch bản** (hộp xác nhận ghi AI nào được gọi và có tính phí theo API key của nhóm không; chỉ gọi một lần. Nhóm chọn **Claude trên máy** trong Cài đặt › AI và nguồn tư liệu thì Claude Code trên máy một thành viên viết bằng gói Claude của máy đó, không cần API key; máy đó phải đang chạy lệnh máy render với `--claude`) hoặc dán JSON ở tab **JSON thô**. Tab **Bảng câu** cho sửa phụ đề và lời từng câu (`*đỏ*`, `^vàng^`, `~xanh lá~` đổi màu từ khóa), và ô **Cách đọc** ngay dưới: câu có số hay tên tiếng Anh thì viết theo cách đọc ("2,5 m" đọc là "hai mét rưỡi", "DDR4" là "đê đê rê bốn"); để trống thì đọc đúng như phụ đề. Phụ đề trên video luôn lấy từ ô trên. **Kiểm tra** báo lỗi và cảnh báo; **Lưu kịch bản** chỉ lưu được khi hết lỗi.
   - Lỗi chặn lưu: cách đọc không phải chữ hoặc dài quá 300 ký tự; id trùng; "tween" hoặc "remove" trỏ tới id chưa có; "@từ khóa" không có trong lời của câu (báo đúng câu và từ khóa); kiểu hình, dáng, dụng cụ không hợp lệ; quá 90 giây; lời đọc có từ cấm của nhóm.
   - Cảnh báo (không chặn): không nằm trong 12–16 câu hoặc 50–70 giây; câu mà Tèo chưa làm gì; câu có chữ số mà chưa có cách đọc.
   - Lưu kịch bản mới thì ảnh tĩnh, bản nháp, bản cuối của kịch bản cũ bị bỏ.
3. **Xem trước:** **Dựng ảnh tĩnh** (khoảng 10 giây) cho mỗi câu một ảnh ở 75% thời lượng câu. Bấm ảnh để xem lớn, **Sửa câu** đưa về đúng câu.
4. **Bản nháp:** video theo nhịp ước tính 5 âm tiết/giây, có phụ đề và hiệu ứng, chưa có giọng. Dựng khoảng 2 phút.
5. **Giọng đọc:** chọn giọng và **Tốc độ đọc** (để trống là giọng của nhóm: giọng vai “all” trong Giọng đọc theo vai, không có thì giọng của nhóm), rồi bấm **Tạo giọng** (hộp xác nhận báo trước sẽ đọc bao nhiêu câu, bao nhiêu ký tự, bằng dịch vụ nào và dịch vụ đó có tính phí không: VieNeu miễn phí, ElevenLabs tính theo ký tự; bấm lại sau khi sửa kịch bản thì chỉ tạo lại những câu đã đổi lời, câu cũ dùng lại không tốn phí), hoặc tải `lời đọc.txt`, tự tạo giọng (VieNeu hoặc thu tay), đọc đúng từng câu theo thứ tự và ngắt nghỉ khoảng 0,3 giây giữa các câu, rồi tải file `.wav`/`.mp3` (tối đa 50 MB) lên. App tách thời gian từng câu bằng các khoảng lặng và hiện dạng sóng với mốc từng câu và bảng; thấy sai thì kéo mốc hoặc sửa số rồi **Lưu thời gian**.
6. **Bản cuối:** dựng lại theo giọng thật rồi xem.
7. **Gửi duyệt:** nhập tiêu đề, caption, hashtag, bình luận ghim rồi **Gửi sang Chờ duyệt**. App tạo một video "MP4 tải lên" ở Chờ duyệt, hẹn giờ và đăng làm ở màn **Video**. **Ảnh bìa** của Huyền thoại, Tier list, Ráp PC, Giải đáp và Đại chiến VS được chọn sẵn khi gửi: khung mở đầu đã hiện đủ tên và ảnh (Tier list là khung cả bảng), Facebook, YouTube, TikTok và Instagram đều dùng khung này. Khung này cũng nằm sẵn ở đầu file MP4 (hai khung hình đầu, mắt thường khó thấy), nên tải video về đăng tay cũng có bìa đúng. Bấm lại với cùng kịch bản không tạo video trùng; sửa kịch bản và dựng lại bản cuối thì gửi được video mới.

## Khi dựng lỗi
Trạng thái **Lỗi** kèm lý do, và log của lần dựng mở được ngay dưới thanh bước. Một video lỗi không ảnh hưởng video khác. Sửa kịch bản hoặc bấm dựng lại. Mỗi video chỉ chạy một bước tại một thời điểm.

## Xóa video hoặc bản nháp không ưng
Trong bảng **Video đã làm**, bấm nút thùng rác đỏ ở cuối dòng (hoặc **Xóa video** ở đầu trang của video) rồi xác nhận. Kịch bản, giọng đọc và các bản dựng bị xóa hẳn, không khôi phục được.

- Chỉ người tạo video mới thấy nút và xóa được.
- Video đang dựng hoặc đang chờ dựng thì nút mờ đi, đợi xong rồi xóa.
- Video đã gửi duyệt: xóa ở đây không đụng tới video ở màn **Video**; muốn bỏ hẳn thì xóa cả ở đó.

## Huyền thoại phần cứng 3D
Mẫu làm video dọc 1080×1920 dài khoảng 35–45 giây cho series "Huyền thoại phần cứng": một card đồ họa 3D xoay, **18 bộ màu** (mặc định Vàng Đen), **7 cảnh cố định** (mở đầu, ra mắt, thông số, so sánh, số liệu lớn, giờ còn ai dùng, điểm danh) và tiếng động riêng. Hình 3D và 7 cảnh là cố định; AI (hoặc bạn) chỉ điền **dữ liệu của tập**: tên sản phẩm, năm và giá ra mắt, 3–5 thông số gắn vào một điểm trên card, so sánh hai giá trị, một số liệu lớn, các dòng ✓/✗ "giờ còn ai dùng", câu điểm danh, lời đọc từng cảnh và nguồn.

**Logo PC LIFE** ở góc trái trên có quạt quay, hiện khoảng 3 giây đầu rồi ẩn để nhường chỗ cho chữ, và hiện lại khoảng 3 giây cuối. Mọi mẫu của kênh PC đều vậy (Deal tuần, Hàng rẻ, Mẹo 30 giây, Cấu hình bẩn, Giải đáp, Đại chiến VS, Tier list, Ráp PC, Review 3D, Huyền thoại); logo tròn cũ ở góc phải không còn. Video dựng trước đó giữ nguyên, dựng lại thì có logo mới.

Các bước giống Mặt cắt 2D, khác ở những chỗ sau:

- **Tạo mới:** nhập ý tưởng là tên card (ví dụ "GTX 1060"), chọn nhóm, giọng và chế độ Từng bước hoặc Tự động như trên.
- **Bước 2 (Kịch bản):** tab **Các ô dữ liệu** là các ô nhập có đếm ký tự trên giới hạn của từng ô; ô nào vượt giới hạn hay sai kiểu thì **Kiểm tra** báo ngay dưới ô đó và **Lưu kịch bản** bị chặn (chữ trên màn hình có giới hạn riêng để không tràn khung). Tab **JSON thô** sửa được cả dữ liệu. Mỗi cảnh có tối đa một đoạn lời đọc, nên viết số và tên tiếng Anh theo cách đọc ("hai trăm bốn mươi chín đô"); lời đọc có chữ số chỉ bị nhắc. Chỉ dùng số liệu có thật, mỗi số liệu có nguồn; từ cấm của nhóm bị chặn cả ở chữ trên màn hình lẫn lời đọc. Điểm neo "quạt giữa" chỉ có ở card 3 quạt.
- **Bộ màu và kiểu hiệu ứng:** ô **theme** chọn 1 trong 18 bộ màu (mỗi bộ có font tiêu đề riêng, cũng là các bộ màu của Build PC). Ô **style** chọn kiểu mở đầu (`hook`: scan tia quét, holo hologram, sweep đèn rọi, bounce rơi nảy, shatter ghép mảnh), kiểu nền (`bg`: grid lưới, floor sàn phối cảnh, rays tia sáng, dust bụi sáng, circuit mạch điện) và kiểu chuyển cảnh (`transition`: scanT tia quét, glitch nhiễu, pixel vỡ ô, zoom xuyên vào). Ghi `"auto"` (cả ô hoặc từng kiểu) để tự chọn theo tên sản phẩm: cùng sản phẩm luôn ra cùng kiểu. Bỏ trống thì giữ kiểu gốc (tia quét, lưới, tia quét). Xem trước ở Bước 3 để thấy kiểu đã chọn.
- **Phong cách:** ô **style_pack** đổi cả cách trình bày video sang một phong cách dùng chung: **VHS hoài niệm** (băng video cũ, chữ máy ghi hình), **Tạp chí công nghệ** (trang báo giấy, ảnh có khung), **Phim tài liệu** (khung đen trên dưới, chữ có chân, mờ qua đen), **Thẻ bài sưu tầm** (card nằm trong một thẻ bài viền vàng), **Game 8-bit** (trời sao, chữ điểm ảnh, thanh chỉ số), **Hồ sơ mật** (bìa hồ sơ, vạch bôi đen rút đi, dấu đỏ), **BIOS khởi động** (màn hình máy tính khởi động, chữ chạy từng dòng) hoặc **Bảng xếp hạng Tier** (bảng S/A/B/C, card rơi vào hạng S). **Tự chọn theo tên sản phẩm** chọn một trong tám, cùng sản phẩm luôn ra cùng phong cách. **Gốc (như hiện nay)** giữ cách vẽ cũ. Chọn phong cách khác Gốc thì ô Bộ màu và Kiểu hiệu ứng không còn tác dụng; dữ liệu, lời đọc và ảnh thật vẫn dùng như cũ. Xem trước ở Bước 3 rồi mới dựng bản cuối.
- **Ảnh thật sản phẩm (không bắt buộc):** khung **Ảnh thật sản phẩm** ở đầu tab **Các ô dữ liệu** có ảnh mở đầu, ảnh mặt trước và ảnh của từng cảnh, chọn bằng **Chọn từ Kho tư liệu** (chỉ nhận ảnh PNG đã tách nền; ảnh được chép vào video nên xoá khỏi kho không làm hỏng video):
  - **Ảnh mở đầu** (ví dụ ảnh hộp và card): bay vào theo kiểu mở đầu đã chọn, lóe sáng quét ngang, rồi mờ dần nhường chỗ card 3D; hiện lại nhỏ ở cảnh điểm danh.
  - **Ảnh mặt trước** (card nhìn thẳng): thay card 3D ở cảnh thông số. Chọn điểm neo trong ô **Điểm neo đang đặt** rồi bấm lên ảnh đúng chỗ đó (quạt, chân PCIe, cổng nguồn...); đường chỉ của thông số gắn điểm neo đó sẽ trỏ vào đây. Điểm nào không đặt thì dùng vị trí trên card 2 quạt.
  - **Ảnh thay card 3D ở từng cảnh:** mỗi dòng **Cảnh Ra mắt**, **Cảnh So sánh**, **Cảnh Số liệu lớn**, **Cảnh Giờ còn ai dùng** chọn được một ảnh; cảnh có ảnh thì ảnh đứng đúng chỗ card 3D (ở cảnh Số liệu lớn ảnh mờ sau con số, như card), cảnh không chọn giữ card 3D. Dùng được cho kiểu Gốc và cả tám phong cách; riêng phong cách BIOS không hiện card ở cảnh Số liệu lớn nên ảnh của cảnh đó cũng không hiện. **Bỏ ảnh** đưa cảnh đó về card 3D.
  - Không chọn ảnh thì video dùng card 3D như cũ. Nhớ **Lưu kịch bản** sau khi chọn ảnh, rồi xem trước ở Bước 3.
- **Bước 3 (Xem trước):** 16 ảnh tĩnh rải đều. Dựng mất vài phút.
- **Bước 5 (Giọng đọc):** mỗi cảnh một đoạn do dịch vụ giọng của Studio đọc (hộp xác nhận báo số đoạn và ký tự sẽ đọc; đoạn đã đọc bằng cùng giọng, tốc độ, lời thì dùng lại, không tốn phí). **Mẫu này không nhận file giọng tải lên.** Mỗi cảnh dài bằng độ dài đoạn đọc của nó, tối thiểu độ dài gốc (4–7 giây).
- **Bước 6 (Bản cuối):** kiểm lại bố cục (chữ ra ngoài vùng an toàn, hoặc phông thiếu một ký tự, thì dừng và báo lỗi, chưa tốn công dựng) rồi dựng đủ khung ở 1080×1920; trên máy không có card đồ họa mất 6–9 phút. Bản nháp (540×960, chưa có giọng) dựng nhanh hơn để xem chuyển động.
- **Nhạc nền:** ở bước 6 có khung **Nhạc nền**. Khuôn không có nhạc nền riêng: chưa chọn bài thì video chỉ có tiếng động và giọng. Bấm **Chọn từ Thư viện nhạc** để dùng một bài trong thư viện cho riêng tập này (bài đã bị claim trên YouTube thì không chọn được), **Bỏ nhạc** để quay về không nhạc. Bài được chép vào video, sửa hay xoá bài trong thư viện không đổi video. Nhạc nằm dưới giọng khoảng 12 dB và tự nhỏ thêm khi có giọng, cả video chuẩn −14 LUFS. Nếu đã có bản nháp hoặc bản cuối, đổi nhạc chỉ **trộn lại tiếng** (vài chục giây, khung bước ghi "Đang trộn lại tiếng"), hình giữ nguyên, không phải dựng lại. Video đã gửi duyệt thì không đổi nhạc ở đây được nữa.
- **Dựng trên máy render:** khi nhóm bật công tắc ở **Cài đặt › Máy render**, bản nháp và bản cuối được gửi cho máy render của một thành viên, Chrome trên máy đó vẽ 3D bằng card đồ họa nên nhanh hơn nhiều. Trong lúc đó khung bước ghi **Đang chờ máy render nhận** (chưa có máy nào chạy thì job đợi) rồi **Máy render đang dựng**; xong thì video hiện ra như khi máy chủ dựng. Giọng đọc và ảnh tĩnh vẫn làm trên máy chủ. Sửa dữ liệu trong lúc máy đang dựng thì bước đó báo lỗi, bấm dựng lại.
- **Gửi duyệt:** tiêu đề mặc định là "Huyền thoại #<số tập> <tên card>", caption mặc định là câu hỏi điểm danh và ghi chú của nó.

Nên xem MP4 bản cuối một lượt trước khi duyệt, nhất là chữ có nằm trong khung và tiếng động có khớp hình.

## Ráp PC cho game mới
Mẫu làm video dọc 50–65 giây cho một game mới: tên game, bảng cấu hình hãng yêu cầu, rồi 8 linh kiện **ảnh thật** lần lượt lắp vào nhau trong 3D như ráp máy (main, CPU, RAM, SSD, tản, case, nguồn, card), đóng nắp, bật máy và câu hỏi. Các bước giống Huyền thoại 3D (giọng từng cảnh do Studio đọc, nhạc nền chọn từ Thư viện nhạc), khác ở những chỗ sau:

- **Ý tưởng:** nhập tên game và dán luôn cấu hình tối thiểu, đề nghị từ trang chính thức (Steam, Epic). AI không tự tra mạng, thiếu thì phải tự điền.
- **8 linh kiện:** chọn trong danh sách của khuôn. Ảnh từng món đã được đo để lắp khớp, nên chưa chọn được món ngoài danh sách hay tải ảnh riêng. Tám món không lắp được với nhau (khác socket, khác loại RAM, tản quá cao, card quá dài) thì báo lỗi và không lưu được.
- **Ảnh game (không bắt buộc):** khung **Ảnh game** ở đầu các ô dữ liệu, chọn ảnh chính thức của hãng từ **Kho tư liệu** cho cảnh Mở đầu, Bảng cấu hình, SSD, Câu hỏi. Ảnh JPG, PNG hay WebP đều được, video tự cắt vừa khung. Nhớ ghi nguồn ảnh.
- **Game chưa có bản PC:** đổi **Tiêu đề bảng cấu hình** (ví dụ "CHƯA CÓ BẢN PC") và tên hai bảng (ví dụ "PS5", "PS5 PRO") để người xem không nhầm là yêu cầu của hãng.
- **Bộ màu:** Tím neon, Đỏ đậm, Xanh dương, Hồng hoàng hôn hoặc Sáng xám trắng, chọn theo không khí của game. Kiểu hình giữ nguyên ở mọi tập.
- **Phụ đề 8 linh kiện:** ngắt cụm bằng dấu `|`, mỗi cụm tối đa 28 ký tự, hiện lần lượt trong cảnh.
- **Lời đọc:** 12 đoạn theo thứ tự mở đầu, yêu cầu của hãng, 8 linh kiện, bật máy, câu hỏi. Viết theo cách đọc.
- **Khớp giọng với cú lắp:** trong lời đọc, đặt dấu `|` ngay trước cụm từ phải trùng lúc món đồ cắm vào, sau dấu phẩy hoặc dấu chấm. Ví dụ: "Ram mười sáu ghi ga bai. | Cắm khe hai, | rồi khe bốn". CPU, RAM, SSD cần 2 dấu; main, tản, case, nguồn, card, bật máy cần 1 dấu. Dấu này không được đọc; thiếu thì video vẫn dựng được nhưng hình không khớp giọng, trang có nhắc.
- **Dựng:** trên máy chủ không có card đồ họa mất khoảng 11–15 phút và các việc khác phải chờ, nên bật **Cài đặt › Máy render** trước khi dựng bản cuối.
- **Trước khi duyệt:** đối chiếu cấu hình trên màn với trang chính thức, và tên món với link affiliate ở bình luận ghim.

## Giải đáp Build PC
Mẫu trả lời **một câu hỏi về cặp CPU và card** (ví dụ "Ryzen 5 5600 cắm RTX 5070 có phí card không?") bằng số đo thật, video dọc khoảng 60 giây, 9 cảnh: câu hỏi, vì sao nghẽn, FPS tụt ở 2 game, cán cân với card rẻ hơn, màn độ phân giải cao hơn, cách tự kiểm tra máy, kết luận cho từng loại màn, câu hỏi cho người xem. Các bước giống Huyền thoại 3D, khác ở những chỗ sau:

- **Ý tưởng:** nhập câu hỏi và dán luôn số đo kèm tên trang, ngày đăng, độ phân giải. AI không tự tra mạng.
- **Ảnh:** khung **Ảnh sản phẩm và ảnh game** ở đầu các ô dữ liệu, chọn từ **Kho tư liệu**. Bốn ảnh sản phẩm phải là **PNG nền trong**; ảnh game dùng ảnh JPG hay PNG nào cũng được, nhớ ghi nguồn. Không chọn thì video vẽ ô có tên.
- **Phụ đề chạy theo giọng:** lời đọc và phụ đề của mỗi cảnh chia **cùng số cụm** bằng dấu `|`; số cụm lệch nhau thì không lưu được. Mỗi cụm phụ đề tối đa 34 ký tự. Lời đọc viết theo cách đọc, phụ đề viết bình thường.
- **Khớp hình với giọng:** trong lời đọc, đặt một dấu `||` thay cho `|` trước cụm phải trùng lúc hình đổi (số FPS tụt, cán cân đứng yên, đóng dấu). Cảnh cuối không cần. Các dấu này không được đọc.
- **Tiếng động:** chỉ có tiếng nhẹ (gió lướt, gõ gỗ, chuông nhỏ), không có tiếng đập mạnh.
- **Câu hỏi hay gặp** là khung câu hỏi của kênh, không phải ảnh chụp bình luận: đừng ghi tên người hỏi không có thật.
- **Trước khi duyệt:** đối chiếu từng con số trên hình với trang đo.

## Đại chiến VS
Mẫu làm video dọc 35–45 giây cho hai sản phẩm cạnh tranh: hai phe hai màu chia đôi màn hình bằng tia sét, thay nhau tung câu khịa kèm thanh số liệu có nguồn. Không chấm điểm, không phân thắng thua; kết bằng câu hỏi để người xem cãi tiếp ở bình luận. Mẫu này thay cho thẻ **So sánh 2 sản phẩm** cũ (video so sánh đã làm vẫn ở màn **Video**, sửa và đăng như trước) và chỉ **dựng bằng code**. Các bước giống Huyền thoại 3D, khác ở những chỗ sau:

- **Ý tưởng:** nhập tên hai sản phẩm và dán luôn số liệu kèm link nguồn. AI không tự tra mạng và chỉ được dùng số bạn dán vào. AI cũng không chọn ảnh, nên kịch bản AI viết xong còn báo thiếu ảnh là đúng; chọn ảnh rồi lưu.
- **Ảnh hai sản phẩm:** khung ở đầu các ô dữ liệu. Mỗi phe một ảnh mặt trước (bắt buộc) và mặt sau (không có thì dùng lại mặt trước), là ảnh PNG đã tách nền chọn từ **Kho tư liệu**, nên lấy ở trang của hãng. Video tự canh giữa và chỉnh cỡ. Bấm lên giữa từng quạt ở ảnh mặt trước để quạt quay, chỉnh **bán kính** cho vòng vàng khít quạt.
- **Bộ màu:** hai phe phải khác màu. AMD đỏ đấu RTX xanh lá, AMD đỏ đấu Intel xanh dương, tản khí cam đấu tản nước xanh dương.
- **Lượt khịa:** 4–8 lượt, hai phe xen kẽ, số lượt chênh tối đa 1. Mỗi lượt có câu khịa 2 dòng, 1–2 thanh số liệu, huy hiệu ngắn, dòng nguồn và lời đọc. Bật **Số thấp hơn là tốt hơn** cho giá, nhiệt độ, điện. Mỗi phe phải hơn ít nhất một chỉ số ngoài giá.
- **Nguồn giá:** tên nguồn bắt đầu bằng "Giá" và phải ghi **Ngày kiểm** trong vòng 2 ngày, không thì không lưu và không dựng được.
- **Lời đọc:** viết theo cách đọc, còn chữ số thì không lưu được.
- **QC vòng 1 (bước 3, Xem trước):** dựng ảnh tĩnh, xem từng cảnh, tick đủ các mục rồi bấm **Xác nhận vòng 1**. Chưa xác nhận thì chưa dựng được bản nháp và chưa tạo được giọng (đỡ tốn phí giọng cho kịch bản chưa ưng).
- **QC vòng 2 (bước 4 và 6):** máy đo khung hình, thời lượng, đoạn đen, đứng hình, mất tiếng, độ to trên bản nháp rồi đo lại trên bản cuối; mục nào chưa đạt hiện màu đỏ và không đi tiếp được. Xem và nghe bản cuối, tick đủ rồi bấm **Xác nhận vòng 2** thì mới gửi được sang Chờ duyệt. Sửa kịch bản thì xác nhận lại cả hai vòng; dựng lại bản cuối hoặc đổi nhạc thì xác nhận lại vòng 2.
- **Giao cho AI QC:** bận thì nhờ trợ lý (Claude, Muse) QC thay cả hai vòng qua kết nối MCP. Trợ lý phải trả lời từng mục kèm đã kiểm thế nào; trang ghi rõ **AI đã QC**, không ghi là bạn đã xem. AI không nghe được tiếng, nên mục đó hiện **Chưa kiểm được, cần người kiểm** và đi kèm ghi chú của video sang Chờ duyệt. Có mục chưa đạt thì AI không qua vòng được. Bạn vẫn tick và xác nhận lại được. Video vẫn dừng ở Chờ duyệt, không tự đăng.
- **Chạy tự động:** Studio chạy tới bản cuối rồi dừng chờ bạn xác nhận vòng 2, không tự gửi sang Chờ duyệt như các mẫu khác. Kịch bản phải có sẵn ảnh hai sản phẩm, nên mẫu này thường làm từng bước.
- **Nhạc nền:** mẫu có nhịp riêng; chọn bài từ Thư viện nhạc thì bài đó thay cho nhịp riêng.
- **Dựng:** trên máy chủ không có card đồ họa, bản cuối mất khoảng 10–15 phút và các việc khác phải chờ, nên bật **Cài đặt › Máy render** trước.

## Review 3D
Mẫu làm video dọc 45–80 giây review **một** sản phẩm bất kỳ (bàn phím, chuột, card, màn hình, tai nghe…) bằng nhiều ảnh thật của hãng: ảnh bay vào, nghiêng, đổi góc trên nền tối, dưới ảnh là bảng số. Có điểm hay (xanh), điểm chưa ổn (đỏ) và kết bằng ai nên mua, ai nên tìm món khác. Chỉ **dựng bằng code**. Các bước giống Đại chiến VS, có cùng hai vòng QC; khác ở những chỗ sau:

- **Ý tưởng:** nhập tên sản phẩm và dán luôn thông số của hãng, bài đánh giá kèm link. AI không tự tra mạng và chỉ được dùng điều bạn dán vào. AI cũng không chọn ảnh, nên kịch bản AI viết xong còn báo thiếu ảnh là đúng; chọn ảnh rồi lưu.
- **Ảnh:** tải 10–16 ảnh từ trang của hãng vào **Kho tư liệu**, rồi mở từng cảnh bấm **Thêm ảnh**. Ảnh nền trong thì sản phẩm đứng riêng, bật thêm **Khối 3D** cho món dẹt như bàn phím để thấy bề dày; ảnh có nền thì thành thẻ bo góc. Dưới 8 ảnh khác nhau thì có cảnh báo vì hình sẽ lặp.
- **Điểm chỉ trên ảnh:** bấm lên ảnh để đặt, chọn **Nhãn chữ** (cổng, nút), **Vòng xoay** (núm) hoặc **Ô đỏ** (chỗ chưa ổn).
- **Màu và phiên bản:** từ 2 ảnh trở lên thì thành bức tường ở mở đầu và ở kết, có đánh số để người xem bình luận. Chỉ để loại shop đang bán.
- **Ý:** 3–6 ý. Mỗi ý có lời đọc, phụ đề, 1–4 ảnh, và nếu cần thì một bảng: dòng tên và giá trị, thanh so độ dài (FPS), 2–3 số lớn, danh sách đánh số. Chưa có ý nào **Chê** thì có cảnh báo.
- **Dấu trong lời đọc:** `|` là sang câu mới, đổi ảnh và đổi phụ đề; `/` chỉ đổi phụ đề. Hai dấu này không được đọc lên, và phụ đề phải có đúng các dấu đó theo cùng thứ tự. Ô **Hiện ở câu số** cho ảnh và dòng bảng xuất hiện đúng câu.
- **Lời đọc:** nói thật là chưa cầm sản phẩm nếu chỉ gom thông tin; viết theo cách đọc, còn chữ số thì không lưu được.
- **Giá:** có dòng tên bắt đầu bằng "Giá" thì phải có nguồn giá kèm **Ngày kiểm** trong vòng 2 ngày.
- **Độ dài:** ước tính quá 80 giây thì có cảnh báo, quá 90 giây thì không lưu được (Chờ duyệt và Reels chỉ nhận tới 90 giây).
- **Nhạc nền:** mẫu có nền nhẹ riêng; chọn bài từ Thư viện nhạc thì bài đó thay cho nền riêng.
- **Dựng:** trên máy chủ không có card đồ họa, bản cuối mất khoảng 15 phút và các việc khác phải chờ, nên bật **Cài đặt › Máy render** trước.

## Deal tuần
Mẫu làm video dọc 35–50 giây giới thiệu **3–5 món đang có giá tốt trong tuần**: mở đầu nói số món và hạn deal, từng món hiện dưới dây đèn, ảnh không nền nổi thẳng trên video, rồi **tem giá hiện đúng lúc đọc giá**, cuối cùng là bảng giá cả tuần và câu hỏi. Chỉ **dựng bằng code**. Các bước giống Huyền thoại 3D, khác ở những chỗ sau:

- **Ý tưởng:** dán 3–5 món kèm tên, phân loại, giá, ngày kiểm giá, link và hạn deal. AI không tự tra giá và chỉ được dùng số bạn dán vào. AI cũng không chọn ảnh, nên kịch bản AI viết xong còn báo thiếu ảnh là đúng.
- **Ảnh từng món:** khung ở đầu các ô dữ liệu, chọn từ **Kho tư liệu**. Phải là PNG đã tách nền sạch, vì ảnh nằm thẳng trên video, viền bẩn sẽ lộ ngay. Nên lấy ảnh của hãng, cạnh dài từ 1200 px, đúng phân loại đang bán. Video tự canh giữa và chỉnh cỡ.
- **Ngày kiểm giá:** phải là hôm nay hoặc hôm qua, viết dạng `2026-12-24`. Giá cũ hơn thì không lưu và không dựng được: mở trang sản phẩm xem lại giá rồi sửa ngày. Deal quá hạn cũng bị chặn.
- **Giá tham khảo:** chỉ điền khi có thật và phải cao hơn giá deal. Để trống thì video không hiện giá gạch ngang.
- **Lời đọc:** mỗi món một câu giới thiệu, không đọc giá trong câu đó. App tự đọc giá theo đúng số trên màn; giá lẻ dưới một nghìn thì đọc "khoảng". Tự viết **Lời đọc giá** thì nhớ kiểm cho khớp.
- **Nhạc nền:** mẫu không có nhạc riêng; không chọn bài thì video chỉ có giọng và tiếng động.
- **Trước khi duyệt:** mở từng link, đối chiếu giá và phân loại với bảng giá ở cảnh cuối.

Series **Deal tuần** không còn thẻ riêng ở tab **Series**: công tắc bật/tắt, **Sửa cấu hình** và **Câu hỏi chờ** nằm ở mục **Series và lịch tuần** cuối khung bên phải của mẫu này.

## Hàng rẻ có dùng được không
Mẫu làm video dọc 35–55 giây kiểm **một món giá rẻ**: món đặt trên bàn kiểm, ảnh không nền nổi thẳng trên video, 3–4 mục kiểm hiện dần kèm **dấu ✓ hoặc ✕ đúng lúc đọc**, cuối cùng đóng dấu **ĐÁNG MUA**, **TẠM ĐƯỢC** hoặc **BỎ QUA**. Chỉ **dựng bằng code**. Các bước giống Huyền thoại 3D, khác ở những chỗ sau:

- **Ý tưởng:** dán tên món, giá, ngày kiểm giá, link, thông số kèm link nguồn. AI chỉ được dùng số bạn dán vào và không chọn ảnh, nên kịch bản AI viết xong còn báo thiếu ảnh là đúng.
- **Ảnh món:** khung ở đầu các ô dữ liệu, chọn từ **Kho tư liệu**. Cần một ảnh chính, PNG đã tách nền sạch. Mỗi mục kiểm có thể có ảnh riêng (ví dụ ảnh chụp phần đế), để trống thì dùng ảnh chính. Món tự đứng sát mặt bàn.
- **Quạt quay:** món có quạt thì bấm **Đặt quạt** cạnh ảnh, bấm vào giữa trục quạt rồi bấm ít nhất 5 điểm quanh mép ngoài của cánh. Vòng xanh khớp mép cánh thì bấm **Dùng**, cánh quạt sẽ quay ngay trên ảnh đó. Chọn ảnh thấy trọn vòng cánh. Đổi ảnh thì phải đặt lại quạt; không đặt thì ảnh đứng yên.
- **Nguồn:** mục nào cũng phải có, là link `https://` hoặc ghi `tự thử`. Lời đọc nói đã dùng thử mà không mục nào ghi `tự thử` thì không lưu được.
- **Điểm trừ:** phải có ít nhất một mục **Không đạt**. Món thật sự không có điểm trừ thì điền ô **Vì sao không có điểm trừ**.
- **Kết luận BỎ QUA:** caption không mời mua món đó. Nên điền **Món thay thế**, chỉ gắn link của món thay thế khi đăng.
- **Lời đọc:** không viết giá, "Đạt", "Không đạt" hay chữ trên dấu kết luận. App tự đọc các câu đó theo đúng dữ liệu.
- **Ngày kiểm giá:** phải là hôm nay hoặc hôm qua, viết dạng `2026-12-24`.
- **Nhạc nền:** mẫu không có nhạc riêng; không chọn bài thì video chỉ có giọng và tiếng động.
- **Trước khi duyệt:** mở từng link nguồn, đối chiếu với chữ trên màn.

Series **Hàng rẻ có dùng được không** không còn thẻ riêng ở tab **Series**: công tắc bật/tắt và **Sửa cấu hình** nằm ở mục **Series và lịch tuần** cuối khung bên phải của mẫu này.

## Mẹo 30 giây
Mẫu làm video dọc 30–40 giây giải quyết **một vấn đề PC**: câu hỏi, vì sao, cách sửa từng bước, kết quả bằng số, rồi khảo sát "Anh em nào bị giống vậy không?". Ảnh thật trong cảnh 3D, máy quay luôn chuyển động. Chỉ **dựng bằng code**. Các bước giống Huyền thoại 3D, khác ở những chỗ sau:

- **Giọng và nhạc có sẵn:** tập mới tự chọn giọng **Hải Đăng**, tốc độ **1.25** và bài **Nhạc GG Setup** trong Thư viện nhạc. Đổi giọng ở **Tùy chọn thêm** hoặc bước **Giọng đọc**, đổi hay bỏ nhạc ở bước **Bản cuối**. Thư viện không có bài tên đó thì tập không có nhạc.
- **Ý tưởng:** dán vấn đề, cách sửa và số liệu kèm link nguồn. AI chỉ được dùng số bạn dán vào.
- **Cảnh 3D:** chọn **Main 3D, hai thanh RAM đổi khe** cho mẹo về khe RAM (ghi khe đang cắm ở từng bước, đếm từ CPU ra; ảnh là RAM DDR4 nên số liệu cũng phải là DDR4), hoặc **Ảnh sản phẩm xoay** cho mọi mẹo khác. Ảnh chọn từ **Kho tư liệu**, PNG đã tách nền; mỗi bước có thể có ảnh riêng, để trống thì dùng ảnh chính.
- **Thẻ trên hình:** mỗi nguyên nhân dùng **hai thẻ thông số** hoặc **một thanh số liệu**; mỗi cách sửa dùng **công tắc** (có thể kèm phím bấm) hoặc **một thanh số liệu**. Các thanh cùng đơn vị dài theo cùng một thang, nên so được với nhau.
- **Phụ đề:** cách cụm bằng dấu `|`, từ khoá đặt giữa hai dấu `*` thì có màu vàng.
- **Nguồn:** ít nhất một link `https://`. Số tính ra thì ghi cách tính ở ô ghi chú của **Kết quả**.
- **Độ dài:** dưới 30 giây sẽ không qua QC, trên 45 giây thì có nhắc, trên 60 giây thì không lưu được.
- **Trước khi duyệt:** mở từng link nguồn, đối chiếu với số trên màn.

Series **Mẹo 30 giây** không còn thẻ riêng ở tab **Series**: công tắc bật/tắt và **Sửa cấu hình** nằm ở mục **Series và lịch tuần** cuối khung bên phải của mẫu này.

## Cấu hình bẩn
Mẫu làm video dọc 35–45 giây về **một bộ PC giá rẻ từ đồ cũ**, kể kiểu troll để người xem vào cãi: câu hỏi khiêu khích, từng món trừ tiền trong ví, đoán card, tổng tiền, chiến được game gì, rồi hỏi "ngon hay phí tiền?". Chỉ **dựng bằng code**. Các bước giống Huyền thoại 3D, khác ở những chỗ sau:

- **Giọng và nhạc có sẵn:** giọng **Adam** (VieNeu), tốc độ **1.35**, và nhạc hài không lời đi kèm mẫu. Đổi nhạc ở bước **Bản cuối**. Nhạc kèm theo phải ghi nguồn: caption có sẵn dòng ghi nguồn; nếu đổi sang bài khác thì xoá dòng đó.
- **Biểu cảm:** viết `[cười]`, `[thở dài]` hoặc `[hắng giọng]` ngay trong lời đọc. Giọng VieNeu đọc thành tiếng; giọng của dịch vụ khác có thể đọc cả chữ, nên đổi giọng thì xoá các ngoặc này.
- **Ảnh thật:** mỗi món chọn một ảnh từ **Kho tư liệu**, nền trắng hoặc PNG đã tách nền; nền trắng được tách tự động. Món chưa có ảnh thì video dùng hình 3D. Ảnh của món **Vỏ case** cũng là hình ở cảnh mở đầu và hai cảnh cuối.
- **Giá:** tính bằng nghìn đồng. Vài món bán chung một giá thì để trống giá của chúng rồi điền **Chốt giá chung** ở món cuối. Tổng và tiền dư do app tự cộng; lời đọc và phụ đề có nhắc số tiền thì phải sửa theo.
- **Trước khi duyệt:** kiểm lại giá từng món trong ngày và cấu hình tối thiểu của game, dán link vào **Nguồn**.

## Giải đáp: đọc tên
Mẫu làm video dọc khoảng 60 giây chỉ **cách đọc tên một con chip**: tên được tách thành 4 cụm (hạng, đời, bậc, đuôi) rồi giải nghĩa từng cụm, thêm một cú lừa hay gặp, một con của hãng khác, và câu hỏi cuối. Cùng nét hình với **Giải đáp Build PC**, khác ở những chỗ sau:

- **Giọng và nhạc có sẵn:** giọng **Trí Phương**, tốc độ **1.3**, nhạc **Nhạc GG Setup** nếu có trong Thư viện nhạc.
- **Ảnh:** hai con chip, mỗi con một ảnh PNG đã tách nền từ **Kho tư liệu**. Nên chọn ảnh thấy rõ tên khắc trên chip.
- **Lời đọc và phụ đề:** cảnh 2 đến 8 chia đúng 4 cụm bằng dấu `|`, vì hình đổi theo từng cụm.
- **Cú lừa:** điểm của con đời mới phải cao hơn con đời cũ; ghi rõ bài đo và nguồn.

## Tin game
Mẫu làm **bản tin 3–5 tin game**, video dọc 40–65 giây: mở đầu có ngày, mỗi tin một cảnh với số thứ tự, tiêu đề lớn, ảnh chuyển động và một hình minh hoạ hiện **đúng lúc đọc**, cuối cùng là bảng số thứ tự mời bình luận. Chữ chạy theo lời, băng tin chạy dưới, có nhạc hiệu riêng. Chỉ **dựng bằng code**. Các bước giống Huyền thoại 3D, khác ở những chỗ sau:

- **Ý tưởng:** dán 3–5 tin, mỗi tin ghi chuyện gì, **ngày ra tin và link nguồn**. AI chỉ viết theo những gì bạn dán và không chọn ảnh, nên kịch bản AI viết xong còn báo thiếu ảnh và ghi chú ảnh là đúng.
- **Nguồn:** tin nào cũng phải có tên nguồn, ngày và link `https://`. Nguồn ra sau ngày của bản tin thì không lưu được; tin cũ hơn 10 ngày thì có nhắc.
- **Ảnh của từng tin:** khung ở đầu các ô dữ liệu, chọn từ **Kho tư liệu**, cạnh ngắn ít nhất 700 px. Nên dùng ảnh trong bộ báo chí của hãng game. Ảnh 2 không bắt buộc, có thì đổi ảnh giữa tin.
- **Ghi chú ảnh:** hiện nhỏ trên video, bắt buộc. Ghi `Ảnh: tên hãng`, hoặc `Ảnh minh hoạ: tên tác giả` khi ảnh không phải của game đó.
- **Hình minh hoạ:** chọn **Con số lớn**, **Mốc thời gian**, **Danh sách** hoặc **Câu chốt**; ô **Hiện lúc đọc câu thứ** quyết định lúc hiện.
- **Loại tin** quyết định màu: đỏ là cảnh báo, vàng là sự kiện, xanh dương là cập nhật, xanh lá là tin vui.
- **Ngày của bản tin:** viết dạng `2026-12-25`, là ngày đăng. App tự đọc câu "Bản tin game ngày …", đừng viết lại vào lời đọc.
- **Nhạc nền:** không chọn bài thì video dùng nhạc hiệu của mẫu.
- **Trước khi duyệt:** mở từng link nguồn, đối chiếu tiêu đề, con số, ngày và lời đọc. Tin chưa được hãng xác nhận phải nói rõ.

## Mặt cắt 3D – Sa bàn
Mẫu làm video dọc **tối đa 180 giây**: một sa bàn 3D thu nhỏ trên bàn gỗ, màu pastel viền đen, cắt đôi để thấy bên trong, có bàn tay làm việc. Không có nhân vật Tèo. Tập đầu tiên: **Khi mối làm tổ dưới nền nhà bạn** (14 câu, khoảng 78 giây).

- **Chọn tập, không nhập ý tưởng:** mỗi chủ đề cần một cảnh 3D vẽ riêng, nên form có ô **Tập** thay cho ô ý tưởng. Chủ đề không có trong danh sách là chưa có cảnh, app báo "Chủ đề này chưa có cảnh 3D" và không dựng.
- **Lời có sẵn:** tạo video xong là có đủ lời của tập, không gọi AI. Sửa lời từng câu ở bước **Kịch bản** được, nhưng phải giữ đủ số câu và các từ mà hình chờ để đổi; thiếu từ nào app báo đúng câu và từ đó. **Lấy lại lời của tập** đưa về lời gốc.
- **Tên kênh:** ở bước **Kịch bản**, ô **Tên kênh** (tối đa 24 ký tự, ví dụ `@tenkenh`) ghi tên lên đồ vật ở vài cảnh: cánh cửa của tập mối, gạch bếp và thùng giấy của tập gián. Để trống thì không hiện. Đổi tên là phải QC lại từ vòng 1, như sửa lời.
- **Giọng có sẵn:** giọng **Hải Đăng**, tốc độ **1.15**. Bấm **Tạo giọng**, hoặc tải file giọng `.wav`/`.mp3` đọc đủ các câu theo thứ tự.
- **Nhạc và tiếng động:** có sẵn trong mẫu, nhạc tự nhỏ lại khi có lời.
- **Hai vòng QC, bắt buộc:** vòng 1 ở bước **Xem trước** (kịch bản và ảnh vẽ cảnh), chưa xác nhận thì chưa dựng nháp, chưa tạo giọng. Vòng 2 ở bước **Bản cuối** (lời đọc, âm thanh, chuyển động): app tự đo khung hình, độ dài, độ to, đoạn đứng hình hay mất tiếng, rồi bạn xem, nghe và xác nhận; chưa xác nhận thì chưa gửi duyệt được. Sửa lời là phải QC lại từ vòng 1. Chạy **Tự động** thì không hỏi vòng 1; nếu lỗi ở bản cuối, bấm **Dựng bản cuối theo giọng** để dựng lại ngay, vòng 2 vẫn phải xác nhận.
- **Thời gian dựng:** bản nháp và bản cuối đều dựng đủ khung hình, khoảng 10–20 phút trên máy chủ. Bật **Cài đặt › Máy render** thì máy có card đồ họa của nhóm dựng thay, chỉ vài phút. Máy render cài từ trước 28/12/2026 phải cập nhật mã nguồn và chạy lại lệnh cài một lần; chưa làm thì bước dựng báo lỗi.
- **Tập có chữ (Blender):** hiện có tổ mối, **Khi nhà bạn có một con gián**, **Khi kiến chúa xây tổ**, **Khi một con ve sầu nằm dưới đất** và **Khi bạn nuôi cá lóc bông làm cảnh** (mỗi tập 14 câu, khoảng 90 giây, riêng con gián khoảng 125 giây, cá lóc bông khoảng 105 giây). Hình do Blender vẽ: gỗ, gạch, đất có chất liệu và bóng đổ thật, 24 hình/giây. Bản nháp và bản cuối **chỉ dựng trên máy render đã cài Blender 5.3 trở lên** (tải từ blender.org, bản Microsoft Store không dùng được), nên phải bật **Cài đặt › Máy render**. Sửa lời rồi dựng lại trong vòng 30 ngày trên cùng một máy thì máy chỉ vẽ lại những câu đã đổi (tập tổ mối thì vẽ lại hết; ổ đĩa còn dưới 20 GB thì hình của tập cũ nhất bị xoá trước). Bản cuối 78 giây mất khoảng 35 phút, bản nháp nhỏ và ít mẫu nên nhanh hơn. Ảnh tĩnh ở bước **Xem trước** vẫn là kiểu hoạt hình, chỉ để soát bố cục và nhãn. Máy render cài Blender ở chỗ lạ thì đặt biến `BLENDER_PATH`.
- **Trên 90 giây:** gửi duyệt được, nhưng Facebook Reels chỉ nhận video tới 90 giây; app nhắc ở bước Kịch bản.

## Tier list
Mẫu **Tier list** dựng video xếp hạng 5–6 món, tối đa 7 (ví dụ VGA 15–20 triệu) lên bảng S/A/B/C/D: mở đầu, mỗi món một cảnh rồi rơi vào đúng hàng, cả bảng chốt, và câu hỏi bình chọn ở cuối.
- **Nhập dữ liệu:** điền tên, giá, hãng, lý do, nguồn của từng món; chấm 5 tiêu chí **Tốt / Được / Kém** và ghi một dữ kiện ngắn cho mỗi tiêu chí. Mỗi món có thể chọn ảnh từ Thư viện; món không có ảnh thì video vẽ thẻ chữ, không báo lỗi.
- **Điểm và hạng do máy tính, không gõ tay:** điểm = tổng (trọng số × Tốt 1, Được 0,5, Kém 0). Hạng: S từ 75, A 60–74, B 50–59, C 35–49, D dưới 35. Bảng trong form hiện điểm và **Hạng tính sẵn** cạnh **Hạng đang ghi**; lệch nhau thì báo lỗi, bấm **Dùng X** để sửa theo điểm. App không tự sửa hạng.
- **Luật của bảng:** món cuối phải là hạng S, có ít nhất một món hạng C hoặc D (và món C/D phải có ít nhất một tiêu chí Kém), mỗi hàng tối đa 3 món, món nào cũng có nguồn, danh sách nguồn không để trống. Lời đọc gồm 1 câu mở đầu, mỗi món 1 câu (100–200 ký tự; dưới 80 thì có cảnh báo; mỗi đoạn tối đa 200 ký tự), 1 câu chốt bảng và 1 câu kết; chữ trên màn thì ngắn (lý do tối đa 40 ký tự). Video dài khoảng 50–65 giây, 7 món khoảng 80 giây; ước tính quá 80 giây thì có cảnh báo, quá 90 giây thì không lưu được.
- **Hai phong cách:** **Bảng xếp hạng Tier** (thẻ lớn ở dưới, đóng dấu rồi bay lên hàng) và **Giám khảo chấm điểm** (bảng 5 tiêu chí, điểm đếm lên, thẻ trên bảng có điểm). **Tự động** chọn Giám khảo khi có từ 2 món hạng C/D, còn lại chọn Tier.
- Các bước (ảnh xem thử, giọng đọc, bản nháp, bản cuối, gửi duyệt) giống mẫu Huyền thoại. Series Tier list cũ không còn thẻ ở tab **Series** nhưng video và dữ liệu cũ vẫn giữ nguyên; công tắc và cấu hình của nó ở mục **Series và lịch tuần** cuối khung bên phải.

## Trợ lý (Claude, Muse)
Qua kết nối MCP có các công cụ `template_video_create` (có `template_key` để chọn mẫu: `mat-cat-2d`, `huyen-thoai-3d`, `tier-list`, `rap-pc`, `giai-dap`, `dai-chien-vs`, `review-3d`, `deal-tuan`, `hang-re`, `meo-30s`, `cau-hinh-ban`, `giai-dap-ten`, `tin-game` hoặc `mat-cat-3d`; `auto` cho chế độ Tự động, chọn được giọng và tốc độ), `template_video_update_script`, `template_video_stills`, `template_video_render`, `template_video_generate_voice` (chọn được giọng và tốc độ), `template_video_attach_voice` (chỉ Mặt cắt 2D và Mặt cắt 3D), `template_video_render_final`, `template_video_publish`, `template_video_frames` (xem khung hình bản nháp, bản cuối), `template_video_confirm_qc` (ghi kết quả AI QC, chỉ khi bạn giao) và `template_video_get` để theo dõi.

Khuôn có ảnh: trợ lý ghi `media:<số ảnh trong Kho tư liệu>` vào ô ảnh của dữ liệu, app tự chép và chỉnh cỡ như khi bạn chọn trên trang. Nhờ vậy trợ lý làm được trọn một tập (ví dụ bản tin game mỗi ngày) rồi để ở **Chờ duyệt** cho bạn xem.
