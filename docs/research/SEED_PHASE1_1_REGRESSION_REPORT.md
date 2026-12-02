# SEED Phase 1.1 — Kết quả hồi quy

Ngày 01/12/2026, Asia/Bangkok. Nhánh `codex/sync-wonder-board`, starting HEAD `79cb393a68b10de0798482f2150fbb964e41d176`. Mã thay đổi nằm trong worktree local. [Phạm vi và danh sách tệp](SEED_PHASE1_1_STABILIZATION_REPORT.md).

## Build và baseline khoa học

- **PASS** `pnpm typecheck`, `pnpm test` với 115/115 ca, `pnpm validate` và `pnpm export:web`. Validation xác nhận 13 unit roadmap, 14 từ Unit 1 và 24 bài tập. Lockfile giữ nguyên.
- **PASS** các kiểm tra Phase 1 về BKT, Elo khi sai, FSRS-4.5 golden vectors, shadowing, canonical skill, typed review, ranker eligibility, demo isolation, stale action và idempotency sau reload. Lịch FSRS và điều kiện cấp credit của Phase 1 giữ cùng semantics.
- **PASS** web và gateway loopback trả HTTP 200 qua `scripts/dev-local-server.mjs` và `services/ai-gateway/server.mjs`. Các lần chạy Phase 1.1 dùng gateway giả lập, mô phỏng provider hoặc cấu hình không gọi upstream. Browser test dùng Chrome headless và profile riêng.

## Learning state

- **A01–A10 PASS** trong storage fixture. Ca `cards:null` đỏ trước khi sửa và xanh sau sửa. Array thay record, attempt null, card sai kiểu, BKT ngoài miền, Elo sai, fingerprint lỗi, legacy thiếu trường, JSON lỗi, bytes rỗng và version không được hỗ trợ đều được phân loại. Ca A01 cũng chạy qua Learn sau reload trong Chrome.
- **A11–A17 PASS** trong fixture. Giữ phần history và receipt còn hợp lệ, byte gốc giữ nguyên qua reload, runner từ chối write và replay trong chế độ recovery, quota không tạo ghi đè. Restore snapshot tốt vẫn chặn replay. Snapshot v1 round-trip, legacy và card thiếu `lastElapsedDays` giữ đúng lịch và khóa. Probe Chrome dùng đúng thẻ `g-topic-eun-neun`, `reps 1→2`, một receipt FSRS, reload vẫn là 2.
- **A18–A19 PASS** trong fixture Web Locks và fallback theo lượt. Chrome xác nhận Web Locks hiện diện và ghi đúng review qua entry point của ứng dụng. Concurrency giữa tab trên browser thiếu Web Locks vẫn **NOT_VERIFIED**.

## Wonder Board

- **B01–B05 PASS** qua `node scripts/verify-wonder-board-v3-sessions.mjs` nguyên bản, exit 0. Trước sửa, script nguyên bản dừng ở mức 45%. Sau sửa, stroke-width tại 45%, 75%, 100%, 150% và 200% lần lượt là `5.71`, `4.10`, `3.40`, `3.07`, `2.89`. Ghi chú giữ ngưỡng font của V3 tại cả năm mức. Phép đo từ probe ảnh có trạng thái riêng với script nguyên bản.
- **B06–B11 và B14–B17 PASS** trong fixture Board. Contrastive giữ ID và source stroke qua pan, thêm nét và đổi viewport. Fixture chiều cao hẹp giữ một cloud bám target, không có note hoặc connector. Ca reduced motion tại 390 px hoàn tất animation và dựng cloud. Angle, shaft, head, no-route, note placement, chữ lặp nhiều vùng và nhiều annotation có kiểm trong các test geometry/contrastive hiện có. Ca B09 mới kiểm clearance của cloud compact dài.
- **B12–B13 PASS** qua kiểm invalid region/span và revision stale của Phase 1. **B18 PASS** trong phạm vi V3 intercept và fixture T13. Config gateway có sẵn, local-only giữ 0 POST recognize/tutor, adapter từ chối retry khi consent đã tắt, tutor response đang bay bị hủy và bỏ kết quả. Ambient và gesture dùng cùng chốt consent tại call site. Không có replay mọi gesture, retry và timing thu hồi trên thiết bị thật.
- **B19–B20 PASS** trong Chrome contrastive. Ink trước/sau so sánh theo stroke object kể cả sau khi vẽ thêm. Nhóm bốn occurrence giữ một note. Chín frame desktop có 28 route, không phát hiện route sai target hoặc va chạm với ink, cloud và text. Thêm frame mobile reduced motion và frame cloud-only.

