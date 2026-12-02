# Phase 4.2.1 · Ma trận kiểm thử Wonder Board

02/12/2026, Asia/Bangkok. Một hàng là một phiên hoặc nhóm thao tác có chung điều kiện. Nguồn `E##` là ảnh Browser Use trong chat của phiên QA và chưa có đường dẫn tệp. Các biến thể chưa kiểm nằm trong kết quả từng trường hợp. Dấu `—` chỉ thông tin chưa đo hoặc không có.

## ENV-01 · Môi trường · PASS

- **Điều kiện** — Trang Wonder Board mới, origin chính.
- **Thao tác và đầu vào** — Mở Wonder Board → Cài đặt, đọc nhãn → đóng; kiểm kích thước và tên script từ tài liệu tải.
- **Kỳ vọng** — Bundle xác định được; AI và quyền gửi hiện rõ.
- **Quan sát, bản đọc và phản hồi** — 1258 × 840, 100%, Hàn + Anh, nhận dạng Tự động, AI Bật. Quyền gửi tắt (chỉ cục bộ). UI liệt kê deepseek-flash / gemini-2.5-flash, chưa xác nhận cấu hình hoạt động.
- **Bằng chứng** — E01, E54. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## ENV-02 · Hai origin · PASS

- **Điều kiện** — Cùng cổng 4173, hai tab.
- **Thao tác và đầu vào** — Mở localhost, mở danh sách bảng; so tên bundle và số bảng của 127.0.0.1.
- **Kỳ vọng** — Cả hai trang mở được và có thể đối chiếu dữ liệu theo origin.
- **Quan sát, bản đọc và phản hồi** — Bundle trùng. localhost có 1 bảng mặc định; 127.0.0.1 có 9 bảng sau reload. So sánh chỉ đọc, không chuyển nội dung.
- **Bằng chứng** — E43, E46, DOM localhost. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## UX-01 · Lần đầu và nhận biết chế độ · PARTIAL

- **Điều kiện** — Bảng QA mới, trạng thái ban đầu.
- **Thao tác và đầu vào** — Mở bảng, đọc hướng dẫn và trạng thái; mở Cài đặt và đọc hai nhóm ngôn ngữ.
- **Kỳ vọng** — Có hướng dẫn bắt đầu và dễ phân biệt mục tiêu học với phạm vi nhận dạng.
- **Quan sát, bản đọc và phản hồi** — Lời mời viết và chỉ báo AI dễ thấy. Hai nhóm có giải thích trong Cài đặt; nút Hàn + Anh và Chấm ngay ở màn hình chính cần người mới tự suy ra vai trò. Nút phía phải thanh bút nằm ngoài vùng nhìn ban đầu.
- **Bằng chứng** — E01, E09. **Mức độ** — P3. **Tái lập hoặc thời gian** — —.

## HWR-01 · Hi, dấu chấm cuối · PASS

- **Điều kiện** — Bảng QA chính mới, Phấn 100%, chuột.
- **Thao tác và đầu vào** — Viết H ba nét; viết thân i; click tạo chấm i; chờ, xem lại chẩn đoán cục bộ sau vòng thao tác.
- **Kỳ vọng** — Bảng giữ dấu chấm và có thể đọc Hi.
- **Quan sát, bản đọc và phản hồi** — Hi rõ trên bảng và có ghi chú từ vựng cùng mây/mũi tên. Bản đọc Hi, phương án phụ Hj; local-freehand-latin RECOGNIZED, 5 nét, 2 nhóm.
- **Bằng chứng** — E02–E04, bản đọc sau E54. **Mức độ** — —. **Tái lập hoặc thời gian** — 2 lần thấy Hi; lượt đầu chưa đo thời gian tới phản hồi..

## HWR-02 · H → Hi → Hi there · PARTIAL

- **Điều kiện** — Bảng Latin mới; chuột Phấn ở 100%.
- **Thao tác và đầu vào** — Vẽ H; Chấm ngay; thêm i và chấm; Chấm ngay; vẽ there ở bên phải; Chấm ngay.
- **Kỳ vọng** — Trạng thái thay đổi theo chữ mới và phản hồi cũ giữ neo nếu vẫn phù hợp.
- **Quan sát, bản đọc và phản hồi** — H riêng không chắc; Hi hiện mây. Sau khi thêm there, chỉ còn ghi chú Hi, trạng thái không chắc; chưa xác nhận bản đọc của toàn cụm. Nét nhìn rõ, dù r/e dựng bằng nhiều đoạn.
- **Bằng chứng** — E26–E28, E39. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## HWR-03 · Latin rời và hoa/thường · PARTIAL

- **Điều kiện** — Bảng Latin, 100%, chuột.
- **Thao tác và đầu vào** — Vẽ i, l, j, O, o, g, a, e, HI, hi ở các vị trí cách nhau; chấm ngay.
- **Kỳ vọng** — Các nét/dấu phân biệt nhìn được; đọc đúng nếu hệ thống tự tin.
- **Quan sát, bản đọc và phản hồi** — Các hình thân chữ nhìn được. Dấu chấm của i/j rời và rất mờ trong dãy này. Không có bản đọc đối chiếu theo từng chữ; chỉ ghi chú Hi cũ được thấy.
- **Bằng chứng** — E29–E31. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## HWR-04 · Input Latin lỗi hình · INVALID_TEST_INPUT

