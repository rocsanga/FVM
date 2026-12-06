= KẾT QUẢ THỰC NGHIỆM, KIỂM THỬ VÀ THẢO LUẬN

== Kết quả kiểm thử phần mềm và đo hiệu năng

Thử nghiệm thực hiện ngày 06/12/2026 trên phiên bản đã tối ưu hóa, thiết bị Windows 11 (`10.0.26200`), CPU Intel Core Ultra 7 155U, RAM 31,3 GB, Node.js `v24.22.1`:
+ Kiểm tra kiểu tĩnh TypeScript: *0 lỗi*.
+ Đóng gói ứng dụng web (`vite build`): *Thành công trong 8,60 giây với 0 cảnh báo* (1.677 mô-đun; nén gzip: mã ứng dụng chính giảm còn *118,55 kB* nhờ nạp lười các hộp thoại nặng, gói GeoAI 82,31 kB tải theo nhu cầu, gói React 69,13 kB, gói MapLibre 284,34 kB).
+ Bộ kiểm thử tự động: *21/21 phân hệ PASSED (0 lỗi)*, *597 khẳng định*, toàn vẹn 100% 11 tập dữ liệu GeoJSON/JSON và kiểm tra kỹ thuật 10/10 hồ chứa.

#figure(
  text(size: 10pt)[
    #table(
      columns: (1.75fr, 0.85fr, 1.15fr, 0.55fr),
      align: (left, center, center, center),
      table.header([*Chỉ tiêu đo đạc*], [*Mục tiêu*], [*Kết quả thực tế*], [*Đánh giá*]),
      [Dung lượng lưới Dual-DEM ], [$< 3,00$ MB], [1.941.420 byte (~1,94 MB)], [*ĐẠT*],
      [Truy vấn cao độ DEM (5.000 mẫu tái lập, seed = 2026)], [$< 0,01$ ms], [0,00032 ms (P95: 0,0008 ms)], [*ĐẠT*],

      [Sai số lượng tử hóa Terrain-RGB roundtrip], [$< 0,1$ m], [$< 0,1$ m], [*ĐẠT*],
      [Suy luận GeoAI Random Forest 60 cây (trình duyệt)], [$< 50$ ms], [0,225 ms/lần], [*ĐẠT*],
      [Suy luận AI 1D đồng thời 12 trạm thủy văn], [$< 50$ ms], [0,08 ms (P95: 0,0317 ms)], [*ĐẠT*],
      [Nội suy HAND 2D / Tua mốc thời gian 4D (60 FPS)], [$< 1,0$ / $< 0,1$ ms], [0,0067 ms / 0,0095 ms], [*ĐẠT*],
      [Đánh giá 20 POI / Quét ngập 8 hướng (1–3 km)], [$< 50$ / $< 1,0$ ms], [0,34 ms / 0,319 ms], [*ĐẠT*],
    )
  ],
  caption: [Kết quả đo hiệu năng thực tế trên kho mã sau tối ưu hóa (06/12/2026).],
)

== Kết quả khảo sát GeoAI, AI 1D 12 trạm và kiểm định ưu tiên

=== Đánh giá GeoAI Random Forest (kiểm định tách không gian) và AI 1D 12 trạm

Thực nghiệm kiểm định độc lập không gian trên 134.267 ô đất liền sạch (Test miền Nam 61.037 ô, tỷ lệ dương tính 0,68%, cách vùng huấn luyện $> 40$ km) ghi nhận: mô hình *Random Forest 60 cây* đạt *F1 = 0,2236* (CI 95%: 0,198–0,250), vượt mô hình nền Logistic Regression (*F1 = 0,1843*), với *ROC-AUC = 0,9668*, nhưng *Precision = 15,92%*, *Recall = 37,56%*, *PR-AUC = 0,1334* ($T P = 157, F P = 829, T N = 59.790, F N = 261$). Kiểm tra chéo theo tọa độ cho thấy xu hướng địa hình nhất quán: Vĩnh Phương (hạ lưu sông Cái Nha Trang) đạt $69% plus.minus 19,2%$ (51/60 cây đồng thuận), Phan Rang $29,5% plus.minus 28,5%$, còn Đèo Khánh Vĩnh đạt 0% kèm cảnh báo sạt lở phụ và mặt nạ $"HAND" <= 20$ m triệt tiêu ngập ảo trên núi. Tuy nhiên, Precision thấp trên bài toán lớp mất cân bằng mạnh khẳng định GeoAI chưa đủ độ chính xác dự báo nghiệp vụ.



=== Kết quả kiểm định ưu tiên bổ sung và khoảng trống dữ liệu

