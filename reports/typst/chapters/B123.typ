= ĐẶT VẤN ĐỀ, TỔNG QUAN VÀ MỤC TIÊU NGHIÊN CỨU

== Bối cảnh và khoảng trống thực tiễn

Tỉnh Khánh Hòa mới (hợp nhất Khánh Hòa và Ninh Thuận theo Nghị quyết 202/2025/QH15 và 1667/NQ-UBTVQH15) có diện tích trên 8.500 km#super[2] gồm 65 đơn vị hành chính cấp cơ sở. Địa hình dốc đứng từ dãy núi phía Tây (đỉnh Hòn Giao trên 2.060 m, Hòn Bà 1.578 m) xuống đồng bằng duyên hải hẹp như Nha Trang, Diên Khánh, Ninh Hòa và Phan Rang – Tháp Chàm (Hình 1). Trong các trận bão lớn như bão số 12 *Damrey* (11/2017, mưa trên 350 mm, đỉnh lũ trạm Đồng Trăng đạt 12,18 m vượt Báo động 3 là 1,18 m [1], [2]), lũ trên các sông ngắn và dốc lên nhanh và tràn đồng bằng hạ lưu.

#figure(
  image("../assets/study_area_map.png", width: 48%),
  caption: [Khu vực nghiên cứu Khánh Hòa – Ninh Thuận (địa hình Dual-DEM, sông cấp Strahler ≥ 3, 12 trạm thủy văn, 10 hồ chứa và phân vùng chia tập GeoAI).],
)

== Tổng quan nghiên cứu và so sánh công cụ

Trên thế giới và tại Việt Nam, nhiều nghiên cứu đã chứng minh hiệu quả của chỉ số *HAND* (độ cao tương đối so với lòng dẫn gần nhất) trong lập bản đồ ngập nhanh quy mô lưu vực như Nobre và cộng sự (2011) [3]. Trong lĩnh vực học máy thủy văn, thuật toán cây quyết định và *Random Forest* thường được ứng dụng để đánh giá độ nhạy cảm ngập và lũ quét. Về truyền thông rủi ro, Macchione và cộng sự (2019) [4] chỉ ra rằng chuyển từ bản đồ 2D tĩnh sang môi trường WebGL 3D giúp người không chuyên nhận diện độ dốc và vùng trũng trực quan hơn.

Bảng 1 đối chiếu tính năng giữa *FVM 3D* và ba nhóm công cụ phổ biến hiện nay (cổng giám sát thiên tai trong nước *VNDMS/VRAIN*, trang thời tiết *Windy* và bộ công cụ GIS/thủy lực *QGIS/HEC-RAS*). Cần lưu ý rằng QGIS là phần mềm GIS tổng quát chứ không phải mô hình thủy lực; rào cản của QGIS và HEC-RAS đối với người dùng phổ thông là yêu cầu chuyên môn kỹ thuật và khâu chuẩn bị dữ liệu đầu vào phức tạp.

#figure(
  table(
    columns: (1.05fr, 1.35fr, 1.4fr),
    align: (left, left, left),
    table.header([Nhóm công cụ], [Ưu điểm chính], [Hạn chế với người dùng phổ thông]),
    [VNDMS, VRAIN], [Số liệu quan trắc mưa, mực nước chính thức theo thời gian thực.], [Hiển thị chủ yếu dạng bản đồ 2D và bảng điểm; ít trực quan hóa độ dốc địa hình 3D.],
    [Windy], [Dễ mở trên web/điện thoại; theo dõi hướng gió, mây và lượng mưa trực quan.], [Không có lớp sông, hồ chứa địa phương hay phân tích vùng ngập theo lưu vực.],
    [QGIS, HEC-RAS], [Chuyên sâu phân tích không gian (QGIS) và giải thủy động lực 1D–2D chi tiết (HEC-RAS).], [Đòi hỏi đào tạo chuyên môn, chuẩn bị dữ liệu phức tạp; khó chia sẻ tương tác nhanh.],
    [FVM 3D (đề tài)], [Chạy trực tiếp trên trình duyệt; hợp nhất DEM 3D, sông, hồ và ràng buộc HAND.], [Mới là nguyên mẫu học tập – nghiên cứu; độ phân giải chưa tới từng tuyến phố.],
  ),
  caption: [So sánh tính năng giữa FVM 3D và các nhóm công cụ hiện có.],
)

== Luận điểm cốt lõi, đóng góp và giả thuyết

