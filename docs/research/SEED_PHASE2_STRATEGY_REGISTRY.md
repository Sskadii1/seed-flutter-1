# SEED Phase 2 — Registry chiến lược

Policy `seed-pedagogy-v1`. Registry triển khai nằm trong [learning-engine](../../packages/learning-engine/src/pedagogy.ts). Nhãn và mức cụ thể là quyết định thiết kế SEED.

## Dạy, nhớ và rút trợ giúp

- `DIRECT_TEACHING` dùng worked example khi chưa giới thiệu hoặc người học yêu cầu đáp án. L5. Đo tỷ lệ có thể tự làm bài tiếp theo, tách với lần chép mẫu. R14, R16, R17.
- `ELICIT_RETRIEVAL` mở cơ hội tự điền trợ từ cho mục đã được dạy. L0. Chặn khi thiếu kiến thức nền. Đo first unaided accuracy và delayed recall. R01–R04.
- `PROVIDE_HINT` mở bằng cue nhỏ sau lỗi hoặc yêu cầu giúp. `METALINGUISTIC_FEEDBACK` tăng mức nếu cue chưa đủ. Sau khi tự sửa, `REDUCE_ASSISTANCE` mở câu khác không có gợi ý. Đo hint dependency, self-repair và unaided retry. R14, R16, R18–R19, R21.
- `CONTRAST_EXAMPLES` mở hai dạng trong bài tập khi người học chọn xem ví dụ. `ASK_SELF_EXPLANATION` là câu hỏi tùy chọn sau khi luyện. Chỉ dùng ở task có nội dung đã duyệt. Đo mức sử dụng và khả năng vận dụng sau khi rút hỗ trợ. R01, R08, R17.
- `OFFER_TRANSFER_TASK` chỉ mở mẫu mới có rubric, prerequisite và lượt luyện cha đủ điều kiện. Đo accuracy theo cùng skill và tỷ lệ bỏ dở riêng. R05.

## Sáu dạng corrective feedback

- `RECAST` diễn đạt lại lỗi đã xác nhận khi nhịp hội thoại có khoảng nghỉ và preference phù hợp.
- `EXPLICIT_CORRECTION` cho dạng sửa khi thiếu kiến thức nền hoặc đã thử trợ giúp nhiều hơn.
- `ELICIT_SELF_CORRECTION` mời tự sửa khi đã có dấu hiệu kiến thức phù hợp.
- `METALINGUISTIC_FEEDBACK` làm rõ quy tắc áp dụng vào lỗi đã xác nhận.
- `CLARIFY_INTENT` làm rõ ý khi giao tiếp bị vướng hoặc khi nhận dạng không chắc. Đây chỉ là cơ hội làm rõ, không sinh evidence lỗi.
- `REPEAT_ERROR` nhắc lại dạng đã xác minh trong ngữ cảnh có yêu cầu lặp kiểm tra. Registry và fixture kiểm dạng này. Lát cắt UI không phát corrective repetition tự động.

R18 mô tả taxonomy và quan sát uptake. R19 tổng hợp học trong lớp với hiệu quả phụ thuộc cách đo. Registry đánh giá độ chính xác khi sửa, số lần làm gián đoạn, tỷ lệ người học tự sửa và independent outcome trì hoãn. Dạng gợi ý điều phối của Talk ở giai đoạn này cần target đã biết và tín hiệu nhận dạng xác nhận. [Nguồn R18–R19](SEED_EVIDENCE_MATRIX.md#r17r27--sla-feedback-đối-thoại-và-handwriting).

## Im lặng, tiếp tục và thời điểm

`WAIT` khi đang suy nghĩ hoặc nói. `CONTINUE` khi lời nói hợp lệ hoặc đang trao đổi ý nghĩa. `ABSTAIN` áp dụng khi không xác minh được nhận dạng hoặc vùng nét. `NO_ACTION` có thể giữ nhịp hội thoại, tránh sửa liên tục hoặc giữ bài kiểm độc lập. Mode và preference thay đổi lựa chọn, qua `AFTER_TURN`, `NATURAL_PAUSE`, `AFTER_TASK`, `SESSION_REVIEW` hoặc `ON_REQUEST`. Sau đổi revision, đổi topic hoặc quá TTL, hành động hết hiệu lực. Đo interruption, stale action và precision cùng với coverage. R20, R22, R23, R39.

L0 không trợ giúp. L1 cue nhẹ, L2 cue thành phần, L3 quy tắc, L4 ví dụ đối chiếu hoặc mẫu chưa hoàn chỉnh, L5 dạng đầy đủ. Pilot chạy L0/L1/L3/L4/L5. L2 có trong contract để dùng khi có nội dung phù hợp. Registry được fixture-verified, delivery theo từng modality có trạng thái riêng, và hiệu quả giáo dục còn chưa đo. [Ma trận nghiên cứu](SEED_PHASE2_RESEARCH_TO_POLICY_MATRIX.md).
