# SEED — Scientific Research Context v1.0

**Ngày tổng hợp:** 30/11/2026 · **Đối tượng sản phẩm:** người Việt học tiếng Hàn, từ số 0 đến nâng cao.  
**Mục đích:** context nghiên cứu để đội sản phẩm và Codex audit, thiết kế, triển khai và đánh giá SEED. Đây là tổng hợp có chọn lọc, không phải systematic review đầy đủ, không phải bản sao toàn văn các bài báo và không phải bằng chứng SEED đã có hiệu quả thực nghiệm.

## 0. Cách sử dụng tài liệu

- Mỗi nguồn có mã nghiên cứu ổn định, đường dẫn gốc, loại bằng chứng, kết quả liên quan, giới hạn và đề xuất ứng dụng riêng. `Full-text` = đã truy cập bản PDF/toàn văn và kiểm tra các phần liên quan; không có nghĩa đã đọc mọi dòng/phụ lục. `Abstract` = chỉ kiểm tra tóm tắt/trang metadata hoặc trích đoạn công khai; cần đọc toàn văn trước khi đưa ra kết luận chi tiết. `Technical resource` = tài liệu kỹ thuật/dataset, không phải bằng chứng hiệu quả giáo dục.
- P0: ảnh hưởng trực tiếp tới chất lượng dạy hoặc tính đúng đắn; P1: mở rộng sau khi core được kiểm chứng; P2: thử nghiệm nghiên cứu dài hạn. Ưu tiên là đề xuất sản phẩm, không phải xếp hạng của tác giả bài báo.
- Các số liệu hiệu ứng không phải phần trăm tăng điểm, không được cộng các effect size hoặc dùng chúng để dự báo trực tiếp hiệu quả SEED.
- Không dùng số liệu của một nghiên cứu về tiếng Anh, toán, vật lý hay chữ Ả Rập như bằng chứng trực tiếp cho tiếng Hàn của người Việt. Không tự suy ra causal effect từ nghiên cứu quan sát.
- Không coi API trả kết quả, nhận dạng đúng một mẫu, unit test PASS hoặc điểm do LLM tự sinh là bằng chứng học tập.
- Tất cả phần “SEED” và “Kiểm chứng” bên dưới là đề xuất thiết kế/đánh giá của bản tổng hợp, trừ khi ghi rõ là phương pháp của nghiên cứu.

## 1. Product context và vấn đề cần giải quyết

SEED được mô tả là pnpm monorepo, TypeScript, Expo/React Native Web, Zod, schema và learning-engine dùng chung; có BKT, Elo-IRT, ZPDES, FSRS. Chưa audit source code hiện tại. Wonder Board là canvas viết tay tự do, nền be, AI quan sát và vẽ cloud/mũi tên; giữ nguyên nét người dùng. Các lỗi thực tế đã báo cáo: nhầm ký tự Hangul, bỏ batchim, lặp kết quả giữa các vùng, khoanh quá nhiều, sai thuật ngữ, chồng lấn. SEED Talk mong muốn hội thoại native audio liên tục, tiếng Việt hỗ trợ và tiếng Hàn mục tiêu, dùng Gemini Live tạm thời và DeepSeek hỗ trợ sư phạm; không ép qua chat văn bản, không bịa điểm phát âm. Review và lộ trình dùng hồ sơ học tập chung. Các trạng thái provider, port và tên file cần xác minh tại repo, không suy diễn từ mô tả.

**Đích:** người học nhớ và vận dụng độc lập sau khi không còn AI hỗ trợ, chứ không chỉ hoàn thành nhiều bài với AI.

## 2. Bằng chứng học tập và trí nhớ

### R01 — Dunlosky et al. (2013), Improving Students’ Learning With Effective Learning Techniques
- Nguồn: https://doi.org/10.1177/1529100612453266 ; https://www.psychologicalscience.org/publications/journals/pspi/learning-techniques.html
- Phạm vi: tổng quan 10 kỹ thuật; abstract/tóm tắt học thuật.
- Kết quả: practice testing và distributed practice được xếp mức hữu ích cao; self-explanation và interleaving phụ thuộc điều kiện hơn. Không nên lấy đọc lại/tô màu làm trọng tâm ghi nhớ.
- SEED P0: bài học luôn có cơ hội tự nhớ trước đáp án; kết hợp review rải thời gian. Với người mới hoàn toàn, cung cấp kiến thức mẫu trước khi yêu cầu truy xuất.
- Kiểm chứng: kiểm tra không trợ giúp sau 7/28 ngày; đối chiếu cùng nội dung và thời gian học.

### R02 — Roediger & Karpicke (2006), Test-Enhanced Learning
- Nguồn: https://doi.org/10.1111/j.1467-9280.2006.01693.x ; https://pubmed.ncbi.nlm.nih.gov/16507066/
- Phạm vi: thực nghiệm trí nhớ, abstract.
- Kết quả: thực hành truy xuất có lợi cho lưu giữ dài hạn so với chỉ học lại; hiệu suất tức thời và lưu giữ lâu dài có thể khác nhau.
- SEED P0: thẻ ôn từ vựng, Wonder Board viết từ trí nhớ, Talk nói lại ý không nhìn mẫu. Ghi nhận lần thử đầu tiên riêng với lần thử có gợi ý.
- Giới hạn: không phải thử nghiệm trực tiếp về Hangul; không bảo đảm mọi nhiệm vụ truy xuất đều hữu ích như nhau.

### R03 — Karpicke & Roediger (2008), The Critical Importance of Retrieval for Learning
- Nguồn: https://doi.org/10.1126/science.1152408
- Phạm vi: thực nghiệm từ vựng ngoại ngữ, abstract.
- Kết quả: tiếp tục truy xuất sau khi đã trả lời đúng có giá trị đối với ghi nhớ dài hạn; việc chỉ học lại không thay thế được truy xuất.
- SEED P0: không cho một lần trả lời đúng đồng nghĩa hoàn thành vĩnh viễn. Sau lần thành công, lên lịch tái truy xuất và bài tập khác dạng.
- Kiểm chứng: recall không có lựa chọn, delayed recall, phân biệt nhận ra và tự tạo câu.

