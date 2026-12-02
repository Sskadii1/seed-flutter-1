# Gói duyệt ngôn ngữ SEED Phase 4

Trạng thái `NEEDS_LINGUISTIC_REVIEW`. Gói này lấy ví dụ, phạm vi rubric, cue và đáp án từ manifest SEED. Đối chiếu máy kiểm cú pháp dữ liệu và exact form. Người duyệt có chuyên môn ghi nhận quyết định theo từng version và có thể đề nghị sửa prompt, mở đáp án hoặc giới hạn scope. [Manifest](../../content/curriculum-practice.json)

## Preview và hồ sơ duyệt

Mở [reviewer pilot cục bộ](http://127.0.0.1:4173/?reviewerPilot=1). Chọn practice, nhiệm vụ hoặc âm mẫu. Với practice, xem mục tiêu, tiên quyết, mẫu và thử đáp án. Nút xem đáp án mở cả gợi ý theo thứ tự, câu thử lại và câu transfer. Phiếu vấn đề lưu cục bộ với mã reviewer, scope, content version, rubric version, thời điểm và lý do. Kết luận duyệt độc lập cần danh tính và vai trò người duyệt, version từng mục, ngày, phạm vi, quyết định và tài liệu quyền nếu có.

- Kiểm chính tả, hình thái, cú pháp, ngữ nghĩa, discourse, register và độ tự nhiên của tiếng Hàn. Kiểm bản dịch, diễn giải tiếng Việt, từ đã giới thiệu và mốc tiên quyết. Ghi câu hợp lệ cần thêm vào tập đáp án, câu nên từ chối và lý do về scope. Đối chiếu cue, retry và transfer với kỹ năng được chấm.
- Duyệt theo phiên bản cho chính tả hoặc bản dịch, kể cả khi rubric giữ nguyên. Thay đổi tập đáp án, tiên quyết hay ý nghĩa của bài cần duyệt lại rubric và bài sử dụng lại ở Review hoặc checkpoint. Thay audio cần duyệt stimulus và nghe lại câu dùng tệp mới. Thay quyền nguồn cần xác minh quyền ở từng tài sản ảnh hưởng.
- Workflow nội dung đi qua `DRAFT`, `MACHINE_VALIDATED`, `NEEDS_LINGUISTIC_REVIEW`, `REVIEWED`, `APPROVED` và `PUBLISHED` khi đủ hồ sơ. Preview ghi vấn đề. Quyền xuất bản vẫn do provenance và hồ sơ duyệt điều khiển. Trạng thái `NEEDS_LINGUISTIC_REVIEW` áp dụng cho toàn bộ nội dung Phase 4.

## Các mục Phase 4 cần duyệt

- **Hangul.** Với initial series, kiểm ký tự ㄱ/ㅋ/ㄲ ở vị trí đầu và lời giải tiếng Việt. Với nguyên âm phức, kiểm bộ phận ㅘ/ㅝ và quy tắc ghép trong khối. Với batchim kép, đối chiếu thứ tự Jamo, chuẩn chính tả và chỗ giải thích quan hệ chữ–âm trong từ. Xem lại giới hạn bài chấm cấu trúc chữ.
- **Unit 1.** Kiểm câu hỏi và đáp về tên, lựa chọn dạng lịch sự, việc hỏi lại và đổi vai. Kiểm ví dụ đặt hai người cạnh nhau để đối chiếu và cách gợi ý 은/는 trong ngữ cảnh xác định. Đánh dấu các đáp án khác cũng phù hợp discourse.
- **Unit 2.** Kiểm glossary, ghi chú phòng và đáp án nhận diện vật. Đối chiếu câu có `에`, `의`, danh từ mới và câu hỏi theo vị trí. Cần xét mục tiêu đọc hiểu và độ chặt của tập đáp án exact form.
- **Sound Lab.** Nghe từng WAV và đánh dấu độ đúng target, khả năng phân biệt, chất lượng âm mẫu và tính phù hợp khi nghe ở cả tai nghe lẫn loa. So độc lập âm `어/오` và `으/우`. Xem IPA cùng ký tự, thang tốc độ, khoảng lặng và âm lượng. [Registry và scope](SEED_SOUND_LAB_ARCHITECTURE.md)
- **Nhiệm vụ.** Kiểm tiêu chí hiểu ý và register, vai người đối thoại, tình huống vị trí lớp học, lựa chọn xin trợ giúp và biến thể chưa thấy. Kiểm nhất quán khi chấp nhận tỉnh lược có ngữ cảnh, cách hỏi lại và trả lời vượt ví dụ. [Hai nhiệm vụ](SEED_COMMUNICATIVE_MISSIONS.md)

## Kiểm chính tả, hình thái và ngữ cảnh

- **학생이에요 / 의사예요** thường dùng khi nói là học sinh hoặc bác sĩ. 학생 có batchim, 의사 kết thúc bằng nguyên âm. 예요 là dạng rút gọn. Trong bài yêu cầu dạng rút gọn, `이에요` sau 간호사 không đạt yêu cầu của prompt. `학생예요` sai hình thái trong ngữ cảnh danh từ thông thường. Câu hỏi xác nhận có thể giữ đuôi câu và lên giọng khi nói. [Quy tắc của 국립국어원](https://www.korean.go.kr/front/onlineQna/onlineQnaView.do?mn_id=216&qna_seq=306323)
- **학생이 아니에요 / 의사가 아니에요** là phủ định danh tính. Trợ từ gắn vào danh từ và 아니에요 viết cách ra. Từ chối `학생가 아니에요`, `의사이 아니에요` và `아니예요` vì sai biến thể hoặc chính tả. `아녜요` là dạng rút gọn chuẩn và được chấp nhận trong bài. Lược chủ ngữ 저는 khi đối tượng rõ. Khi rubric yêu cầu giữ 이/가, việc lược trợ từ là ngoài phạm vi chấm. [Giải thích của 국립국어원](https://www.korean.go.kr/front/onlineQna/onlineQnaView.do?mn_id=216&pageIndex=1&qna_seq=304534)
- **이거는 책이에요 / 이건 책이에요** đều có thể nói khi chỉ vật gần người nói. Hai câu có cùng chức năng giao tiếp trong cảnh đó. Dạng điền đại từ yêu cầu `이거` và dạng hỏi hoặc trả lời cả cụm có thể dùng `이건`. `이거 책이에요` là câu với chủ đề lược trợ từ trong hội thoại phù hợp. Từ chối `이 거` khi chấm chính tả của đại từ và từ chối `그거` cho cảnh xác định vật gần người nói. Ngoài tình huống nhìn thấy, các đại từ chỉ định còn có cách dùng theo discourse. [Từ điển 국립국어원](https://krdict.korean.go.kr/vie/dicSearch/SearchView?ParaWordNo=71128&nation=vie)

## Luyện 이에요/예요

- **Mục tiêu và tiên quyết.** Hoàn thành vị ngữ danh từ lịch sự trong một câu giới thiệu. Bài trước `u1-l1`.
- **Ngữ pháp.** Danh từ có phụ âm cuối đi với 이에요, còn danh từ kết thúc bằng nguyên âm đi với 예요. Nối ngay sau danh từ. Câu hỏi có thể giữ hình thức và đổi ngữ điệu. 해요체, lịch sự thông dụng.
- **Ngữ liệu.** 학생이에요. Là học sinh. 의사예요. Là bác sĩ.
- **Luyện và Review.** Giới thiệu nghề nghiệp. Dùng đuôi rút gọn nếu có: 저는 간호사___. (간호사: điều dưỡng) Đáp án `예요`. 간호사 kết thúc bằng nguyên âm nên nối với 예요.
- **Thử lại khi rút gợi ý.** Điền phần còn thiếu: 제 동생은 선생님___. (동생: em) Đáp án `이에요`. 선생님 có phụ âm cuối ㅁ nên nối với 이에요.
- **Transfer giữ riêng.** Giới thiệu vai trò cho người mới. Điền phần còn thiếu: 이분은 반장___. (반장: lớp trưởng) Đáp án `이에요`. 반장 có phụ âm cuối ㅇ nên dùng 반장이에요.
- **Gợi ý.** Xem lại danh từ trước chỗ trống. Kiểm tra âm tiết cuối 사. Có phụ âm nằm ở dưới không? Danh từ có phụ âm cuối đi với 이에요; sau nguyên âm dùng 예요. So sánh 학생이에요 với 의사예요. Vì sao phần nối thay đổi?
- **Nguồn và khóa.** `ORIGINAL_SEED`, `seed-copula-draft-v1`, `seed-u1-copula-form-v1`, `u1-l3-ex1` và `pilot-u1-copula-transfer-class`. Review quay lại đúng concept × skill theo cùng task.
- **Duyệt.** Chờ người duyệt ghi version, ngày, phạm vi ngữ cảnh, chính tả, dịch, naturalness và kết luận.

## Luyện 이/가 아니에요

- **Mục tiêu và tiên quyết.** Phủ định danh tính hoặc nghề nghiệp trong một lượt thoại lịch sự. Bài trước `pilot-u1-copula`.
- **Ngữ pháp.** Dùng 이 sau phụ âm, 가 sau nguyên âm. Giữ nguyên 아니에요. Rubric này yêu cầu dạng có trợ từ. 아니에요 đứng cách danh từ có trợ từ. 해요체, lịch sự thông dụng.
- **Ngữ liệu.** 학생이 아니에요. Không phải là học sinh. 의사가 아니에요. Không phải là bác sĩ.
- **Luyện và Review.** Điền cả phần phủ định trong `저는 배우___` để đính chính nghề diễn viên. Đáp án `가 아니에요 / 가 아녜요`. 배우 không có phụ âm cuối. Viết cách 아니에요 khỏi danh từ kèm trợ từ.
- **Thử lại khi rút gợi ý.** Điền phần còn thiếu trong `제 동생은 직원___`. Đáp án `이 아니에요 / 이 아녜요`. 직원 kết thúc bằng ㄴ.
- **Transfer giữ riêng.** Đính chính rằng mình không phải sinh viên, dùng 대학생 và giữ trợ từ 이/가. Đáp án `저는 대학생이 아니에요 / 대학생이 아니에요 / 저는 대학생이 아녜요 / 대학생이 아녜요`. Có thể lược 저는 khi người nói đã rõ.
- **Gợi ý.** Xác định danh từ cần phủ định rồi xem lại âm cuối. Âm tiết 우 không có phụ âm cuối. Chọn trợ từ theo điều đó. Danh từ có phụ âm cuối nhận 이, danh từ kết thúc bằng nguyên âm nhận 가. Sau đó viết cách 아니에요. So sánh 학생이 아니에요 với 의사가 아니에요 để tìm phần thay đổi.
- **Nguồn và khóa.** `ORIGINAL_SEED`, `seed-negation-draft-v1`, `seed-u1-negation-form-v1`, `pilot-u1-negative-form` và `pilot-u1-negative-transfer`. Review quay lại đúng concept × skill theo cùng task.
- **Duyệt.** Chờ người duyệt ghi version, ngày, phạm vi ngữ cảnh, chính tả, dịch, naturalness và kết luận.

## Luyện chỉ đồ vật

- **Mục tiêu và tiên quyết.** Chỉ đồ vật theo khoảng cách và gọi tên nó trong lớp. Bài trước `pilot-u1-copula`.
- **Ngữ pháp.** Chọn theo vị trí tương đối trong ngữ cảnh bài. Câu ghi rõ người nói, người nghe và vị trí nhìn thấy. Ghép 이/그/저 với danh từ là cấu trúc riêng. Dạng rút gọn thường dùng trong lời nói.
- **Ngữ liệu.** 이거 의자예요. Cái này là ghế. 저거 책상이에요. Cái kia là bàn.
- **Luyện và Review.** Cây bút chì ở ngay cạnh bạn, người đang nói. Điền từ chỉ vật dạng rút gọn: ___ 연필이에요. Đáp án `이거`. Vật gần người nói nên dùng 이거.
- **Thử lại khi rút gợi ý.** Chiếc cặp gần người nghe và xa bạn. Điền từ chỉ vật dạng rút gọn: ___ 가방이에요. Đáp án `그거`. Vật gần người nghe trong ngữ cảnh này nên dùng 그거.
- **Transfer giữ riêng.** Đồng hồ ở góc xa cả hai người. Điền từ chỉ vật dạng rút gọn: ___ 시계예요. Đáp án `저거`. Vật ở xa cả người nói lẫn người nghe trong ngữ cảnh nhìn thấy được nên dùng 저거.
- **Gợi ý.** Xác định đồ vật ở gần ai. Cây bút ở phía người đang nói. 이거 chỉ vật gần người nói, 그거 gần người nghe, 저거 ở xa cả hai trong ba ngữ cảnh đang luyện. Đổi vị trí một quyển sách từ cạnh bạn sang cạnh bạn học. So sánh 이거 và 그거.
- **Nguồn và khóa.** `ORIGINAL_SEED`, `seed-classroom-draft-v1`, `seed-u2-pointing-v1`, `pilot-u2-classroom-object` và `pilot-u2-pointing-transfer-clock`. Review quay lại đúng concept × skill theo cùng task.
- **Duyệt.** Chờ người duyệt ghi version, ngày, phạm vi ngữ cảnh, chính tả, dịch, naturalness và kết luận.

## Bản nháp Unit 2 Phase 3

Các bài hỏi vật, từ chỉ định trước danh từ, sở hữu, có hoặc không có và mô tả phòng có dữ liệu practice và thẻ thử riêng. Người duyệt kiểm câu hỏi `뭐예요` và `무엇이에요`, điều kiện lược `의`, khác biệt giữa `에` và `에서`, và cách dùng chỉ định ngoài ngữ cảnh khoảng cách trước khi duyệt nhóm. [Kế hoạch Unit 0–2](SEED_UNIT0_2_COMPLETION_PLAN.md)

