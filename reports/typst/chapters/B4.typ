= THIẾT KẾ HỆ THỐNG VÀ PHƯƠNG PHÁP NGHIÊN CỨU

== Kiến trúc 3 tầng sạch (Clean 3-Tier Architecture)

Trang web FVM 3D được xây dựng bằng React 19, TypeScript 5.7 (Strict Mode), Vite 6, Tailwind CSS v4 và MapLibre GL JS v5.2 theo kiến trúc 3 tầng nhằm tách biệt hoàn toàn dữ liệu, logic tính toán và đồ họa WebGL:

+ *Tầng Dữ liệu & Bộ đệm:* Nạp lưới DEM Base64, các lớp dữ liệu địa không gian GeoJSON, API thời tiết trực tiếp Open-Meteo và định vị GPS người dùng; quản lý tập trung qua các kho lưu trữ chuyên biệt (DEM, thủy văn, ngập lụt) kết hợp bộ đệm ngoại tuyến (IndexedDB + dự phòng RAM có TTL).
+ *Tầng Mô hình, Dịch vụ & Trạng thái:* Chứa các động cơ thủy văn, nội suy HAND 2D, lan truyền ngập 2-Pass, phát hiện điểm nguy hiểm, suy luận GeoAI (Random Forest 60 cây), AI dự báo mực nước 1D, phân hệ biên tập sông và tái hiện bão Damrey 2017; quản lý trạng thái tập trung qua `appStore` chuẩn React `useSyncExternalStore`.
+ *Tầng Trình diễn WebGIS 3D:* Hệ thống bản đồ WebGL 3D được bao bọc bởi `AppErrorBoundary`, nạp lười (lazy-loading) các hộp thoại nặng, điều phối 9 bộ điều khiển lớp chuyên biệt (bản đồ nền, địa hình 3D, thủy hệ, ngập lụt, ranh giới tỉnh, biểu tượng 3D, biên tập sông, vị trí người dùng và điểm tra cứu) cùng bộ HUD độc lập và thành phần khung `MapViewport` tinh gọn 154 dòng. Song song là quy trình xử lý dữ liệu và huấn luyện bằng Python cùng 25 sổ tay phân tích Jupyter.

== Chuẩn hóa dữ liệu địa không gian và tối ưu hiển thị 3D

Mọi lớp dữ liệu được quy chiếu về hệ tọa độ WGS84 (`EPSG:4326`) [3]:

