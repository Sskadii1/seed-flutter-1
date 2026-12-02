# Phase 3 · Nhận dạng trên Wonder Board

## Lỗi English viết tay

Đã tái lập bằng `verify-wonder-board-english.mjs` với Chrome và chuột mô phỏng. Baseline gộp `Cat Jo` thành một line region và vẫn có hai đích từ. Probe sau đó cho thấy đường bắt đầu vòng đầu của `g` rơi vào SVG `tspan` của annotation đã hiện. Canvas chỉ nhận nét móc của `g` và vòng của `o`. Khi thiếu vòng đầu, `J` là khớp hình hợp lý cho nét còn lại. Mất nét ở bước nhận input là nguyên nhân trực tiếp. Việc gộp line không làm mất ranh giới hai từ.

Một cú bấm vào annotation tiếp tục mở ghi chú. Khi chuyển thành kéo, stage chuyển điểm bắt đầu và các điểm tiếp theo vào đường vẽ hiện hành. Sau thay đổi, tại đúng điểm bắt đầu `tspan`, cả ba stroke được commit. Mẫu nhận dạng `cat go` có hai word spans và annotation riêng cho từ vựng `go`. Cloud của `cat` giữ ID, trạng thái animation và ink. Bản sửa không thêm tên riêng hoặc từ cụ thể vào bộ nhận dạng.

## Pipeline và provenance

1. **Ink và vùng.** Pointer/transform đi vào stroke có ID, tọa độ, tool, bbox, nguồn và revision. `wonder-board.ts` nhóm đảo nét bằng giao/độ gần, ưu tiên kích thước chữ và xếp line/word cluster. Line có thể giữ nhiều word span. Các word span giữ stroke IDs để tạo phản hồi riêng.
2. **Ký tự và phương án.** Với Latin cục bộ, matcher dùng point cloud và giữ thêm dấu hiệu topology vòng kín để phân biệt nét móc đơn với ký tự có phần vòng. Case dùng chiều cao ink thay vì bbox có padding. Các phương án tương cận được giới hạn và lưu cùng region, stroke IDs, provider cục bộ và revision. Khoảng cách là heuristic. Dữ liệu cũ trường confidence chưa có calibration. Mode auto dùng lexicon làm guard nhận diện Latin. Mode English giữ các tên và từ ứng viên theo hình, không dùng sửa ngữ pháp để ghi đè bản đọc.
3. **Ngữ cảnh và ảnh.** `wonder-hierarchy.ts` và `wonder-perception.ts` kết hợp vùng theo diễn biến, crop, xác minh hình học, phương án fallback và quality gate. Có quyết định phối hợp nhận dạng và geometry ở nhiều cấp. `wonderGateway.ts` tiếp tục áp quyền cloud. Local-only dùng đường cục bộ.
4. **Phản hồi.** `wonder-tutor.ts`/phân tích ngôn ngữ dùng bản đọc đã có. Annotation qua vùng nét đã xác minh và bộ collision của canvas. Nguồn người học thật, type vector và fixture cần được ghi đúng. Negative learning evidence tiếp tục áp cổng nhận dạng, target và rubric của learning store.

## Bằng chứng định lượng và giới hạn

- **Fixture chuột Chrome, một dòng hai từ.** So sánh phân biệt hoa/thường với ground truth `cat go`. Baseline có 2/6 chỉnh sửa ký tự tính cả khoảng trắng, 2/2 chỉnh sửa từ và 0/1 exact. Sau sửa có 0/6 CER edits, 0/2 WER edits và 1/1 exact. Coverage 1/1 ở cả hai lần. Con số chỉ mô tả dòng tái lập.
- **Fixture vector Latin.** Có tám mục `go, jo, Jo, cat, dog, book, milk, school` và hai dòng khoảng cách không đều có từ lặp. Assert riêng case của `jo/Jo`, ranh giới từ và stroke provenance. Word accuracy dùng chữ thường cho sáu mục còn lại. Các fixture này dùng đường nét lập trình.
- **Hangul.** Regression hiện có kiểm `ㅏ/ㅓ`, `ㅗ/ㅜ`, nét tách rời, cấu tạo âm tiết và batchim khi đủ nét. Với các cặp/tổ hợp `ㄱ/ㅋ/ㄲ`, `ㄷ/ㅌ/ㄸ`, `자/커` và nguyên âm ghép, quy trình lấy mẫu yêu cầu nhiều biến thể hợp lệ, mơ hồ và sai thực sự. Không có căn cứ hiệu chỉnh cách đọc biến thể người thật từ fixture.
- **Human benchmark.** Runner hiện có chấm tập test có consent, ground truth độc lập và split theo writer, chặn writer xuất hiện ở nhiều split, loại mẫu thiếu provenance. CER/WER tính abstain như đầu ra rỗng. Các chỉ số grounding, false/valid correction và annotation visibility có mẫu số riêng theo nhãn sẵn có. Manifest hiện có 0 mẫu người thật hợp lệ, nên các tỷ lệ human là null. `HUMAN_HANDWRITING_BENCHMARK_BLOCKED`. So sánh local, Vision và hybrid trên cùng tập còn chờ dữ liệu và quyền provider. [Quy trình](SEED_PHASE3_HUMAN_VALIDATION_PROTOCOL.md)

## Typography

Contract gốc của hotfix yêu cầu dòng giải thích từ 15 world units. Tại zoom 200%, engine đã cho sàn world 15 nhưng renderer có nhánh nén dưới sàn. Log baseline là 13 world units và 26 CSS px theo SVG screen transform. DPR quy đổi CSS px sang pixel thiết bị, độc lập với thang world. Đánh giá readability cần thêm bbox thực của text, panel clipping, khoảng cách và collision trong vùng zoom. Hồi quy giữ nguyên assertion và kiểm cả năm mức 45%, 75%, 100%, 150% và 200%.

Renderer dùng sàn 15 world units theo engine và giữ cơ chế rút gọn nội dung khi thiếu chỗ. Hotfix qua kiểm typography, collision và animation. Ở 200% dòng mẫu là 15 world units, tương đương 30 CSS px. Với DPR 1, hộp text đo được khoảng 418,1 × 22,5 world units và 836,2 × 45 CSS px, nằm trong canvas ở frame đo. V3 qua cả năm mức zoom. Lần chạy contrastive cuối có 28 đường được đo, với 0 va chạm và 0 gán nhầm trong tập này. Kết quả đọc trên thiết bị thật còn chờ đánh giá người dùng.
