# SEED — Bối cảnh dự án

Cập nhật ngày 01/12/2026, Asia/Bangkok. Phase 1.1 ổn định ba lỗi đã tái lập trên checkout `79cb393a68b10de0798482f2150fbb964e41d176`, nhánh `codex/sync-wonder-board`. Checkout đã tích hợp Phase 1 tại `a611b3e`. [Bàn giao](research/SEED_PHASE1_HANDOVER_VERIFICATION.md), [ổn định Phase 1.1](research/SEED_PHASE1_1_STABILIZATION_REPORT.md), [hồi quy](research/SEED_PHASE1_1_REGRESSION_REPORT.md) và [cổng Phase 2](research/SEED_PHASE2_READINESS_GATE.md).

Phase 2 đã đưa `seed-pedagogy-v1` vào lát cắt 은/는 trên Unit 1. Learn/Review có tự điền trước gợi ý, trợ giúp tăng dần, rút hỗ trợ trên câu mới và một rubric transfer thu hẹp. Board chọn cue hoặc giải thích sau khi xác minh target. Talk lọc feedback theo final turn, preference và timing, và hỗ trợ mục tiêu hội thoại tự chọn. Baseline 124 test và Chrome fixture đã qua trong phạm vi ghi rõ. Tại mốc Phase 2 còn hai lỗi Board từ bàn giao. [Triển khai](research/SEED_PHASE2_IMPLEMENTATION_REPORT.md) · [Kiến trúc](research/SEED_PHASE2_PEDAGOGICAL_ARCHITECTURE.md) · [Registry](research/SEED_PHASE2_STRATEGY_REGISTRY.md) · [Nghiên cứu](research/SEED_PHASE2_RESEARCH_TO_POLICY_MATRIX.md) · [Kiểm chứng](research/SEED_PHASE2_VALIDATION_REPORT.md) · [Đề cương đánh giá](research/SEED_PHASE2_EXPERIMENTAL_PROTOCOL.md).

Phase 2.5 mở rộng renderer chung cho 이에요/예요, 이/가 아니에요 và chỉ đồ vật trong lớp. Lộ trình thử bật qua `?curriculumPilot=1` trên loopback, có thẻ Review theo skill, cue Board/Talk cục bộ và checkpoint Unit 1–2 tách lịch ôn. Nội dung mới chờ duyệt độc lập. Gate B vẫn `BLOCKED`. [Kiến trúc chương trình](curriculum/SEED_CURRICULUM_ARCHITECTURE.md) · [Báo cáo triển khai](research/SEED_PHASE2_5_IMPLEMENTATION_REPORT.md) · [Kiểm chứng](research/SEED_PHASE2_5_VALIDATION_REPORT.md)

Ngày 02/12/2026, Phase 3 sửa đường pointer khi cú viết bắt đầu trên chú thích Board và bổ sung provenance phương án Latin. Talk có thêm chẩn đoán runtime PCM, lượt nói và latency. Curriculum thử lưu ở hồ sơ riêng, thêm năm bài Unit 2 chờ duyệt và có bản thử quy trình nghiên cứu qua `?researchPilot=1` trên loopback. Dữ liệu viết tay người thật, phiên mic vật lý và nghiên cứu hiệu quả còn chờ xác minh. [Nhận dạng](research/SEED_PHASE3_PERCEPTION_REPORT.md) · [Talk](research/SEED_PHASE3_LIVE_VOICE_REPORT.md) · [Kiểm chứng](research/SEED_PHASE3_VALIDATION_REPORT.md)

Ngày 02/12/2026, Phase 4 thêm buổi học Hangul đầu có âm mẫu cục bộ, Sound Lab `어/오` dùng chung với Review, hai nhiệm vụ tự chọn trong Talk, sáu bài draft và preview cho người duyệt. Học liệu draft dùng curriculum pilot trên loopback. Kết quả người học thật, thẩm định âm/ngôn ngữ và chạy provider live tiếp tục có cổng riêng. [Triển khai](research/SEED_PHASE4_IMPLEMENTATION_REPORT.md) · [Kiểm chứng](research/SEED_PHASE4_VALIDATION_REPORT.md) · [Độ phủ Unit 0–2](curriculum/SEED_UNIT0_2_COVERAGE_REPORT.md)

