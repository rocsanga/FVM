= LÍ DO CHỌN ĐỀ TÀI VÀ TỔNG QUAN VẤN ĐỀ NGHIÊN CỨU

== Tính cấp thiết thực tiễn

Khu vực Nam Trung Bộ, đặc biệt là không gian liên lưu vực Khánh Hòa – Ninh Thuận (nay hợp nhất thành tỉnh Khánh Hòa mới với diện tích hơn 8.500 km#super[2]), sở hữu đặc thù địa hình phân bậc mạnh và hẹp ngang: dãy núi cao phía Tây (Hòn Giao trên 2.000 m, Hòn Bà 1.578 m, vùng núi Phước Bình – Bác Ái) chuyển tiếp rất nhanh xuống các đồng bằng ven biển nhỏ hẹp (Nha Trang, Diên Khánh, Ninh Hòa, Cam Lâm, Phan Rang – Tháp Chàm) và hệ thống đầm vịnh (Vân Phong, Nha Trang, Cam Ranh, Đầm Nại). Khi xuất hiện mưa lớn cường suất cao hoặc hoàn lưu bão – điển hình như bão số 12 (Damrey, tháng 11/2017) – thời gian tập trung lũ trên các lưu vực sông Cái Nha Trang, sông Dinh Ninh Hòa, sông Cái Phan Rang và sông Lu diễn ra rất ngắn, kết hợp xả điều tiết hồ chứa và triều cường ven biển gây ngập sâu vùng hạ lưu.

Trong thực tế tiếp cận thông tin phòng chống thiên tai ở quy mô cộng đồng và trường học, các lớp dữ liệu quan trọng như bản đồ địa hình raster, mạng lưới sông ngòi, dung tích và mực nước hồ chứa, lượng mưa dự báo, vùng ngập lịch sử và danh sách điểm sơ tán thường nằm rời rạc ở nhiều trang thông tin, định dạng bảng biểu hoặc bản đồ 2D tĩnh. Sự tách rời này khiến người dùng khó hình dung mối liên hệ trực tiếp giữa *địa hình 3D* (độ cao, độ dốc, vùng trũng ven sông) với *diễn biến thủy văn* tại đúng vị trí mình quan tâm.

== Tổng quan các giải pháp hiện có và khoảng trống nghiên cứu

Khảo sát các nhóm công cụ hiện hành cho thấy hai cực phân hóa rõ rệt:

#figure(
  text(size: 11.5pt)[
    #table(
      columns: (1.1fr, 1.4fr, 1.4fr),
      align: (left, left, left),
      table.header([*Nhóm công cụ*], [*Ưu điểm chính*], [*Hạn chế đối với tiếp cận cộng đồng*]),
      [Phần mềm GIS & thủy lực chuyên ngành (QGIS, ArcGIS, HEC-RAS)],
      [Phân tích không gian sâu; giải phương trình thủy động lực 1D–2D chi tiết phục vụ kỹ thuật chuyên môn.],
      [Đòi hỏi cài đặt nặng, cấu hình phần cứng cao, kỹ năng vận hành chuyên sâu; không thuận tiện chia sẻ tức thời qua web.],
      [Ứng dụng thời tiết & bản đồ 2D đại chúng (Windy, bản đồ ảnh vệ tinh phổ thông)],
      [Giao diện thân thiện, cập nhật khí tượng nhanh, chạy trực tiếp trên trình duyệt hoặc điện thoại.],
      [Thiếu bối cảnh địa hình 3D chi tiết theo lưu vực địa phương, thiếu thông số hồ chứa – mặt cắt sông – điểm sơ tán tích hợp.],
      [*Hướng tiếp cận của FVM 3D*],
      [Chạy trực tiếp trên trình duyệt (WebGL 3D), tích hợp đa lớp địa hình – thủy văn – kịch bản ngập – tra cứu tọa độ và biên tập sông suối.],
      [Độ phân giải lưới web bị giới hạn để tối ưu tốc độ tải; không thay thế mô hình thủy lực nghiệp vụ và cảnh báo chính thức.],
    )
  ],
  caption: [So sánh định vị giải pháp của nền tảng web FVM 3D với các nhóm công cụ hiện có.],
)