- **Điều kiện** — Dãy Latin sau Hi there, 100%.
- **Thao tác và đầu vào** — Vẽ I riêng, thanh trên giữa lúc thanh đầu trang đổi hàng; vẽ các nét còn lại.
- **Kỳ vọng** — I có thân nối với hai thanh.
- **Quan sát, bản đọc và phản hồi** — Thanh ngang trên tách rõ khỏi thân. Loại mẫu trước khi chấm nhận dạng; dấu hiệu dịch canvas được theo dõi ở UI-07.
- **Bằng chứng** — E29. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## HWR-05 · Hangul đích, nhóm 1 · FAIL

- **Điều kiện** — Bảng QA chính, chuột Phấn 100%.
- **Thao tác và đầu vào** — Vẽ 가, 카, 나, 다 trên một hàng cùng mẫu độc lập 라; Chấm ngay.
- **Kỳ vọng** — Giữ đúng hình; ghi bản đọc tin cậy theo vùng hoặc nói rõ bất định.
- **Quan sát, bản đọc và phản hồi** — Nét hiển thị phân biệt bằng mắt. Chẩn đoán gộp nhiều âm tiết vào một vùng, đọc một phần `ㅂ 다 티ㅏ`, không gán được 1:1; không có phản hồi Hangul.
- **Bằng chứng** — E03, E04, bản đọc sau E54. **Mức độ** — P1. **Tái lập hoặc thời gian** — —.

## HWR-06 · Hangul đích, nhóm 2 · FAIL

- **Điều kiện** — Bảng Nét bổ sung, chuột 100%.
- **Thao tác và đầu vào** — Vẽ 자, 커, 아, 어, 오, 우, 으, 이, 구; ㅇ dựng bằng 8 đoạn liền hình bát giác; Chấm ngay.
- **Kỳ vọng** — Phân biệt dọc/ngang, nguyên âm đối lập và giữ 자/커 độc lập.
- **Quan sát, bản đọc và phản hồi** — Dãy nhìn rõ bằng mắt với nét gấp của ㅇ. Vùng chung hàng đầu chỉ có `ㅁ 데 사 자 데 디ㅏ ㅂ`; hàng nguyên âm không có bản đọc tin cậy. Không thể kết luận ứng dụng đã nhầm đúng cặp 자/커 1:1.
- **Bằng chứng** — E24, E53, E54. **Mức độ** — P1. **Tái lập hoặc thời gian** — —.

## HWR-07 · Phụ âm thường, căng, bật hơi · PARTIAL

- **Điều kiện** — Bảng Nét bổ sung, 100%.
- **Thao tác và đầu vào** — Vẽ 따, 까, 하; lần lượt thêm cạnh mẫu 타, chấm ngay.
- **Kỳ vọng** — Có thể tách các hình gần nhau và cho biết ứng viên nếu chưa chắc.
- **Quan sát, bản đọc và phản hồi** — Ba hình đích nhìn được; nhóm chỉ có bản đọc một phần `타 디ㅏ`, chưa ghép được riêng từng hình. Không có dữ liệu để đánh giá romanization của 하 hoặc 구.
- **Bằng chứng** — E53, E54. **Mức độ** — P1. **Tái lập hoặc thời gian** — —.

## HWR-08 · Input Hangul lỗi hình · INVALID_TEST_INPUT

- **Điều kiện** — Bảng Nét bổ sung; thanh đầu trang đổi hàng.
- **Thao tác và đầu vào** — Vẽ mẫu `나` đầu tiên của `나무`, và `타` trong lượt bổ sung.
- **Kỳ vọng** — Các nét phải nối theo thứ tự đã định.
- **Quan sát, bản đọc và phản hồi** — Nét của 나 đầu và thanh trên của 타 bị lệch thấy rõ. Hai mẫu bị loại khỏi phép đo nhận dạng.
- **Bằng chứng** — E25, E53. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## HWR-09 · Benchmark Hangul độc lập · FAIL

- **Điều kiện** — Hai bảng QA, Phấn, chuột.
- **Thao tác và đầu vào** — Chọn ngoài danh sách đề bài: 라, 머, 버, 서, 저, 니, 도, 모, 부, 누, 르, 거, 비, 사, 미, 바, 너. Viết mỗi âm tiết một lần, xa nhau 135–142 px, ba hàng chính và một hàng bổ sung; Chấm ngay.
- **Kỳ vọng** — Đọc đúng nếu nhãn tin cậy; có ánh xạ từng mẫu để kiểm tra.
- **Quan sát, bản đọc và phản hồi** — 17 hình nhìn được. Bản đọc hiện theo nhóm, có cụm không khớp dãy đã viết và cụm trống. Không có biên từng âm tiết đủ tin cậy để tính điểm.
- **Bằng chứng** — E03, E04, E24, E54, bản đọc sau E54. **Mức độ** — P1. **Tái lập hoặc thời gian** — —.

## HWR-10 · Từ Hàn và lặp từ · PARTIAL

- **Điều kiện** — Bảng Nét bổ sung, chuột.
- **Thao tác và đầu vào** — Viết `나` rồi ngừng theo quan sát; thêm `무`; viết lại `나무` cách xa, tiếp tục `바다` và `바나나`; Chấm ngay.
- **Kỳ vọng** — Cập nhật khi viết tiếp, phân vùng đúng và giữ phân biệt 2 lần xuất hiện.
- **Quan sát, bản đọc và phản hồi** — Bản 나무 đầu có nét lệch và được loại; 나무 thứ hai, 바다, 바나나 có hình đọc được trên ảnh trước reload. Không quan sát được bản đọc tin cậy cho từng từ.
- **Bằng chứng** — E25; ảnh sau là E52. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## HWR-11 · Từ go, kích thước lớn hơn · PARTIAL

