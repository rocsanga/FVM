#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")

#align(center)[
  #text(size: 14.5pt, weight: "bold", fill: rgb("#0B2545"))[TÓM TẮT]
]
#v(0.2em)

*Vấn đề:* Tỉnh Khánh Hòa mới (hợp nhất Khánh Hòa – Ninh Thuận, hơn 8.500 km#super[2]) có địa hình dốc mạnh từ núi cao phía Tây xuống đồng bằng ven biển hẹp, khiến lũ trên các sông ngắn dâng nhanh khi mưa bão. Các bản đồ 2D phổ thông khó thể hiện độ dốc chuyển tiếp, còn phần mềm thủy lực chuyên ngành đòi hỏi chuyên môn kỹ thuật và dữ liệu đầu vào phức tạp.
\
\

*Phương pháp:* Đề tài xây dựng FVM 3D, nguyên mẫu bản đồ 3D tương tác chạy trực tiếp trên trình duyệt web, kết hợp hai lưới địa hình vệ tinh: lưới hiển thị #m.dem_grid.resolution_m_vi m (nâng cấp từ lưới thô 247,4 m lên hạ mẫu khối 4× có bảo toàn rãnh sông, mã hóa `Int16` bước 0,1 m nén vi sai #m.dem_grid.file_mb_vi MB cho cả lớp mặt đất trần bỏ cây và công trình FABDEM cùng chiều cao tán phủ từ NASADEM) và lưới thủy lực #vi(m.dem_grid.hydro_raster_m) m để tính chỉ số độ cao tương đối so với lòng dẫn gần nhất (HAND) và thuật toán tràn bờ liên thông. Đề tài đối chiếu khả năng phân vùng ngập trên lưới #vi(m.dem_grid.hydro_raster_m) m với 4 đa giác tham chiếu trận bão Damrey (2017) từ ảnh radar xuyên mây Sentinel-1 theo chỉ số giao trên hợp (IoU), đo sai số hạ mẫu so với FABDEM 30 m trên #vi(m.dem_grid.sample_land_gt0) điểm đất liền, đo tốc độ khung hình trên Chrome (máy tính và giả lập di động 4× CPU / mạng 4G), và đánh giá mô hình học máy Random Forest (60 cây) theo chia khối Bắc – Trung – Nam.
\
\

*Kết quả chính:* Trên toàn đất liền tỉnh, các phương pháp tự động đơn thuần đều đạt IoU ≤ #m.sar_iou.global_bathtub_max_iou_vi%. #m.standardization.h2_conclusion Về sai số hạ mẫu so với FABDEM 30 m, đồng bằng thấp có sai số tuyệt đối trung bình MAE giảm xuống còn #m.dem_grid.lowland_mae_vi m (n = #m.dem_grid.lowland_n), vùng ven dẫn nước (HAND ≤ 5 m, n = #m.dem_grid.near_stream_n) đạt MAE = #m.dem_grid.near_stream_mae_vi m (RMSE #vi(m.dem_grid.near_stream_rmse_m) m) và toàn bộ điểm đất liền (n = 2.903) đạt MAE = #m.dem_grid.all_land_mae_vi m (cải thiện #m.dem_grid.improvement_range_pct_vi so với lưới bước nhảy 247,4 m trước đó). Sau tối ưu kết xuất (Web Worker, mức chi tiết động và 3 chế độ chất lượng), tốc độ khung hình trên Chrome tăng từ #vi(m.browser_perf.before_after_scenarios.overview_rotate_pan.before_avgFps) lên #vi(m.browser_perf.before_after_scenarios.overview_rotate_pan.after_avgFps) FPS (toàn cảnh) và từ #vi(m.browser_perf.before_after_scenarios.historical_flood_replay_damrey.before_avgFps) lên #vi(m.browser_perf.before_after_scenarios.historical_flood_replay_damrey.after_avgFps) FPS (tái hiện lũ Damrey). Về học máy, trên tập kiểm tra vùng Nam (1 đa giác), Rừng ngẫu nhiên đạt F1 = #vi(m.ml.rf_f1) và PR-AUC = #vi(m.ml.rf_pr_auc), không vượt rõ luật ngưỡng cao độ đơn giản (F1 = #vi(m.ml.elev_le_4m_f1)–#vi(m.ml.elev_le_5m_f1); PR-AUC = #vi(m.ml.elev_le_4m_pr_auc)), nên đề tài công bố thẳng kết quả âm tính cho H3.
\
\

*Hạn chế:* Sản phẩm mới là nguyên mẫu nghiên cứu – học tập, chưa lưu lại mặt nạ Sentinel-1 10 m thô, chưa có mốc cao độ Hòn Dấu (VN2000), chưa đo thực nghiệm trên điện thoại phần cứng rời hay khảo sát SUS trên học sinh thật, và không thay thế bản tin chính thức của cơ quan Khí tượng Thủy văn.