### R04 — Kim & Webb (2022), The Effects of Spaced Practice on Second Language Learning: A Meta-Analysis
- Nguồn: https://doi.org/10.1111/lang.12479 ; https://www.academia.edu/121042912/The_Effects_of_Spaced_Practice_on_Second_Language_Learning_A_Meta_Analysis
- Phạm vi: 37 nghiên cứu, 48 thí nghiệm, 98 effect sizes, N=3.411; đã kiểm tra phần tóm tắt và accessible summary; bản publisher bị 403.
- Kết quả: học rải thời gian tốt hơn học dồn; g=0,58 tức thời và g=0,80 sau trì hoãn từ một ngày trong tổng hợp được truy cập. Khoảng cách dài hơn có lợi cho lưu giữ dài hạn; không có khác biệt rõ giữa lịch khoảng cách đều và tăng dần trong tổng hợp này.
- SEED P0: tái sử dụng FSRS; schedule theo từng đối tượng nhớ/skill; giới hạn số mục mới để không làm ngập backlog.
- Giới hạn: không chứng minh một lịch FSRS cụ thể là tối ưu cho mọi kỹ năng; không áp lịch cứng 1–3–7 ngày cho tất cả.

### R05 — Pan & Rickard (2018), Transfer of Test-Enhanced Learning: Meta-Analytic Review and Synthesis
- Nguồn: https://pubmed.ncbi.nlm.nih.gov/29733621/ ; https://sc-pan.github.io/pdf/PR_2018.pdf
- Phạm vi: meta-analysis, abstract và PDF được tìm thấy.
- Kết quả: chuyển giao qua truy xuất có điều kiện; phụ thuộc tương thích giữa cách luyện và cách kiểm tra, mức độ elaboration, hiệu suất ban đầu.
- SEED P0: kiểm tra transfer bằng câu/từ/tình huống chưa gặp; tách `recognition`, `recall`, `production`, `transfer` thành evidence khác nhau. Viết đúng không tự động chứng minh nói đúng.

### R06 — Settles & Meeder (2016), A Trainable Spaced Repetition Model for Language Learning
- Nguồn: https://aclanthology.org/P16-1174/ ; https://burrsettles.com/pub/settles.acl16.pdf
- Phạm vi: full-text, mô hình dự đoán nhớ từ log Duolingo.
- Kết quả: Half-Life Regression (HLR) học bán rã trí nhớ từ đặc trưng; tác giả báo cáo giảm lỗi dự báo hơn 45% so với một số baseline. Đây là chất lượng dự báo, không phải tăng 45% năng lực ngoại ngữ.
- SEED P1: baseline offline để so sánh FSRS. Mô hình HLR: p=2^(-Δ/h), h=2^(θ·x); đơn vị Δ và h nhất quán. Không chuyển production sang HLR nếu chưa có dữ liệu.
- Kiểm chứng: temporal holdout, log loss/Brier score, calibration, recall thực tế và workload.

### R07 — Ye, Su & Cao (2022), A Stochastic Shortest Path Algorithm for Optimizing Spaced Repetition Scheduling
- Nguồn: https://doi.org/10.1145/3534678.3539081 ; https://dblp.org/rec/conf/kdd/YeSC22.html
- Phạm vi: bài KDD, metadata. Nguồn tiếp nối: https://ieeexplore.ieee.org/abstract/document/10059206/ (trích đoạn).
- Kết quả: hướng tối ưu lịch ôn dưới mô hình động lực trí nhớ, dựa trên bài toán quyết định ngẫu nhiên. Chưa trích xuất chi tiết hàm mục tiêu/tham số từ toàn văn KDD.
- SEED P0: đối chiếu phiên bản FSRS hiện tại với đặc tả và test vectors chính thức; không tự ghép công thức từ nhiều phiên bản. Tối ưu ghi nhớ đồng thời đo khối lượng ôn.
- Technical companion T01: https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm (đặc tả thuật toán, không phải RCT giáo dục). Xác minh đúng version, difficulty, stability, retrievability, rating mapping và time units.

### R08 — Brunmair & Richter (2019), Similarity Matters: A Meta-Analysis of Interleaved Learning and Its Moderators
- Nguồn: https://pubmed.ncbi.nlm.nih.gov/31556629/
- Phạm vi: meta-analysis, abstract.
- Kết quả: lợi ích của luyện xen kẽ thay đổi theo loại học liệu và độ tương tự giữa các nhóm; không phải mọi loại từ đều hưởng lợi.
- SEED P1: thử luyện tương phản 아/어, 가/거, 은/는 với 이/가 bằng bài tập so sánh xen kẽ sau khi học cơ bản; không trộn tùy tiện mọi concept mới.
- Kiểm chứng: so sánh blocked vs interleaved ở các cặp mục tiêu, test trì hoãn và confusion matrix.

### R09 — Webb (2007), The Effects of Repetition on Vocabulary Knowledge
- Nguồn: https://doi.org/10.1093/applin/aml048
- Phạm vi: thực nghiệm 121 người Nhật học Anh, so sánh 1/3/7/10 lượt gặp, abstract.
- Kết quả: nghiên cứu kiểm tra nhiều mặt của tri thức từ vựng theo số lần tiếp xúc; không cho phép suy ra đúng 10 lần là đủ cho mọi từ hay mọi người.
- SEED P1: lưu encounter count, form, meaning, grammatical use, collocation, productive/receptive knowledge riêng. Tạo gặp lại từ trong ngữ cảnh khác, không chỉ tăng bộ đếm.

## 3. Adaptive engine và intelligent tutoring

### R10 — Corbett & Anderson (1995, volume 4), Knowledge Tracing: Modeling the Acquisition of Procedural Knowledge
- Nguồn: https://doi.org/10.1007/BF01099821 ; https://perso.liris.cnrs.fr/pierre-antoine.champin/2014/m2iade-ia2/_static/893CorbettAnderson1995.pdf
- Phạm vi: full-text; hệ thống gia sư lập trình, không phải học ngoại ngữ.
- Kết quả: ước lượng trạng thái biết/chưa biết của từng quy tắc qua chuỗi quan sát, sử dụng prior, learning transition, guess, slip.
- SEED P0: BKT theo concept có mapping và loại kỹ năng rõ, chỉ update khi evidence đáng tin. Công thức cơ bản: p(correct)=p(known)(1-slip)+(1-p(known))guess. Sau correct: posterior=p(known)(1-slip)/p(correct); sau incorrect: posterior=p(known)slip/[1-p(correct)]. Sau đó cập nhật học: p_next=posterior+(1-posterior)learn. Đây là baseline BKT không quên; không khẳng định repo đang dùng đúng biến thể này.
- Kiểm chứng: likelihood/calibration, split theo người và thời gian, chống double count. Không update âm từ OCR/STT uncertain; aided success không được gán như unaided success. Guess/slip cần hiệu chỉnh, không dùng để che toàn bộ lỗi nhận dạng.

