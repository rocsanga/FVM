#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")

= DỮ LIỆU, KIẾN TRÚC VÀ PHƯƠNG PHÁP NGHIÊN CỨU

== Nguồn dữ liệu, hệ quy chiếu và chuẩn hóa hai lớp địa hình

Toàn bộ dữ liệu quy chiếu về hệ tọa độ ngang WGS84 trong khung 108,517°–109,669° Đ và 11,299°–12,850° B (Đặc khu Trường Sa nằm ngoài khung nên chưa có địa hình 3D). Về mặt chuẩn độ cao đứng, FABDEM và NASADEM dùng geoid EGM2008, trong khi mực nước các trạm thủy văn Việt Nam dùng hệ độ cao quốc gia Hòn Dấu; độ lệch giữa hai mặt chuẩn có thể đạt vài decimét đến gần 1 m (cùng bậc với độ sâu ngập nông). Hiện hệ thống dùng độ cao tương đối so với lòng dẫn (HAND) cho mô phỏng ngập nên triệt tiêu phần lớn độ lệch hằng số này, nhưng chưa quy đổi cao trình tuyệt đối sang mốc VN2000/Hòn Dấu. Bảng 4 phân tách dữ liệu thực và dữ liệu ước lượng/tổng hợp.

#figure(
  table(
    columns: (0.95fr, 1.40fr, 1.15fr),
    align: (left, left, left),
    table.header([Nhóm dữ liệu], [Nguồn và xử lý], [Tính chất & giấy phép]),
    [Địa hình kép hai lớp],
    [FABDEM v1.2 (bỏ cây và công trình) [5] & NASADEM [6], gốc 30,8 m; hạ mẫu khối 4× (trung bình khối 4×4 kết hợp giữ cực tiểu 24.714 ô rãnh sông RiverATLAS) thành lưới 1.396 hàng × 1.036 cột (#m.dem_grid.resolution_m_vi m), lưu `Int16` bước 0,1 m + chiều cao tán nén vi sai `base64_delta_rle_v2` còn #m.dem_grid.file_mb_vi MB.],
    [Dữ liệu vệ tinh thực (đã hạ mẫu); FABDEM mang giấy phép phi thương mại `CC BY-NC-SA 4.0`.],

    [Độ sâu ven bờ], [GEBCO 2026 [7] tại 5 vịnh/đầm (Nha Trang sâu tới −51 m).], [Dữ liệu đo sâu toàn cầu (mở).],
    [Sông, hồ, trạm, ĐVHC & POI],
    [RiverATLAS [8]; #m.study_area.admin_units ĐVHC (NQ 202/2025/QH15); #m.monitoring_network.shelters_count điểm trú ẩn & #m.monitoring_network.poi_reference_count điểm xung yếu (POI); #m.monitoring_network.total_points điểm giám sát (#m.monitoring_network.hydrology_stations trạm sông + #m.monitoring_network.rain_stations trạm mưa + #m.monitoring_network.reservoirs hồ tổng #vi(m.monitoring_network.reservoirs_total_capacity_million_m3) triệu m#super[3]) và #m.monitoring_network.synthetic_extra_nodes_1d nút mô phỏng 1D.],
    [Tên và vị trí tham khảo; mực nước/lưu lượng tĩnh là giá trị khởi tạo mô phỏng (gắn nhãn *Mô phỏng giả lập*); 18/32 tọa độ là *vị trí tham khảo*; ranh giới/POI tổng hợp nguồn mở.],

    [Thời tiết, nền bản đồ & ảnh radar],
    [Open-Meteo trực tuyến; 3 nền bản đồ vệ tinh/ảnh (Esri World Imagery & Clarity, Google Satellite Hybrid, EOX Sentinel-2 Cloudless) + nền tối vector/CARTO; 4 đa giác bão Damrey từ Sentinel-1A [9]; nhãn tham chiếu GloFAS trên SitRep.],
    [Thời tiết thật; 4 đa giác SAR khái quát hóa; nền bản đồ ghi nhận nguồn và giấy phép hiển thị theo điều khoản từng nhà cung cấp (Esri, Google, EOX, OSM/CARTO); GloFAS gắn nhãn tham chiếu tĩnh.],

    [Mặt cắt, kịch bản, lũ lịch sử & chuỗi 1D],
    [5 mặt cắt Manning 1D; 3 cấp kịch bản (RP10/50/100), 3 trận lũ lịch sử (Damrey 2017, Toraji 2018, 11/2025, nội suy 72 giờ); chuỗi 1D 12 nút trạm & lớp trũng kín (#vi(m.dem_grid.hydro_pluvial_cells) ô).],
    [Tham số ước lượng; lũ lịch sử lấy mốc đỉnh trạm công bố kết hợp nội suy pha dâng – rút; đa giác RP tổng hợp quanh 7 rốn lũ.],
  ),
  caption: [Nguồn dữ liệu, giấy phép và mức độ thực nghiệm trong FVM 3D.],
)

*Chi tiết lưới #m.dem_grid.resolution_m_vi m và khắc phục sai số lượng tử `Int16`:* Phiên bản ban đầu dùng lưới bước nhảy 8× (699 × 519 nút, bước ~247,4 m) lưu `Int16` theo đơn vị mét (±0,5 m lượng tử), gây mất chi tiết sườn dốc và thung lũng hẹp. Để khắc phục trong giới hạn < 3 MB, hệ thống đã chuyển sang: (i) lưu `Int16` theo đơn vị décimét (hệ số tỷ lệ `0,1 m`), giảm 10 lần sai số lượng tử xuống ±0,05 m; (ii) tổng hợp khối 4×4 căn tâm (#vi(m.dem_grid.rows_ns) hàng B–N × #vi(m.dem_grid.cols_ew) cột Đ–T = #vi(m.dem_grid.total_nodes) nút, bước 123,7 m ở xích đạo hoặc 121,0 × 122,9 m ở 12,1°B) kết hợp bảo toàn đáy thung lũng trên 24.714 ô sông RiverATLAS; và (iii) nén vi sai 2D + zero-RLE (`base64_delta_rle_v2`) cùng tách lớp thứ hai thành chiều cao tán `DSM − DTM`, đạt #m.dem_grid.file_mb_vi MB và giải mã nền trong Web Worker (Node.js giải mã đồng bộ hết 38,0 ms). Hình 2 minh họa bản đồ độ cao số NASADEM 30 m cùng phân bố cao trình vùng nghiên cứu.

#figure(
  image("../assets/dem_elevation.png", width: 96%),
  caption: [Bản đồ độ cao số NASADEM 30 m khu vực Khánh Hòa – Ninh Thuận (trái) và phân bố cao trình địa hình thể hiện vùng đồng bằng duyên hải (< 20 m) và ranh giới bán sơn địa – núi cao (> 500 m) (phải).],
)

== Kiến trúc 3 tầng và luồng dữ liệu

Ứng dụng tách thành 3 tầng độc lập (Hình 3): (1) Tầng Dữ liệu quản lý lưới web #m.dem_grid.resolution_m_vi m (`khanhhoa_ninhthuan_dem_grid.json`, #m.dem_grid.file_mb_vi MB), lưới thủy lực #vi(m.dem_grid.hydro_raster_m) m (`fvm_hydro_raster_90m.bin.gz`), Web Workers giải mã bất đồng bộ, bộ đệm IndexedDB/Cache Storage và gọi API Open-Meteo; (2) Tầng Tính toán chạy nội suy song tuyến tính, chuỗi vật lý SCS-CN → Muskingum → Manning 1D → HAND và suy luận Rừng ngẫu nhiên (trong `geoCompute.worker.ts`); (3) Tầng Hiển thị 3D kết xuất bằng MapLibre GL JS với giao thức `khanhhoa-dem://` giữ khối 3D trong ranh giới tỉnh và làm phẳng vùng ngoài bằng ô đệm 0 m.

#figure(
  image("../assets/method_workflow.png", width: 100%),
  caption: [Sơ đồ luồng dữ liệu qua 3 tầng của FVM 3D và sự phân vai giữa lưới hiển thị #m.dem_grid.resolution_m_vi m (nâng cấp từ 247,4 m) với lưới thủy lực #vi(m.dem_grid.hydro_raster_m) m.],
)

== Phương pháp thủy văn và học máy

*1. Nội suy song tuyến tính cao độ:* Cao độ $h$ tại điểm bất kỳ trong ô lưới được nội suy từ 4 đỉnh lân cận $h_(00), h_(10), h_(01), h_(11)$ theo tọa độ tương đối $d_x, d_y in [0, 1]$:
$ h(d_x, d_y) = (1 - d_y)((1 - d_x) h_(00) + d_x h_(10)) + d_y ((1 - d_x) h_(01) + d_x h_(11)) $

*2. Dòng chảy mặt SCS-CN, Muskingum và Manning 1D:* Phương pháp SCS-CN [10] (với giả định chuẩn tổn thất ban đầu $I_a = 0,2 S$) ước lượng độ sâu dòng chảy mặt $Q_"mặt"$ (mm) từ lượng mưa $P$ (mm) và chỉ số đường cong $C N$:
$
  S = 25400 / (C N) - 254, quad Q_"mặt" = cases(0 & "khi " P <= "0,2" S, (P - "0,2" S)^2 / (P + "0,8" S) & "khi " P > "0,2" S)
$
Ví dụ với kịch bản mưa lớn ngắn hạn $P = 190$ mm (khoảng 54% tổng mưa bão Damrey >350 mm) ở ẩm độ trung bình (AMC II), vùng rừng dốc ($C N = 78$) sinh $Q_"mặt" = 124,8$ mm (65,7%), còn đô thị ($C N = 88$) sinh $Q_"mặt" = 154,0$ mm (81,0%). Lưu lượng từ tiểu lưu vực được diễn toán qua 12 nút sông bằng phương pháp Muskingum [20] với tham số cấu hình ước lượng $K = "1,8–7,4 giờ"$ và $X = "0,16–0,25"$ (Phụ lục B), sau đó quy đổi ra mực nước theo công thức Manning 1D: $Q = (1/n) A R^(2/3) S_0^(1/2)$. Tại Đồng Trăng (trạm chính thức theo QĐ 05/2020/QĐ-TTg [1], Báo động 3 = 11,0 m), lưu lượng đỉnh ước tính đạt 2.450 m#super[3]/s tại mực nước 12,2 m, phù hợp bậc độ lớn lũ lịch sử Damrey (đỉnh 12,18 m). Tuy nhiên, Hình 4 phân tách rõ: Cầu Vĩnh Phương và Cầu Xóm Bóng (cửa sông chịu thủy triều) không thuộc danh mục trạm QĐ 05/2020, nên các đường ngang trên hai mặt cắt này chỉ là ngưỡng tràn tham chiếu ước lượng (cùng đáy âm ước lượng −1,5 m và −4,2 m), không phải mực nước quy định pháp lý hay phân tích tần suất 100 năm chính thức.

#figure(
  image("../assets/river_bathymetry_clean.png", width: 100%),
  caption: [Ba mặt cắt lòng sông tiêu biểu (tham số ước lượng Manning 1D; tách bạch ngưỡng QĐ 05/2020 tại Đồng Trăng với ngưỡng tham chiếu ước lượng tại Vĩnh Phương và Xóm Bóng).],
)

*3. Chỉ số HAND, tràn bờ liên thông và kịch bản minh họa:*
- *Lưới thủy lực #vi(m.dem_grid.hydro_raster_m) m:* Từ mạng sông hồ RiverATLAS/LakeATLAS, thuật toán Priority-Flood [11] chạy hai lượt: lượt 1 tính độ cao tương đối HAND [3], lượt 2 mô phỏng nước tràn liên thông 8 hướng (#vi(m.dem_grid.hydro_floodplain_cells) ô đồng bằng nối thông) qua bờ thấp nhất có xét ma sát, kết hợp trường dung tích tụ mưa trũng kín (#vi(m.dem_grid.hydro_pluvial_cells) ô). Vận tốc $v$ (kiểm tra ngưỡng cuốn trôi $v times h >= "0,64"$ m#super[2]/s [12]) ước lượng theo Manning từ độ dốc địa hình và độ nhám tán phủ (NASADEM − FABDEM).
- *Tái hiện lũ lịch sử 3D (`0h → 72h`):* Mô phỏng quá trình 3 pha (*dâng chậm – đạt đỉnh – co rút*) cho 3 trận lũ tiêu biểu: Damrey 2017 (thiên tràn sông, Đồng Trăng 12,18 m, đỉnh `+32h`), Toraji 2018 (thiên mưa đọng trũng kín đô thị Nha Trang 235 mm/3h, đỉnh `+22h`) và 11/2025 (kết hợp cực đoan, Đồng Trăng 13,14 m, Ninh Hòa 6,73 m, đỉnh `+30h`). Các giờ trung gian được nội suy từ mốc đỉnh trạm công bố để trực quan hóa.
- *Kịch bản minh họa (RP10/50/100):* Gồm 7 vùng rốn lũ hạ lưu (Vĩnh Phương, Vĩnh Ngọc, Diên Điền, Ninh Hòa, Phước Sơn, An Hải, Sông Pha) phóng theo hệ số bán kính `0,85 / 1,15 / 1,45` cho 3 mức Nhỏ/Vừa/Lớn. Đây là đa giác minh họa (không phải mô phỏng 2D hay phân tích tần suất lặp), dùng làm mặt nạ đánh giá các bộ lọc ngập.

*4. Học máy không gian (Rừng ngẫu nhiên 60 cây):*
- *Dữ liệu và chia khối:* Huấn luyện bằng `scikit-learn` [24] theo Breiman [13] trên #vi(m.ml.grid_cells_total) ô lưới 247,4 m trong tỉnh, chia 3 khối vĩ độ (Hình 1): Trung (39.991 ô, 2,48% ngập), Bắc (33.239 ô, 1,86% ngập) để chọn siêu tham số (60 cây, sâu tối đa 10, ngưỡng 0,55; đối chứng Hồi quy Logistic ngưỡng 0,20), và Nam (#vi(m.ml.south_n) ô, #vi(m.ml.south_pos_pct)% ngập) làm tập kiểm tra độc lập.
- *Bốn đặc trưng đầu vào:* Cao độ FABDEM, độ dốc Horn 3×3 [23], khoảng cách tới 1.171 đỉnh sông Strahler ≥ 3 và `HAND*` (chênh cao với đỉnh sông gần nhất theo đường chim bay — khác với HAND thoát nước #vi(m.dem_grid.hydro_raster_m) m). Khi chạy trên trình duyệt, đặc trưng trích xuất từ lưới #m.dem_grid.resolution_m_vi m.
- *Kiểm định mở rộng:* Bổ sung kiểm định chéo luân phiên 3 vùng (LORO-CV) và bootstrap trên 384 khối không gian (`0,03° × 0,03°`).

== Quy trình đối chiếu ảnh radar xuyên mây Sentinel-1

Ảnh Sentinel-1A (10 m, chụp 05/11/2017 khi nước bắt đầu rút, đối chiếu nền 12/10/2017) [9] được lọc nhiễu đốm Lee [22], tách nước bằng ngưỡng Otsu [21] ($sigma^0 < -16,8$ dB) và loại sườn dốc ≥ 5°, thu được #vi(m.sar_iou.sar_10m_km2) km² mặt nước. Trên web, lớp tham chiếu được rút gọn thành 4 đa giác khái quát (#vi(m.sar_iou.sar_poly_km2) km², raster hóa #vi(m.dem_grid.hydro_raster_m) m là #vi(m.sar_iou.sar_grid92_km2) km² — rộng hơn ~38% do gộp một phần mô đất không ngập).

Do chưa lưu mặt nạ SAR 10 m thô, phép đo IoU đối chiếu trên 4 đa giác này theo 3 phạm vi: toàn đất liền tỉnh (#vi(m.study_area.province_land_km2) km²), khung bao 4 đa giác (#vi(m.study_area.sar_bbox_km2) km²) và bên trong 7 vùng RP50. Riêng đa giác kiểm tra vùng Nam (Phan Rang – Đầm Nại) có nhiều ao tôm, ruộng muối và đầm phá nên dễ nhiễu tín hiệu nước trên ảnh SAR.
