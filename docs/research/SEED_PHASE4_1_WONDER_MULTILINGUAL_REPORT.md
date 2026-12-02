# Phase 4.1 · Wonder Board đa ngôn ngữ

Ngày 02/12/2026, Asia/Bangkok. Nhánh `codex/sync-wonder-board`, HEAD `79cb393`. Baseline Phase 4 qua 134/134 test trước khi sửa. Lần làm việc giữ checkout và nội dung có sẵn.

## Nguyên nhân đã tái lập

Chrome cô lập mở bản web Phase 4. Fixture dùng ba nét chuột để vẽ **아**, đợi ghi chú xuất hiện, giữ mục tiêu học **Tiếng Hàn**, rồi nhập **I am agree and go to home.** qua nút **Gõ chữ**. Runtime Region B là `typed_vector`, ngôn ngữ `en`, nhận dạng `RECOGNIZED`, trạng thái nội dung `complete`. Nguồn chữ đã có sẵn trên vector dẫn. Trạng thái bảng là `WAITING_FOR_LEARNER` và hàng đợi feedback có 0 mục. Bấm **Chấm ngay** vẫn bỏ qua hai lỗi. Bộ đếm **(1)** trên giao diện cũ là số ghi chú đang mở. Fixture local-only đo 0 yêu cầu provider.

`targetLanguage` được dùng hai lần trong đường cũ. Recognition hạn chế phép thử hình học Latin khi mục tiêu là tiếng Hàn. Arbitration lại loại phân tích tiếng Anh nếu mục tiêu là tiếng Hàn, kể cả khi plain text đã nhận diện đúng. Case gõ đã xác nhận nguyên nhân ở lớp thứ hai. Case chữ tay có thể gặp lớp thứ nhất trước khi tới tutor. Tệp yêu cầu có mô tả ảnh và triệu chứng. Provenance Region B trong phiên người dùng chưa được xác minh. [Ảnh tái lập trước sửa](evidence/phase4.1/before-typed-korean.png) · [Chẩn đoán theo vùng](SEED_PHASE4_1_RUNTIME_DIAGNOSTICS.md)

## Bản sửa

- **Ngôn ngữ học, nhận dạng và giải thích.** Nút toolbar tiếp tục chọn mục tiêu học. Cài đặt có phạm vi **Tự động**, **Chỉ tiếng Hàn**, **Chỉ tiếng Anh** và **Chỉ tiếng Việt**. Bảng giữ chữ và thêm thông báo số vùng ngoài phạm vi. Phân loại theo vùng tách script, ứng viên ngôn ngữ và vai trò. Ưu tiên luyện tiếng Anh có thể hỗ trợ xếp hạng hai giả thuyết hình học cùng hợp lệ. Những token ngắn mơ hồ, số, biểu thức toán và nét chưa rõ được giữ đúng trạng thái căn cứ. Giải thích dùng tiếng Việt.
- **Nội dung gõ.** ID đối tượng, đoạn nguồn theo dòng, revision nội dung và offset ký tự bám đúng vector hiển thị. Một lần bấm **Đưa lên bảng** ghi cả văn bản đã nhập, kể cả văn bản dán nhiều dòng. Mất focus giữ bản nháp trong editor. Lasso chọn cả đối tượng để sửa, xóa hoặc đổi cỡ. Kéo đổi hình học, giữ khóa nội dung. Xóa và sửa rút ghi chú đã mất nguồn. Undo/redo nhóm các nét của cùng đối tượng. Dữ liệu legacy vào cùng renderer, trường metadata mới có hiệu lực với chữ nhập hoặc sửa bởi bản hiện tại.
- **Điều phối theo vùng.** Nội dung commit đi vào queue sớm. Bút tiếp tục dùng độ trễ theo cadence. OCR chạy tối đa ba vùng cùng lúc và có hạn phiên nhận dạng. Chữ gõ có thể hiện kết quả cục bộ trước khi Vision trả các vùng ink. Tutor mạng gửi mỗi vùng đủ điều kiện bằng một envelope gồm ID phiên/yêu cầu/vùng, revision và hash chẩn đoán. Đổi chữ, bảng, mode hoặc quyền vừa khiến phản hồi cũ mất hiệu lực vừa cho phép chạy revision kế tiếp. Lần chấm thủ công có đường qua giới hạn gợi ý tự động và dùng lại kết quả mạng còn khớp nguồn.
- **Sư phạm.** `am agree → agree` và `go to home → go home` bám hai span riêng, tạo thành **I agree and go home.** Quy tắc không đổi thì khi câu thiếu mốc thời gian. **아** giữ ID ghi chú và giải thích nó là khối gồm ㅇ câm ở vị trí đầu và nguyên âm ㅏ. Đoạn có dấu bằng và hai ngôn ngữ được xem như đối chiếu. Câu hỏi về 이에요 có giải thích cục bộ theo batchim. Yêu cầu dịch có intent riêng và dùng tutor nếu người dùng đã bật quyền. Code-switching và ghi chú không đi vào chấm lỗi mặc định. Đề xuất provider có vị trí xác minh đi dưới dạng gợi ý.

## Tệp của Phase 4.1

- App và adapter trong `apps/mobile/src/screens/WonderBoardScreen.tsx`, `apps/mobile/src/lib/wonderGateway.ts` và `api/wonder/health.mjs`.
- Contract và suy luận trong `packages/schema/src/wonder-board.ts`, `packages/learning-engine/src/wonder-language.ts`, `wonder-board.ts`, `wonder-perception.ts`, `wonder-tutor.ts`, `wonder-english.ts`, `wonder-hierarchy.ts` và `index.ts` thuộc learning engine.
- Test trong `packages/learning-engine/test/wonder-multilingual.test.ts`, lệnh package, `scripts/verify-wonder-multilingual-browser.mjs` và phần helper được tái dùng ở `scripts/verify-wonder-board-english.mjs`.

## Phạm vi xác minh

Gõ chữ đi qua UI thật. Ca handwriting-shaped dùng transcript fixture đã khai báo để kiểm chung ngôn ngữ, sư phạm và layout. Bỏ transcript khỏi nét tổng hợp của câu dài làm recognizer cục bộ trả không chắc chắn và dừng chấm. Đây là giới hạn nhận dạng còn lại. Mẫu chữ viết người thật đủ quyền và ground truth vẫn là 0. Gợi ý dịch cục bộ chưa bao phủ yêu cầu mở. Chế độ giải thích hiện là tiếng Việt. [Ảnh sau sửa](evidence/phase4.1/after-typed-korean-target.png) · [Ảnh fixture dạng nét viết](evidence/phase4.1/after-handwriting-shaped-fixture.png) · [Kiểm chứng](SEED_PHASE4_1_VALIDATION_REPORT.md)
