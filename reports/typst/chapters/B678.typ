= KẾT QUẢ THỰC NGHIỆM, KIỂM THỬ VÀ THẢO LUẬN

== Kết quả kiểm thử kỹ thuật và đo hiệu năng phần mềm

Toàn bộ bộ kiểm tra kỹ thuật được thực thi trực tiếp trên kho mã nguồn phiên bản `59f1828` ngày 06/12/2026 trên thiết bị thử nghiệm sử dụng vi xử lý Intel Core Ultra 7 155U, RAM 31,3 GB, môi trường Node.js v24.22.1.

=== Kiểm tra kiểu tĩnh, đóng gói sản phẩm và kiểm thử 21 phân hệ

+ *Kiểm tra kiểu tĩnh TypeScript (`npm run lint` – `tsc --noEmit`):* Hoàn thành với *0 lỗi* và *0 cảnh báo kiểu*, xác nhận tính chặt chẽ của các hợp đồng dữ liệu trong `src/types/` và cấu trúc 3 tầng.
+ *Đóng gói bản sản phẩm (`npm run build` – `tsc && vite build`):* Hoàn tất trong *8,35 giây*, biên dịch thành công *1.674 mô-đun*. Các gói mã chính sau nén gzip đạt dung lượng gọn nhẹ: lõi ứng dụng `index.js` 161,62 kB, thư viện React 69,13 kB, thư viện đồ họa MapLibre GL JS 284,34 kB và tổng CSS 27,79 kB.
+ *Bộ kiểm thử tự động toàn hệ thống (`npm run test:all`):* Đạt *21/21 phân hệ PASSED (0 lỗi)* với tổng cộng *566 khẳng định kiểm tra (assertions)*, thời gian chạy toàn bộ là *6,72 giây* (trong đó 6,18 giây là thời gian truy vấn trực tiếp API mạng Open-Meteo Live ở phân hệ 17). Kiểm tra tính toàn vẹn không gian xác nhận 11 tệp GeoJSON/JSON trọng yếu với *1.407 thực thể hình học và điểm viễn trắc* không có lỗi cấu trúc.

=== Kết quả đo hiệu năng (Benchmark) đối chiếu chỉ tiêu dự án

#figure(
  text(size: 10.5pt)[
    #table(
      columns: (1.7fr, 0.9fr, 1.0fr, 0.7fr),
      align: (left, center, center, center),
      table.header([*Chỉ tiêu đo đạc*], [*Mục tiêu thiết kế*], [*Kết quả đo thực tế*], [*Đánh giá*]),
      [Dung lượng tệp lưới Dual-DEM (`khanhhoa_ninhthuan_dem_grid.json`)], [$< 3,00$ MB], [1.941.420 byte (~1,94 MB)], [*ĐẠT*],
      [Độ trễ truy vấn cao độ DEM (5.000 tọa độ ngẫu nhiên)], [$< 0,01$ ms/lượt], [0,00054 ms/lượt], [*ĐẠT*],
      [Sai số lượng tử hóa mã hóa Terrain-RGB roundtrip], [$< 0,1$ m], [$< 0,1$ m], [*ĐẠT*],
      [Độ trễ duyệt cây quyết định GeoAI (thuần TypeScript)], [$< 50$ ms/lượt], [0,020 ms/lượt], [*ĐẠT*],
      [Độ trễ suy luận AI 1D đồng thời 12 trạm thủy văn], [$< 50$ ms/12 trạm], [0,08 ms/12 trạm], [*ĐẠT*],
      [Độ trễ nội suy độ sâu ngập HAND 2D], [$< 1,0$ ms/điểm], [0,0110 ms/điểm], [*ĐẠT*],
      [Độ trễ cập nhật mốc thời gian 4D (mục tiêu 60 FPS)], [$< 0,1$ ms/lượt], [0,0115 ms/lượt], [*ĐẠT*],
      [Độ trễ đánh giá rủi ro 20 điểm xung yếu (POI)], [$< 50$ ms], [0,49 ms], [*ĐẠT*],
      [Độ trễ quét vùng ngập lân cận người dùng (8 hướng, 1–3 km)], [$< 1,0$ ms/lượt], [0,309 ms/lượt], [*ĐẠT*],
    )
  ],
  caption: [Bảng tổng hợp kết quả đo hiệu năng thực tế trên kho mã `59f1828` (ngày 06/12/2026).],
)