- **Điều kiện** — Bảng Nét bổ sung, chuột, 100%.
- **Thao tác và đầu vào** — Vẽ g và o bằng 16 drag đoạn thẳng, cao khoảng 45–60 px ở hàng riêng; Chấm ngay.
- **Kỳ vọng** — Đọc `go` hoặc giữ trạng thái bất định.
- **Quan sát, bản đọc và phản hồi** — Bản đọc của vùng 16 nét trống, `AMBIGUOUS`; không quan sát được Jo. Không có phản hồi sai cho vùng này.
- **Bằng chứng** — E53–E54. **Mức độ** — —. **Tái lập hoặc thời gian** — 1 lần, không gọi Vision..

## HWR-12 · Từ Anh còn lại · NOT_TESTED

- **Điều kiện** — Chuột; chưa tạo mẫu.
- **Thao tác và đầu vào** — Hello, cat, dog, book, milk, school, apple, coffee, student; chưa viết tay.
- **Kỳ vọng** — So bản đọc với từng từ có hình hợp lệ.
- **Quan sát, bản đọc và phản hồi** — Chưa có mẫu. Các từ trùng trong bài gõ thuộc TXT.
- **Bằng chứng** — —. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## HWR-13 · Từ Hàn còn lại và giải thích ký tự · NOT_TESTED

- **Điều kiện** — Chuột; chưa tạo mẫu.
- **Thao tác và đầu vào** — 사과, 학교, 학생, 독 → 독학, 한국어, 안녕하세요; kiểm đọc và phân biệt Jamo với âm tiết.
- **Kỳ vọng** — Có mẫu từ, ranh giới, cách đọc hoặc phản hồi phù hợp.
- **Quan sát, bản đọc và phản hồi** — Các lần xuất hiện dạng gõ không đi qua HWR. Chưa thử chuỗi 독 → 독학 bằng chuột, chưa có phản hồi đọc Jamo để đánh giá.
- **Bằng chứng** — —. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## HWR-14 · Ba kích cỡ và nhịp viết · PARTIAL

- **Điều kiện** — Chuột, khác vị trí.
- **Thao tác và đầu vào** — Hi chữ H cao khoảng 58 và 47 px, dãy chữ rời khoảng 32 px. Có ngắt giữa H/i và 나/무, dùng Chấm ngay xen giữa.
- **Kỳ vọng** — Cùng từ vào ba cỡ, lặp cách viết và so bản đọc; không khoá diễn giải ở từng phần.
- **Quan sát, bản đọc và phản hồi** — Đã lặp Hi ở hai cỡ và quan sát được sau i; chữ rời là đầu vào khác. Chưa thử cùng từ ở ba cỡ, nhịp nhanh kiểu người thật, hay I → I agree → I agree with you bằng chuột.
- **Bằng chứng** — E02, E25–E29. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## TXT-01 · Văn bản nhập vs OCR · PASS

- **Điều kiện** — Bảng QA chính + Gõ chữ, local-only.
- **Thao tác và đầu vào** — Gõ `I has a apple.` và commit; chấm. Đối chiếu `I have an apple.` ở bảng Gõ chữ; đọc bản chép vùng sau vòng UI.
- **Kỳ vọng** — Phân tích trên đúng chuỗi nhập; vẽ marker cạnh hai vị trí sai, chấp nhận câu đối chứng.
- **Quan sát, bản đọc và phản hồi** — Hai sửa đúng trên câu sai. Câu đúng có dấu kiểm xanh. Bản đọc câu sai là chính xác `I has a apple.`, `typed-ground-truth`, 2 ghi chú; không trộn vào HWR.
- **Bằng chứng** — E05–E07, bản đọc sau E54. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## TXT-02 · Bài tiếng Anh đúng · PASS

- **Điều kiện** — Bảng Ngữ pháp mới, dán nhiều dòng qua Gõ chữ.
- **Thao tác và đầu vào** — Nhập `I agree.` / `I go home.` / `I want some milk.` / `She likes coffee.` / `He is a student.`; Chấm ngay.
- **Kỳ vọng** — Không vẽ marker lỗi cho các câu đúng.
- **Quan sát, bản đọc và phản hồi** — Năm dòng hiện, thấy dấu kiểm và lời khen; không thấy sửa lỗi giả trên nhóm đúng trong các ảnh quan sát.
- **Bằng chứng** — E10–E13. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## TXT-03 · Hai lỗi Việt–Anh trong một câu · PASS

- **Điều kiện** — Bảng Ngữ pháp nhiều dòng; đối chứng bảng trộn.
- **Thao tác và đầu vào** — Nhập `I am agree.` / `I go to home.` / `I am agree and go to home.`. Chấm; lặp câu hai lỗi riêng trên bảng trộn.
- **Kỳ vọng** — Sửa `am agree → agree`, `go to home → go home` thành hai mục độc lập.
- **Quan sát, bản đọc và phản hồi** — Hai sửa xuất hiện đúng, gồm cả trường hợp riêng và hai vị trí trong một câu; ảnh cuối lượt chấm lại bảng dài không giữ tất cả marker (AN-04).
- **Bằng chứng** — E11, E12, E19, E20. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## TXT-04 · Chủ ngữ ngôi ba · PARTIAL

- **Điều kiện** — Nhập, chế độ tự động, local-only.
- **Thao tác và đầu vào** — `She go to school every day.` ở Gõ chữ; `He go to school.` trong batch Ngữ pháp.
- **Kỳ vọng** — Gợi ý `go → goes` đúng vị trí.
- **Quan sát, bản đọc và phản hồi** — She có mây, mũi tên và giải thích; He được gạch dưới `go` sau chấm lượt tiếp theo, chưa thấy lời giải của mục He trong viewport.
- **Bằng chứng** — E08, E13. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## TXT-05 · Danh từ số nhiều · FAIL

