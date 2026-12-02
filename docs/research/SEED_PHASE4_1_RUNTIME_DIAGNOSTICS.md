# Phase 4.1 · Chẩn đoán runtime Wonder Board

Mở **Wonder Board → Cài đặt → Chẩn đoán theo vùng**. Đường debug local `window.__WONDER_BOARD_TEST__.getRuntimeTrace()` trả metadata của lượt chấm cuối cùng, giữ trong phiên. Phần này chỉ phản ánh nội dung đã nhận diện và xét đủ điều kiện ở từng vùng. Chẩn đoán crop có thao tác bật riêng. Trace mới tránh lưu văn bản, nét, URL gateway, token và ảnh.

## Đọc trace

- **Nguồn và nhận dạng.** `regionId`, `inputModality`, `language`, `mode`, `role`, trạng thái nhận dạng, revision bảng/nội dung/nhận dạng và `sourceHash`. Hash giúp đối chiếu phiên chẩn đoán. Việc gắn phản hồi dùng phạm vi nguồn, region, revision ở thời điểm gửi và các stroke ID thật.
- **Chấm cục bộ.** `LOCAL_FEEDBACK_GROUNDED` có ghi chú theo span. `LOCAL_RULES_NO_MATCH` cho biết lượt kiểm cục bộ đã xem vùng. `CONTEXT_RETAINED` áp dụng cho ngữ cảnh, ghi chú hoặc đối chiếu. `UNVERIFIED_RECOGNITION` và `CONTINUE_WRITING` phân biệt thiếu nhận dạng chắc chắn và phần đang viết. `GUIDANCE_BUDGET` để phần còn lại cho **Chấm ngay**.
- **Phạm vi và quyền.** `OUTSIDE_RECOGNITION_SCOPE` giữ vùng hiển thị và tạm bỏ qua chấm. `LOCAL_TUTOR_LIMIT` dùng khi chức năng như dịch tự do cần provider, trong khi gateway chưa được phép gọi. Khi local-only, cả phép đổi mode, tự chấm, chấm thủ công và Lasso đi qua cờ quyền hiện hành. Health chỉ xác nhận cấu hình.
- **Mạng và arbitration.** `TUTOR_REQUESTED` ghi ID yêu cầu cùng provider/model cấu hình nếu health công bố. `GROUNDED_PROVIDER_SUGGESTION` có provider trả thực tế và đếm số action đủ neo; `PROVIDER_ACTION_REJECTED` báo action bị loại; `PROVIDER_NO_ACTION` là kết quả rỗng; `TUTOR_UNAVAILABLE` báo lỗi. `TUTOR_BUDGET` cho biết các vùng chưa đến lượt trong lượt xử lý có giới hạn. Gợi ý từ mạng giữ mức gợi ý, chưa có credit học tập. Việc đặt cloud, ghi chú và đường nối do layout xử lý trên canvas đang hiển thị.

## Trace đã quan sát

- **Trước sửa.** A có ghi chú `아`. B `typed_vector → en → RECOGNIZED → complete`. Bị gating theo target `ko`. `WAITING_FOR_LEARNER`, 0 deferred action, 0 yêu cầu provider, 0 correction English sau cả hai cách chấm.
- **Sau sửa cùng target `ko`.** A giữ ID. B `typed_vector → en → practice → ANNOTATED` với hai span. Khi bật strict `ko`, trace của B chuyển `OUTSIDE_RECOGNITION_SCOPE`. Các dấu hiệu này lấy từ Chrome, ảnh và snapshot tách biệt. [Ảnh thông báo strict](evidence/phase4.1/after-strict-korean.png)
- **Gateway giả lập.** Yêu cầu dịch sang tiếng Hàn tạo request riêng. Chỉnh chữ trong khi chờ tạo request/revision khác. Reply cũ bị bỏ. Reply hợp lệ hiện gợi ý bám cụm đích. Chuyển strict trong lúc chờ ngăn reply cũ đi vào canvas. Reply 503 vào trạng thái lỗi và giữ ink. Các trường về provider và model trong ca này đều là giá trị fixture.

Phase 4.1 không thực hiện phiên phân tích DeepSeek live. Phạm vi provider runtime gồm API health, đường điều phối, lỗi và arbitration có kiểm soát. [Báo cáo kiểm chứng](SEED_PHASE4_1_VALIDATION_REPORT.md)
