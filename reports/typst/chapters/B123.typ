= ĐẶT VẤN ĐỀ, TỔNG QUAN VÀ MỤC TIÊU NGHIÊN CỨU

== Bối cảnh và khoảng trống thực tiễn

Tỉnh Khánh Hòa  có diện tích trên 8.500 km#super[2] gồm 65 đơn vị hành chính (`ĐVHC`) cấp cơ sở. Địa hình dốc đứng từ dãy núi phía Tây (đỉnh Hòn Giao trên 2.060 m, Hòn Bà 1.578 m) xuống đồng bằng duyên hải hẹp như Nha Trang, Diên Khánh, Ninh Hòa và Phan Rang – Tháp Chàm (Hình 1). Trong các trận bão lớn như bão số 12 Damrey (11/2017, mưa trên 350 mm, đỉnh lũ trạm Đồng Trăng đạt 12,18 m vượt Báo động 3 là 1,18 m [1], [2]), lũ trên các sông ngắn và dốc lên nhanh, tràn đồng bằng hạ lưu.

#figure(
  image("../assets/study_area_map.png", width: 100%),
  caption: [Khu vực nghiên cứu Khánh Hòa – Ninh Thuận (địa hình `FABDEM` có thang màu độ cao, thước tỷ lệ, mũi tên Bắc, sông cấp phân nhánh `Strahler ≥ 3`, 9 trạm thủy văn danh mục + 3 nút mô phỏng bổ sung, 10 hồ chứa và phân vùng học máy).],
)

== Tổng quan nghiên cứu và so sánh công cụ

Trong học máy thủy văn tại Việt Nam và quốc tế, cây quyết định và Rừng ngẫu nhiên* (*Random Forest) được sử dụng rộng rãi để đánh giá độ nhạy cảm ngập và lũ quét [14], [15], [16]. Về truyền thông rủi ro, Macchione và cộng sự (2019) [4] kết hợp mô hình thủy lực 2D với môi trường đồ họa 3D (như Blender) để giúp biểu diễn độ sâu ngập trực quan hơn so với bản đồ 2D tĩnh.

Bảng 1 đối chiếu tính năng giữa FVM 3D và các công cụ phổ biến (cổng trong nước VNDMS/VRAIN, Trung tâm KTTV Quốc gia NCHMF, Windy, Climate Central, Google Flood Hub / GloFAS và QGIS/HEC-RAS). Lưu ý rằng `QGIS` là phần mềm hệ thông tin địa lý tổng quát, còn `HEC-RAS` là phần mềm miễn phí đã hỗ trợ hiển thị 3D; rào cản với người dùng phổ thông là yêu cầu đào tạo chuyên môn thủy lực và chuẩn bị dữ liệu hình học mặt cắt phức tạp.

#figure(
  table(
    columns: (1.05fr, 1.35fr, 1.45fr),
    align: (left, left, left),
    table.header([Nhóm công cụ], [Ưu điểm chính], [Hạn chế với người dùng phổ thông]),
    [VNDMS, VRAIN, NCHMF],
    [Số liệu quan trắc mưa, mực nước và bản tin cảnh báo chính thức theo thời gian thực.],
    [Chủ yếu hiển thị bản đồ 2D và bảng số liệu; chưa tập trung trực quan hóa địa hình 3D tương tác.],

    [Google Flood Hub, GloFAS],
    [Dự báo lũ sông quy mô lớn (Flood Hub đã phủ nhiều lưu vực tại Việt Nam, trọng tâm ĐBSCL).],
    [Tập trung sông lớn cấp quốc gia/vùng; chưa đi sâu địa hình cục bộ, hồ nhỏ và sông ngắn miền Trung.],

    [Climate Central, Windy],
    [Công cụ dâng mực nước biển 2D dễ tra cứu (Climate Central) hoặc theo dõi mưa/gió trực quan (Windy).],
    [Climate Central chỉ là dâng nước phẳng ven biển; Windy thiếu mạng sông, hồ chứa và địa hình lưu vực.],

    [QGIS, HEC-RAS],
    [Miễn phí, chuyên sâu phân tích không gian (`QGIS`) và giải thủy động lực 1D–2D có kết xuất 3D (`HEC-RAS`).],
    [Đòi hỏi đào tạo chuyên môn thủy lực và khâu chuẩn bị dữ liệu mặt cắt phức tạp; khó chia sẻ tức thời trên web.],

    [FVM 3D (đề tài)],
    [Chạy trực tiếp trên trình duyệt; tích hợp địa hình 3D, sông hồ, lọc `HAND` và cảnh báo giới hạn.],
    [Mới là nguyên mẫu học tập; độ phân giải chưa tới từng tuyến phố và chưa hiệu chỉnh dữ liệu thực đo.],
  ),
  caption: [So sánh tính năng giữa FVM 3D và các nhóm công cụ thủy văn – bản đồ hiện có.],
)

== Luận điểm cốt lõi, yêu cầu kỹ thuật và giả thuyết

