#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")
#let sec-title(t) = text(fill: rgb("#0B2545"), weight: "bold")[#t]

#align(center)[
  #text(size: 14pt, weight: "bold", fill: rgb("#0B2545"))[TÓM TẮT DỰ ÁN]
]
#v(0.12em)

Tỉnh Khánh Hòa mới rộng trên 8.500 km#super[2] với 65 đơn vị hành chính (ĐVHC), có địa hình dốc mạnh từ vùng núi phía Tây cao trên 2.060 m xuống đồng bằng ven biển hẹp, khiến lũ trên các sông ngắn dâng nhanh khi mưa bão. Dự án FVM 3D xây dựng nguyên mẫu bản đồ địa hình – thủy văn 3D trực tuyến, hỗ trợ quan sát cấu trúc núi – sông – hồ và minh họa kịch bản ngập lụt ngay trên trình duyệt web (ứng dụng: #link("https://fvm-nu.vercel.app/")[https://fvm-nu.vercel.app/]; mã nguồn: #link("https://github.com/rocsanga/FVM")[https://github.com/rocsanga/FVM]).

#v(0.18em)
#sec-title[1. Tính mới:]
- Tích hợp đa lớp trên nền web: Kết hợp địa hình kép mặt đất trần FABDEM v1.2 và có tán phủ NASADEM, làm phẳng ngoài ranh giới tỉnh; dùng lưới thủy lực #vi(m.dem_grid.hydro_raster_m) m tính chỉ số HAND kèm thuật toán Priority-Flood 2 lượt để loại ngập ảo ở thung lũng kín.
- Minh bạch khoa học: Tách bạch trên giao diện phần dữ liệu vệ tinh/nguồn mở với phần mô phỏng giả lập; chủ động công bố kết quả âm tính của Rừng ngẫu nhiên và dự báo 1D có NSE âm từ mốc +24h.

#v(0.16em)
#sec-title[2. Tính khoa học:]
- Kiểm chứng định lượng đa tầng: Đối chiếu 5.000 điểm với FABDEM 30 m cho MAE đồng bằng #m.dem_grid.lowland_mae_vi m, ven dòng chảy (HAND ≤ 5 m) #m.dem_grid.near_stream_mae_vi m và toàn đất liền #m.dem_grid.all_land_mae_vi m, giảm #m.dem_grid.improvement_range_pct_vi so với lưới 247,4 m. Kiểm toán #m.monitoring_network.total_points trạm và hồ, gắn cờ #m.monitoring_network.outliers_gt_15m/#m.monitoring_network.total_points điểm lệch trên 15 m là "vị trí tham khảo"; đạt 21/21 phân hệ kiểm thử (621 khẳng định), tra DEM Node.js #vi(m.node_benchmark.dem_lookup_per_call_us) µs/lượt.
- Đối chiếu công bằng và kết quả âm tính: So với 4 đa giác Sentinel-1 bão Damrey 2017 đã loại biển, các lọc tự động toàn tỉnh đạt IoU ≤ #m.sar_iou.global_bathtub_max_iou_vi%. #m.standardization.h2_conclusion Trên tập kiểm tra vùng Nam, Rừng ngẫu nhiên đạt F1 = #vi(m.ml.rf_f1) và PR-AUC = #vi(m.ml.rf_pr_auc), không vượt ngưỡng cao độ đơn giản (F1 = #vi(m.ml.elev_le_4m_f1)–#vi(m.ml.elev_le_5m_f1)), nên bác bỏ giả thuyết H3.

#v(0.16em)
#sec-title[3. Tính thực tiễn:]
- Dễ tiếp cận, không cần cài đặt: Khắc phục rào cản công cụ chuyên ngành như HEC-RAS, QGIS và hạn chế của bản đồ 2D. Người dùng tra cứu cao độ, xem mặt cắt 3D, theo dõi 10 hồ chứa (#vi(m.monitoring_network.reservoirs_total_capacity_million_m3) triệu m#super[3]), tái hiện 72h lũ lịch sử và lượng mưa Open-Meteo trên trình duyệt.
- Tối ưu hiệu năng thực chứng: Nhờ Web Worker, LOD mặt nước và 3 mức chất lượng, FPS trên Chrome tăng từ #vi(m.browser_perf.before_after_scenarios.overview_rotate_pan.before_avgFps) lên #vi(m.browser_perf.before_after_scenarios.overview_rotate_pan.after_avgFps) FPS (toàn cảnh) và từ #vi(m.browser_perf.before_after_scenarios.historical_flood_replay_damrey.before_avgFps) lên #vi(m.browser_perf.before_after_scenarios.historical_flood_replay_damrey.after_avgFps) FPS (tái hiện Damrey). Chuỗi vật lý SCS-CN, Muskingum và Manning 1D khóa hạn ở +6 giờ.

#v(0.16em)
#sec-title[4. Tính cộng đồng và giới hạn sử dụng:]
- Giá trị giáo dục – nhận thức: Hỗ trợ học sinh, giáo viên STEM, người dân và cán bộ cơ sở quan sát quan hệ mưa – hồ – sông – vùng trũng tại 65 ĐVHC.
- Trách nhiệm thông tin và giới hạn: Sản phẩm là nguyên mẫu học tập, bỏ nhãn khẳng định "An toàn"; hiện thiếu mặt nạ Sentinel-1 10 m thô, chưa quy đổi mốc Hòn Dấu (VN2000), chưa đo điện thoại rời hay khảo sát SUS trên học sinh thật, và không thay thế bản tin hay lệnh sơ tán của cơ quan Khí tượng Thủy văn.