Chạy bộ kịch bản kiểm định định lượng và đo độ trễ độc lập (ngày 06/12/2026) ghi nhận các bằng chứng quan trọng:
+ *Sai số hạ mẫu DEM:* Đối chiếu 5.000 điểm ngẫu nhiên (`seed = 2026`) giữa lưới web (~247,4 m) và nguồn FABDEM 30 m cho sai số trung vị tuyệt đối 0,464 m, MAE 5,165 m, RMSE 10,324 m, P95 24,667 m và cực đại 83,711 m tại sườn dốc; 19/32 điểm trạm/hồ có giá trị cao độ lưu trữ lệch trên 15 m so với FABDEM 30 m. Do chưa có mốc GNSS/thủy chuẩn VN2000 độc lập nên chưa kết luận được sai số tuyệt đối ngoài thực địa.
+ *Kiểm toán và hiệu đính dữ liệu trạm/hồ:* Đã khắc phục các bất nhất kỹ thuật phát hiện trong vòng kiểm toán trước: đồng bộ tọa độ trạm `KH-TV-04` (Vĩnh Phương) khớp tuyệt đối giữa tệp trạm và dịch vụ AI (lệch 0 km); hiệu đính cao trình đỉnh đập Hồ Hoa Sơn (`KH-HO-03`) lên 42,5 m (đạt chuẩn $> 40,2$ m thiết kế lũ $> 38,5$ m MNDBT) và đồng nhất cờ xả tràn Hồ Suối Dầu (`KH-HO-02`); bổ sung trường nguồn tham khảo (`source`) cho 32/32 trạm/hồ; đồng bộ tuyệt đối 3 cặp tệp bản sao trong `public/data/` và di dời ~3,05 MB tệp ranh giới thô khỏi thư mục xuất bản web. Tuy nhiên, các số liệu mực nước/lưu lượng khởi tạo vẫn mang tính tham khảo – mô phỏng, cần tiếp tục đối chiếu hồ sơ chính thức từ cơ quan chuyên môn.
+ *Kiểm định IoU không gian thực:* Tính trực tiếp diện tích giao chia diện tích hợp trên lưới ~92,8 m với 4 đa giác đơn giản hóa từ dữ liệu ảnh vệ tinh Sentinel-1 năm 2017 (đã ghi chú rõ trong siêu dữ liệu: diện tích mặt nước ngập ròng thống kê 96,85 km#super[2], diện tích bao 4 đa giác đơn giản hóa 134,03 km#super[2]): IoU đạt *23,59%* (`T+1h`) đến *23,94%* (`T+24h`) với kịch bản dự báo ngập theo mốc, đạt *31,76%–31,77%* với kịch bản chu kỳ lặp lại 50/100 năm (`RP50`/`RP100`), và *9,40%* với Priority-Flood dâng đều $+2,5$ m. Ngoài ra, hai mã trạm mở rộng (`KH-TV-05`, `KH-TV-06`) trong sự kiện Damrey 2017 thuộc danh mục 12 trạm AI 1D nhưng chưa nằm trong danh mục 9 trạm nền.
+ *Thử nghiệm người dùng & an toàn:* Đã xây dựng quy trình 5 tác vụ, Phiếu đồng ý ẩn danh (có xác nhận phụ huynh nếu dưới 18 tuổi) và bảng hỏi SUS trong tài liệu hướng dẫn thử nghiệm nội bộ (chưa khảo sát người thật), gia cố an toàn phần mềm (chống XSS, `AppErrorBoundary`, loại bỏ `Math.random()`) và gắn khuyến cáo an toàn trên giao diện để *không dùng kết quả mô phỏng làm kết luận an toàn cộng đồng*.

== Thảo luận, đối chiếu giả thuyết và phân tích hạn chế

+ *Đối chiếu Giả thuyết 1 (Tích hợp & hiệu năng):* *Được ủng hộ mạnh mẽ.* 21/21 phân hệ PASSED, đóng gói web 0 cảnh báo (bundle chính 118,55 kB gzip), Dual-DEM 1,94 MB, tra cứu DEM 0,00032 ms và suy luận GeoAI RF 60 cây / AI 1D dưới 0,3 ms chứng minh tính khả thi của kiến trúc WebGIS 3D thuần trình duyệt.
+ *Đối chiếu Giả thuyết 2 (Độ tin cậy dự báo):* *Phù hợp với nhận định thận trọng.* AI 1D chỉ đạt NSE tốt ở `+1h` trên tập tổng hợp và suy giảm nhanh sau `+6h`; GeoAI Random Forest 60 cây trên tập Test độc lập miền Nam tuy vượt Baseline nhưng mới đạt F1 0,2236 (Precision 15,92%, PR-AUC 0,1334); IoU hình học thực với 4 đa giác SAR chỉ đạt 23,6%–31,8% (thấp hơn nhiều so với tỉ số diện tích khai báo sẵn 79,1%). Vì vậy, giả thuyết về *độ chính xác dự báo nghiệp vụ chưa được xác nhận*.
+ *Các hạn chế cốt lõi:* (1) bước lưới ~247,4 m làm mất chi tiết cống, kè, từng hộ dân và gây sai số lớn ở sườn dốc; (2) SCS-CN và HAND 2D bỏ qua động lực dòng chảy không ổn định, triều – sóng và tiêu thoát đô thị; (3) chưa đo FPS WebGL trên đa dạng thiết bị người dùng và chưa khảo sát SUS thực tế; (4) thiếu chuỗi thực đo thủy văn – xả hồ nhiều năm và nhãn SAR nhiều trận bão để nâng độ chính xác học máy.