### R11 — Pelánek et al. (2017), Elo-based Learner Modeling for the Adaptive Practice of Facts
- Nguồn: https://www.fi.muni.cz/~xpelanek/publications/umuai-adaptive-practice.pdf ; https://www.muni.cz/en/research/publications/1359654
- Phạm vi: full-text; case study thực hành địa lý.
- Kết quả: các biến thể Elo dùng để ước lượng năng lực, độ khó và mô hình lựa chọn câu hỏi trong hệ thống online.
- SEED P0: baseline xác suất thành công p=logistic(ability−difficulty) trên thang tham số phù hợp; update theo residual (observed−predicted) và learning rate. Không trộn thang Elo 400 với logit nếu chưa đổi đơn vị. Tách skill và item difficulty, đánh dấu cold start.
- Kiểm chứng: predictive calibration, performance theo proficiency, item exposure. Elo không tự động đồng nghĩa với IRT đã được fit/validate; tránh cập nhật kép cùng evidence với BKT như hai nguồn độc lập.

### R12 — Clément, Roy, Oudeyer & Lopes (2015), Multi-Armed Bandits for Intelligent Tutoring Systems
- Nguồn: https://arxiv.org/abs/1310.3174 ; https://jedm.educationaldatamining.org/index.php/JEDM/article/view/JEDM111/0
- Phạm vi: abstract; trang journal mở bị timeout.
- Kết quả: ZPDES và RiARiT dùng tiến bộ học tập ước lượng và cân bằng exploration/exploitation; RiARiT sử dụng thêm thông tin độ khó.
- SEED P1: lựa chọn hoạt động phù hợp trong tập ứng viên đạt prerequisites; ưu tiên learning progress thay vì reward là thời gian dùng app. Không ép nhảy modality khi người dùng đang free speech.
- Kiểm chứng: offline replay, shadow mode, sau đó thử nghiệm; log eligible actions, propensities khi có, reward definition, policy version. Không tuyên bố ZPDES đã chứng minh chọn Wonder Board/Talk tốt hơn.

### R13 — Kulik & Fletcher (2016), Effectiveness of Intelligent Tutoring Systems: A Meta-Analytic Review
- Nguồn: https://doi.org/10.3102/0034654315581420 ; https://eric.ed.gov/?id=EJ1090502
- Phạm vi: meta-analysis 50 đánh giá đối chứng; abstract/tóm tắt.
- Kết quả: median effect 0,66 SD; kết quả nhạy với nhóm so sánh, chất lượng implementation và loại bài đánh giá.
- SEED P0: ưu tiên tutor có curriculum, mục tiêu, feedback và learner model được kiểm chứng. Không quảng cáo SEED đạt effect size này.

### R14 — Van de Pol, Volman & Beishuizen (2010), Scaffolding in Teacher–Student Interaction: A Decade of Research
- Nguồn: https://doi.org/10.1007/s10648-010-9127-6
- Phạm vi: full-text; 66 bài, trong đó ít nghiên cứu hiệu quả; tổng quan khái niệm và đo lường.
- Kết quả: contingency, fading, transfer of responsibility là đặc điểm trọng tâm của scaffolding.
- SEED P0: một policy hỗ trợ dùng chung Learn/Talk/Board: xác định khó khăn → gợi ý vừa đủ → tăng hỗ trợ khi cần → giảm hỗ trợ khi độc lập → kiểm tra lại. Người học mới không bắt buộc tự mò nếu chưa có tri thức nền.
- Kiểm chứng: hint dependency, independent production, số lần tự sửa, hiệu quả sau khi rút hỗ trợ. Không dùng một thang hint cố định cho mọi tình huống.

### R15 — Kestin et al. (2025), AI Tutoring Outperforms In-Class Active Learning
- Nguồn: https://doi.org/10.1038/s41598-025-97652-6 ; https://www.nature.com/articles/s41598-025-97652-6
- Phạm vi: RCT/crossover trong vật lý đại học, full-text.
- Kết quả: tutor AI được thiết kế có cấu trúc cho kết quả tích cực trong bối cảnh nghiên cứu; sử dụng nội dung và đáp án chuẩn được cung cấp sẵn. Không phải mọi chatbot đều hiệu quả, không phải nghiên cứu ngoại ngữ.
- SEED P1: curriculum content đã thẩm định, targeted prompts, giải thích ngắn, tương tác chủ động. LLM không được tự sinh đáp án chuẩn không kiểm chứng.

### R16 — Bastani et al. (2025), Generative AI Without Guardrails Can Harm Learning
- Nguồn: https://doi.org/10.1073/pnas.2422633122 ; https://scale.stanford.edu/publications/generative-ai-can-harm-learning
- Phạm vi: field experiment gần 1.000 học sinh toán; abstract/trích đoạn công khai; publisher bị 403.
- Kết quả: AI hỗ trợ có thể tăng hiệu suất khi đang dùng, nhưng thiết kế không có guardrails có thể làm giảm kết quả học độc lập; tutor có thiết kế bảo vệ quá trình học giảm rủi ro.
- SEED P0: tách hỗ trợ khỏi mastery; đánh giá không AI; không đưa ngay đáp án nếu người học đã có khả năng tự làm và muốn luyện. Không áp dụng kết quả toán học như hiệu ứng định lượng của SEED.

## 4. Second language acquisition và feedback

### R17 — Norris & Ortega (2000), Effectiveness of L2 Instruction
- Nguồn: https://doi.org/10.1111/0023-8333.00136
- Phạm vi: meta-analysis 49 mẫu nghiên cứu đủ dữ liệu; abstract.
- Kết quả: dạy có mục tiêu cho kết quả tích cực; explicit instruction hiệu quả hơn implicit trong tổng hợp này. Thước đo và đặc điểm nghiên cứu ảnh hưởng kết quả.
- SEED P0: kết hợp giải thích quy tắc ngắn với giao tiếp có mục tiêu; không chỉ trò chuyện tự do hoặc chỉ cung cấp ví dụ ngầm. Đánh giá bằng cả nhiệm vụ mới và bài kiểm tra có mục tiêu.

### R18 — Lyster & Ranta (1997), Corrective Feedback and Learner Uptake
- Nguồn: https://doi.org/10.1017/S0272263197001034
- Phạm vi: nghiên cứu quan sát 4 lớp immersion tiểu học, 18,3 giờ hội thoại; abstract.
- Kết quả: phân loại sáu dạng corrective feedback; recast được dùng nhiều nhưng ít tạo sửa lỗi do học sinh tự thực hiện trong bối cảnh đó. Uptake không đồng nghĩa acquisition.
- SEED P0: dùng sáu action: recast, explicit correction, clarification request, metalinguistic feedback, elicitation, repetition. Không hardcode thứ tự cứng; log response, repair và delayed transfer riêng.

