= THIẾT KẾ VÀ PHƯƠNG PHÁP NGHIÊN CỨU

== Phạm vi và phần việc trong dự án

Đề tài tập trung vào ứng dụng phần mềm và dữ liệu địa không gian cho khu vực Khánh Hòa – Ninh Thuận. Trong phạm vi phần việc của người thực hiện, sản phẩm được tổ chức thành các bước: lựa chọn dữ liệu dùng để khảo sát; xây dựng lưới và lớp đối tượng; lập trình bản đồ, dịch vụ và giao diện; thử nghiệm các thao tác; đối chiếu kết quả với tài liệu và nhận diện hạn chế. Dữ liệu NASADEM và các thư viện nền tảng là tài nguyên tham khảo, không phải dữ liệu do học sinh trực tiếp đo hay công nghệ do học sinh tạo ra.

Thiết kế gồm ba lớp: dữ liệu JSON/GeoJSON và tile bản đồ; dịch vụ nạp, tra cứu và tính toán; giao diện bản đồ 3D và bảng thông tin. Các lớp liên kết theo tọa độ kinh độ, vĩ độ. \
Xây dụng mô hình AI dự báo lũ lụt, ngập lụt cho phép người dùng tra cứu thông tin tại địa điểm trên bản đồ
Thu thập toàn bộ dữ liệu cần thiết cho dự án : NASADEM , FABDEM , GEBCO , OPEN METEO , RIVER-ATLAS , LAKE-ATLAS

== Thu thập và xử lý dữ liệu

Siêu dữ liệu của lưới địa hình ghi nguồn NASADEM [1], độ phân giải nguồn 30,8 m, hệ số hạ mẫu 8 và bước lưới khoảng 247,4 m. Lưới có 699 hàng, 519 cột; phạm vi ghi trong tệp từ 108,5173611 đến 109,66875° Đông và 11,2990278 đến 12,8504167° Bắc. Cao độ được lưu dưới dạng số nguyên 16 bit, mã hóa Base64 để nạp vào bộ nhớ ứng dụng.

Các tập dữ liệu trạm, hồ, sông, vùng ngập và điểm sơ tán được tổ chức bằng JSON/GeoJSON [3]. Các thuộc tính cần kiểm tra gồm tọa độ, tên, đơn vị, nguồn, thời gian và tính đầy đủ.

== Xác định giải pháp và trình tự thực hiện

Trước hết xác định phạm vi theo biên lưới, kiểm tra dữ liệu raster và các lớp địa lý, sau đó xử lý dữ liệu thành cấu trúc gọn phù hợp để tải trên web. Tiếp theo dựng bản đồ nền, bổ sung lớp địa hình 3D và các đối tượng theo tọa độ; thiết kế dịch vụ tra cứu và giao diện cho người dùng. Cuối cùng kết hợp kịch bản, khảo sát hành vi theo tọa độ, xem xét kết quả và ghi lại giới hạn.

Giải pháp sử dụng lưới tải sẵn thay cho việc đọc toàn bộ raster ở mỗi lần truy vấn; dùng các thành phần bản đồ theo lớp để có thể bật, tắt hoặc chọn đối tượng. Đây là thiết kế của sản phẩm được khảo sát, không khẳng định mọi thao tác đã được nghiệm thu. Mỗi phiên bản dữ liệu cần lưu tên nguồn, phạm vi, ngày xử lý và script tương ứng để có thể tái lập.

== Mô hình và thuật toán

*Nội suy cao độ:* với tọa độ trong phạm vi lưới, dịch vụ tính hàng và cột liên tục, lấy bốn nút lân cận rồi nội suy song tuyến tính. Nếu $d_x$, $d_y$ là độ lệch trong ô và $h_(00)$, $h_(10)$, $h_(01)$, $h_(11)$ là cao độ các nút thì:

$
  h = (1-d_y) ((1-d_x) h_(00) + d_x h_(10))
  + d_y ((1-d_x) h_(01) + d_x h_(11)).
$



*Dòng chảy mặt:* một hàm sử dụng quan hệ SCS-CN [2] với mưa $P$, chỉ số đường cong $C N$ và $S = 25400 / (C N) - 254$. Khi $P <= 0.2 S$ thì $Q = 0$; nếu không, $Q = (P - 0.2 S)^2 / (P + 0.8 S)$. Các đại lượng $P$, $S$, $Q$ có đơn vị mm. Quan hệ này không tự tính thời điểm lũ đến hoặc độ sâu ngập ở từng vị trí.

*Kịch bản và GeoAI:* giao diện thể hiện các mốc T+1, T+3, T+6, T+12 và T+24 giờ. Một hàm đánh giá vị trí kết hợp điểm hiệu chuẩn, đặc trưng ước tính và quy tắc có trọng số.

*Thực nghiệm học máy :* xây dựng tập đặc trưng và nhãn ngập có nguồn, thời điểm và điều kiện thu thập rõ ràng; kiểm tra dữ liệu thiếu và phân chia độc lập theo khu vực hoặc thời gian. Huấn luyện một mô hình tham chiếu và Random Forest chỉ trên tập huấn luyện, điều chỉnh tham số trên tập xác nhận và đánh giá một lần trên tập kiểm thử độc lập. Lưu mã, dữ liệu, siêu tham số, phiên bản và ma trận nhầm lẫn; báo cáo Precision, Recall, F1 và bất định khi phù hợp.



== Thiết kế kiểm tra và xử lý rủi ro

Để kiểm tra phần mềm, cần ghi phiên bản mã, điều kiện chạy và kết quả của từng lệnh kiểm tra kiểu, bộ kiểm thử và bản dựng. Kiểm tra tra cứu cao độ với điểm trong và ngoài lưới, các điểm biên, lưới chưa nạp và các điểm có giá trị tham chiếu đã kiểm chứng.

Các trường hợp thực nghiệm dự kiến gồm: đối chiếu bốn góc ô và điểm giữa với phép tính nội suy thủ công; kiểm tra trạng thái tọa độ ngoài biên và khi dữ liệu chưa sẵn sàng; thay đổi lượng mưa, hệ số đường cong và mốc thời gian để kiểm tra sự thay đổi đầu ra; so sánh điểm sơ tán được chọn với phép tính Haversine độc lập. Với mỗi trường hợp phải lưu đầu vào, kết quả mong đợi, kết quả thực tế và điều kiện chạy; chưa có bảng kết quả thực nghiệm mới để xác nhận ở đây.

Để đánh giá hiệu năng, thiết kế phép đo ít nhất 5.000 tọa độ hợp lệ được chọn ngẫu nhiên; ghi thiết bị, cách đo, thời gian tổng chia số truy vấn và phân bố kết quả. Với hàm GeoAI cần thử nhiều tọa độ và hệ số mưa, ghi số mẫu, thời gian và giá trị lớn nhất. Các ngưỡng dưới 0,01 ms/truy vấn DEM và dưới 50 ms/tọa độ GeoAI

Để kiểm định nguy cơ ngập, cần dữ liệu mưa, mực nước, vận hành hồ và ranh giới ngập có thời gian và nguồn rõ ràng. Tách dữ liệu hiệu chỉnh khỏi dữ liệu đánh giá theo không gian và thời gian; đối chiếu vùng dự báo với vùng quan sát cùng hệ tọa độ và thời điểm.
