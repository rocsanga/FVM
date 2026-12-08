#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")

= DỮ LIỆU, KIẾN TRÚC VÀ PHƯƠNG PHÁP NGHIÊN CỨU

== Nguồn dữ liệu, hệ quy chiếu và chuẩn hóa hai lớp địa hình

Toàn bộ dữ liệu quy chiếu về hệ tọa độ ngang WGS84 (108,517°–109,669° Đ; 11,299°–12,850° B); Đặc khu Trường Sa nằm ngoài khung nên chưa có địa hình 3D. Về độ cao đứng, FABDEM và NASADEM dùng mặt geoid EGM2008, còn mực nước trạm Việt Nam dùng mốc Hòn Dấu (VN2000), chênh nhau vài décimét đến gần 1 m. Hệ thống dùng độ cao tương đối HAND nên triệt tiêu phần lớn độ lệch hằng số này.

#figure(
  table(
    columns: (0.6fr, 1.46fr, 1.15fr),
    align: (left + horizon, left + horizon, left + horizon),
    table.header([Nhóm dữ liệu], [Nguồn và xử lý], [Tính chất]),
    [Địa hình DEM hai lớp],
    [FABDEM v1.2 @hawker2022 và NASADEM @nasa2020 (30,8 m) hạ mẫu 4×4 + giữ cực tiểu 24.714 ô sông thành lưới #vi(m.dem_grid.rows_ns)×#vi(m.dem_grid.cols_ew) .],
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

Để thu gọn dữ liệu lưới địa hình vùng Khánh Hòa cho trình duyệt tải nhanh, hệ thống áp dụng ba bước cải tiến: (1) lưu số nguyên Int16 theo bước 0,1 m, giảm 10 lần sai số làm tròn còn ±0,05 m; (2) gộp khối 4×4 căn tâm kèm giữ giá trị thấp nhất của đáy thung lũng trên 24.714 ô sông; (3) nén vi sai 2D tách chiều cao tán phủ DSM − DTM, đưa dung lượng tệp xuống còn #m.dem_grid.file_mb_vi MB.

#figure(
  image("../assets/dem_elevation.png", width: 100%),
  caption: [Bản đồ độ cao số NASADEM 30 m (trái) và phân bố cao trình khu vực Khánh Hòa – Ninh Thuận (phải).],
)

== Kiến trúc 3 tầng và luồng dữ liệu

Ứng dụng tách thành 3 tầng xử lý độc lập (Hình 3):
+ Tầng Dữ liệu: Quản lý lưới địa hình web, lưới thủy lực và kết nối dữ liệu mưa Open-Meteo.
+ Tầng Tính toán: Chạy nội suy song tuyến tính, chuỗi SCS-CN → Muskingum → Manning 1D → HAND và mô hình Random Forest.
+ Tầng Hiển thị 3D: Kết xuất qua MapLibre GL JS, giữ khối địa hình 3D trong ranh giới tỉnh và làm phẳng vùng ngoài ở cao độ 0 m (giúp giảm tải tính toán và cải thiện tốc độ khung hình FPS).

#figure(
  image("../assets/method_workflow.png", width: 100%),
  caption: [Kiến trúc 3 tầng và luồng dữ liệu giữa lưới hiển thị #m.dem_grid.resolution_m_vi m với lưới thủy lực #vi(m.dem_grid.hydro_raster_m) m.],
)

== Phương pháp thủy văn và học máy

*1. Nội suy song tuyến tính cao độ:* Cao độ $h$ tại tọa độ tương đối $d_x, d_y in [0, 1]$ được nội suy từ 4 đỉnh lân cận:
$ h(d_x, d_y) = (1 - d_y)((1 - d_x) h_(00) + d_x h_(10)) + d_y ((1 - d_x) h_(01) + d_x h_(11)) $

*2. Dòng chảy mặt SCS-CN, Muskingum và Manning 1D:* Phương pháp SCS-CN @usda1986 với tổn thất ban đầu $I_a = 0,2 S$ tính dòng chảy mặt $Q_"mặt"$ (mm) từ lượng mưa $P$ (mm) và chỉ số đường cong $C N$:
$
  S = 25400 / (C N) - 254, quad Q_"mặt" = cases(0 & "khi " P <= "0,2" S, (P - "0,2" S)^2 / (P + "0,8" S) & "khi " P > "0,2" S)
$
Với kịch bản mưa ngắn hạn $P = 190$ mm ở ẩm độ trung bình , rừng dốc ($C N = 78$) cho $Q_"mặt" = 124,8$ mm (65,7%), còn đô thị ($C N = 88$) cho $154,0$ mm (81,0%). Lưu lượng tiểu lưu vực được diễn toán qua 12 nút sông theo Muskingum @cunge1969 ($K = "1,8–7,4 giờ"$, $X = "0,16–0,25"$), rồi quy đổi ra mực nước bằng công thức Manning 1D: $Q = (1/n) A R^(2/3) S_0^(1/2)$. Tại Đồng Trăng (trạm QĐ 05/2020/QĐ-TTg @qd05_2020, Báo động 3 = 11,0 m), lưu lượng đỉnh ước tính đạt 2.450 m#super[3]/s ở mực 12,2 m, khớp bậc độ lớn lũ Damrey (12,18 m). Hình 4 tách bạch ngưỡng QĐ 05/2020 tại Đồng Trăng với ngưỡng tràn tham chiếu ước lượng (−1,5 m và −4,2 m) tại hai cầu cửa sông chịu triều là Vĩnh Phương và Xóm Bóng.

#figure(
  image("../assets/river_bathymetry_clean.png", width: 100%),
  caption: [Ba mặt cắt lòng sông với tham số ước lượng Manning 1D, phân biệt ngưỡng QĐ 05/2020 tại Đồng Trăng và ngưỡng tham chiếu tại Vĩnh Phương, Xóm Bóng.],
)

