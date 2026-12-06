= LÍ DO CHỌN ĐỀ TÀI VÀ TỔNG QUAN VẤN ĐỀ NGHIÊN CỨU

== Tính cấp thiết thực tiễn và bối cảnh liên lưu vực mới

Không gian liên lưu vực *Khánh Hòa – Ninh Thuận* — nay hợp nhất thành *tỉnh Khánh Hòa mới* theo Nghị quyết 202/2025/QH15 và 1667/NQ-UBTVQH15 với diện tích trên *8.500 km#super[2]* và *65 đơn vị hành chính cấp cơ sở* [11] — mang đặc thù địa hình phân bậc mạnh, hẹp ngang và độ dốc lớn: dãy núi phía Tây (Hòn Giao $> 2.060$ m, Hòn Bà $1.578$ m, Phước Bình – Bác Ái) chuyển tiếp đột ngột xuống các đồng bằng ven biển đông dân cư (Nha Trang, Diên Khánh, Ninh Hòa, Cam Lâm, Phan Rang – Tháp Chàm) trước khi đổ ra hệ thống vịnh, đầm biển sâu (Vân Phong, Nha Trang, Cam Ranh, Đầm Nại). Khi có mưa lớn hoặc bão — điển hình như cơn bão số 12 lịch sử *Damrey (11/2017)* — lũ trên các sông ngắn và dốc (*sông Cái Nha Trang*, *sông Dinh*, *sông Cái Phan Rang*, *sông Lu*) tập trung cực nhanh, cộng hưởng cùng xả điều tiết hồ chứa và triều cường gây ngập sâu vùng hạ lưu.

Trong bối cảnh sáp nhập địa giới và vận hành chính quyền hai cấp, yêu cầu cấp thiết đặt ra là một *nền tảng sa bàn số 3D thống nhất cho toàn tỉnh mới*. Hiện nay, thông tin địa hình, thủy hệ, 10 hồ chứa, trạm thủy văn, dự báo mưa, vùng ngập lịch sử và điểm sơ tán còn nằm rời rạc dưới dạng bảng biểu hoặc bản đồ 2D tĩnh, khiến cộng đồng, học sinh và cán bộ cơ sở khó nắm bắt trực quan mối liên hệ giữa *địa hình 3D* và *diễn biến dâng ngập theo từng giờ* tại vị trí cụ thể.

== Tổng quan giải pháp hiện có và định vị ưu thế của FVM 3D

#figure(
  text(size: 10pt)[
    #table(
      columns: (1.05fr, 1.35fr, 1.45fr),
      align: (left, left, left),
      table.header([*Nhóm công cụ*], [*Ưu điểm nổi bật*], [*Khoảng trống & Giải pháp đột phá của FVM 3D*]),
      [GIS & thủy lực chuyên ngành (QGIS, ArcGIS, HEC-RAS)],
      [Phân tích không gian chuyên sâu; giải phương trình thủy động lực 1D–2D chi tiết.],
      [Cài đặt nặng, đòi hỏi phần cứng cao và kỹ năng chuyên môn; không thể chia sẻ tức thời trên web cho cộng đồng.],

      [Bản đồ thời tiết & 2D đại chúng (Windy, Google Maps)],
      [Thân thiện, cập nhật thời tiết nhanh, dễ mở trên máy tính và điện thoại.],
      [Chỉ là bản đồ 2D phẳng, thiếu địa hình 3D theo lưu vực, thiếu hồ chứa, mặt cắt đáy sông và dẫn đường sơ tán.],

      [*Nền tảng WebGIS 3D — FVM 3D (Đề tài đề xuất)*],
      [*Chạy 100% trên trình duyệt (WebGL 3D 60 FPS)*; hợp nhất Dual-DEM + GEBCO + 65 ĐVHC + 32 trạm/10 hồ + GeoAI/AI 1D + ngập 4D + biên tập sông 3D.],
      [*Thu hẹp hoàn toàn khoảng cách* giữa thủy lực hàn lâm và thực tiễn: nén siêu nhẹ (1,94 MB), phản hồi $< 1$ ms, trực quan hóa 4D thời gian thực và hỗ trợ sơ tán tại chỗ.],
    )
  ],
  caption: [Định vị ưu thế vượt trội của nền tảng WebGIS 3D FVM 3D so với các giải pháp hiện có.],
)

== Mục tiêu nghiên cứu và đóng góp độc lập của tác giả

