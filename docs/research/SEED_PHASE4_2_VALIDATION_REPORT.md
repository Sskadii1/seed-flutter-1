# Phase 4.2 · Kiểm chứng và phạm vi bằng chứng

Ngày 02/12/2026, Asia/Bangkok. Chi phí API thực tế của lần chạy bằng 0. Cổng B vẫn `BLOCKED`.

## Kết quả định lượng theo nguồn

- **Chuột Chrome, đường nhập thực.** Hai biến thể Hi đều giữ 5/5 nét và 14/14 điểm mỗi mẫu trước và sau thay đổi. Trước sửa cả hai vùng abstain. Sau sửa **2/2 exact**, 0 ký tự lệch trên 4 ký tự và 0 từ lệch trên 2 từ, đầy đủ neo đến dấu chấm. Đây là phép tái lập có tọa độ do script vẽ. Ca `cat go` của English regression vẫn có cloud ổn định và đi qua SVG tspan.
- **Vector tổng hợp, đầu vào thô.** Gỡ `fixtureHintText` trước khi gọi recognizer. Latin 7/12 exact, coverage 8/12, span có neo trong 8 ca có đầu ra, CER edits 18/34 và WER edits 6/13. Hangul 2/11 exact, coverage 6/11, neo 6/6 trong tập có đầu ra, CER edits 11/13 và WER edits 9/11. Mixed 1/5 exact, coverage và neo 1/5, CER edits 73/77 và WER edits 20/22. CER/WER tính mỗi abstention như chuỗi rỗng. 0 correction sai trên các câu/chuỗi sạch trong tập đo. Mẫu vector này còn các lỗi đọc như `Hello → Ello`, `카/까 → 가` và abstain cho câu hỗn hợp dài. Kết quả neo cho biết nguồn stroke của output, không đo độ chính xác OCR.
- **Fixture semantics.** Hai lỗi English đúng span và `아` giữ feedback; số đích lỗi có cloud hoặc marker trong frame từ **1/2** thành **2/2**. Typed test và fixture transcript của Phase 4.1 kiểm pipeline sư phạm, hiển thị và privacy.
- **Vision contract.** Fixture kiểm quyền, path trả về, local đủ bằng chứng đi thẳng, mismatch verbatim, xung đột local/Vision, stale, timeout và giới hạn retry. Nhận dạng live chưa có phép đo. Browser local-only kiểm 0 POST nội dung tới route nhận dạng hoặc tutor.
- **Nét người thật và live.** 0 mẫu người thật đủ quyền và nhãn độc lập. CER, WER và coverage người thật ở trạng thái chưa xác minh. Không có Vision live result trong lần chạy này.

## Hồi quy

- `pnpm typecheck`, `pnpm validate`, `pnpm export:web` và `git diff --check` đều qua. `pnpm test` qua **143/143**, gồm 139 ca baseline và 4 ca về nhóm dấu nhỏ, nhiều tỷ lệ, ma trận vector thô và hợp đồng Vision.
- Browser Phase 4.2 qua cả hai origin của cổng 4173 với bundle `index-64a024a37cb512fa1e5a8cdcccf406ff.js`. English, Hotfix, V3, Contrastive và Multilingual đều qua. Contrastive ghi 9 frame desktop, 28 tuyến và 0 giao cắt đo được với ink, cloud và text. Hotfix giữ sàn 15 world units ở zoom 200%. [Trace browser](evidence/phase4.2/after-trace.json) · [Ảnh zoom 200%](evidence/phase4.2/after-zoom-200.png)
- Talk browser qua Talk, Curriculum Pilot, Sound Lab, xuất mẫu, Research Pilot và snapshot recovery. Evidence học tập tiếp tục dùng rubric hiện hành.
- Chẩn đoán có thời gian nhận dạng, thời gian suy luận cục bộ và khoảng từ nét cuối tới quyết định. Đo timing reveal trong script Hotfix/V3. Thời gian Vision thật và time-to-feedback trên thiết bị người viết còn chưa đo.

[Nhận dạng](SEED_PHASE4_2_HANDWRITING_REPORT.md) · [Vision](SEED_PHASE4_2_VISION_ARCHITECTURE.md) · [Bố cục](SEED_PHASE4_2_SPATIAL_FEEDBACK_REPORT.md)
