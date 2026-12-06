# BÁO CÁO KHOA HỌC KỸ THUẬT DỰ ÁN FVM 3D

> **Đề tài:** BẢN ĐỒ SÔNG NGÒI, ĐỊA HÌNH 3D VÀ HỆ THỐNG CẢNH BÁO LỤT TẠI KHÁNH HÒA  
> **Khu vực nghiên cứu:** Khánh Hòa – Ninh Thuận (Tỉnh Khánh Hòa mới với 65 ĐVHC cấp cơ sở)  
> **Lĩnh vực dự thi:** Khoa học Trái đất và Môi trường  
> **Người thực hiện:** Võ Nguyễn Hoàng Anh  
> **Người hướng dẫn:** Nguyễn Thị Hồng Gấm  
> **Năm thực hiện:** 2026  
> **Phiên bản mã nguồn đối chiếu:** Git commit `59f1828` (Cập nhật ngày 06/12/2026)

---

## TÓM TẮT DỰ ÁN

**FVM 3D** (*Flood & Hydrology 3D Visualization & Simulation Map*) là ứng dụng web bản đồ địa hình – thủy văn 3D chạy trực tiếp trên trình duyệt cho khu vực Khánh Hòa – Ninh Thuận (tỉnh Khánh Hòa mới sau sáp nhập theo Nghị quyết 202/2025/QH15 với 65 đơn vị hành chính cấp cơ sở). Dự án hướng tới giải quyết tình trạng phân mảnh thông tin địa không gian bằng cách hợp nhất địa hình số 3D (Dual-DEM FABDEM/NASADEM), đo sâu ven bờ (GEBCO 2026), mạng lưới sông suối phân cấp Strahler, trạm thủy văn, hồ chứa, dữ liệu khí tượng thời gian thực (Open-Meteo), mô phỏng kịch bản ngập và công cụ biên tập thủy hệ vào cùng một giao diện WebGIS thống nhất.

- **Tính mới trong phạm vi sản phẩm:** Trang web triển khai kiến trúc 3 tầng sạch (*Clean 3-Tier Architecture*) sử dụng MapLibre GL JS v5.2 và TypeScript nghiêm ngặt, cho phép nén lưới Dual-DEM 362.781 điểm còn 1,94 MB (mã hóa Int16 Base64) để tra cứu cao độ và dựng mặt cắt 3D ngay phía trình duyệt; tích hợp giao thức tùy biến `khanhhoa-dem://` làm phẳng vùng ngoài ranh giới hành chính; đồng thời cung cấp phân hệ đánh giá điểm theo tọa độ (GeoAI), suy luận dự báo mực nước 1D đa trạm theo khung trượt 96 giờ kết hợp nội suy mặt nước HAND 2D và xưởng số hóa sông suối trực tuyến (*FVM River Editor Studio*).
- **Tính thực tiễn và giới hạn khoa học:** Nền tảng web không đòi hỏi cài đặt phần mềm GIS chuyên dụng, phù hợp hỗ trợ học sinh, giáo viên và người quan tâm tìm hiểu mối liên hệ giữa địa hình, thủy văn và nguy cơ ngập lụt. Toàn bộ kiểm thử phần mềm đạt **21/21 phân hệ (566 khẳng định)** với độ trễ tra cứu DEM đo được **0,00054 ms/truy vấn**. Tuy nhiên, các chuỗi kịch bản, mô hình học máy trên dữ liệu huấn luyện tổng hợp và lớp vùng ngập hiện tại mang tính nghiên cứu – minh họa, **không thay thế bản tin cảnh báo thiên tai chính thức hay chỉ đạo sơ tán của cơ quan có thẩm quyền**.

---

## CHƯƠNG 1. LÍ DO CHỌN ĐỀ TÀI VÀ TỔNG QUAN VẤN ĐỀ NGHIÊN CỨU

### 1.1. Tính cấp thiết thực tiễn
Khu vực Nam Trung Bộ, đặc biệt là không gian liên lưu vực Khánh Hòa – Ninh Thuận (nay hợp nhất thành tỉnh Khánh Hòa mới với diện tích hơn $8.500\text{ km}^2$), sở hữu đặc thù địa hình phân bậc mạnh và hẹp ngang: dãy núi cao phía Tây (Hòn Giao trên 2.000 m, Hòn Bà 1.578 m, vùng núi Phước Bình – Bác Ái) chuyển tiếp rất nhanh xuống các đồng bằng ven biển nhỏ hẹp (Nha Trang, Diên Khánh, Ninh Hòa, Cam Lâm, Phan Rang – Tháp Chàm) và hệ thống đầm vịnh (Vân Phong, Nha Trang, Cam Ranh, Đầm Nại). Khi xuất hiện mưa lớn cường suất cao hoặc hoàn lưu bão – điển hình như bão số 12 (Damrey, tháng 11/2017) – thời gian tập trung lũ trên các lưu vực sông Cái Nha Trang, sông Dinh Ninh Hòa, sông Cái Phan Rang và sông Lu diễn ra rất ngắn, kết hợp xả điều tiết hồ chứa và triều cường ven biển gây ngập sâu vùng hạ lưu.

