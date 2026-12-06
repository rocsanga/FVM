= LÍ DO CHỌN ĐỀ TÀI VÀ TỔNG QUAN VẤN ĐỀ NGHIÊN CỨU

== Tính cấp thiết thực tiễn

Không gian liên lưu vực Khánh Hòa – Ninh Thuận (nay hợp nhất thành tỉnh Khánh Hòa mới, diện tích trên 8.500 km#super[2]) có địa hình dốc, hẹp ngang: dãy núi phía Tây (Hòn Giao trên 2.000 m, Hòn Bà 1.578 m, Phước Bình) chuyển tiếp nhanh xuống đồng bằng ven biển (Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang) và các đầm vịnh (Vân Phong, Nha Trang, Cam Ranh, Đầm Nại). Khi có mưa lớn hoặc bão – như bão số 12 Damrey (11/2017) – lũ tập trung nhanh trên sông Cái Nha Trang, sông Dinh, sông Cái Phan Rang và sông Lu, kết hợp xả hồ chứa và triều cường gây ngập sâu hạ lưu.

Tuy nhiên, trong tiếp cận của học sinh và cộng đồng, dữ liệu địa hình raster, mạng sông, hồ chứa, lượng mưa, vùng ngập lịch sử và điểm sơ tán thường nằm rời rạc ở nhiều nguồn và dạng 2D tĩnh, gây khó khăn khi quan sát mối liên hệ giữa *địa hình 3D* và *diễn biến thủy văn* tại một vị trí cụ thể.

== Tổng quan giải pháp hiện có và mục tiêu nghiên cứu

#figure(
  text(size: 11pt)[
    #table(
      columns: (1.1fr, 1.4fr, 1.4fr),
      align: (left, left, left),
      table.header([*Nhóm công cụ*], [*Ưu điểm chính*], [*Hạn chế đối với tiếp cận cộng đồng*]),
      [GIS & thủy lực chuyên dụng (QGIS, ArcGIS, HEC-RAS)],
      [Phân tích không gian sâu, giải thủy động lực 1D–2D chi tiết.],
      [Cài đặt nặng, đòi hỏi chuyên môn cao, khó chia sẻ nhanh trên web.],

      [Bản đồ thời tiết/2D đại chúng (Windy, bản đồ vệ tinh)],
      [Thân thiện, cập nhật thời tiết nhanh trên trình duyệt.],
      [Thiếu địa hình 3D theo lưu vực địa phương, thiếu hồ chứa – mặt cắt – điểm sơ tán.],

      [*Hướng tiếp cận FVM 3D*],
      [Chạy trực tiếp trên trình duyệt (WebGL 3D), tích hợp đa lớp địa hình – thủy văn – kịch bản ngập – biên tập sông.],
      [Độ phân giải lưới web bị giới hạn để tối ưu tải trang; không thay thế cảnh báo nghiệp vụ.],
    )
  ],
  caption: [Định vị nền tảng web FVM 3D so với các nhóm công cụ hiện có.],
)

*Mục tiêu nghiên cứu:* Thiết kế, lập trình và kiểm thử ứng dụng web *FVM 3D* đáp ứng bốn mục tiêu:\
(1) chuẩn hóa và nén lưới Dual-DEM $< 3,0$ MB với độ trễ tra cứu $< 0,01$ ms/lượt; \
(2) xây dựng kiến trúc Clean 3-Tier đạt 0 lỗi TypeScript; \
(3) tích hợp thuật toán địa hình – thủy văn (nội suy song tuyến tính, SCS-CN, Manning 1D, HAND 2D), mô-đun AI/GeoAI và xưởng biên tập sông suối; \
(4) kiểm thử tự động và kiểm định định lượng trung thực mọi giới hạn mô hình.

*Phân định phần việc:* Các nguồn mở quốc tế (FABDEM v1.2, NASADEM, GEBCO 2026, RiverATLAS, LakeATLAS, Open-Meteo, MapLibre GL JS, React, Scikit-Learn) là tài nguyên tham khảo. Phần việc của tác giả gồm tiền xử lý/nén dữ liệu, thiết kế kiến trúc 3 tầng, lập trình toàn bộ giao diện WebGIS 3D và thuật toán, xây dựng bộ kiểm thử và kiểm định khoa học.

= CÂU HỎI NGHIÊN CỨU, VẤN ĐỀ VÀ GIẢ THUYẾT KHOA HỌC

== Vấn đề và câu hỏi nghiên cứu

*Vấn đề nghiên cứu:* Làm thế nào để nén, chuẩn hóa và tích hợp đồng bộ địa hình số, đo sâu ven bờ, thủy hệ, trạm – hồ chứa, khí tượng và mô hình học máy vào một ứng dụng web 3D chạy mượt trên trình duyệt, đồng thời phân tách minh bạch dữ liệu thực đo với kịch bản mô phỏng?

+ *Câu hỏi 1 (Hiệu năng WebGIS 3D):* Có thể nén Dual-DEM và tích hợp các lớp thủy văn, 65 ĐVHC và mặt nạ vùng ngoài để đạt dung lượng $< 3,0$ MB và độ trễ tra cứu cao độ $< 0,01$ ms ngay trên trình duyệt không?
+ *Câu hỏi 2 (Mô hình địa hình – thủy văn):* Lưới hạ mẫu kết hợp nội suy song tuyến tính, SCS-CN, Manning 1D và HAND 2D cung cấp thông tin phân tích nào và tồn tại sai số/giới hạn vật lý gì?
+ *Câu hỏi 3 (Học máy & kiểm định):* Phân hệ GeoAI và AI dự báo mực nước 1D (96 giờ) đạt kết quả ra sao theo các thước đo khách quan (Accuracy, F1, NSE, RMSE, MAE, IoU không gian thực) và cần thực nghiệm độc lập nào để xác lập độ tin cậy?

== Giả thuyết khoa học

+ *Giả thuyết 1 (Tích hợp & hiệu năng):* Nén Dual-DEM dạng Int16 Base64 nạp vào RAM kết hợp kiến trúc 3 tầng sạch cho phép hiển thị sa bàn 3D đa lớp và tra cứu/suy luận đạt ngưỡng thời gian thực ($< 0,01$ ms cho DEM; $< 50$ ms cho AI/GeoAI).
+ *Giả thuyết 2 (Độ tin cậy dự báo):* Các mô hình giản lược và học máy trên dữ liệu mở/tổng hợp có thể phản ánh xu hướng không gian và dự báo ngắn hạn (`+1h..+3h`), nhưng độ chính xác dự báo xa (`+12h..+72h`) và dự báo ngập nghiệp vụ *chưa thể xác nhận* nếu thiếu chuỗi quan trắc thực đo nhiều năm, lịch xả hồ thực tế và kiểm định độc lập theo không gian – thời gian.
