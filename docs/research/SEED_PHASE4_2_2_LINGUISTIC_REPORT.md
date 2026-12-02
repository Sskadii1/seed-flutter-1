# Phase 4.2.2 · Phản hồi ngôn ngữ Wonder Board

## Tiếng Anh

WB-P1-01. Code cũ phát lời khen cho câu tiếng Anh có đủ span và dấu kết câu nếu không có rule lỗi khớp. Hiện lỗi danh từ đếm được so với số lượng dựa trên từ vựng hình thái, xử lý số ít/số nhiều, dạng bất quy tắc, dạng bất biến và một số danh từ không đếm được với đơn vị. Cặp `I have two book.` / `I have two books.` lần lượt ra `book → books` và lời xác nhận theo phạm vi số lượng. `She don’t like coffee.` có chỉ dẫn trợ động từ ngôi ba; dấu nháy cong được chuẩn hoá cho so khớp và giữ nguyên trong nguồn.

Verdict có phạm vi, bản chép, lý do, nguồn quy tắc và giới hạn. Dấu kiểm dựa vào cấu trúc đã kiểm được, ví dụ dạng danh từ, a/an và một số dạng động từ cơ bản. Các câu nằm ngoài quy tắc giữ `UNVERIFIED`. Lời khen scoped không sinh event mastery. Đề xuất từ provider không dùng action praise/checkmark để xác nhận tính đúng. Dụng cụ quy tắc có phạm vi hữu hạn, gồm câu mẫu đơn giản và số lượng danh từ đã biết.

## Tiếng Hàn

WB-P1-03. Baseline engine đã tạo sửa `사과가 → 사과를` từ typed trong mẫu đơn. Tái lập browser ở bản mới có trace riêng. Logic hiện dựa vào topic người nói và cặp nghĩa danh từ–động từ trong mệnh đề. Các test gồm táo/ăn, cà phê/uống, học ngôn ngữ, hai dạng 이/가 trước 아니에요, và câu chủ ngữ đúng `사과가 맛있어요.`, `학생이 와요.`, `커피가 있어요.`. Các trường hợp topic có chủ ngữ phụ vẫn được giữ. So typed và mẫu trusted transcript dùng cùng logic mà không gom hai nguồn vào phép đo nhận dạng.

## Ý định giao tiếp

WB-P1-04. `Hi` được giải thích là lời chào hoàn chỉnh. Tutor nhận biết một tập lời chào, tạm biệt, cảm ơn, xin lỗi, đáp ngắn, thán từ, mệnh lệnh và biểu thức lược chủ ngữ. Ghi chú gắn nguồn và có thể đổi khi nội dung được nhận dạng lại. Câu hỏi rõ về cách nói “Hi” bằng tiếng Hàn có giải thích `안녕하세요` và `안녕` theo sắc thái. Chữ độc lập chưa đủ ngữ cảnh vẫn có thể là từ vựng, ghi chú hoặc chưa phân loại. Các yêu cầu chưa đáp được bằng quy tắc cục bộ tiếp tục dùng cổng privacy/provider hiện có.

[Kiểm tra](SEED_PHASE4_2_2_VALIDATION_REPORT.md)