Trong thực tế tiếp cận thông tin phòng chống thiên tai ở quy mô cộng đồng và trường học, các lớp dữ liệu quan trọng như bản đồ địa hình raster, mạng lưới sông ngòi, dung tích và mực nước hồ chứa, lượng mưa dự báo, vùng ngập lịch sử và danh sách điểm sơ tán thường nằm rời rạc ở nhiều trang thông tin, định dạng bảng biểu hoặc bản đồ 2D tĩnh. Sự tách rời này khiến người dùng khó hình dung mối liên hệ trực tiếp giữa **địa hình 3D** (độ cao, độ dốc, vùng trũng ven sông) với **diễn biến thủy văn** tại đúng vị trí mình quan tâm.

### 1.2. Tổng quan các giải pháp hiện có và khoảng trống nghiên cứu

| Nhóm công cụ | Ưu điểm chính | Hạn chế đối với tiếp cận cộng đồng |
| :--- | :--- | :--- |
| Phần mềm GIS & thủy lực chuyên ngành (QGIS, ArcGIS, HEC-RAS) | Phân tích không gian sâu; giải phương trình thủy động lực 1D–2D chi tiết phục vụ kỹ thuật chuyên môn. | Đòi hỏi cài đặt nặng, cấu hình phần cứng cao, kỹ năng vận hành chuyên sâu; không thuận tiện chia sẻ tức thời qua web. |
| Ứng dụng thời tiết & bản đồ 2D đại chúng (Windy, bản đồ ảnh vệ tinh phổ thông) | Giao diện thân thiện, cập nhật khí tượng nhanh, chạy trực tiếp trên trình duyệt hoặc điện thoại. | Thiếu bối cảnh địa hình 3D chi tiết theo lưu vực địa phương, thiếu thông số hồ chứa – mặt cắt sông – điểm sơ tán tích hợp. |
| **Hướng tiếp cận của FVM 3D** | Chạy trực tiếp trên trình duyệt (WebGL 3D), tích hợp đa lớp địa hình – thủy văn – kịch bản ngập – tra cứu tọa độ và biên tập sông suối. | Độ phân giải lưới web bị giới hạn để tối ưu tốc độ tải; không thay thế mô hình thủy lực nghiệp vụ và cảnh báo chính thức. |

### 1.3. Mục tiêu, đối tượng và phạm vi nghiên cứu
- **Mục tiêu tổng quát:** Thiết kế, lập trình và kiểm thử ứng dụng web **FVM 3D** cho phép trực quan hóa địa hình 3D, theo dõi thông tin thủy văn – hồ chứa, mô phỏng kịch bản ngập theo thời gian và hỗ trợ tra cứu vị trí trong phạm vi tỉnh Khánh Hòa mới (Khánh Hòa – Ninh Thuận).
- **Bốn mục tiêu kỹ thuật cụ thể:**
  1. Chuẩn hóa và nén dữ liệu địa hình Dual-DEM 30 m (FABDEM/NASADEM), đo sâu GEBCO 2026 và các lớp vector GeoJSON sao cho tệp lưới DEM dưới 3,0 MB và truy vấn độ cao đạt độ trễ dưới 0,01 ms/truy vấn.
  2. Xây dựng kiến trúc phần mềm web 3 tầng sạch (*Clean 3-Tier*), bảo đảm kiểm tra kiểu tĩnh TypeScript 0 lỗi, phân tách rõ ràng giữa dữ liệu, mô hình tính toán và lớp đồ họa WebGL MapLibre GL JS.
  3. Triển khai các mô-đun tính toán địa hình – thủy văn (nội suy song tuyến tính, mặt cắt 3D, SCS-CN, Manning 1D, nội suy mặt nước HAND 2D, phát hiện điểm nguy hiểm, định vị điểm sơ tán), phân hệ AI/GeoAI và xưởng biên tập sông suối trực tuyến.
  4. Thực hiện kiểm thử tự động toàn diện các phân hệ, đo đạc hiệu năng thực tế và đánh giá trung thực mức độ tin cậy cũng như giới hạn của từng mô hình.
