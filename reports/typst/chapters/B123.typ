#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")

= ĐẶT VẤN ĐỀ, TỔNG QUAN VÀ MỤC TIÊU NGHIÊN CỨU

== Lí do chọn dự án

Như Hình 1, địa hình khu vực nghiên cứu dốc mạnh từ dãy núi phía Tây (Hòn Giao > 2.060 m, Hòn Bà 1.578 m) xuống các đồng bằng ven biển hẹp như Nha Trang, Diên Khánh, Ninh Hòa và Phan Rang – Tháp Chàm. Do lưu vực sông ngắn và sườn núi dốc, nước mưa dồn về hạ lưu rất nhanh: trong bão số 12 Damrey (11/2017, mưa > 350 mm), đỉnh lũ tại Đồng Trăng lên tới 12,18 m, vượt Báo động 3 là 1,18 m @qd05_2020. Về mặt xã hội, lũ lên nhanh thường gây ngập khu dân cư, trường học và đường giao thông vùng trũng, nhưng học sinh và người dân phổ thông lại khó hình dung hướng nước tràn trên bản đồ 2D phẳng, còn các phần mềm mô phỏng chuyên ngành thì quá phức tạp để cài đặt. Vì vậy, em chọn thực hiện dự án bản đồ địa hình – thủy văn 3D trực tuyến nhằm giúp việc học tập và tìm hiểu nguy cơ ngập lụt tại địa phương trở nên trực quan, dễ tiếp cận hơn.

#figure(
  image("../assets/study_area_map.png", width: 80%),
  caption: [Khu vực nghiên cứu Khánh Hòa – Ninh Thuận trên nền FABDEM với mạng sông Strahler ≥ 3, 9 trạm thủy văn (kèm 3 nút mô phỏng), 10 hồ chứa và 3 phân vùng học máy.],
)

== Tổng quan nghiên cứu và so sánh công cụ

Các hướng tiếp cận ngập lụt hiện nay gồm bốn nhóm chính: mô hình thủy động lực 2D chính xác nhưng tính toán nặng, khó phổ cập; phương pháp địa hình như chỉ số HAND @nobre2011 và thuật toán Priority-Flood @barnes2014 giúp khoanh vùng trũng nhanh; viễn thám radar xuyên mây Sentinel-1 tách mặt nước khi bão để đối chiếu kịch bản; và học máy Random Forest lập bản đồ  lũ kết hợp trực quan hóa 3D giúp người dùng cảm nhận vùng lũ tốt hơn bản đồ 2D.

Điểm mới của FVM 3D là tích hợp đồng thời địa hình kép FABDEM và NASADEM, làm phẳng ngoài ranh giới tỉnh, lưới tràn bờ liên thông HAND.

#figure(
  table(
    columns: (1.05fr, 1.35fr, 1.45fr),
    align: (left + horizon, left + horizon, left + horizon),
    table.header(
      [Nhóm công cụ],
      [Ưu điểm chính],
      [Hạn chế với\
        người phổ thông],
    ),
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

    [FVM 3D],
    [Chạy trên trình duyệt; tích hợp địa hình 3D, sông hồ,hiển thị ngập lụt.],
    [Dùng để học tập; chướng ngại về mặt vận hành (FPS).],
  ),
  caption: [So sánh tính năng giữa FVM 3D và các công cụ thủy văn – bản đồ hiện có.],
)

== Vấn đề nghiên cứu, câu hỏi nghiên cứu và giả thuyết khoa học

Vấn đề nghiên cứu: Trên địa hình dốc xen đồng bằng ven biển hẹp, nếu chỉ áp dụng một quy tắc dâng nước đơn lẻ trên toàn tỉnh thì bản đồ rất dễ báo ngập nhầm tại các vùng trũng ven biển và thung lũng núi không nối với sông. Vì vậy, cần xây dựng nền tảng web 3D gọn nhẹ hiển thị minh bạch hai lớp địa hình, đồng thời kiểm chứng khách quan xem các bộ lọc địa hình (HAND, tràn bờ liên thông) và việc khoanh vùng hạ lưu đóng góp thực tế ra sao khi đối chiếu với ảnh vệ tinh.

Câu hỏi nghiên cứu: (1) Làm thế nào hạ mẫu dữ liệu địa hình 30 m xuống dưới 3,0 MB để tải nhanh trên web mà vẫn giữ sai số nhỏ ở đồng bằng và rãnh sông? (2) Chỉ số HAND và thuật toán tràn bờ liên thông đóng góp thực tế ra sao khi đối chiếu với vết ngập ảnh vệ tinh Sentinel-1? (3) Mô hình Random Forest có dự đoán vùng ngập tốt hơn các ngưỡng độ cao đơn giản khi kiểm tra sang vùng địa hình khác hay không?

#figure(
  table(
    columns: (1.00fr, 1.35fr, 1.55fr),
    align: (left + horizon, left + horizon, left + horizon),
    table.header([Thành phần], [Dữ liệu thực / vệ tinh nguồn], [Phần mô phỏng]),
    [Địa hình & thủy hệ],
    [FABDEM v1.2, NASADEM; GEBCO 2026; RiverATLAS.],
    [Độ cao địa hình nội suy, vị trí sông hồ và cao trình đáy sông ước lượng.],

    [Trạm, hồ & thời tiết],
    [Danh mục trạm, hồ; lượng mưa và nhiệt độ trực tuyến Open-Meteo.],
    [Mực nước, lưu lượng của 9 trạm sông và 10 hồ chứa.],

    [Ngập lụt & học máy],
    [4 đa giác từ ảnh Sentinel-1A.],
    [3 cấp RP10/50/100 cho 7 vùng, diễn biến 72h lũ lịch sử, điểm nguy cơ RF.],
  ),
  caption: [Phân tách dữ liệu thực và phần mô phỏng trong hệ thống.],
)

Yêu cầu kỹ thuật và giả thuyết khoa học:
+ #m.standardization.hypothesis_labels.kt1 (Nén dữ liệu và sai số hạ mẫu): Hạ mẫu lưới 30 m về Int16 bước 0,1 m để tệp < 3,0 MB (đạt #m.dem_grid.file_mb_vi MB tại lưới #m.dem_grid.resolution_m_vi m), giữ MAE đồng bằng < 1 m và lượng hóa sai số ven sông, miền núi.
+ #m.standardization.hypothesis_labels.h2 (So sánh công bằng trên lưới #vi(m.dem_grid.hydro_raster_m) m): Đối chiếu Sentinel-1 từ toàn tỉnh tới cắt theo 7 vùng RP50 đã loại biển để kiểm tra mức đóng góp thực của HAND và tràn bờ liên thông.
+ #m.standardization.hypothesis_labels.h3 (Học máy so với ngưỡng đơn biến): Kiểm tra xem Random Forest có đạt F1 và PR-AUC vượt trội luật cao độ hoặc HAND trên kiểm định tách vùng và kiểm định chéo 3 vùng hay không.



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