#figure(
  text(size: 10pt)[
    #table(
      columns: (1.05fr, 1.15fr, 1.65fr, 0.85fr),
      align: (left, left, left, left),
      table.header([*Nhóm dữ liệu*], [*Nguồn tham khảo*], [*Quy mô & xử lý trong FVM 3D*], [*Bản chất*]),
      [Dual-DEM],
      [FABDEM v1.2 DTM [6] & NASADEM 30 m DSM [1]],
      [Lưới 699 $times$ 519 = 362.781 điểm; hạ mẫu 8$times$ (bước ~247,4 m); phạm vi 108,517°–109,669° Đ, 11,299°–12,850° B; Int16 Base64 (1.941.420 byte ~ 1,94 MB); cao độ trần $-1$ đến 2.242 m.],
      [Viễn thám toàn cầu chuẩn hóa],

      [Đo sâu ven bờ],
      [GEBCO 2026 [7]],
      [5 vịnh/đầm (Nha Trang $-51$ m, Vân Phong $-45$ m, Cam Ranh $-32$ m, Phan Rang, Đầm Nại), 944 điểm đo sâu.],
      [Trắc đạc biển tham khảo],

      [Thủy hệ & hồ chứa],
      [RiverATLAS [8], LakeATLAS, thông số Chi cục Thủy lợi],
      [Sông phân cấp Strahler 1–5; 10 hồ chứa trọng yếu (558,91 triệu m#super[3] trong bộ kiểm thử); 32 trạm quan trắc.],
      [Nền + mô phỏng / replay],

      [Khí tượng & lịch sử],
      [Open-Meteo Live [9]; Damrey 11/2017; Sentinel-1 SAR],
      [Thời tiết trực tiếp 11 khu vực; chuỗi replay Damrey 48 giờ; 4 đa giác SAR (siêu dữ liệu 96,85 km#super[2], hình học thực 134,03 km#super[2]).],
      [API trực tiếp + lịch sử],

      [Hành chính & ứng phó],
      [NQ 202/2025/QH15 & 1667/NQ-UBTVQH15 [11]],
      [65 ĐVHC tỉnh Khánh Hòa mới (48 xã, 16 phường, 1 đặc khu Trường Sa); 20 POI xung yếu; 11 điểm trú ẩn (31.300 người), 7 hành lang sơ tán.],
      [Hành chính & danh mục],
    )
  ],
  caption: [Tổng hợp tập dữ liệu địa không gian tích hợp trên trang web FVM 3D.],
)

*Kiến trúc Dual-DEM & Giao thức :* Kết hợp FABDEM (đã khử tán cây và nhà cửa) với NASADEM giúp hạn chế sai số chặn dòng ở vùng rừng núi và đô thị (chiều cao tán phủ/công trình trung bình ~6,2 m). Giao thức tùy biến `khanhhoa-dem://` giữ nguyên 100% độ cao 3D bên trong ranh giới tỉnh Khánh Hòa mới và thay toàn bộ vùng ngoài ranh giới bằng mảnh địa hình phẳng 0,0 m (853 byte), đồng thời triệt tiêu hiệu ứng sương mù mặt đất.

== Cơ sở toán học và các thuật toán lõi

*1. Nội suy cao độ song tuyến tính & mặt cắt 3D:* Từ 4 nút lưới lân cận $h_(00), h_(10), h_(01), h_(11)$ với độ lệch chuẩn hóa $d_x, d_y in [0, 1]$:
$
  h(d_x, d_y) = (1 - d_y)((1 - d_x) h_(00) + d_x h_(10)) + d_y ((1 - d_x) h_(01) + d_x h_(11)).
$
Hệ thống lấy mẫu 50 điểm dọc tuyến (4 hành lang 108 km hoặc tuyến tùy vẽ) để dựng trắc diện địa hình, phát hiện túi trũng ngập và xuất CSV/JSON.

*2. Dòng chảy mặt SCS-CN & thủy lực Manning 1D:* Áp dụng quan hệ SCS-CN [2] với lượng mưa $P$ (mm) và chỉ số đường cong $C N$:
$
  S = 25400 / (C N) - 254, quad Q = cases(0 & "nếu " P <= 0.2 S, (P - 0.2 S)^2 / (P + 0.8 S) & "nếu " P > 0.2 S).
$
(Ví dụ minh họa: $C N = 80, P = 50$ mm cho $S = 63,5$ mm, tổn thất ban đầu $12,7$ mm và $Q approx 13,8$ mm; công thức không tự tính thời điểm đỉnh lũ hay độ sâu ngập cục bộ). Tại 5 mặt cắt lòng sông, lưu lượng tính theo Manning 1D: $Q = (1 / n) A R^(2/3) S_0^(1/2)$ với $R = A / P_w$.

*3. Nội suy mặt nước HAND 2D & Priority-Flood 2-Pass:* Bộ nội suy HAND 2D tính cao trình mặt nước (WSE) dọc 4 hành lang sông rồi trừ cao độ DEM kèm mặt nạ lọc cao độ tương đối $"HAND" <= 20$ m [5] để chống ngập ảo trên đồi núi; động cơ lan truyền ngập thực hiện quét liên thông 2 lượt từ lòng sông để loại trừ hố trũng cô lập.

*4. Phân hệ Học máy (GeoAI Random Forest & AI 1D 96 giờ):*
+ *GeoAI theo tọa độ (Random Forest 60 cây — Kiểm định phân tách không gian):* Đã xây dựng tập dữ liệu sạch 134.267 ô đất liền (`PASSED_ZERO_MISSING`, không có giá trị khuyết/ngoại lai) từ FABDEM v1.2, RiverATLAS cấp Strahler $>= 3$ và nhãn Sentinel-1 SAR (bão Damrey 2017) với 4 đặc trưng địa hình – thủy văn (cao độ trần 50,7%, khoảng cách sông 18,8%, cao độ tương đối HAND 16,2%, độ dốc Horn 14,3%). Tập dữ liệu được chia tách độc lập theo lưu vực/vĩ độ: Train miền Trung (39.991 ô, Sông Cái Nha Trang), Validation miền Bắc (33.239 ô, Sông Dinh, cách $> 10$ km) và Test miền Nam (61.037 ô, Phan Rang, cách $> 40$ km). Mô hình Random Forest 60 cây (chọn siêu tham số trên Validation, ngưỡng quyết định 0,55) chạy thuần TypeScript trực tiếp trên trình duyệt (~0,23 ms/lần), không ghi đè xác suất bằng điểm hiệu chuẩn cứng; hệ thống đồng thời tích hợp công cụ sinh mã Google Earth Engine (GEE).
+ *AI dự báo mực nước 1D đa trạm 96 giờ:* Dự báo 8 mốc (`+1h..+72h`) cho 12 trạm bằng mô hình `HistGradientBoostingRegressor` kết hợp hồi quy `Ridge` (75% huấn luyện / 25% kiểm thử) và bù sai số thực đo $exp(-lambda h)$. Cửa sổ 96 giờ lấy dữ liệu thực tế từ Open-Meteo Forecast API, song bộ dữ liệu huấn luyện (17.424 dòng $times$ 34 cột/trạm) hiện dùng mưa tổng hợp dự phòng + _Unit Hydrograph_ do chưa nạp chuỗi lịch sử ERA5-Land nhiều năm.
+ *Hướng mở rộng thực nghiệm học máy:* Cần bổ sung nhãn ngập thực tế từ nhiều trận bão khác nhau và chuỗi quan trắc mực nước – lưu lượng xả hồ nhiều năm để nâng Precision/PR-AUC của GeoAI và độ tin cậy tầm xa (`+12h..+72h`) của AI 1D.

*5. Cảnh báo cuốn trôi, sơ tán & biên tập sông suối:* Mô-đun phát hiện điểm nguy hiểm đánh giá ngưỡng cuốn trôi $v times h$ và tìm điểm trú ẩn gần nhất theo khoảng cách Haversine. Phân hệ biên tập sông suối gồm các chức năng bắt đáy thung lũng DEM trong bán kính 45 m, làm mượt đường cong Catmull-Rom bảo toàn cao độ $Z$, công cụ vẽ trực quan (hoàn tác/làm lại, cắt và đảo chiều dòng chảy) và trình xuất/nhập GeoJSON nạp nóng vào WebGL.

== Phương pháp kiểm thử, kiểm định và quản lý rủi ro

Hệ thống được xác thực qua 4 tầng: (1) kiểm tra kiểu tĩnh TypeScript và đóng gói ứng dụng; (2) bộ kiểm thử tự động 21 phân hệ; (3) bộ kịch bản kiểm định ưu tiên và đo độ trễ độc lập nhằm đối chiếu sai số DEM so với FABDEM 30 m, kiểm toán nguồn 32 trạm/hồ, tính IoU hình học thực và đo phân bố độ trễ P50/P95/P99; (4) nguyên tắc an toàn: không khảo sát khi có lũ, định vị GPS theo cơ chế xin phép tường minh (`Opt-in`, không thu thập dữ liệu cá nhân) và gắn khuyến cáo minh bạch không thay thế cảnh báo chính thức.