### R19 — Lyster & Saito (2010), Oral Feedback in Classroom SLA: A Meta-Analysis
- Nguồn: https://doi.org/10.1017/S0272263109990520 ; https://kazuyasaito.net/SSLA2010.pdf
- Phạm vi: full-text; 15 nghiên cứu lớp học, N=827.
- Kết quả: corrective feedback có tác dụng đáng kể; nhóm prompts có lợi thế so với recasts trong tổng hợp. Không phải recast vô ích hoặc prompt luôn tốt nhất.
- SEED P0: trong free call, recast cho lỗi nhẹ nếu cần giữ nhịp; elicitation/metalinguistic khi người học có khả năng tự sửa; explicit khi chưa biết quy tắc. Tất cả cần recognition và linguistic evidence đủ tin.

### R20 — Optimal Timing of Treatment for Errors in Second Language Learning (2023)
- Nguồn: https://doi.org/10.3389/fpsyg.2023.1026174
- Phạm vi: full-text systematic review 20 nghiên cứu.
- Kết quả: nhiều nghiên cứu ủng hộ phản hồi ngay, một số không thấy khác biệt và có ngoại lệ ủng hộ phản hồi trì hoãn; định nghĩa delay, modality, outcome và thiết kế khác nhau.
- SEED P0: timing là biến riêng, không mặc định “càng nhanh càng tốt” hoặc “trì hoãn luôn tốt hơn”. Dùng `now_after_turn`, `later_in_conversation`, `after_task`, `session_review`; không sửa khi learner đang nói/viết chưa xong. Cho learner chỉnh preference.
- Kiểm chứng: interruption rate, fluency, immediate repair, delayed learning, feedback recall; so sánh timing có đối chứng.

### R21 — Kang & Han (2015), The Efficacy of Written Corrective Feedback in Improving L2 Written Accuracy
- Nguồn: https://doi.org/10.1111/modl.12189
- Phạm vi: meta-analysis, abstract.
- Kết quả: tổng hợp bằng chứng ủng hộ cải thiện độ chính xác viết L2 bằng feedback; điều kiện, người học và loại đo lường quan trọng.
- SEED P0: giữ raw ink, khoanh đúng span, cho viết lại, rồi kiểm tra bằng câu khác. Không suy ra viết chính xác hơn nghĩa là nói trôi chảy hơn.

### R22 — Kim et al. (2022; online 2020), Task Repetition, Synchronous Written Corrective Feedback and the Learning of Korean Grammar
- Nguồn: https://doi.org/10.1177/1362168820912354 (publisher có liên kết correction; cần đọc trước khi dùng chi tiết).
- Phạm vi: abstract/trích đoạn, 54 người học tiếng Hàn, collaborative writing, pretest và hai posttests trong 10 tuần.
- Kết quả: task repetition cải thiện fluency viết; feedback đồng thời hỗ trợ accuracy trong task nhưng ảnh hưởng bất lợi tới fluency; không có lợi ích acquisition mục tiêu có ý nghĩa trong kết quả được tóm tắt trước đó, cần đối chiếu correction/toàn văn trước khi dùng claim này trong công bố.
- SEED P0: Wonder Board có chế độ chờ người dùng hoàn tất ý; feedback chọn lọc; retry và bài mới để phân biệt sửa bài hiện tại với học được quy tắc. Không tạo nhiều cloud trong lúc viết.

### R23 — Bibauw et al. (2022), Dialogue Systems for Language Learning: A Meta-Analysis
- Nguồn: https://hdl.handle.net/10125/73488 ; https://kulak.kuleuven.be/~u0006844/publications/2022%2C%20Bibauw_et_al%2C%20Dialogue_systems_meta-analysis%2C%20LL%26T.pdf
- Phạm vi: full-text; 17 nghiên cứu, 100 effect sizes; hệ thống hội thoại nói và/hoặc viết.
- Kết quả: d=0,58 cho phát triển L2; bằng chứng cho hội thoại có định hướng mục tiêu, focus on form, corrective feedback, và người học trình độ thấp.
- SEED P0: free speech vẫn là default, nhưng gia sư cần mục tiêu micro-learning linh hoạt, ví dụ trong câu chuyện đồ ăn, dẫn dắt dùng 을/를. Không ép vào kịch bản và không kết luận native voice ưu việt chỉ từ nghiên cứu này.

### R24 — Dialogue-Based CALL Systems for Second Language Speaking Development: A Three-Level Meta-Analysis (online 2025, issue 2026)
- Nguồn: https://doi.org/10.1017/S0958344025100268 ; https://www.cambridge.org/core/journals/recall/article/dialoguebased-computerassisted-language-learning-systems-for-second-language-speaking-development-a-threelevel-metaanalysis/31847710516602398819C5E594038E7B
- Phạm vi: full-text, 16 nghiên cứu, 89 effect sizes; g=0,61 (95% CI 0,34–0,89).
- Kết quả: hiệu quả trung bình đối với kỹ năng nói; bối cảnh/chất lượng nghiên cứu không đồng nhất. Có addendum cần đọc riêng trước khi tái phân tích: https://www.cambridge.org/core/journals/recall/article/dialoguebased-computerassisted-language-learning-systems-for-second-language-speaking-development-a-threelevel-metaanalysis-addendum/8E7C14174B9131434BAB44EE99CA7778 (lần truy cập này timeout).
- SEED P0: thiết kế cơ hội đối thoại có ý nghĩa, câu hỏi follow-up, feedback đa phương thức tùy chọn. Đánh giá bằng nói thật không AI, không chỉ conversation turns. Không suy ra Gemini Live có effect size này.

### R25 — Bryfonski & McKay (2019), TBLT Implementation and Evaluation: A Meta-Analysis
- Nguồn: https://doi.org/10.1177/1362168817744389
- Phạm vi: abstract; 52 nghiên cứu, d=0,93 trên nhiều learning outcomes.
- Kết quả: task-based language teaching cho kết quả tích cực; hiệu quả phụ thuộc chương trình, nhu cầu và điều kiện.
- SEED P1: mục tiêu giao tiếp thực, ví dụ đặt món theo ngân sách, đổi đồ uống; accept nhiều cách nói; nhiệm vụ kết thúc khi mục tiêu đạt, không đòi đúng duy nhất câu mẫu. Tái sử dụng cấu trúc trong tình huống mới.

