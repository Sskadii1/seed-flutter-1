# SEED Phase 1 — Validation và bằng chứng trước/sau

## Kết quả kiểm tra

| Check | Kết quả | Mức bằng chứng |
|---|---|---|
| Baseline Phase 0 | 31/31 tests, typecheck và validation/simulation pass tại snapshot, trước thay đổi application | ENGINEERING_VERIFIED / FIXTURE_VERIFIED |
| `pnpm typecheck` | Schema, learning engine, mobile đều exit 0 | ENGINEERING_VERIFIED |
| `pnpm test` | 56/56 pass, bao gồm nguyên bộ Wonder Board/SEED Talk, T01–T24 và positive path bổ sung | ENGINEERING_VERIFIED / FIXTURE_VERIFIED |
| `node scripts/validate-and-simulate.mjs` | Exit 0, 13 roadmap units, 14 từ Unit 1, 24 task. Script simulation có bản công thức riêng nên dùng T23 để đối chiếu runtime | FIXTURE_VERIFIED |
| `pnpm --filter @seed/mobile exec expo export --platform web --output-dir <temp>` | Exit 0, Expo web bundle export | ENGINEERING_VERIFIED |
| `node scripts/verify-wonder-board-v3-sessions.mjs` | Chrome headless, các session A–G và probe local-only pass | BROWSER_VERIFIED |
| `node scripts/verify-seed-talk-browser.mjs` | Chrome headless, demo, story, shadowing, mic giả, handoff và mobile viewport pass | BROWSER_VERIFIED |
| Provider Gemini, DeepSeek, Azure trên cấu hình/tài khoản thật | NOT_VERIFIED, stage dùng gateway local và upstream giả. Chưa đo giọng nói, watchdog và latency đầu đến đầu với provider thật | PROVIDER_VERIFIED chưa đạt |
| Nhận dạng ink người thật, rubric nói và dữ liệu người học | NOT_VERIFIED, benchmark chữ viết thật vẫn 0 mẫu. Test acoustic sử dụng observation fixture, không coi điểm pronunciation là verified | HUMAN_DATA_VERIFIED chưa đạt |
| Hiệu quả giáo dục và recall/transfer trì hoãn | NOT_VERIFIED. Cần pilot phù hợp và người chấm độc lập | EDUCATIONAL_EFFECTIVENESS_VERIFIED chưa đạt |

Các test baseline có assertion cũ yêu cầu proxy Talk/Board tăng Elo/FSRS khi chỉ có transcript hoặc guided repair. Các case đã được chuyển sang quan sát đúng chiều qua cùng đường receipt mới, có thêm positive path và kiểm các projections không được nhận. Các hồi quy khác giữ assertions. Browser scripts lưu artefacts ngoài repository bằng `SEED_TEST_WEB_DIST` và `SEED_TEST_EVIDENCE_DIR`, tránh ghi đè ảnh lịch sử. Test headless dùng browser profiles tạm, gateway loopback và mock upstream.

## Tái lập các lỗi Phase 0

Baseline theo [audit Phase 0](SEED_SCIENTIFIC_AUDIT.md). Tests nằm ở `packages/learning-engine/test/phase1-evidence.test.ts`, chạy với `pnpm test`.