*Mục tiêu tổng quát:* Xây dựng hoàn chỉnh nền tảng web *FVM 3D* đóng vai trò *Bản sao số (Digital Twin) địa hình – thủy văn 3D* cho toàn tỉnh Khánh Hòa mới, phục vụ trực quan hóa đa chiều, mô phỏng ngập 4D, cảnh báo sớm bằng AI, điều hướng sơ tán và biên tập sông suối trực tuyến. Bốn mục tiêu kỹ thuật cốt lõi gồm:
+ Nén lưới *Dual-DEM* (FABDEM/NASADEM) xuống $< 3,0$ MB với độ trễ tra cứu $< 0,01$ ms/lượt, đồng bộ đo sâu GEBCO 2026 và 65 ĐVHC mới.
+ Triển khai kiến trúc *Clean 3-Tier* (React 19, TypeScript 5.7 đạt 0 lỗi, MapLibre GL JS v5.2), sáng tạo giao thức `khanhhoa-dem://` vận hành mượt mà *60 FPS*.
+ Tích hợp đồng bộ thuật toán vật lý (Bilinear, SCS-CN, Manning 1D, HAND 2D, Priority-Flood 2-Pass), *GeoAI Random Forest 60 cây* ($< 50$ ms), *AI 1D 96 giờ* (12 trạm) và xưởng biên tập *FVM River Editor Studio*.
+ Đạt 100% kiểm thử tự động (21/21 phân hệ), đối chiếu ảnh vệ tinh Sentinel-1 SAR bão Damrey 2017 và khảo sát khả năng sử dụng chuẩn quốc tế *SUS*.

*Phân định phần việc:* Khai thác nguồn mở quốc tế (FABDEM v1.2, NASADEM, GEBCO 2026, RiverATLAS, Sentinel-1 SAR, Open-Meteo, MapLibre, React, Scikit-Learn), tác giả trực tiếp nghiên cứu phương pháp luận, viết kịch bản nén Dual-DEM cùng 25 sổ tay Jupyter, thiết kế kiến trúc 3 tầng, lập trình toàn bộ ứng dụng WebGIS 3D và thuật toán, xây dựng bộ kiểm thử tự động và tổ chức kiểm định thực nghiệm.

= CÂU HỎI NGHIÊN CỨU, VẤN ĐỀ VÀ GIẢ THUYẾT KHOA HỌC

== Vấn đề và câu hỏi nghiên cứu

*Vấn đề trung tâm:* Làm thế nào để nén, chuẩn hóa và hợp nhất đồng bộ địa hình số, đo sâu cửa biển, mạng sông phân cấp, 32 trạm – 10 hồ chứa, khí tượng trực tiếp và mô hình học máy vào *một ứng dụng WebGIS 3D thuần trình duyệt* đạt phản hồi tức thời, mô phỏng ngập 4D chuẩn vật lý và hỗ trợ trực tiếp cộng đồng?
+ *Câu hỏi 1 (Hiệu năng WebGIS 3D):* Mã hóa Int16 Base64 cho Dual-DEM kết hợp kiến trúc 3 tầng và giao thức `khanhhoa-dem://` có đưa dung lượng địa hình xuống $< 3,0$ MB, độ trễ tra cứu $< 0,01$ ms và duy trì 60 FPS trên trình duyệt phổ thông hay không?
+ *Câu hỏi 2 (Hợp nhất Thủy lực – Địa hình):* Kết hợp địa hình trần FABDEM, đo sâu GEBCO 2026 – đáy sông âm, SCS-CN, Manning 1D, HAND 2D và Priority-Flood 2-Pass nâng cao độ trùng khớp không gian ngập (đối chiếu Sentinel-1 SAR bão Damrey 2017) ra sao?
+ *Câu hỏi 3 (Edge GeoAI & Tác động thực tiễn):* Triển khai GeoAI Random Forest 60 cây và AI 1D 96 giờ chạy trực tiếp trên trình duyệt có đạt độ trễ $< 50$ ms, độ chính xác cao và điểm khả dụng SUS $> 80$ từ người dùng thực tế hay không?

== Giả thuyết khoa học

+ *Giả thuyết 1 (Hiệu năng vượt chuẩn):* Nén Dual-DEM Int16 Base64 nạp RAM kết hợp 9 bộ điều khiển WebGL độc lập và nạp lười giúp sa bàn 3D vận hành ổn định 60 FPS với dung lượng $< 3,0$ MB, truy vấn DEM $< 0,01$ ms và suy luận AI $< 50$ ms.
+ *Giả thuyết 2 (Độ chính xác vật lý – viễn thám):* Hợp nhất FABDEM khử tán phủ, đo sâu GEBCO – đáy sông âm với mặt nạ $"HAND" <= 20$ m và Priority-Flood 2-Pass sẽ triệt tiêu ngập ảo vùng núi và tái hiện sát phạm vi ngập lịch sử ($"IoU" > 75\%$ so với Sentinel-1 SAR).
+ *Giả thuyết 3 (Hiệu quả Edge AI & Ứng dụng):* Trí tuệ nhân tạo chạy trực tiếp phía trình duyệt kết hợp quản trị 32 trạm/10 hồ, quét ngập GPS 8 hướng và xưởng biên tập sông 3D đạt độ tin cậy cao trong cảnh báo sớm và nhận đánh giá xuất sắc (SUS $> 80$).