- **Phân định phạm vi phần việc và tài nguyên tham khảo:** Các bộ dữ liệu mở toàn cầu và thư viện mã nguồn mở (FABDEM v1.2, NASADEM, GEBCO 2026, RiverATLAS, LakeATLAS, Open-Meteo API, MapLibre GL JS, React, Scikit-Learn) là tài nguyên khoa học tham khảo do các tổ chức quốc tế công bố. Phần việc của tác giả tập trung vào lựa chọn và kiểm định cấu trúc dữ liệu theo địa bàn nghiên cứu, viết kịch bản tiền xử lý/nén lưới DEM, thiết kế kiến trúc phần mềm 3 tầng, lập trình toàn bộ giao diện WebGIS 3D cùng các mô-đun tính toán/biên tập, xây dựng bộ kiểm thử tự động và thực hiện đánh giá khoa học.

---

## CHƯƠNG 2. CÂU HỎI NGHIÊN CỨU, VẤN ĐỀ VÀ GIẢ THUYẾT KHOA HỌC

### 2.1. Vấn đề nghiên cứu
*Làm thế nào để thu gọn, chuẩn hóa và kết hợp đồng bộ dữ liệu địa hình số, đo sâu ven bờ, mạng lưới sông hồ, thông số trạm – hồ chứa, khí tượng và mô hình học máy vào một ứng dụng web 3D chạy hoàn toàn trên trình duyệt, sao cho người dùng có thể quan sát trực quan, tra cứu tức thời theo tọa độ và nhận diện rõ ranh giới giữa dữ liệu quan trắc với kịch bản mô phỏng?*

### 2.2. Hệ thống câu hỏi nghiên cứu
1. **Câu hỏi 1 (Về kiến trúc và hiệu năng WebGIS 3D):** Có thể nén dữ liệu địa hình Dual-DEM (FABDEM/NASADEM) cùng các lớp vector thủy văn, ranh giới 65 đơn vị hành chính và mặt nạ che vùng ngoài thành một ứng dụng web 3D phản hồi tức thời trên trình duyệt phổ thông (độ trễ tra cứu cao độ < 0,01 ms và dung lượng lưới < 3,0 MB) hay không?
2. **Câu hỏi 2 (Về mô hình địa hình – thủy văn trên web):** Lưới cao độ đã hạ mẫu kết hợp với nội suy song tuyến tính, quan hệ dòng chảy mặt SCS-CN, thủy lực mặt cắt Manning 1D và nội suy mặt nước tương đối HAND 2D cung cấp được những thông tin phân tích định lượng nào, đồng thời tồn tại các nguồn sai số và giới hạn vật lý gì cần thông báo tường minh cho người dùng?
3. **Câu hỏi 3 (Về học máy và quy chuẩn kiểm định dự báo):** Hai hướng ứng dụng học máy trong hệ thống – đánh giá rủi ro tại tọa độ (GeoAI) và dự báo mực nước đa trạm theo khung trượt 96 giờ – đạt hiệu quả ra sao theo các thước đo khách quan (Accuracy, F1, NSE, RMSE, MAE), tại sao sai số thay đổi theo tầm dự báo và cần thiết kế thực nghiệm độc lập nào trước khi xem xét ứng dụng nghiệp vụ?

### 2.3. Giả thuyết khoa học
- **Giả thuyết 1 (Về khả năng tích hợp hệ thống và hiệu năng trình duyệt):** Nếu dữ liệu địa hình Dual-DEM được hạ mẫu hợp lý, mã hóa dạng số nguyên 16 bit (Int16 Base64) nạp trực tiếp vào bộ nhớ RAM của trình duyệt và các lớp chức năng được tổ chức theo kiến trúc 3 tầng tách biệt (Data – Logic – View), ứng dụng web sẽ hiển thị đồng thời địa hình 3D, mạng lưới sông ngòi, trạm – hồ chứa và kịch bản ngập với tốc độ tra cứu cao độ và suy luận dưới ngưỡng thời gian thực (< 0,01 ms cho DEM và < 50 ms cho AI/GeoAI).
- **Giả thuyết 2 (Về độ tin cậy dự báo thủy văn – ngập lụt):** Các công thức thủy văn đơn giản hóa (SCS-CN, Manning 1D, HAND 2D) và mô hình học máy huấn luyện trên chuỗi dữ liệu mở/tổng hợp có thể tái hiện xu hướng không gian và dự báo mực nước ngắn hạn (+1 giờ đến +3 giờ) nhờ tính tự tương quan mạnh; tuy nhiên, độ chính xác dự báo dài hạn (+12 giờ đến +72 giờ) và bản đồ ngập thực tế chỉ có thể được xác nhận sau khi có chuỗi quan trắc thực đo nhiều năm từ cơ quan khí tượng thủy văn, lịch xả hồ chứa thực tế và đối chiếu độc lập theo không gian – thời gian.

---

