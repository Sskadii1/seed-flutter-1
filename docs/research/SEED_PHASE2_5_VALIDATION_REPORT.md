# SEED Phase 2.5 · Kiểm chứng

Ngày 01/12/2026, Asia/Bangkok. Worktree `codex/sync-wonder-board` tại `79cb393a68b10de0798482f2150fbb964e41d176`. Log và ảnh nằm tại `%TEMP%/seed-phase25`. Chrome dùng profile riêng và các điểm cuối localhost/fixture.

## ENGINEERING_VERIFIED

- **PASS** `pnpm typecheck`, `pnpm test`, `pnpm validate` và `pnpm export:web`. Baseline 124/124. Phase 2.5 mở rộng bộ test lên 130/130, gồm 6 ca bao phủ các hợp đồng mới. Validator gốc vẫn tính 24 bài tập chuẩn. Test schema kiểm manifest pilot, đồ thị tiên quyết, scope quyền và các đáp án.
- **PASS** `git diff --check`. Nhánh và HEAD giữ nguyên. Các báo cáo, schema và nội dung mới nằm trong worktree local.

## FIXTURE_VERIFIED

- **T01–T08.** Baseline topic giữ rubric, receipts và escalation. Ba dạng mới dùng cùng chooser. Fixture kiểm intro, L0 rồi L1/L2, lùi trợ giúp, prompt riêng và concept × skill. Guided repair ghi receipt với BKT/FSRS tắt.
- **T09–T11.** Review draft gắn đúng khóa grammar × skill. Khoá legacy và snapshot provenance tiếp tục đọc được. Receipt replay không tăng `reps`.
- **T12–T15.** Kiểm manifest Unit 2, đồ thị có chu kỳ hoặc khóa mồ côi, ràng buộc quyền và scope. Exact-form hỗ trợ Unicode NFC/NFD và hai đáp án đã khai báo cho transfer phủ định.
- **T16.** Fixture Board bật copula context. Target nhận dạng đã xác minh có cue hoặc giải thích theo trạng thái đã học. ID nét của annotation nằm trong vùng đích. Dạng đầy đủ hợp lệ được giữ. Nhận dạng mơ hồ không tạo lỗi học.
- **T17–T18.** Baseline protocol/reducer fixtures tiếp tục qua với PCM, interrupt, repeated utterance và loại bỏ phản hồi cũ theo topic/revision. Cue pilot ở giao diện; kiểm protocol không chứng minh cuộc gọi live hoặc delivery voice đã nghe trên mic vật lý.
- **T19–T22.** Checkpoint từ chối khi thiếu tiên quyết hoặc chưa mở, chỉ nhận một kết quả trên mỗi mục, bảo toàn FSRS, mastery và lesson progress. Snapshot hỏng giữ bytes gốc. Transfer cần exposure và receipt cha cùng task/attempt/source, áp dụng BKT trong scope và chặn reuse sau reload.
- **T23–T24.** Learn/Review không yêu cầu provider. Các ca kiểm gốc chặn API OCR và tutor khi Board local-only. Fixture pilot kiểm route có cue và ghi metadata với provider ngoài loopback bị chặn. Handoff không tạo mastery receipt.

## BROWSER_VERIFIED

### Learn, Review, checkpoint và SEED Talk

**PASS** `node scripts/verify-seed-talk-browser.mjs`. Nhật ký `talk.log` có các mốc Phase 1, Phase 2, Phase 2.5 và recovery.

- Luồng Phase 2 은/는 và Review legacy đi qua test gốc. Recovery sau reload, shadowing, story và demo isolation tiếp tục được kiểm.
- Pilot copula xác minh điều kiện mở, instruction, khóa gợi ý đến lần thử đầu, lỗi lần đầu, L2, guided repair và câu retry mới ở Chrome. Pilot phủ định xác minh câu transfer chưa thấy với dạng tỉnh lược chủ ngữ và không cấp FSRS/Elo.
- Lớp học hiển thị sáu từ, có thẻ contextual-interpretation, chuyển sang Board/Talk và xác nhận receipt cập nhật qua Review đúng khóa. Probe không gọi OCR, tutor, token, delegation hoặc chấm phát âm khi thực thi các bài và handoff. Talk browser fixture chạy mic giả và gateway test.
- Checkpoint cho điểm phạm vi hẹp 4/4 trên fixture, có phản hồi từng mục, lưu exposure qua reload, giữ nguyên cards và aiProfile. Ảnh `talk/phase25-curriculum-pilot.png` ghi trạng thái sau reload.

### Wonder Board V3

**PASS** `node scripts/verify-wonder-board-v3-sessions.mjs` qua các phiên A–G. Có ca ở 45%, 75%, 100%, 150% và 200%, kiểm placement, animation, revision và đường local-only. Log `board-v3.log`.

### Wonder Board contrastive

**PASS** `node scripts/verify-wonder-contrastive-browser.mjs` với 9 frame desktop và 28 route. Có 0 gán sai đích và 0 va chạm đường mũi tên với ink, cloud hoặc text trong tập đo, cùng fixture mobile reduced motion. Log `board-contrastive.log`.

### Wonder Board English

**OPEN/FAIL** `node scripts/verify-wonder-board-english.mjs`. Ink fixture `cat` và `go` tạo một vùng `RECOGNIZED` tiếng Anh với text `Cat Jo`. Active targets là `Cat` và `Jo`. Cloud đã kết thúc của `cat` vẫn cùng ID. Assertion `go` thất bại do sai nhận dạng token trong fixture và hai chữ bị nhóm trong một vùng. Kết quả này chưa kiểm được nhánh didactic nhận đúng từ `go` đứng riêng. Case tĩnh `I go to school yesterday.` trước đó vẫn gắn lỗi đúng vị trí và đề xuất `went`. Log `board-english.log`.

### Wonder Board hotfix

**OPEN/FAIL** `node scripts/verify-wonder-board-hotfix.mjs` tại 200%. Thuộc tính font SVG bằng 13 world units, dưới yêu cầu 15. Ma trận screen transform đo tương đương 26 CSS px. Ngưỡng kiểm đang dùng world units, do đó giữ lỗi mở dù text nhìn trên màn hình lớn hơn. Stroke 2.89 và font dòng sửa 21 ở frame đó. Assertions, placement và collision guards giữ nguyên. Log `board-hotfix.log`.

## Duyệt và thử nghiệm bên ngoài fixture

- **LINGUISTICALLY_REVIEWED — PENDING.** Đã đối chiếu nguồn và kiểm đáp án bằng máy. Cần người duyệt ngôn ngữ độc lập để phê duyệt nội dung mới.
- **LIVE_PROVIDER_VERIFIED — NOT_VERIFIED.** Các ca Talk và Board dùng fixture, gateway test và quyền local. Không có phiên cloud tính phí.
- **HUMAN_DATA_VERIFIED — BLOCKED.** Chưa có dữ liệu handwriting hoặc audio người học được phép cùng ground truth trong Phase 2.5.
- **EDUCATIONAL_EFFECTIVENESS_VERIFIED — NOT_VERIFIED.** Kết quả engineering/fixture/browser xác nhận cách giao bài và ghi nhận. Cần recall trì hoãn, transfer độc lập và đối chứng trên người học để đánh giá hiệu quả.
- **Gate B — BLOCKED.** Các yêu cầu dữ liệu và live provider trong cổng trước giữ hiệu lực. [Cổng Phase 2](SEED_PHASE2_READINESS_GATE.md) · [Protocol](SEED_PHASE2_EXPERIMENTAL_PROTOCOL.md)
