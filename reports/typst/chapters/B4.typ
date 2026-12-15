#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")

= DỮ LIỆU, KIẾN TRÚC VÀ PHƯƠNG PHÁP NGHIÊN CỨU

== Nguồn dữ liệu, hệ quy chiếu và chuẩn hóa hai lớp địa hình

Toàn bộ dữ liệu quy chiếu về hệ tọa độ ngang WGS84 (108,517°–109,669° Đ; 11,299°–12,850° B); Đặc khu Trường Sa nằm ngoài khung nên chưa có địa hình 3D. Về độ cao đứng, FABDEM và NASADEM @nasa2020 , còn mực nước trạm Việt Nam dùng mốc Hòn Dấu (VN2000), chênh nhau vài chục cm đến gần 1 m.

\

#figure(
  table(
    columns: (0.6fr, 1.46fr, 1.15fr),
    align: (left + horizon, left + horizon, left + horizon),
    table.header([Nhóm dữ liệu], [Nguồn và xử lý], [Tính chất]),
    [Địa hình DEM hai lớp],
    [FABDEM v1.2 @hawker2022 và NASADEM @nasa2020 (30,9 m) hạ mẫu 4×4 + giữ cực tiểu 24.714 ô sông thành lưới #vi(m.dem_grid.rows_ns)×#vi(m.dem_grid.cols_ew) .],
    [Vệ tinh thực mẫu.],

    [Độ sâu ven bờ], [GEBCO 2026 @gebco2026 tại 5 vịnh, đầm .], [Đo sâu toàn cầu nguồn mở.],
    [Sông, hồ, trạm, POI],
    [RiverATLAS @linke2019 , LakeATLAS;  #m.monitoring_network.poi_reference_count POI; #m.monitoring_network.total_points điểm giám sát  và 3 nút 1D.],
    [Mực nước/lưu lượng gắn nhãn.],

    [Thời tiết, nền & radar],
    [Open-Meteo @openmeteo2023; nền Esri, Google, EOX, OSM/CARTO;  Sentinel-1A @esa2017; GloFAS.],
    [Thời tiết thực;  SAR khái quát; GloFAS tham chiếu tĩnh.],

    [Mặt cắt, kịch bản & 1D],
    [5 mặt cắt Manning 1D; RP10/50/100; 3 trận lũ 72h; chuỗi 1D 12 nút.],
    [Tham số ước lượng; lũ nội suy từ đỉnh trạm; 7 rốn lũ RP.],
  ),
  caption: [Nguồn dữ liệu và mức độ thực nghiệm trong FVM 3D.],
)

Để thu gọn dữ liệu lưới địa hình vùng Khánh Hòa cho trình duyệt tải nhanh, hệ thống áp dụng ba bước cải tiến: \
(1) lưu số nguyên Int16 theo bước 0,1 m, giảm 10 lần sai số làm tròn còn ±0,05 m;\
(2) gộp khối 4×4 căn tâm kèm giữ giá trị thấp nhất của đáy thung lũng trên 24.714 ô sông; \
(3) hiệu sai theo chiều dài tách chiều cao tán phủ DSM − DTM, đưa dung lượng tệp từ khoảng 4GB xuống còn #m.dem_grid.file_mb_vi MB.

#figure(
  image("../assets/dem_elevation.png", width: 100%),
  caption: [Bản đồ độ cao số NASADEM 30 m (trái) và phân bố cao trình khu vực Khánh Hòa – Ninh Thuận (phải).],
)

== Kiến trúc 3 tầng và luồng dữ liệu

Ứng dụng tách thành 3 tầng xử lý độc lập (Hình 3):
+ Tầng Dữ liệu:
  • Độ cao địa hình. ( FABDEM và NASADEM)\
  •	Vị trí các con sông + hồ.(RiverATLAS , LakeATLAS)\
  •	Thu thập dữ liệu lượng mưa từ Open-Meteo ( lượng mưa lũ lịch sử và lượng mưa hiện tại )\
  •	Xác định vị trí các trạm khí tượng \
  •	Thu thập hình ảnh dữ liệu về mực nước.\
+ Tầng Tính toán: \
  •	Sử dụng thuật toán (Muskingum) để xác định dòng chảy lưu lượng\
  •	Dùng công thức Manning  để đo lấy mực nước → mực nước dâng.\
  •	Dùng thuật toán Priority-Flood để tính toán vùng liên thông với sông.\
  •	Tính vận tốc dòng nước\
  • Đào tạo mô hình học máy để dự đoán dữ liệu đã xử lý, dự đoán khả năng xảy ra ngập lụt của 1 điểm.

