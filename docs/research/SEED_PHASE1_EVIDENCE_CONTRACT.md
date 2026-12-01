# SEED Phase 1 — Hợp đồng Learning Evidence

Phiên bản schema 1. Chính sách `seed-evidence-v1`, catalogue `seed-concepts-v1`. Snapshot đối chiếu Phase 0 `00145009576473c11a774b8e8e85bba18968181e`.

## Observation và receipt

`packages/schema/src/learning-evidence.ts` xác thực bằng Zod. Một observation mang learner scope, ID lần thử, nguồn và ID nguồn, revision, concept, skill, item/task nếu biết, assessment, tình trạng nhận dạng và xác minh đích, hỗ trợ, outcome, provenance, rubric/policy, thời điểm, consent và retention. `null` và `unknown` được giữ nguyên ở adapter. Một provider gửi transcript cuối lượt chưa đủ căn cứ để xác nhận lỗi phát âm hay thành thạo nói.

`learningReceiptKey` dùng `[learnerScope, source, sourceId, attemptId]`. Revision, outcome và confidence không tham gia nhận dạng lần thử. Một lần trả lời trong Learn được gắn ID từ khi mở lượt. Bản nháp bị chặn trước khi ghi. Duplicate của bản final trả receipt cũ, revision thấp hơn trả `superseded`, payload final khác trả `conflict`. Thời gian giao/thử lại không đổi fingerprint. Bản final cần hiệu chỉnh phải được xử lý bằng quy trình tái dựng riêng. Phase 1 không suy đoán một reverse update. Quan sát đến muộn có thể vào lịch sử, nhưng không quay ngược trạng thái mới hơn của model/card tương ứng.

`commitLearningObservation` ghi receipt và projections vào cùng một snapshot localStorage. Web Locks tuần tự hóa các đường ghi trong app trên trình duyệt hỗ trợ. Trong các môi trường còn lại, cơ chế tuần tự chỉ được kiểm chứng cho một phiên/tiến trình. Contract lưu metadata, không chứa thô ink, audio, transcript hay câu trả lời. Talk và Board giữ các dữ liệu sản phẩm hiện có theo namespace riêng. Metadata study chỉ thuộc phạm vi local learner. `session-only` dừng trước khi ghi.

## Eligibility

| Outcome | BKT | Elo-style | FSRS | Lịch sử và mục đích |
|---|---|---|---|---|
| EXPOSURE | — | — | — | Tiếp xúc, hỗ trợ lựa chọn nội dung sau |
| DEMONSTRATION_REPETITION | — | — | — | Luyện theo mẫu, engagement |
| ASSISTED_SUCCESS | — | — | — | Luyện có hỗ trợ, hint dependency |
| GUIDED_REPAIR | — | — | — | Sửa với gợi ý, engagement |
| SELF_CORRECTION | — | — | — | Tự sửa; chưa xác định thành công độc lập ở nhiệm vụ mới |
| COMPLETION_ONLY | — | — | — | Hoàn thành thao tác |
| RECOGNITION_UNCERTAIN | — | — | — | Chẩn đoán chất lượng nguồn |
| NO_RESPONSE | — | — | — | Đã thiếu một đáp án độc lập |
| INDEPENDENT_SUCCESS | Có với rubric, skill và target hợp lệ | Có với task xác định | Có với item, skill, rating và bài tạo đúng thẻ | Kết quả độc lập |
| INDEPENDENT_ERROR | Có với rubric, skill và target hợp lệ | Residual từ outcome 0 | Again khi là lần ôn/kiểm có item phù hợp | Kết quả độc lập |
| CONFIRMED_ERROR | Cùng điều kiện như lỗi độc lập | Chỉ task hợp lệ, dùng 0 | Again với task/item đủ điều kiện | Sai số ngẫu nhiên trong hội thoại không tự tạo review |
| TRANSFER_SUCCESS | Tạm thời chưa cấp credit ở Unit 0–1 | — | — | Cần task mới có rubric và thiết kế transfer trước khi bật |

Mỗi task chấm được có đúng một target chính. Ví dụ câu đồng thời chọn trợ từ và copula thuộc concept ghép `intro-identity`, kỹ năng `grammar-recognition`. Kết quả chung không được chia thành hai observation thành công riêng. Sửa đúng sau hint tạo một record guided repair riêng với phase ID ổn định. BKT lấy đúng/sai của lần thử độc lập. Rating FSRS do scheduler tiêu thụ, reward XP và completion được tính riêng.

| Điểm vào | Evidence khả dụng | Giới hạn triển khai |
|---|---|---|
| Learn và Review | Choice/typed/âm thanh đã phát có rubric xác định. Dạng có mẫu hoặc semantically open thuộc practice. | Đánh giá nghe chỉ khi TTS Hàn đã phát xong; phần audio lại là cue của chính task. Rubric giới thiệu chỉ chấm trong mẫu được hỗ trợ. |
| Wonder Board | Intent từ Board và region/snapshot kiểm riêng. Nguồn cho BKT phải là user-confirmed text gắn với vùng ink thật, một target từ vựng đã định và độc lập với mẫu. | Các event với broad KC hoặc sửa tự do chỉ vào lịch sử metadata. Bằng chứng handwriting thật chưa được xác minh. |
| SEED Talk | Explicit final transcript cho UI/commands và observation text có provenance. | Transcript thiếu xác minh âm học/đích. Không ghi FSRS hoặc Elo từ hội thoại tự do. Contract acoustic production được kiểm bằng fixture, chưa có luồng assessment audio được người dùng đồng ý ở Phase 1. |