Từ khoảng trống trên, việc nghiên cứu xây dựng một nền tảng WebGIS 3D gọn nhẹ, đồng nhất hóa dữ liệu theo cùng hệ tọa độ địa lý WGS84 và thực thi tra cứu/suy luận ngay phía trình duyệt là hướng đi khả thi, có ý nghĩa giáo dục và nghiên cứu ứng dụng rõ ràng.

== Mục tiêu, đối tượng và phạm vi nghiên cứu

*Mục tiêu tổng quát:* Thiết kế, lập trình và kiểm thử ứng dụng web *FVM 3D* cho phép trực quan hóa địa hình 3D, theo dõi thông tin thủy văn – hồ chứa, mô phỏng kịch bản ngập theo thời gian và hỗ trợ tra cứu vị trí trong phạm vi tỉnh Khánh Hòa mới (Khánh Hòa – Ninh Thuận).

*Bốn mục tiêu kỹ thuật cụ thể:*
+ Chuẩn hóa và nén dữ liệu địa hình Dual-DEM 30 m (FABDEM/NASADEM), đo sâu GEBCO 2026 và các lớp vector GeoJSON sao cho tệp lưới DEM dưới 3,0 MB và truy vấn độ cao đạt độ trễ dưới 0,01 ms/truy vấn.
+ Xây dựng kiến trúc phần mềm web 3 tầng sạch (_Clean 3-Tier_), bảo đảm kiểm tra kiểu tĩnh TypeScript 0 lỗi, phân tách rõ ràng giữa dữ liệu, mô hình tính toán và lớp đồ họa WebGL MapLibre GL JS.
+ Triển khai các mô-đun tính toán địa hình – thủy văn (nội suy song tuyến tính, mặt cắt 3D, SCS-CN, Manning 1D, nội suy mặt nước HAND 2D, phát hiện điểm nguy hiểm, định vị điểm sơ tán), phân hệ AI/GeoAI và xưởng biên tập sông suối trực tuyến.
+ Thực hiện kiểm thử tự động toàn diện các phân hệ, đo đạc hiệu năng thực tế và đánh giá trung thực mức độ tin cậy cũng như giới hạn của từng mô hình.

*Phân định phạm vi phần việc và tài nguyên tham khảo:* Các bộ dữ liệu mở toàn cầu và thư viện mã nguồn mở (FABDEM v1.2, NASADEM, GEBCO 2026, RiverATLAS, LakeATLAS, Open-Meteo API, MapLibre GL JS, React, Scikit-Learn) là tài nguyên khoa học tham khảo do các tổ chức quốc tế công bố, không phải dữ liệu do học sinh tự đo đạc hay thư viện do học sinh sáng tạo. Phần việc của tác giả tập trung vào: lựa chọn và kiểm định cấu trúc dữ liệu theo địa bàn nghiên cứu, viết kịch bản tiền xử lý/nén lưới DEM, thiết kế kiến trúc phần mềm 3 tầng, lập trình toàn bộ giao diện WebGIS 3D cùng các mô-đun tính toán/biên tập, xây dựng bộ kiểm thử tự động và thực hiện đánh giá khoa học.

= CÂU HỎI NGHIÊN CỨU, VẤN ĐỀ VÀ GIẢ THUYẾT KHOA HỌC

== Vấn đề nghiên cứu

Bài toán trung tâm của đề tài là: _Làm thế nào để thu gọn, chuẩn hóa và kết hợp đồng bộ dữ liệu địa hình số, đo sâu ven bờ, mạng lưới sông hồ, thông số trạm – hồ chứa, khí tượng và mô hình học máy vào một ứng dụng web 3D chạy hoàn toàn trên trình duyệt, sao cho người dùng có thể quan sát trực quan, tra cứu tức thời theo tọa độ và nhận diện rõ ranh giới giữa dữ liệu quan trắc với kịch bản mô phỏng?_