- **Điều kiện** — Bảng Ngữ pháp và bảng Kiểm lại mới.
- **Thao tác và đầu vào** — Nhập `I have two book.`; chấm ở cả hai bảng, dùng bảng Kiểm lại như đối chứng không nhiễu.
- **Kỳ vọng** — Sửa `book → books` hoặc không xác nhận câu đúng.
- **Quan sát, bản đọc và phản hồi** — Dấu kiểm xanh trong cả hai lần; bảng riêng sau hoạt ảnh có `Great job!`. Đây là lời khen sai có thể tái lập.
- **Bằng chứng** — E13, E21, E22. **Mức độ** — P1. **Tái lập hoặc thời gian** — Bảng riêng khoảng 2 s từ trước click Chấm ngay đến mẫu ảnh có dấu kiểm..

## TXT-06 · Trợ động từ ngôi ba · PARTIAL

- **Điều kiện** — Bảng Ngữ pháp và bảng Kiểm lại.
- **Thao tác và đầu vào** — Nhập `She don’t like coffee.` trong batch, rồi thử riêng `She don't like coffee.`; Chấm ngay.
- **Kỳ vọng** — Gợi ý `don't → doesn't`, giữ nguyên câu.
- **Quan sát, bản đọc và phản hồi** — Hai câu nhìn thấy, chưa thấy marker/lời sửa tương ứng trong ảnh quan sát. Chưa truy hồi đủ ghi chú cạnh từng dòng để xác định nó bị bỏ sót ở mọi lượt.
- **Bằng chứng** — E12, E13, E22. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## TXT-07 · Thì với mốc thời gian rõ · PASS

- **Điều kiện** — Bảng Kiểm lại, Gõ chữ.
- **Thao tác và đầu vào** — Nhập `I go to school yesterday.` riêng; Chấm ngay.
- **Kỳ vọng** — Gợi ý `went` dựa trên `yesterday`.
- **Quan sát, bản đọc và phản hồi** — Mây ở `go`, ghi chú `go → went` và lý do mốc quá khứ. Ảnh có lời khen xanh của câu số nhiều phía trên, tách vùng.
- **Bằng chứng** — E22. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## TXT-08 · Câu Hàn đúng và biến thể · PASS

- **Điều kiện** — Bảng Hàn và đa ngữ, Gõ chữ.
- **Thao tác và đầu vào** — Dán 7 dòng: `저는 학생이에요.` / `저는 의사예요.` / `저는 학생이 아니에요.` / `이거는 책이에요.` / `이건 책이에요.` / `저는 커피를 마셔요.` / `안녕하세요.`; Chấm ngay.
- **Kỳ vọng** — Không chấm sai biến thể hợp lệ.
- **Quan sát, bản đọc và phản hồi** — Thấy bảy dòng, một dấu kiểm cho 학생이에요, chưa thấy báo sai ở các câu còn lại. Hình một số glyph Hàn khó phân biệt, xem TXT-12.
- **Bằng chứng** — E14. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## TXT-09 · Đuôi copula và tân ngữ tiếng Hàn · PASS

- **Điều kiện** — Bảng Lỗi tiếng Hàn, Gõ chữ.
- **Thao tác và đầu vào** — Dán `저는 학생예요.` / `저는 의사이에요.` / `저는 커피가 마셔요.` cùng hai dòng phủ định, chấm; ý định câu cuối là người nói uống cà phê.
- **Kỳ vọng** — Sửa theo patchim và đúng vai trò tân ngữ.
- **Quan sát, bản đọc và phản hồi** — Hiện `학생예요 → 학생이에요`, `의사이에요 → 의사예요`, `커피가 → 커피를`; giải thích tiếng Việt về patchim và tân ngữ, có gạch dưới cụm đích.
- **Bằng chứng** — E15–E16. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## TXT-10 · Tiểu từ trong câu phủ định tiếng Hàn · FAIL

- **Điều kiện** — Cùng bảng Lỗi tiếng Hàn.
- **Thao tác và đầu vào** — Nhập `저는 학생가 아니에요.` và `저는 의사이 아니에요.` trong batch; chấm; chờ hiện đủ 3 ghi chú.
- **Kỳ vọng** — Gợi ý 학생이 và 의사가 trong ngữ cảnh này.
- **Quan sát, bản đọc và phản hồi** — Hai dòng còn trên bảng và không có marker sau khi 3 ghi chú khác hiện đầy đủ. Phạm vi rule coverage chưa được xác nhận ngoài luồng local này.
- **Bằng chứng** — E15–E16. **Mức độ** — P1. **Tái lập hoặc thời gian** — —.

## TXT-11 · Bài dài, nhiều dòng và dấu câu · PARTIAL

- **Điều kiện** — Bảng Ngữ pháp và Bảng trộn, Gõ chữ.
- **Thao tác và đầu vào** — Dán batch 5–7 dòng; thử `I am agree and go to home.`, hai câu cùng dòng `저는 학생이에요. Tôi là học sinh.`, dấu chấm, dấu nháy và câu hỏi.
- **Kỳ vọng** — Giữ dòng, dấu câu và phân đoạn đủ để không bỏ sót phần cần sửa.
- **Quan sát, bản đọc và phản hồi** — Dòng hiển thị theo thứ tự trong lô; feedback thay đổi theo lần chấm; cuối lô phải kéo bảng để đọc. Câu kết nhiều dòng bị che trên ảnh. Chưa có câu dài 10+ từ được kiểm tra riêng, hoặc một đoạn văn hoàn chỉnh.
- **Bằng chứng** — E10–E13, E20. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## TXT-12 · Fidelity khi hiển thị chữ gõ · FAIL