*Luận điểm chính:* Các phương pháp phân vùng tự động đơn thuần trên toàn tỉnh (dâng nước phẳng, chỉ số `HAND` hay tràn bờ liên thông đều) đều cho chỉ số giao trên hợp (`IoU`) thấp (`≤ 16,5%`) khi đối chiếu ảnh `SAR` do bị nhiễu bởi vùng trũng ven biển hoặc thung lũng núi. Tri thức khoanh vùng các rốn lũ hạ lưu nâng `IoU` lên `31,8%`, và bộ lọc `HAND` bổ sung tinh chỉnh cục bộ ở rìa vùng cao (`+2` điểm `IoU` khi cắt trên cùng miền), dù vẫn chưa vượt ngưỡng cao độ cục bộ tại những rốn lũ sát biển. Nền tảng web 3D nhẹ giúp tích hợp minh bạch lớp địa hình kép, chuỗi mô phỏng vật lý ngắn hạn (`+1..+6 giờ`) và các cảnh báo giới hạn sử dụng.

Tính mới và đối tượng sử dụng: Đề tài tích hợp đồng thời hai lớp mô hình số độ cao (`FABDEM` bỏ cây/công trình và `NASADEM` bề mặt), giao thức cắt biên phẳng ngoài ranh giới tỉnh Khánh Hòa mới và lưới liên thông thủy lực trên ứng dụng web mở phục vụ học sinh (giáo dục STEM địa phương), người dân và cán bộ cơ sở tham khảo trực quan.
\
\
\
\
\
\
\
*Yêu cầu kỹ thuật và giả thuyết kiểm chứng:*
+ *Yêu cầu kỹ thuật KT1 (Nén và sai số hạ mẫu):* Hạ mẫu lưới 30 m kết hợp mã hóa số nguyên 16-bit (`Int16`) đạt dung lượng tệp dưới 3 MB (`1,94 MB`) trong khi giữ sai số hạ mẫu đồng bằng thấp dưới 1 m, đồng thời lượng hóa trung thực sai số tăng cao tại vùng ven dẫn nước và miền núi.
+ *Giả thuyết H2 (So sánh công bằng trên lưới 92,8 m):* Khi đánh giá đối chiếu với ảnh radar `Sentinel-1` trên cùng một miền không gian (cả toàn tỉnh lẫn cắt theo đúng mặt nạ 7 vùng kịch bản), kiểm tra xem bộ lọc `HAND` và tràn bờ liên thông có cải thiện `IoU` so với dâng nước phẳng cục bộ hay phần tăng chủ yếu đến từ việc khoanh vùng rốn lũ.
+ *Giả thuyết H3 (Học máy so với ngưỡng đơn biến):* Kiểm tra xem mô hình Rừng ngẫu nhiên có đạt điểm `F1` và `PR-AUC` cao hơn rõ rệt các luật ngưỡng đơn lẻ dựa trên riêng cao độ hoặc riêng `HAND` ước lượng trên kiểm định tách vùng không gian và kiểm định chéo 3 vùng hay không.

Bảng 2 tóm tắt các thuật ngữ viết tắt chính (mỗi thuật ngữ cũng được giải nghĩa ngay lần đầu xuất hiện trong văn bản).

#figure(
  table(
    columns: (0.95fr, 2.55fr),
    align: (left, left),
    table.header([Thuật ngữ / Ký hiệu], [Ý nghĩa tiếng Việt thống nhất]),
    [`DEM`, `FABDEM`, `NASADEM`],
    [Mô hình số độ cao; lớp mặt đất trần bỏ cây và công trình (`FABDEM`) và lớp bề mặt có tán phủ (`NASADEM`).],

    [`Strahler`, `GEBCO`], [Cấp phân nhánh dòng chảy sông suối; bộ dữ liệu đo sâu đáy biển – cửa sông toàn cầu 2026.],

    [`HAND`, `Dâng nước phẳng`],
    [Độ cao tương đối so với lòng dẫn gần nhất; tô ngập mọi ô dưới mức nước đặt trước (_bathtub_, dễ gây ngập ảo).],

    [`SAR`, `IoU`],
    [Ảnh radar xuyên mây `Sentinel-1` tách mặt nước khi bão; chỉ số giao trên hợp đo mức trùng khớp hình học.],

    [`RP10/50/100`, `MNDBT`],
    [Ký hiệu 3 kịch bản minh họa mức Nhỏ / Vừa / Lớn quanh rốn lũ; mực nước dâng bình thường của hồ chứa.],

    [`MAE`, `RMSE`, `NSE`],
    [Sai số tuyệt đối trung bình; căn bậc hai sai số bình phương trung bình; chỉ số hiệu quả dự báo Nash–Sutcliffe.],

    [`Chuẩn xác`, `Độ phủ`, `F1`],
    [Tỷ lệ đúng trong ô báo ngập (`Precision`); tỷ lệ phát hiện ô ngập (`Recall`); trung bình điều hòa (`PR-AUC`: diện tích đường cong chuẩn xác – độ phủ).],

    [`Rừng ngẫu nhiên`],
    [Mô hình học máy tổ hợp nhiều cây quyết định (*Random Forest*); giữ nguyên hiện trạng là mô hình nền so sánh.],

    [`ĐVHC`, `FPS`, `SUS`], [Đơn vị hành chính; tốc độ khung hình trên giây; thang đo mức độ khả dụng hệ thống.],
  ),
  caption: [Bảng chú giải thuật ngữ viết tắt dùng trong báo cáo.],
)