| Lỗi | Trước | Sau từ đường runtime | Kết quả tái lập |
|---|---|---|---|
| G19 Shadowing | `checkExerciseCorrectness(u1-l4-ex2, shadowing_done)` trả true, UI lưu Good/Easy | `evaluateExerciseSubmission` trả `practice_completed`, modal đi tiếp, receipt `COMPLETION_ONLY` | T01 và Chrome. `shadowingMessage=true`, `unchangedModel=true`, `unchangedCards=true`, `completion=true`. |
| G03/G12 Elo lỗi ngữ pháp | Grade Hard gán .65, Talk error có thể làm Elo tăng 12,1901 trên proxy | Task đủ điều kiện lỗi nhị phân gán 0. Free Talk text thiếu rubric/recognition không ghi Elo | T02. Tuần tự 1000 → 980 cho lỗi assessed tại p=.5. Khác modality giữ nguyên cards và ratings. |
| G11 FSRS replay | Hai lần cùng Talk event tăng `reps 1→2` trong lúc profile chỉ ghi một lần | App chỉ có một receipt gateway. No automatic FSRS cho Talk tự do, de-duplicate trước mọi projection | T03/T04/T18/T24. Gradable fixture initial `reps=1`, duplicate kể cả sau reload và 305 events vẫn 1. |
| G20 thẻ grammar | `targetVocabIds` bỏ sót `g-topic-eun-neun` | Map canonical hoặc legacy concept → task grammar nhận diện hợp lệ, cập nhật đúng thẻ cũ | T08. `g-topic-eun-neun` → `u1-l1-ex2`, chỉ key gốc tăng reps. |
| G20 thẻ phoneme | Due phoneme không có vocab tag, có thể fallback bài không liên quan | Item phoneme có bài tương ứng vào queue. Generic phonology thiếu rubric được ghi pending | T09/T20. `p-stop-coronal` ghép listening-discrimination, `p-korean-phonology` pending. |
| G30 grounding | Sai region/span rơi về phần tử đầu hoặc cả vùng selection | `resolveWonderAnnotationTarget` yêu cầu ID, revision, target và stroke IDs. Ambiguity trả null | T12. Invalid ID, missing span, repeated text và stale revision → null. Target đúng chỉ trả stroke của target. |
| G31 local-only | Gateway được cấu hình vượt cloud toggle ở Vision/Tutor | Permission check ở boundary, abort và cache reset khi tắt. Gesture và scan nền dùng chung guard | T13 intercept ở boundary. Chrome `PHASE1-LOCAL-ONLY` có `opened=true`, `toggled=true`, `off=true`, `outgoing=[]`. |
| G33 demo | `runDemo30DaySimulation` ghi learner key, app thay toàn bộ state | Dashboard giữ demo trong state riêng, không gọi write | T14, Chrome `preserved=true` và `isolated=true`. Fake snapshot trước/sau giống từng byte. |
| G24 transcript trung gian | Mọi input chunk đi qua handler pedagogy và có thể cập nhật profile | Tracker phân nhánh caption/interim. Chỉ explicit final đi handler. Transcript text chưa đủ chứng minh acoustic correctness | T05/T06. Nhiều partial và self-repair không ghi lỗi đi trước. |
| G27 pronunciation không audio | Nút tạo `new Uint8Array(0)` và gửi endpoint | Nút truyền absence và transport đáp unavailable trước network. Minimal RIFF/WAVE guard với audio byte path | T15. Input null, rỗng và sai header đều unavailable, zero fetch. |
| G32 story | Câu hỏi hiểu truyện ở đầu exercise, truyện hiển thị cuối | Intro → story → exercises. Mẫu guided kiểm hai ý khác nhau | T22 và Chrome `storyVisible=true`, `questionVisibleBeforeInput=false`. |

### Ca dương và độ bền

- Lượt đúng độc lập có rubric làm tăng scoped Elo, ghi một target BKT và cập nhật đúng card. Lượt sai độc lập có residual âm. Update BKT dùng posterior và transition, không kiểm sai bằng giả định `pKnown` luôn giảm. T11 tạo hai evidence đã xác minh rõ ý nghĩa, written và acoustic speaking, rồi kiểm hai skill tách rời.
- T16 kiểm graph thiếu cạnh treo/cycle ở prerequisite, cả 24 task, cold start và task đã học đủ điều kiện. T17 kiểm một target primary mặc dù task có nhiều content tags. T20 kiểm due backlog cap.
- T18 dùng storage có lỗi ghi được chèn vào trước thay thế atomic. T19 đọc snapshot legacy và dùng byte riêng cho Board/Talk/preferences. T24 giữ receipt duy nhất khi revision trùng hoặc khác. Phase 1 chưa kiểm crash của native storage hay multi-tab trên browser thiếu Web Locks.
- T21 kiểm một action đúng nguồn được giữ và proposal cũ bị lọc khi đổi chủ đề/revision. Gemini native audio được giữ từ code và luồng browser blocked-fixture. Mic thật, provider audio và timing sau self-repair chưa có bằng chứng.
- T23 so với hằng số 4-rating được tính độc lập bằng Decimal từ công thức FSRS-4.5, đối chiếu difficulty, stability, interval, lapse, learning/relearning, same-day, early/late, timezone và maximum. Hành vi step là policy SEED. [FSRS-4.5](https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm#fsrs-45).

### Lệnh browser

Dùng PowerShell trong repo với export path tạm. Mỗi script có thư mục evidence riêng. Chạy với dữ liệu fixture bất cứ lúc nào mà không cần key.

```powershell
$env:pnpm_config_verify_deps_before_run = 'false'
$env:SEED_TEST_WEB_DIST = Join-Path $env:TEMP 'seed-phase1-0014500-final-web'
pnpm --filter @seed/mobile exec expo export --platform web --output-dir $env:SEED_TEST_WEB_DIST
$env:SEED_TEST_EVIDENCE_DIR = Join-Path $env:TEMP 'seed-phase1-browser-board'
node scripts/verify-wonder-board-v3-sessions.mjs
$env:SEED_TEST_EVIDENCE_DIR = Join-Path $env:TEMP 'seed-phase1-browser-talk'
node scripts/verify-seed-talk-browser.mjs
```
