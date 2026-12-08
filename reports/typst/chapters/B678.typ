#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")
#let bp = m.browser_perf.before_after_scenarios
#let net4g = m.browser_perf.network_4g_emulated

= KẾT QUẢ KIỂM ĐỊNH THỰC NGHIỆM VÀ THẢO LUẬN

== Sai số hạ mẫu địa hình, kiểm toán dữ liệu và hiệu năng trình duyệt

*1. Sai số hạ mẫu và yêu cầu kỹ thuật #m.standardization.hypothesis_labels.kt1:* Lấy mẫu ngẫu nhiên #vi(m.dem_grid.sample_total) tọa độ (seed 2026), gồm #vi(m.dem_grid.sample_land_gt0) điểm đất liền (FABDEM > 0 m, trong đó #vi(m.dem_grid.sample_in_province) điểm trong tỉnh) và #vi(m.dem_grid.sample_ocean) điểm biển. So với FABDEM 30 m gốc @hawker2022 (Bảng 6), lưới #m.dem_grid.resolution_m_vi m (Int16 bước 0,1 m kèm bảo toàn đáy sông) đạt MAE = #m.dem_grid.lowland_mae_vi m ở đồng bằng thấp (< 15 m, dốc < 2°, $n = #m.dem_grid.lowland_n$), giảm #m.dem_grid.improvement_lowland_pct% so với lưới cũ 247,4 m (#vi(m.dem_grid.lowland_old_mae_m) m); đạt #box[MAE = #m.dem_grid.near_stream_mae_vi m] ven dẫn nước (HAND ≤ 5 m, $n = #m.dem_grid.near_stream_n$, giảm #m.dem_grid.improvement_near_stream_pct%); toàn bộ đất liền đạt MAE = #m.dem_grid.all_land_mae_vi m (giảm #m.dem_grid.improvement_all_land_pct%) và trong tỉnh đạt MAE = #m.dem_grid.in_province_mae_m m. Đây là sai số hạ mẫu so với FABDEM 30 m, chưa phải đo thủy chuẩn thực địa.

