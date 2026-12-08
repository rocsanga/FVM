#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")

= KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

Đề tài đã xây dựng nguyên mẫu bản đồ 3D tương tác *FVM 3D* chạy trực tiếp trên trình duyệt cho tỉnh Khánh Hòa mới với ba kết luận chính:
+ *Nâng cấp địa hình web (#m.standardization.hypothesis_labels.kt1):* Lưới #m.dem_grid.resolution_m_vi m (#m.dem_grid.file_mb_vi MB, bảo toàn đáy sông) giảm sai số hạ mẫu so với FABDEM 30 m xuống #m.dem_grid.lowland_mae_vi m ở đồng bằng thấp và #m.dem_grid.near_stream_mae_vi m ở vùng ven dẫn nước (giảm #m.dem_grid.improvement_range_pct_vi so với lưới cũ 247,4 m). Tối ưu kết xuất WebGL và Web Worker giúp tăng tốc độ khung hình trên Chrome từ #vi(m.browser_perf.before_after_scenarios.overview_rotate_pan.before_avgFps) lên #vi(m.browser_perf.before_after_scenarios.overview_rotate_pan.after_avgFps) FPS (toàn cảnh) và #vi(m.browser_perf.before_after_scenarios.historical_flood_replay_damrey.before_avgFps) lên #vi(m.browser_perf.before_after_scenarios.historical_flood_replay_damrey.after_avgFps) FPS (tái hiện lũ Damrey).
+ *Đối chiếu ngập bão Damrey 2017 (#m.standardization.hypothesis_labels.h2):* #m.standardization.h2_conclusion
+ *Học máy và mô phỏng (#m.standardization.hypothesis_labels.h3):* Giả thuyết #m.standardization.hypothesis_labels.h3 chưa được ủng hộ ở vùng Nam (F1 = #vi(m.ml.rf_f1), PR-AUC = #vi(m.ml.rf_pr_auc), chưa vượt rõ ngưỡng cao độ đơn giản), dù nhỉnh hơn ở miền Trung và Bắc (nơi có rò rỉ nhẹ do tham gia chọn siêu tham số); do đó ứng dụng ưu tiên chuỗi thủy văn vật lý minh bạch thay cho dự báo học máy 1D.

*Hướng phát triển theo lộ trình 4 bước:* (1) Bổ sung mặt nạ Sentinel-1 10 m thô trên Google Earth Engine, ảnh quang học/báo cáo thiệt hại vùng Phan Rang – Đầm Nại, trận lũ độc lập 11/2025, chuỗi mưa – mực nước thực đo nhiều năm và mốc cao độ Hòn Dấu/VN2000 cho #m.monitoring_network.total_points điểm giám sát; \
(2) Hiệu chỉnh tham số CN, Muskingum, Manning và đồng hóa mực nước thực đo tại $T_0$; \
(3) Kiểm định độc lập trên nhiều trận lũ lịch sử, nâng cấp địa hình LiDAR/UAV kèm giải thủy động lực 2D; \
(4) Đo trực tiếp trên phần cứng điện thoại vật lý của học sinh và triển khai thử nghiệm đối chứng 2D so với 3D trên 20–30 học sinh (kèm điểm SUS và phiếu đồng ý của phụ huynh).
#pagebreak()
