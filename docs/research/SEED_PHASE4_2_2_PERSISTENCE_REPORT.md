# Phase 4.2.2 · Toàn vẹn dữ liệu Wonder Board

## Cơ chế lỗi

Bản cũ ghi lại cả collection vào `localStorage` cho mỗi thay đổi. Ghi backup diễn ra trước ghi chính trong một khối bắt lỗi. Exception quota hoặc hỏng backup bị nuốt, UI giữ nội dung trong RAM và không có trạng thái ghi lỗi. Đọc primary tốt cũng có thể trả bảng trống nếu thao tác tạo backup ném lỗi. Phiên QA gốc tái lập mất bảng và mất nét nhưng không gắn được exception lúc đó. 11 bảng trong fixture đơn giản cho thấy số đếm 10 chưa phải giới hạn sản phẩm.

## Hợp đồng sau sửa

- Một authority trong phiên cập nhật từ bản hiện tại theo board ID. Giao dịch được cấp operation ID, revision mong đợi và kết quả, thế hệ lưu trữ, cùng ID nét bị ảnh hưởng. Save callback chỉ báo thành công sau sự kiện complete của giao dịch.
- IndexedDB dùng giao dịch read-write có kiểm tra từng board generation và document revision. Hai tab sửa các board khác nhau có thể giữ cả hai thay đổi. Hai tab sửa cùng board từ cùng revision sẽ báo xung đột cho writer cũ; bản mới ở store và bản trong phiên xung đột được giữ riêng. Giao diện có xuất JSON.
- Board cũ đọc ở key v2, sau đó v1 nếu v2 chưa có. Lần ghi đủ điều kiện đầu tiên đưa collection đã đọc vào IndexedDB. Các key nguồn được giữ nguyên. Backup mới ghi thứ cấp sau khi primary commit, ưu tiên generation mới hơn. Nếu thấy snapshot không hợp lệ thì đọc backup hợp lệ ở chế độ chỉ đọc và giữ bytes primary để phục hồi có kiểm soát.
- Nét giữ từ pointer-up, model cập nhật ngay và vào hàng đợi ghi. Chế độ lưu có đang lưu, đã lưu, thất bại hoặc cần phục hồi. Lỗi tạm thời cho retry và xuất JSON; rời trang khi còn pending kích hoạt cảnh báo trình duyệt nếu được hỗ trợ. Người dùng vẫn có thể bỏ qua cảnh báo của trình duyệt, vì vậy phạm vi bền vững tính từ mốc **Đã lưu bảng**.
- Lịch sử chỉnh sửa sống theo vòng đời màn hình. Việc điều hướng khỏi màn hình vẫn giữ queue lưu trong phiên ứng dụng. Bản dữ liệu ghi thành công và lựa chọn bảng được khôi phục theo origin.

## Xác minh

Profile Chrome biệt lập, các mốc 1/5/8/9/10/11 bảng có ID, tiêu đề và nét riêng. Reload sau trạng thái đã lưu được thử ngay, sau 1/3/10 giây, và với kết quả ngữ pháp sau phân tích. Kiểm lỗi quota trên primary, lỗi backup, retry, stale writer cùng origin, snapshot version không biết và phân lập hai origin. Các bước và runtime assertions ở [verify-wonder-board-reliability.mjs](../../scripts/verify-wonder-board-reliability.mjs).

Khi browser báo lỗi ghi, dữ liệu chưa xác nhận mình còn trong phiên hiện tại. Ý nghĩa của chữ “lưu” không bao gồm stroke đang diễn ra, sự cố phần cứng hay xóa dữ liệu origin từ trình duyệt. Bảng hoặc nét đã mất trong lượt 4.2.1 chưa có bằng chứng phục hồi. [Kết quả hồi quy](SEED_PHASE4_2_2_VALIDATION_REPORT.md)
