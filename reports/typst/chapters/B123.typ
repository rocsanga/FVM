#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")

= ĐẶT VẤN ĐỀ, TỔNG QUAN VÀ MỤC TIÊU NGHIÊN CỨU

== Bối cảnh và khoảng trống thực tiễn

Tỉnh Khánh Hòa mới có diện tích trên 8.500 km#super[2] gồm #m.study_area.admin_units đơn vị hành chính (ĐVHC) cấp cơ sở. Địa hình dốc đứng từ dãy núi phía Tây (đỉnh Hòn Giao trên 2.060 m, Hòn Bà 1.578 m) xuống đồng bằng duyên hải hẹp như Nha Trang, Diên Khánh, Ninh Hòa và Phan Rang – Tháp Chàm (Hình 1). Trong các trận bão lớn như bão số 12 Damrey (11/2017, mưa trên 350 mm, đỉnh lũ trạm Đồng Trăng đạt 12,18 m vượt Báo động 3 là 1,18 m [1], [2]), lũ trên các sông ngắn và dốc lên nhanh, tràn đồng bằng hạ lưu.

#figure(
  image("../assets/study_area_map.png", width: 98%),
  caption: [Khu vực nghiên cứu Khánh Hòa – Ninh Thuận (địa hình FABDEM có thang màu độ cao, thước tỷ lệ, mũi tên Bắc, sông cấp phân nhánh Strahler ≥ 3, 9 trạm thủy văn danh mục + 3 nút mô phỏng bổ sung, 10 hồ chứa và phân vùng học máy).],
)

== Tổng quan nghiên cứu và so sánh công cụ

Trên thế giới và tại Việt Nam, các hướng tiếp cận chính gồm bốn nhóm. Thứ nhất, các tổng quan mô hình ngập lụt cho thấy mô hình thủy động lực 2D đạt độ chi tiết vật lý cao nhưng nặng tính toán và khó phổ cập tới cộng đồng [17]. Thứ hai, các phương pháp dựa trên địa hình như chỉ số độ cao tương đối so với lòng dẫn gần nhất HAND [3], thuật toán làm đầy trũng ưu tiên Priority-Flood [11] và ước lượng hình học lòng dẫn từ HAND [19] giúp phân vùng trũng nhanh mà không cần lưới phần tử hữu hạn dày đặc. Thứ ba, viễn thám radar xuyên mây Sentinel-1 cho phép tách vùng ngập tự động trong điều kiện bão mây che phủ [18], rất phù hợp để đối chiếu các lớp kịch bản. Thứ tư, trong học máy và truyền thông rủi ro, Rừng ngẫu nhiên được dùng phổ biến để lập bản đồ nhạy cảm lũ [14]–[16], còn kết xuất 3D giúp người dùng phổ thông nhận biết trực quan độ sâu và độ dốc hơn bản đồ 2D [4]. Bảng 1 đối chiếu FVM 3D với các công cụ phổ biến; *điểm mới của đề tài* là tích hợp đồng thời địa hình kép FABDEM/NASADEM, giao thức cắt biên phẳng ngoài ranh giới tỉnh, lưới tràn liên thông HAND 92,8 m, chuỗi vật lý ngắn hạn và công bố trung thực cả các phép thử âm tính lên một nền tảng web 3D nhẹ cho khu vực Khánh Hòa mới.

