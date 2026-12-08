#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")
#let bp = m.browser_perf.before_after_scenarios
#let net4g = m.browser_perf.network_4g_emulated

= KẾT QUẢ KIỂM ĐỊNH THỰC NGHIỆM VÀ THẢO LUẬN

== Sai số hạ mẫu địa hình, kiểm toán dữ liệu và hiệu năng trình duyệt

*1. Sai số hạ mẫu ở đồng bằng và vùng ven dẫn nước (#m.standardization.hypothesis_labels.kt1):* Lấy mẫu ngẫu nhiên đồng đều #vi(m.dem_grid.sample_total) tọa độ trong khung địa lý (`seed = 2026`) tách thành #vi(m.dem_grid.sample_land_gt0) điểm đất liền (`FABDEM > 0 m`, trong đó #vi(m.dem_grid.sample_in_province) điểm nằm trong ranh giới tỉnh) và #vi(m.dem_grid.sample_ocean) điểm biển. So sánh lưới web nâng cấp #m.dem_grid.resolution_m_vi m (`4×`, `Int16` bước `0,1 m` + bảo toàn rãnh sông RiverATLAS) với FABDEM 30 m (Bảng 6) cho thấy vùng đồng bằng thấp (cao độ < 15 m, dốc 30 m < 2°, n = #m.dem_grid.lowland_n) đạt MAE = #m.dem_grid.lowland_mae_vi m và RMSE = #vi(m.dem_grid.lowland_rmse_m) m — giảm #m.dem_grid.improvement_lowland_pct% so với lưới bước nhảy 247,4 m trước đó (MAE = #vi(m.dem_grid.lowland_old_mae_m) m). Vùng ven dẫn nước (HAND ≤ 5 m, n = #m.dem_grid.near_stream_n) đạt MAE = #m.dem_grid.near_stream_mae_vi m (RMSE #vi(m.dem_grid.near_stream_rmse_m) m, giảm #m.dem_grid.improvement_near_stream_pct% từ #vi(m.dem_grid.near_stream_old_mae_m) m) và toàn bộ #vi(m.dem_grid.sample_land_gt0) điểm đất liền đạt MAE = #m.dem_grid.all_land_mae_vi m (RMSE #vi(m.dem_grid.all_land_rmse_m) m, giảm #m.dem_grid.improvement_all_land_pct% từ #vi(m.dem_grid.all_land_old_mae_m) m; #vi(m.dem_grid.sample_in_province) điểm trong ranh giới tỉnh đạt MAE = #vi(m.dem_grid.in_province_mae_m) m). Lưu ý các con số này đo sai số hạ mẫu so với FABDEM 30 m, chưa phải sai số so với thủy chuẩn thực địa.

#figure(
  table(
    columns: (1.55fr, 0.50fr, 0.70fr, 0.75fr, 0.75fr),
    align: (left, center, center, center, center),
    table.header([Phân vùng kiểm tra (chồng lấn)], [Số điểm], [MAE (m)], [RMSE (m)], [Trung vị (m)]),
    [Đồng bằng (< 15 m, dốc 30 m < 2°)], [#m.dem_grid.lowland_n], [#m.dem_grid.lowland_mae_vi], [#vi(m.dem_grid.lowland_rmse_m)], [#vi(m.dem_grid.lowland_median_m)],
    [Vùng ven dẫn nước (HAND ≤ 5 m)], [#m.dem_grid.near_stream_n], [#m.dem_grid.near_stream_mae_vi], [#vi(m.dem_grid.near_stream_rmse_m)], [0,39],
    [Độ dốc trung bình 2° đến < 15°], [964], [4,88], [7,21], [3,12],
    [Núi dốc từ 25° trở lên], [#m.dem_grid.steep_slope_n], [#vi(m.dem_grid.steep_slope_mae_m)], [12,01], [8,90],
    [*Toàn bộ điểm đất liền (> 0 m)*], [*2.903*], [*#m.dem_grid.all_land_mae_vi*], [*#vi(m.dem_grid.all_land_rmse_m)*], [*#vi(m.dem_grid.all_land_median_m)*],
  ),
  caption: [Sai số hạ mẫu lưới web #m.dem_grid.resolution_m_vi m (`4×`, `0,1 m`) so với FABDEM 30 m (giảm #m.dem_grid.improvement_range_pct_vi MAE so với lưới 247,4 m trước đó).],
)

*2. Kiểm toán #m.monitoring_network.total_points điểm trạm/hồ và 20 điểm xung yếu tham khảo:* Đợt rà soát kỹ thuật đã đồng bộ tọa độ trạm Vĩnh Phương, sửa cao trình đỉnh đập hồ Hoa Sơn (`42,5 m > MNDBT 38,5 m`), và sửa lỗi gõ vĩ độ trạm `NT-TV-01` Phan Rang (`11.9767 -> 11.5767` đưa cao độ FABDEM từ 387 m về 6 m sát cao trình ghi nhận 5 m). Sau các hiệu chỉnh này, còn *#m.monitoring_network.outliers_gt_15m/#m.monitoring_network.total_points điểm* (#vi(m.monitoring_network.outliers_pct)%, giảm từ #m.monitoring_network.outliers_gt_15m_before_nt_tv_01_fix/#m.monitoring_network.total_points trước hiệu chỉnh `NT-TV-01`) lệch trên 15 m giữa cao trình tĩnh ghi nhận và FABDEM 30 m: #m.monitoring_network.outliers_by_category.hydrology trạm thủy văn (đặt lệch lên bờ dốc thay vì tim sông), #m.monitoring_network.outliers_by_category.rain trạm mưa vùng núi dốc (Phước Bình 1.842 m so với 2.277 m) và #m.monitoring_network.outliers_by_category.reservoir hồ chứa (do DEM chụp trước đắp đập hoặc đặt ghim tại sườn núi, như Ea Krông Rou 606 m so với 1.255 m). Do chưa có tọa độ GNSS đo đạc ngoài thực địa, các điểm này được gắn cờ **`vị trí tham khảo`** (`coordinate_status = vi_tri_tham_khao`) trực tiếp trong JSON và thẻ giao diện. Ngoài ra, danh mục 20 điểm xung yếu (POI, Phụ lục A) là tập *tổng hợp nguồn mở* dùng minh họa kịch bản, không phải điểm khảo sát thực địa.

*3. Đo hàm lõi trên Node.js và hiệu năng trình duyệt trước/sau tối ưu:* Trên Node.js #m.node_benchmark.node_version (CPU #m.node_benchmark.cpu_model), tra cứu DEM #m.dem_grid.resolution_m_vi m mất *#vi(m.node_benchmark.dem_lookup_per_call_us) µs/lượt* (#vi(m.node_benchmark.dem_pure_batch_us) µs thuần vòng lặp 5.000 mẫu), duyệt một cây Rừng ngẫu nhiên mất *#vi(m.node_benchmark.geoai_tree_batch_us) µs* và cập nhật trường ngập #vi(m.dem_grid.hydro_raster_m) m mất *#vi(m.node_benchmark.hydro_field_update_ms) ms*. Để phản ánh trải nghiệm thực tế, nhóm tác giả đã đo trực tiếp trên trình duyệt *Chrome Desktop (`1280×800`)* và giả lập di động (`390×844`, `DPR = 2`, tiết lưu `4× CPU` + mạng `4G` mô phỏng) trước và sau các tối ưu Web Workers, LOD mặt nước 3D, tách sông Strahler, xóa cấp phát biến tạm trong vòng lặp tế bào nước và 3 mức chất lượng tự động (Bảng 7).

#figure(
  table(
    columns: (1.55fr, 0.72fr, 0.72fr, 0.78fr, 0.78fr),
    align: (left, center, center, center, center),
    table.header([Kịch bản đo trên Chrome (`vite preview`)], [Trước (FPS)], [Sau (FPS)], [Long Task trước], [Long Task sau]),
    [Toàn cảnh 3D (xoay/kéo)], [#vi(bp.overview_rotate_pan.before_avgFps)], [*#vi(bp.overview_rotate_pan.after_avgFps)*], [2.416 ms], [*755 ms*],
    [Cận cảnh Nha Trang (xoay/nghiêng)], [#vi(bp.nha_trang_zoom_rotate_pan.before_avgFps)], [*#vi(bp.nha_trang_zoom_rotate_pan.after_avgFps)*], [8.083 ms], [*4.488 ms*],
    [Tái hiện lũ Damrey 2017], [#vi(bp.historical_flood_replay_damrey.before_avgFps)], [*#vi(bp.historical_flood_replay_damrey.after_avgFps)*], [9.698 ms], [*2.926 ms*],
    [Xưởng River Studio (2D)], [#vi(bp.river_studio.before_avgFps)], [*#vi(bp.river_studio.after_avgFps)*], [0 ms], [*0 ms*],
    [Giả lập di động `390×844` (4× CPU, chạm kéo)], [#vi(bp.mobile_390x844_4x_cpu_touch.before_avgFps)], [*#vi(bp.mobile_390x844_4x_cpu_touch.after_avgFps)*], [—], [—],
  ),
  caption: [Hiệu năng kết xuất trước và sau tối ưu trên Chrome (Desktop `1280×800` và giả lập di động 4× CPU). Mạng 4G mô phỏng tải lần đầu: FCP #vi(net4g.cold.fcpMs) ms, tương tác trong #vi(net4g.cold.appInteractiveMs) ms (#vi(net4g.cold.localTransferKB) KB cục bộ); lần mở lại từ bộ đệm: FCP #vi(net4g.warm.fcpMs) ms, tương tác #vi(net4g.warm.appInteractiveMs) ms; bộ nhớ sau 4 lần chuyển tab giảm 59,35 MB nhờ dọn rác sạch.],
)

== Đối chiếu công bằng trên ảnh radar Sentinel-1 (#m.standardization.hypothesis_labels.h2)

Bảng 8 so sánh các phương pháp tự động trên toàn bộ đất liền tỉnh (#vi(m.study_area.province_land_km2) km²) lẫn cắt theo đúng mặt nạ 7 vùng kịch bản vừa (RP50, #vi(m.sar_iou.rp50_unfiltered_area) km²) trên lưới thủy lực #vi(m.dem_grid.hydro_raster_m) m đã loại mặt biển (`seed_type = 3`, minh họa tại Hình 8).

#figure(
  image("../assets/sar_overlay_validation.png", width: 92%),
  caption: [Chồng lớp RP50 (chưa lọc HAND: IoU = #m.sar_iou.rp50_unfiltered_iou_vi%; trong 7 vùng kèm HAND ≤ 20 m đạt #vi(m.sar_iou.rp50_hand20_iou)%, HAND ≤ 5 m đạt #m.sar_iou.rp50_hand5_iou_vi%, dâng phẳng ≤ 7 m đạt #m.sar_iou.rp50_bathtub7_iou_vi% — tất cả đã loại mặt biển) lên 4 đa giác Sentinel-1A bão Damrey 2017.],
)

#figure(
  table(
    columns: (2.32fr, 0.58fr, 0.52fr, 0.58fr, 0.50fr),
    align: (left, center, center, center, center),
    table.header([Phương án (lưới 92,8 m, đã loại biển)], [Diện tích], [IoU (%)], [Chuẩn (%)], [Phủ (%)]),
    [*Toàn tỉnh:* Dâng phẳng cực đại (≤ 6,0 m)], [479,55], [#m.sar_iou.global_bathtub_max_iou_vi], [18,29], [64,94],
    [*Toàn tỉnh:* Dâng phẳng (≤ 7,0 m)], [#vi(m.sar_iou.global_bathtub_7m_area)], [#vi(m.sar_iou.global_bathtub_7m_iou)], [#vi(m.sar_iou.global_bathtub_7m_p)], [#vi(m.sar_iou.global_bathtub_7m_r)],
    [*Toàn tỉnh:* Chỉ HAND ≤ 3,0 m], [#vi(m.sar_iou.global_hand_3m_area)], [#vi(m.sar_iou.global_hand_3m_iou)], [#vi(m.sar_iou.global_hand_3m_p)], [#vi(m.sar_iou.global_hand_3m_r)],
    [*Toàn tỉnh:* Tràn liên thông (+3,5 m)], [#vi(m.sar_iou.global_spill_35_area)], [#vi(m.sar_iou.global_spill_35_iou)], [#vi(m.sar_iou.global_spill_35_p)], [#vi(m.sar_iou.global_spill_35_r)],
    [*Toàn tỉnh:* Tràn liên thông (+5 m, ≤ 15 m)], [#vi(m.sar_iou.global_spill_5_15_area)], [#vi(m.sar_iou.global_spill_5_15_iou)], [#vi(m.sar_iou.global_spill_5_15_p)], [#vi(m.sar_iou.global_spill_5_15_r)],
    [Kịch bản nhỏ RP10 (7 vùng)], [#vi(m.sar_iou.rp10_unfiltered_area)], [#vi(m.sar_iou.rp10_unfiltered_iou)], [#vi(m.sar_iou.rp10_unfiltered_p)], [#vi(m.sar_iou.rp10_unfiltered_r)],
    [Kịch bản lớn RP100 (7 vùng)], [#vi(m.sar_iou.rp100_unfiltered_area)], [#vi(m.sar_iou.rp100_unfiltered_iou)], [#vi(m.sar_iou.rp100_unfiltered_p)], [#vi(m.sar_iou.rp100_unfiltered_r)],
    [Kịch bản vừa RP50 (7 vùng, không lọc)], [#vi(m.sar_iou.rp50_unfiltered_area)], [#m.sar_iou.rp50_unfiltered_iou_vi], [#vi(m.sar_iou.rp50_unfiltered_p)], [#vi(m.sar_iou.rp50_unfiltered_r)],
    [*Cắt 7 vùng RP50:* + HAND ≤ 20 m], [#vi(m.sar_iou.rp50_hand20_area)], [#vi(m.sar_iou.rp50_hand20_iou)], [#vi(m.sar_iou.rp50_hand20_p)], [#vi(m.sar_iou.rp50_hand20_r)],
    [*Cắt 7 vùng RP50:* + HAND ≤ 5 m], [#vi(m.sar_iou.rp50_hand5_area)], [#m.sar_iou.rp50_hand5_iou_vi], [#vi(m.sar_iou.rp50_hand5_p)], [#vi(m.sar_iou.rp50_hand5_r)],
    [*Cắt 7 vùng RP50:* + Tràn liên thông (≤ 5 m)], [#vi(m.sar_iou.rp50_spill5_area)], [#vi(m.sar_iou.rp50_spill5_iou)], [#vi(m.sar_iou.rp50_spill5_p)], [#vi(m.sar_iou.rp50_spill5_r)],
    [*Cắt 7 vùng RP50:* + Dâng phẳng (≤ 7,0 m)], [#vi(m.sar_iou.rp50_bathtub7_area)], [#m.sar_iou.rp50_bathtub7_iou_vi], [#vi(m.sar_iou.rp50_bathtub7_p)], [#vi(m.sar_iou.rp50_bathtub7_r)],
  ),
  caption: [So sánh công bằng giữa các phương pháp tự động toàn tỉnh và khi cắt trong cùng mặt nạ 7 vùng RP50 (Diện tích: km#super[2]; Chuẩn: độ chuẩn xác dương; Phủ: độ phủ).],
)

*Căn cứ khoanh vùng 7 rốn lũ RP50 và nguy cơ vòng lặp (đặt lên đầu diễn giải):* 7 đa giác RP50 được khoanh quanh các đồng bằng hạ lưu thường ngập dựa trên tổng hợp báo cáo thiệt hại lịch sử, bản đồ trũng địa hình và 20 điểm xung yếu tham khảo, sau đó co giãn theo hệ số `0,85 / 1,15 / 1,45`. Do 7 vùng này được chọn chủ động quanh các rốn lũ từng ghi nhận ngập trong bão Damrey, tồn tại *nguy cơ vòng lặp (selection bias)* khiến phần tăng IoU phản ánh một phần từ chính tri thức chọn vùng trước chứ không thuần túy từ thuật toán tự động. Bốn kết luận cụ thể từ Bảng 8:
+ *Kết luận chuẩn hóa cho #m.standardization.hypothesis_labels.h2:* #m.standardization.h2_conclusion (Cụ thể, trên toàn tỉnh dâng phẳng đạt tối đa #m.sar_iou.global_bathtub_max_iou_vi% ở ≤ 6 m và #vi(m.sar_iou.global_bathtub_7m_iou)% ở ≤ 7 m; chỉ HAND ≤ 3 m đạt #vi(m.sar_iou.global_hand_3m_iou)% và tràn liên thông +3,5 m đạt #vi(m.sar_iou.global_spill_35_iou)%. Khi khoanh 7 vùng RP50, IoU đạt #m.sar_iou.rp50_unfiltered_iou_vi%; cắt cùng mặt nạ, HAND ≤ 5 m đạt #m.sar_iou.rp50_hand5_iou_vi% và dâng phẳng cục bộ ≤ 7,0 m đạt #m.sar_iou.rp50_bathtub7_iou_vi% vì cắt mạnh các gò đất thấp).
+ *Chênh lệch lớn giữa 4 đa giác SAR:* Theo từng cửa sổ lưu vực, RP50 chưa lọc đạt IoU cao tại Nha Trang – Vĩnh Phương (#vi(m.sar_iou.per_polygon.s1_gt_song_cai_nha_trang.rp50_iou)% so với dâng phẳng ≤ 7 m #vi(m.sar_iou.per_polygon.s1_gt_song_cai_nha_trang.bathtub7_iou)%) và Diên Khánh (#vi(m.sar_iou.per_polygon.s1_gt_dien_khanh.rp50_iou)%, HAND ≤ 20 m đạt #vi(m.sar_iou.per_polygon.s1_gt_dien_khanh.rp50_hand20_iou)%), trung bình tại Ninh Hòa (#vi(m.sar_iou.per_polygon.s1_gt_ninh_hoa_ha_du.rp50_iou)%) và thấp tại Phan Rang – Đầm Nại (#vi(m.sar_iou.per_polygon.s1_gt_phan_rang_dam_nai.rp50_iou)%, lọc HAND ≤ 5 m lên #vi(m.sar_iou.per_polygon.s1_gt_phan_rang_dam_nai.rp50_hand5_iou)%) do vùng tổng hợp Phước Sơn lệch Tây và nhiễu ao tôm/đầm phá.
+ *Độ nhạy theo miền đánh giá:* Thu hẹp miền tính từ toàn tỉnh (#vi(m.study_area.province_land_km2) km²) về khung bao 4 đa giác (#vi(m.study_area.sar_bbox_km2) km²) làm độ chuẩn xác của RP50 tăng từ #vi(m.sar_iou.rp50_unfiltered_p)% lên #vi(m.sar_iou.rp50_sar_bbox_p)% (IoU = #vi(m.sar_iou.rp50_sar_bbox_iou)%).
+ *Giới hạn tham chiếu:* Chỉ có 4 đa giác khái quát hóa sau đỉnh bão 05/11/2017 và thiếu mặt nạ SAR 10 m thô, nên chênh lệch vài điểm phần trăm chưa đủ kết luận ý nghĩa thống kê.

== Đánh giá học máy (#m.standardization.hypothesis_labels.h3) — Kết quả âm tính có chủ đích

Bảng 9 tóm tắt phép thử nghiệm học máy trên tập kiểm tra độc lập vùng Nam (#vi(m.ml.south_n) ô, #m.ml.south_pos ô dương tính = #vi(m.ml.south_pos_pct)%). Điểm số PR-AUC của riêng `-cao độ` (#vi(m.ml.elev_le_4m_pr_auc)) và `-HAND*` (#vi(m.ml.hand_star_pr_auc)) được tính trực tiếp để đối chứng công bằng.

#figure(
  table(
    columns: (1.98fr, 0.62fr, 0.58fr, 0.55fr, 0.68fr),
    align: (left, center, center, center, center),
    table.header([Phương pháp (tập Nam, 418+ / 61.037 ô)], [Chuẩn (%)], [Phủ (%)], [F1], [PR-AUC]),
    [Luật `HAND* ≤ 1,0 m` (tối ưu thẩm định)], [2,78], [48,33], [#vi(m.ml.hand_star_f1)], [#vi(m.ml.hand_star_pr_auc)],
    [Luật `cao độ ≤ 4,0 m` (tối ưu thẩm định)], [11,88], [65,31], [#vi(m.ml.elev_le_4m_f1)], [#vi(m.ml.elev_le_4m_pr_auc)],
    [Luật hậu nghiệm `cao độ ≤ 5,0 m` (oracle)], [12,72], [85,89], [#vi(m.ml.elev_le_5m_f1)], [#vi(m.ml.elev_le_4m_pr_auc)],
    [Hồi quy Logistic (ngưỡng 0,20)], [13,52], [28,95], [#vi(m.ml.logreg_f1)], [#vi(m.ml.logreg_pr_auc)],
    [Rừng ngẫu nhiên 60 cây (ngưỡng 0,55)], [15,92], [37,56], [#vi(m.ml.rf_f1)], [#vi(m.ml.rf_pr_auc)],
  ),
  caption: [So sánh mô hình Rừng ngẫu nhiên (lưới 247,4 m) với luật ngưỡng đơn biến trên tập kiểm tra vùng Nam.],
)

Đề tài trình bày kết quả học máy như một *kết quả âm tính có chủ đích*: giả thuyết #m.standardization.hypothesis_labels.h3 *không được ủng hộ* ở vùng Nam vì Rừng ngẫu nhiên (F1 = #vi(m.ml.rf_f1), PR-AUC = #vi(m.ml.rf_pr_auc)) chỉ ngang ngưỡng cao độ ≤ 5,0 m (#vi(m.ml.elev_le_5m_f1)) và giao phủ hoàn toàn theo khoảng tin cậy 95% trên 384 khối không gian (`F1 = 0,208 [0,058–0,353]`; `PR-AUC = 0,132 [0,035–0,269]`). Lưu ý `HAND*` ở lưới 247,4 m (trừ thẳng cao độ đỉnh sông gần nhất theo đường chim bay) yếu hơn hẳn HAND theo hướng thoát nước trên lưới 92,8 m. Trong kiểm định chéo 3 vùng (LORO-CV), vùng Trung và Bắc đạt F1 nhỉnh hơn (#vi(m.ml.loro_central_rf_f1) và #vi(m.ml.loro_north_rf_f1), PR-AUC #vi(m.ml.loro_central_rf_pr_auc) và #vi(m.ml.loro_north_rf_pr_auc) so với luật cao độ #vi(m.ml.loro_central_elev_f1) và #vi(m.ml.loro_north_elev_f1)), tuy nhiên *hai vùng này có rò rỉ nhẹ (leakage)* do đã được sử dụng trong bước chọn siêu tham số (`60` cây, sâu tối đa `10`). Sự chênh lệch ở vùng Nam *có thể do* đặc thù địa hình, mất cân bằng lớp (`0,68%`), chỉ có một đa giác kiểm tra và nhiễu đầm phá Đầm Nại. Tương tự, thử nghiệm học máy dự báo mực nước 1D trên 12 trạm cho `NSE` giảm từ `0,831` (`+1h`) xuống `0,281` (`+6h`) và âm từ `+24h` (`−0,110`) lại kiểm tra trên chuỗi tổng hợp, nên ứng dụng đã tắt hẳn dự báo 1D để ưu tiên chuỗi thủy văn vật lý (`SCS-CN → Muskingum → Manning 1D → HAND 92,8 m`) có khóa hạn sau `+6 giờ`.

== Hạn chế và rủi ro sử dụng

+ *Giới hạn độ phân giải và thủy lực:* Lưới web #m.dem_grid.resolution_m_vi m và lưới thủy lực #vi(m.dem_grid.hydro_raster_m) m chưa giải phương trình nước nông 2D hay hệ thống cống đô thị; chưa quy đổi geoid EGM2008 về mốc Hòn Dấu (VN2000) và Đặc khu Trường Sa nằm ngoài khung dữ liệu.
+ *Giới hạn dữ liệu kiểm chứng:* Thiếu mặt nạ Sentinel-1 10 m thô (chỉ có 4 đa giác khái quát chụp lúc nước đã rút một phần), thiếu trận lũ độc lập thứ hai, và còn #m.monitoring_network.outliers_gt_15m/#m.monitoring_network.total_points điểm trạm/hồ (sau hiệu chỉnh `NT-TV-01`) gắn cờ *vị trí tham khảo* do lệch > 15 m so với FABDEM 30 m.
+ *Hiệu năng thiết bị thật, khảo sát người dùng và giấy phép:* Đã đo định lượng trên Chrome Desktop và giả lập di động 4× CPU / 4G (Bảng 7), nhưng chưa đo trực tiếp trên điện thoại phần cứng rời và chưa thực hiện khảo sát SUS trên 20–30 học sinh kèm phiếu đồng ý phụ huynh. FABDEM dùng giấy phép `CC BY-NC-SA 4.0` [5]; nền bản đồ hiển thị theo bản quyền Esri, Google, EOX và OpenStreetMap/CARTO; ứng dụng không thay thế bản tin KTTV chính thức.
