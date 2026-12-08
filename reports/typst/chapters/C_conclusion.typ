#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")

= KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

Đề tài xây dựng nguyên mẫu bản đồ 3D FVM 3D cho tỉnh Khánh Hòa mới với ba kết luận chính:
+ Địa hình web (#m.standardization.hypothesis_labels.kt1): Bảo toàn đáy sông giúp giảm MAE so với FABDEM 30 m còn #m.dem_grid.lowland_mae_vi m ở đồng bằng và #m.dem_grid.near_stream_mae_vi m ven dẫn nước. Tối ưu đồ họa và chạy nền giúp nâng tốc độ trên Chrome lên #vi(m.browser_perf.before_after_scenarios.overview_rotate_pan.after_avgFps) FPS (toàn cảnh) và #vi(m.browser_perf.before_after_scenarios.historical_flood_replay_damrey.after_avgFps) FPS (tái hiện Damrey).\
+ Đối chiếu SAR bão Damrey 2017 (#m.standardization.hypothesis_labels.h2): #m.standardization.h2_conclusion\
+ Học máy (#m.standardization.hypothesis_labels.h3): Chưa được ủng hộ ở vùng Nam (F1 = #vi(m.ml.rf_f1), PR-AUC = #vi(m.ml.rf_pr_auc)); kết quả Trung/Bắc có rò rỉ nhẹ nên ưu tiên chuỗi vật lý minh bạch thay cho dự báo 1D.\

Hướng phát triển tiếp theo:
+ Bổ sung mặt nạ Sentinel-1 10 m thô, ảnh quang học vùng Phan Rang – Đầm Nại, lũ 11/2025, chuỗi thực đo và mốc Hòn Dấu (VN2000) cho #m.monitoring_network.total_points điểm.
+ Hiệu chỉnh tham số CN, Muskingum, Manning và đồng hóa mực nước thực đo tại $T_0$.
+ Kiểm định độc lập trên nhiều trận lũ, nâng cấp LiDAR/UAV và giải thủy động lực 2D.
#pagebreak()
