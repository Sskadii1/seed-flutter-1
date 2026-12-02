# Phase 4.2.2 · Kiểm toán bằng chứng

02/12/2026, Asia/Bangkok. Đã mở trực tiếp 11 ảnh và 2 JSON. So nội dung nhị phân từng entry bằng `tar -xOf` với tệp đã giải nén và tính CRC32. 13/13 trùng byte. Thư mục evidence cùng repo giữ bản gốc.

## Ledger 13 entry

- **[before-typed-korean.png](evidence/phase4.1/before-typed-korean.png)**, archive `phase4.1.rar`, CRC `404f2e67`. Tiếng Hàn target; `아` có mây/mũi tên, câu Anh đã gõ chưa có correction. WB-INV-02, WB-P2-05. Ảnh trước sửa cho hành vi UI, không xác nhận provider.
- **[after-typed-korean-target.png](evidence/phase4.1/after-typed-korean-target.png)**, archive `phase4.1.rar`, CRC `51fcfad3`. Ba ghi chú trên target Hàn; hai sửa tiếng Anh sau Gõ chữ. `am agree` có mây và mũi tên; note `go to home` ở phải. WB-P1-03, WB-P2-04. Kiểm đường text và feedback, không đo HWR Anh.
- **[after-strict-korean.png](evidence/phase4.1/after-strict-korean.png)**, archive `phase4.1.rar`, CRC `749500a1`. Một vùng ngoài phạm vi, ba ghi chú, hai correction Anh cũ vẫn hiện. WB-INV-02. Ảnh cho visibility; không cho biết request nào được phát đi.
- **[after-handwriting-shaped-fixture.png](evidence/phase4.1/after-handwriting-shaped-fixture.png)**, archive `phase4.1.rar`, CRC `b345d059`. Câu Anh có hình dạng chữ viết với hai cloud. Script chèn trusted transcript `fixture_sample`. WB-P1-03, WB-INV-01. FIXTURE_VERIFIED cho pipeline sau nhận dạng; không đo OCR.
- **[before-hi-0.png](evidence/phase4.2/before-hi-0.png)**, archive `phase4.2.rar`, CRC `bc5ea276`. Hi lớn, i chấm tách, báo chưa chắc, không có note. WB-P1-04. Nét pointer hình học. Có trace người tạo và phương pháp.
- **[before-hi-1.png](evidence/phase4.2/before-hi-1.png)**, archive `phase4.2.rar`, CRC `b6fe0d2d`. Hi nhỏ hơn, cùng trạng thái chưa chắc. WB-P1-04. Mẫu ở origin còn lại, không suy ra tỷ lệ bao phủ.
- **[after-hi-0.png](evidence/phase4.2/after-hi-0.png)**, archive `phase4.2.rar`, CRC `b88fce9f`. Hi lớn có cloud, mũi tên, note yêu cầu thêm chủ ngữ/động từ. WB-P1-04, WB-P2-03. Hình chữ và phản hồi thấy trực tiếp. Provider xác nhận riêng trong trace.
- **[after-hi-1.png](evidence/phase4.2/after-hi-1.png)**, archive `phase4.2.rar`, CRC `61462011`. Hi nhỏ có phản hồi tương tự, cloud vẫn có khoảng trống rõ quanh chữ. WB-P1-04, WB-P2-03. Đo định tính qua ảnh; chưa chọn tỷ lệ chuẩn.
- **[before-spatial.png](evidence/phase4.2/before-spatial.png)**, archive `phase4.2.rar`, CRC `6fd54d50`. 아 và am agree có cloud/arrow. go to home có note riêng thiếu cloud, arrow và marker. WB-P2-01, WB-P2-04. Typed Anh và chữ Hangul chuột trong một frame.
- **[after-spatial.png](evidence/phase4.2/after-spatial.png)**, archive `phase4.2.rar`, CRC `400dbc5a`. Có gạch dưới go to home. Hai cloud còn lại giữ nguồn, note vẫn đọc được. WB-P2-04. Ảnh chứng minh visual marker; nhìn trace để xác minh tọa độ.
- **[after-zoom-200.png](evidence/phase4.2/after-zoom-200.png)**, archive `phase4.2.rar`, CRC `ade6921e`. Nét cong U trong cloud 아 [a], cloud xanh bên phải bị cắt, có sửa 학생예요. WB-INV-01, WB-P2-05. RENDERING_ONLY theo setup Hotfix. Hình không chứng minh recognizer đã đọc 아.
- **[before-trace.json](evidence/phase4.2/before-trace.json)**, archive `phase4.2.rar`, CRC `5beb4ea3`. Hai origin, `local-stroke-v2` / AMBIGUOUS / unknown, transcript rỗng, 5 nét mỗi input. Bản trước có 1 note thiếu neo nhìn thấy. WB-P1-04, WB-P2-04. TRACE_VERIFIED cho trường có trong JSON.
- **[after-trace.json](evidence/phase4.2/after-trace.json)**, archive `phase4.2.rar`, CRC `5a9a43fe`. Hai origin đọc Hi, RECOGNIZED, en, `local-freehand-latin`; marker go to home rộng ~211.05, cao 3 và markerInkOverlap false. WB-P1-04, WB-P2-04. Trace local-only, 5 nét, điểm 3/3/3/3/2; không đo live/HWR người thật.