- **Điều kiện** — Cùng canvas trên desktop.
- **Thao tác và đầu vào** — Đưa lên `사과 = quả táo.`, `Tại sao 학생 dùng 이에요?`, `Tôi muốn nói "Tôi là học sinh" bằng tiếng Hàn.`; so với câu đã nhập. So thêm `저는 커피를 마셔요.`.
- **Kỳ vọng** — Giữ hình chữ, dấu và ký hiệu đủ đọc.
- **Quan sát, bản đọc và phản hồi** — Nhiều chữ Việt có dấu và dấu `=` hiện bằng nét rời, khó đọc. Một số hình Hangul có nét giống ký tự khác khi đọc bằng mắt; không suy ra transcript sai từ hình render.
- **Bằng chứng** — E14, E16, E20. **Mức độ** — P2. **Tái lập hoặc thời gian** — —.

## TXT-13 · Sửa, dời và xoá vùng chữ gõ · NOT_TESTED

- **Điều kiện** — Bảng QA tổng hợp, chưa làm.
- **Thao tác và đầu vào** — Chỉnh text đã commit; chọn, dời, xoá và undo/redo rồi chấm lại.
- **Kỳ vọng** — Văn bản gốc, neo feedback và lịch sử cập nhật cùng nhau.
- **Quan sát, bản đọc và phản hồi** — Đã thử thêm/chấm; các bước chỉnh một vùng text sau commit chưa hoàn tất.
- **Bằng chứng** — —. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## ML-01 · Bảng trộn và giữ bài cũ · PARTIAL

- **Điều kiện** — Bảng trộn, AI Bật, Auto.
- **Thao tác và đầu vào** — Giữ `I am agree and go to home.`; dán `아.`, `Hi.`, `저는 학생이에요.`, `사과 = quả táo.`, `안녕하세요 = Hello.`, `Tại sao 학생 dùng 이에요?`.
- **Kỳ vọng** — Chấm từng vùng đúng ý định, giữ bài cũ.
- **Quan sát, bản đọc và phản hồi** — Hai sửa tiếng Anh vẫn hiện ở mẫu cuối; câu hỏi 이에요 có ghi chú giải thích patchim và neo tại 이에요. Các ghi chú song ngữ vẫn là nội dung bảng; không xác minh từng loại intent.
- **Bằng chứng** — E19, E20. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## ML-02 · Dịch, từ vựng và ngữ cảnh · PARTIAL

- **Điều kiện** — Bảng trộn đã có nội dung; local-only.
- **Thao tác và đầu vào** — Dán `Tôi muốn nói "Tôi là học sinh" bằng tiếng Hàn.`, `What does 사과 mean?`, `안녕하세요 = Xin chào.`, `저는 학생이에요. Tôi là học sinh.`; Chấm ngay.
- **Kỳ vọng** — Phân biệt yêu cầu dịch, ghi chú, câu hỏi học; thông báo rõ nếu cần mạng.
- **Quan sát, bản đọc và phản hồi** — Trạng thái `Yêu cầu này cần gia sư mạng`. Không có kết quả riêng cho từng câu dịch/từ vựng trong viewport đã ghi; phần ghi chú vẫn trên bảng.
- **Bằng chứng** — E20. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## ML-03 · Target Hàn/Anh và Auto · PARTIAL

- **Điều kiện** — Bảng Gõ chữ đã có sáu vùng.
- **Thao tác và đầu vào** — Đặt phạm vi Tự động; chọn Tiếng Hàn (KO) rồi Tiếng Anh (EN); Chấm ngay mỗi lần; trả target về Tự động (Hàn + Anh).
- **Kỳ vọng** — Target và phạm vi nhận dạng thay đổi độc lập, vẫn hiểu được vùng Hàn/Anh.
- **Quan sát, bản đọc và phản hồi** — Hai lần đều báo đã cập nhật, 3 ghi chú. Sự kiện chấm được thực hiện ở mỗi target; chưa thử một câu mới ở mỗi target và xác định annotation nào được sinh ở mỗi lượt.
- **Bằng chứng** — DOM goalKo/goalEn, E08. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## ML-04 · Chỉ Hàn, Chỉ Anh, Chỉ Việt · PARTIAL

- **Điều kiện** — Cùng bảng có 6 vùng auto đã phân loại.
- **Thao tác và đầu vào** — Chọn từng chế độ, chấm lại; trở về Tự động.
- **Kỳ vọng** — Giữ nội dung, báo vùng ngoài phạm vi và làm rõ trạng thái ghi chú cũ.
- **Quan sát, bản đọc và phản hồi** — Lần lượt báo 4, 4, 5 vùng ngoài phạm vi. Badge vẫn đếm 3 ghi chú; E09 cho thấy marker Anh cũ vẫn hiện dù đang Chỉ tiếng Hàn. UI thiếu phân biệt ghi chú cũ với kết quả mới.
- **Bằng chứng** — E09, DOM langEn/langVi. **Mức độ** — P3. **Tái lập hoặc thời gian** — —.

## AN-01 · Grounding trên viewport · PARTIAL

