# Phase 4.2.2 · Lịch sử thao tác Wonder Board

WB-P1-02. Undo cũ tìm nét khả kiến cuối. Khi tẩy nét ngang thì nét dọc trở thành nét cuối còn thấy, nên undo sai đối tượng. Đường text cũ có stack riêng gắn với số revision và có thể bị bỏ qua nếu xen một thao tác ink.

Bản sửa dùng chung lịch sử theo board trong phiên màn hình. Mỗi bản ghi chứa loại thao tác, ID ảnh hưởng và trạng thái trước/sau ở đúng thứ tự vẽ. Draw, tẩy nét/vùng, thêm hoặc sửa/xoá text, dời và resize đi qua đường commit chung. Dời lasso xem trước trên canvas rồi chỉ commit một lần khi nhả chuột. Pointer cancel bỏ phần đang thao tác. Undo/redo giữ ID gốc và đẩy revision khi áp dụng. Thao tác mới bỏ nhánh redo. AI updates không chen vào stack.

Nội dung sửa làm annotation cùng nguồn được thu hồi hoặc tính lại; move/resize giữ nội dung nguồn và cho phép điều chỉnh geometry. Hủy phiên phân tích cũ trước khi lên lịch mới. Cơ chế này dựa vào ID và revision, không khôi phục annotation thông qua lịch sử người dùng. Lịch sử bắt đầu mới sau reload. Metadata cũ `redoStack` được đọc để tương thích snapshot, còn lệnh mới dùng lịch sử theo thao tác. Xác nhận dọn toàn bộ nét trên bảng bắt đầu lịch sử mới cho bảng đó.

## Kiểm chứng

Hai đường riêng, tẩy đường ngang rồi Undo, nét ngang hồi phục và nét dọc giữ toàn bộ record. Redo xóa đúng đường ngang. Multilingual regression kiểm sửa text, xóa, resize và undo/redo theo object. Phạm vi sau reload, thao tác lasso nhiều điểm và PNG kiểm chung trong [báo cáo chạy](SEED_PHASE4_2_2_VALIDATION_REPORT.md).