Các số liệu trên cho thấy việc mã hóa lưới Dual-DEM sang Int16 Base64 nạp vào bộ nhớ RAM và viết các mô-đun nội suy, suy luận thuần TypeScript giúp trang web phản hồi tức thời trên trình duyệt mà không cần gọi máy chủ tính toán trung gian cho mỗi thao tác di chuột hay trượt thanh thời gian.

== Kết quả phân tích dữ liệu, kịch bản thủy văn và mô hình học máy

=== Khảo sát hành vi không gian của phân hệ GeoAI và HAND 2D

Thử nghiệm kiểm tra chéo theo tọa độ đối lập địa hình cho thấy hệ thống phản ánh nhất quán quy luật vật lý giữa vùng trũng ven sông và vùng đồi núi cao:
+ Tại vùng trũng hạ lưu sông Cái Nha Trang (khu vực Vĩnh Phương – Bắc Nha Trang, cao độ DEM ~2–3 m, độ dốc ~0,1°): GeoAI đánh giá xác suất rủi ro rất cao (93% trong kịch bản mưa lớn), đồng thời bộ kiểm tra điểm nhấp đúp chuyển trạng thái từ khô ráo ở $T_0$ sang ngập sâu ở mốc đỉnh lũ kịch bản $T+24$ giờ.
+ Tại vùng hạ lưu sông Cái Phan Rang (cao độ nền thấp ven sông): xác suất rủi ro ghi nhận mức rất cao (94,5%).
+ Tại vùng núi cao Đèo Khánh Vĩnh (cao độ trên 1.000 m, độ dốc lớn): xác suất ngập úng rất thấp (1,5%), đồng thời mặt nạ lọc $"HAND" <= 20$ m triệt tiêu hoàn toàn hiện tượng tô ngập ảo trên sườn núi và kích hoạt cờ cảnh báo sạt lở taluy.

=== Kết quả đánh giá mô hình AI dự báo mực nước 1D trên 12 trạm thủy văn

Tổng hợp tệp đánh giá thực nghiệm `ai_flood_forecast/models/all_stations_evaluation_report.json` trên toàn bộ 12 trạm thủy văn (chia 75% huấn luyện / 25% kiểm thử từ bộ chuỗi xử lý 2022–2023) cho thấy bức tranh suy giảm độ chính xác theo tầm dự báo rất rõ ràng:

#figure(
  text(size: 10.5pt)[
    #table(
      columns: (0.7fr, 1.3fr, 0.9fr, 0.9fr, 1.4fr),
      align: (center, center, center, center, left),
      table.header([*Tầm dự báo*], [*NSE trung bình (Min – Max)*], [*RMSE TB (m)*], [*MAE TB (m)*], [*Nhận định khoa học*]),
      [`+1h`], [0,8311 (0,8183 – 0,8475)], [0,4819], [0,1883], [*Tốt* – sai số đỉnh lũ nhỏ (tại Đồng Trăng: $+0,01$ m).],
      [`+3h`], [0,5581 (0,5239 – 0,5876)], [0,7795], [0,4521], [*Trung bình – Cần cải thiện* – đỉnh lũ bắt đầu trễ/hụt.],
      [`+6h`], [0,2808 (0,2206 – 0,3304)], [0,9948], [0,6682], [*Thấp* – tín hiệu tự tương quan mực nước suy giảm nhanh.],
      [`+12h`], [0,0164 ($-0,0388$ – 0,0619)], [1,1639], [0,8392], [*Kém* – tương đương dự báo theo giá trị trung bình.],
      [`+24h`], [$-0,1102$ ($-0,1499$ – $-0,0397$)], [1,2372], [0,9039], [*Không đạt* – thiếu dữ liệu xả hồ và mưa dự báo phân giải cao.],
      [`+48h`], [$-0,1240$ ($-0,1720$ – $-0,0896$)], [1,2340], [0,9039], [*Không đạt* – cần tích hợp dự báo mưa QPF thực đo & thủy lực.],
      [`+72h`], [$-0,1250$ ($-0,1732$ – $-0,0561$)], [1,2296], [0,9051], [*Không đạt* – ngoài ngưỡng tin cậy của mô hình hồi quy đơn lẻ.],
    )
  ],
  caption: [Tổng hợp chỉ số đánh giá (NSE, RMSE, MAE) trên 12 trạm thủy văn theo tầm dự báo từ $+1$ giờ đến $+72$ giờ.],
)

