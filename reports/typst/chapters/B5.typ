= TIẾN HÀNH NGHIÊN CỨU

== Quá trình xây dựng

Theo lịch sử phiên bản, ngày 26/10/2026 kho mã đã có cấu trúc ban đầu, dữ liệu raster và lưới địa hình. Ngày 28/10 có thay đổi bổ sung trạm thủy văn, biểu tượng và dịch vụ dữ liệu. Các thay đổi ngày 05–06/11 liên quan các giai đoạn chức năng và dịch vụ cao độ; ngày 09/11 bổ sung bộ kiểm thử và notebook kiểm tra dữ liệu.

Ngày 12/11 xuất hiện notebook tổng hợp thủy văn; ngày 16/11 có thay đổi dữ liệu sông, kế hoạch và các thành phần kịch bản ngập. Ngày 17–18/11 bổ sung báo cáo cơ bản và tài liệu mô tả. Đây là thời điểm lưu phiên bản, không nhất thiết là ngày bắt đầu, ngày hoàn thành hay bằng chứng từng cá nhân đã thực hiện mọi công việc.

== Phân tích dữ liệu và kiểm tra mô hình

Khi khảo sát tệp lưới hiện có, tổng số điểm là 362.781 và kích thước là 972.007 byte, thấp hơn giới hạn 3.000.000 byte. Số liệu này phản ánh tệp tại thời điểm kiểm tra, không xác nhận sai số cao độ. Bộ lưới và các lớp địa lý là dữ liệu đầu vào cho giao diện; cần kiểm tra độc lập nguồn gốc và độ phù hợp trước khi suy luận.

Từ siêu dữ liệu, tỉ số giữa bước lưới được ghi sau hạ mẫu và độ phân giải nguồn là xấp xỉ tám lần. Việc giảm số điểm phục vụ tải và xử lý trên web đồng thời làm giảm khả năng thể hiện chi tiết nhỏ. Cần đối chiếu các giá trị nội suy với điểm kiểm chứng, không sử dụng dung lượng hoặc bước lưới để suy ra độ chính xác.

Trong phép tính minh họa công thức SCS-CN, nếu $C N = 80$ và $P = 50$ mm thì $S = 63.5$ mm, ngưỡng tổn thất ban đầu bằng 12,7 mm và $Q$ xấp xỉ 13,8 mm. Đây là ví dụ tính theo công thức, không phải số đo hay kết quả kiểm thử thực địa của dự án.

Khảo sát mã cho thấy luồng trạm có mô phỏng biến động; các đa giác ngập và thông số kịch bản có thành phần định sẵn. Hàm so sánh vệ tinh sử dụng tỷ số giữa hai diện tích định sẵn, không tính trực tiếp phần giao và hợp không gian. Vì vậy các chỉ số trên giao diện không được trình bày như kết quả đối chiếu vệ tinh độc lập.

Kho mã có lệnh kiểm thử và kiểm tra kiểu nhưng báo cáo này chưa có bản ghi kết quả chạy mới hoặc phép đo độ trễ. Không kết luận rằng các phép kiểm thử đã đạt hay hiệu năng đã thỏa ngưỡng. Kiểm thử phần mềm đạt cũng không thay thế kiểm định dữ liệu và mô hình thủy văn.
