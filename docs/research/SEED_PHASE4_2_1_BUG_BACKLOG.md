# Phase 4.2.1 · Backlog QA

## Đã quan sát

- **P0 · PST-01 · Bảng thứ 10 không còn sau reload.** Tạo bảng khi có 9 bảng, vẽ hoặc nhập chữ, chờ/chấm, tải lại. Danh sách trở lại 9, thiếu bảng vừa tạo. Lặp 2/2. **SUSPECTED_CAUSE** lưu collection, quota hoặc ghi snapshot. E40–E46.
- **P0 · PST-02 · Nét mới không còn trên bảng cũ.** Thêm một hàng từ/cuối bảng, chấm, tải lại và mở lại đúng bảng. Nét cũ còn, phần thêm thiếu ở hai chuỗi. **SUSPECTED_CAUSE** lưu revision, quota, vòng đời autosave. E25/E52, E53/E55.
- **P1 · TXT-05 · Sai số nhiều được chấp nhận.** `I have two book.` có dấu kiểm, cả bảng riêng và bảng nhiều dòng. **SUSPECTED_CAUSE** nhầm khi không có rule khớp với kết quả đúng. E13, E21, E22.
- **P1 · UI-03 · Hoàn tác không phục hồi nét đã tẩy.** Tẩy nét bút chì xanh, bấm Hoàn tác. Ảnh ngay sau bước vẫn không có nét xanh. **SUSPECTED_CAUSE** lịch sử theo nét khả kiến. E30–E33.
- **P1 · HWR-05/06/09 · HWR cục bộ trên dãy Hangul.** Các vùng có nhiều hình đọc được bằng mắt nhưng đọc một phần, đọc sai cụm hoặc trống. **SUSPECTED_CAUSE** phân vùng, nhóm nét hoặc nhận dạng. Các drag đoạn thẳng là yếu tố hạn chế. E03–E04, E24, E54.
- **P1 · TXT-10 · Hai lỗi tiểu từ phủ định chưa được chỉ ra.** Chấm lô năm câu, chờ đủ ba ghi chú khác. Hai câu phủ định chưa có chỉ dẫn. **SUSPECTED_CAUSE** coverage quy tắc hoặc lựa chọn phản hồi. E15–E16.
- **P2 · TXT-12 · Chữ Việt có dấu mất nét khi vẽ.** Gõ `Tại sao 학생 dùng 이에요?` và các ghi chú song ngữ, rồi so canvas với chuỗi đã nhập. **SUSPECTED_CAUSE** bảng glyph hoặc fallback renderer. E14, E16, E20.
- **P2 · UI-07 · Header thay chiều cao lúc viết.** Hàng thao tác đổi hàng khi trạng thái AI đổi, vài nét rời dịch nhau khoảng 37 px. **SUSPECTED_CAUSE** tọa độ dựa vào canvas đang đổi rect. E24–E25, E29, E53.
- **P2 · AN-02/UI-05 · Chọn chữ SVG trong khi kéo.** Nét mới vẫn xuất hiện, nội dung lời giải bị bôi xanh như chọn text trình duyệt. **SUSPECTED_CAUSE** xử lý mặc định của SVG và pointer. E12, E40.

## Cần xác minh thêm

- AN-04 ghi chú đã hoàn tất thay đổi số lượng/hiển thị khi chấm lô lần nữa. Cần theo ID để tách offscreen, giải quyết và bị xoá.
- VP-02 toolbar cắt ở desktop hẹp và mobile. Cần thử hết đường cuộn và bàn phím trước khi kết luận khả năng truy cập.
- ML-04 ghi chú cũ nằm ngoài phạm vi vẫn hiện. Chờ hợp đồng sản phẩm về visibility.
- UI-08 chưa có PNG hoặc tín hiệu tải. Cần kiểm với tải xuống được bật trong profile kiểm thử.