### Ảnh Wonder Board

Thư mục bằng chứng `%TEMP%\seed-phase1-1` giữ PNG từ hai bundle. `before-capture` và `final-capture` đều có `zoom-0.45.png`, `zoom-0.75.png`, `zoom-1.png`, `zoom-1.5.png` và `zoom-2.png`. `verified-v3/session-trace.json` thuộc script nguyên bản sau sửa. `verified-contrastive` có `browser-trace.json`, `mobile-reduced-motion.png` và `cloud-only.png`. Ảnh recovery nằm trong `verified-talk/learning-recovery-cards-null.png`.

### Script Board bổ sung

- **PASS** V2, hierarchy, contrastive, real-recognition/crop với upstream Gemini giả lập, và P0 root-cause diagnostic với API local không có provider. Các script cũ hardcode thư mục được chạy từ bản sao tạm, giữ nguyên assertion và chuyển output vào temp. P0 diagnostic dùng `tsx` cho import TypeScript và chỉ dọn profile Chrome tạm đã kiểm đường dẫn.
- **FAIL tái lập tại HEAD và Phase 1.1** với `verify-wonder-board-english.mjs`. Fixture freehand `go` chưa có annotation độc lập. **FAIL tái lập tại HEAD và Phase 1.1** với `verify-wonder-board-hotfix.mjs`. Script yêu cầu explanation font SVG từ 15 world units khi zoom 200%, policy ở cả hai bản trả 13 trong ca này. Các lỗi này nằm ngoài ba hồi quy P0 đã chốt.
- **BLOCKED** phần live của `verify-wonder-board-vision-first.mjs`. Script chạy đến assertion Vision thật, offline cho provider cục bộ và exit 1 ở assertion này. Bài kiểm Vision-first unit và script crop với mock vẫn **PASS**. Benchmark human handwriting báo **BLOCKED**, 0 mẫu hợp lệ.

## SEED Talk

- **C01–C08 PASS** trong fixture. Final khác nhau và hai final giống nhau với khoảng audio riêng nhận ID khác. Replay cùng khoảng, replay muộn và final không xác định bị loại khỏi canonical path. Interim và tự sửa giữ cùng lượt đến explicit final.
- **C09–C14 và C16 PASS** với WebSocket và PCM giả. Fixture ghép interruption và final trong một packet, nhận cả Blob và text packet theo thứ tự, kiểm assistant completion không mở user turn, reconnect lấy handle và loại packet socket cũ. Câu Việt–Hàn được giữ nguyên qua callback.
- **C15/C17/C18 PASS** qua adapter và receipt. Nhắc sau mẫu giữ hai outcome luyện tập, không làm tăng BKT/FSRS. Interim không ghi mastery. Replay không tăng FSRS reps.
- **C19–C20 PASS** qua fixture PCM và `verify-seed-talk-browser.mjs` với mic giả. Captions mặc định tắt, playback không bị chặn, End Call dừng MediaStreamTrack và đóng socket giả ở bài kiểm transport. Handoff Board, demo isolation và thứ tự story/shadowing vẫn qua kiểm tra. Trình duyệt dùng gateway mock và kiểm trạng thái chặn khi thiếu cấu hình live.

Metadata Gemini và DeepSeek vẫn ở mức đã biết từ bàn giao. Session live, mic vật lý, audio provider đầu vào/đầu ra, latency, acoustic assessment và dữ liệu người học thật chưa được xác minh trong Phase 1.1. [Cổng Phase 2](SEED_PHASE2_READINESS_GATE.md).
