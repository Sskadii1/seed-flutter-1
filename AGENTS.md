# SEED

## Tiếp nhận repo

1. Đọc [bối cảnh dự án](docs/SEED_PROJECT_CONTEXT.md) và [báo cáo Phase 1 trên máy mới](docs/research/SEED_PHASE1_HANDOVER_VERIFICATION.md).
2. Kiểm tra Git status, nhánh, upstream và commit. Giữ thay đổi local của người dùng. Phạm vi của phiên hiện tại quyết định việc sửa code, commit, push và deploy.
3. Khi làm về learning state, đọc [hợp đồng evidence](docs/research/SEED_PHASE1_EVIDENCE_CONTRACT.md) và [migration](docs/research/SEED_PHASE1_MIGRATION_REPORT.md). Đối chiếu code và test hiện hành với [audit Phase 0](docs/research/SEED_SCIENTIFIC_AUDIT.md).

## Runtime và kiểm thử

- Dùng pnpm với lockfile hiện có. Chạy `pnpm typecheck`, `pnpm test`, `pnpm validate` và `pnpm export:web` theo phạm vi thay đổi.
- Web local chạy bằng `node scripts/dev-local-server.mjs`. Talk gateway chạy bằng `node services/ai-gateway/server.mjs`. Hai cổng mặc định là 4173 và 8787 trên loopback.
- Đặt `SEED_TEST_EVIDENCE_DIR` trong thư mục tạm cho browser test có hỗ trợ biến này. Dùng profile biệt lập cho fixtures và kiểm migration. Bản ghi người học thật có vòng đời riêng.
- Snapshot sai cấu trúc hoặc lệch receipt được giữ nguyên tại khóa learner và chỉ đọc. Dùng fixture hoặc bản sao được phép khi tái lập lỗi phục hồi.
- Đặt credential phía server trong `.env.local` hoặc biến môi trường tương đương. Khi kiểm cấu hình, chỉ báo tên biến, sự hiện diện và trạng thái. Giữ secrets ngoài log, commit và client bundle. Dùng fixtures hoặc mock cho kiểm tra thường kỳ. Phiên live và OCR thật cần quyền và ngân sách của phiên hiện tại.

## Quy ước learning evidence

- Giữ ID acquisition ổn định từ lần thử đầu tiên và dùng `commitLearningObservation` để áp dụng receipt và projections.
- Đánh giá theo target, skill và rubric đã xác minh. Shadowing, gợi ý, transcript chưa chốt và nhận dạng không chắc được ghi theo mức bằng chứng tương ứng.
- Giữ due review theo khóa thẻ và kỹ năng. Giữ demo biệt lập khỏi learner store. Khi đổi adapter hoặc privacy, kiểm cả đường nhận dạng, tutor và các phản hồi bất đồng bộ.
- Ghi rõ phạm vi bằng chứng engineering, fixture, browser, live provider và người học thật trong báo cáo kết quả.
