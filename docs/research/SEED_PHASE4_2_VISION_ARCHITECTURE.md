# Phase 4.2 · Vision, quyền gửi và chẩn đoán

Health trên loopback báo đã cấu hình DeepSeek `deepseek-flash` cho Vision, cùng Gemini `gemini-2.5-flash` trong danh sách cấu hình. Tài liệu chính thức xác nhận `deepseek-flash` nhận ảnh PNG dạng data URL qua Chat Completions. Route Wonder Board dùng `content` có phần text và `image_url`, khớp format đó. Gemini có hợp đồng ảnh riêng. Health và tài liệu xác nhận cấu hình và khả năng theo hợp đồng. Phiên Phase 4.2 thực hiện 0 yêu cầu Vision live, nên kết quả OCR tài khoản đang cấu hình còn `NOT_VERIFIED`. [DeepSeek Vision](https://api-docs.deepseek.com/guides/vision/) · [Gemini Image Understanding](https://ai.google.dev/gemini-api/docs/image-understanding)

## Quyết định nhận dạng

1. **Nguồn.** Nét gốc được nhóm theo vùng có ID và revision. Chữ gõ đi theo dữ liệu và offset có sẵn. Nét do AI tạo, eraser và nét đã xóa bị loại khỏi ảnh. Vùng nét dùng nguồn local trước nếu đủ khớp hình và neo. Từng ứng viên nhận dạng có giới hạn riêng.
2. **Crop.** Render chỉ vùng nét được phân tích. Nền trắng, padding, giữ tỷ lệ. Canvas có sàn pixel cho hình nhỏ và trần cho dòng rộng. Hộp tọa độ gốc lấy theo chiều rộng/cao canvas thực sau quy đổi, nên min pixel không làm lệch tọa độ OCR. Chấm rời giữ nét, vị trí và khoảng cách. Metadata gồm transform, source, crop hash khi có render và tình trạng request.
3. **Quyền và chi phí.** Gate kiểm cờ local-only/curriculum pilot trước gửi. Tự chấm và chấm tay reuse kết quả tương thích. Nhánh fallback có giới hạn cho cùng vùng, revision và chế độ thao tác. Khi đổi nguồn, scope hoặc quyền, response cũ bị chặn. Timeout và lỗi provider có reason riêng. Các provider transport fixture kiểm đường dương nhưng không tạo đánh giá chất lượng live.
4. **Bản đọc.** Prompt và schema yêu cầu transcription sát chữ gốc, script, ngôn ngữ, phương án, vùng nghi ngờ, vị trí và offset ký tự không chắc. Nếu bản đọc gửi để chấm khác trường verbatim, payload dùng revision cũ, provider đánh dấu ký tự nghi ngờ hoặc Latin local mạnh mâu thuẫn với Vision, vùng dừng ở mức mơ hồ. Phân tích ngôn ngữ cần bản đọc đủ điều kiện. Gắn ghi chú cần thêm xác minh target/offset/anchor.

## Chẩn đoán trên máy

Mở **Wonder Board → Cài đặt → Chẩn đoán theo vùng**. Trace hiển thị revision, phương thức nhập, số nét/điểm, số nhóm đã neo, script và ngôn ngữ, lý do nhận dạng, phạm vi Vision, tình trạng request và quyết định sư phạm. Trace developer còn có thời gian nhận dạng, thời gian phân tích, thời gian sau nét cuối và kết quả layout. Chỉ hiện transcription/ứng viên khi bật nút đọc trên máy. Không thêm log durable của nét, bản đọc, ảnh hay token. Chi phí API thực tế của lần kiểm này bằng 0.

[Kiến trúc Wonder Board](../05-wonder-board-architecture.md) · [Báo cáo kỹ thuật Phase 4.1](SEED_PHASE4_1_RUNTIME_DIAGNOSTICS.md)