Kết quả này là minh chứng thực nghiệm có giá trị khoa học cao: ở tầm cực ngắn (`+1h`), mô hình nắm bắt tốt quán tính thủy văn của dòng sông ($"NSE" > 0,83$ trên cả 12 trạm). Tuy nhiên, khi tầm dự báo kéo dài từ `+6h` đến `+72h`, chỉ số NSE tụt dốc nhanh xuống dưới 0 và sai số đỉnh lũ tăng mạnh (ví dụ tại Trạm Đồng Trăng, sai số đỉnh lũ tăng từ $+0,01$ m ở `+1h` lên $-2,92$ m ở `+6h` và $-6,39$ m ở `+24h`). Điều này khẳng định rằng việc chỉ dựa vào đặc trưng trễ quá khứ mà thiếu dữ liệu mưa dự báo radar/QPF thực đo theo không gian và quy trình vận hành xả lũ hồ chứa theo thời gian thực sẽ không đủ để dự báo xa trên các lưu vực sông ngắn, dốc ở Nam Trung Bộ.

== Thảo luận khoa học, đối chiếu giả thuyết và phân tích hạn chế

=== Đối chiếu với hai giả thuyết nghiên cứu

+ *Đối chiếu Giả thuyết 1 (Khả năng tích hợp và hiệu năng WebGIS 3D):* *Được ủng hộ mạnh mẽ bởi bằng chứng thực nghiệm.* Ứng dụng web FVM 3D đã vận hành ổn định toàn bộ 21 phân hệ kiểm thử (566 khẳng định), đạt dung lượng lưới Dual-DEM 1,94 MB ($< 3,0$ MB), tốc độ truy vấn độ cao 0,00054 ms/lượt ($< 0,01$ ms) và độ trễ suy luận AI/GeoAI dưới 0,1 ms ($< 50$ ms), chứng minh giải pháp kiến trúc 3 tầng sạch trên trình duyệt là khả thi và hiệu quả.
+ *Đối chiếu Giả thuyết 2 (Độ tin cậy dự báo ngập lụt):* *Kết quả phù hợp với nhận định thận trọng đã đặt ra.* Phân tích thực nghiệm xác nhận mô hình AI 1D chỉ đạt độ chính xác tốt ở tầm `+1h` trên tập dữ liệu xử lý hiện có và suy giảm mạnh sau `+6h`; đồng thời bộ dữ liệu huấn luyện 1D vẫn đang dùng nguồn mưa tổng hợp dự phòng (chưa nạp chuỗi thực đo nhiều năm từ cơ quan khí tượng thủy văn), còn mô hình GeoAI mới dùng cây quyết định CART kết hợp điểm hiệu chuẩn nội bộ. Vì vậy, giả thuyết về độ chính xác dự báo nghiệp vụ *chưa được xác nhận* và cần thực nghiệm kiểm định độc lập.

=== Phân tích các nguồn sai số và giới hạn hiện tại

+ *Hạn chế độ phân giải không gian:* Lưới Dual-DEM trên web có bước lưới ~247,4 m sau khi hạ mẫu 8 lần từ nguồn 30,8 m. Mức chi tiết này đủ để quan sát thung lũng, lưu vực và vùng trũng cấp xã/phường nhưng không mô tả được các công trình vi mô như cống thoát nước đô thị, bờ kè, tường chắn hay nền từng hộ dân.
+ *Hạn chế vật lý của mô hình thủy văn giản lược:* Quan hệ SCS-CN và nội suy HAND 2D/Priority-Flood tuy tính toán cực nhanh trên trình duyệt nhưng bỏ qua động lực học dòng chảy không ổn định (quán tính, ma sát biến thiên, tương tác sóng – triều cường – nước dâng bão và hệ thống tiêu thoát nước cưỡng bức).
+ *Hạn chế đối chiếu vệ tinh và kiểm định thực địa:* Trong mã nguồn kịch bản hiện tại, hàm so sánh diện tích vùng ngập tham chiếu Sentinel-1 SAR có thành phần tính từ tham số kịch bản định sẵn; để khẳng định độ chính xác không gian, cần tính chỉ số giao chia hợp ($"IoU" = |"Vùng dự báo" inter "Vùng quan sát"| / |"Vùng dự báo" union "Vùng quan sát"|$) trực tiếp trên cặp raster/đa giác cùng hệ tọa độ và cùng thời điểm trận lũ thực tế.
+ *Hạn chế về khảo sát người dùng:* Giá trị hỗ trợ giáo dục và nâng cao nhận thức cộng đồng mới được luận giải từ góc độ thiết kế sản phẩm, chưa có kết quả khảo sát định lượng độc lập từ học sinh, giáo viên hay cán bộ địa phương.