### R26 — Montero Perez, Van Den Noortgate & Desmet (2013), Captioned Video for L2 Listening and Vocabulary Learning
- Nguồn: https://www.sciencedirect.com/science/article/pii/S0346251X13001012 ; https://kulak.kuleuven.be/~u0006844/publications/2013%2C%20monteroperez_vandennoortgate_desmet_system.pdf
- Phạm vi: meta-analysis, abstract và PDF được tìm thấy.
- Kết quả: captioned video có lợi với listening/vocabulary, tác động tùy loại kiểm tra. Không phải thử nghiệm caption của AI Live.
- SEED P1: nghe không chữ trước khi phù hợp; bật caption Hàn, dịch Việt theo nhu cầu; lần kiểm tra nghe độc lập không có caption. Người mới có thể cần chữ ngay; không cưỡng ép ẩn.

### R27 — Wiley & Rapp (2021), The Effects of Handwriting Experience on Literacy Learning
- Nguồn: https://doi.org/10.1177/0956797621993111
- Phạm vi: abstract; thực nghiệm 42 người trưởng thành, viết tay/gõ/quan sát khi học ký tự chữ Ả Rập; dữ liệu không công khai và không preregistered.
- Kết quả: nhóm viết tay học nhanh hơn và chuyển giao sang một số nhiệm vụ chưa luyện tốt hơn; tác giả báo cáo biểu diễn ký tự vận động và phi vận động.
- SEED P0: giữ canvas viết tay; thử bài nhìn mẫu → che mẫu → viết nhớ → nhận biết ký tự ở kiểu chữ khác → đọc/nói từ chứa ký tự.
- Giới hạn: không chứng minh cloud, Apple Pencil, Hangul hay AI correction có lợi hơn bàn phím. Cần kiểm thử trên người Việt học Hangul.

## 5. Korean–Vietnamese pronunciation và Sound Lab

### R28 — Hwang (2023), Perceptual Training on Korean Obstruents for Vietnamese Learners
- Nguồn: https://doi.org/10.13064/KSSS.2023.15.4.017 ; https://www.eksss.org/archive/view_article?pid=pss-15-4-17
- Phạm vi: full-text; 105 người Việt ở ba mức trình độ; luyện phân biệt phụ âm đầu với minimal pairs do người bản xứ ghi âm.
- Kết quả: nghiên cứu trực tiếp các khó khăn tri giác phụ âm đầu tiếng Hàn và khả năng cải thiện bằng perceptual training.
- SEED P0: Sound Lab tích hợp trong cuộc gọi; phân biệt phụ âm thường/căng/bật hơi, dùng recordings đã kiểm chứng của nhiều người nói; bài nghe trước khi nói lại, có đáp án ground truth và feedback.
- Giới hạn: không khái quát kết quả phụ âm đầu sang mọi nguyên âm/batchim; không coi mọi người Việt mắc cùng lỗi. Kiểm tra confusion từng cá nhân.

### R29 — 백조은 & 응웬 티 투 짱 (2025), Comparing Teaching Approaches to Korean Pronunciation for Vietnamese University Learners
- Nguồn: https://doi.org/10.21716/TKFL.78.5 ; https://www.kci.go.kr/kciportal/landing/article.kci?arti_id=ART003238216
- Phạm vi: abstract tiếng Hàn; mixed methods, 85 sinh viên Việt Nam.
- Kết quả: phonemic contrast approach hỗ trợ độ chính xác âm vị; contextualized practice hỗ trợ fluency, engagement, satisfaction và self-efficacy; tác giả đề xuất kết hợp.
- SEED P0: drill phân biệt âm ngắn trong cuộc gọi rồi quay về nhiệm vụ giao tiếp; theo dõi perception, production, fluency tách biệt. Không bắt learner luyện âm hàng loạt khi họ muốn trò chuyện.

### R30 — Choi & Ko (2023), Orthographic Influence on Resyllabification Errors by Vietnamese Learners of Korean
- Nguồn: https://doi.org/10.17250/khisli.40..202309.002 ; https://www.kci.go.kr/kciportal/landing/article.kci?arti_id=ART002999639
- Phạm vi: abstract, phân tích corpus 40 người Việt, đọc thành tiếng và nói tự phát.
- Kết quả: lỗi tái phân âm tiết/nối âm cao hơn trong đọc có chữ so với nói tự phát; tác giả giải thích bằng tương tác chữ viết và chuyển di từ L1.
- SEED P0: luyện nghe/nói connected speech cả có và không có Hangul; đối chiếu orthographic syllable với pronunciation, ví dụ 한국어 → cách phát âm chuẩn gần [한구거] (kiểm tra nguồn từ điển trước khi xuất bản nội dung). Không dạy romanization như chuẩn âm thanh.
- Giới hạn: corpus quan sát, không phải thử nghiệm ngẫu nhiên về hiệu quả ẩn chữ; áp dụng adaptive captions như giả thuyết cần test.

### R31 — High Variability Phonetic Training: A Meta-Analysis of L2 Perceptual Training Studies (2025)
- Nguồn: https://doi.org/10.1017/S0272263125100879 ; https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/high-variability-phonetic-training-hvpt-a-metaanalysis-of-l2-perceptual-training-studies/6ABB8C1F32D88D53EA8D05A4565E76F6
- Phạm vi: full-text, 79 nghiên cứu; g=0,92 pre/post, g=0,67 treatment/control; bằng chứng lưu giữ và một phần generalization.
- Kết quả: HVPT có ích cho tri giác L2; biến thiên theo task, target phones, người nói, thời gian và phương pháp đo.
- SEED P0: dùng audio nhiều người nói, nhiều từ/ngữ cảnh, đáp án xác định; giữ một số người nói và từ chưa gặp làm test. Không coi TTS đổi voice là HVPT đã được thẩm định.

### R32 — Does Perceptual High Variability Phonetic Training Improve L2 Speech Production? (2024)
- Nguồn: https://www.cambridge.org/core/journals/applied-psycholinguistics/article/does-perceptual-high-variability-phonetic-training-improve-l2-speech-production-a-metaanalysis-of-perceptionproduction-connection/E38D8F5CE65DC708137B0E95F97C6BC7
- Phạm vi: meta-analysis 31 nghiên cứu; abstract/trích đoạn.
- Kết quả: luyện tri giác có thể chuyển sang production nhưng mức độ và generalization có giới hạn.
- SEED P1: không tăng pronunciation mastery chỉ vì chọn đúng audio; cần learner tự nói với evidence âm thanh; test từ chưa luyện.

