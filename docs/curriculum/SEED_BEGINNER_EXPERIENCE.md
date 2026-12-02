# Buổi học Hangul đầu tiên

Mở [curriculum pilot ở cổng 4173](http://127.0.0.1:4173/?curriculumPilot=1). Ở Learn, người mới có thể chọn **Mới bắt đầu**, **Đã biết một ít**, hoặc **Bỏ qua**. Lựa chọn chỉ lưu tùy chọn trên trình duyệt. Có thể đổi lại khi thẻ chọn điểm bắt đầu còn hiện. **Bắt đầu học** truy cập bài đủ tiên quyết qua ranker hiện có. Thẻ Learn hiển thị bước gợi ý và số mục cần ôn.

1. Ở bài **Cấu trúc âm tiết & 6 nguyên âm gốc**, đọc cách ghép phụ âm đầu với nguyên âm. Âm tiết bắt đầu bằng nguyên âm dùng ký tự ㅇ ở vị trí đầu. Nhìn chữ và nghe bốn mẫu 어, 오, 으, 우 theo nhu cầu.
2. Chọn **Bắt đầu luyện tập**. Câu nghe dùng nút **Nghe câu hỏi**. Sau khi âm hoàn tất, chọn chữ và kiểm tra. Có thể nghe lại. Nếu thiết bị gặp lỗi, có thể bỏ qua câu nghe.
3. Ghép ㅇ và ㅗ để tạo 오. Phản hồi lần sai đầu gợi ý cách tự sửa. Lượt sửa với gợi ý giữ mức evidence tương ứng. Kết quả khởi tạo thẻ đúng concept và kỹ năng khi đủ điều kiện.
4. Tùy chọn mở **Thử viết Hangul trên Board** hoặc **Xem lịch ôn**. Board nhận mục tiêu thực hành, lời nhắc và mã phiên nguồn. Handoff giữ mực hiện có và tạo cơ hội viết tự do. Thực hành này chưa có rubric viết tay độc lập đã xác minh.
5. Quay lại Learn theo ý muốn. Ôn tập chọn mục đã đến hạn. Có thể mở Sound Lab từ Learn hoặc từ Talk khi chưa gọi. Khi đủ bài tiên quyết, người học có thể mở nhiệm vụ giao tiếp qua Talk.

Phiên đầu có thể hoàn thành bằng tài nguyên cục bộ. Hướng dẫn hiển thị mẫu trước phần đánh giá. Trong phần nghe độc lập, chữ lựa chọn được hiển thị cùng cấp độ và thông tin IPA xuất hiện sau câu trả lời. Phạm vi độc lập là câu nghe và ghép chữ theo rubric đã khai báo. [Kiến trúc Sound Lab](SEED_SOUND_LAB_ARCHITECTURE.md)

Tiến độ hoàn thành bài điều khiển mở nội dung. Evidence kỹ năng dùng receipt của phản hồi đã chấm. Learn, Board, Talk và Review giữ UI hiện có. Pilot sử dụng hồ sơ học riêng theo origin, trong khi thao tác bảng vẫn dùng tài liệu local do người học chủ động mở. [Hợp đồng evidence](../research/SEED_PHASE1_EVIDENCE_CONTRACT.md)