+ Tầng Hiển thị 3D:\
  •	Sử dụng ngôn ngữ lập trình: MapLibre GL JS 5.2 + React 19.\
  •	Dựng địa hình 3D từ dữ liệu độ cao địa hình.\
  •	Xây dựng bản đồ mô phỏng mực nước hiện trạng tại các sông, hồ khi lũ gây ra ngập lụt.\
  •	Xây dựng tính năng tái hiện trận lũ lịch sử ở khắp nơi.\
  •	Dự báo mưa.\
  •	Chỉnh sửa các điểm neo của sông.\


#figure(
  image("/assets/method_workflow_v2-1.png", width: 100%),
  caption: [Kiến trúc 3 tầng và luồng dữ liệu giữa lưới hiển thị #m.dem_grid.resolution_m_vi m với lưới thủy lực #vi(m.dem_grid.hydro_raster_m) m.],
)

== Phương pháp thủy văn và học máy

*1. Nội suy song tuyến tính cao độ:*

Cao độ $h$ tại tọa độ tương đối $d_x, d_y in [0, 1]$ được nội suy từ 4 đỉnh lân cận:
$ h(d_x, d_y) = (1 - d_y)((1 - d_x) h_(00) + d_x h_(10)) + d_y ((1 - d_x) h_(01) + d_x h_(11)) $

*2. Dòng chảy mặt SCS-CN, Muskingum và Manning 1D:*

Phương pháp SCS-CN @usda1986 với tổn thất ban đầu $I_a = 0,2 S$ tính dòng chảy mặt $Q_"mặt"$ (mm) từ lượng mưa $P$ (mm) và chỉ số đường cong $C N$:
$
  S = 25400 / (C N) - 254, quad Q_"mặt" = cases(0 & "khi " P <= "0,2" S, (P - "0,2" S)^2 / (P + "0,8" S) & "khi " P > "0,2" S)
$

#figure(
  image("../assets/river_bathymetry_clean.png", width: 100%),
  caption: [Ba mặt cắt lòng sông với tham số ước lượng Manning 1D, phân biệt ngưỡng QĐ 05/2020 tại Đồng Trăng và ngưỡng tham chiếu tại Vĩnh Phương, Xóm Bóng.],
)

*3. Thực hiện các phép toán , thuật toán để kiểm thử , xử lý dữ liệu :*
- Mực nước : Từ mạng sông hồ RiverATLAS và LakeATLAS,dùng thuật toán Priority-Flood để tính toán vùng liên thông với sông thực hiện chạy 2 lượt:

  +lượt 1 tính HAND @nobre2011 \
  +lượt 2 mô phỏng tràn liên thông 8 hướng có ma sát trên #vi(m.dem_grid.hydro_floodplain_cells) ô đồng bằng, kèm #vi(m.dem_grid.hydro_pluvial_cells) ô trũng kín tụ mưa
. Vận tốc dòng nước $v$ ước lượng theo công thức Manning.
- Thu thập dữ liệu lũ lịch sử 3D : Mô phỏng 3 pha ( dâng – đỉnh – rút ) cho bão Damrey 2017 , Toraji 2018 .
- Kịch bản minh họa (RP10/50/100): Khoanh 7 vùng lũ lớn (Vĩnh Phương, Vĩnh Ngọc, Diên Điền, Ninh Hòa, Phước Sơn, An Hải, Sông Pha) với  bán kính 0,85 / 1,15 / 1,45 để làm dữ liệu mẫu sử dụng để đánh giá thuật toán .

*4. Random Forest 60 cây:* \
• Huấn luyện bằng scikit-learn (bộ thư viện trong Python) theo thuật toán Breiman @breiman2001 .\
• Dữ liệu ban đầu vùng Trung (39.991 ô; 2,48% ngập) , vùng Bắc (33.239 ô; 1,86% ngập) ,vùng Nam (#vi(m.ml.south_n) ô; #vi(m.ml.south_pos_pct)% ngập) \
• Dùng để huấn luyện và chọn tham số thích hợp (60 cây, độ sâu 10, ngưỡng 0,55)\
•  Đối chứng Hồi quy Logistic (ngưỡng 0,20); kiểm tra độc lập. Bốn đặc trưng gồm: cao độ FABDEM, độ dốc Horn 3×3, khoảng cách tới 1.171 đỉnh sông Strahler ≥ 3 và HAND (chênh cao tới đỉnh sông gần nhất theo đường chim bay).\
•  Kết quả được kiểm định thêm bằng LORO-CV 3 vùng và bootstrap 384 khối 0,03° × 0,03°.