- **Điều kiện** — Bảng QA + Ngữ pháp.
- **Thao tác và đầu vào** — Chấm câu `I has a apple.` và `I am agree and go to home.`, xem mây, mũi tên, gạch chân.
- **Kỳ vọng** — Mỗi ghi chú chỉ đúng nguồn.
- **Quan sát, bản đọc và phản hồi** — Mây/marker đúng vị trí. Một số gạch không có connector và ghi chú có thể ở phía khác của canvas.
- **Bằng chứng** — E06, E12, E19. **Mức độ** — P2. **Tái lập hoặc thời gian** — —.

## AN-02 · Động tác viết đè · PARTIAL

- **Điều kiện** — Bảng Latin có ghi chú Hi.
- **Thao tác và đầu vào** — Chọn Phấn hồng, drag ngang qua phần lời giải, lần nữa sau khi lời giải dời.
- **Kỳ vọng** — Giữ điểm đầu và toàn đoạn; tránh native selection.
- **Quan sát, bản đọc và phản hồi** — Cả hai đoạn nhìn thấy, ghi chú dời. Một phần text SVG đồng thời bị bôi chọn xanh. Chưa lặp cloud, arrow và marker riêng.
- **Bằng chứng** — E34, E39, E40. **Mức độ** — P2. **Tái lập hoặc thời gian** — —.

## AN-03 · Animation · PARTIAL

- **Điều kiện** — Bảng Latin, chấm H → Hi.
- **Thao tác và đầu vào** — Chụp ngay sau thao tác, chụp sau khi vẽ tiếp.
- **Kỳ vọng** — Mây tiến dần, giữ các ghi chú độc lập.
- **Quan sát, bản đọc và phản hồi** — Ảnh thể hiện mây một phần và ghi chú sau đó. Chưa đo thời lượng hoàn thành hoặc reduced motion.
- **Bằng chứng** — E26–E28. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## AN-04 · Mật độ và chấm lại · PARTIAL

- **Điều kiện** — Bảng Ngữ pháp 12 dòng.
- **Thao tác và đầu vào** — Chấm batch hai lần; kéo bảng; so marker và số ghi chú.
- **Kỳ vọng** — Mỗi lỗi có marker hoặc cách mở ghi chú; ghi chú cũ hợp lệ giữ neo.
- **Quan sát, bản đọc và phản hồi** — Hai lỗi trong câu ghép đều xuất hiện ở một lượt, sau lượt sau một số marker cũ biến mất, tổng ghi chú từ 10 còn 8, chưa truy hồi panel note để kiểm ghi chú còn lưu.
- **Bằng chứng** — E11–E13. **Mức độ** — P2. **Tái lập hoặc thời gian** — —.

## UI-01 · Bút và màu · PASS

- **Điều kiện** — Bảng Latin, 100%.
- **Thao tác và đầu vào** — Chọn Phấn, Bút chì xanh mảnh, Highlight vàng đậm và vẽ các đường.
- **Kỳ vọng** — Mỗi lựa chọn hiện đúng màu, độ dày và opacity.
- **Quan sát, bản đọc và phản hồi** — Nhìn thấy nét xanh mảnh, dải vàng bán trong và nét phấn hồng.
- **Bằng chứng** — E30, E34. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## UI-02 · Tẩy nét/vùng · PASS

- **Điều kiện** — Hai nét QA màu khác.
- **Thao tác và đầu vào** — Tẩy đường xanh; tẩy cắt giữa đường vàng.
- **Kỳ vọng** — Tẩy nét bỏ đường đích; tẩy vùng bỏ phần giao.
- **Quan sát, bản đọc và phản hồi** — Đường xanh biến mất. Dải vàng có khoảng ngắt.
- **Bằng chứng** — E30–E33. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## UI-03 · Undo và redo · FAIL

- **Điều kiện** — Bảng Latin sau Tẩy nét.
- **Thao tác và đầu vào** — Bấm Hoàn tác và Làm lại sau khi tẩy xanh; kiểm bằng ảnh.
- **Kỳ vọng** — Hoàn tác phục hồi cùng nét, giữ nét khác.
- **Quan sát, bản đọc và phản hồi** — Ảnh ngay sau Hoàn tác chưa thấy nét xanh phục hồi. Chưa chụp đầy đủ trạng thái settle sau redo riêng; đối chứng giao dịch cần kiểm lại.
- **Bằng chứng** — E31–E33. **Mức độ** — P1. **Tái lập hoặc thời gian** — —.

## UI-04 · Chọn và Khoanh hỏi AI · BLOCKED

- **Điều kiện** — Bảng Latin, chuột.
- **Thao tác và đầu vào** — Chọn từng công cụ, drag một đoạn qua vùng Hi.
- **Kỳ vọng** — Lasso kín tạo vùng, có menu nếu có chọn.
- **Quan sát, bản đọc và phản hồi** — Nút chuyển trạng thái, đoạn không tạo vùng kín. Tool phiên này chỉ cho mỗi drag một đoạn thẳng; chưa xác nhận lasso nhiều đoạn, move/resize hoặc thao tác AI sau khi chọn.
- **Bằng chứng** — E35, E36. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## UI-05 · Pan và toàn màn hình · PARTIAL

- **Điều kiện** — Bảng QA nội dung vượt mép.
- **Thao tác và đầu vào** — Toàn màn hình và Kéo bảng trên nhóm ngữ pháp.
- **Kỳ vọng** — Không đổi nội dung; không chọn text native.
- **Quan sát, bản đọc và phản hồi** — Toàn màn hình làm thanh bút hiện đủ ở 1258 px. Pan thay vị trí nội dung nhưng có tô chọn native trên ghi chú.
- **Bằng chứng** — E06, E12. **Mức độ** — P2. **Tái lập hoặc thời gian** — —.

