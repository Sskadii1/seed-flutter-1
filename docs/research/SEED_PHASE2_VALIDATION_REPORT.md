# SEED Phase 2 — Kiểm chứng kỹ thuật

Ngày 01/12/2026, Asia/Bangkok. Kết quả trên worktree Phase 2 tại `79cb393a68b10de0798482f2150fbb964e41d176`. Nguồn ca và các tệp sửa nằm trong [báo cáo triển khai](SEED_PHASE2_IMPLEMENTATION_REPORT.md).

## ENGINEERING_VERIFIED

- **PASS** `pnpm typecheck`, `pnpm test`, `pnpm validate` và `pnpm export:web`. Baseline trước khi thêm policy là 115/115. Kết quả sau thay đổi là 124/124, gồm 9 test Phase 2. Validation xác nhận 13 roadmap unit, 14 từ Unit 1 và 24 bài tập gốc. Hai mục pilot bounded không tham gia adaptive ranking hoặc lịch FSRS.
- **PASS** các điều kiện lưu learner snapshot và phục hồi v1, idempotency, canonical skill, demo isolation, BKT/Elo và FSRS-4.5 vectors hiện có. Mục transfer có receipt giữ chỗ trước lúc hiện, không cập nhật FSRS hoặc Elo. Chỉ đúng rubric, assistance, loại nhiệm vụ và receipt cha mới có thể cập nhật skill transfer.

## FIXTURE_VERIFIED

- P01–P05 và P25 kiểm dạy trước khi được giới thiệu, tự nhớ khi đủ điều kiện, trợ giúp L1→L3→L5, tự sửa, fading, câu hỏi trực tiếp và offline. P06–P08 và P28 đối chiếu đúng target, luyện có mẫu và shadowing với các guard Phase 1.
- P09–P14, P23–P24 và P29–P30 kiểm sáu strategy, nhận dạng không chắc, lời nói hợp lệ, preference, timing, stale topic và hết hạn. Fixture barge-in chuyển playback sang cancelling và xóa feedback cũ. Không thể suy ra người học nghe hết một correction từ sự kiện này. Ca không có WAV hợp lệ tiếp tục trả unavailable trước network.
- P15–P19 dùng wire fixture repeated speech/replay, fixture Board target và chính sách giữ nét khoanh khi note thiếu chỗ. Test `저은` kiểm hai cách dạy theo exposure, từ chối revision cũ và giữ ink. Phase 1 fixtures vẫn kiểm địa chỉ nhận dạng, local-only và degraded snapshot.
- P20–P22 và P26–P27 kiểm transfer sai mục tiêu/hỗ trợ/rubric cha, replay, thẻ legacy, receipt đúng item/skill và raw snapshot lỗi giữ nguyên. Lượt mở đề transfer tiêu thụ novelty ngay cả khi reload trước khi trả lời.

## BROWSER_VERIFIED

- **PASS** `node scripts/verify-seed-talk-browser.mjs`. Test Phase 2 đi qua Learn thật với input tự điền, escalation, sửa đúng, retry bằng câu khác, rồi bài transfer ở ngữ cảnh mới. Guided repair giữ lịch cũ, transfer qua BKT mà không đổi FSRS. Probe Review legacy xác nhận key `g-topic-eun-neun`, `reps=2`, một FSRS receipt và provenance legacy. Talk với gateway/mic giả, demo, story, shadowing và recovery sau reload vẫn qua.
- **PASS** `node scripts/verify-wonder-board-v3-sessions.mjs` nguyên bản tại 45%, 75%, 100%, 150% và 200%, gồm local-only intercept. `node scripts/verify-wonder-contrastive-browser.mjs` qua 9 frame desktop và 28 route với 0 gán sai mục tiêu, cùng mobile reduced motion và cloud-only.
- **OPEN/FAIL** `node scripts/verify-wonder-board-english.mjs` tại fixture freehand `go` chưa có annotation độc lập. **OPEN/FAIL** `node scripts/verify-wonder-board-hotfix.mjs` ở typography 200%, trường explanation SVG có giá trị 13 so với ngưỡng 15 world units. Đây là hai điểm được tái lập ở Phase 1.1. Giữ nguyên assertions.

Ảnh và log lưu trong `%TEMP%\seed-phase2`. `talk-and-pedagogy/phase2-topic-unaided-retry.png` ghi lại lượt thử lại, `board-v3/session-trace.json` ghi local-only, và `board-contrastive/browser-trace.json` ghi layout. Fixture dùng Chrome profile cô lập. Local web và gateway trả HTTP 200 ở hai cổng loopback hiện hữu.

## Live, dữ liệu người thật và hiệu quả giáo dục

- **LIVE_PROVIDER_VERIFIED — NOT_VERIFIED.** Chưa có cuộc gọi Gemini Live thật hoặc kiểm chứng audio delivery, chất lượng dạy, độ trễ hay interruption trên mic vật lý. Provider metadata từ bàn giao giữ nguyên mức bằng chứng. Acoustic scoring chưa đo.
- **HUMAN_DATA_VERIFIED — BLOCKED.** Chưa có corpus handwriting thật có consent và ground truth. Các ca viết ở giai đoạn này là fixture.
- **EDUCATIONAL_EFFECTIVENESS_VERIFIED — NOT_VERIFIED.** Browser transfer ở đây xác minh cách thực thi rubric, không ước lượng acquisition, delayed recall hoặc transfer trên người học. [Protocol](SEED_PHASE2_EXPERIMENTAL_PROTOCOL.md).
