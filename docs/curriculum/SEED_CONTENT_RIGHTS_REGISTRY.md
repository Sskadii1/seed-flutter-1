# Sổ nguồn và quyền học liệu

- **SB-1A và WB-1A · REFERENCE_ONLY.** Hai PDF e-book do người dùng cung cấp. Language Education Institute, Seoul National University và Seoul National University Press được nhận diện từ trang xuất bản. Phạm vi sử dụng là đối chiếu thư mục, cấu trúc và mục tiêu học. Ảnh render và tệp nguồn giữ cục bộ. [Ấn bản và mốc trang](SEED_CURRICULUM_REFERENCE_ANALYSIS.md)
- **`seed-phase2-baseline` · ORIGINAL_SEED · PUBLISHED.** Nội dung SEED của bài 은/는 đang có, nay khai báo qua manifest. Ngoại lệ tương thích gắn đúng task `u1-l1-ex2`, status, origin và quyền. Hồ sơ này xác nhận trạng thái đang giao nội dung, chưa ghi nhận phê duyệt ngôn ngữ độc lập.
- **`seed-phase2.5` · ORIGINAL_SEED · NEEDS_LINGUISTIC_REVIEW.** Gói `seed-curriculum-pilot-v1` áp dụng cho bài, từ vựng lớp học và checkpoint. Các practice `seed-copula-draft-v1`, `seed-negation-draft-v1`, `seed-classroom-draft-v1` có metadata riêng. Mỗi practice bao phủ đoạn intro, mẫu câu, cue, câu luyện, retry, transfer và mission tự biên theo mục tiêu. Route thử giới hạn ở loopback. Chưa có người duyệt độc lập. [Manifest](../../content/curriculum-practice.json)
- **Căn cứ ngôn ngữ.** Đối chiếu cách dùng 이에요/예요 và 아니에요 theo nguồn chính thức. Dùng quy tắc và dữ kiện ngôn ngữ để soạn câu mới. [국립국어원 về 이에요 và 아니에요](https://www.korean.go.kr/front/onlineQna/onlineQnaView.do?mn_id=216&pageIndex=1&qna_seq=306323)

- **`seed-phase4` · ORIGINAL_SEED · NEEDS_LINGUISTIC_REVIEW.** Sáu bài, hai mission và âm mẫu được tạo cho SEED. Âm mẫu WAV sinh cục bộ từ đơn vị âm vị bằng eSpeak NG, dùng cho pilot training. Registry giữ thông tin engine, scope, tình trạng âm và hash từng tệp. [Bài và rubric](../../content/curriculum-practice.json) · [Mission và audio](../../content/beginner-journey.json)

## Quyền theo trạng thái

- `ORIGINAL_SEED` cần ghi tác giả hoặc quy trình soạn, version, người chịu trách nhiệm duyệt. Bản soạn bằng công cụ hỗ trợ đi qua cùng checklist ngôn ngữ và rubric.
- `LICENSED` cần chứng từ đúng tài sản, thời hạn, phạm vi phân phối, lãnh thổ và điều khoản xử lý AI. `PUBLIC_DOMAIN` cần nguồn xác minh và phạm vi áp dụng.
- `REFERENCE_ONLY` dùng trong phân tích cục bộ. `RIGHTS_UNVERIFIED` chờ chứng từ. Hai trạng thái bị chặn ở cổng chọn content, kể cả trong pilot. Học liệu tham chiếu nằm ngoài app content, runtime prompt và production retrieval.
- Quyền phát hành áp dụng đến từng trang, ảnh, thoại, bài tập, đáp án, mã QR và audio. Dùng mô tả mục tiêu và dữ kiện ngôn ngữ trong repo. Tài liệu dự án cần nêu nguồn đúng vai trò tham chiếu. SEED tự biên học liệu của mình.
