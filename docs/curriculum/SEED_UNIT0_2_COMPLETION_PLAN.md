# Kế hoạch hoàn thiện Unit 0–2

Các mẫu bổ sung ở trạng thái draft. Các bước dựa trên lộ trình có sẵn, phạm vi đối chiếu giáo trình và phân tách bằng chứng trong learning engine. [Ma trận độ phủ](SEED_CURRICULUM_COVERAGE_MATRIX.md) · [Gói duyệt](SEED_LINGUISTIC_REVIEW_PACK.md)

## Unit 0

- **Nguyên âm và phụ âm cơ bản.** Baseline đã có nhận dạng và các cặp nghe chọn lọc. Dạy vị trí theo khối, luyện ghép `ㄴ + ㅓ` → `너`, rồi đọc âm tiết mới như `머`. Chấm ghép cấu trúc và đọc mẫu mới bằng rubric khác nhau. Thử sản xuất chữ bằng IME trước khi mở chấm nét tự do.
- **Căng và bật hơi.** Baseline có tập con HVPT. Soạn draft theo các bộ `가/카/까`, `다/타/따`, `바/파/빠`. Cần người nói và exemplar mới đã có quyền để đo phân biệt. Giữ bài độc lập khi âm lượng và độ dài cân bằng. Phát âm nói cần tín hiệu âm học riêng.
- **Nguyên âm ghép, batchim và nối âm.** Xếp ghép `ㅗ + ㅏ` → `ㅘ` trước `과`. Dạy `강` và `갈` bằng vị trí batchim trước mẫu batchim kép `값` và nối âm `옷이`. Chấm chính tả theo chữ gốc và nghe theo âm thanh. Không suy ra nhận dạng morphology từ đọc theo mẫu.
- **Transfer đọc và viết.** Trình bày khối âm chưa luyện sau khi nắm vị trí phụ âm và nguyên âm. Dùng đoạn kích thích mới cho nhận dạng nghe. Đánh giá viết độc lập chỉ với ground truth, stroke alignment và ngưỡng abstain đã kiểm.
- **Sound Lab.** Draft stimulus list gồm ba bộ phụ âm và `아/어`, `오/우`. Phân tách listening perception, discrimination, sản xuất nói và đánh giá âm học. Pilot audio chờ stimulus được phép và đối chiếu giọng nói. [Nghiên cứu và evidence](../research/SEED_EVIDENCE_MATRIX.md)

## Unit 1

- **Chào, tên, quốc tịch, nghề.** Kế thừa các bài giao tiếp đã có, đi từ chào, tên đến quốc tịch và nghề. Thêm cặp hỏi đáp tự soạn `이름이 뭐예요?` và một câu trả lời dùng tên hư cấu. Chấm hoàn thành mục đích giao tiếp riêng với lựa chọn đuôi câu.
- **Chủ đề và đối chiếu.** Recall 은/는 sau phụ âm và nguyên âm đã có. Bài discourse draft đưa hai người làm hai việc khác nhau và cho người học chọn cách nêu mỗi chủ đề. Cần rubric cho vai trò ngữ dụng và dạng chấp nhận được trước khi chấm mở.
- **Khẳng định, phủ định, hội thoại cơ bản.** Hai bài exact form hiện có ở pilot. Nối với câu hỏi nhận diện khi người học đọc được chỉ định. Draft đối thoại gồm một lượt xác nhận nghề và một lượt đính chính. Soát lịch sự, tỉnh lược và cách nối trợ từ trước khi chấm ngoài câu mẫu.

## Unit 2

- **Nhận diện và hỏi tên.** Pilot `pilot-u2-classroom` giới thiệu sáu từ. `pilot-u2-object-question` thêm câu hỏi `이건 뭐예요?` rồi dùng vị trí khác cho recall và transfer.
- **Vị trí tương đối.** `pilot-u2-object-determiner` chuyển từ đại từ sang `이/그/저 + N` trong tình huống có người nói, người nghe và vật rõ.
- **Sở hữu và có/không có.** `pilot-u2-object-owner` dùng `N의 N`. `pilot-u2-room-inventory` dạy dạng khẳng định và phủ định `있어요/없어요` trước khi xét nơi chốn.
- **Mô tả phòng.** `pilot-u2-room-description` thêm `방에` sau bài kiểm kê. Hoạt động mở mô tả hai phòng dùng Board hoặc Talk, còn rubric exact form chỉ xét một câu đủ điều kiện.
- Mỗi bài mới dùng schema hiện có cho giới thiệu, luyện, gợi ý, retrieval, mission, transfer độc lập và Review theo skill. Cổng localhost và từng bài tiên quyết giới hạn quyền thử. Kiểm ngữ liệu trước khi công bố. [Manifest](../../content/curriculum-practice.json)