### R33 — Ngo, Chen & Lai (2024), The Effectiveness of Automatic Speech Recognition in ESL/EFL Pronunciation: A Meta-Analysis
- Nguồn: https://doi.org/10.1017/S0958344023000113
- Phạm vi: meta-analysis về tiếng Anh; abstract/trích đoạn.
- Kết quả: bằng chứng cho việc dùng ASR trong luyện phát âm; không thiết lập ASR transcript là điểm phát âm chuẩn hay đủ cho tiếng Hàn.
- SEED P0: tách STT khỏi acoustic assessment; khi không có assessment đáng tin thì không chấm điểm. Dùng audio replay và nghe mẫu; xác minh với chuyên gia tiếng Hàn.

## 6. Technical research trực tiếp sửa các failure modes

### R34 — Yoon et al. (2023), Towards Standardizing Korean Grammatical Error Correction: Datasets and Annotation
- Nguồn: https://aclanthology.org/2023.acl-long.371/ ; https://aclanthology.org/2023.acl-long.371.pdf
- Phạm vi: ACL paper, abstract/trích đoạn; code/dataset có công bố mở, phải kiểm tra license từng thành phần.
- Đóng góp: Kor-Lang8, Kor-Native, Kor-Learner; KAGAS 14 loại lỗi; benchmark Korean GEC và baselines.
- SEED P0: offline benchmark DeepSeek/Gemini correction trên corpus; mapping error category tới concept graph và span, ưu tiên trợ từ, đuôi từ, spacing. Không dùng dataset làm exhaustive list lỗi, không gửi ground truth vào prompt. Dùng false positives trên câu đúng, precision/recall/F-score và human review.

### R35 — Enriching the Korean Learner Corpus for Grammatical Error Correction and Writing Assessment (2026)
- Nguồn: https://doi.org/10.1007/s10579-025-09882-9 ; https://kaist-mlplab.github.io/korean-learner-corpus/
- Phạm vi: full-text; KoLLA v2.0.
- Đóng góp: thêm phương án sửa thứ hai do người thực hiện và rubric đánh giá bài viết. Khắc phục giới hạn chỉ có một reference.
- SEED P0: chấp nhận nhiều câu sửa đúng, phân biệt lỗi và naturalness suggestion. Dùng hai reference khi benchmark và review các trường hợp còn tranh cãi. Không sử dụng tổng điểm essay như BKT mastery cho một trợ từ.

### R36 — Chang & Kim (2024), Development of Preprocessing Algorithm for Recognition of Online Korean Handwriting Letters
- Nguồn: https://doi.org/10.5391/JKIIS.2024.34.4.316 ; https://www.kci.go.kr/kciportal/ci/sereArticleSearch/ciSereArtiView.kci?sereArticleSearchBean.artiId=ART003107957
- Phạm vi: abstract/trích đoạn; toàn văn chưa truy cập được.
- Đóng góp: tiền xử lý online ink để tìm ứng viên phụ âm/nguyên âm Hangul.
- SEED P0: nghiên cứu geometry-assisted verification từ stroke data thực; nhận dạng ảnh full region và giữ stroke anchors; phân biệt hướng nhánh không phải hướng chuyển động bút, không mirror, không bỏ nét rời/batchim. Không dùng prototype hardcode làm recognizer duy nhất. Kiểm tra CER, stroke coverage, symbol confusion và false correction trên writer-held-out samples.
- Technical resources T02/T03: AI Hub dữ liệu OCR chữ Hàn https://www.aihub.or.kr/aihubdata/data/view.do?aihubDataSe=data&currMenu=11&dataSetSn=91&topMenu= ; ảnh viết tay tài liệu có bbox https://aihub.or.kr/aihubdata/data/view.do?aihubDataSe=realm&currMenu=&dataSetSn=605&topMenu= . Đây là ảnh OCR, không mặc định có tọa độ bút/thời gian. T04: https://huggingface.co/datasets/jbaudanza/korean-handwriting-strokes (dataset stroke CC BY-SA 4.0 theo README; kiểm tra nguồn, writer diversity, license và nghĩa vụ share-alike; không coi là corpus giáo dục đã validate).

### R37 — KsponSpeech: Korean Spontaneous Speech Corpus for Automatic Speech Recognition (2020)
- Nguồn: https://doi.org/10.3390/APP10196936 ; https://ksp.etri.re.kr/ksp/article/file/62525.pdf
- Phạm vi: abstract/trích đoạn PDF.
- Đóng góp: corpus lời nói tự phát với transcript chính tả/phát âm và nhãn disfluency (filler, repetition, fragments).
- SEED P0: giữ raw/final transcript và disfluency markers nếu có, không sửa câu giữa lúc người dùng đang ngập ngừng; đánh giá truncation và self-correction. Corpus không đại diện riêng người Việt học Hàn; kiểm tra quyền truy cập và dùng thêm learner data.

### R38 — Mispronunciation Detection and Diagnosis for Non-Native Korean Learners Using Iterative Pseudo-Label Refinement (2026)
- Nguồn: https://www.mdpi.com/2076-3417/16/5/2426
- Phạm vi: trích đoạn công khai; publisher trả 429 khi mở lại.
- Đóng góp: chỉ ra sự lệch giữa nhãn chính tả/chuẩn và phát âm thật trong learner corpus; nghiên cứu cải thiện pseudo-label bằng self-supervised learning. Test được mô tả 1.200 mẫu ở sáu nhóm L1, gồm Việt.
- SEED P1: nếu cần pronunciation engine riêng, benchmark mispronunciation detection/diagnosis với human phonetic annotation; đo lỗi theo L1, âm vị và quality. Không dùng pseudo-label làm ground truth hoặc tự tin chấm mọi phát âm từ transcript.

### R39 — Stivers et al. (2009), Universals and Cultural Variation in Turn-Taking in Conversation
- Nguồn: https://doi.org/10.1073/pnas.0903616106 ; https://pmc.ncbi.nlm.nih.gov/articles/PMC2705608/
- Phạm vi: nghiên cứu giao tiếp tự nhiên, abstract/trích đoạn.
- Đóng góp: turn-taking có những quy luật chung và biến thiên nhịp độ giữa ngôn ngữ/văn hóa.
- SEED P0: thiết kế xử lý lượt nói, interruption, silence, acknowledgment thích ứng; không dùng fixed timer 1 giây cho mọi learner. Đo end-of-turn false positives, lost leading audio, barge-in, perceived patience. Không lấy thời gian đáp lời người bản ngữ làm SLA bắt buộc cho người mới.

