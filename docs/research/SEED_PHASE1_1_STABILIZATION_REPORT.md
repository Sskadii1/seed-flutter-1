# SEED Phase 1.1 — Ổn định nền tảng

Ngày 01/12/2026, Asia/Bangkok. Starting HEAD `79cb393a68b10de0798482f2150fbb964e41d176`, nhánh `codex/sync-wonder-board`, hơn upstream 2 commit và thiếu 0. HEAD chứa `a611b3e409ca94339c9ec68471cccf9761446b64`. Lúc bắt đầu có ba tệp bàn giao chưa track. Giữ hướng dẫn, context và báo cáo bàn giao trong worktree. HEAD và pnpm lockfile giữ nguyên qua lần kiểm tra local.

## P0-A — Snapshot và tính toàn vẹn

Test A01 được thêm trước khi sửa. Nó đưa JSON hợp lệ với `cards: null` vào `loadLearningState` và gọi đúng `Object.values` mà Learn dùng. Kết quả ban đầu là `TypeError`. Decoder cũ tin vào type assertion rồi trộn trực tiếp trường đã parse vào state mặc định.

Decoder hiện parse bytes, nhận diện version, kiểm Zod theo trường và phần tử, rồi đối chiếu khóa card, scope và định danh receipt, dấu vết attempt đã xác minh và các projection có thể đối chiếu. Phần hợp lệ trong card, attempt, profile, lesson, XP, ranker log và receipt vẫn đọc được. Bản ghi không hợp lệ chỉ bị loại khỏi góc nhìn trong bộ nhớ. Khi phát hiện dữ liệu đáng ngờ, tất cả writer learner dừng ngay cả khi caller giữ state lúc trước còn hợp lệ. UI báo hồ sơ chỉ đọc và tắt thao tác bắt đầu bài hoặc ôn.

Khóa gốc `seed_korean_learning_state_v1` giữ nguyên từng byte và đóng vai trò cách ly. Cách này không cần thêm quota, cũng tránh tạo hai bản địa phương có thể lệch sau lần ghi gián đoạn. Khôi phục bằng một snapshot tốt rồi reload cho phép ghi trở lại, với receipt còn hiệu lực. Snapshot hợp lệ cũ migrate dưới marker `legacy-provenance-incomplete` vào lần ghi hợp lệ đầu tiên. Thẻ legacy thiếu `lastElapsedDays` giữ trường đó ở trạng thái vắng mặt đến lần ôn tiếp theo. History, khóa thẻ và namespace Talk/Board cũ được giữ. Version tương lai và dữ liệu không thể diễn giải vẫn ở nguyên khóa.

Mức chứng minh là schema, fixture storage và Chrome localStorage. Receipt v1 chỉ đối chiếu được điều có dấu vết. Nếu cả projection và receipt tương ứng đều biến mất thì snapshot đơn lẻ không đủ để tái dựng lịch sử. Web Locks tuần tự hóa các writer ứng dụng trên origin hỗ trợ. Fallback re-read theo lượt, và chưa có bảo đảm tuần tự hóa giữa nhiều tab thiếu Web Locks, native durability hoặc đồng bộ thiết bị. [Hợp đồng Phase 1](SEED_PHASE1_EVIDENCE_CONTRACT.md) và [migration Phase 1](SEED_PHASE1_MIGRATION_REPORT.md).

## P0-C — Nét khoanh Wonder Board

Script V3 nguyên bản dừng ở 45% với `strokeWidth=0`. Probe trên cùng bundle ghi `strokeWidth=0` ở cả năm mức zoom, trong khi sửa `한국어가 → 한국어를` có sẵn. Trace world-space kiểm target `x≈288–626` và hai từ lân cận ở hai phía. Biên cloud mặc định là `x≈207–683`. Chế độ compact cũ vẫn ra `x≈228–674` vì lobe và phần lượn ngang còn tỷ lệ với cả chiều rộng từ. Kiểm tra giao cắt với ink không thuộc target đã loại cả hai nét. Đây là lỗi kích thước hình học trước lúc dựng SVG.

