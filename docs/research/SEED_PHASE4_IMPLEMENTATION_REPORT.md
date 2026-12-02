# Phase 4 · Trải nghiệm đầu cấp trên SEED

Ngày 02/12/2026, Asia/Bangkok. Worktree `codex/sync-wonder-board` tiếp tục từ HEAD `79cb393a68b10de0798482f2150fbb964e41d176`. Baseline trước Phase 4 qua 132/132 test. Checkpoint bền vững lưu ở `Documents/SEED-checkpoints/before-phase4-20261202-112807.zip` ngoài repo, gồm metadata, diff worktree và index, cùng tệp source/docs chưa tracked theo phạm vi kiểm. CRC đã kiểm. Biến môi trường, tệp thông tin xác thực và PDF tham chiếu nằm ngoài archive. Công việc nằm trong worktree hiện tại.

## Học và ôn phiên đầu

Điểm bắt đầu trong Learn cho người mới, người đã biết ít và người bỏ qua. Lựa chọn là preference theo hồ sơ. Ranker V1 giữ đường mở bài đủ tiên quyết. Bài đầu dùng rule đang có, bốn âm mẫu cục bộ và luyện ghép khối. Lượt nghe hiện đáp án giải thích sau phản hồi. Bài ghép sai trước có gợi ý tự sửa. Từ phần cuối người học có thể chọn Board hoặc lịch ôn. [Hướng dẫn trải nghiệm](../curriculum/SEED_BEGINNER_EXPERIENCE.md)

## Nội dung đầu cấp

Tiếp tục 8 bài draft sẵn có, thêm 6 bài và dùng chung `AdaptiveFormPractice`. Unit 0 thêm phụ âm đầu, nguyên âm phức và batchim kép. Unit 1 thêm hỏi tên và đối chiếu theo chủ đề. Unit 2 thêm đọc ghi chú trên nền bài mô tả phòng. Mỗi bài có mục tiêu, rubric, training, cue, retry, transfer và thẻ riêng. Mốc duyệt theo bài, phạm vi, version và quyền nguồn. Pilot tách hồ sơ khỏi đường mặc định. [Độ phủ](../curriculum/SEED_UNIT0_2_COVERAGE_REPORT.md) · [Gói duyệt](../curriculum/SEED_LINGUISTIC_REVIEW_PACK.md)

## Sound Lab và Talk

Sound Lab `sound-eo-o` dùng task `u0-l1-ex1` và cùng item Review. Khóa phát xong đến từ browser. Tệp tổng hợp có metadata và SHA-256, đánh dấu phạm vi dùng thử. Khi thiếu âm thanh, người dùng có đường bỏ qua hoặc luyện quen chữ bằng phần giới thiệu. Quan sát đúng chỉ dùng skill `listening-discrimination`. Held-out speaker, từ mới và đánh giá âm học còn cần nguồn đã duyệt. [Kiến trúc Sound Lab](../curriculum/SEED_SOUND_LAB_ARCHITECTURE.md)

Hai tình huống giao tiếp nguyên bản mở theo prerequisite. SEED Talk dùng Gemini Live hiện có khi được cấu hình. Prompt nhiệm vụ chỉ gắn vào lần kết nối kế tiếp sau thao tác cho phép. Nhiệm vụ hoạt động cục bộ dưới dạng tình huống và checklist dù chưa gọi. Checklist ghi tự đánh dấu trong khóa riêng. [Nhiệm vụ giao tiếp](../curriculum/SEED_COMMUNICATIVE_MISSIONS.md)

## Bằng chứng và vận hành

- `getLearningObjective` lấy concept/skill, intent, tiên quyết, thẻ và version từ catalogue. Handoff Board dùng session ID, content version và intent thực hành do người học chọn. Handoff chỉ hiển thị cue và giữ ink. Lượt được ghi qua đường `commitLearningObservation` đã có. Transfer khóa theo task và rubric, cần đủ exposure và parent receipt để ghi nhận.
- Preview reviewer localhost cho thử mục, đối chiếu đáp án/gợi ý/transfer, phát âm và ghi vấn đề theo version. Handoff, checklist và issue log dùng đường UI và quyền riêng tương ứng.
- Board có xuất mẫu chữ tự nguyện khi local-only. Chỉ xuất nét freehand đã chọn sau xác nhận quyền. Tệp giữ mã writer sinh ngẫu nhiên, metadata cách nhập, nhãn do người viết khai báo và geometry. Phiên duyệt độc lập vẫn cần trước khi đưa mẫu vào benchmark. [Quy trình với người dùng](SEED_PHASE3_HUMAN_VALIDATION_PROTOCOL.md)
- `researchPilot=1` giữ tiến trình và storage riêng. Phase 4 dành cho kiểm kỹ thuật và chuẩn bị duyệt. [Kết quả và cổng chấp nhận](SEED_PHASE4_VALIDATION_REPORT.md)
