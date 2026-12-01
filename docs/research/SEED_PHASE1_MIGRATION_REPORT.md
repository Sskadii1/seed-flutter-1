# SEED Phase 1 — Migration và phục hồi

## Dữ liệu được giữ

Phase 1 đọc và ghi cùng key `seed_korean_learning_state_v1` trên web. Lần load diễn giải snapshot cũ với marker `legacy-provenance-incomplete` và chỉ persist khi có lượt ghi hợp lệ. Các trường được bổ sung là version, local learner scope, receipt/decision records và estimates riêng theo concept/skill. Mỗi thẻ và key cũ, due date, reps, stability, attempts, lesson completion, XP và aggregate BKT/Elo lịch sử được giữ. Ước lượng đã có không được backfill thành evidence độc lập. Known legacy seen keys vẫn được kiểm, và không bị rút ngắn thêm.

Wonder Board, Talk memory và preferences dùng namespace riêng. Migration không ghi hay đọc kết hợp các namespace này. Demo mới chỉ trả object giả để dashboard render ở vùng mô phỏng. Nút reset learner state trước đây được bỏ khỏi dashboard để luồng mô phỏng không có hành động ghi đè hồ sơ.

## Ghi và phục hồi

`learningStore.ts` chiếu một observation vào một snapshot mới. Storage giữ receipt và tất cả aggregate trong cùng lần `setItem`. Web Locks trong `App.tsx` tuần tự hóa các lần ghi app cùng origin khi API hỗ trợ. Khi ghi lỗi, snapshot cũ tiếp tục là nguồn chính. Retry Learn giữ nguyên ID lần thử. Reload sau ghi thành công đọc receipt, nên replay không đổi số lượt ôn hoặc điểm. Snapshot lỗi cú pháp hoặc schema version không hỗ trợ giữ nguyên bytes và chặn ghi. Kết quả storage failure ở Board/Talk chưa có hàng đợi retry tự động. Phase 1 chỉ cam kết no double projection cho snapshot durable khi storage khả dụng. React Native giữ state trong phiên như kiến trúc trước vì repo chưa có native durable storage. Web dùng origin storage. Trình duyệt không hỗ trợ Web Locks có bảo đảm trong một trang, chưa có kiểm chứng multi-tab.

## Dry run và rollback

- Test T18 đọc state, mô phỏng lỗi ghi, reload, retry và replay. Test còn kiểm byte gốc khi JSON hỏng.
- Test T19 dùng fixture legacy, đối chiếu thẻ/attempts/progress/XP và các key Board/Talk độc lập. Không có đối chiếu hay tái chấm hồ sơ người thật.
- Để chuẩn bị thử nghiệm migration người dùng trong tương lai, xuất bản sao các key liên quan trước, dry-run trên browser profile biệt lập, so thẻ và timestamps theo khóa. Khi có quyết định khôi phục, lưu cả snapshot trước và sau và thực hiện trong cùng origin. Dùng bản sao trước migration nếu rollback về code cũ kèm phục hồi dữ liệu. Code cũ có thể ghi mất các field Phase 1 khi lần ghi của nó dựng lại envelope.
- Phần lịch sử cũ thiếu source ID, rubric, target chính, assistance hoặc các receipt đã bị cắt ở giới hạn 300 không thể tái dựng chính xác. Không đánh dấu toàn bộ dữ liệu cũ sai. Nếu sau này có kế hoạch hiệu chỉnh từng event, cần audit và backup độc lập.

Xem [hợp đồng evidence](SEED_PHASE1_EVIDENCE_CONTRACT.md) và [validation](SEED_PHASE1_VALIDATION_REPORT.md).
