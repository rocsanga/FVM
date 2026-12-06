= THIẾT KẾ HỆ THỐNG VÀ PHƯƠNG PHÁP NGHIÊN CỨU

== Kiến trúc tổng thể trang web (Clean 3-Tier Architecture)

Để khắc phục nhược điểm "tập trung toàn bộ logic vào một tệp bản đồ khổng lồ" thường gặp ở các ứng dụng bản đồ web, trang web FVM 3D được thiết kế theo *kiến trúc 3 tầng sạch (Clean 3-Tier Architecture)* sử dụng React 19, TypeScript 5.7 (chế độ kiểm tra kiểu tĩnh nghiêm ngặt), Vite 6, Tailwind CSS v4 và thư viện đồ họa WebGL MapLibre GL JS v5.2:

+ *Tầng Dữ liệu và Lưu trữ (Data & Cache Layer – `src/data/`):* Chịu trách nhiệm nạp tệp lưới DEM nhị phân mã hóa Base64 (`demLoader.ts`), dữ liệu không gian GeoJSON/JSON (`spatialDataLoader.ts`), gọi API khí tượng trực tiếp Open-Meteo (`weatherApiLoader.ts`) và đọc tọa độ GPS khi người dùng cấp quyền (`userLocationLoader.ts`). Dữ liệu được quản lý qua các kho truy xuất chuẩn hóa (`DemRepository`, `HydrologyRepository`, `FloodRepository`) và cơ chế bộ đệm ngoại tuyến (`offlineCache.ts` sử dụng IndexedDB có dự phòng bộ nhớ RAM và quản lý thời gian sống TTL).
+ *Tầng Mô hình, Thuật toán và Trạng thái (Model / Logic & State Layer – `src/models/`, `src/services/`, `src/store/`):* Đóng gói toàn bộ thuật toán độc lập với giao diện gồm: nội suy cao độ, thủy lực SCS-CN/Manning 1D, nội suy mặt nước HAND 2D (`handFloodInterpolator.ts`), lan truyền ngập kết nối thủy lực (`hydroFloodSpreadEngine.ts`), nhận diện điểm nguy hiểm (`hazardHotspotDetector.ts`), suy luận GeoAI (`geoaiUnifiedService.ts`), suy luận AI mực nước 1D đa trạm (`aiFloodInferenceService.ts`), động cơ biên tập sông suối (`riverDrawingEngine.ts`, `demSnappingService.ts`, `splineSmoothingService.ts`) và tái hiện bão Damrey 2017 (`historicalReplayEngine.ts`). Trạng thái toàn cục (camera, lớp hiển thị, mốc thời gian, điểm tra cứu) được đồng bộ tập trung qua Zustand (`useAppStore.ts`).
+ *Tầng Trình diễn WebGIS 3D và Giao diện (Presentation Layer – `src/map/`, `src/components/`):* Thành phần trung tâm `MapViewport.tsx` được tinh gọn còn 154 dòng, ủy quyền toàn bộ thao tác WebGL cho 9 bộ điều khiển chuyên trách (`basemapController`, `terrainController`, `riverLayersController`, `floodHazardController`, `khanhHoaBoundaryController`, `symbol3DController`, `riverEditorController`, `userLocationController`, `inspectedPointController`). Phía trên bản đồ là các lớp HUD và hộp thoại độc lập (ElevationHUD, OpenMeteoLiveHUD, HydrologyDashboard, GeoAIWorkbenchModal, EmergencySitRepModal, RiverEditorStudioPage...).

Song song với mã nguồn trình duyệt TypeScript là phân hệ tiền xử lý dữ liệu và huấn luyện học máy viết bằng Python (`scripts/`, `ai_flood_forecast/` và 25 sổ tay Jupyter trong `notebooks/`) nhằm bảo đảm quy trình chuẩn bị dữ liệu minh bạch, có thể kiểm tra và tái lập.

== Thu thập, chuẩn hóa và tối ưu hóa dữ liệu địa không gian

Tất cả lớp dữ liệu của trang web được quy chiếu thống nhất về hệ tọa độ địa lý WGS84 (`EPSG:4326`) và lưu trữ tại thư mục `public/data/` dưới dạng JSON/GeoJSON [3]. Bảng dưới đây tổng hợp các nguồn dữ liệu chính và đặc tính kỹ thuật thực tế:

