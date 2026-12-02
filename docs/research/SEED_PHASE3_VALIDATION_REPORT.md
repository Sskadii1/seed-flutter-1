# Phase 3 · Kiểm chứng và cổng chấp nhận

Ngày 02/12/2026, Asia/Bangkok. Worktree `codex/sync-wonder-board` có HEAD `79cb393a68b10de0798482f2150fbb964e41d176`. Checkpoint local `%TEMP%/seed-phase3-qgwa8h24/worktree-checkpoint.zip` lưu binary diff, index và 29 tệp untracked cùng thông tin phiên bản. Archive đã được kiểm CRC. Build và fixture dùng profile Chrome mới, log tại `%TEMP%/seed-phase3-evidence`.

## Gate C1 · PASS cho kỹ thuật

- `pnpm typecheck`, `pnpm test`, `pnpm validate`, `pnpm export:web` và `git diff --check` qua. Giữ 130 ca baseline và bổ sung 2 regression, tổng 132/132.
- Wonder Board English chạy qua transcription `cat go`, ghi đủ 3 nét, giữ cloud trước và chấm đúng mục đích từ vựng. Hotfix qua typography, spatial collision và animation. V3 original qua phiên A–G và các mức 45%, 75%, 100%, 150%, 200%. Lần chạy contrastive cuối qua 9 frame desktop, 28 đường đo và checks mobile/reduced motion. [Root cause và số đo](SEED_PHASE3_PERCEPTION_REPORT.md)
- Talk browser qua gateway/mic fixture, lifecycle, demo, phụ đề và cài đặt. Wire fixtures kiểm lại PCM, điều phối backend, lời lặp, revision, barge-in và cleanup. Learning Evidence và recovery qua trên bản export. [Chẩn đoán Talk](SEED_PHASE3_LIVE_VOICE_REPORT.md)
- Curriculum pilot, thẻ Review, chuyển Board/Talk và checkpoint giữ cùng đường rubric. Chrome kiểm byte của learner thường trong quá trình ghi pilot. Unit test xác nhận bản sao lịch sử Phase 2.5 nhận scope pilot mới và receipt cũ vẫn idempotent. Bản cũ có lịch sử trộn vẫn được giữ và hiện cảnh báo trên Thống kê. Cờ localhost điều khiển đường giao diện. Quyền phát hành nằm ở trạng thái và provenance của nội dung.
- Research pilot qua consent, baseline, bài học, post-test, lịch ngày 7/28 trên đồng hồ fixture, xuất JSON tối thiểu và xóa sau yêu cầu rút lui. [Quy trình với người dùng](SEED_PHASE3_HUMAN_VALIDATION_PROTOCOL.md)

## Gate C2 · BLOCKED

Manifest benchmark hiện có 0 mẫu người thật đủ quyền và ground truth. Baseline và Phase 3 chỉ có số đo fixture. Cùng tập cho local, Vision và hybrid đang chờ dữ liệu và quyền provider. [Báo cáo nhận dạng](SEED_PHASE3_PERCEPTION_REPORT.md)

## Gate C3 · NOT_VERIFIED

Đã kiểm dữ liệu runtime bằng wire/browser fixtures. Phiên mic vật lý được xác nhận là 0. Kết nối provider live, đánh giá hội thoại và điểm phát âm tiếp tục chờ phiên được phép. Chi phí API phát sinh là 0. [Checklist mic thật](SEED_PHASE3_LIVE_VOICE_REPORT.md)

## Gate C4 · BLOCKED

Ba bài Phase 2.5 và năm bài thêm Unit 2 chờ duyệt ngôn ngữ. Kiểm máy đã chạy trên manifest và có gói review cụ thể. Unit 0/1 mở rộng và Sound Lab có đề cương draft. [Gói duyệt](../curriculum/SEED_LINGUISTIC_REVIEW_PACK.md) · [Kế hoạch Unit 0–2](../curriculum/SEED_UNIT0_2_COMPLETION_PLAN.md)

## Gate C5 · NOT_VERIFIED

Chưa có participant data, comparator đã chạy hoặc điểm học giữ riêng từ người học. Gate B trước đó vẫn `BLOCKED`. [Đề cương nghiên cứu](SEED_PHASE3_HUMAN_VALIDATION_PROTOCOL.md)

## Tệp triển khai và kiểm thử

- **Board.** `WonderBoardScreen.tsx`, `wonder-board.ts`, `wonder-english.ts`, `wonder-english.test.ts`, `verify-wonder-board-english.mjs`, `verify-wonder-board-hotfix.mjs`, `benchmark-wonder-contrastive.ts`.
- **Talk.** `talkTransport.ts`, `SeedTalkScreen.tsx`, `seed-talk-prompts.ts`, `seed-talk.ts`, `verify-seed-talk-browser.mjs`.
- **Curriculum và nghiên cứu.** `App.tsx`, `learningStore.ts`, `ReviewQueueScreen.tsx`, `ResearchPilotScreen.tsx`, `curriculum-practice.json`, `concept-catalogue.ts`, `phase25-curriculum.test.ts`. Các báo cáo Phase 3 và project context ghi phạm vi và cổng tiếp theo.
