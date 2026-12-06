= KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

== Kết luận chính

Dự án đã xây dựng và kiểm thử hoàn chỉnh ứng dụng web *FVM 3D* phục vụ trực quan hóa địa hình 3D, theo dõi thông tin thủy văn – hồ chứa, mô phỏng kịch bản ngập và biên tập sông suối cho tỉnh Khánh Hòa mới (65 ĐVHC cấp cơ sở):

+ *Kỹ thuật phần mềm & hiệu năng:* Kiến trúc 3 tầng sạch trên React 19, TypeScript 5.7 (0 lỗi) và MapLibre GL JS v5.2; đóng gói web 0 cảnh báo (mã chính 118,55 kB gzip nhờ nạp lười hộp thoại nặng); 21/21 phân hệ kiểm thử tự động PASSED; lưới Dual-DEM 362.781 điểm nén còn 1,94 MB; tốc độ tra cứu DEM 0,00032 ms/lượt, suy luận GeoAI Random Forest 60 cây 0,225 ms và AI 1D 0,08 ms ngay trên trình duyệt.
+ *Tính năng tích hợp:* Hội tụ 6 nhóm công cụ tương tác gồm sa bàn 3D có giao thức `khanhhoa-dem://`, giám sát 32 trạm/10 hồ chứa kèm mặt cắt Manning 1D & địa hình 3D, mô phỏng ngập 4D kết nối thủy lực & replay Damrey 2017, tra cứu điểm/GeoAI RF/GPS có xin phép, mạng lưới sơ tán/SitRep A4 và xưởng biên tập sông suối _FVM River Editor Studio_.
+ *Liêm chính khoa học:* Đã khắc phục các bất nhất nội bộ (đồng bộ tọa độ `KH-TV-04`, hiệu đính đỉnh đập Hồ Hoa Sơn 42,5 m, bổ sung nguồn 32/32 trạm/hồ, gia cố bảo mật và chống XSS), đồng thời kiểm định định lượng thẳng thắn sai số hạ mẫu DEM (RMSE 10,324 m so với FABDEM 30 m), giới hạn của GeoAI RF trên tập Test độc lập miền Nam (F1 0,2236, Precision 15,92%), sự suy giảm AI 1D sau `+6h` (NSE âm từ `+24h`) và IoU không gian thực (23,6%–31,8%). Hiện tại, sản phẩm phù hợp cho *nghiên cứu, giáo dục và trình diễn*, không thay thế cảnh báo thiên tai chính thức.

== Hướng nghiên cứu và phát triển tiếp theo

+ *Mở rộng dữ liệu thực đo và kiểm định học máy đa sự kiện:* Thu thập chuỗi mưa – mực nước thực đo nhiều năm, lịch xả hồ chính thức và nhãn ảnh Sentinel-1 SAR qua nhiều đợt lũ khác nhau để nâng Precision/PR-AUC của GeoAI và độ tin cậy tầm xa của AI 1D.
+ *Nâng cao độ phân giải địa hình và mô hình vật lý:* Bổ sung DEM độ phân giải cao (LiDAR/UAV) tại các đô thị trọng điểm (Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang) và kết nối thư viện kịch bản thủy lực 1D–2D.
+ *Hoàn thiện vận hành ngoại tuyến và khảo sát người dùng:* Phát triển đầy đủ PWA/Service Worker hoạt động khi mất mạng, đo FPS trên nhiều thiết bị thực tế và triển khai khảo sát SUS theo giao thức đồng ý ẩn danh đã soạn thảo.
