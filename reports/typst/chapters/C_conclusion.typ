= KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

Đề tài đã xây dựng nguyên mẫu bản đồ 3D tương tác *FVM 3D* chạy trực tiếp trên trình duyệt cho tỉnh Khánh Hòa mới với ba kết luận chính:
+ *Nâng cấp địa hình web:* Lưới `123,7 m` (`2,34 MB`, bảo toàn đáy sông) giảm sai số hạ mẫu so với `FABDEM` 30 m xuống `0,28 m` ở đồng bằng thấp và `2,21 m` ở vùng ven dẫn nước.
+ *Đối chiếu ngập bão Damrey 2017:* Các phương pháp tự động toàn tỉnh chỉ đạt `IoU ≤ 16,5%`; khoanh vùng 7 rốn lũ hạ lưu nâng `IoU` lên `31,8%` (đạt `40,6%` khi cắt kèm dâng phẳng `≤ 7 m`, so với `33,8%` của `HAND ≤ 5 m`).
+ *Học máy và mô phỏng:* Giả thuyết H3 chưa được ủng hộ ở vùng Nam (`F1 = 0,224`, `PR-AUC = 0,133`, chưa vượt rõ ngưỡng cao độ đơn giản), dù nhỉnh hơn ở miền Trung và Bắc; do đó ứng dụng ưu tiên chuỗi thủy văn vật lý minh bạch thay cho dự báo học máy 1D.

*Hướng phát triển theo lộ trình 4 bước:* (1) Bổ sung mặt nạ `Sentinel-1` 10 m thô, ảnh quang học/báo cáo thiệt hại vùng Phan Rang – Đầm Nại, chuỗi mưa – mực nước thực đo nhiều năm và mốc cao độ `Hòn Dấu/VN2000` cho 32 điểm giám sát; \
(2) Hiệu chỉnh tham số `CN`, `Muskingum`, `Manning` và đồng hóa mực nước thực đo tại $T_0$; \
(3) Kiểm định độc lập trên nhiều trận lũ lịch sử, nâng cấp địa hình `LiDAR/UAV` kèm giải thủy động lực 2D; \
(4) Đo hiệu năng thực tế (`Chrome Performance`, `Lighthouse` trên điện thoại tầm trung và mạng `4G`) và triển khai thử nghiệm đối chứng 2D so với 3D trên `20–30` học sinh (kèm điểm `SUS` và phiếu đồng ý của phụ huynh).
#pagebreak()


