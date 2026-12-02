# Phase 4.2 · Nhận dạng chữ viết tay trên Wonder Board

Ngày 02/12/2026, Asia/Bangkok. Nhánh `codex/sync-wonder-board`, HEAD `79cb393`. Giữ nguyên worktree và kiểm lại baseline 139/139 trước khi sửa.

## Ca chữ Hi

Fixture Chrome vẽ 5 nét qua đường chuột của app. H gồm hai nét dọc và một nét nối. Thân i ngắn hơn, dấu chấm lệch nhẹ và viết sau. Dùng hai tỷ lệ khoảng 88 và 46 world units cho chiều cao H. Ở cả hai tỷ lệ, bản cũ giữ đủ **5 nét và 14 điểm**, có bbox riêng cho dấu chấm, rồi trả `AMBIGUOUS`. Biến thể có khoảng cách chữ rộng hơn đã nhận dạng được trước sửa. Lỗi tái lập nằm ở nhóm ký tự khi hai glyph đặt gần nhau. Khoảng cách sau padding giữa H và thân i chỉ khoảng 4,34 và 2,22 world units. Cả hai thấp hơn ngưỡng gộp cũ của ca tương ứng, khoảng 7,4 và 4,1. Tệp yêu cầu mô tả ca người dùng. Hai mẫu tái lập dùng tọa độ script và chưa có nét gốc của người dùng. [Trước sửa](evidence/phase4.2/before-hi-0.png) · [Tỷ lệ nhỏ trước sửa](evidence/phase4.2/before-hi-1.png)

Nhóm Latin hiện xét kích thước quỹ đạo thật, giữ ranh giới khi vùng mực trống giữa các glyph hẹp còn đủ căn cứ, và ghép dấu chấm với thân phù hợp bằng tỷ lệ độ dài, lệch ngang và vị trí trên/dưới. Dấu chấm đứng riêng vẫn là dữ liệu chưa đủ để đọc. Dáng thân thẳng và có móc giữ các ứng viên i/j. I có thanh ngang dùng khớp hình riêng. Candidate vẫn bắt nguồn từ hình học. Từ điển Auto dùng làm căn cứ bổ sung và đường chữ lạ chỉ mở cho nhóm hình đủ mạnh. Điểm khớp là heuristic.

Cả hai mẫu Chrome sau sửa được đọc **Hi** bằng `local-freehand-latin`. Hai character spans giữ 3 và 2 nét. Không phát sinh correction. Test thô kiểm thêm bốn tỷ lệ từ 0,45 đến 1,6 lần, dấu chấm đến sau, i, j, I và một cú chạm riêng. Các nhãn ground truth nằm trong fixture kiểm thử. [Sau sửa](evidence/phase4.2/after-hi-0.png) · [Tỷ lệ nhỏ sau sửa](evidence/phase4.2/after-hi-1.png)

## Hai origin

Chrome biệt lập, tắt HTTP cache, mở cả `127.0.0.1:4173` và `localhost:4173`. Hai origin phục vụ cùng bundle Phase 4.2 và có 0 đăng ký service worker trong profile thử. Mỗi origin bắt đầu với kho Board trống ngay cả khi origin còn lại đã ghi fixture. Chuyển host vẫn tạo kho dữ liệu độc lập. Test chọn mục tiêu Korean và nhận dạng Auto trên cả hai. Cloud mặc định tắt trong profile thử, gateway thủ công trống, khóa Board phiên bản v2 ghi riêng theo origin và endpoint cùng nguồn. Dữ liệu và consent của profile người dùng nằm ngoài phạm vi fixture. [Trace trước](evidence/phase4.2/before-trace.json) · [Trace sau](evidence/phase4.2/after-trace.json)

## Tiếp nhận mẫu chữ thật

Trong Board local-only, khoanh nét bằng Lasso rồi mở Cài đặt. Xuất file cần đồng ý theo lựa chọn hiện tại. File chứa nét được chọn, crop PNG tạo tại chỗ, khung crop, nhãn do người viết cung cấp, thiết bị nhập, mã giả danh, region/revision và trạng thái nhận dạng. Trường `development-only` cùng `PENDING_INDEPENDENT_REVIEW` giữ mẫu ngoài tập held-out. Triển khai có 0 mẫu người thật đủ quyền và nhãn kiểm chứng độc lập. CER/WER người thật vẫn chưa đo. [Quy trình Phase 3](SEED_PHASE3_HUMAN_VALIDATION_PROTOCOL.md) · [Kiểm chứng Phase 4.2](SEED_PHASE4_2_VALIDATION_REPORT.md)
