# Phase 4.2.2 · Kiểm chứng Wonder Board

02/12/2026, Asia/Bangkok. Checkout `79cb393`, nhánh `codex/sync-wonder-board` với thay đổi local hiện hữu. Hai URL loopback trả HTTP 200 và cùng bundle `index-7c131a82a4f8dd812301ef68b162fa2f.js`. Chromium engineering chạy bằng các profile tạm. [Checkpoint](SEED_PHASE4_2_2_SESSION_CHECKPOINT.md)

## Engineering

- Baseline 143/143. Sau thay đổi, `pnpm test` **148/148**, gồm 5 ca mới về grammar và verdict, typed/fixture parity, chức năng giao tiếp, Unicode và phân loại nguồn. `pnpm typecheck`, `pnpm validate`, `pnpm export:web` và `git diff --check` qua.
- Chrome regression qua Reliability, English, Hotfix, V3, Contrastive, Multilingual, Phase 4.2 Handwriting và Talk. Talk regression bao gồm Learning Evidence, Curriculum Pilot, Sound Lab, xuất mẫu và Research Pilot. Profile QA có `0` POST nhận dạng/gia sư trong ca local-only; các bài kiểm provider dùng mock.
- Reliability mở lại bộ 1/5/8/9/10/11 bảng với ID và nét độc lập. Lượt nét có commit thành công sống qua reload ngay và sau 1/3/10 giây. Quota giả lập giữ primary cũ, báo lỗi, giữ nét trong RAM, cảnh báo reload đang có thay đổi và retry lưu được. Backup write failure giữ primary đọc được. Cùng board, tab lỗi thời thấy xung đột, bản của tab đã lưu vẫn giữ nguyên. Snapshot hỏng và version không hỗ trợ dùng bản dự phòng hợp lệ ở chế độ chỉ đọc. [Trace](evidence/phase4.2.2/reliability-trace.json) · [Reload](evidence/phase4.2.2/boards-reload.png) · [Lỗi lưu](evidence/phase4.2.2/failed-save.png) · [Phục hồi](evidence/phase4.2.2/recovery-read-only.png)
- Thao tác tẩy, Hoàn tác và Làm lại giữ đúng nét và ID không liên quan. Lasso nhiều điểm chọn đối tượng typed, resize rồi undo giữ geometry. Xác nhận dọn bảng thử chỉ đổi bảng được chỉ định; Hủy giữ nội dung. [Undo sau tẩy](evidence/phase4.2.2/erase-undo.png)
- Typed `I have two book.` có sửa `book → books`; typed `저는 사과가 먹어요.` sinh sửa `사과가 → 사과를`; Hi được giải thích là lời chào. Ảnh chụp hiển thị sửa tiếng Anh và lời chào. Sửa tiếng Hàn xác nhận qua annotation cùng luồng UI. Mẫu chữ Việt NFD tải được PNG 55.621 byte với magic header hợp lệ và chữ có dấu thấy rõ. [Ngữ pháp và lời chào](evidence/phase4.2.2/grammar-and-greeting.png) · [PNG từ nút Lưu ảnh](evidence/phase4.2.2/unicode-exported-board.png)
- So sáu mốc zoom 45/75/92/100/150/200% ở luồng UI và năm viewport giả lập. Hotfix kiểm riêng 45/75/100/150/200% với chữ giải thích tối thiểu 15 world units. Ở 200%, kích thước giải thích 15 world units và 30 px màn hình trong fixture, nằm trong canvas. Contrastive 9 frame desktop, 27 tuyến, 0 giao với ink, cloud hoặc chữ trong phép đo, không sai gắn đích. Giữ fallback cloud-only ở viewport rất thấp. [Mobile](evidence/phase4.2.2/mobile-toolbar.png) · [Trace layout](evidence/phase4.2.2/contrastive-layout-trace.json) · [Hoạt ảnh](evidence/phase4.2.2/animation-trace.json) · [Zoom 200% · RENDERING_ONLY](evidence/phase4.2.2/zoom-200-rendering-only.png)
- Hai mẫu Hi bằng pointer Chrome đều có 5 nét và đọc Hi cục bộ. So trên ảnh cùng dạng input, dùng cụm pixel xanh liên thông lớn nhất trong vùng cloud và bbox ink đen. Mẫu lớn có cloud **240 × 247 → 154 × 175 px** quanh ink **67 × 92 px**, tỷ lệ diện tích bbox **9,62 → 4,37**. Mẫu nhỏ **144 × 146 → 97 × 105 px** quanh ink **40 × 50 px**, tỷ lệ **10,51 → 5,09**. Đây là hai quan sát ảnh, độ đọc và tránh va chạm được kiểm trong ca tương ứng. [Hi lớn](evidence/phase4.2.2/after-hi-0.png) · [Hi nhỏ](evidence/phase4.2.2/after-hi-1.png) · [Trace nhận dạng](evidence/phase4.2.2/handwriting-trace.json)