## UI-06 · Thu gọn và mẫu · PASS

- **Điều kiện** — Thanh bút đang mở.
- **Thao tác và đầu vào** — Thu gọn rồi Mở thanh bút; mở Mẫu thử và đọc danh mục.
- **Kỳ vọng** — Thay đổi hiển thị; mẫu có nhãn nguồn rõ.
- **Quan sát, bản đọc và phản hồi** — Thanh bút ẩn/hiện đúng. Mẫu thử có nhãn Fixtures. Chỉ mở danh mục.
- **Bằng chứng** — E37, E38, DOM danh mục. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## UI-07 · Vị trí canvas khi trạng thái đổi · FAIL

- **Điều kiện** — Latin/Hangul trong chế độ toàn màn hình.
- **Thao tác và đầu vào** — Vẽ từng đoạn `I`, `나` và `타` lúc trạng thái đầu trang thay đổi.
- **Kỳ vọng** — Header ổn định hoặc toạ độ viết giữ nguyên.
- **Quan sát, bản đọc và phản hồi** — Một số thanh/ngang cách ~37 px khỏi điểm nối; ảnh thấy header chuyển giữa 1 và 2 hàng. Không đo lại trên chuột người thật.
- **Bằng chứng** — E24–E25, E29–E31, E53. **Mức độ** — P2. **Tái lập hoặc thời gian** — —.

## UI-08 · Lưu ảnh · PARTIAL

- **Điều kiện** — Bảng Latin, có ink và ghi chú.
- **Thao tác và đầu vào** — Click Lưu ảnh, đợi sự kiện download 4.5 s.
- **Kỳ vọng** — Có PNG valid chứa nội dung bảng.
- **Quan sát, bản đọc và phản hồi** — Click thành công, browser không trả sự kiện/path trong phép thử; thư mục Downloads không có tệp khớp bộ lọc. Chưa kết luận chức năng lỗi.
- **Bằng chứng** — E38, kết quả download. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## UI-09 · Xóa bảng thử · NOT_TESTED

- **Điều kiện** — Bảng QA hiện có.
- **Thao tác và đầu vào** — Chưa mở xác nhận hoặc chạy xóa.
- **Kỳ vọng** — Có lời xác nhận rõ trước khi xóa và chỉ tác động bảng đang mở.
- **Quan sát, bản đọc và phản hồi** — Chưa thực hiện bước phá hủy.
- **Bằng chứng** — —. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## VP-01 · Zoom các mức · PARTIAL

- **Điều kiện** — Bảng Latin ở 100%.
- **Thao tác và đầu vào** — Click 100%, cuộn lên/xuống tại canvas.
- **Kỳ vọng** — Có thể đạt 45/75/100/150/200 và kiểm cùng nội dung.
- **Quan sát, bản đọc và phản hồi** — Đọc 100%; hai lần cuộn thông thường không đổi tỷ lệ. Chưa thử thao tác zoom modifier/pinch hoặc các mức khác.
- **Bằng chứng** — E38, DOM zoom. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## VP-02 · Desktop/tablet/mobile · PARTIAL

- **Điều kiện** — Bảng QA chính giữ nguyên, mô phỏng viewport.
- **Thao tác và đầu vào** — Xem 1440 × 900, 1024 × 768, 1180 × 820, 820 × 1180, 390 × 844. Trả viewport mặc định.
- **Kỳ vọng** — Công cụ quan trọng truy cập được, ít che chữ.
- **Quan sát, bản đọc và phản hồi** — Thiết lập kích thước đúng. Cột phải canvas và một số công cụ bị cắt ở nhiều cỡ; ghi chú thân dài khó xem ở mobile. Chưa kiểm khả năng cuộn qua từng nút ở mỗi breakpoint.
- **Bằng chứng** — E47–E51. **Mức độ** — P2. **Tái lập hoặc thời gian** — —.

## VP-03 · Phần cứng · NOT_TESTED

- **Điều kiện** — Không có thiết bị bút/touch trong lượt.
- **Thao tác và đầu vào** — Apple Pencil, touch, pinch vật lý.
- **Kỳ vọng** — Kiểm pressure, palm rejection và gesture.
- **Quan sát, bản đọc và phản hồi** — Phiên dùng chuột và viewport emulation.
- **Bằng chứng** — —. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## PST-01 · Bảng thứ 10 · FAIL

- **Điều kiện** — 9 bảng hiện có trong profile QA.
- **Thao tác và đầu vào** — Tạo bảng Latin, vẽ; reload; lặp bằng bảng Reload và câu `I agree.`. Mở danh sách sau từng reload.
- **Kỳ vọng** — Bảng mới và dữ liệu giữ nếu đã chấp nhận tạo.
- **Quan sát, bản đọc và phản hồi** — Cả hai lần 10 trở lại 9, bảng vừa tạo biến mất. Có bảng QA cũ làm đối chứng.
- **Bằng chứng** — E40–E46. **Mức độ** — P0. **Tái lập hoặc thời gian** — Tái lập hai lần..

## PST-02 · Nét mới trên bảng còn lưu · FAIL

- **Điều kiện** — Bảng Nét bổ sung có nội dung trước đó.
- **Thao tác và đầu vào** — Vẽ và chấm từ `나무`, `바다`, `바나나`; reload. Lặp với `따`, `까`, `하`, `go`; reload.
- **Kỳ vọng** — Bảng và tất cả nét đã nhận thao tác vẫn còn.
- **Quan sát, bản đọc và phản hồi** — Bảng còn trong danh sách; một phần/tất cả nét mới của nhóm vừa thêm không xuất hiện. Phần nét cũ vẫn hiện.
- **Bằng chứng** — E25, E52–E55. **Mức độ** — P0. **Tái lập hoặc thời gian** — Hai chuỗi quan sát..

