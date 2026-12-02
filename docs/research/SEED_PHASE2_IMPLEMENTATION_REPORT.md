# SEED Phase 2 — Báo cáo triển khai

Ngày 01/12/2026, Asia/Bangkok. Nhánh `codex/sync-wonder-board`, starting HEAD `79cb393a68b10de0798482f2150fbb964e41d176`, hơn upstream hai commit. Worktree đã có thay đổi Phase 1.1. Các thay đổi Phase 2 nằm tiếp trong worktree và giữ lịch sử, lockfile và commit hiện tại. Bản đối chứng chạy trước khi sửa đạt 115/115 test.

## Learn và Review

`LessonPlayerModal` đưa `u1-l1-ex2` vào component `TopicParticlePractice` trong cả đường bài Unit 1 và ôn thẻ đến hạn. Trước đây task này luôn hiện hai đáp án trắc nghiệm. Bây giờ người học tự điền dạng trợ từ, có bàn phím Hàn và có thể yêu cầu gợi ý, ví dụ đối chiếu hoặc đáp án. Bài học hiện có vẫn dẫn nhập trước bài tập. Nếu task không có dấu hiệu đã được giới thiệu, selector chọn modeling trước retrieval. Tình trạng đã học hoặc có thẻ chỉ thiết lập exposure. Kiến thức đã biểu hiện cần bằng chứng theo cùng skill.

Sau một lỗi unaided, policy cho cue nhỏ, rồi nhắc quy tắc nếu cần. Sau khi tự sửa, một lựa chọn cho phép thử câu mới với cue đã ẩn. Hỗ trợ và kết quả lần thử đầu được giữ theo riêng từng acquisition. Report Chrome ghi đúng một FSRS update cho lần sai unaided đầu tiên, guided repair không ghi FSRS/BKT, và retry không dùng gợi ý. Cùng màn Learn có thể đề xuất một bài ở ngữ cảnh mới sau câu đúng unaided. Receipt giữ điều kiện chưa thấy đề, rubric xác minh kết quả, BKT theo cùng skill, lịch thẻ giữ đúng số lượt đã ôn. Review legacy giữ key `g-topic-eun-neun`, tăng reps 1→2 với một receipt và giữ marker provenance. [Component](../../apps/mobile/src/components/TopicParticlePractice.tsx) · [Các kiểm tra](SEED_PHASE2_VALIDATION_REPORT.md).

## Wonder Board và Talk

Board chọn giữa sửa đầy đủ cho người mới và cue ngắn khi concept đã được giới thiệu, giới hạn ở lỗi hình thái `은/는` đã xác minh từ vùng nhận dạng và nét hiện hành. Adapter giữ mục tiêu `written-production` riêng với skill Learn. Hồi quy V3 và contrastive giữ ink, nét khoanh hoạt hình, viewport và local-only. Lỗi tiếng Anh `go` và typography 200% vẫn được tái lập riêng.

Talk tiếp tục chạy WebSocket Gemini Live native PCM. Bộ lọc chung xét corrective proposals theo final turn, topic, recognition, strategy và nhịp người nói. Text do backend đề xuất không tự chứng minh nhận dạng. Lượt mới, đổi topic và barge-in làm hết hiệu lực correction cũ. Lời nhắc native về trợ giúp tối thiểu được gửi một lần trong setup. Mục tiêu tự chọn từ Learn là giới thiệu một người và đối chiếu một chi tiết. Nếu đang có cuộc gọi, gợi ý hiển thị để người dùng chủ động dùng trong hội thoại. Handoff sang Board dùng teaching card hiện có và giữ ink nguyên vẹn. Cả hai handoff là cơ hội luyện, không có receipt mastery nào phát sinh khi chuyển màn.

## Tệp thay đổi trong Phase 2

- Contract và policy gồm `packages/schema/src/pedagogy.ts`, `packages/schema/src/index.ts`, `packages/learning-engine/src/pedagogy.ts` và `packages/learning-engine/src/index.ts`.
- Catalogue, rubric và evidence gồm `packages/learning-engine/src/concept-catalogue.ts`, `session.ts`, `learning-evidence.ts` trong cùng thư mục, và `apps/mobile/src/store/learningStore.ts`.
- App và UI gồm `apps/mobile/src/App.tsx`, `components/ExerciseView.tsx`, `components/TopicParticlePractice.tsx`, `screens/LessonPlayerModal.tsx`, `screens/WonderBoardScreen.tsx` và `screens/SeedTalkScreen.tsx`.
- Integration gồm `packages/learning-engine/src/wonder-board.ts`, `wonder-tutor.ts`, `talk-evidence-boundary.ts`, `seed-talk-prompts.ts`, `seed-talk-state.ts` và `apps/mobile/src/lib/talkTransport.ts`.
- Regression gồm `packages/learning-engine/package.json`, `packages/learning-engine/test/phase2-pedagogy.test.ts`, `scripts/verify-seed-talk-browser.mjs`, `scripts/verify-wonder-board-english.mjs` và `scripts/verify-wonder-board-hotfix.mjs`. Hai script Board cuối chỉ thêm biến môi trường chọn thư mục bằng chứng.
- Tài liệu gồm context và sáu báo cáo Phase 2. Các tệp Phase 1.1 đã có trong worktree giữ nguyên ngoài phần mở rộng Phase 2 được liệt kê.

## Phạm vi mở tiếp

Lát cắt `seed-pedagogy-v1` đã chạy offline ở Learn/Review, Board fixture và Talk fixture. Một số chiến lược có trong selector mà chưa có delivery riêng trong UI, gồm corrective repetition, cue L2 và ôn cuối phiên. Chuẩn bị thêm mục bài kiểm giữ riêng, thử ngôn ngữ với người duyệt và chốt telemetry với consent trước pilot. Gate live/human phụ thuộc provider được phép và corpus có ground truth. [Registry](SEED_PHASE2_STRATEGY_REGISTRY.md) · [Ma trận](SEED_PHASE2_RESEARCH_TO_POLICY_MATRIX.md) · [Protocol](SEED_PHASE2_EXPERIMENTAL_PROTOCOL.md).