Ngày 02/12/2026, Phase 4.1 tách mục tiêu học và phạm vi nhận dạng trong Wonder Board. Chữ gõ và chữ viết tay giữ nguồn riêng, đi qua tutor chung theo từng vùng. Có chẩn đoán theo revision và scope, điều chỉnh typed object và phản hồi cục bộ cho lỗi tiếng Anh trên bảng đa ngôn ngữ. [Wonder Board Phase 4.1](research/SEED_PHASE4_1_WONDER_MULTILINGUAL_REPORT.md) · [Kiểm chứng](research/SEED_PHASE4_1_VALIDATION_REPORT.md)

Ngày 02/12/2026, Phase 4.2 sửa nhóm nét Latin lệch kích thước và dấu chấm tách rời, thêm marker gần cụm lỗi khi cloud không bố trí được, và tăng kiểm hợp đồng Vision/crop. Chẩn đoán và xuất mẫu tự nguyện có thêm phạm vi nguồn đã chọn. Benchmark người viết thật và Vision live còn chờ xác minh. [Nhận dạng](research/SEED_PHASE4_2_HANDWRITING_REPORT.md) · [Xác minh](research/SEED_PHASE4_2_VALIDATION_REPORT.md)

Ngày 02/12/2026, Phase 4.2.2 chuyển lưu Wonder Board trên web qua giao dịch IndexedDB có kiểm revision, thông báo lỗi và xuất bản phục hồi, đồng thời giữ khả năng đọc snapshot v1/v2. Hoàn tác theo thao tác, lời khen giới hạn phạm vi đã kiểm, phân loại lời chào và hiển thị chữ gõ Unicode theo grapheme. Kiểm toán phân biệt ảnh layout với mẫu nhận dạng. [QA độc lập Phase 4.2.1, PARTIAL](research/SEED_PHASE4_2_1_AUTONOMOUS_QA_REPORT.md) · [Kiểm toán](research/SEED_PHASE4_2_2_EVIDENCE_AUDIT.md) · [Kiểm chứng kỹ thuật](research/SEED_PHASE4_2_2_VALIDATION_REPORT.md) · [Kế hoạch kiểm lại](research/SEED_PHASE4_2_3_INDEPENDENT_RETEST_PLAN.md)

## Tầm nhìn và phạm vi sản phẩm

SEED giúp người Việt học tiếng Hàn từ Hangul đến hội thoại và vận dụng độc lập. Lộ trình hiện chạy Unit 0–1 với 10 bài và 24 bài tập. Unit 2–12 xuất hiện dưới dạng lộ trình xem trước. Hệ thống phân biệt lượt luyện có trợ giúp với năng lực quan sát được, sau đó lên lịch ôn theo mục và kỹ năng.

- **Learn** đưa phần giải thích, ví dụ, hội thoại hoặc truyện vào trước bài kiểm tương ứng. Bài tập có lựa chọn, lắp/gõ Hangul, nghe, ngữ pháp, đọc hiểu, giới thiệu theo mẫu và shadowing.
- **Review** ghép thẻ đến hạn với bài ôn đúng mục và kỹ năng. Thẻ chưa ghép được có trạng thái chờ. Luyện nghe đối chiếu có bộ chọn riêng.
- **Wonder Board** có canvas viết tay, phân vùng ink, nhận dạng cục bộ, tùy chọn nhận dạng và gia sư qua gateway, phản hồi bám vùng, luyện nét và xuất ảnh. Tùy chọn local-only kiểm soát gửi chữ viết ra mạng.
- **SEED Talk** có hội thoại âm thanh, phụ đề, giọng nói, ngắt lời, luyện theo mẫu và chuyển ngữ cảnh sang Wonder Board. Trạng thái phát âm phản ánh khả năng của nguồn đánh giá và dữ liệu âm thanh.
- **Từ điển, Thống kê và Hỏi đáp AI** hỗ trợ tra cứu, xem tiến độ, chạy demo riêng và hỏi gia sư bằng văn bản.

## Kiến trúc đang chạy

Monorepo pnpm gồm app Expo/React Native Web, package schema Zod và learning engine TypeScript. `content/` cung cấp nội dung khóa học. Máy bàn giao đã chạy Node 22.20.0, pnpm 10.17.1, Expo SDK 52.0.49, React 18.3.1, React Native 0.76.9 và TypeScript 5.9.3.