#figure(
  table(
    columns: (1.05fr, 1.35fr, 1.45fr),
    align: (left, left, left),
    table.header([Nhóm công cụ], [Ưu điểm chính], [Hạn chế với người dùng phổ thông]),
    [VNDMS, VRAIN, NCHMF],
    [Số liệu quan trắc mưa, mực nước và bản tin nghiệp vụ chính thức theo thời gian thực.],
    [Chủ yếu hiển thị bản đồ 2D và bảng số liệu; chưa tập trung trực quan hóa địa hình 3D tương tác.],

    [Google Flood Hub, GloFAS],
    [Ước tính ngập sông quy mô lớn (Flood Hub đã phủ nhiều lưu vực tại Việt Nam, trọng tâm ĐBSCL).],
    [Tập trung sông lớn cấp quốc gia/vùng; chưa đi sâu địa hình cục bộ, hồ nhỏ và sông ngắn miền Trung.],

    [Climate Central, Windy],
    [Công cụ dâng mực nước biển 2D dễ tra cứu (Climate Central) hoặc theo dõi mưa/gió trực quan (Windy).],
    [Climate Central chỉ là dâng nước phẳng ven biển; Windy thiếu mạng sông, hồ chứa và địa hình lưu vực.],

    [QGIS, HEC-RAS],
    [Miễn phí, chuyên sâu phân tích không gian (QGIS) và giải thủy động lực 1D–2D có kết xuất 3D (HEC-RAS).],
    [Đòi hỏi đào tạo chuyên môn thủy lực và khâu chuẩn bị dữ liệu mặt cắt phức tạp; khó chia sẻ tức thời trên web.],

    [FVM 3D (đề tài)],
    [Chạy trực tiếp trên trình duyệt; tích hợp địa hình 3D, sông hồ, lọc HAND và nhãn minh bạch dữ liệu.],
    [Mới là nguyên mẫu học tập; độ phân giải chưa tới từng tuyến phố và chưa hiệu chỉnh dữ liệu thực đo.],
  ),
  caption: [So sánh tính năng giữa FVM 3D và các nhóm công cụ thủy văn – bản đồ hiện có.],
)

== Luận điểm cốt lõi, yêu cầu kỹ thuật và giả thuyết

*Luận điểm chính:* Các phương pháp phân vùng tự động đơn thuần trên toàn tỉnh (dâng nước phẳng, chỉ số HAND hay tràn bờ liên thông đều) cho IoU thấp (≤ #m.sar_iou.global_bathtub_max_iou_vi%) khi đối chiếu ảnh SAR vì nhiễu tại vùng trũng ven biển hoặc thung lũng núi. #m.standardization.h2_conclusion Nền tảng web 3D nhẹ giúp tích hợp minh bạch lớp địa hình kép, chuỗi mô phỏng kịch bản vật lý ngắn hạn (`+1..+6 giờ`, chưa kiểm định thực đo) và các nhãn giới hạn sử dụng.

#figure(
  table(
    columns: (1.05fr, 1.35fr, 1.35fr),
    align: (left, left, left),
    table.header([Nhóm thành phần], [Dữ liệu thực / vệ tinh nguồn], [Phần mô phỏng / ước lượng tham khảo]),
    [Địa hình & thủy hệ],
    [FABDEM v1.2 & NASADEM 30 m (hạ mẫu 123,7 m), GEBCO 2026, mạng sông RiverATLAS.],
    [Mặt cắt ngang sông (5 vị trí Manning 1D) và cao trình đáy sông âm ước lượng.],

    [Trạm, hồ & thời tiết],
    [Danh mục tên trạm/hồ, dung tích thiết kế và lượng mưa/nhiệt độ trực tuyến từ Open-Meteo.],
    [Mực nước/lưu lượng tại 9 trạm sông & 10 hồ (gắn nhãn *Mô phỏng giả lập*); 18/32 tọa độ là vị trí tham khảo.],

    [Ngập lụt & học máy],
    [4 đa giác khái quát hóa từ ảnh radar Sentinel-1A bão Damrey (05/11/2017).],
    [3 cấp minh họa RP10/50/100 (7 vùng), nội suy 72h lũ lịch sử, chuỗi vật lý `+1..+6h`, điểm nguy cơ tương đối RF.],
  ),
  caption: [Phân tách nhanh phần dữ liệu thực và phần mô phỏng/tham khảo để người dùng và giám khảo nắm ngay từ đầu.],
)

