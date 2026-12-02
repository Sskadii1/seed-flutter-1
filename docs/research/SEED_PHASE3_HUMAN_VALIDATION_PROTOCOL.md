# Phase 3 · Quy trình nghiên cứu với người dùng

## Chuẩn bị dữ liệu viết tay

Phase 4 thêm xuất mẫu trong curriculum pilot cục bộ. Tạo bảng thực hành và bật local-only trước khi viết. Dùng Lasso chọn nét và mở **Cài đặt** khi bảng ở local-only. Nhập chữ dự định, chọn loại thiết bị nhập, kiểm số nét đã chọn rồi đồng ý trước khi tải tệp. Mã writer ngẫu nhiên giữ trong lần mở công cụ trên cùng bảng. Người điều phối giữ mã này cho các mẫu cùng người trước khi chia tập và tránh yêu cầu tên thật. Tệp giới hạn dùng đánh giá cục bộ và chứa nhãn tự khai chờ đối chiếu độc lập. Người tham gia tự giữ tệp, có thể xóa và yêu cầu người giữ bản sao xóa. Bước nhập tệp vào benchmark cần kiểm quyền, ground truth độc lập và split trước.

Chỉ nhận mẫu tự nguyện với quyền riêng cho chấm cục bộ, ảnh, nét gốc và so sánh provider. Ghi mã writer ngẫu nhiên, mã mẫu, thiết bị, input, nguồn nét hoặc ảnh hợp lệ, region và ambiguity. Người viết xác nhận văn bản dự định. Người gán nhãn độc lập xác nhận transcription và vị trí nhìn thấy được, đánh dấu trường hợp bất đồng để adjudicate. Thu cả input đúng, lỗi thật, hình không chữ, vùng lặp nội dung, chữ to nhỏ và mẫu Hangul gần nhau. Đừng yêu cầu nhập tên thật vào stimulus.

Tách train, calibration và test theo writer trước khi chạy. Khóa tập test trước tuning. Hai người duyệt tách biệt annotation sai, hợp lệ và trường hợp abstain hợp lý. Cùng mẫu và ground truth cho local, vision và hybrid khi từng mẫu có quyền provider và ngân sách. Nếu crop đủ mục tiêu, dùng crop. Ghi phạm vi gửi dữ liệu, token/cost thực tế, phương sai latency, coverage và lỗi hiệu chỉnh. Chạy benchmark cục bộ bằng `pnpm exec tsx scripts/benchmark-wonder-contrastive.ts <manifest>`. [Báo cáo nhận dạng](SEED_PHASE3_PERCEPTION_REPORT.md)

## Thử luồng nghiên cứu cục bộ

Trên localhost, mở `?researchPilot=1`. Màn hình mô tả việc lưu trước khi nhận đồng ý. Dữ liệu lấy mã ngẫu nhiên, dùng khóa riêng và hỗ trợ baseline, bài học, post-test ngay, recall ngày 7, transfer ngày 28. Các bài chấm chỉ nhận một câu trả lời và không hiện gợi ý hoặc đáp án. File JSON chỉ chứa ID giả danh, version consent, item ID, đúng sai và số ngày tương đối. Rút lui xóa hồ sơ cục bộ sau xác nhận. Người giữ bản xuất cần xóa bản sao nếu người tham gia rút. Đề và đáp án dạng prototype dùng để kiểm luồng.

## Thiết kế nghiên cứu hiệu quả

- Duyệt và khóa phiên bản các mục baseline, immediate, ngày 7 và ngày 28. Cân bằng biến thể, từ vựng và độ khó. Một số mục held-out đổi discourse và danh từ; loại trừ nếu người học đã thấy mẫu.
- Chia nhóm sau pretest có phân tầng theo năng lực nền và thiết bị. Comparator chủ động dùng cùng mục tiêu, nội dung, thời lượng và số cơ hội thực hành với mức hỗ trợ chuẩn hóa. Ghi lại giao thức phân nhóm trước nghiên cứu.
- Endpoint chính đề xuất là đúng độc lập ở ngày 7. Endpoint phụ gồm đúng ngay sau học, transfer ngày 28, thời gian, trợ giúp và tỷ lệ bỏ. Chấm đáp án mở mù theo nhóm, chấm đôi tập con và báo agreement cùng adjudication. Ghi thời điểm thật, thiết bị, lý do thiếu và sai lệch giao thức.
- Đăng ký trước giả thuyết, smallest meaningful effect, cỡ mẫu, power, kế hoạch intention-to-treat, khoảng tin cậy, clustering theo người/mục và sensitivity cho missing data. Feasibility trước nghiên cứu kiểm định chính. [Đề cương Phase 2](SEED_PHASE2_EXPERIMENTAL_PROTOCOL.md)

## Formative usability

Mời nhóm nhỏ tự nguyện sau duyệt đề, đồng ý và xác định người phụ trách. Cho học viên bắt đầu Learn, nộp câu, viết trên Board, gọi Talk nếu có quyền và quay lại Review. Quan sát lỗi UI, câu lệnh khó hiểu, sai nhận dạng, sửa câu đúng, lượt nói bỏ sót, độ tự nhiên và mất mạch giữa các màn hình. Ghi lỗi theo bước, độ nghiêm trọng và điều kiện tái lập. Ưu tiên sửa các lỗi cản trở hoàn thành mục tiêu. Kết quả nhóm nhỏ phục vụ cải tiến trải nghiệm sản phẩm.

Số người tham gia có evidence trong Phase 3 là 0. `EDUCATIONAL_EFFECTIVENESS_NOT_VERIFIED`.