*Phạm vi và luận điểm chính:* Thay vì dàn trải theo mọi tính năng phụ trợ, luận điểm trung tâm của đề tài là: *phân vùng kịch bản hạ lưu kết hợp bộ lọc HAND và tràn bờ liên thông trên bản đồ 3D nhẹ cho IoU cao hơn phương pháp dâng nước phẳng (bathtub), trong đó bộ lọc HAND đóng góp thêm cải thiện ở rìa vùng cao*. Các tính năng khác (xem trắc diện mặt đất, công cụ vẽ sông, định vị GPS cục bộ, xuất mẫu báo cáo SitRep) đóng vai trò công cụ hỗ trợ thao tác trên cùng một nền tảng.

*Tính mới và đối tượng sử dụng:* Đề tài kết hợp đồng thời hai lớp DEM (FABDEM bỏ tán phủ và NASADEM bề mặt), cắt biên phẳng ngoài ranh giới tỉnh Khánh Hòa mới và lưới liên thông thủy lực trên một ứng dụng web mở không cần cài đặt. Đối tượng phục vụ là học sinh trung học (học địa lý – STEM địa phương), người dân vùng trũng tìm hiểu đặc điểm địa hình và cán bộ cơ sở tham khảo trực quan.

*Giả thuyết kiểm chứng (dạng so sánh):* Đề tài kiểm tra ba giả thuyết so sánh trực tiếp thay vì đặt ngưỡng tùy ý:
+ *H1 (Nén và sai số):* Hạ mẫu lưới 30 m kết hợp mã hóa `Int16 Base64` giảm mạnh dung lượng truyền tải so với GeoTIFF gốc trong khi giữ sai số hạ mẫu đồng bằng dưới 1 m so với DEM nguồn.
+ *H2 (Phân vùng thủy văn + lọc HAND vs dâng phẳng):* Kịch bản phân vùng hạ lưu kết hợp bộ lọc HAND và tràn bờ liên thông đạt chỉ số giao trên hợp (IoU) cao hơn mức IoU tốt nhất cũng như mức đồng diện tích của phương pháp dâng nước phẳng (`bathtub`) khi đối chiếu tham chiếu Sentinel-1 SAR.
+ *H3 (Học máy vs ngưỡng đơn biến):* Mô hình Random Forest đạt điểm F1 cao hơn rõ rệt các luật ngưỡng đơn lẻ dựa trên riêng HAND hoặc riêng cao độ khi cùng tối ưu ngưỡng trên tập thẩm định.

Bảng 2 tóm tắt các thuật ngữ viết tắt xuất hiện trong báo cáo.

#figure(
  table(
    columns: (1.05fr, 2.45fr),
    align: (left, left),
    table.header([Thuật ngữ], [Ý nghĩa]),
    [`DTM`, `DSM`, `Int16`, `Base64`], [Mô hình mặt đất trần (DTM) và bề mặt có tán phủ (DSM); số nguyên 2 byte và mã hóa văn bản.],
    [`Strahler`, `HAND`], [Cấp phân nhánh sông; độ cao của một điểm so với mặt nước lòng dẫn gần nhất theo hướng thoát.],
    [`bathtub`, `Priority-Flood`], [Dâng nước phẳng theo cao độ tuyệt đối; thuật toán duyệt hàng đợi ưu tiên xử lý trũng và liên thông.],
    [`SAR`, `IoU`, `GEE`], [Ảnh radar Sentinel-1; chỉ số giao trên hợp; nền tảng điện toán đám mây Google Earth Engine.],
    [`RP10/50/100`, `MNDBT`], [Kịch bản lũ chu kỳ lặp 10/50/100 năm; mực nước dâng bình thường của hồ chứa.],
    [`MAE`, `RMSE`, `NSE`], [Sai số tuyệt đối trung bình; căn bậc hai sai số toàn phương trung bình; chỉ số Nash–Sutcliffe.],
    [`Accuracy`, `F1`, `ROC/PR-AUC`], [Tỷ lệ phân loại đúng; trung bình điều hòa Precision–Recall; diện tích dưới đường cong ROC và Precision–Recall.],
    [`Random Forest`, `Persistence`], [Mô hình tổ hợp nhiều cây quyết định; mô hình nền dự báo bằng cách giữ nguyên giá trị hiện tại.],
    [`POI`, `SitRep`], [Điểm hạ tầng xung yếu (trường học, trạm y tế, cầu); mẫu báo cáo tình huống.],
  ),
  caption: [Bảng chú giải thuật ngữ dùng trong báo cáo.],
)