### R40 — Moshi: A Speech-Text Foundation Model for Real-Time Dialogue (2024)
- Nguồn: https://kyutai.org/assets/pdfs/Moshi.pdf
- Phạm vi: technical paper, abstract/trích đoạn.
- Đóng góp: kiến trúc thoại full-duplex; tác giả báo cáo latency lý thuyết 160 ms và thực tế 200 ms trong hệ thống của họ. Không phải latency Gemini hay SEED.
- SEED P0: tham chiếu kiến trúc audio-first, capture và playback song song, không phụ thuộc captions, stale audio cancellation, natural interruption. Không cần đổi Gemini sang Moshi chỉ vì paper này. Đo audio end-to-end thật trên browser.

## 7. Evidence-to-product matrix

| Capability | Evidence IDs | Decision | Acceptance / outcome |
|---|---|---|---|
| Retrieval-first + review | R01–R07 | Giữ FSRS, thêm unaided recall và delayed transfer | Recall không AI, calibration, review workload |
| Adaptive curriculum | R10–R14 | Audit BKT/Elo/ZPDES; không thêm model chồng chéo nếu chưa cần | Held-out log loss, mastery calibration, học được sau khi rút hỗ trợ |
| Tutoring guardrails | R14–R19 | Hints/recasts/explicit feedback theo intent; không ép bài kiểm tra | Corrective precision, tự sửa, delayed transfer |
| Feedback timing | R20–R22 | Phân tích nền, phản hồi chọn lọc sau lượt hoặc task | Fluency, interruption, accuracy, retention |
| Free native voice | R23–R25, R39–R40 | Gemini Live audio-first, mục tiêu giao tiếp ngầm linh hoạt | Hội thoại thật, không cần text, turn-taking, nói độc lập |
| Listening support | R26, R30 | Caption và dịch tùy chọn, giảm hỗ trợ dần | Comprehension có/không chữ |
| Wonder Board | R21–R22, R27, R34–R36 | Viết từ trí nhớ, verified correction, giữ ink, global layout | CER, false corrections, independent writing, không overlap |
| Vietnamese Korean phonetics | R28–R33, R38 | Sound Lab nhỏ tích hợp Talk; contrast + contextual practice | Confusion matrix, perception/production riêng, held-out speakers |
| Grammar benchmark | R34–R35 | Multi-reference GEC; phân biệt lỗi vs phong cách | Precision/recall, câu đúng không bị sửa, kiểm tra người thật |
| Voice reliability | R37–R40 | Faithful transcript, acoustic evidence, interruption | CER/WER, mispronunciation precision, latency p50/p95 |

## 8. Đề xuất kiến trúc triển khai (SEED synthesis, không phải thuật toán đã được bài báo xác nhận)

### 8.1. Một nguồn learning evidence dùng chung

`LearningEvidence` nên chứa eventId, learnerId, conceptId, skill, taskId, modality, timestamp, attemptId, source utterance/stroke revision, assessment type, observed outcome, assistance level, recognition reliability/unknown, linguistic/acoustic evidence provenance, item difficulty if known, provider/model version, policy version, consent scope. Không cần lưu raw audio/ink nếu event đã đủ mục đích và không có consent lưu. Không đưa secret vào record.

`Outcome`: independent_success | assisted_success | demonstration_repetition | confirmed_error | self_repair | uncertain | no_response | transfer_success. `uncertain` không phải incorrect. Một lần thử có thể sinh nhiều candidate feedback nhưng chỉ một evidence idempotent cho cùng concept/skill/outcome theo quy tắc rõ; không phát nhiều event từ provider trùng nhau.

BKT = ước lượng biết; Elo/IRT = dự đoán xác suất đúng theo độ khó; FSRS = lịch ôn cho đơn vị nhớ; ZPDES = chọn hoạt động trong eligible set. Các mô hình có thể dùng chung bằng chứng, nhưng không giả định output độc lập hoặc cộng chúng thành một điểm tùy ý. Không có dữ liệu thì đánh dấu cold start. Khả năng nghe/nói/đọc/viết không hoán đổi trực tiếp.

### 8.2. Pedagogical decision policy

1. Quan sát: raw ink/audio, intent, user preferences, current objective.
2. Kiểm tra chất lượng: recognition, linguistic correctness, spatial grounding (Board), acoustic reliability (Talk). Nếu thiếu evidence, clarify/wait hoặc phản hồi không kết luận.
3. Xác định loại nhiệm vụ: mới học, recall, practice, free conversation, question, transfer test. Nếu learner chưa biết, model/example trước; nếu luyện độc lập, cho thử trước.
4. Chọn action phù hợp từ allowlist: wait, continue, model, recast, prompt, explain, explicit correction, compare, retry, defer, schedule review. Tách feedback timing và assistance level. LLM đề xuất; policy deterministic kiểm tra eligibility và evidence, không tự cập nhật mastery.
5. Deliver: một giọng nói nhất quán trong Talk; một annotation cho mục tiêu độc lập trong Board, collision-safe; review không bị ngắt ngang nhiệm vụ.
6. Ghi nhận phản hồi học viên, tự sửa, có hỗ trợ hay không; cập nhật mô hình đúng scope; hẹn bài kiểm tra trì hoãn/transfer khi phù hợp.

### 8.3. Sáu kiểu feedback — ví dụ không hardcode

Khi learner định nói “Tôi uống cà phê” nhưng nói `저는 커피가 마셔요.` và nhận dạng đáng tin:

| Action | Ví dụ ứng xử |
|---|---|
| Recast | `아, 커피를 마셔요?` rồi hỏi tiếp loại cà phê |
| Explicit correction | Chỗ này dùng `커피를`, vì cà phê là đối tượng của hành động uống |
| Clarification request | Ý bạn là bạn uống cà phê phải không? |
| Metalinguistic | Cà phê là đối tượng, vậy trợ từ nào phù hợp? |
| Elicitation | `저는 커피… 마셔요.` thử tự điền |
| Repetition | Nhắc `커피가?` với nhấn nhẹ nếu người học hiểu tín hiệu |

Nếu learner tự sửa trong lượt, không phát correction đã lỗi thời. Nếu câu hợp lệ, gợi ý tự nhiên hơn là optional, không đánh dấu đỏ. Nếu không rõ người học định viết `아` hay `어`, không sửa một chữ hợp lệ thành chữ khác. Cùng concept lặp nhiều lần: nhận dạng từng occurrence độc lập, giảng quy tắc một lần khi phù hợp.

### 8.4. Cross-modal curriculum — một ví dụ