## CHƯƠNG 3. THIẾT KẾ HỆ THỐNG VÀ PHƯƠNG PHÁP NGHIÊN CỨU

### 3.1. Kiến trúc tổng thể trang web (Clean 3-Tier Architecture)

```mermaid
flowchart TD
    subgraph DataTier ["1. TẦNG DỮ LIỆU & LƯU TRỮ (src/data/)"]
        DEM["Dual-DEM Int16 Base64\nFABDEM v1.2 + NASADEM 30m (1,94 MB)"]
        Spatial["GeoJSON / JSON Không gian\nGEBCO 2026, RiverATLAS, 65 ĐVHC, 10 Hồ"]
        LiveAPI["Open-Meteo Live API\n& GPS Người dùng (Opt-in)"]
        Cache["OfflineCache (IndexedDB + TTL)"]
    end

    subgraph LogicTier ["2. TẦNG MÔ HÌNH, THUẬT TOÁN & TRẠNG THÁI (src/models, src/services, src/store)"]
        Hydro["Thủy văn & Địa hình\nBilinear DEM, SCS-CN, Manning 1D, HAND 2D, Priority-Flood"]
        AI["Phân hệ AI & GeoAI\nCART Decision Tree (GeoAI) + AI 1D 96h (12 trạm)"]
        Studio["FVM River Editor Engine\nValley Snapping, Catmull-Rom Spline, Undo/Redo"]
        Store["Zustand AppStore (useAppStore.ts)"]
    end

    subgraph ViewTier ["3. TẦNG TRÌNH DIỄN WEBGIS 3D (src/map/, src/components/)"]
        Viewport["MapViewport.tsx (154 dòng)\nMapLibre GL JS v5.2 WebGL 3D"]
        Controllers["9 Map Controllers Chuyên Trách\nTerrain, River, Flood, Boundary, Symbol3D, Editor, Location"]
        UI["HUDs & Modals Tương Tác\nElevationHUD, Dashboard, Forecast, GeoAI, SitRep, Studio"]
    end

    DataTier --> LogicTier
    LogicTier --> ViewTier
```

- **Công nghệ cốt lõi:** React 19, TypeScript 5.7 (Strict Mode), Vite 6, Tailwind CSS v4, MapLibre GL JS v5.2, Zustand; kèm hệ sinh thái Python (`scripts/`, `ai_flood_forecast/`, 25 sổ tay Jupyter trong `notebooks/`).

### 3.2. Thu thập, chuẩn hóa và tối ưu hóa dữ liệu địa không gian

| Nhóm dữ liệu | Nguồn tham khảo | Quy mô và xử lý trong hệ thống | Bản chất dữ liệu |
| :--- | :--- | :--- | :--- |
| Địa hình Dual-DEM (`khanhhoa_ninhthuan_dem_grid.json`) | FABDEM v1.2 (DTM 30 m) & NASADEM 30 m (DSM) | Lưới 699 × 519 = 362.781 điểm; hạ mẫu 8× (bước ~247,4 m); phạm vi 108,517°–109,669° Đ, 11,299°–12,850° B; Int16 Base64 (1.941.420 byte ~ 1,94 MB). | Dữ liệu viễn thám toàn cầu chuẩn hóa |
| Đo sâu ven bờ | GEBCO 2026 | Phủ 5 vịnh/đầm ven bờ (Nha Trang sâu tới −51 m, Vân Phong −45 m, Cam Ranh −32 m, Phan Rang, Đầm Nại), 944 điểm đo sâu. | Dữ liệu trắc đạc biển tham khảo |
| Mạng lưới sông & hồ chứa | RiverATLAS / HydroSHEDS, LakeATLAS, thông số Chi cục Thủy lợi | Mạng sông phân cấp Strahler cấp 1–5; 10 hồ chứa trọng yếu (tổng dung tích thiết kế 558,91 triệu m³ trong bộ kiểm thử); 32 trạm quan trắc liên tỉnh. | Dữ liệu nền + trạng thái mô phỏng/replay |
| Khí tượng & Lịch sử lũ | Open-Meteo Live API; bão Damrey 11/2017; Sentinel-1 SAR | Thời tiết trực tiếp 11 khu vực; chuỗi replay bão Damrey 48 giờ; 4 vùng ngập tham chiếu Sentinel-1 SAR (96,85 km²). | API thời gian thực + tư liệu lịch sử |
| Hành chính & Ứng phó | NQ 202/2025/QH15 & 1667/NQ-UBTVQH15; khảo sát hạ tầng mở | 65 ĐVHC cấp cơ sở của tỉnh Khánh Hòa mới (48 xã, 16 phường, 1 đặc khu Trường Sa); 20 điểm xung yếu (POI); 11 điểm trú ẩn (31.300 người) và 7 hành lang sơ tán. | Dữ liệu hành chính & danh mục tham khảo |