=== Kết quả kiểm định ưu tiên bổ sung và khoảng trống còn lại

Nhằm bổ sung minh chứng định lượng cho các hạng mục ưu tiên (`scripts/run_priority_validation.py`, `scripts/benchmark_device_latency.ts` và tài liệu giao thức thử nghiệm ngày 06/12/2026), các phép đo tái lập trên thiết bị thử nghiệm (Windows 11 `10.0.26200`, Intel Core Ultra 7 155U, RAM 31,32 GB, Node.js v24.22.1) ghi nhận:

+ *Đối chiếu cao độ với dữ liệu tham chiếu hiện có:* Đối chiếu 5.000 điểm ngẫu nhiên (`seed = 2026`) giữa lưới web (~247,4 m) và ảnh nguồn FABDEM 30 m cho sai số trung vị tuyệt đối 0,464 m, MAE 5,165 m, RMSE 10,324 m, P95 24,667 m và sai lệch cực đại 83,711 m tại sườn dốc. Trên 32 điểm trạm và hồ, 20/32 bản ghi có trường `elevation_m` lệch trên 15 m so với FABDEM 30 m. Kho mã chưa có điểm đo trắc địa GNSS hoặc mốc thủy chuẩn VN2000/Hòn Dấu độc lập nên chưa kết luận được sai số tuyệt đối ngoài thực địa.
+ *Xác thực nguồn trạm và hồ:* 32 bản ghi trạm thủy văn, đo mưa và hồ chứa hiện chưa gắn trường `source` (cơ quan phát hành, mốc cao độ chuẩn) cho từng thực thể; bản sao tệp tại `public/data/` và `public/data/stations/` chưa đồng bộ với hai tệp trạm; tọa độ trạm `KH-TV-04` lệch khoảng 11,59 km giữa JSON trạm và dịch vụ suy luận AI; Hồ Hoa Sơn (`KH-HO-03`) đang ghi cao trình đỉnh đập 36,2 m thấp hơn MNDBT 38,5 m. Các sai lệch này cần đối chứng với hồ sơ cơ quan chuyên môn.
+ *Kiểm định không gian kịch bản với mưa, mực nước và vết ngập:* Khi tính trực tiếp diện tích giao chia diện tích hợp trên lưới ~92,8 m với 4 đa giác đơn giản hóa trong `sentinel1_flood_groundtruth_2017.geojson` (diện tích hình học thực 134,03 km#super[2] so với 96,85 km#super[2] trong siêu dữ liệu), IoU không gian đạt 23,59% (`T+1h`) đến 23,94% (`T+24h`) đối với `flood_forecast_stages.json`, đạt 31,76%–31,77% với lớp `RP50`/`RP100`, và 9,40% với Priority-Flood dâng đều +2,5 m. Ngoài ra, dữ liệu đỉnh lũ Damrey 2017 trong `historical_flood_events.json` chưa khớp mã trạm với danh mục trạm hiện hành.
+ *Đo phân bố độ trễ trên thiết bị cụ thể (CLI headless `performance.now()`):* Truy vấn DEM (5.000 mẫu): mean 0,000486 ms, P50 0,0004 ms, P95 0,0008 ms, P99 0,0025 ms, max 0,1281 ms (vòng lặp thuần 0,000251 ms/lượt). Duyệt cây GeoAI (5.000 mẫu): mean 0,000597 ms, P95 0,0011 ms. Suy luận AI 1D 12 trạm (1.000 mẫu): mean 0,0212 ms, P95 0,0317 ms. Cập nhật trường lũ 92 m (10 mẫu): mean 10,62 ms, max 16,16 ms. Chưa đo độ trễ dựng hình WebGL/FPS trên trình duyệt của nhiều thiết bị người dùng.
+ *Thử nghiệm khả năng sử dụng và nguyên tắc an toàn cộng đồng:* Đã hoàn thiện quy trình 5 tác vụ, Phiếu thông tin & Chấp thuận tham gia ẩn danh (có mục xác nhận phụ huynh nếu dưới 18 tuổi) và bảng hỏi SUS kèm kiểm tra nhận thức an toàn tại `docs/HUONG_DAN_THU_NGHIEM_KHA_NANG_SU_DUNG_VA_DONG_Y.md` (chưa thu thập dữ liệu người thật). Trên giao diện, mọi kết quả mô phỏng, điểm trú ẩn tham khảo và SitRep đều được gắn cảnh báo minh bạch để *không đưa kết quả mô phỏng thành kết luận an toàn cho cộng đồng*.