#figure(
  table(
    columns: (1.65fr, 0.50fr, 0.65fr, 0.70fr, 0.75fr),
    align: (left + horizon, center + horizon, center + horizon, center + horizon, center + horizon),
    table.header([Phân vùng kiểm tra], [Số điểm], [MAE (m)], [RMSE (m)], [Trung vị (m)]),
    [Đồng bằng: cao < 15 m, dốc < 2°],
    [#m.dem_grid.lowland_n],
    [#m.dem_grid.lowland_mae_vi],
    [#vi(m.dem_grid.lowland_rmse_m)],
    [#vi(m.dem_grid.lowland_median_m)],

    [Ven dẫn nước: HAND ≤ 5 m],
    [#m.dem_grid.near_stream_n],
    [#m.dem_grid.near_stream_mae_vi],
    [#vi(m.dem_grid.near_stream_rmse_m)],
    [0,39],

    [Độ dốc 2° đến < 15°], [964], [4,88], [7,21], [3,12],
    [Núi dốc ≥ 25°], [#m.dem_grid.steep_slope_n], [#vi(m.dem_grid.steep_slope_mae_m)], [12,01], [8,90],
    [Toàn bộ đất liền: cao > 0 m],
    [2.903],
    [#m.dem_grid.all_land_mae_vi],
    [#vi(m.dem_grid.all_land_rmse_m)],
    [#vi(m.dem_grid.all_land_median_m)],
  ),
  caption: [Sai số hạ mẫu lưới #m.dem_grid.resolution_m_vi m so với FABDEM 30 m, giảm #m.dem_grid.improvement_range_pct_vi MAE so với lưới 247,4 m.],
)

*2. Kiểm toán #m.monitoring_network.total_points trạm, hồ và 20 điểm xung yếu:* Sau khi đồng bộ trạm Vĩnh Phương, sửa đỉnh đập Hoa Sơn (42,5 m > MNDBT 38,5 m) và sửa vĩ độ trạm Phan Rang NT-TV-01 (từ 11.9767 về 11.5767, đưa FABDEM từ 387 m về 6 m, sát mốc 5 m), hệ thống còn #m.monitoring_network.outliers_gt_15m/#m.monitoring_network.total_points điểm (#vi(m.monitoring_network.outliers_pct)%, giảm từ #m.monitoring_network.outliers_gt_15m_before_nt_tv_01_fix/#m.monitoring_network.total_points) lệch > 15 m so với FABDEM 30 m (#m.monitoring_network.outliers_by_category.hydrology trạm sông, #m.monitoring_network.outliers_by_category.rain trạm mưa núi như Phước Bình, #m.monitoring_network.outliers_by_category.reservoir hồ như Ea Krông Rou), đều gắn cờ "vị trí tham khảo"; 20 điểm xung yếu là tập nguồn mở minh họa kịch bản.

*3. Hiệu năng Node.js và trình duyệt:* Trên Node.js #m.node_benchmark.node_version (CPU #m.node_benchmark.cpu_model), mỗi lượt tra DEM #m.dem_grid.resolution_m_vi m mất #vi(m.node_benchmark.dem_lookup_per_call_us) µs (#vi(m.node_benchmark.dem_pure_batch_us) µs thuần vòng lặp), duyệt cây Rừng ngẫu nhiên mất #vi(m.node_benchmark.geoai_tree_batch_us) µs và cập nhật trường ngập #vi(m.dem_grid.hydro_raster_m) m mất #vi(m.node_benchmark.hydro_field_update_ms) ms. Đo trực tiếp bản vite preview trên Chrome Desktop 1280×800 và giả lập di động 390×844 (4× CPU, mạng 4G), các tối ưu Web Workers, LOD mặt nước 3D, tách sông Strahler và 3 mức chất lượng cho kết quả ở Bảng 7.

#figure(
  table(
    columns: (1.55fr, 0.65fr, 0.65fr, 0.80fr, 0.80fr),
    align: (left + horizon, center + horizon, center + horizon, center + horizon, center + horizon),
    table.header([Kịch bản đo trên Chrome], [Trước (FPS)], [Sau (FPS)], [Long Task trước], [Long Task sau]),
    [Toàn cảnh 3D: xoay và kéo],
    [#vi(bp.overview_rotate_pan.before_avgFps)],
    [#vi(bp.overview_rotate_pan.after_avgFps)],
    [2.416 ms],
    [755 ms],

    [Cận cảnh Nha Trang: xoay nghiêng],
    [#vi(bp.nha_trang_zoom_rotate_pan.before_avgFps)],
    [#vi(bp.nha_trang_zoom_rotate_pan.after_avgFps)],
    [8.083 ms],
    [4.488 ms],

    [Tái hiện lũ Damrey 2017],
    [#vi(bp.historical_flood_replay_damrey.before_avgFps)],
    [#vi(bp.historical_flood_replay_damrey.after_avgFps)],
    [9.698 ms],
    [2.926 ms],

    [Xưởng River Studio 2D], [#vi(bp.river_studio.before_avgFps)], [#vi(bp.river_studio.after_avgFps)], [0 ms], [0 ms],
    [Di động 390×844, 4× CPU],
    [#vi(bp.mobile_390x844_4x_cpu_touch.before_avgFps)],
    [#vi(bp.mobile_390x844_4x_cpu_touch.after_avgFps)],
    [—],
    [—],
  ),
  caption: [Hiệu năng trước và sau tối ưu trên Chrome Desktop 1280×800 và di động 4× CPU. Trên mạng 4G mô phỏng, tải lần đầu đạt FCP #vi(net4g.cold.fcpMs) ms và sẵn sàng sau #vi(net4g.cold.appInteractiveMs) ms (#vi(net4g.cold.localTransferKB) KB); mở lại từ bộ đệm đạt FCP #vi(net4g.warm.fcpMs) ms, tương tác sau #vi(net4g.warm.appInteractiveMs) ms; bộ nhớ sau 4 lần chuyển tab giảm 59,35 MB.],
)

== Đối chiếu công bằng trên ảnh radar Sentinel-1 — Giả thuyết #m.standardization.hypothesis_labels.h2

Bảng 8 và Hình 7 so sánh các phương pháp tự động trên toàn đất liền (#vi(m.study_area.province_land_km2) km²) và khi cắt theo mặt nạ 7 vùng RP50 (#vi(m.sar_iou.rp50_unfiltered_area) km²), đối chiếu 4 đa giác Sentinel-1A @esa2017 trên lưới #vi(m.dem_grid.hydro_raster_m) m đã loại mặt biển.

#figure(
  image("../assets/sar_overlay_validation.png", width: 80%),
  caption: [Chồng lớp RP50 lên 4 đa giác Sentinel-1A bão Damrey 2017 đã loại biển: chưa lọc HAND đạt IoU = #m.sar_iou.rp50_unfiltered_iou_vi%; lọc HAND ≤ 20 m đạt #vi(m.sar_iou.rp50_hand20_iou)%, HAND ≤ 5 m đạt #m.sar_iou.rp50_hand5_iou_vi% và dâng phẳng ≤ 7 m đạt #m.sar_iou.rp50_bathtub7_iou_vi%.],
)

#figure(
  table(
    columns: (2.25fr, 0.65fr, 0.52fr, 0.58fr, 0.50fr),
    align: (left + horizon, center + horizon, center + horizon, center + horizon, center + horizon),
    table.header(
      [Phương án trên lưới 92,8 m, đã loại biển], [Diện tích (km#super[2])], [IoU (%)], [Chuẩn (%)], [Phủ (%)]
    ),
    [Toàn tỉnh: Dâng phẳng ≤ 6,0 m], [479,55], [#m.sar_iou.global_bathtub_max_iou_vi], [18,29], [64,94],
    [Toàn tỉnh: Dâng phẳng ≤ 7,0 m],
    [#vi(m.sar_iou.global_bathtub_7m_area)],
    [#vi(m.sar_iou.global_bathtub_7m_iou)],
    [#vi(m.sar_iou.global_bathtub_7m_p)],
    [#vi(m.sar_iou.global_bathtub_7m_r)],

    [Toàn tỉnh: Chỉ HAND ≤ 3,0 m],
    [#vi(m.sar_iou.global_hand_3m_area)],
    [#vi(m.sar_iou.global_hand_3m_iou)],
    [#vi(m.sar_iou.global_hand_3m_p)],
    [#vi(m.sar_iou.global_hand_3m_r)],

    [Toàn tỉnh: Tràn liên thông +3,5 m],
    [#vi(m.sar_iou.global_spill_35_area)],
    [#vi(m.sar_iou.global_spill_35_iou)],
    [#vi(m.sar_iou.global_spill_35_p)],
    [#vi(m.sar_iou.global_spill_35_r)],

    [Toàn tỉnh: Tràn +5 m, cao ≤ 15 m],
    [#vi(m.sar_iou.global_spill_5_15_area)],
    [#vi(m.sar_iou.global_spill_5_15_iou)],
    [#vi(m.sar_iou.global_spill_5_15_p)],
    [#vi(m.sar_iou.global_spill_5_15_r)],

    [RP10 trên 7 vùng, không lọc],
    [#vi(m.sar_iou.rp10_unfiltered_area)],
    [#vi(m.sar_iou.rp10_unfiltered_iou)],
    [#vi(m.sar_iou.rp10_unfiltered_p)],
    [#vi(m.sar_iou.rp10_unfiltered_r)],

    [RP100 trên 7 vùng, không lọc],
    [#vi(m.sar_iou.rp100_unfiltered_area)],
    [#vi(m.sar_iou.rp100_unfiltered_iou)],
    [#vi(m.sar_iou.rp100_unfiltered_p)],
    [#vi(m.sar_iou.rp100_unfiltered_r)],

    [RP50 trên 7 vùng, không lọc],
    [#vi(m.sar_iou.rp50_unfiltered_area)],
    [#m.sar_iou.rp50_unfiltered_iou_vi],
    [#vi(m.sar_iou.rp50_unfiltered_p)],
    [#vi(m.sar_iou.rp50_unfiltered_r)],

    [Cắt 7 vùng RP50: HAND ≤ 20 m],
    [#vi(m.sar_iou.rp50_hand20_area)],
    [#vi(m.sar_iou.rp50_hand20_iou)],
    [#vi(m.sar_iou.rp50_hand20_p)],
    [#vi(m.sar_iou.rp50_hand20_r)],

    [Cắt 7 vùng RP50: HAND ≤ 5 m],
    [#vi(m.sar_iou.rp50_hand5_area)],
    [#m.sar_iou.rp50_hand5_iou_vi],
    [#vi(m.sar_iou.rp50_hand5_p)],
    [#vi(m.sar_iou.rp50_hand5_r)],

    [Cắt 7 vùng RP50: Tràn ≤ 5 m],
    [#vi(m.sar_iou.rp50_spill5_area)],
    [#vi(m.sar_iou.rp50_spill5_iou)],
    [#vi(m.sar_iou.rp50_spill5_p)],
    [#vi(m.sar_iou.rp50_spill5_r)],

    [Cắt 7 vùng RP50: Dâng phẳng ≤ 7 m],
    [#vi(m.sar_iou.rp50_bathtub7_area)],
    [#m.sar_iou.rp50_bathtub7_iou_vi],
    [#vi(m.sar_iou.rp50_bathtub7_p)],
    [#vi(m.sar_iou.rp50_bathtub7_r)],
  ),
  caption: [So sánh các phương pháp trên toàn tỉnh và khi cắt trong 7 vùng RP50 (Chuẩn: Precision, Phủ: Recall).],
)

Bảy đa giác RP50 được khoanh quanh các đồng bằng hạ lưu thường ngập (co giãn 0,85 / 1,15 / 1,45), nên phép đánh giá tồn tại nguy cơ chọn mẫu thiên lệch làm phần tăng IoU phản ánh một phần tri thức chọn vùng từ trước:
+ Kết luận #m.standardization.hypothesis_labels.h2: #m.standardization.h2_conclusion Toàn tỉnh, dâng phẳng đạt tối đa #m.sar_iou.global_bathtub_max_iou_vi% (≤ 6 m); HAND ≤ 3 m đạt #vi(m.sar_iou.global_hand_3m_iou)%; tràn liên thông +3,5 m đạt #vi(m.sar_iou.global_spill_35_iou)%. Trong 7 vùng RP50, không lọc đạt #m.sar_iou.rp50_unfiltered_iou_vi%, HAND ≤ 5 m đạt #m.sar_iou.rp50_hand5_iou_vi%, còn dâng phẳng ≤ 7,0 m đạt #m.sar_iou.rp50_bathtub7_iou_vi%.
+ Chênh lệch giữa 4 đa giác SAR: RP50 không lọc đạt cao tại Nha Trang – Vĩnh Phương (#vi(m.sar_iou.per_polygon.s1_gt_song_cai_nha_trang.rp50_iou)%) và Diên Khánh (#vi(m.sar_iou.per_polygon.s1_gt_dien_khanh.rp50_iou)%, lên #vi(m.sar_iou.per_polygon.s1_gt_dien_khanh.rp50_hand20_iou)% khi lọc HAND ≤ 20 m); đạt trung bình tại Ninh Hòa (#vi(m.sar_iou.per_polygon.s1_gt_ninh_hoa_ha_du.rp50_iou)%) và thấp tại Phan Rang – Đầm Nại (#vi(m.sar_iou.per_polygon.s1_gt_phan_rang_dam_nai.rp50_iou)%, lên #vi(m.sar_iou.per_polygon.s1_gt_phan_rang_dam_nai.rp50_hand5_iou)% khi lọc HAND ≤ 5 m) do vùng Phước Sơn lệch Tây và nhiễu ao tôm, đầm phá.
+ Độ nhạy miền và giới hạn: Thu hẹp miền về khung bao 4 đa giác (#vi(m.study_area.sar_bbox_km2) km²) tăng Precision của RP50 lên #vi(m.sar_iou.rp50_sar_bbox_p)% (IoU = #vi(m.sar_iou.rp50_sar_bbox_iou)%). Vì thiếu mặt nạ SAR 10 m thô, chênh lệch vài điểm phần trăm chưa đủ kết luận ý nghĩa thống kê.

== Đánh giá học máy cho giả thuyết #m.standardization.hypothesis_labels.h3 — Kết quả âm tính

Bảng 9 tổng hợp kết quả trên tập kiểm tra độc lập vùng Nam (#vi(m.ml.south_n) ô; #m.ml.south_pos ô dương tính = #vi(m.ml.south_pos_pct)%). PR-AUC của riêng −cao độ là #vi(m.ml.elev_le_4m_pr_auc) và −HAND\* là #vi(m.ml.hand_star_pr_auc).

#figure(
  table(
    columns: (1.95fr, 0.62fr, 0.58fr, 0.55fr, 0.68fr),
    align: (left + horizon, center + horizon, center + horizon, center + horizon, center + horizon),
    table.header([Phương pháp trên tập Nam], [Chuẩn (%)], [Phủ (%)], [F1], [PR-AUC]),
    [Luật HAND\* ≤ 1,0 m, tối ưu thẩm định], [2,78], [48,33], [#vi(m.ml.hand_star_f1)], [#vi(m.ml.hand_star_pr_auc)],
    [Luật cao độ ≤ 4,0 m, tối ưu thẩm định], [11,88], [65,31], [#vi(m.ml.elev_le_4m_f1)], [#vi(m.ml.elev_le_4m_pr_auc)],
    [Luật hậu nghiệm cao độ ≤ 5,0 m, oracle],
    [12,72],
    [85,89],
    [#vi(m.ml.elev_le_5m_f1)],
    [#vi(m.ml.elev_le_4m_pr_auc)],

    [Hồi quy Logistic, ngưỡng 0,20], [13,52], [28,95], [#vi(m.ml.logreg_f1)], [#vi(m.ml.logreg_pr_auc)],
    [Rừng ngẫu nhiên 60 cây, ngưỡng 0,55], [15,92], [37,56], [#vi(m.ml.rf_f1)], [#vi(m.ml.rf_pr_auc)],
  ),
  caption: [So sánh Rừng ngẫu nhiên trên lưới 247,4 m với luật ngưỡng đơn biến trên tập Nam (#vi(m.ml.south_pos)/#vi(m.ml.south_n) ô dương tính).],
)

Giả thuyết #m.standardization.hypothesis_labels.h3 không được ủng hộ ở vùng Nam: Rừng ngẫu nhiên @breiman2001 đạt F1 = #vi(m.ml.rf_f1), PR-AUC = #vi(m.ml.rf_pr_auc), chỉ ngang luật cao độ ≤ 5,0 m (F1 = #vi(m.ml.elev_le_5m_f1)) và giao phủ khoảng tin cậy 95% trên 384 khối không gian (F1 = 0,208 [0,058–0,353]; PR-AUC = 0,132 [0,035–0,269]). Trong LORO-CV 3 vùng, Trung và Bắc đạt F1 cao hơn (#vi(m.ml.loro_central_rf_f1) và #vi(m.ml.loro_north_rf_f1) so với #vi(m.ml.loro_central_elev_f1) và #vi(m.ml.loro_north_elev_f1)), nhưng có rò rỉ dữ liệu nhẹ do tham gia chọn siêu tham số (60 cây, sâu 10). Thử nghiệm dự báo 1D trên 12 trạm có NSE giảm từ 0,831 (+1h) xuống 0,281 (+6h) và âm từ +24h (−0,110), nên ứng dụng tắt dự báo 1D và ưu tiên chuỗi vật lý khóa hạn sau +6 giờ.

== Hạn chế và rủi ro sử dụng

+ Giới hạn phân giải và thủy lực: Lưới web #m.dem_grid.resolution_m_vi m và thủy lực #vi(m.dem_grid.hydro_raster_m) m chưa giải phương trình nước nông 2D hay cống đô thị; chưa quy đổi từ geoid EGM2008 sang mốc Hòn Dấu (VN2000); Trường Sa ngoài khung dữ liệu.
+ Giới hạn kiểm chứng: Thiếu mặt nạ Sentinel-1 10 m thô @esa2017 và trận lũ độc lập thứ hai; còn #m.monitoring_network.outliers_gt_15m/#m.monitoring_network.total_points điểm trạm/hồ gắn cờ vị trí tham khảo do lệch > 15 m so với FABDEM 30 m.
+ Thiết bị thật, khảo sát và bản quyền: Chưa đo trên điện thoại phần cứng rời hay khảo sát SUS trên 20–30 học sinh (kèm đồng ý phụ huynh); FABDEM dùng giấy phép CC BY-NC-SA 4.0 @hawker2022; hệ thống không thay thế bản tin KTTV chính thức.
