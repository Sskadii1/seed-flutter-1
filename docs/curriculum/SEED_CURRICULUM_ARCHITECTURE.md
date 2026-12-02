# Hợp đồng chương trình học SEED

## Dữ liệu và chính sách

- `curriculum-practice.json` cung cấp mục tiêu, bản quyền, trạng thái, version, task, concept × skill, item, phạm vi ngữ pháp, ràng buộc ngữ cảnh, bậc gợi ý, ví dụ Việt–Hàn, đáp án và rubric. Intro, bài luyện, câu làm lại và transfer có ngữ liệu riêng. Schema xác minh ID, tham chiếu, chu kỳ tiên quyết và cấu trúc checkpoint. Concept catalogue giữ các ID và bí danh cũ, khai báo thẻ mới theo mục × kỹ năng. [Manifest](../../content/curriculum-practice.json) · [Schema](../../packages/schema/src/curriculum.ts) · [Catalogue](../../packages/learning-engine/src/concept-catalogue.ts)
- `seed-pedagogy-v1` tiếp tục chọn mode, trợ giúp, timing và làm mờ gợi ý. L2 chỉ được chọn khi bài cung cấp cue thành phần. Lesson Player chọn renderer theo task. Knowledge dựa vào bối cảnh bài, hoàn thành bài đã giới thiệu hoặc bằng chứng cùng concept × skill. Review là ngữ cảnh riêng có thẻ đến hạn. Intro có thể đi trước khi learner còn mới. Hội thoại, đọc và nghe ở đường hiện hành dùng đầu vào và thang đánh giá phù hợp với kỹ năng. [Chính sách chung](../../packages/learning-engine/src/pedagogy.ts) · [Lesson Player](../../apps/mobile/src/screens/LessonPlayerModal.tsx)
- Bộ chấm exact form so khớp danh sách đã định với NFC, khoảng trắng và dấu cuối câu. Lựa chọn trợ từ/đuôi hoặc chỉ từ còn thiếu là phạm vi hẹp. Phân biệt câu hỏi vị ngữ, phủ định danh từ và các biến thể hợp ngữ cảnh trong metadata. Nói, viết tự do và độ chính xác nhận dạng giữ đường đánh giá riêng. [Matcher](../../packages/learning-engine/src/curriculum.ts) · [ExerciseView](../../apps/mobile/src/components/ExerciseView.tsx)
- Phiên thử mở trên loopback khi có `curriculumPilot=1`. Hai bước Unit 1 và bài Unit 2 khóa theo bài tiên quyết. Nội dung có quyền dùng và `PUBLISHED` kèm phê duyệt là điều kiện phát hành chung. Luồng 은/는 có ngoại lệ tương thích cho đúng task, origin và quyền của baseline. Phiên thường tiếp tục dùng renderer hiện có cho task copula Unit 1. [Quyền học liệu](SEED_CONTENT_RIGHTS_REGISTRY.md)

## Audit chuyển đổi Phase 2

- **Chính sách dùng chung.** `schema/pedagogy.ts`, `learning-engine/pedagogy.ts` và `session.ts` giữ các mode, điều kiện chọn, abstain và validity. L2 lấy sự hiện diện của cue từ dữ liệu. Ranker hiện hành tiếp tục dùng lộ trình chuẩn.
- **Logic theo dạng bài.** `ExerciseView` giữ MCQ, nghe, composition, typed recall, shadowing và những tương tác cũ. Checkpoint dùng chế độ một lượt. `AdaptiveFormPractice` giữ nhập IME/bàn phím, lần đầu, gợi ý, làm lại và transfer. 
- **Gắn cứng theo concept.** `TopicParticlePractice` được đổi tên thành `AdaptiveFormPractice`. Các prompt, đáp án, giải thích, ví dụ và transfer trước đây gắn với 은/는 được đưa vào manifest. Lesson Player chọn bằng task ID. Talk vẫn có handoff chuẩn cho topic Phase 2, Board giữ luật hẹp theo đuôi câu đã nhận dạng.
- **Fixture và phép thử.** Giữ alias và task IDs Phase 2 để các bài kiểm và receipt cũ vẫn đọc được. Retry đã xem lời giải trước đó chỉ là luyện giảm trợ giúp. Transfer dành một câu khác và lưu exposure trước khi hiện.
- **Bất biến lưu trữ.** `learning-evidence.ts` khớp nguồn, scope, task, concept, skill, outcome, version và mức trợ giúp. Store nạp snapshot mới nhất, áp dụng qua receipt và chặn ghi khi phục hồi. Review ghép đúng card key, gồm khóa legacy không mơ hồ. Checkpoint dùng scope riêng và ghi exposure/kết quả từng mục. [Evidence contract](../research/SEED_PHASE1_EVIDENCE_CONTRACT.md) · [Store](../../apps/mobile/src/store/learningStore.ts)

## Quyền ghi nhận

- Lượt độc lập có rubric, target và provenance phù hợp mới vào các phép chiếu được phép. Lượt sai lần đầu vẫn có thể là bằng chứng độc lập cho đúng target. Repair sau gợi ý và retry sau model lưu theo mức hỗ trợ tương ứng, không cấp mastery độc lập.
- Transfer cần đúng rubric, receipt mở trước khi hiện, receipt lần đầu đúng của cùng acquisition và phản hồi cùng scope. Transfer có thể cập nhật BKT cho đúng concept × skill, không cấp Elo hoặc FSRS. Item đã mở được đánh dấu thấy kể cả khi đóng giữa chừng.
- FSRS dùng đúng khóa mục × kỹ năng và chỉ grade đủ điều kiện recall. Review chính có thể tiếp tục phục vụ khóa cũ. Draft chỉ được đưa ra thành bài trong hàng đợi phiên thử.
- Handoff gửi mục tiêu/nhiệm vụ qua state giao diện. Board dùng cue cục bộ và cùng các cổng grounding/recognition khi đưa cue hình thái copula. Talk hiện mục tiêu trong giao diện. Draft không đi vào yêu cầu provider. Free Speech và các cổng quyền mic/nhận dạng, lượt chốt, revision giữ đường hiện hành.
- Checkpoint được đặt trên Learn. Sau khi mở, mỗi câu có thể ghi một kết quả scoped. Nhận diện từ, recall và áp dụng ngữ pháp có loại riêng. Các receipt này không cấp BKT, Elo, FSRS, XP hoặc hoàn thành lesson.

## Căn cứ và phạm vi

Retrieval và fading định hướng lần thử đầu tự nhớ và câu làm lại. Corrective feedback và xác minh recognition định hướng thời điểm, mức trợ giúp và quyền abstain. Coverage giáo trình cung cấp miền giao tiếp. Kết quả trên fixture kiểm trường hợp cụ thể của policy. Hiệu chỉnh mô hình, transfer trì hoãn và hiệu quả trên người học cần thiết kế đánh giá riêng. [Nghiên cứu và policy Phase 2](../research/SEED_PHASE2_RESEARCH_TO_POLICY_MATRIX.md) · [Protocol](../research/SEED_PHASE2_EXPERIMENTAL_PROTOCOL.md)