- **Giao thức `khanhhoa-dem://`:** Giữ nguyên 100% địa hình 3D bên trong tỉnh Khánh Hòa mới và định tuyến toàn bộ vùng ngoài ranh giới sang tile phẳng 0,0 m (`flat_dem_tile.png`, 853 byte), kết hợp triệt tiêu sương mù (`fog-ground-blend = 0`).

### 3.3. Cơ sở toán học và các thuật toán lõi trên trang web

1. **Nội suy cao độ song tuyến tính (Bilinear Interpolation):**
   $$h(d_x, d_y) = (1 - d_y)\big((1 - d_x) h_{00} + d_x h_{10}\big) + d_y\big((1 - d_x) h_{01} + d_x h_{11}\big)$$
   Áp dụng cho tra cứu độ cao tại con trỏ chuột, tính độ dốc địa hình và lấy mẫu 50 điểm dọc tuyến mặt cắt 3D (4 hành lang thoát lũ tổng 108 km).
2. **Dòng chảy mặt SCS-CN & Thủy lực lòng sông Manning 1D:**
   $$S = \frac{25400}{CN} - 254, \qquad Q = \begin{cases} 0 & \text{nếu } P \le 0.2S \\ \dfrac{(P - 0.2S)^2}{P + 0.8S} & \text{nếu } P > 0.2S \end{cases}$$
   $$Q_{\text{Manning}} = \frac{1}{n} \cdot A \cdot R^{2/3} \cdot S_0^{1/2}, \quad R = \frac{A}{P_w}$$
3. **Nội suy mặt nước HAND 2D & Lan truyền Priority-Flood 2-Pass:**
   - `handFloodInterpolator.ts`: nội suy cao trình mặt nước (WSE) dọc 4 hành lang sông, áp dụng mặt nạ lọc cao độ tương đối $\text{HAND} \le 20\text{ m}$ để triệt tiêu ngập ảo ở vùng đồi núi.
   - `hydroFloodSpreadEngine.ts`: lan truyền nước liên thông 2 lượt từ lòng sông để loại trừ hố trũng cô lập.
4. **Phân hệ Trí tuệ Nhân tạo (GeoAI & AI 1D 96 giờ) và thiết kế thực nghiệm chuẩn mực:**
   - *Nhánh 1 – GeoAI (`src/models/geoai/`):* Duyệt cây quyết định CART huấn luyện bằng Scikit-Learn (`trainedModelWeights.json`: 1.600 mẫu train / 400 mẫu test; 4 đặc trưng gồm khoảng cách sông 47,4%, cao độ 45,6%, mưa 24h 5,3%, độ dốc 1,8%) kết hợp 14 điểm hiệu chuẩn địa bàn và `FeatureExtractor`. Báo cáo nêu rõ mã trình duyệt hiện nạp một cây quyết định CART kết hợp hiệu chuẩn chứ chưa nạp rừng cây 500 cây huấn luyện thực địa độc lập; công cụ sinh mã Google Earth Engine (`geeScriptGenerator.ts`, 133 dòng) là hướng nghiên cứu bổ trợ.
   - *Nhánh 2 – AI dự báo mực nước 1D đa trạm 96 giờ (`ai_flood_forecast/` & `aiFloodInferenceService.ts`):* Dự báo 8 mốc (`+1h..+72h`) cho 12 trạm bằng `HistGradientBoostingRegressor` + `Ridge` kết hợp bù sai số thực đo suy giảm theo hàm mũ $\exp(-\lambda h)$. Minh bạch rõ: chuỗi cửa sổ 96h trong `data/raw/` là dữ liệu thực tế từ Open-Meteo Forecast API, còn tập huấn luyện `data/processed/` (17.424 dòng × 34 cột/trạm) hiện dùng cơ chế dự phòng mưa tổng hợp + Unit Hydrograph do chưa nạp chuỗi lưu trữ ERA5-Land nhiều năm.
   - *Thiết kế thực nghiệm học máy cần bổ sung:* Tập đặc trưng & nhãn có nguồn/thời điểm rõ ràng → kiểm tra dữ liệu thiếu → chia tập train/val/test độc lập theo lưu vực hoặc trận bão → huấn luyện mô hình cơ sở (Baseline) song song Random Forest / Gradient Boosting / LSTM chỉ trên tập train → tinh chỉnh trên tập val → đánh giá một lần trên tập test và lưu trọn mã, dữ liệu, siêu tham số, ma trận nhầm lẫn cùng Precision, Recall, F1, AUC / NSE, RMSE, MAE và độ bất định.
