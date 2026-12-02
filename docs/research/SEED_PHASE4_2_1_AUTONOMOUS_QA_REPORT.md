# Phase 4.2.1 · Kiểm thử Wonder Board độc lập

02/12/2026, Asia/Bangkok · **PARTIAL**. Dùng ChatGPT in-app browser và thao tác chuột, bàn phím trên bản web `index-64a024a37cb512fa1e5a8cdcccf406ff.js`. Origin chính `127.0.0.1:4173`, viewport 1258 × 840 và canvas 100% lúc bắt đầu. Origin `localhost:4173` có cùng bundle và bộ bảng riêng. Chỉ sử dụng nội dung tổng hợp trong các bảng tên QA.

## Kết quả

- **Mất dữ liệu · P0.** Bảng thứ 10 biến mất sau reload hai lần. Trên bảng cũ vẫn còn trong danh sách, một phần nét mới cũng biến mất trong hai chuỗi thử. Phần ink trước đó trên bảng QA chính vẫn xem được. E25, E40–E46, E52–E55.
- **Phản hồi sai · P1.** `I have two book.` nhận dấu kiểm xanh trên bảng nhiều dòng và bảng đối chứng. `I has a apple.` và `I am agree and go to home.` được sửa đúng hai vị trí. Tiếng Hàn gõ có ba sửa đúng theo copula/tân ngữ, hai lựa chọn 이/가 trong câu phủ định vẫn thiếu phản hồi ở lượt quan sát. E05–E06, E13, E16, E19, E21–E22.
- **Nhận dạng cục bộ.** Hai hình `Hi` viết bằng con trỏ đều hiển thị ghi chú. Một vùng có bản đọc `Hi` và nguồn `local-freehand-latin`; ghi chú đề nghị thêm chủ ngữ/động từ cho một lời chào vốn có thể đứng độc lập. Thử 17 âm tiết Hangul ngoài danh sách, thấy nhận dạng một phần hoặc trống và vài cụm đọc sai. Dữ liệu gom nhóm thiếu ánh xạ 1:1 nên chưa tính exact match, CER hoặc WER. E02–E04, E24, E26–E29, E53–E54.
- **Công cụ và trình bày.** Phấn, bút chì, highlight, màu, tẩy, AI bật/tắt và phần lớn điều hướng hoạt động theo các thao tác đã thử. Undo ngay sau tẩy chưa phục hồi nét đích trong lần quan sát. Vùng thanh công cụ bên phải bị cắt ở nhiều viewport, chữ Việt có dấu và ký hiệu `=` khó đọc, kéo bảng đôi lúc chọn text SVG. E12, E20, E30–E40, E47–E51.

## Số lượng và phạm vi

61 nhóm thử. 53 nhóm có thao tác trực tiếp, gồm 50 nhóm cho kết quả hợp lệ, 2 nhóm có input lỗi hình và 1 nhóm Chọn/Khoanh hỏi AI bị giới hạn thao tác. Kết quả của ma trận gồm 14 PASS, 26 PARTIAL, 10 FAIL, 2 BLOCKED, 7 NOT_TESTED và 2 INVALID_TEST_INPUT. 10 FAIL là kết quả ca, trong đó nhiều ca nhận dạng cùng phản ánh một giới hạn. Backlog có 2 P0, 4 P1, 3 P2 đã quan sát và 4 mục cần xác minh thêm. Ba phát hiện đã lặp lại theo hai workflow quan sát gồm hai triệu chứng mất dữ liệu và lời khen số nhiều. [Ma trận](SEED_PHASE4_2_1_TEST_MATRIX.md) · [Backlog](SEED_PHASE4_2_1_BUG_BACKLOG.md)

Con trỏ tạo được đoạn thẳng và dấu chấm. Đường cong dựng từ nhiều drag. Lasso kín, thao tác trên bút/touch thật và một số từ dài còn thiếu. Kết quả ảnh tải xuống và đa mức zoom chưa được xác minh trong lượt này. Cài đặt cho thấy local-only, chẩn đoán không dùng Vision. Không có network trace độc lập hoặc lần gọi live. Số mẫu người viết thật bằng 0. [Khám phá](SEED_PHASE4_2_1_EXPLORATORY_FINDINGS.md) · [Handoff](SEED_PHASE4_2_1_CODEX_FIX_HANDOFF.md)

Ảnh E## được đính trong kết quả Browser Use của phiên QA. Tệp PNG tải xuống của tính năng Lưu ảnh chưa được xác nhận. Phase 4.2.2 có ledger đối chiếu riêng cho 13 tệp gốc trước phiên này.