### Catalogue, queue và scheduler

- Registry gồm 24 task thực tế, skill riêng, ID concept/item/task, prerequisites và quan hệ `PREREQUISITE`, `CONTRAST_WITH`, `RELATED_TO`, `TRANSFER_TARGET`. Alias chỉ áp dụng cho đích đã đối chiếu ngữ nghĩa. Bốn alias từ vựng Unit 0 giữ các khóa `w-namu`, `w-bada`, `w-uisa`, `w-hangugeo`. Các ID jamo và ví dụ âm vị còn lại được đăng ký riêng. Broad `kc_*`, generic phonology, marker phiên và thẻ không đủ đặc tả ở lại trạng thái chưa ghép bài.
- Review chọn theo `dueAt`, retrievability để phá hòa, rồi ID ổn định. Mỗi phiên tối đa 8 task và một thẻ mỗi task. Legacy review ghép thẻ hiện hữu, chỉ cập nhật đúng thẻ đã chọn. Nhãn pending phân biệt target không đủ dữ liệu với trùng task. Mục ngoài giới hạn nằm trong backlog.
- SEED Adaptive Ranker V1 giữ nền deterministic scoring, có candidate đã tiếp xúc kiến thức, prerequisite, intent, tối đa hai task với skill cold và metadata lý do. Logs giữ 100 quyết định gần nhất độc lập với receipts. Mức .85 là tham số thực nghiệm, với baseline có tài liệu. Ranker không làm exploration.
- Tham số FSRS `fsrs-4.5-default-17` được pin bằng vector và [revision 51dc973](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm/51dc97303485084f7fa247132089fc0fc5b03f84). `seed-fsrs-elapsed-time-v1` dùng elapsed 24 giờ từ epoch, không reset theo midnight, minimum interval ngày là 1, maximum 36.500 ngày. Again mở bước 10 phút khi mới học hoặc relearning. Hard trong bước giữ bước, Good/Easy chuyển qua lịch ngày. Positive same-day có `R=1` và không tăng S theo core 4.5. Với lát cắt cùng ngày khác timestamp, elapsed được giữ dạng phân số. Lapse cap theo S trước đó, sàn số học giới hạn trong S cũ. Stability legacy dương vẫn dùng nguyên cho đến lần ôn hợp lệ. Stage và XP là logic sản phẩm.

## Registry bằng chứng khoa học

| Chính sách | ID và loại bằng chứng | Phát hiện và giới hạn | Phạm vi kiểm chứng |
|---|---|---|---|
| `seed-bkt-no-forgetting-elo-logistic-v1` | R10, mô hình tutor lập trình; R11, Elo trong luyện địa lý | Bayes theo nhị phân rồi học transition. Logistic residual dự báo đúng theo item. Prior .25, tham số guess/slip/learning theo stage và thang Elo là mặc định cold-start chưa hiệu chỉnh. | Công thức, các projection nhị phân và scoped ratings có test. Calibration tiếng Hàn chưa đo. [R10](https://doi.org/10.1007/BF01099821), [R11](https://doi.org/10.1007/s11257-016-9185-7) |
| `seed-fsrs-elapsed-time-v1` | R04, meta-analysis L2; T01, đặc tả | Ôn có khoảng cách hỗ trợ recall. Core FSRS và lựa chọn step, threshold của SEED được ghi riêng. | 4 ratings và edge cases qua golden vectors. Workload/recall người học chưa đo. [R04](https://doi.org/10.1111/lang.12479), [T01](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm#fsrs-45) |
| `seed-evidence-v1` | R05, meta-analysis transfer; R14, review scaffolding; R16, RCT toán | Outcome có hỗ trợ, độc lập và chuyển giao có ý nghĩa riêng. Kết quả nguồn không ước lượng được hiệu quả SEED. | Fixture, receipt và quan sát browser. Transfer research và human data chưa đo. [R05](https://doi.org/10.1037/bul0000151), [R14](https://doi.org/10.1007/s10648-010-9127-6), [R16](https://www.pnas.org/doi/10.1073/pnas.2422633122) |
| `seed-adaptive-ranker-v1` | R12, bandit trong bài toán tiền tệ; S01, binary classification | Prerequisites và logging là nền thử nghiệm. .85 thuộc heuristic SEED. | Eligibility/cold-start fixture. Chưa có exploration và đánh giá người học. [R12](https://arxiv.org/abs/1310.3174), [S01](https://doi.org/10.1038/s41467-019-12552-4) |
| `seed-verified-production-v1` | R34–R38, GEC, OCR và MDD | Nhận dạng, language correctness, spatial binding và acoustic reliability cần đánh giá tách biệt. | Guard và fixture xác minh kỹ thuật. Dataset handwriting/speech thật chưa có trong validation. [R34](https://aclanthology.org/2023.acl-long.371/), [R38](https://www.mdpi.com/2076-3417/16/5/2426) |

Xem [ma trận Phase 0](SEED_EVIDENCE_MATRIX.md) và [báo cáo validation](SEED_PHASE1_VALIDATION_REPORT.md).
