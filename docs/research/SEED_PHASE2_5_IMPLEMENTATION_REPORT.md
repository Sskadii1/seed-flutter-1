# SEED Phase 2.5 · Báo cáo triển khai

Ngày 01/12/2026, Asia/Bangkok. Công việc trên `codex/sync-wonder-board`, starting HEAD `79cb393a68b10de0798482f2150fbb964e41d176`. Những thay đổi Phase 1.1 và Phase 2 đã có trong worktree. Các kiểm tra dùng profile trình duyệt biệt lập và dữ liệu giả lập.

## Phạm vi đã triển khai

- Đối chiếu hai PDF tại máy theo mục tiêu từng bài. Dùng inventory để ghi phần đã phủ, thiếu và chờ duyệt trong SEED. [Tài liệu tham chiếu](../curriculum/SEED_CURRICULUM_REFERENCE_ANALYSIS.md) · [Ma trận độ phủ](../curriculum/SEED_CURRICULUM_COVERAGE_MATRIX.md)
- Đưa phần hardcode 은/는 vào manifest và giữ ID, rubric cũ. Dùng cùng renderer, policy và receipt cho hai mục Unit 1 và lát cắt Unit 2. Metadata mô tả dạng, nghĩa, chức năng, lựa chọn hình thái, ràng buộc, biến thể, register, ví dụ và phạm vi chấm. Chọn câu exact form có đáp án mẫu kiểm được. Câu tự do tiếp tục đi qua adapter và rubric riêng. [Kiến trúc](../curriculum/SEED_CURRICULUM_ARCHITECTURE.md)
- Dùng gate trên localhost và đồ thị bài học để mở pilot. Draft không được chọn trong UI mặc định. Đã thêm Review theo skill, mission Board/Talk và checkpoint. Các cue giữ cục bộ, chưa có audio pilot của Unit 2. [Lát cắt Unit 2](../curriculum/SEED_UNIT2_VERTICAL_SLICE.md) · [Quy trình duyệt](../curriculum/SEED_CONTENT_AUTHORING_GUIDELINES.md) · [Sổ quyền](../curriculum/SEED_CONTENT_RIGHTS_REGISTRY.md)
- Checkpoint có bốn mục từ vựng nhận diện, recall, đuôi câu và chỉ vật theo ngữ cảnh. Scope lưu metadata kết quả một lần, cùng receipt với các bước học nhưng không làm thay lịch FSRS, mastery, XP hoặc tiến độ bài.

## Số lượng

- **Unit.** Hai unit đang phục vụ trong baseline. Không tìm thấy hồ sơ phê duyệt ngôn ngữ chính thức cho các unit đó. Phase 2.5 phê duyệt thêm 0 unit và có 1 unit draft (Unit 2). Unit 1 có 2 bài thử bổ sung. Các thẻ roadmap Unit 2–12 là preview.
- **Bài và từ.** 10 bài baseline, 3 bài draft và 1 checkpoint. 14 mục trong danh sách từ Unit 1 và 6 từ mới Unit 2, tổng 20 mục trong hai danh sách từ chuyên biệt. Các đơn vị âm/chữ/từ minh họa Hangul nằm trong kho Unit 0 riêng.
- **Concept và kỹ năng.** 2 điểm ngữ pháp trong Unit 1 baseline, 2 concept mới ở pilot, 4 gói practice có mô hình ngữ pháp. Catalogue rộng có 11 concept loại grammar, gồm các concept giao tiếp/adapter. 9 skill xuất hiện trong schema và trong catalogue task.
- **Bài tập và thẻ.** 24 task gốc. Pilot thêm 2 task chấm được, dùng lại 1 task copula và tiếp tục dùng 1 task topic. Có 4 prompt retry riêng, 4 prompt transfer, trong đó 1 của Phase 2. Có 4 mục checkpoint riêng. 20 khóa recall baseline và 2 khóa pilot mới. 4 mission giao tiếp trong manifest, gồm 1 trước đó và 3 mới, mỗi mission có điểm vào Board và Talk.
- **Quan hệ tiên quyết.** 6 cạnh concept loại `PREREQUISITE` trong catalogue, gồm 2 cạnh mới. Manifest thêm 3 cạnh bài và 2 cạnh mở checkpoint. Quan hệ đối chiếu được khai báo riêng.

## Trạng thái giao chiến lược

- **Corrective repetition.** `DEFINED`, `SELECTABLE`, selector fixture-covered. Chưa có delivery riêng trong pilot.
- **Cue thành phần L2.** `DEFINED`, `SELECTABLE`, `INTEGRATED` và có kiểm qua fixture. Copula, negation và chỉ vật cung cấp nội dung L2. Trạng thái trình duyệt ghi trong báo cáo kiểm chứng.
- **Session review và deferred feedback.** Timing `SESSION_REVIEW` và kiểm deferral/expiration có trong contract và fixture. Chưa có màn chuyên biệt tổng hợp các corrective turn vào cuối phiên mới.
- **Clarification.** `DEFINED` và `SELECTABLE` khi ý định mơ hồ hoặc giao tiếp bị vướng. Selector và guard có fixture. Cues của pilot không bật kênh delivery clarification riêng.
- **Giải thích trực tiếp.** `DEFINED`, `SELECTABLE`, `INTEGRATED` ở phần intro và model theo yêu cầu của Learn, cùng nhánh giải thích quy tắc Board đã xác minh target trong fixture.
- **Recast và elicitation.** `DEFINED`, `SELECTABLE` và guard Talk đã tích hợp theo lượt, revision và preference. Elicitation nhập mẫu có browser coverage ở Learn. Kết quả fixture đối thoại xác nhận chọn hoặc giữ phản hồi tại đúng thời điểm. Delivery qua live provider chưa xác minh.

Đánh giá ngôn ngữ độc lập, live provider, dữ liệu người học và hiệu quả giáo dục giữ trạng thái theo báo cáo kiểm chứng. [Kiểm chứng Phase 2.5](SEED_PHASE2_5_VALIDATION_REPORT.md)