5. **Phát hiện điểm nguy hiểm, điều hướng sơ tán & River Editor Studio:**
   - Đánh giá ngưỡng cuốn trôi theo $v \times h$ (`hazardHotspotDetector.ts`) và tìm điểm trú ẩn gần nhất bằng công thức Haversine.
   - Biên tập sông suối (`DemSnappingService` bắt đáy thung lũng bán kính 45 m, `SplineSmoothingService` Catmull-Rom, `RiverDrawingEngine` Undo/Redo, `RiverExportManager` Hot-Reload GeoJSON).

### 3.4. Thiết kế kiểm thử, đo hiệu năng và quản lý rủi ro
- Kiểm tra kiểu (`npm run lint`), build (`npm run build`), bộ kiểm thử 21 phân hệ (`npm run test:all`), benchmark 5.000 mẫu DEM và độ trễ AI/HAND.
- An toàn & đạo đức: không khảo sát khi có lũ; xin quyền GPS tường minh (`Opt-in`, không lưu dữ liệu cá nhân); tuyên bố miễn trừ cảnh báo chính thức.

---

## CHƯƠNG 4. XÂY DỰNG VÀ TRIỂN KHAI CÁC PHÂN HỆ CHỨC NĂNG CỦA TRANG WEB

### 4.1. Tiến trình phát triển (theo lịch sử Git đến `59f1828`)
1. **26/10–06/11/2026:** Khởi tạo nền tảng web 3D, nén lưới DEM, dịch vụ cao độ, trạm thủy văn.
2. **09/11–18/11/2026:** Xây dựng bộ kiểm thử tự động, 25 Jupyter Notebooks kiểm kê dữ liệu, các kịch bản ngập đa mốc thời gian.
3. **21/11–26/11/2026:** Hoàn thiện *FVM River Editor Studio*, pipeline huấn luyện AI 1D (`ai_flood_forecast/`), mô phỏng "What-If" và thuật toán lan truyền ngập kết nối thủy lực.
4. **28/11–04/12/2026:** Bổ sung tra cứu điểm nhấp đúp, định vị GPS có xin phép (`Opt-in`), chuẩn hóa 65 ĐVHC tỉnh Khánh Hòa mới kèm giao thức `khanhhoa-dem://`, tái cấu trúc `MapViewport.tsx` gọn 154 dòng.
5. **04/12–06/12/2026:** Kiểm kê minh bạch dữ liệu AI, rà soát liêm chính khoa học, hoàn thiện nhật ký và báo cáo KHKT.

### 4.2. Sáu nhóm chức năng giao diện chính
1. **Sa bàn 3D WebGIS & Điều khiển góc nhìn:** Phóng đại địa hình ×1,0–×3,0, 3 chế độ nền không reload style, bóng đổ mặt trời thiên văn 6 pha (`HillshadeTerrainLayer`), `ElevationHUD`, `OpenMeteoLiveHUD`, `SmartSearchBar` nhận diện GPS đảo ngược.
2. **Giám sát Thủy văn, Hồ chứa & Mặt cắt:** `HydrologyDashboard` (32 trạm), `ReservoirDetailModal` (10 hồ chứa trọng yếu), `RiverCrossSectionModal` (Manning 1D), `InteractiveCrossSectionModal` (mặt cắt 3D đa tuyến xuất CSV/JSON).
3. **Mô phỏng Ngập 4D & Tái hiện Lũ lịch sử:** Thanh trượt thời gian 96 giờ (`WindyForecastTimelineBar` / `FutureTimelineBar`), `DynamicFloodForecastModal` (SCS-CN & SAR), tái hiện 48 giờ bão Damrey 2017 (`HistoricalReplayEngine`).
4. **Tra cứu Điểm & Bàn làm việc GeoAI:** Nhấp đúp mở `PointLocationInfoCard` (nhận diện 65 ĐVHC, cao độ, thời tiết, độ sâu ngập), `GeoAIWorkbenchModal` (duyệt cây quyết định & sinh mã GEE), `UserLocationInspectorCard` (quét ngập bán kính 1–3 km theo 8 hướng).
5. **Ứng phó Khẩn cấp & Báo cáo SitRep:** 20 điểm xung yếu, 11 điểm trú ẩn (31.300 người), 7 hành lang thoát hiểm, tự động xuất báo cáo tác chiến khổ A4 (`EmergencySitRepModal`).
6. **Xưởng Số hóa & Biên tập Sông suối (`RiverEditorStudioPage` / `Modal`):** Vẽ mới bắt đáy thung lũng DEM, sửa sông RiverATLAS có sẵn, công cụ tẩy xóa (`Eraser Tool`), khôi phục nguyên trạng và xuất/nhập GeoJSON nạp nóng vào bản đồ 3D.

---

