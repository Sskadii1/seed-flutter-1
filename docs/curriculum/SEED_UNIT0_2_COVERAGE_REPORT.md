# Độ phủ Unit 0–2

Đối chiếu mục tiêu Hangul, chào hỏi và lớp học của **SNU Korean+ 1A Student’s Book** cùng **Workbook** theo danh mục và phạm vi tham chiếu đã ghi. Ngữ liệu triển khai được soạn trong SEED. Các chuỗi dưới đây dùng mục tiêu hẹp, theo đúng dữ liệu runtime. [Đối chiếu ấn bản](SEED_CURRICULUM_REFERENCE_ANALYSIS.md) · [Ma trận chi tiết](SEED_CURRICULUM_COVERAGE_MATRIX.md)

## Định danh và số đếm

- **0 bài có hồ sơ duyệt ngôn ngữ độc lập, 10 bài baseline đang mở, 14 bài pilot cần duyệt.** Phân bổ thử là 3 bài Unit 0, 4 bài Unit 1 và 7 bài Unit 2. Unit 2 ở lộ trình mặc định vẫn là preview.
- **16 mục grammar, 18 mục phoneme, 10 mục Hangul, 34 mục từ vựng** trong catalogue. Các số grammar và phoneme gồm mục cấp nhóm, mục đơn lẻ và mục mới có khai báo, vì vậy độ phủ bài tập được báo riêng.
- **37 bài tập có task canonical** gồm 24 baseline và 13 mới trong pilot. **33 khóa recall** gồm 20 baseline và 13 pilot. **15 rubric thực hành** có training, retry và transfer riêng cho từng pack, gồm 2 pack dùng task baseline. Checkpoint có thêm 4 form riêng.
- **2 nhiệm vụ nói tùy chọn**, mỗi nhiệm vụ có một phương án đổi bối cảnh chưa chấm. **4 tệp âm tổng hợp kiểm kỹ thuật, 0 mẫu đã duyệt âm học/ngôn ngữ.**

Mỗi task hiện có tham chiếu `objective-<taskId>`, một concept và skill chính, tiên quyết, rubric version, content version và item recall nếu có. Catalogue và manifest là nguồn đầy đủ theo ID cho các task Learn, Sound Lab và Review. Bài không có item giữ phạm vi practice hoặc assessment khai báo. Mission sử dụng objective riêng liên kết tới concept dùng chung. Board nhận cơ hội viết với skill riêng. [Catalogue](../../packages/learning-engine/src/concept-catalogue.ts) · [Tham chiếu objective](../../packages/learning-engine/src/beginner-journey.ts) · [Manifest](../../content/curriculum-practice.json)

## Unit 0 · Nền Hangul

- **Nguyên âm gốc và kết cấu khối.** Bài đầu giới thiệu chữ, âm và vai trò ㅇ. Hai câu nghe `u0-l1-ex1` và `u0-l1-ex2` chấm kỹ năng phân biệt nghe với mẫu tổng hợp trong pilot. `u0-l1-ex3` chấm ghép khối với lựa chọn Jamo. Board cho cơ hội luyện nét và viết lại tự nguyện. Còn thiếu rubric và bộ mẫu người thật để chấm chữ tay mới.
- **Phụ âm đầu, bật hơi và căng.** Baseline giới thiệu qua từ và bài contrast. `pilot-u0-initials-form` giới thiệu đối chiếu ㄱ/ㅋ/ㄲ và luyện tổ hợp mới sau `u0-l3`. Âm bộ ba hiện chưa có corpus được duyệt. Nhận biết hình chữ, nghe và phát âm cần dữ liệu riêng.
- **Nguyên âm phức, âm giữa, âm cuối.** `pilot-u0-compound-form` theo sau `u0-l4` để ghép nguyên âm phức trong khối. `pilot-u0-double-final-form` theo sau `u0-l5`, giới hạn chấm cấu trúc chữ. Baseline giữ các mục batchim đơn, trung hòa và nối âm. Cần thêm bài dùng âm tiết và từ chưa gặp, kiểm nối âm và biến thể phát âm trong ngữ cảnh.
- **Recall và chuyển ngữ cảnh.** Từng bài nháp trên có đề gõ độc lập, retry và biến thể ghép mới. Item đến hạn trả lại đúng kỹ năng qua Review. Giữ âm mẫu cũ khi ôn nghe. Chưa có kiểm retention người học hoặc nhận dạng âm mục tiêu trong từ chưa nghe dùng corpus đã duyệt.

## Unit 1 · Chào hỏi và danh tính

- **Chào, hỏi tên, nghề và quốc tịch.** Các bài baseline có ví dụ, câu giới thiệu, câu vị ngữ danh từ và đọc hiểu. `pilot-u1-ask-name-form` luyện chọn câu hỏi tên trong tình huống lịch sự sau `u1-l3` và copula pilot. `mission-u1-friend` thực hành tự nguyện khi đã hoàn thành ba bài đầu. Lời chào và mốc hội thoại có tự kiểm tại chỗ. Nghe hiểu nhiều người nói và phản hồi nói độc lập chưa được đo.
- **Chủ đề và chủ ngữ.** `u1-l1-ex2` vẫn chấm biến thể 은/는 khi topic đã chỉ định. `pilot-u1-topic-contrast-form` có bài riêng với tình huống đối chiếu. Các trường hợp discourse linh hoạt và lược trợ từ cần reviewer xác định phạm vi trước mở rộng.
- **Copula, phủ định và câu xác nhận.** `u1-l3-ex1` có bản baseline và rubric pilot theo cùng task. `pilot-u1-negative-form` kiểm phủ định theo batchim và chấp nhận dạng rút gọn đã khai báo. Bài copula có giới thiệu câu xác nhận và biến thể gõ. Phán đoán ngữ điệu cần kiểm người nói và rubric âm học.

## Unit 2 · Lớp học và phòng

- **Đồ vật, chỉ định và câu hỏi.** Ba bài pilot dạy danh từ lớp học, 이거/그거/저거, câu hỏi 뭐예요 và 이/그/저 đi trước danh từ. Đề dùng vị trí của người nói/nghe hoặc quan hệ khoảng cách được mô tả. Mission lớp học chỉ mở sau đủ cả ba bài.
- **Sở hữu và tồn tại.** Hai bài pilot chấm dạng đã dạy của 의 và 있어요/없어요 với danh từ quen. Chấp nhận biến thể theo từng câu trong manifest. Lược 의 tùy ngữ cảnh cần người duyệt. Chỉ đưa sở hữu/tồn tại vào chuyện sau khi hoàn thành bài tương ứng.
- **Đọc và mô tả phòng.** `pilot-u2-room-description` dạy cấu trúc tại một nơi với 에 sau phần có/không. `pilot-u2-room-reading` theo sau bài đó, yêu cầu nhận ra danh từ từ câu mô tả mới. Phạm vi chấm là xác định vật đang có tại nơi đã nêu. Còn thiếu địa điểm chi tiết, nghe hiểu phòng, mô tả phòng tự do có rubric và so sánh bố trí mới chưa gặp.

Các transfer đã soạn là **near transfer** theo rubric của từng form; thay đổi từ, vị trí hoặc dụng ý câu trong cùng phạm vi. Mission có đề xuất thay đổi ngữ cảnh rộng hơn. Đánh giá trì hoãn ở người học thật và held-out audio hiện cần thiết kế đã duyệt cùng dữ liệu riêng. [Research Pilot](../research/SEED_PHASE3_HUMAN_VALIDATION_PROTOCOL.md)
