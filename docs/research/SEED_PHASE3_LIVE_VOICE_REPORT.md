# Phase 3 · Chẩn đoán SEED Talk

## Đường âm thanh

SEED Talk dùng WebSocket native của Gemini Live, phát PCM đầu ra trực tiếp qua Web Audio và xử lý phụ đề như một kênh song song. Cấu hình repo dùng `gemini-3.8-live`. DeepSeek `deepseek-flash` xử lý nhiệm vụ sư phạm được delegate theo lượt. Prompt được bổ sung danh sách mục đã giới thiệu từ Unit 1 baseline, gồm lời chào, tự giới thiệu, 은/는 và 이에요/예요. Người học vẫn có thể chuyển chủ đề trong Free Speech. [Gemini 3.8 Live](https://aistudio.google.com/docs/models/gemini-3.8-live) · [Live API](https://aistudio.google.com/api-reference/live) · [DeepSeek API](https://api-docs.deepseek.com/updates/)

Kiểm tra cục bộ xác nhận các tên `GEMINI_API_KEY`, `GEMINI_LIVE_MODEL`, `DEEPSEEK_API_KEY` và `DEEPSEEK_MODEL` có mặt trong cấu hình máy. Chạy regression qua endpoint fixture với credential provider tắt.

## Kiểm trong giao diện

Mở **SEED Talk → Cài đặt → Developer Diagnostics (Runtime Truth)** trước khi bắt đầu phiên. Panel hiện lifecycle, mic, playback, PCM gửi và số frame bỏ vì backpressure, bytes PCM, chunks nhận/phát, các lượt người học chốt theo ID, `turnComplete`, số lần resume, gói lỗi và delegations. PCM gửi hiện theo đợt và chốt khi ngắt kết nối. Dữ liệu diagnostics gồm số đếm, trạng thái và thời gian.

- Setup đo từ lúc bắt đầu lấy token đến sự kiện `setupComplete`. First PCM tính cùng mốc đến gói PCM đầu tiên. EOT tính từ lúc nhận `ACTIVITY_END` phía client đến gói PCM kế tiếp khi có cặp mốc hợp lệ. Mốc EOT gộp truyền tải và xử lý provider. Queue/playback đo ở client, tách khỏi thời điểm provider gửi.
- Báo median, p95 và cỡ mẫu khi có các lượt đủ mốc. Một lượt có nhiều chunk vẫn chỉ tạo mẫu EOT ở chunk đầu. Kiểm âm nghe được bằng người vận hành và đối chiếu với chunks phát, stall, underrun, interruption, stale chunks và thiếu lượt.
- Khi thực hiện bài kiểm, gắn nguồn `BROWSER_FIXTURE` cho gateway, mic hoặc socket giả và `PHYSICAL_MIC_OPERATOR` sau khi người dùng xác nhận thiết bị và phiên provider thật. Cùng dạng runtime event có thể đến từ fixture trong bộ kiểm thử.

## Checklist 5–10 phút bằng mic thật

1. Người dùng xác nhận quyền microphone, giới hạn chi phí và thời lượng trước Start Call. Ghi tên model, thiết bị, trình duyệt, thời gian và nguồn evidence. Sau kết nối, kiểm mic hoạt động và PCM hai chiều.
2. Nói hai câu tiếng Việt tự nhiên. Chấm mức phù hợp với nghĩa và việc AI dùng thông tin từ lượt trước.
3. Chuyển sang tiếng Hàn, yêu cầu nói chậm rồi giải thích bằng tiếng Việt. Kiểm lời nói thực tế đổi ngôn ngữ và tốc độ theo yêu cầu.
4. Nói cùng một câu ở hai lượt khác nhau. Đối chiếu hai lượt chốt. Ngập ngừng giữa câu khác, đánh dấu nếu AI bắt đầu trả lời sớm.
5. Chen ngang khi AI đang nói. Ghi thời gian từ interruption đến playback dừng; kiểm âm cũ có phát lại và câu mới có được trả lời.
6. Chuyển sang chủ đề khác rồi hỏi một điểm ngữ pháp. Ghi mức chọn lọc sửa lỗi, chất lượng giải thích và khả năng quay lại hội thoại. Đánh giá mẫu mới hoàn toàn chưa biết tiếng Hàn và một mẫu đã được giới thiệu.
7. End Call. Kiểm lifecycle kết thúc, playback idle và mic được giải phóng trên trình duyệt và hệ điều hành. Ghi missed turns, false interruptions và dropout. Dùng thang 1–5 có tiêu chí cho độ đúng nghĩa, tự nhiên, chờ lượt, chuyển ngôn ngữ và dạy học. Ghi trường hợp khó theo từng lượt bằng dữ liệu tối thiểu.

## Phát âm và trạng thái

Azure Pronunciation Assessment là đường tùy chọn. Phiên chấm cần quyền gửi audio, WAV phù hợp, locale `ko-KR`, tính năng đúng cho locale, câu chuẩn khi rubric yêu cầu và đầu ra âm học hợp lệ. `ko-KR` phải được kiểm theo từng feature và cấu hình dịch vụ. Conversation PCM và transcript không cung cấp điểm âm vị đã xác minh. [Locale và tính năng Azure](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=pronunciation-assessment) · [Pronunciation Assessment](https://learn.microsoft.com/azure/ai-services/speech-service/how-to-pronunciation-assessment)

`LIVE_HUMAN_TEST_NOT_VERIFIED`. Số phiên mic vật lý được xác nhận trong Phase 3 là 0 và chi phí API phát sinh là 0. Không có phân phối latency live hoặc điểm phát âm để báo.
