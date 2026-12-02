# SEED — Cổng sẵn sàng Phase 2

Ngày 01/12/2026, Asia/Bangkok. Áp dụng cho đầu nhánh `codex/sync-wonder-board` tại `79cb393a68b10de0798482f2150fbb964e41d176` cùng thay đổi Phase 1.1 local. [Ổn định](SEED_PHASE1_1_STABILIZATION_REPORT.md) và [hồi quy](SEED_PHASE1_1_REGRESSION_REPORT.md).

## Gate A — Engineering Foundation Readiness

**PASS trong phạm vi ba P0 và baseline kỹ thuật Phase 1** trên web với fixture.

- Learn load được snapshot sai kiểu, giữ byte gốc, hiển thị dữ liệu có thể đọc và chặn ghi khi receipt/projection không xác minh được. Kiểm lại legacy Review thực tế trong profile cô lập.
- Wonder Board V3 nguyên bản qua đủ năm mức zoom. Chốt local-only, giữ ink, target và các đường nối có thể xác minh đều qua kiểm tra.
- Hai lượt nói trùng text có khoảng audio riêng nhận ID riêng trong wire fixture. Duplicate và interim không tạo double projection hoặc mastery. Final thiếu liên kết đủ chắc vẫn không đủ điều kiện học.
- 115/115 test, typecheck, validation/simulation, Expo export và browser Talk trong phạm vi mock đều đạt. Hai script Board bổ sung giữ lỗi đã tái lập trên HEAD. Các phạm vi tiếng Anh freehand và ngưỡng typography hotfix cũ vẫn có mục engineering mở. Kiểm chứng Vision thật trong script riêng phụ thuộc quyền chạy upstream.

Phạm vi có thể đưa vào đề xuất Phase 2 gồm catalogue/ranker Unit 0–1, schema evidence và phân tích offline với fixture có provenance rõ. Tính năng phụ thuộc OCR, live voice, acoustic assessment, durable native storage hoặc đồng bộ thiết bị cần bằng chứng tương ứng. Giai đoạn này chốt phạm vi kiểm chứng, Phase 2 implementation chưa bắt đầu.

## Gate B — Scientific and Live Product Readiness

**BLOCKED** cho kết luận sản phẩm live và hiệu quả học trên người thật.

- **BLOCKED — Chữ viết tay người thật.** Manifest hiện có 0 mẫu hợp lệ. `benchmark-wonder-contrastive.ts` xác nhận không có dữ liệu để tính điểm. Không có corpus được phép cùng ground truth. [Manifest benchmark](../visual-evidence-contrastive/real-benchmark.json).
- **NOT_VERIFIED — Gemini Live native conversation.** Metadata trước đây xác nhận model truy cập được. Phase 1.1 có WebSocket/PCM giả lập và Chrome gateway mock. Phạm vi kết nối provider thật, audio vào/ra, mic vật lý, tiếng Việt–Hàn, hai lượt lặp thật, barge-in và End Call trên thiết bị cần kiểm riêng. Actual latency p50/p95 chưa đo.
- **NOT_VERIFIED — Chấm phát âm âm học.** Azure Speech vẫn tùy chọn. Bài thử xác nhận đường đánh giá trả unavailable trước network khi thiếu WAV hợp lệ.
- **NOT_VERIFIED — Independent transfer, delayed retention và educational effectiveness.** Chưa có pilot người học đủ điều kiện, item mới ngoài luyện tập, người chấm độc lập hoặc lần đánh giá trì hoãn.

### Protocol chuẩn bị benchmark chữ viết tay

Thu chữ viết thật theo quy trình xin quyền sử dụng. Giữ nguồn, phiên, thiết bị, vùng và nét dưới ID không định danh trực tiếp. Ghi ground truth độc lập cho nội dung đúng như người viết, vùng ký tự/từ và nội dung sửa được chấp nhận. Tách train, calibration và test theo người viết. Giữ các biến thể spacing, mức độ rõ, ký tự dễ lẫn và vùng non-text trong tập test. Tách bộ synthetic khỏi bảng kết quả người thật.

Báo số mẫu và bất định theo người viết. Tính character accuracy trên ký tự có ground truth. CER là tổng thay thế, xóa và chèn chia cho tổng ký tự tham chiếu. Region grounding accuracy tính ca vùng và stroke đích khớp quy tắc đã định. Đếm false correction trên vùng hợp lệ và báo abstention cùng coverage theo toàn bộ tập. Đo annotation visibility riêng ở mọi zoom đã định và trên suy luận grounding đúng. Giữ báo cáo theo tầng nhận dạng, ngôn ngữ, grounding và render. Khoá rubric, ngưỡng và phân chia tập trước khi chấm test.
