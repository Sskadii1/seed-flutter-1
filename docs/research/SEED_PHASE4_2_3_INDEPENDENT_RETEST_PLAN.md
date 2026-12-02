# Phase 4.2.3 · Kế hoạch tái kiểm độc lập

Agent QA độc lập mở build được ghi trong báo cáo validation qua Computer Use. Dùng profile riêng, dữ liệu giả, consent tắt và tách hai origin. Ghi URL, hash bundle, viewport, phiên bản, đúng loại đầu vào, ảnh trước/sau và bước tái lập. Cho từng test PASS, PARTIAL, FAIL hoặc BLOCKED với phạm vi. Gate B và C2–C5 theo cổng riêng.

1. Tạo tới 11 bảng và kiểm từng ID marker qua reload. Khi nguồn I/O bị lỗi trong fixture biệt lập, kiểm đang lưu, ghi lỗi, biển cảnh báo reload, bản cũ và retry/export. Chạy đổi bảng trong lúc phân tích, sao lưu trước khi cố ý gây lỗi.
2. Vẽ hai nét khác hướng/màu, tẩy nét đầu, undo/redo, xác nhận nét khác giữ nguyên. Thử tẩy vùng, lasso nhiều điểm, dời, co giãn, sửa/xoá chữ gõ, nhánh redo mới và reload.
3. Gõ cặp đúng/sai tiếng Anh và tiếng Hàn, kiểm không có lời khen sai. Thử `Hi` bằng chuột và `Hi!`, `Thank you!` và `Come in!` bằng text. Xin bản dịch “Hi” riêng và kiểm nghĩa/register đúng.
4. Kiểm ghi chú vàng chồng `eat a apple` ở 92%, marker có dùng được để mở note đúng, note được bố trí lại khi vẽ over cloud, tspan, arrow và marker. Đổi pan, zoom 45/75/92/100/150/200 và reload.
5. Tạo text NFC/NFD, kiểm dấu, đ/Đ, ký hiệu, sửa và tải PNG qua nút thực. Thử toolbar desktop rộng/hẹp, tablet và mobile. Kiểm Auto → Chỉ Hàn → Chỉ Anh → Auto khi có notes và request đang chờ.
6. Đo latency từ nét/text commit tới dấu hiệu đầu và hoàn thành, báo số mẫu và phân phối khi đủ. Thử hoạt ảnh, ưu tiên input người thật khi được phép. so trace để phân biệt raw ink, typed, renderer-only, trusted transcript và provider.
7. Quyền người viết tay thật, live Vision và ngân sách phải thuộc phiên duyệt riêng. Không ghi kết quả từ renderer fixture thành HWR. Nghiên cứu hiệu quả học và Apple Pencil/touch cần môi trường phù hợp.

[Phase 4.2.1 PARTIAL](SEED_PHASE4_2_1_AUTONOMOUS_QA_REPORT.md) · [Trạng thái kỹ thuật](SEED_PHASE4_2_2_VALIDATION_REPORT.md)
