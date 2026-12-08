#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")

= ĐẶT VẤN ĐỀ, TỔNG QUAN VÀ MỤC TIÊU NGHIÊN CỨU

== Bối cảnh và khoảng trống thực tiễn

Tỉnh Khánh Hòa mới rộng trên 8.500 km#super[2], gồm #m.study_area.admin_units đơn vị hành chính (ĐVHC). Như Hình 1, địa hình dốc mạnh từ dãy núi phía Tây (Hòn Giao > 2.060 m, Hòn Bà 1.578 m) xuống đồng bằng duyên hải hẹp như Nha Trang, Diên Khánh, Ninh Hòa và Phan Rang – Tháp Chàm. Trong bão số 12 Damrey (11/2017, mưa > 350 mm), đỉnh lũ tại Đồng Trăng đạt 12,18 m, vượt Báo động 3 là 1,18 m @qd05_2020, cho thấy lũ trên các sông ngắn dốc lên rất nhanh khi tràn xuống hạ lưu.

#figure(
  image("../assets/study_area_map.png", width: 80%),
  caption: [Khu vực nghiên cứu Khánh Hòa – Ninh Thuận trên nền FABDEM với mạng sông Strahler ≥ 3, 9 trạm thủy văn (kèm 3 nút mô phỏng), 10 hồ chứa và 3 phân vùng học máy.],
)

== Tổng quan nghiên cứu và so sánh công cụ

Các hướng tiếp cận ngập lụt hiện nay gồm bốn nhóm chính: mô hình thủy động lực 2D chính xác nhưng tính toán nặng, khó phổ cập; phương pháp địa hình như chỉ số HAND @nobre2011 và thuật toán Priority-Flood @barnes2014 giúp khoanh vùng trũng nhanh; viễn thám radar xuyên mây Sentinel-1 tách mặt nước khi bão để đối chiếu kịch bản; và học máy Rừng ngẫu nhiên lập bản đồ nhạy cảm lũ kết hợp trực quan hóa 3D giúp người dùng cảm nhận độ dốc tốt hơn bản đồ 2D.

Điểm mới của FVM 3D là tích hợp đồng thời địa hình kép FABDEM và NASADEM, làm phẳng ngoài ranh giới tỉnh, lưới tràn bờ liên thông HAND 92,8 m, chuỗi vật lý ngắn hạn và công bố trung thực cả các phép thử âm tính trên nền tảng web 3D nhẹ (Bảng 1).

#figure(
  table(
    columns: (1.05fr, 1.35fr, 1.45fr),
    align: (left + horizon, left + horizon, left + horizon),
    table.header([Nhóm công cụ], [Ưu điểm chính], [Hạn chế với người phổ thông]),
    [VNDMS, VRAIN, NCHMF],
    [Số liệu mưa, mực nước và bản tin nghiệp vụ chính thức theo thời gian thực.],
    [Chủ yếu là bản đồ 2D và bảng số; chưa trực quan hóa địa hình 3D tương tác.],

    [Flood Hub, GloFAS],
    [Ước tính ngập sông quy mô lớn (Flood Hub đã phủ nhiều lưu vực lớn).],
    [Tập trung sông lớn; chưa đi sâu địa hình cục bộ, hồ nhỏ và sông ngắn miền Trung.],

    [Climate Central, Windy],
    [Tra cứu dâng mực nước biển 2D đơn giản; hiển thị mưa, gió trực quan.],
    [Climate Central dâng phẳng ven biển; Windy thiếu mạng sông, hồ và địa hình.],

    [QGIS, HEC-RAS],
    [Miễn phí, chuyên sâu GIS và giải thủy động lực 1D–2D có kết xuất 3D.],
    [Đòi hỏi chuyên môn thủy lực và dữ liệu mặt cắt phức tạp; khó mở tức thời trên web.],

    [FVM 3D của đề tài],
    [Chạy trên trình duyệt; tích hợp địa hình 3D, sông hồ, lọc HAND và nhãn minh bạch.],
    [Nguyên mẫu học tập; chưa chi tiết từng tuyến phố và chưa hiệu chỉnh thực đo.],
  ),
  caption: [So sánh tính năng giữa FVM 3D và các công cụ thủy văn – bản đồ hiện có.],
)

== Luận điểm cốt lõi, yêu cầu kỹ thuật và giả thuyết