## CHƯƠNG 5. KẾT QUẢ THỰC NGHIỆM, KIỂM THỬ VÀ THẢO LUẬN

### 5.1. Kết quả kiểm thử kỹ thuật và hiệu năng phần mềm
*Điều kiện đo đạc:* Ngày 06/12/2026, mã nguồn commit `59f1828`, CPU Intel Core Ultra 7 155U, RAM 31,3 GB, Node.js `v24.22.1`.

- `npm run lint` (`tsc --noEmit`): **0 lỗi**.
- `npm run build` (`tsc && vite build`): **Thành công trong 8,35 giây** (1.674 mô-đun; `index.js` 161,62 kB gzip, `vendor-react.js` 69,13 kB gzip, `vendor-maplibre.js` 284,34 kB gzip).
- `npm run test:all`: **21/21 phân hệ PASSED**, **0 lỗi**, **566 assertions**, tổng thời gian **6,72 giây** (trong đó truy vấn mạng Open-Meteo Live API ở phân hệ 17 chiếm 6,18 giây); kiểm tra toàn vẹn 11 tệp GeoJSON/JSON với **1.407 thực thể**.

| Chỉ tiêu đo đạc | Mục tiêu thiết kế | Kết quả đo thực tế | Đánh giá |
| :--- | :---: | :---: | :---: |
| Dung lượng tệp lưới Dual-DEM (`khanhhoa_ninhthuan_dem_grid.json`) | < 3,00 MB | 1.941.420 byte (~1,94 MB) | **ĐẠT** |
| Độ trễ truy vấn cao độ DEM (5.000 tọa độ ngẫu nhiên) | < 0,01 ms/lượt | **0,00054 ms/lượt** | **ĐẠT** |
| Sai số lượng tử hóa Terrain-RGB roundtrip | < 0,1 m | < 0,1 m | **ĐẠT** |
| Độ trễ duyệt cây quyết định GeoAI (thuần TypeScript) | < 50 ms/lượt | **0,020 ms/lượt** | **ĐẠT** |
| Độ trễ suy luận AI 1D đồng thời 12 trạm thủy văn | < 50 ms | **0,08 ms** | **ĐẠT** |
| Độ trễ nội suy độ sâu ngập HAND 2D | < 1,0 ms/điểm | **0,0110 ms/điểm** | **ĐẠT** |
| Độ trễ cập nhật mốc thời gian 4D (60 FPS) | < 0,1 ms/lượt | **0,0115 ms/lượt** | **ĐẠT** |
| Độ trễ đánh giá 20 điểm xung yếu (POI) | < 50 ms | **0,49 ms** | **ĐẠT** |
| Độ trễ quét vùng ngập lân cận người dùng (8 hướng, 1–3 km) | < 1,0 ms/lượt | **0,309 ms/lượt** | **ĐẠT** |

### 5.2. Kết quả đánh giá mô hình AI dự báo mực nước 1D trên 12 trạm thủy văn
Tổng hợp từ tệp đánh giá thực nghiệm `ai_flood_forecast/models/all_stations_evaluation_report.json` (75% huấn luyện / 25% kiểm thử):

| Tầm dự báo | NSE trung bình (Min – Max) | RMSE TB (m) | MAE TB (m) | Nhận định khoa học |
| :---: | :---: | :---: | :---: | :--- |
| **+1h** | **0,8311** (0,8183 – 0,8475) | 0,4819 | 0,1883 | **Tốt** – sai số đỉnh lũ nhỏ (Trạm Đồng Trăng: +0,01 m). |
| **+3h** | **0,5581** (0,5239 – 0,5876) | 0,7795 | 0,4521 | **Trung bình – Cần cải thiện** – đỉnh lũ bắt đầu hụt. |
| **+6h** | **0,2808** (0,2206 – 0,3304) | 0,9948 | 0,6682 | **Thấp** – tín hiệu tự tương quan mực nước giảm nhanh. |
| **+12h** | **0,0164** (−0,0388 – 0,0619) | 1,1639 | 0,8392 | **Kém** – tương đương dự báo theo giá trị trung bình. |
| **+24h** | **−0,1102** (−0,1499 – −0,0397) | 1,2372 | 0,9039 | **Không đạt** – thiếu lịch xả hồ & mưa QPF phân giải cao. |
| **+48h** | **−0,1240** (−0,1720 – −0,0896) | 1,2340 | 0,9039 | **Không đạt** – cần tích hợp dự báo mưa & mô hình thủy lực. |
| **+72h** | **−0,1250** (−0,1732 – −0,0561) | 1,2296 | 0,9051 | **Không đạt** – ngoài ngưỡng tin cậy hồi quy đơn lẻ. |