Chế độ compact của vùng dài rải điểm neo dọc đường superellipse và giới hạn độ lượn theo chiều cao chữ. Hình vẫn dùng đường cong Bézier hữu cơ. Test kiểm bốn góc target và ranh giới hai từ hàng xóm. Cloud, note và connector có điều kiện hiển thị độc lập. Note thử chiều rộng khác rồi rút về dòng sửa nếu phần giải thích không vừa. Connector có thể ẩn khi route vi phạm chốt an toàn. Pan và zoom cập nhật bố cục trong cùng hệ tọa độ world, render áp transform viewport. Màu nền `#F5EFE6`, stroke reveal, kiểm tra obstacles, trạng thái animation đã hoàn thành và ink gốc được kiểm lại. [Ảnh và vị trí trace](SEED_PHASE1_1_REGRESSION_REPORT.md#ảnh-wonder-board).

## P0-D — Định danh lượt nói SEED Talk

Repro tại HEAD với hai lần `{ text: '네', finished: true }` trả lượt thứ nhất rồi `null`. Tracker cũ dùng cùng text để đoán replay, còn interim mở ID mới. Cùng lúc, transport chỉ diễn giải assistant completion để cập nhật playback.

Transport dùng WebSocket Gemini `v1beta` trực tiếp, không có dependency Google Gen AI SDK trong lockfile. Tài liệu WebSocket mô tả `inputTranscription` gửi độc lập, có tùy chọn `startOffset` và `endOffset`, và `voiceActivity` báo tín hiệu bắt đầu/kết thúc theo thời gian audio. Kiểu `Transcription` chính thức trong SDK mô tả `finished` báo kết thúc transcript. `interrupted` thuộc vòng đời model và dừng playback. `turnComplete` và `generationComplete` cũng thuộc vòng đời model. `sessionResumptionUpdate.newHandle` là handle tiếp tục phiên. [WebSocket API](https://aistudio.google.com/api-reference/live) và [kiểu TypeScript của Google](https://github.com/googleapis/js-genai/blob/main/src/types.ts).

Lượt chốt có khoảng audio rời nhau nhận ID riêng kể cả khi văn bản trùng và thiếu interim. Khoảng audio trùng, chồng hoặc cũ bị loại theo offset trong stream. `ACTIVITY_START` có offset giúp bỏ liên kết pedagogy cũ. `ACTIVITY_END` và assistant completion không xác nhận finality. Khi chỉ có hai payload cùng text và cờ `finished`, tracker giữ chính sách thận trọng cho lượt kế tiếp thiếu liên kết. Ranh giới activity và khoảng audio mới được yêu cầu sau resumption, với watermark cũ được giữ để tránh phát lại. Trường hợp provider đổi hệ offset khi resume còn có thể bị giữ lại cho đến khi đủ bằng chứng. Hủy kết nối loại packet từ socket cũ và tháo callback PCM. Backend delegation chạy độc lập với hàng đợi giải mã WebSocket.

Final transcript đi vào pedagogy với confidence `null`, và adapter Phase 1 áp rubric hiện có. Hai lượt luyện nhắc thật có thể tạo hai receipt luyện tập. Duplicate, interim và transcript không đủ chứng cứ không tăng mastery hoặc FSRS. Phạm vi xác minh là wire fixture và Chrome có gateway/microphone giả. Metadata provider từ bàn giao không xác nhận một cuộc gọi live. [Validation Phase 1](SEED_PHASE1_VALIDATION_REPORT.md) và [cổng Phase 2](SEED_PHASE2_READINESS_GATE.md).

## Tệp thay đổi

- Schema và persistence gồm `packages/schema/src/index.ts`, `packages/schema/src/learning-evidence.ts`, `apps/mobile/src/store/learningStore.ts`, `apps/mobile/src/App.tsx`, `apps/mobile/src/screens/LearnMapScreen.tsx` và `apps/mobile/src/screens/ReviewQueueScreen.tsx`.
- Bố cục Board gồm `packages/learning-engine/src/wonder-board.ts` và `apps/mobile/src/screens/WonderBoardScreen.tsx`.
- Talk gồm `packages/learning-engine/src/talk-evidence-boundary.ts` và `apps/mobile/src/lib/talkTransport.ts`.
- Regression gồm `packages/learning-engine/test/phase1-evidence.test.ts`, `packages/learning-engine/test/wonder-board.test.ts`, `scripts/verify-seed-talk-browser.mjs` và `scripts/verify-wonder-contrastive-browser.mjs`.
- Tài liệu gồm `AGENTS.md`, `docs/SEED_PROJECT_CONTEXT.md`, báo cáo này, báo cáo hồi quy và cổng Phase 2. `SEED_PHASE1_HANDOVER_VERIFICATION.md` là tệp đã có lúc tiếp nhận. Ảnh và trace của lần chạy này lưu trong thư mục tạm.