## Trạng thái theo hạng mục

1. **WB-P0-01 · BROWSER_VERIFIED.** Từ 9 lên 10 và 11 bảng có nội dung, reload giữ đủ. Exception chính xác của incidents cũ chưa lần ra.
2. **WB-P0-02 · BROWSER_VERIFIED.** Nét có commit thành công giữ sau reload. Bảo vệ pending và retry kiểm bằng lỗi giả lập.
3. **WB-P1-01 · BROWSER_VERIFIED.** Số nhiều sai nhận correction, câu đối chứng được chấp nhận trong phạm vi kiểm. Ca thiếu rule `UNVERIFIED`.
4. **WB-P1-02 · BROWSER_VERIFIED.** Undo phục hồi nét đích, redo xóa lại cùng nét, nét dọc khác giữ nguyên.
5. **WB-P1-03 · BROWSER_VERIFIED cho luồng typed hiện tại.** Mẫu một câu chính đã qua engine baseline của checkout, ca cũ `LOCAL_RULES_NO_MATCH` thuộc phiên báo trước. Kết quả sau sửa có đối chứng typed/fixture và câu Hàn đúng giữ nguyên.
6. **WB-P2-01 · FIXTURE_VERIFIED.** Mẫu vẽ vào vùng đường cũ được bố trí lại, có 27 tuyến sạch trong tập thử. Cần tái lập độc lập đúng chuỗi note vàng và `eat a apple` ở 92%.
7. **WB-P2-02 · BROWSER_VERIFIED.** Render và PNG NFD có thân/dấu/đ; bộ NFC/NFD đầy đủ kiểm với unit và ngữ liệu còn lại chờ mắt người ở nhiều thiết bị.
8. **WB-P1-04 · BROWSER_VERIFIED.** `Hi` được hiểu là lời chào; các nhóm câu đáp/mệnh lệnh và bản dịch khi hỏi rõ qua unit.
9. **WB-P2-03 · SCREENSHOT_OBSERVED sau sửa.** Bbox cloud Hi giảm trong hai mẫu, hình cloud hữu cơ còn thấy được.
10. **WB-P2-04 · BROWSER_VERIFIED cho marker.** Marker `go to home` vẫn có neo và zero overlap với ink trong trace. Mở note từ marker và bàn phím cần QA độc lập đầy đủ. [Ảnh marker](evidence/phase4.2.2/after-typed-grounding.png)
11. **WB-P2-05 · BROWSER_VERIFIED.** Hoàn tác/Làm lại/Zoom truy cập được ở các viewport thử. Công cụ còn lại có scroll ngang chỉ báo; thao tác bằng touch thật chưa đo.
12. **WB-INV-01 · FIXTURE_VERIFIED.** Mẫu chữ U thuộc `RENDERING_ONLY` với annotation dựng sẵn.
13. **WB-INV-02 · BROWSER_VERIFIED.** Scope mới ghi vùng bị loại. Note trước đó giữ được và provider reply stale bị chặn trong regression mock.

## Giới hạn

- Phase 4.2.1 giữ **PARTIAL** theo phạm vi Browser Use. Số đo sửa tiếng Anh ở lượt reliability là khoảng 4,0 s từ Chấm ngay đến mẫu DOM có correction, `n=1`. Activity và animation trong fixtures có trace riêng. Chưa có phân phối latency người dùng.
- Cần kiểm riêng cách dùng marker bằng bàn phím, các thao tác trên thiết bị thật và acceptance độc lập [Phase 4.2.3](SEED_PHASE4_2_3_INDEPENDENT_RETEST_PLAN.md).
- Gate B và C2–C5 giữ trạng thái nghiên cứu trước. Mẫu viết tay người thật và Vision live chưa được xác minh. Kết quả này không dùng để nâng chỉ số học tập hoặc hiệu quả giáo dục.