#figure(
  text(size: 10.5pt)[
    #table(
      columns: (1.1fr, 1.2fr, 1.5fr, 0.9fr),
      align: (left, left, left, left),
      table.header([*Nhóm dữ liệu*], [*Nguồn tham khảo*], [*Quy mô và xử lý trong hệ thống*], [*Bản chất dữ liệu*]),
      [Địa hình Dual-DEM (`khanhhoa_ninhthuan_dem_grid.json`)],
      [FABDEM v1.2 (DTM 30 m) [6] & NASADEM 30 m (DSM) [1]],
      [Lưới 699 hàng $times$ 519 cột = 362.781 điểm; hệ số hạ mẫu 8 (bước lưới ~247,4 m); phạm vi 108,517°–109,669° Đ, 11,299°–12,850° B; mã hóa Int16 Base64 (1.941.420 byte ~ 1,94 MB).],
      [Dữ liệu viễn thám toàn cầu chuẩn hóa],
      [Đo sâu ven bờ],
      [GEBCO 2026 [7]],
      [Phủ 5 vịnh/đầm ven bờ (Nha Trang sâu tới $-51$ m, Vân Phong $-45$ m, Cam Ranh $-32$ m, Phan Rang, Đầm Nại) với 944 điểm đo sâu.],
      [Dữ liệu trắc đạc biển tham khảo],
      [Mạng lưới sông & hồ chứa],
      [RiverATLAS / HydroSHEDS [8], LakeATLAS, thông số hồ Chi cục Thủy lợi],
      [Mạng sông phân cấp Strahler cấp 1–5; 10 hồ chứa trọng yếu (tổng dung tích thiết kế 558,91 triệu m#super[3] trong bộ kiểm thử); 32 trạm quan trắc liên tỉnh.],
      [Dữ liệu nền + trạng thái mô phỏng/replay],
      [Khí tượng thời gian thực & lịch sử],
      [Open-Meteo Live API [9]; dữ liệu bão Damrey 11/2017; Sentinel-1 SAR],
      [Cập nhật nhiệt độ, lượng mưa, mây trực tiếp theo 11 khu vực; chuỗi replay bão Damrey 48 giờ; 4 vùng ngập tham chiếu Sentinel-1 SAR (96,85 km#super[2]).],
      [API thời gian thực + tư liệu lịch sử],
      [Hành chính & ứng phó khẩn cấp],
      [Nghị quyết 202/2025/QH15 & 1667/NQ-UBTVQH15; khảo sát hạ tầng mở],
      [Đầy đủ 65 ĐVHC cấp cơ sở của tỉnh Khánh Hòa mới (48 xã, 16 phường, 1 đặc khu Trường Sa); 20 điểm xung yếu (POI); 11 điểm trú ẩn (sức chứa 31.300 người) và 7 hành lang sơ tán.],
      [Dữ liệu hành chính & danh mục tham khảo],
    )
  ],
  caption: [Tổng hợp các tập dữ liệu địa không gian đang vận hành trên trang web FVM 3D.],
)

*Kiến trúc Dual-DEM (FABDEM + NASADEM):* Việc kết hợp đồng thời FABDEM v1.2 (mô hình địa hình trần đã loại bỏ tán rừng và công trình xây dựng) với NASADEM (mô hình bề mặt) giúp giảm sai số chặn dòng chảy do tán cây rừng ở vùng núi Khánh Vĩnh – Khánh Sơn và khối nhà đô thị Nha Trang, đồng thời ước lượng được chiều cao tán phủ/công trình trung bình (~6,2 m trên toàn vùng).

*Giao thức tùy biến `khanhhoa-dem://` và mặt nạ che địa hình ngoài tỉnh:* Để tập trung thị giác và tiết kiệm tài nguyên hiển thị 3D, hệ thống đăng ký giao thức tile tùy biến trên MapLibre. Các ô tile thuộc phạm vi tỉnh Khánh Hòa mới được giữ nguyên 100% cao độ địa hình 3D; các ô ngoài ranh giới hành chính (thuộc Đắk Lắk, Lâm Đồng, Gia Lai, Phú Yên, Bình Thuận) được định tuyến sang tile phẳng 0,0 m nhúng sẵn (`flat_dem_tile.png`, kích thước 853 byte), kết hợp triệt tiêu sương mù (`fog-ground-blend = 0`) và đường viền hành chính nổi bật.

== Cơ sở toán học và các thuật toán lõi trên trang web

=== Nội suy cao độ song tuyến tính và mặt cắt địa hình 3D

Với mọi tọa độ $(lambda, phi)$ nằm trong khung biên lưới DEM, dịch vụ xác định vị trí liên tục $(c, r)$ trên lưới cột – hàng, lấy bốn nút lân cận với độ lệch chuẩn hóa $d_x, d_y in [0, 1]$ và cao độ bốn góc $h_(00), h_(10), h_(01), h_(11)$ để nội suy song tuyến tính:

$
  h(d_x, d_y) = (1 - d_y)((1 - d_x) h_(00) + d_x h_(10)) + d_y ((1 - d_x) h_(01) + d_x h_(11)).
$

Độ dốc bề mặt được ước lượng từ gradient cao độ theo phương Đông – Tây và Bắc – Nam. Khi người dùng chọn tuyến mặt cắt địa hình 3D (4 hành lang thoát lũ tổng chiều dài 108 km hoặc tuyến tùy chọn), thuật toán lấy mẫu 50 điểm dọc tuyến để vẽ trắc diện địa hình, so sánh với mực nước kịch bản nhằm nhận diện các túi trũng tích nước và xuất dữ liệu CSV/JSON.

=== Dòng chảy mặt SCS-CN và thủy lực mặt cắt Manning 1D

Để minh họa phản ứng sinh dòng chảy theo lượng mưa $P$ (mm) và chỉ số đường cong bề mặt $C N$ (phản ánh loại đất và lớp phủ), phân hệ thủy văn áp dụng quan hệ SCS-CN [2]:

$
  S = 25400 / (C N) - 254, quad Q = cases(0 & "nếu " P <= 0.2 S, (P - 0.2 S)^2 / (P + 0.8 S) & "nếu " P > 0.2 S).
$

Ví dụ minh họa theo công thức: khi $C N = 80$ và $P = 50$ mm thì khả năng giữ nước cực đại $S = 63,5$ mm, ngưỡng tổn thất ban đầu $0,2 S = 12,7$ mm và dòng chảy mặt $Q approx 13,8$ mm. Công thức này phản ánh lượng nước sinh dòng trung bình theo ô/lưu vực, *không tự tính được thời gian truyền lũ hay độ sâu ngập cục bộ*.

Tại 5 mặt cắt lòng sông đặc trưng (Đồng Trăng, Ninh Hòa, Tân Mỹ, Vĩnh Phương...), hệ thống áp dụng công thức thủy lực dòng hở Manning 1D để tính diện tích mặt cắt ướt $A$, chu vi ướt $P_w$, bán kính thủy lực $R = A / P_w$ và lưu lượng truyền dẫn:

$
  Q = 1 / n dot A dot R^(2/3) dot S_0^(1/2),
$

trong đó $n$ là hệ số nhám lòng dẫn và $S_0$ là độ dốc thủy lực dọc sông.

=== Nội suy mặt nước HAND 2D và lan truyền kết nối thủy lực

Để chuyển mực nước dự báo 1D tại các trạm thủy văn thành bản đồ độ sâu ngập 2D phủ lên địa hình 3D mà không tốn chi phí giải phương trình nước nông trên trình duyệt, trang web triển khai hai lớp thuật toán kế tiếp nhau:

+ *Nội suy mực nước dọc sông và lọc địa hình HAND (`handFloodInterpolator.ts`):* Nội suy cao trình mặt nước (WSE) dọc theo 4 hành lang sông liên tỉnh, sau đó tính độ sâu ngập tại mỗi điểm dựa trên chênh lệch giữa WSE và cao độ DEM, kết hợp mặt nạ lọc cao độ tương đối so với lòng dẫn gần nhất ($"HAND" <= 20$ m) [5] nhằm triệt tiêu hiện tượng ngập ảo ở các vùng đồi núi cao không có kết nối thủy lực.
+ *Lan truyền ngập có kết nối 2-Pass Priority-Flood (`hydroFloodSpreadEngine.ts`):* Xuất phát từ mạng lưới sông, thuật toán loang nước dần sang các ô kề có cao độ thấp hơn mực nước mặt sông, ngăn chặn việc nước xuất hiện tại các hố trũng cô lập bị ngăn cách bởi gờ địa hình cao.

=== Phân hệ Trí tuệ Nhân tạo (GeoAI và AI Dự báo 1D đa trạm)

Trong mã nguồn hiện tại, hệ thống chứa *hai nhánh học máy riêng biệt* phục vụ hai bài toán khác nhau. Nhằm bảo đảm liêm chính khoa học, báo cáo phân tách rõ hiện trạng kỹ thuật của từng nhánh và các bước thực nghiệm cần bổ sung:

*Nhánh 1 – GeoAI đánh giá nguy cơ ngập theo tọa độ (`src/models/geoai/`):*
Mã suy luận phía trình duyệt (`geoaiUnifiedService.ts`) nạp tệp trọng số `trainedModelWeights.json` chứa một *cây quyết định CART* huấn luyện từ Scikit-Learn trên 1.600 mẫu huấn luyện và 400 mẫu kiểm thử với 4 đặc trưng: khoảng cách tới sông chính (trọng số 47,4%), cao độ DEM (45,6%), lượng mưa tích lũy 24 giờ (5,3%) và độ dốc (1,8%). Khi người dùng tra cứu một tọa độ, `DecisionTreeEvaluator` duyệt cây thuần TypeScript trong khoảng 0,020 ms, đồng thời kết hợp nội suy từ 14 điểm hiệu chuẩn địa bàn và đặc trưng ước tính (`FeatureExtractor`). Tuy tài liệu thiết kế có nhắc đến Random Forest 500 cây [4] và hệ thống có công cụ sinh mã JavaScript cho Google Earth Engine (`geeScriptGenerator.ts`, 133 dòng), *mã suy luận trên trình duyệt hiện chỉ nạp một cây quyết định CART kết hợp quy tắc hiệu chuẩn, chưa nạp toàn bộ rừng cây huấn luyện trên dữ liệu thực địa độc lập*. Do đó, các chỉ số khai báo trong tệp trọng số (Accuracy 98,5%, F1 0,977, AUC 0,99; $T P = 125, F P = 3, T N = 269, F N = 3$) mới phản ánh kết quả trên tập mẫu thực nghiệm nội bộ, chưa đủ làm bằng chứng kiểm định ngoại suy ngoài thực địa.

*Nhánh 2 – AI dự báo mực nước 1D đa trạm theo khung trượt 96 giờ (`ai_flood_forecast/` & `aiFloodInferenceService.ts`):*
Hệ thống xây dựng pipeline Python cho 12 trạm thủy văn thuộc 4 lưu vực chính với khung thời gian trượt 96 giờ ($-24$ giờ quá khứ đến $+72$ giờ tương lai) dự báo đồng thời 8 mốc ($+1, +3, +6, +12, +24, +36, +48, +72$ giờ). Dữ liệu cửa sổ trượt 96 giờ trong `data/raw/` được thu thập thực tế từ Open-Meteo Forecast API; tuy nhiên, do chuỗi lịch sử ERA5-Land nhiều năm chưa được tải về đầy đủ, bộ dữ liệu huấn luyện trong `data/processed/` (17.424 dòng $times$ 34 cột/trạm, giai đoạn 2022–2023) hiện được sinh bằng mô-đun dự phòng kết hợp mưa giả lập và đường đơn vị thủy văn (_Unit Hydrograph_), sau đó huấn luyện bằng `HistGradientBoostingRegressor` và hồi quy `Ridge` (chia 75% huấn luyện / 25% kiểm thử) để xuất trọng số nhẹ chạy phía web kèm mô-đun bù sai số thực đo suy giảm theo hàm mũ $exp(-lambda h)$.

*Thiết kế thực nghiệm học máy chuẩn mực cần bổ sung:* Để xác lập bằng chứng kiểm định khoa học đầy đủ trong giai đoạn tiếp theo, quy trình thực nghiệm chuẩn được xác định gồm: (1) xây dựng tập đặc trưng và nhãn ngập/mực nước có nguồn đo đạc, thời điểm và điều kiện thu thập rõ ràng; (2) kiểm tra dữ liệu thiếu, nhiễu và phân chia độc lập tập huấn luyện – xác nhận – kiểm thử *theo lưu vực (không gian) hoặc theo trận bão (thời gian)* nhằm tránh rò rỉ dữ liệu; (3) huấn luyện một mô hình tham chiếu cơ sở (Baseline) song song với Random Forest [4] / Gradient Boosting / LSTM chỉ trên tập huấn luyện, tinh chỉnh siêu tham số trên tập xác nhận và đánh giá duy nhất một lần trên tập kiểm thử độc lập; (4) lưu trọn vẹn mã nguồn, tập dữ liệu, siêu tham số, phiên bản thư viện, ma trận nhầm lẫn và báo cáo đầy đủ Precision, Recall, F1, AUC (cho phân loại ngập) cùng NSE, RMSE, MAE, sai số đỉnh lũ (cho dự báo mực nước) kèm khoảng bất định.

=== Đánh giá nguy cơ cuốn trôi, tìm điểm sơ tán và biên tập sông suối

+ *Phát hiện điểm nguy hiểm và điều hướng sơ tán (`hazardHotspotDetector.ts`):* Kết hợp độ sâu ngập $h$ (m) và vận tốc dòng ước tính $v$ (m/s) để tính chỉ số nguy hiểm cuốn trôi $v times h$ (m#super[2]/s); sử dụng công thức khoảng cách mặt cầu Haversine để tìm điểm trú ẩn kiên cố gần nhất trong danh sách 11 địa điểm an toàn và cảnh báo các tuyến đường bị chia cắt.
+ *Công cụ số hóa và biên tập sông suối (`src/models/riverEditor/`):* Gồm 4 mô-đun hợp tác: `DemSnappingService` tự động dò điểm thấp nhất trong bán kính 45 m theo lưới DEM (bắt dính đáy thung lũng) và bắt dính nút mạng thủy văn; `SplineSmoothingService` làm mượt đa tuyến bằng đường cong Catmull-Rom bảo toàn cao trình đáy $Z$ và tính chiều dài, độ dốc lòng dẫn; `RiverDrawingEngine` quản lý đỉnh, cắt nhánh, đảo chiều dòng chảy cùng ngăn xếp Undo/Redo; và `RiverExportManager` xuất/nhập GeoJSON, tẩy xóa đối tượng sông/hồ và nạp nóng (Hot-Reload) vào lớp WebGL không cần tải lại trang.

== Thiết kế kiểm thử, đo hiệu năng và quản lý rủi ro

Quy trình kiểm tra chất lượng phần mềm và khoa học được thiết lập theo bốn lớp:
+ *Kiểm tra mã nguồn & đóng gói:* Chạy kiểm tra kiểu tĩnh TypeScript (`npm run lint`, yêu cầu 0 lỗi) và biên dịch bản sản phẩm (`npm run build`).
+ *Bộ kiểm thử tự động toàn hệ thống (`npm run test:all`):* Kiểm tra đồng thời 21 phân hệ chức năng và tính toàn vẹn hình học của các tệp GeoJSON/JSON.
+ *Đo hiệu năng (Benchmark):* Đo độ trễ trung bình truy vấn cao độ trên 5.000 tọa độ ngẫu nhiên (mục tiêu $< 0,01$ ms/truy vấn), độ trễ suy luận AI/GeoAI (mục tiêu $< 50$ ms), độ trễ nội suy HAND và dung lượng tệp DEM ($< 3,0$ MB), ghi rõ phiên bản mã (`git commit`) và cấu hình thiết bị đo.
+ *Nguyên tắc an toàn và đạo đức:* Không khảo sát hiện trường trong thời điểm có mưa bão/lũ; chỉ truy cập vị trí GPS của người dùng sau khi hiển thị hộp thoại xin phép tường minh (`UserLocationConsentPrompt.tsx`) và ẩn toàn bộ HUD vị trí nếu người dùng từ chối; tuyệt đối không thu thập hoặc gửi dữ liệu cá nhân về máy chủ ngoài; tôn trọng giấy phép dữ liệu mở và hiển thị khuyến cáo rằng mọi mô phỏng không thay thế thông báo của cơ quan phòng chống thiên tai.
