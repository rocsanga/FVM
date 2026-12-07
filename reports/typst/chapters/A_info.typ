#align(center)[
  #text(size: 14.5pt, weight: "bold", fill: rgb("#0B2545"))[TÓM TẮT]
]
#v(0.2em)

Tỉnh Khánh Hòa mới (hợp nhất Khánh Hòa – Ninh Thuận, diện tích hơn 8.500 km#super[2]) có địa hình dốc mạnh từ núi cao phía Tây xuống đồng bằng ven biển hẹp, khiến lũ các sông ngắn dâng nhanh khi mưa bão. Tuy nhiên, công cụ phổ thông chủ yếu là bản đồ 2D phẳng dễ gây ngập ảo, trong khi phần mềm thủy lực chuyên ngành đòi hỏi chuyên môn và dữ liệu đầu vào phức tạp.

Đề tài xây dựng *FVM 3D*, bản đồ 3D tương tác chạy trực tiếp trên trình duyệt web. Nghiên cứu tập trung đánh giá mức độ phù hợp của việc kết hợp các vùng kịch bản ngập hạ lưu với bộ lọc chỉ số cao độ tương đối so với lòng sông (*HAND*) và tràn bờ liên thông trên lưới địa hình đã loại bỏ tán phủ (*FABDEM*), so với phương pháp dâng nước phẳng (*bathtub*). Hệ thống sử dụng lưới hiển thị khoảng 247,4 m (1,94 MB cho cả hai lớp FABDEM và NASADEM), lưới thủy lực khoảng 92,8 m để tính HAND/tràn bờ và mô hình học máy *Random Forest* huấn luyện trên 134.267 ô đất liền của lưới 247,4 m.

Đối chiếu với 4 đa giác tham chiếu trận bão *Damrey* (2017) từ ảnh radar *Sentinel-1*, các kịch bản phân vùng hạ lưu kết hợp lọc HAND đạt chỉ số giao trên hợp (*IoU*) 31,8%–35,1%, cao gấp khoảng 2,5 lần mức cực đại của dâng phẳng (13,3%) và cao hơn rõ rệt dâng phẳng đồng diện tích (2,1%); riêng bộ lọc HAND đóng góp thêm 0,6–3,4 điểm IoU. Sai số hạ mẫu của lưới web tại đồng bằng thấp là MAE = 0,49 m so với FABDEM 30 m. Mô hình Random Forest đạt ROC-AUC = 0,967 và PR-AUC = 0,133 (gấp gần 20 lần mức ngẫu nhiên 0,68%), nhưng Precision chỉ đạt 15,9% và F1 = 0,224 (chưa vượt rõ luật ngưỡng cao độ đơn giản).

Sản phẩm là nguyên mẫu trực quan hóa địa hình – thủy văn phục vụ học tập và tham khảo cộng đồng, chưa đo FPS trực tiếp trên trình duyệt hay khảo sát người dùng thật, và không thay thế bản tin chính thức của cơ quan Khí tượng Thủy văn.
