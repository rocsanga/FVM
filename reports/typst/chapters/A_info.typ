#align(center)[
  #text(size: 14.5pt, weight: "bold", fill: rgb("#0B2545"))[TÓM TẮT]
]
#v(0.2em)

*Vấn đề:* Tỉnh Khánh Hòa mới (hợp nhất Khánh Hòa – Ninh Thuận, hơn 8.500 km#super[2]) có địa hình dốc mạnh từ núi cao phía Tây xuống đồng bằng ven biển hẹp, khiến lũ trên các sông ngắn dâng nhanh khi mưa bão. Các bản đồ 2D phổ thông khó thể hiện độ dốc chuyển tiếp, còn phần mềm thủy lực chuyên ngành đòi hỏi chuyên môn kỹ thuật và dữ liệu đầu vào phức tạp.
\
\

*Phương pháp:* Đề tài xây dựng FVM 3D, nguyên mẫu bản đồ 3D tương tác chạy trực tiếp trên trình duyệt web, kết hợp hai lưới địa hình vệ tinh: lưới hiển thị 123,7 m (nâng cấp từ lưới thô 247,4 m lên hạ mẫu khối 4× có bảo toàn rãnh sông, mã hóa `Int16` bước 0,1 m nén vi sai `2,34 MB` cho cả lớp mặt đất trần bỏ cây và công trình `FABDEM` cùng chiều cao tán phủ từ `NASADEM`) và lưới thủy lực 92,8 m để tính chỉ số độ cao tương đối so với lòng dẫn gần nhất (`HAND`) và thuật toán tràn bờ liên thông. Đề tài đối chiếu khả năng phân vùng ngập trên lưới 92,8 m với 4 đa giác tham chiếu trận bão Damrey (2017) từ ảnh radar xuyên mây `Sentinel-1` theo chỉ số giao trên hợp (`IoU`), đo sai số hạ mẫu so với `FABDEM` 30 m trên 2.903 điểm đất liền, và đánh giá mô hình học máy Random Forest (60 cây) theo chia khối Bắc – Trung – Nam.
\
\
*Kết quả chính:* Các phương pháp tự động đơn thuần trên toàn tỉnh (dâng nước phẳng, chỉ số `HAND`, tràn bờ liên thông đều) chỉ đạt `IoU ≤ 16,5%` (hoặc `≤ 13,7%` khi lọc dưới 15 m). Việc khoanh vùng 7 rốn lũ hạ lưu nâng `IoU` lên `31,8%` (kịch bản vừa); khi cắt công bằng trên cùng 7 vùng này, lọc `HAND ≤ 5 m` đạt `33,8%` (tăng nhẹ ở rìa vùng cao), trong khi chính ngưỡng cao độ cục bộ (`≤ 7 m`) đạt `40,6%`. Về sai số hạ mẫu so với `FABDEM` 30 m, đồng bằng thấp có sai số tuyệt đối trung bình (`MAE`) giảm xuống còn `0,28 m` (`n = 199`), vùng ven dẫn nước (`HAND ≤ 5 m`, `n = 418`) đạt `MAE = 2,21 m` (RMSE `5,35 m`) và toàn bộ điểm đất liền (`n = 2.903`) đạt `MAE = 5,64 m` (cải thiện 36%–43% so với lưới bước nhảy 247,4 m trước đó). Về học máy, trên tập kiểm tra vùng Nam (1 đa giác), Rừng ngẫu nhiên đạt điểm điều hòa `F1 = 0,224` và diện tích đường cong chuẩn xác – độ phủ `PR-AUC = 0,133`, không vượt rõ luật ngưỡng cao độ đơn giản (`F1 = 0,201–0,222`; điểm số `-cao độ` đạt `PR-AUC = 0,097`), dù kiểm định chéo 3 vùng ghi nhận kết quả nhỉnh hơn tại miền Trung và miền Bắc.
\
\
*Hạn chế:* Sản phẩm mới là nguyên mẫu học tập – tham khảo, chưa đối chiếu mặt nạ `Sentinel-1` 10 m thô, chưa có mốc cao độ Hòn Dấu (`VN2000`), chưa đo tốc độ khung hình (`FPS`) thực tế trên trình duyệt người dùng hay khảo sát người dùng thật, và không thay thế bản tin chính thức của cơ quan Khí tượng Thủy văn.