Concept: `을/를` chỉ đối tượng, từ `사과` (táo).
- Learn: giải thích ngắn, ví dụ có nghĩa.
- Wonder Board: viết câu theo ý, không nhìn mẫu; xác nhận perception trước khi chấm. Nếu sai, hint theo mức độ.
- Talk: tự nhiên hỏi người học ăn gì; không đưa nguyên câu đáp án. Nếu chưa đủ khả năng, scaffold.
- Review: scheduler lựa chọn item theo dữ liệu recall; thay câu hoặc modality theo mục tiêu, không coi mỗi lượt nhìn thấy từ là một lần recall đúng.
- Transfer: trong một ngữ cảnh mới không AI hỗ trợ, learner tự diễn đạt câu khác. Đánh giá độc lập.

Đây là giả thuyết kết hợp các bằng chứng, chưa được một nghiên cứu duy nhất xác nhận.

## 9. Roadmap và gate cho Codex

| Phase | Công việc | Gate |
|---|---|---|
| 0 | Audit repo, git status, schema, current provider, live failure cases, version FSRS | Không giả định subsystem đã hoạt động; baseline tests |
| 1 | Fix recognition/voice reliability và evidence contracts | Không false mastery từ uncertain; native voice thật, Board đọc đúng vùng; không giả PASS |
| 2 | Pedagogical policy, six feedback actions, scaffolding, timing | Đúng mục tiêu, câu đúng không bị sửa, hỗ trợ giảm dần |
| 3 | Audit adaptive engine và Review, add retrieval/transfer | Temporal holdout, no duplicate events, unaided tests |
| 4 | Sound Lab nhỏ, verified Korean grammar benchmark | Audio thật có quyền sử dụng, multi-reference, held-out tests |
| 5 | Cross-modal curriculum và learning memory | Bảo toàn board/profile, consent, independent evidence |
| 6 | Research analytics và thử nghiệm A/B | Pre-register, consent, đủ mẫu, không đo bằng engagement đơn thuần |

Chỉ chạy local theo workspace đang dùng. Không git push/deploy Vercel/production. Không xóa dữ liệu. Không tạo nhiều module hoặc abstraction nếu engine hiện tại đủ. Không gửi secret vào Codex chat, docs, logs hoặc public bundle. Không tải dataset lớn hay gọi API trả phí ngoài quyền/budget. Nếu thiếu corpus/credentials/permission, báo BLOCKED, không thay mock thành evidence thật.

## 10. Scientific evaluation protocol

**Engineering gates:** OCR CER, region-binding errors, Korean GEC precision/recall, correct-sentence false positive rate, recognition coverage, ASR CER/WER, acoustic mispronunciation detection precision/recall, audio dropout, premature interruption, context leakage, stale feedback, annotation collision, latency p50/p95. Đo theo cohort, device, language, noise và model version; không chỉ synthetic. Không tối ưu false correction bằng việc không sửa gì: cần recall và coverage cùng lúc.

**Learning gates:** pretest, immediate posttest, delayed posttest (ví dụ 7/28 ngày là lịch thử nghiệm đề xuất, không chuẩn bắt buộc), independent transfer, reading/writing/listening/speaking tách riêng; fluency, comprehensibility và accuracy với rubric rõ và người đánh giá tiếng Hàn độc lập. Ghi assisted performance riêng. Không dùng BKT estimate hay điểm do LLM tạo làm primary outcome duy nhất.

**Pilot:** nhóm người Việt trưởng thành mới học Hàn; chọn endpoint chính trước; power analysis dựa vào smallest meaningful effect và attrition; randomize nếu khả thi, cân bằng time-on-task, cùng curriculum, đánh giá viên không biết nhóm; báo effect size, CI, missing data, adverse outcomes. Các thí nghiệm tách feature: retrieval vs restudy; immediate vs post-task feedback; scaffolding vs direct answer; handwriting vs typing; HVPT vs matched control; live adaptive conversation vs active comparison. Không thử tất cả biến cùng lúc với mẫu quá nhỏ. Consent, quyền rút lui, retention và approval phù hợp trước khi nghiên cứu người thật.

**Tuyên bố sản phẩm:** có thể nói “được thiết kế dựa trên nghiên cứu về retrieval practice, spaced practice, corrective feedback...” với nguồn. Chưa thể nói “đã chứng minh học nhanh hơn X%” nếu không có nghiên cứu riêng.

## 11. Instruction handoff cho Codex

Đọc tài liệu này cùng code hiện tại. Tạo evidence registry dựa trên mã R01–R40 và T01–T04 (không hardcode nội dung người học); phân biệt source claim với product hypothesis. Đối với source `Abstract` hoặc paywall, đọc full text hợp pháp trước khi implement thuật toán/tái lập protocol chi tiết. Không bịa nội dung chưa đọc. Audit xem từng capability đã tồn tại, có đúng contract không, đang gọi provider nào, có test real-world không. Lập gap matrix rồi sửa P0 nhỏ nhất có thể kiểm chứng. Không thay provider/tải dataset/chi tiền khi chưa được phép. Tạo tests và report theo từng subsystem: PASS/PARTIAL/FAIL/BLOCKED/NOT_IMPLEMENTED. Mỗi PR/change (local, không push) phải có evidence ID, hypothesis, expected behavior, tests, known limitations. Tài liệu research không được trở thành prompt khổng lồ gửi vào Gemini mỗi lượt; runtime chỉ truy xuất strategy, concept và evidence liên quan. Không sửa toàn hệ thống trong một lần khi chưa có baseline.

## 12. Các khoảng trống còn lại

- Chưa phải systematic search có tiêu chí PRISMA, chưa kiểm tra tất cả full text/phụ lục, correction và cập nhật sau công bố; cần mở các bài bị chặn trước khi triển khai chi tiết.
- Chưa có corpus đủ đa dạng của chính SEED cho raw handwriting/learner speech hoặc đánh giá human teacher; quyền sử dụng dataset và giọng mẫu phải xác minh.
- Chưa có thử nghiệm nào trong bộ này trực tiếp kiểm chứng tổ hợp SEED + Gemini Live + DeepSeek + BKT/Elo/FSRS/ZPDES + Wonder Board. Các kết nối là giả thuyết thiết kế.
- Chưa audit source code, chưa đo latency/chi phí/chất lượng provider trên project. Không khẳng định tên model, native audio access hoặc triển khai hiện tại hoạt động.
- Nghiên cứu bổ sung nên tập trung vào Korean L2 pragmatic competence/honorifics, task repetition trong nói, anxiety và willingness to communicate, teacher-rated comprehensibility, online handwriting với novice writers, learner corpus của người Việt và đánh giá calibration của adaptive models. Chỉ bổ sung sau khi kiểm tra relevance và nguồn gốc.