*3. Chỉ số HAND, tràn bờ liên thông và kịch bản minh họa:*
- Lưới thủy lực : Từ mạng sông hồ RiverATLAS và LakeATLAS, Priority-Flood @barnes2014 chạy 2 lượt: lượt 1 tính HAND @nobre2011; lượt 2 mô phỏng tràn liên thông 8 hướng có ma sát trên #vi(m.dem_grid.hydro_floodplain_cells) ô đồng bằng, kèm #vi(m.dem_grid.hydro_pluvial_cells) ô trũng kín tụ mưa. Vận tốc $v$ ước lượng theo Manning để kiểm tra ngưỡng cuốn trôi $v times h >= "0,64"$ m#super[2]/s @abt1989.
- Tái hiện lũ lịch sử 3D (0h–72h): Mô phỏng 3 pha ( dâng – đỉnh – rút ) cho bão Damrey 2017 (Đồng Trăng 12,18 m, đỉnh +32h), Toraji 2018 (mưa đọng đô thị Nha Trang 235 mm/3h, đỉnh +22h) và lũ (18,19,20)/11/2025 (Đồng Trăng 13,14 m, Ninh Hòa 6,73 m, đỉnh +30h), nội suy từ mốc đỉnh trạm.
- Kịch bản minh họa RP10/50/100: Khoanh 7 rốn lũ hạ lưu (Vĩnh Phương, Vĩnh Ngọc, Diên Điền, Ninh Hòa, Phước Sơn, An Hải, Sông Pha) với hệ số bán kính 0,85 / 1,15 / 1,45 để làm mặt nạ đánh giá bộ lọc ngập.

*4. Random Forest 60 cây:*
Huấn luyện bằng scikit-learn theo Breiman @breiman2001 trên #vi(m.ml.grid_cells_total) ô lưới 247,4 m chia 3 khối vĩ độ (Hình 1): vùng Trung (39.991 ô; 2,48% ngập) và vùng Bắc (33.239 ô; 1,86% ngập) dùng để huấn luyện và chọn siêu tham số (60 cây, độ sâu 10, ngưỡng 0,55; đối chứng Hồi quy Logistic ngưỡng 0,20); vùng Nam (#vi(m.ml.south_n) ô; #vi(m.ml.south_pos_pct)% ngập) kiểm tra độc lập. Bốn đặc trưng gồm: cao độ FABDEM, độ dốc Horn 3×3, khoảng cách tới 1.171 đỉnh sông Strahler ≥ 3 và HAND (chênh cao tới đỉnh sông gần nhất theo đường chim bay; trên web trích xuất từ lưới #m.dem_grid.resolution_m_vi m). Kết quả được kiểm định thêm bằng LORO-CV 3 vùng và bootstrap 384 khối 0,03° × 0,03°.

== Quy trình đối chiếu ảnh radar xuyên mây Sentinel-1

Ảnh Sentinel-1A 10 m ngày 05/11/2017 (khi nước bắt đầu rút) đối chiếu ảnh nền 12/10/2017 @esa2017 được lọc nhiễu Lee, tách nước bằng ngưỡng Otsu ở $sigma^0 < -16,8$ dB và bỏ sườn dốc ≥ 5°, cho #vi(m.sar_iou.sar_10m_km2) km² mặt nước. Trên web, lớp này được khái quát thành  #vi(m.sar_iou.sar_poly_km2) km² (#vi(m.sar_iou.sar_grid92_km2) km² trên lưới #vi(m.dem_grid.hydro_raster_m) m). Do chưa lưu mặt nạ 10 m thô, phép đo IoU thực hiện trên 4 đa giác theo 3 phạm vi: toàn đất liền tỉnh (#vi(m.study_area.province_land_km2) km²), khung bao 4 đa giác (#vi(m.study_area.sar_bbox_km2) km²) và bên trong 7 vùng RP50; riêng đa giác Phan Rang – Đầm Nại chịu nhiễu từ ao tôm và ruộng muối.