*Yêu cầu kỹ thuật và giả thuyết kiểm chứng:*
+ *Yêu cầu kỹ thuật #m.standardization.hypothesis_labels.kt1 (Nén và sai số hạ mẫu):* Hạ mẫu lưới 30 m kết hợp mã hóa số nguyên 16-bit (`Int16`) đạt dung lượng tệp dưới 3,0 MB (đạt #m.dem_grid.file_mb_vi MB tại lưới #m.dem_grid.resolution_m_vi m), giữ sai số hạ mẫu đồng bằng thấp dưới 1 m, đồng thời lượng hóa sai số tăng cao tại vùng ven dẫn nước và miền núi.
+ *Giả thuyết #m.standardization.hypothesis_labels.h2 (So sánh công bằng trên lưới #vi(m.dem_grid.hydro_raster_m) m):* Khi đánh giá đối chiếu với ảnh radar Sentinel-1 trên cùng một miền không gian (toàn tỉnh lẫn cắt theo đúng mặt nạ 7 vùng RP50 đã loại mặt biển), kiểm tra xem bộ lọc HAND và tràn bờ liên thông có cải thiện IoU so với dâng nước phẳng cục bộ hay phần tăng chủ yếu đến từ việc khoanh vùng rốn lũ.
+ *Giả thuyết #m.standardization.hypothesis_labels.h3 (Học máy so với ngưỡng đơn biến):* Kiểm tra xem mô hình Rừng ngẫu nhiên có đạt điểm F1 và PR-AUC cao hơn rõ rệt các luật ngưỡng đơn lẻ dựa trên riêng cao độ hoặc riêng HAND\* ước lượng trên kiểm định tách vùng không gian và kiểm định chéo 3 vùng hay không.

Bảng 3 tóm tắt các thuật ngữ viết tắt chính dùng trong toàn bộ báo cáo.

#figure(
  table(
    columns: (0.95fr, 2.55fr),
    align: (left, left),
    table.header([Thuật ngữ / Ký hiệu], [Ý nghĩa tiếng Việt thống nhất]),
    [DEM, FABDEM, NASADEM],
    [Mô hình số độ cao; lớp mặt đất trần bỏ cây và công trình (FABDEM) và lớp bề mặt có tán phủ (NASADEM).],

    [Strahler, GEBCO], [Cấp phân nhánh dòng chảy sông suối; bộ dữ liệu đo sâu đáy biển – cửa sông toàn cầu 2026.],

    [HAND, Dâng nước phẳng],
    [Độ cao tương đối so với lòng dẫn gần nhất; dâng nước phẳng tô ngập mọi ô dưới mực đặt trước (dễ gây ngập ảo).],

    [SAR, IoU],
    [Ảnh radar xuyên mây Sentinel-1 tách mặt nước khi bão; chỉ số giao trên hợp đo mức trùng khớp hình học.],

    [RP10/50/100, MNDBT],
    [Ký hiệu 3 cấp minh họa Nhỏ / Vừa / Lớn quanh 7 rốn lũ; mực nước dâng bình thường của hồ chứa.],

    [MAE, RMSE, NSE],
    [Sai số tuyệt đối trung bình; căn bậc hai sai số bình phương TB; chỉ số hiệu quả dự báo Nash–Sutcliffe.],

    [Chuẩn xác, Độ phủ, F1],
    [Tỷ lệ đúng trong ô báo ngập (Precision); tỷ lệ phát hiện ô ngập (Recall); điểm điều hòa F1 và diện tích PR-AUC.],

    [Rừng ngẫu nhiên],
    [Mô hình học máy tổ hợp nhiều cây quyết định (Random Forest); dùng làm mô hình nền so sánh cho giả thuyết H3.],

    [ĐVHC, FPS, SUS], [Đơn vị hành chính; tốc độ khung hình trên giây; thang đo mức độ khả dụng hệ thống.],
  ),
  caption: [Bảng chú giải thuật ngữ viết tắt dùng trong báo cáo.],
)