Về mặt kỹ thuật, bài toán này đối mặt đồng thời ba thách thức: (1) dung lượng dữ liệu raster địa hình gốc rất lớn so với băng thông trình duyệt web; (2) cần kiến trúc phần mềm đủ mạch lạc để kết hợp nhiều lớp đồ họa WebGL 3D mà không làm nghẽn khung hình hay rối mã nguồn; và (3) cần duy trì tính minh bạch khoa học khi trình bày các kết quả mô phỏng ngập hoặc suy luận học máy.

== Hệ thống câu hỏi nghiên cứu

*Câu hỏi 1 (Về kiến trúc và hiệu năng WebGIS 3D):* Có thể nén dữ liệu địa hình Dual-DEM (FABDEM/NASADEM) cùng các lớp vector thủy văn, ranh giới 65 đơn vị hành chính và mặt nạ che vùng ngoài thành một ứng dụng web 3D phản hồi tức thời trên trình duyệt phổ thông (độ trễ tra cứu cao độ $< 0,01$ ms và dung lượng lưới $< 3,0$ MB) hay không?

*Câu hỏi 2 (Về mô hình địa hình – thủy văn trên web):* Lưới cao độ đã hạ mẫu kết hợp với nội suy song tuyến tính, quan hệ dòng chảy mặt SCS-CN, thủy lực mặt cắt Manning 1D và nội suy mặt nước tương đối HAND 2D cung cấp được những thông tin phân tích định lượng nào, đồng thời tồn tại các nguồn sai số và giới hạn vật lý gì cần thông báo tường minh cho người dùng?

*Câu hỏi 3 (Về học máy và quy chuẩn kiểm định dự báo):* Hai hướng ứng dụng học máy trong hệ thống – đánh giá rủi ro tại tọa độ (GeoAI) và dự báo mực nước đa trạm theo khung trượt 96 giờ – đạt hiệu quả ra sao theo các thước đo khách quan (Accuracy, F1, NSE, RMSE, MAE), tại sao sai số thay đổi theo tầm dự báo và cần thiết kế thực nghiệm độc lập nào trước khi xem xét ứng dụng nghiệp vụ?

== Giả thuyết khoa học

Đề tài xây dựng hai giả thuyết tách biệt nhằm phân rõ phạm vi đã kiểm chứng kỹ thuật với phạm vi cần kiểm định thực địa:

*Giả thuyết 1 (Về khả năng tích hợp hệ thống và hiệu năng trình duyệt):* Nếu dữ liệu địa hình Dual-DEM được hạ mẫu hợp lý, mã hóa dạng số nguyên 16 bit (Int16 Base64) nạp trực tiếp vào bộ nhớ RAM của trình duyệt và các lớp chức năng được tổ chức theo kiến trúc 3 tầng tách biệt (Data – Logic – View), ứng dụng web sẽ hiển thị đồng thời địa hình 3D, mạng lưới sông ngòi, trạm – hồ chứa và kịch bản ngập với tốc độ tra cứu cao độ và suy luận dưới ngưỡng thời gian thực ($< 0,01$ ms cho DEM và $< 50$ ms cho AI/GeoAI).

*Giả thuyết 2 (Về độ tin cậy dự báo thủy văn – ngập lụt):* Các công thức thủy văn đơn giản hóa (SCS-CN, Manning 1D, HAND 2D) và mô hình học máy huấn luyện trên chuỗi dữ liệu mở/tổng hợp có thể tái hiện xu hướng không gian (vùng trũng ven sông có rủi ro cao hơn vùng núi cao) và dự báo mực nước ngắn hạn (+1 giờ đến +3 giờ) nhờ tính tự tương quan mạnh; tuy nhiên, độ chính xác dự báo dài hạn (+12 giờ đến +72 giờ) và bản đồ ngập thực tế chỉ có thể được xác nhận sau khi có chuỗi quan trắc thực đo nhiều năm từ cơ quan khí tượng thủy văn, lịch xả hồ chứa thực tế và đối chiếu độc lập theo không gian – thời gian.