Luận điểm chính: Khi áp dụng đơn lẻ trên toàn tỉnh, dâng nước phẳng, chỉ số HAND hay tràn bờ liên thông đều cho IoU thấp (≤ #m.sar_iou.global_bathtub_max_iou_vi%) khi đối chiếu ảnh SAR vì dễ nhiễu tại vùng trũng ven biển và thung lũng núi. #m.standardization.h2_conclusion Nền tảng web 3D nhẹ giúp tích hợp minh bạch lớp địa hình kép, chuỗi kịch bản vật lý +1..+6 giờ chưa kiểm định thực đo và các nhãn giới hạn sử dụng (Bảng 2).

#figure(
  table(
    columns: (1.00fr, 1.35fr, 1.45fr),
    align: (left + horizon, left + horizon, left + horizon),
    table.header([Thành phần], [Dữ liệu thực / vệ tinh nguồn], [Phần mô phỏng / tham khảo]),
    [Địa hình & thủy hệ],
    [FABDEM v1.2, NASADEM 30 m hạ mẫu về 123,7 m; GEBCO 2026; RiverATLAS.],
    [5 mặt cắt sông Manning 1D và cao trình đáy sông âm ước lượng.],

    [Trạm, hồ & thời tiết],
    [Danh mục trạm, hồ, dung tích thiết kế; mưa, nhiệt độ trực tuyến Open-Meteo.],
    [Mực nước, lưu lượng 9 trạm sông và 10 hồ gắn nhãn "Mô phỏng giả lập"; 18/32 vị trí tham khảo.],

    [Ngập lụt & học máy],
    [4 đa giác khái quát từ ảnh Sentinel-1A bão Damrey 05/11/2017.],
    [3 cấp RP10/50/100 cho 7 vùng, nội suy 72h lũ lịch sử, chuỗi +1..+6h, điểm nguy cơ RF.],
  ),
  caption: [Phân tách dữ liệu thực và phần mô phỏng/tham khảo trong hệ thống.],
)

Yêu cầu kỹ thuật và giả thuyết kiểm chứng:
+ #m.standardization.hypothesis_labels.kt1 (Nén dữ liệu và sai số hạ mẫu): Hạ mẫu lưới 30 m về Int16 bước 0,1 m để tệp < 3,0 MB (đạt #m.dem_grid.file_mb_vi MB tại lưới #m.dem_grid.resolution_m_vi m), giữ MAE đồng bằng < 1 m và lượng hóa sai số ven sông, miền núi.
+ #m.standardization.hypothesis_labels.h2 (So sánh công bằng trên lưới #vi(m.dem_grid.hydro_raster_m) m): Đối chiếu Sentinel-1 từ toàn tỉnh tới cắt theo 7 vùng RP50 đã loại biển để kiểm tra mức đóng góp thực của HAND và tràn bờ liên thông so với khoanh vùng rốn lũ.
+ #m.standardization.hypothesis_labels.h3 (Học máy so với ngưỡng đơn biến): Kiểm tra xem Rừng ngẫu nhiên có đạt F1 và PR-AUC vượt trội luật cao độ hoặc HAND\* trên kiểm định tách vùng và kiểm định chéo 3 vùng hay không.

Bảng 3 tóm tắt các thuật ngữ viết tắt chính dùng trong báo cáo.

#figure(
  table(
    columns: (1.05fr, 2.55fr),
    align: (left + horizon, left + horizon),
    table.header([Thuật ngữ / Ký hiệu], [Ý nghĩa thống nhất]),
    [DEM, FABDEM, NASADEM], [Mô hình số độ cao; FABDEM bỏ cây/nhà (mặt đất trần), NASADEM gồm tán phủ.],

    [HAND, Strahler, GEBCO], [Độ cao so với lòng dẫn gần nhất; cấp phân nhánh sông; đo sâu đáy biển toàn cầu 2026.],

    [SAR, IoU, RP10/50/100], [Radar Sentinel-1 xuyên mây; chỉ số giao trên hợp; 3 cấp Nhỏ/Vừa/Lớn quanh 7 rốn lũ.],

    [MAE, RMSE, NSE, F1],
    [Sai số tuyệt đối TB; căn sai số bình phương TB; hiệu quả Nash–Sutcliffe; điểm điều hòa F1, PR-AUC.],

    [ĐVHC, MNDBT, FPS, SUS], [Đơn vị hành chính; mực nước dâng bình thường; khung hình/giây; thang đo khả dụng.],
  ),
  caption: [Chú giải thuật ngữ viết tắt chính dùng trong báo cáo.],
)