- [App và các màn hình](../apps/mobile/src/App.tsx) nối Learn, Review, Wonder Board và Talk với [learning store](../apps/mobile/src/store/learningStore.ts). Quan sát đi qua [schema chung](../packages/schema/src/learning-evidence.ts), [adapter theo nguồn](../packages/learning-engine/src/observation-adapters.ts) và [kiểm tra điều kiện ghi nhận](../packages/learning-engine/src/learning-evidence.ts).
- Web lưu snapshot learner và receipt cùng một khóa origin-local. Web Locks tuần tự hóa writer trong app khi trình duyệt hỗ trợ. Talk memory, Wonder Board và preferences dùng các namespace riêng. [Hợp đồng evidence](research/SEED_PHASE1_EVIDENCE_CONTRACT.md) và [migration](research/SEED_PHASE1_MIGRATION_REPORT.md).
- [Catalogue](../packages/learning-engine/src/concept-catalogue.ts) khai báo concept, skill, item, task, bí danh và cạnh quan hệ. Bài chấm được có một target chính. [Queue](../packages/learning-engine/src/review-queue.ts) giới hạn tám bài đến hạn, chọn đúng khóa thẻ, giữ backlog và mục chờ ghép.
- [BKT và Elo](../packages/learning-engine/src/adaptive-ai.ts) dùng outcome đúng/sai theo rubric. BKT cập nhật Bayes rồi áp transition học theo concept × skill. Elo dùng residual logistic theo skill và độ khó task trong hồ sơ local. [FSRS](../packages/learning-engine/src/fsrs.ts) dùng bộ tham số mặc định FSRS-4.5 và policy SEED cho ngày ôn, learning/relearning, stage và XP. Các mặc định BKT/Elo cần dữ liệu để hiệu chỉnh.
- **SEED Adaptive Ranker V1** lọc điều kiện tiên quyết và nội dung đã học trước khi xếp hạng theo độ cấp thiết, mastery, độ khó dự đoán và thay đổi gần đây. Tối đa hai task cho skill thiếu dữ liệu mỗi phiên. Decision log giữ 100 quyết định gần nhất. `.85` là tham số heuristic. ZPDES có exploration nằm trong roadmap nghiên cứu.

## Kiến trúc provider AI

- [Gateway local](../services/ai-gateway/server.mjs) cung cấp health, preflight, token ngắn hạn, pedagogical delegation và các endpoint Talk/Board. [Server web local](../scripts/dev-local-server.mjs) phục vụ Expo export cùng API Wonder Board và Hỏi đáp AI trên cùng origin. Các handler đặt trong [api/](../api/).
- Talk dùng Gemini Live cho âm thanh WebSocket hai chiều qua [transport](../apps/mobile/src/lib/talkTransport.ts) và [audio engine](../apps/mobile/src/lib/talkAudioEngine.ts). DeepSeek đề xuất hành động sư phạm. [Bộ lọc Talk](../packages/learning-engine/src/talk-evidence-boundary.ts) kiểm session, lượt và revision trước khi đưa đề xuất cho UI hoặc voice. Chế độ thoại nối tầng chỉ được dùng khi có opt-in và provider phù hợp.
- Wonder Board dùng [perception](../packages/learning-engine/src/wonder-perception.ts), [tutor](../packages/learning-engine/src/wonder-tutor.ts) và [gateway adapter](../apps/mobile/src/lib/wonderGateway.ts). Cấu hình bàn giao dùng `deepseek-flash` cho văn bản và ảnh. API key nằm phía server. Backend có đường Azure Speech tùy chọn cho assessment âm học khi có cấu hình và WAV hợp lệ.

## Cơ sở nghiên cứu

- Retrieval practice, ôn cách quãng và transfer cung cấp căn cứ cho bài recall theo kỹ năng và đánh giá trì hoãn. BKT và Elo cung cấp mô hình dự đoán ban đầu. FSRS chuyển rating hợp lệ thành lịch ôn. Độ hiệu chỉnh và hiệu quả lên người học SEED cần dữ liệu riêng.
- Nghiên cứu giàn giáo, corrective feedback và học ngoại ngữ cung cấp căn cứ để ghi rõ mức hỗ trợ. Nghiên cứu người Việt học âm Hàn và HVPT định hướng bài nghe đối chiếu. Nghe phân biệt, nói, đọc và viết cần rubric riêng.
- Nguồn Korean GEC, OCR và ASR định hướng kiểm tra vùng ink, chất lượng nhận dạng và xác minh âm học. Kết quả nghiên cứu có giới hạn theo đối tượng và thiết kế. [Tổng hợp nghiên cứu](research/SEED_Scientific_Research_Context.md) và [ma trận R01–R40, T01–T04, S01–S06](research/SEED_EVIDENCE_MATRIX.md).

## Giới hạn hiện tại và việc cần xác minh

