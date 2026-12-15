#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")
#let bp = m.browser_perf.before_after_scenarios
#let net4g = m.browser_perf.network_4g_emulated

= KẾT QUẢ KIỂM ĐỊNH THỰC NGHIỆM VÀ THẢO LUẬN

== Làm sao để xây dựng bản đồ 3D trực quan hóa sông ngòi trên nền web?
*1. Ngôn ngữ lập trình và thư viện:*
- Dùng MapLibre GL JS 5.2 và React 19 , Vite, WebGL.
- Python và TypeScript
*2.Địa hình:*
- Lấy dữ liệu từ NASADEM và FABDEM của các điểm ngẫu nhiên , cho thấy độ cao địa hình có sai số lớn đến vị trí của các trạm bị sai số đến vài mét
- Cách giải quyết : dùng công thức MAE , RMSE , tính trung vị để làm giảm số điểm (giảm số điểm từ 2.903 xuống còn 1000) nhưng vẫn giữ nguyên dữ liệu địa hình giúp bản đồ ít sai số kèm thêm tăng tốc độ khung hình (FPS)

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
  caption: [Sai số địa hình lưới FABDEM và NASADEM, giảm #m.dem_grid.improvement_range_pct_vi MAE so với lưới ban đầu (247,4 m).],
)



*3. Hiệu năng:* trên Node.js #m.node_benchmark.node_version, một lượt tra độ cao địa hình (DEM) #m.dem_grid.resolution_m_vi m mất #vi(m.node_benchmark.dem_lookup_per_call_us) µs (micro giây), duyệt cây Random Forest #vi(m.node_benchmark.geoai_tree_batch_us) µs (micro giây) , cập nhật vùng ngập #vi(m.dem_grid.hydro_raster_m) m mất #vi(m.node_benchmark.hydro_field_update_ms) ms (mili giây).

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
  ),
  caption: [Hiệu năng của trình duyệt trước và sau tối ưu .],
)
*4. Sông ngòi:*

- Dữ liệu mạng lưới sông được lấy từ RiverATLAS/HydroATLAS, xử lý thành dữ liệu không gian để hiển thị trên bản đồ.
- Phân loại sông theo cấp Strahler: tách sông chính (cấp ≥ 3) và sông nhánh (cấp < 3). Các lớp sông được nạp theo mức thu phóng bản đồ để giảm lượng dữ liệu cần hiển thị cùng lúc, giúp bản đồ vận hành mượt hơn.
- Mạng lưới sông còn được dùng trong phân tích thủy văn và AI: tính khoảng cách từ một vị trí đến sông gần nhất, đồng thời ước tính HAND — độ cao của vị trí so với cao độ sông gần đó. Các thông tin này là đặc trưng đầu vào cho mô hình đánh giá nguy cơ ngập.






== Làm sao để xây dựng mô hình học máy để dự đoán ngập lụt?
+ *Dữ liệu đầu vào:*
  - tọa độ , cao độ, độ dốc, khoảng cách từ điểm đó đến sông và chỉ số HAND , độ cao tương đối so với sông gần nhất.
  - Nhận dữ liệu từ vệ tinh Sentinel-1A về những trận lũ lịch sử ví dụ : bão 2017 , 2018 và 2025 .
  - Kiểm tra dữ liệu và chia dữ liệu thành từng phần :
  Train , Validation , Test nhằm kiểm tra xem mô hình học ở một khu vực có hoạt động ở khu vực khác hay không
  - Dùng các chỉ số về độ chính xác của mô hình: Precision, Recall , F1,PR-AUC.
+ *Dữ liệu đầu ra:*
  - Xác suất ngập lụt của điểm tại tọa độ .
  #figure(
    table(
      columns: (1.95fr, 0.62fr, 0.58fr, 0.55fr, 0.68fr),
      align: (left + horizon, center + horizon, center + horizon, center + horizon, center + horizon),
      table.header(
        [Phương pháp xử lí dữ liệu trên khu vực phía Nam],
        [Precision (%)],
        [Recall
          (%)],
        [F1],
        [PR-AUC],
      ),
      [HAND ≤ 1,0 m], [2,78], [48,33], [#vi(m.ml.hand_star_f1)], [#vi(m.ml.hand_star_pr_auc)],

      [Hồi quy Logistic, ngưỡng 0,20], [13,52], [28,95], [#vi(m.ml.logreg_f1)], [#vi(m.ml.logreg_pr_auc)],
      [Random Forest 60 cây, ngưỡng 0,55], [15,92], [37,56], [#vi(m.ml.rf_f1)], [#vi(m.ml.rf_pr_auc)],
    ),
    caption: [So sánh Random Forest trên lưới 247,4 m với luật ngưỡng đơn biến trên tập Nam (#vi(m.ml.south_pos)/#vi(m.ml.south_n) ô dương tính).],
  )
+ * Đối chiếu các thuật toán với nhau để chọn thuật toán tối ưu *

  Bảng 7 và Hình 7 dùng các thuật toán để so sánh mức độ ngập lụt trên đất liền khi cắt theo 7 vùng ngập lụt (RP50) , đối chiếu 4 đa giác Sentinel-1A @esa2017 trên lưới #vi(m.dem_grid.hydro_raster_m) m đã loại đi phần mặt biển.

#figure(
  image("../assets/sar_overlay_validation.png", width: 100%),
  caption: [Chồng lớp ngập lụt lên 4 đa giác vệ tinh Sentinel-1A từ ví dụ  bão Damrey 2017: chưa lọc HAND đạt chỉ số giao trên hợp IoU = #m.sar_iou.rp50_unfiltered_iou_vi%; lọc HAND ≤ 20 m đạt #vi(m.sar_iou.rp50_hand20_iou)%, HAND ≤ 5 m đạt #m.sar_iou.rp50_hand5_iou_vi% và dâng phẳng ≤ 7 m đạt #m.sar_iou.rp50_bathtub7_iou_vi%.],
)
- Mô hình thuật toán HAND có độ chính xác thấp hơn mô hình Dâng Phẳng (BATHTUB) nhưng vẫn giữ mô hình thuật toán HAND để so sánh với dâng phẳng nhằm đánh giá sai số của 2 mô hình
\

#figure(
  table(
    columns: (2.25fr, 0.65fr, 0.52fr, 0.58fr, 0.50fr),
    align: (left + horizon, center + horizon, center + horizon, center + horizon, center + horizon),
    table.header(
      [Phương án trên lưới 92,8 m, đã loại biển], [Diện tích (km#super[2])], [IoU (%)], [Chuẩn (%)], [Phủ (%)]
    ),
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

    [Cắt 7 vùng RP50: Dâng phẳng ≤ 7 m],
    [#vi(m.sar_iou.rp50_bathtub7_area)],
    [#m.sar_iou.rp50_bathtub7_iou_vi],
    [#vi(m.sar_iou.rp50_bathtub7_p)],
    [#vi(m.sar_iou.rp50_bathtub7_r)],
  ),
  caption: [So sánh các phương pháp trên toàn tỉnh và khi cắt trong 7 vùng RP50 (Chuẩn: Precision, Phủ: Recall).],
)











