# Phase 4.2.2 · Bố cục, công cụ và Unicode

## Bố cục và tương tác

Đo stage và vị trí toolbar thực tế để chuyển safe bounds sang world coordinates. Giữ solver đã có và cho layout cập nhật khi ink, writing box, font metrics, pan, zoom hoặc viewport đổi. Note chỉ xuất hiện khi box đo từ font runs phù hợp với vùng an toàn. Marker dùng được bằng chuột/bàn phím để tìm note, có highlight khi chọn. Ghi chú ngoài màn hình hoặc không còn chỗ có danh sách mở theo đích. Cloud ngắn dùng chế độ compact theo span và tỷ lệ chữ. Baseline 200% vẫn có tiêu chí 15 world units cho thân giải thích. Vẽ bắt đầu trên annotation giữ điểm chạm đầu; lớp canvas tắt native text selection trong khi viết/kéo. Desktop dùng hai hàng ổn định cho header và giữ hằng số hệ tọa độ theo pointer stroke. Hoàn tác, Làm lại và Zoom đặt bên ngoài phần cuộn công cụ.

WB-INV-02 theo hợp đồng giữ annotation có trước khi chuyển mode. Đổi mode cập nhật trace phạm vi và hủy request cũ. Work đã định lịch hoặc yêu cầu chưa phục vụ có thể chạy lại khi vào scope. Các notes giữ dữ liệu và sẽ hiện theo layout. Bố cục mới khi pan/zoom dùng lại transcript đã có.

## Unicode

Text được chia theo grapheme, đo với font canvas và lưu bản gốc cùng offset UTF-16 của nó. Grapheme render theo NFC để browser vẽ dấu ghép. Bản text NFD có thể sửa lại giữ nguyên dữ liệu nguyên gốc. Các grapheme mới có geometry riêng và renderer dùng chung cho canvas/PNG. Đối tượng thời v2 có textLine được vẽ lại từ source đã lưu, giữ ID nguồn và box cũ để tiếp tục chọn/sửa. Dùng font đã có trong app, đổi về font dễ đọc cho chữ Việt có dấu và Hangul. Font fallback khi chưa tải có thể lệch nhẹ so với metrics ban đầu.

PNG theo phạm vi canvas viewport đang xem, gồm chữ, ink và ghi chú khả kiến. Nội dung ngoài viewport có thể dùng pan/zoom rồi xuất ảnh mới. JSON xuất riêng dành cho sao lưu toàn bộ bảng trong lỗi lưu.

[Số liệu và bằng chứng](SEED_PHASE4_2_2_VALIDATION_REPORT.md)
