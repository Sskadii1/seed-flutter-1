# Quy trình biên soạn và duyệt học liệu

1. Ghi mục tiêu có hành vi quan sát được, điều kiện dùng, đối tượng Việt ngữ và các bài tiên quyết. Chọn concept × skill hiện có trước khi xem xét ID mới.
2. Tạo draft nguyên bản. Dùng `DRAFT`, provenance, quyền và version rõ ràng. Viết prompt, ví dụ và distractor từ mục tiêu. Tách bài luyện, retry, transfer và checkpoint thành các context khác nhau.
3. Kiểm schema, ID, khóa thẻ, đồ thị tiên quyết, đáp án trùng và eligibility. Đưa bản qua `MACHINE_VALIDATED` khi đã có log. Nội dung chờ chuyên gia dùng `NEEDS_LINGUISTIC_REVIEW`.
4. Duyệt tiếng Hàn, tiếng Việt, rubric và quyền. Người duyệt ghi version, phạm vi, kết quả và nhu cầu sửa. Bản đã kiểm đủ tiêu chí có thể vào `REVIEWED`.
5. Tách phê duyệt chính thức `APPROVED` khỏi quyết định phát hành `PUBLISHED`. Ghi ID hồ sơ phê duyệt. Sau lần sửa ảnh hưởng đáp án, khôi phục trạng thái chờ duyệt với version mới. Giữ khả năng đọc receipt và card cũ bằng alias hoặc migration đã kiểm.

## Checklist cho người duyệt

- **Tiếng Hàn.** Thử tất cả đáp án trong đúng câu, kiểm chính tả, cách chữ, batchim, dạng rút gọn, biến thể chuẩn, tỉnh lược, kính ngữ, dấu hỏi, từ chỉ định và quan hệ người nói/nghe. Kiểm dịch hai chiều và ví dụ không trùng lời thoại, đáp án hoặc bài tập tham chiếu.
- **Tiếng Việt.** Xác nhận tên kỹ năng, mục tiêu, cue và diễn giải tự nhiên. Câu hỏi phải nêu rõ dạng ưu tiên nếu rubric hẹp hơn cách diễn đạt hợp lệ. Dùng ví dụ đối chiếu có nghĩa và register tương ứng.
- **Rubric.** Chạy đáp án đúng, sai gần, sai spacing, NFC/NFD và biến thể hợp lệ. Kiểm mức trợ giúp, first attempt, novelty, card key và replay trước/sau reload. Thu hẹp scope khi đáp án mở hoặc không xác minh được âm thanh/ink.
- **Tiên quyết.** Chạy bằng hồ sơ mới, hồ sơ có nửa đường và hồ sơ đã ôn. Soát cả từ mới, cấu trúc mới, loại input và mức sản xuất yêu cầu. Task mở có thể dùng như mission tự chọn khi chưa có rubric.
- **Quyền và delivery.** Kiểm nguồn mỗi tài sản và quyền đưa vào sản phẩm, bản thử và provider. Kiểm cả ghim draft, tuyến không có cloud, local-only, từ chối recognition thấp và hành vi sau đổi topic. [Sổ quyền](SEED_CONTENT_RIGHTS_REGISTRY.md)
- **Hồ sơ duyệt.** Để lại người duyệt có chuyên môn, ngày, version content/rubric, kết quả mỗi mục và quyết định final. Tự động hóa và đối chiếu tài liệu nguồn là bằng chứng hỗ trợ duyệt.
