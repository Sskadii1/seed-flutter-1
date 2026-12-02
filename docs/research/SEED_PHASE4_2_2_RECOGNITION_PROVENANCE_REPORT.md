# Phase 4.2.2 · Nguồn nhận dạng và fixture

## WB-INV-01 · Nét cong U trong ảnh zoom

Ảnh gốc [after-zoom-200.png](evidence/phase4.2/after-zoom-200.png) cho thấy nét U, nhãn `아 [a]`, cloud xanh cắt cạnh phải và lỗi 학생예요 ở dưới. Hình học và ba nội dung khớp setup `injectMixedLanguageAnnotations` trong [verify-wonder-board-hotfix.mjs](../../scripts/verify-wonder-board-hotfix.mjs), frame `05_zoom_200.png`. Với box `(70,45)–(165,118)`, ba điểm trước transform là `(78,63)`, `(117.5,103)` và `(157,71)`. Script tạo stroke `mix_st_{revision}_{index}`, gắn annotation `mix_ann_{revision}_{index}` có `source_stroke_ids` là ID đó, và đặt target span cho nhãn cố định. Region ID nhận dạng, transcript từ recognizer và provider kết quả không được cung cấp cho mẫu đó. Đây là geometry/renderer với feedback dựng sẵn. Cloud xanh bị cắt trong ảnh nhìn ở zoom 200%.

Bản mới đánh dấu geometry của hook là `rendering_fixture`; geometry vẫn có thể neo annotation để thử layout. Recognition và Vision crop bỏ mẫu này. Test hook giới hạn loopback. Fixture viết tay có trusted transcript giữ `fixture_sample` và provider fixture rõ ràng. Metadata của một vùng trộn/raw không được dùng làm transcript fixture. Typed có `typed-ground-truth` với Unicode nguồn gốc. Người học xác nhận chữ đi qua nguồn xác nhận riêng.

## Mẫu qua con trỏ

Hi từ hai origin kiểm bằng dispatch mouse thật trong Chrome profile thử, 5 nét qua canvas, đọc `Hi` bằng `local-freehand-latin` với consent tắt. Hai hình cũ cùng số điểm 3/3/3/3/2, hình kích cỡ khác nhau. Browser Use Phase 4.2.1 cũng thấy Hi ở đầu vào chuột. `go` và nhiều vùng Hangul ở Phase 4.2.1 chưa có bản đọc 1:1 đáng tin cho phép đo độ chính xác.

0 mẫu viết tay người thật được xác minh. Live Vision và CER/WER người thật tiếp tục BLOCKED. [Ledger và CRC](SEED_PHASE4_2_2_EVIDENCE_AUDIT.md) · [Kiểm tra trước/sau](SEED_PHASE4_2_2_VALIDATION_REPORT.md)