- Learn kiểm tra runtime schema trước khi dùng snapshot. Khi lỗi, phần hợp lệ có thể đọc trong chế độ chỉ đọc và dữ liệu gốc giữ nguyên tại khóa local hiện có. Version tương lai và snapshot không thể diễn giải hiện thông báo phục hồi. Legacy hợp lệ giữ marker thiếu provenance khi ghi sang v1.
- Wonder Board V3 đã hiện nét khoanh đúng vùng ở cả năm mức zoom fixture. Ghi chú có thể thu về dòng sửa khi thiếu chỗ. Snapshot ink, collision guards và local-only vẫn được kiểm trong Chrome cô lập. Các lỗi bổ sung của script English và hotfix được ghi riêng trong báo cáo hồi quy.
- Talk phân biệt các câu lặp có khoảng audio provider riêng. Lượt chốt thiếu liên kết đủ chắc sau lượt trước hoặc sau resumption không đi vào pipeline học. Native PCM và phụ đề vẫn qua đường hiện có. Phạm vi xác minh dùng WebSocket/gateway giả lập.
- Storage local theo origin. Phạm vi receipt, lỗi ghi, migration và Web Locks được mô tả trong báo cáo hồi quy. Durable storage native, đồng bộ đa thiết bị và ghi đồng thời giữa các tab thiếu Web Locks chưa được xác minh.
- Gemini và DeepSeek trả metadata model thành công. Chất lượng OCR/tutor live, phiên thoại thật, latency, acoustic assessment và độ chính xác nhận dạng người thật còn cần bằng chứng. Thử nghiệm recall trì hoãn, transfer độc lập và hiệu quả học chưa có kết quả.

## Khởi động local trên Windows

Chạy các lệnh từ root hiện hữu. Dùng pnpm theo phiên bản đã kiểm chứng ở trên và giữ lockfile. `--offline` có thể dùng trên máy đã có cache.

```powershell
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm validate
pnpm export:web
```

Mở hai terminal tại cùng root và chạy một lệnh trong mỗi terminal.

```powershell
node scripts/dev-local-server.mjs
node services/ai-gateway/server.mjs
```

Web ở [127.0.0.1:4173](http://127.0.0.1:4173/) và gateway ở [127.0.0.1:8787/api/talk/health](http://127.0.0.1:8787/api/talk/health). Cần giữ nguyên scheme, host và port khi muốn dùng lại learner state trong cùng profile trình duyệt. `pnpm web` có thể dùng để phát triển UI với Expo Metro. Web export và server ở cổng 4173 là đường đã kiểm chứng cùng API.

Dùng [mẫu env](../.env.example) cho máy chưa có cấu hình. Lưu secret vào `.env.local` tại root, tệp đã nằm trong gitignore. Để tái lập cấu hình hiện tại, đặt `GEMINI_API_KEY`, `GEMINI_LIVE_MODEL=gemini-3.8-live`, `SEED_TALK_PROVIDER=gemini-live`, `DEEPSEEK_API_KEY`, `DEEPSEEK_MODEL=deepseek-flash` và `DEEPSEEK_VISION_MODEL=deepseek-flash`. Nếu cài auth gateway, dùng cùng `SEED_GATEWAY_TOKEN` tại server và phần cấu hình gateway trong client. `AZURE_SPEECH_KEY` và `AZURE_SPEECH_REGION` chỉ dùng khi thử acoustic assessment được phép. Quyền microphone đặt theo origin trong trình duyệt và theo chính sách mic của Windows. Browser test Talk có mic giả để chạy local.

## Roadmap sau bàn giao

1. Dùng các ca phục hồi snapshot, Board V3, privacy, Talk lifecycle, review và receipt làm baseline kỹ thuật. Xem cổng Phase 2 trước khi mở phạm vi phụ thuộc provider hoặc dữ liệu người thật.
2. Hoàn thiện thiết kế kiểm chứng cho handwriting, nói và transfer độc lập. Xác định quyền dữ liệu, rubric, người chấm, ngưỡng và ngân sách trước khi chạy pilot.
3. Dùng ranker xác định làm đối chứng cho calibration và shadow evaluation. Roadmap sau đó bao gồm timing và scaffolding theo ngữ cảnh, pilot Sound Lab và lộ trình liên modality, kiểm định trì hoãn có đối chứng, exploration có điều kiện và mở thêm Unit 2+. [Đề xuất và tiêu chí nghiên cứu](research/SEED_SCIENTIFIC_UPGRADE_ROADMAP.md).