### 5.3. Thảo luận, đối chiếu giả thuyết và phân tích hạn chế
- **Giả thuyết 1 (Tích hợp & Hiệu năng):** Được xác nhận mạnh mẽ bởi kết quả 21/21 phân hệ PASSED và toàn bộ 9 chỉ tiêu hiệu năng vượt xa ngưỡng mục tiêu.
- **Giả thuyết 2 (Độ tin cậy dự báo):** Khớp với nhận định khoa học thận trọng — mô hình chỉ đạt độ tin cậy cao ở tầm ngắn (+1h) và suy giảm nhanh từ +6h trở đi; kết hợp với thực tế dữ liệu huấn luyện 1D dùng nguồn tổng hợp dự phòng và GeoAI dùng cây CART nội bộ, giả thuyết về độ chính xác dự báo nghiệp vụ **chưa được xác nhận**.
- **Bốn hạn chế chính cần ghi nhận:** (1) Bước lưới DEM ~247,4 m chưa mô tả được cống, kè, từng nhà dân; (2) SCS-CN và HAND 2D bỏ qua động lực dòng chảy không ổn định, triều – sóng và tiêu thoát nước đô thị; (3) So sánh vệ tinh SAR cần tính IoU giao–hợp hình học trực tiếp trên cặp bản đồ cùng thời điểm; (4) Chưa có khảo sát định lượng người dùng độc lập.

---

## CHƯƠNG 6. KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

### 6.1. Kết luận chính
Dự án đã xây dựng hoàn chỉnh nền tảng web **FVM 3D** đạt độ hoàn thiện kỹ thuật cao (Clean 3-Tier, 0 lỗi TypeScript, 21/21 phân hệ kiểm thử PASSED, truy vấn DEM 0,00054 ms), hội tụ 6 nhóm công cụ trực quan hóa, phân tích thủy văn, mô phỏng kịch bản ngập và biên tập sông suối cho tỉnh Khánh Hòa mới. Ở giai đoạn hiện tại, sản phẩm phù hợp cho **nghiên cứu, giáo dục và trình diễn khoa học**, không thay thế thông tin phòng chống thiên tai chính thức.

### 6.2. Hướng phát triển tiếp theo
1. Thu thập chuỗi quan trắc thực đo nhiều năm và lịch vận hành xả lũ hồ chứa từ cơ quan có thẩm quyền; chạy thực nghiệm học máy chuẩn tách tập không gian – thời gian và kiểm định IoU trực tiếp với ảnh Sentinel-1 SAR nhiều trận lũ.
2. Bổ sung DEM độ phân giải cao (LiDAR/UAV) tại các đô thị trọng điểm (Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang) và kết nối thư viện kịch bản thủy lực 1D–2D.
3. Hoàn thiện chế độ ngoại tuyến PWA / Service Worker cho điện thoại di động và triển khai khảo sát người dùng định lượng tại trường học, địa phương.

---

## TÀI LIỆU THAM KHẢO

1. NASA JPL, *NASADEM Merged DEM Global 1 arc second V001*, NASA LP DAAC, 2020. doi:10.5067/MEASURES/NASADEM/NASADEM_HGT.001.
2. U.S. Soil Conservation Service, *Urban Hydrology for Small Watersheds (TR-55)*, 2nd ed., USDA, 1986.
3. H. Butler et al., *The GeoJSON Format*, RFC 7946, 2016. doi:10.17487/RFC7946.
4. L. Breiman, *Random Forests*, Machine Learning, vol. 45, pp. 5–32, 2001. doi:10.1023/A:1010933404324.
5. K. J. Beven & M. J. Kirkby (1979), *Hydrological Sciences Bulletin*; A. D. Nobre et al. (2011), *Height Above the Nearest Drainage (HAND)*, Journal of Hydrology, vol. 404, pp. 13–29.
6. L. Hawker et al., *FABDEM: A 30 m global map of elevation with forests and buildings removed*, Environmental Research Letters, 17(2), 024016, 2022. doi:10.1088/1748-9326/ac4d4f.
7. GEBCO Compilation Group, *GEBCO Gridded Bathymetry Data*, 2026. https://www.gebco.net.
8. B. Lehner & G. Grill, *Global river hydrography and network routing (HydroSHEDS / RiverATLAS)*, Hydrological Processes, 27(15), 2013.
9. Open-Meteo, *Open-Source Weather Forecast and Historical Climate API*, 2026. https://open-meteo.com.
10. MapLibre Organization, *MapLibre GL JS v5.2*, 2025. https://maplibre.org.
11. Quốc hội & UBTVQH nước CHXHCN Việt Nam, *Nghị quyết 202/2025/QH15* và *Nghị quyết 1667/NQ-UBTVQH15* về sắp xếp đơn vị hành chính tỉnh Khánh Hòa, 2025.
