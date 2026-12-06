= KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

== Kết luận chính

Dự án đã hoàn thành việc thiết kế, lập trình và kiểm thử nền tảng ứng dụng web *FVM 3D* phục vụ trực quan hóa địa hình 3D, theo dõi thông tin thủy văn – hồ chứa, mô phỏng kịch bản ngập và biên tập mạng lưới sông suối cho khu vực Khánh Hòa – Ninh Thuận (tỉnh Khánh Hòa mới với 65 đơn vị hành chính cấp cơ sở). Các kết quả cốt lõi đạt được gồm:

+ *Về kiến trúc và công nghệ web:* Triển khai thành công kiến trúc 3 tầng sạch trên React 19, TypeScript 5.7 và MapLibre GL JS v5.2 với 9 bộ điều khiển bản đồ chuyên biệt, kiểm tra kiểu tĩnh 0 lỗi, đóng gói bản sản phẩm trong 8,35 giây và vượt qua 21/21 phân hệ kiểm thử tự động (566 khẳng định).
+ *Về tối ưu hóa dữ liệu và hiệu năng:* Nén thành công lưới Dual-DEM (FABDEM v1.2 + NASADEM 30 m) gồm 362.781 điểm còn 1,94 MB (mã hóa Int16 Base64), tích hợp giao thức `khanhhoa-dem://` làm phẳng vùng ngoài tỉnh và đạt tốc độ truy vấn cao độ 0,00054 ms/truy vấn cùng độ trễ suy luận AI/GeoAI dưới 0,1 ms ngay trên trình duyệt.
+ *Về tính năng và giá trị thực tiễn:* Hợp nhất 6 nhóm chức năng tương tác gồm sa bàn 3D có bóng đổ thiên văn, giám sát 32 trạm và 10 hồ chứa kèm mặt cắt Manning 1D/địa hình 3D, mô phỏng ngập 4D kết nối thủy lực HAND 2D và replay bão Damrey 2017, tra cứu điểm nhấp đúp/GeoAI và định vị GPS có xin phép, cảnh báo 20 điểm xung yếu kèm 11 điểm trú ẩn/báo cáo SitRep khổ A4, và xưởng số hóa sông suối _FVM River Editor Studio_.
+ *Về trung thực và liêm chính khoa học:* Báo cáo phân tách rạch ròi tài nguyên mở với phần việc tự thực hiện, ghi nhận trung thực hiện tượng suy giảm hiệu năng mô hình AI 1D khi tăng tầm dự báo (NSE từ 0,83 ở `+1h` xuống dưới 0 từ `+24h` trở đi) và xác định rõ phạm vi hiện tại của trang web là công cụ hỗ trợ *nghiên cứu, giáo dục và trình diễn*, không thay thế cảnh báo thiên tai chính thức.

== Hướng nghiên cứu và phát triển tiếp theo

+ *Thu thập dữ liệu thực đo chính thống và thực nghiệm học máy độc lập:* Bổ sung chuỗi mưa – mực nước quan trắc nhiều năm từ cơ quan khí tượng thủy văn và lịch vận hành xả lũ hồ chứa thực tế; thực thi đầy đủ quy trình thực nghiệm học máy tách tập độc lập theo lưu vực và theo trận bão, so sánh mô hình cơ sở với Random Forest, Gradient Boosting và LSTM, đồng thời tính chỉ số IoU không gian trực tiếp trên ảnh vệ tinh Sentinel-1 SAR của nhiều đợt lũ khác nhau.
+ *Nâng cao độ phân giải địa hình và mô hình vật lý:* Tích hợp DEM độ phân giải cao cục bộ (LiDAR hoặc ảnh UAV) cho các đô thị trọng điểm (Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang) để bổ sung thông tin hạ tầng thoát nước vi mô, kết hợp kết quả từ các mô hình thủy lực 1D–2D chuyên sâu làm thư viện kịch bản chuẩn.
+ *Hoàn thiện khả năng vận hành ngoại tuyến và đánh giá người dùng:* Phát triển đầy đủ ứng dụng web tiến bộ (PWA / Service Worker) để cán bộ và người dân có thể mở sa bàn, xem điểm trú ẩn tham khảo trên thiết bị di động khi mất kết nối Internet; đồng thời triển khai thu thập dữ liệu theo quy trình thử nghiệm khả năng sử dụng có phiếu đồng ý phù hợp và bảo đảm nguyên tắc không đưa kết quả mô phỏng thành kết luận an toàn cho cộng đồng.