## Chuỗi tái lập liên quan

- Phase 4.1 dùng [verify-wonder-multilingual-browser.mjs](../../scripts/verify-wonder-multilingual-browser.mjs), nhập qua composer cho ảnh typed/strict rồi chèn riêng `fixture_sample` ở ảnh dạng viết tay.
- Phase 4.2 Hi/spatial dùng [verify-wonder-handwriting-browser.mjs](../../scripts/verify-wonder-handwriting-browser.mjs). Trace trước ở bundle `index-250db56c15508d260dcb602f6891b95c.js`, trace sau ở `index-64a024a37cb512fa1e5a8cdcccf406ff.js`. Trace sau có `allowCloud: false`, `savedGateway: false`, `targetLanguage: ko`, recognition auto, cờ dữ liệu v2 hiện, `workers: 0`, `hasTestBoard: false`.
- Ảnh zoom 200% có cùng nội dung, hình học và setup với [verify-wonder-board-hotfix.mjs](../../scripts/verify-wonder-board-hotfix.mjs), output `05_zoom_200.png` tại locale của harness. Script truyền annotation cùng tọa độ mẫu qua `injectMixedLanguageAnnotations`; raw points x đầu/gữa/cuối tạo chữ U. Không có transcript nhận dạng được xác lập từ nét đó.
- Hai mất dữ liệu, lời khen Anh sai, một phần vấn đề toolbar, chọn text SVG và thiếu thân chữ Việt có quan sát [Phase 4.2.1 PARTIAL](SEED_PHASE4_2_1_AUTONOMOUS_QA_REPORT.md). Sự cố note vàng đè `eat a apple` ở 92% và parity `LOCAL_RULES_NO_MATCH` trong một phiên trước là PREVIOUS_SESSION_REPORTED trừ khi có chạy lại và ghi riêng.

## Hạng mục

- **WB-P0-01, WB-P0-02.** BROWSER_REPRODUCED trên bundle cũ bằng Browser Use. Code xác nhận cơ chế lưu toàn collection, lỗi backup/quota bị nuốt. Exception của đúng lượt gốc chưa có trace.
- **WB-P1-01.** BROWSER_REPRODUCED, ROOT_CAUSE_CONFIRMED từ điều kiện câu kết thúc bằng dấu câu và không có error.
- **WB-P1-02.** PREVIOUS_SESSION_REPORTED cho hai nét đặc tả. ROOT_CAUSE_CONFIRMED ở cách lấy nét khả kiến cuối trong phiên bản cũ.
- **WB-P1-03.** PREVIOUS_SESSION_REPORTED cho typed path cũ. Baseline engine ở checkout hiện tại đã tạo `사과가 → 사과를` với input typed. Hồi quy kiểm cả typed/fixture ở cùng context.
- **WB-P2-01.** PREVIOUS_SESSION_REPORTED cho note vàng tại 92%. Các ảnh spatial gốc chứng minh neo, giới hạn viewport và fallback; không chụp đúng sự cố riêng này.
- **WB-P2-02.** BROWSER_REPRODUCED với text Việt. ROOT_CAUSE_CONFIRMED ở cách chuyển glyph fallback qua bảng vector.
- **WB-P1-04.** SCREENSHOT_OBSERVED trên hai ảnh Hi. ROOT_CAUSE_CONFIRMED tại lời nhắc chung trong `describeEnglishWordVi`.
- **WB-P2-03.** SCREENSHOT_OBSERVED khoảng cách lớn quanh hai Hi; đã điều chỉnh điều kiện compact cho mục tiêu ngắn.
- **WB-P2-04.** TRACE_VERIFIED marker đúng đích trước phiên; đường mở note và highlight khi chọn còn cần kiểm độc lập.
- **WB-P2-05.** SCREENSHOT_OBSERVED thanh công cụ bị cắt; Phase 4.2.1 thấy lại ở nhiều viewport.
- **WB-INV-01.** FIXTURE_VERIFIED, RENDERING_ONLY. Cổng nhận dạng chữ người thật chưa xác minh.
- **WB-INV-02.** SCREENSHOT_OBSERVED ghi chú cũ vẫn còn. Theo hợp đồng Phase 4.2.2, mode chỉ giới hạn lần phân tích tiếp theo và giữ ghi chú cũ.
