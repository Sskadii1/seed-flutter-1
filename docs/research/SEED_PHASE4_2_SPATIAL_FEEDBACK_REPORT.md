# Phase 4.2 · Phản hồi bám đúng cụm từ

Fixture đặt nét **아** do chuột vẽ phía trên dòng gõ **I am agree and go to home.** Bản cũ tạo cùng lúc ba đối tượng phản hồi. `am agree` bám offset `[2,10)` và 13 source strokes. `go to home` bám `[15,25)` và 13 source strokes. Cả hai phạm vi khớp chính xác văn bản gốc. Ca thiếu dấu chỉ xảy ra sau khi phân tích, tại bước layout. Hai kích cỡ cloud đều không đạt kiểm tra vùng chiếm chỗ cho `go to home`. Nhánh routing chỉ chạy với cloud khả dụng. Note vẫn còn nên người học thấy giải thích rời khỏi câu. [Trước sửa](evidence/phase4.2/before-spatial.png)

## Kết quả

- **아** và **am agree** giữ cloud và connector trong frame tái lập.
- **go to home** có note và gạch dưới bám đúng source với trạng thái `GROUNDED_MARKER`. Browser kiểm gạch không chồng lên bbox nét. Connector được ẩn trong ca này. Hai sửa ghép thành **I agree and go home.** và giữ nguyên thì.
- Khi cloud đầy đủ và compact đều bị chặn, thử một underline trong phạm vi anchor còn hiện hữu. Độ rộng được lấy từ bbox đích. Vị trí thử ở trên/dưới có kiểm va chạm với ink, cloud, note, card, vùng đang viết và controls. Nếu cả marker không đặt được an toàn, ghi chú chuyển vào phần ghi chú để xem sau thay vì xuất hiện rời gần một vùng khác.
- Ở zoom lớn, nếu đích nằm ngoài khung nhìn nhưng note còn vị trí an toàn, đầu note hiện hướng tới cụm gốc cùng nhãn cụm đã xác minh. Trạng thái `OFFSCREEN_REFERENCE` giữ khả năng đọc hướng dẫn và sàn chữ 15 world units ở 200%.
- Layout trace tách `cloud`, `marker`, `connector`, `note`, trạng thái animation và reason. SVG và PNG export dùng cùng geometry. Cơ chế reveal, giảm chuyển động và khả năng bắt đầu viết trên overlay được giữ qua hồi quy.

[Sau sửa](evidence/phase4.2/after-spatial.png) · [Kết quả hồi quy](SEED_PHASE4_2_VALIDATION_REPORT.md)
