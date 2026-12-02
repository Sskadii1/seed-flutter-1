# Phase 4.2.2 · Checkpoint

02/12/2026, Asia/Bangkok. Nhánh `codex/sync-wonder-board`, HEAD `79cb393`, ahead 2. Worktree đầu phiên đã có thay đổi Phase 1–4.2. Baseline `pnpm test` 143/143 và `pnpm validate` qua. Bundle chạy trong QA `index-64a024a37cb512fa1e5a8cdcccf406ff.js` trên cả hai origin.

Đã mở trực tiếp 11 ảnh và 2 trace gốc trong hai thư mục evidence. Phase 4.2.1 `PARTIAL`. Quan sát thực tế qua Browser Use tái lập hai lần bảng thứ 10 biến mất và phần nét mới trên một bảng cũ biến mất sau tải lại. Các ảnh trong phiên E40–E46 và E25/E52–E55 là bằng chứng giao diện. Câu gõ `I have two book.` nhận dấu kiểm xanh ở hai bảng (E13, E21, E22).

## Nhóm dữ liệu

Code trước sửa đọc/ghi bản sao toàn bộ collection trong cùng `try` với thao tác chính, nuốt lỗi quota và trả bảng trống khi bất kỳ thao tác đọc/ghi backup nào lỗi. Tạo bảng và cập nhật mỗi bảng đều lưu cả collection qua các call site riêng. Cần đo lỗi lưu cụ thể trong profile biệt lập trước khi ghi nguyên nhân của sự cố gốc.

## Đã triển khai

- [Toàn vẹn dữ liệu](SEED_PHASE4_2_2_PERSISTENCE_REPORT.md) · `wonderBoardStore.ts`, `useWonderBoards.ts` và entry points trong `WonderBoardScreen.tsx`. Kiểm IndexedDB và UI trong profile biệt lập, không tác động dữ liệu người học hiện hữu.
- [Lịch sử](SEED_PHASE4_2_2_EDIT_HISTORY_REPORT.md) · `wonderEditHistory.ts` và các pointer/composer handlers. Sửa thao tác tẩy và chuyển động lasso về lịch sử theo board.
- [Ngôn ngữ](SEED_PHASE4_2_2_LINGUISTIC_REPORT.md) · `wonder-board.ts`, `wonder-english.ts`, `wonder-communicative.ts`, `wonder-tutor.ts` và schema. Kiểm từ vựng hình thái, trợ động từ, scoped verdict, câu Hàn có ngữ cảnh, NFD và phủ định.
- [Bố cục, Unicode](SEED_PHASE4_2_2_SPATIAL_AND_UNICODE_REPORT.md) và [provenance](SEED_PHASE4_2_2_RECOGNITION_PROVENANCE_REPORT.md). `WonderBoardScreen.tsx`, `wonderGateway.ts`, `wonder-context.ts` và `wonder-hierarchy.ts` giữ phân loại fixture. Câu typed được render Unicode, marker có liên kết mở chi tiết, toolbar có thao tác thiết yếu ngoài phần cuộn.

## Tiếp tục

Đọc [validation](SEED_PHASE4_2_2_VALIDATION_REPORT.md) để biết bundle và phạm vi đã kiểm. Chuyển sang [Phase 4.2.3](SEED_PHASE4_2_3_INDEPENDENT_RETEST_PLAN.md) để tái kiểm qua Computer Use độc lập. Gate B, live provider và các cổng người thật tiếp tục theo phạm vi hiện có.
