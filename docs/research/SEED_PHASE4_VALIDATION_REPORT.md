# Phase 4 · Kiểm chứng và cổng chấp nhận

Ngày 02/12/2026, Asia/Bangkok. Kiểm trên web export và các browser profile Chrome cô lập. Dữ liệu timestamp, tiến độ tiên quyết, lượt trễ và mic giả dùng fixture. Âm được phát bằng WAV cục bộ thực từ web export. Chi phí API phát sinh trong Phase 4 bằng 0.

## Kiểm tra theo phạm vi

- **Engineering.** `pnpm typecheck`, `pnpm test` (134/134, giữ 132 test baseline), `pnpm validate`, `pnpm export:web` và `git diff --check`. Hai regression mới kiểm WAV/hash, chọn đúng task–concept, evidence nghe, tiên quyết mission và cổng xuất bản. Learning Evidence bao gồm replay, lệch rubric/target, quota, corrupted snapshot chỉ đọc và FSRS đúng khóa.
- **Wonder Board.** English xác minh bắt đầu trên annotation vẫn giữ đủ nét và giữ cloud trước. Hotfix xác minh mô hình typography ở zoom 200%, khoảng cách, collision và animation. V3 qua phiên A–G. Contrastive thu 9 frame, 28 đường kiểm và 0 collision đo được cho ink, cloud và text trong fixture. Local-only có kiểm chặn ghi nội dung mạng. Máy chủ English fixture bật API nội bộ với keys rỗng.
- **Talk và Research.** Browser qua lifecycle, demo, mobile, privacy và recovery. Wire tests dùng PCM fixture, kiểm ordering, lượt lặp, barge-in, resumption và cleanup. Research pilot qua đồng ý, pretest, học, post-test, Day 7/28 trên đồng hồ mô phỏng, xuất dữ liệu tối thiểu và rút lui.
- **Buổi đầu.** Profile mới chọn onboarding và mở bài đầu. Browser phát WAV tới sự kiện kết thúc, mở đáp án tự chọn, ghi receipt nghe với đúng cặp và bật lịch FSRS. Bài ghép có lần sai, gợi ý và sửa với receipt phạm vi hỗ trợ. Lựa chọn chuyển Board giữ receipt. Lịch ôn được làm đến hạn trong fixture, sau đó browser ôn lại đúng thẻ. Scope trong profile học riêng.
- **Nhiệm vụ và duyệt.** Browser mở cả hai nhiệm vụ với tiên quyết trong fixture và kiểm vị trí trong tình huống lớp học. Nhiệm vụ gặp bạn mới kiểm trạng thái mặc định riêng tư, cấp và rút quyền gửi bối cảnh cuộc gọi. Checklist tự đánh dấu giữ nguyên dữ liệu học và có thể quay Learn. Điểm vào Sound Lab từ Talk mở đúng hoạt động. Reviewer mở đáp án, transfer và lưu vấn đề có mã và version. Fixture chỉ kiểm hành vi kỹ thuật.
- **Xuất mẫu viết.** Browser tạo một nét bằng chuột CDP, chọn bằng Lasso và xác minh nút tải bị khóa trước khi đồng ý. JSON chứa duy nhất nét đã chọn, nhãn cần duyệt độc lập và scope chỉ đánh giá cục bộ. Mẫu chuột tự động phục vụ regression.
- **Phiên local đang phục vụ.** Web tại cổng 4173 trả bundle Phase 4, mở được Learn pilot trong Chrome cô lập và phát hết cả bốn WAV. Route reviewer và health của Talk gateway tại 8787 trả HTTP 200. Kiểm tra health xác nhận dịch vụ đáp lời.

Log và ảnh browser lưu trong `%TEMP%/seed-phase4-evidence`. Báo cáo phạm vi học liệu dùng số đếm từ manifest và catalogue. [Độ phủ Unit 0–2](../curriculum/SEED_UNIT0_2_COVERAGE_REPORT.md)

## Tám cổng Phase 4

- **`ENGINEERING_VERIFIED` · PASS.** Build, schema, unit tests và kiểm toàn vẹn worktree trong phạm vi nêu trên.
- **`BROWSER_VERIFIED` · PASS.** Chrome cô lập, hồi quy các module và luồng pilot.
- **`BEGINNER_JOURNEY_VERIFIED` · PASS cho luồng kỹ thuật offline.** Bài đầu đi từ giải thích, luyện nghe, tự trả lời, gợi ý và ghép chữ tới receipt, thẻ ôn và chuyển Board tự chọn. Nhiệm vụ Talk được kiểm qua hành vi UI cục bộ.
- **`SOUND_LAB_STIMULUS_VALIDATED` · PARTIAL.** 4 tệp kiểm kỹ thuật phát âm thanh tổng hợp. Cặp `어/오` có evidence kỹ thuật theo đúng skill, 0 stimulus được người duyệt xác nhận. Dữ liệu held-out và multi-speaker còn thiếu.
- **`LINGUISTICALLY_REVIEWED` · PENDING.** 14 bài pilot, 2 mission và âm mẫu đang chờ người duyệt độc lập. Preview lưu được vấn đề theo phiên bản. [Gói duyệt](../curriculum/SEED_LINGUISTIC_REVIEW_PACK.md)
- **`LIVE_PROVIDER_VERIFIED` · NOT_VERIFIED.** 0 phiên mic vật lý, Gemini Live hay đánh giá sản phẩm live trong Phase 4. Phạm vi fixture dùng gateway giả hoặc cục bộ. Có checklist chờ phiên có quyền và ngân sách. [Quy trình live](SEED_PHASE3_LIVE_VOICE_REPORT.md)
- **`HUMAN_HANDWRITING_VERIFIED` · BLOCKED.** 0 mẫu chữ người thật đủ quyền và ground truth độc lập. Phần xuất mẫu chuẩn bị bước intake cục bộ. [Quy trình benchmark](SEED_PHASE3_HUMAN_VALIDATION_PROTOCOL.md)
- **`EDUCATIONAL_EFFECTIVENESS_VERIFIED` · NOT_VERIFIED.** 0 participant results. Kết quả trì hoãn, transfer độc lập và so nhóm cần rubric được duyệt cùng đề cương đã khóa.

**C1 PASS** trong phạm vi kỹ thuật. **C2 BLOCKED**, **C3 NOT_VERIFIED**, **C4 BLOCKED**, **C5 NOT_VERIFIED**. **Gate B BLOCKED**. [Cổng Phase 3](SEED_PHASE3_VALIDATION_REPORT.md)
