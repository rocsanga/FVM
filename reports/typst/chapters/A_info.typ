#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")
#let sec-title(t) = text(fill: rgb("#0B2545"), weight: "bold")[#t]

#align(center)[
  #text(size: 14pt, weight: "bold", fill: rgb("#0B2545"))[TÓM TẮT DỰ ÁN]
]
#v(0.12em)

Tỉnh Khánh Hòa mới rộng trên 8.500 km#super[2], có địa hình dốc mạnh từ vùng núi phía Tây cao trên 2.060 m xuống đồng bằng ven biển hẹp, khiến lũ trên các sông ngắn dâng nhanh khi mưa bão. Dự án FVM 3D xây dựng nguyên mẫu bản đồ địa hình – thủy văn 3D trực tuyến, hỗ trợ quan sát cấu trúc núi – sông – hồ và minh họa kịch bản ngập lụt ngay trên trình duyệt web (ứng dụng: #link("https://fvm-nu.vercel.app/")[https://fvm-nu.vercel.app/]; mã nguồn: #link("https://github.com/rocsanga/FVM")[https://github.com/rocsanga/FVM]).

#v(0.18em)
#sec-title[1. Tính mới:]
- Tích hợp đa lớp trên nền web: Kết hợp địa hình kép mặt đất trần FABDEM v1.2 và bề mặt có tán phủ NASADEM, dùng lưới thủy lực tính chỉ số HAND kèm thuật toán Priority-Flood để loại bỏ vùng ngập ảo ở các thung lũng kín.
- Mô phỏng theo mưa và xem lại lũ cũ: Kết nối lượng mưa trực tuyến để ước tính diễn biến nước dâng ngắn hạn tại tỉnh Khánh Hòa, đồng thời cho phép tua xem lại quá trình dâng và rút nước của các trận lũ lịch sử.

#v(0.16em)
#sec-title[2. Tính khoa học:]
- Kiểm chứng định lượng đa tầng: Đối chiếu lưới địa hình hạ mẫu #m.dem_grid.resolution_m_vi m với dữ liệu gốc FABDEM 30 m để tính sai số tuyệt đối trung bình (MAE) ở đồng bằng (#m.dem_grid.lowland_mae_vi m), ven dòng chảy HAND ≤ 5 m (#m.dem_grid.near_stream_mae_vi m) và toàn đất liền; kết hợp dữ liệu mưa Open-Meteo cùng kiểm tra độ cao trạm, hồ chứa để ước tính vùng ngập.
- Đối chiếu ảnh vệ tinh: So sánh vùng ngập mô phỏng với vết lũ từ ảnh radar xuyên mây Sentinel-1 bão Damrey 2017 (đã loại trừ mặt biển) để đánh giá khách quan giới hạn của từng bộ lọc địa hình và mô hình học máy.
#v(0.16em)
#sec-title[3. Tính thực tiễn:]
- Dễ tiếp cận, không cần cài đặt: Giảm bớt rào cản của phần mềm chuyên ngành như HEC-RAS, QGIS và hạn chế khó hình dung độ dốc của bản đồ 2D. Người dùng có thể tra cứu độ cao, xem mặt cắt 3D, theo dõi lượng mưa Open-Meteo và xem lại 72 giờ lũ lịch sử ngay trên trình duyệt.
- Tối ưu hiệu năng: Nhờ chạy nền bằng Web Worker, giảm chi tiết mặt nước khi kéo bản đồ (LOD) và chia 3 mức chất lượng, tốc độ hiển thị trên Chrome tăng từ #vi(m.browser_perf.before_after_scenarios.overview_rotate_pan.before_avgFps) lên #vi(m.browser_perf.before_after_scenarios.overview_rotate_pan.after_avgFps) FPS (toàn cảnh) và từ #vi(m.browser_perf.before_after_scenarios.historical_flood_replay_damrey.before_avgFps) lên #vi(m.browser_perf.before_after_scenarios.historical_flood_replay_damrey.after_avgFps) FPS (tái hiện lũ Damrey).

#v(0.16em)
#sec-title[4. Tính cộng đồng:]
- Giá trị giáo dục và nhận thức: Hỗ trợ học sinh, giáo viên và người dân địa phương quan sát trực quan mối liên hệ giữa mưa lớn, hồ chứa, sông ngắn và các vùng trũng hạ lưu.
- Giới hạn và an toàn sử dụng: Sản phẩm là nguyên mẫu phục vụ học tập, hiện thiếu mặt nạ Sentinel-1 10 m thô, chưa quy đổi mốc Hòn Dấu (VN2000), chưa đo trên điện thoại rời hay khảo sát SUS trên học sinh thật, và không dùng thay thế bản tin dự báo hay lệnh sơ tán của cơ quan chức năng.