## PST-03 · Đối chứng dữ liệu lưu · PARTIAL

- **Điều kiện** — Bảng QA chính được tạo từ đầu.
- **Thao tác và đầu vào** — Reload, vào Wonder Board, mở lại qua danh sách.
- **Kỳ vọng** — Ink và typed content có thể xem lại.
- **Quan sát, bản đọc và phản hồi** — Bảng chính còn cả Hi, Hangul và `I has a apple.`; ghi chú xuất hiện trong lần mở lại. Trạng thái animation còn có thể được dựng lại. Chưa kiểm mọi preference.
- **Bằng chứng** — E42–E44. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## AI-01 · Chấm ngay bảng trống · PASS

- **Điều kiện** — Bảng trộn mới.
- **Thao tác và đầu vào** — Click Chấm ngay khi không có ink.
- **Kỳ vọng** — Không sinh lỗi hay ghi chú giả.
- **Quan sát, bản đọc và phản hồi** — Quan sát trạng thái Đang quan sát và bảng trống.
- **Bằng chứng** — DOM empty, E17 làm đối chứng sau khi tạo text. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## AI-02 · Tắt/bật AI · PASS

- **Điều kiện** — Bảng trộn; local-only.
- **Thao tác và đầu vào** — Tắt, gõ `I am agree and go to home.`; bật, chờ, chấm lại.
- **Kỳ vọng** — Khi tắt vẫn giữ chữ; khi bật phân tích lại đúng vùng, không trùng.
- **Quan sát, bản đọc và phản hồi** — Tạm nghỉ khi tắt, câu vẫn còn. Sau bật có hai ghi chú và chấm lại giữ đúng hai ghi chú.
- **Bằng chứng** — E17–E20. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## AI-03 · Chấm nhiều trạng thái · PARTIAL

- **Điều kiện** — Bảng Latin, Hangul, Ngữ pháp.
- **Thao tác và đầu vào** — Chấm H, Hi, go, câu ngữ pháp, sau thêm nét và bảng trống.
- **Kỳ vọng** — Có phản hồi hoặc trạng thái bất định, không bùng annotation.
- **Quan sát, bản đọc và phản hồi** — Đã thấy trạng thái không chắc ở ink và chấm lỗi đúng ở text. Chưa nhắm được đúng thời điểm đang xử lý cho kiểm lặp request.
- **Bằng chứng** — E04, E11–E13, E26–E28, E53. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## AI-04 · Latency số mẫu nhỏ · PARTIAL

- **Điều kiện** — Bảng Kiểm lại và Bảng trộn.
- **Thao tác và đầu vào** — Đo cận trên theo thời gian giữa click và mẫu ảnh UI.
- **Kỳ vọng** — Phân biệt thời gian tới dấu hiệu đầu với hoàn tất hoạt ảnh.
- **Quan sát, bản đọc và phản hồi** — Text `I have two book.` có dấu kiểm ở mẫu khoảng 2 s sau Chấm ngay. Lần bật AI ở 0.8 s còn quan sát; mẫu kế tiếp đã có kết quả. Không có phân phối hoặc p95.
- **Bằng chứng** — E17–E22. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## PRV-01 · Local-only · PARTIAL

- **Điều kiện** — Cục bộ mặc định.
- **Thao tác và đầu vào** — Kiểm nhãn quyền trước viết. Đọc diagnostic sau vòng black-box.
- **Kỳ vọng** — Không dùng provider khi tắt quyền.
- **Quan sát, bản đọc và phản hồi** — UI hiển thị quyền tắt, Vision chưa dùng, Cloud OCR 0ms. Chưa có network audit độc lập cho lượt Phase 4.2.1.
- **Bằng chứng** — DOM Cài đặt, E54. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## PRV-02 · Live provider và failover · BLOCKED

- **Điều kiện** — Chưa có quyền chi phí của lượt.
- **Thao tác và đầu vào** — Live Vision, gia sư và mô phỏng ngắt mạng thật.
- **Kỳ vọng** — Đo output, failure và phục hồi trong ngân sách được duyệt.
- **Quan sát, bản đọc và phản hồi** — Không chạy provider thật hay thay đổi mạng.
- **Bằng chứng** — —. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## XPL-01 · Khả năng xuất mẫu stroke · NOT_TESTED

- **Điều kiện** — Chưa xuất mẫu đã chọn.
- **Thao tác và đầu vào** — Xuất áp dụng vào nhóm nét QA qua UI, nếu được hỗ trợ.
- **Kỳ vọng** — Mẫu có provenance đúng và ID nguồn.
- **Quan sát, bản đọc và phản hồi** — Chưa hoàn tất chọn vùng và xuất sample.
- **Bằng chứng** — —. **Mức độ** — —. **Tái lập hoặc thời gian** — —.

## XPL-02 · Thử sáu thao tác còn lại · NOT_TESTED

- **Điều kiện** — Chưa thực hiện.
- **Thao tác và đầu vào** — Số, phép tính, hình phi văn bản, dấu thường xuyên sửa, chồng marker riêng, animation reduced motion.
- **Kỳ vọng** — Nằm trong phạm vi phù hợp hoặc abstain.
- **Quan sát, bản đọc và phản hồi** — Chưa thực hiện các biến thể trên.
- **Bằng chứng** — —. **Mức độ** — —. **Tái lập hoặc thời gian** — —.
