# Phase 4.1 · Kiểm chứng Wonder Board

Ngày 02/12/2026, Asia/Bangkok. Các phép đo chạy với web export, profile Chrome biệt lập và gateway giả lập hoặc máy chủ loopback thiếu khóa provider. Chi phí API Phase 4.1 bằng 0.

## Build và hồi quy

- `pnpm typecheck`, `pnpm validate`, `pnpm export:web` và `git diff --check` qua. `pnpm test` qua **139/139** gồm 134 ca baseline và 5 ca đa ngôn ngữ mới.
- `verify-wonder-multilingual-browser.mjs` kiểm phiên bản lỗi trước sửa và UI sau sửa. Case chữ gõ dùng composer thật. Case nét viết có hai phạm vi riêng gồm hình học Hangul do CDP vẽ và transcript tiếng Anh fixture đặt trên nét tổng hợp.
- Wonder Board English, Hotfix, V3 liên tục và Contrastive đều qua. Các script giữ nhận dạng Latin/Hangul hiện có, cloud cũ, điểm đầu của nét đặt trên chữ SVG, queue animation, giảm chuyển động, pan/zoom và tránh va chạm. Contrastive chạy 9 frame và 28 tuyến kiểm với 0 collision đo được giữa tuyến và ink, cloud hoặc text.
- Talk browser qua các path demo, lifecycle mic/gateway giả lập, Curriculum Pilot, Sound Lab, Research Pilot và snapshot recovery. Learning Evidence qua các ca evidence, replay, due review và local-only hiện có. Đường Talk dùng kiến trúc Gemini Live đã có.
- `http://localhost:4173/` trả HTTP 200 và phục vụ bundle `index-250db56c15508d260dcb602f6891b95c.js`. [SEED local](http://localhost:4173/)

## Phạm vi WB01–WB28

- **WB01–WB04, WB09 và WB12.** Khoanh và giải thích **아** từ nét chuột. English regression giữ từ **cat** và câu đúng. Mục tiêu học Korean + nhận dạng Auto cho hai lỗi English trên hai span, giữ lại ghi chú **아** khi thêm vùng sau. [Trước sửa](evidence/phase4.1/before-typed-korean.png) · [Sau sửa](evidence/phase4.1/after-typed-korean-target.png)
- **WB05–WB08, WB10, WB11 và WB27.** Có fixture một câu Hàn cạnh ghi chú Việt, hai cách ghi cặp nghĩa, câu hỏi tiếng Việt về copula, code-switching, yêu cầu dịch và văn bản gõ nhiều dòng có khoảng trắng bất thường. Kết quả lưu span và vai trò riêng. Câu hỏi copula nhận giải thích theo đối tượng. Yêu cầu dịch qua intent riêng trong test provider. Ghi chú giữ phạm vi ngữ cảnh.
- **WB13–WB18.** Chrome kiểm sửa chữ trong lúc chờ mạng, xóa, undo/redo, phóng chữ, thay mode khi có request, bấm **Chấm ngay** trước lượt debounce và phản hồi 503. Mock trả action đúng nguồn ở revision mới để kiểm đường dương. Local-only theo cả mode nhận dạng, chấm tự động và chấm tay có 0 POST đến provider. Test Phase 1 giữ kiểm tra chặn provider đã cấu hình khi chưa có quyền.
- **WB19–WB20.** Hotfix và V3 giữ các mức 45%, 75%, 100%, 150%, 200%, typography, vẽ xuyên lớp annotation và các nét tiếp nối. English thực sự bắt đầu nét trên `tspan` và kiểm đủ nét trong **cat go**. Contrastive kiểm connector và deferred note.
- **WB21–WB26 và WB28.** Giữ phản hồi Hàn hợp lệ khi ngoài bài đang học, từ lặp có nguồn riêng, scribble và vùng chưa chắc chữ không nhận correction. Ink nguồn AI nằm ngoài recognizer. Evidence tiếng Anh không ghi mastery Hàn. Strict Korean hiển thị vùng bị loại và giữ nguyên văn bản. [Strict Korean](evidence/phase4.1/after-strict-korean.png) · [Fixture dạng nét viết](evidence/phase4.1/after-handwriting-shaped-fixture.png)

## Giới hạn xác minh

- **Recognition chữ người thật · BLOCKED.** 0 mẫu thật đủ quyền và ground truth độc lập. Câu tiếng Anh viết tay dài chưa được recognizer cục bộ đọc chắc chắn từ hình học fixture trần. Trusted transcript dùng để kiểm pipeline sau nhận dạng. Chất lượng Vision/HWR với nét thật vẫn cần kiểm.
- **DeepSeek live · NOT_VERIFIED.** Có runtime trace cấu hình, request/response và stale trong fixture. Tái lập typed đã xác nhận lỗi gating địa phương, với 0 request provider tại thời điểm tái lập. Phiên người dùng ban đầu và chất lượng provider live nằm ngoài phép đo này.
- **Learning Evidence và Cổng nghiên cứu.** Kết quả kỹ thuật chỉ xác nhận hành vi theo test. C2 và Gate B tiếp tục `BLOCKED`. Hiệu quả học tập chưa được đo.

[Nguyên nhân và triển khai](SEED_PHASE4_1_WONDER_MULTILINGUAL_REPORT.md) · [Trace và thao tác chẩn đoán](SEED_PHASE4_1_RUNTIME_DIAGNOSTICS.md)
