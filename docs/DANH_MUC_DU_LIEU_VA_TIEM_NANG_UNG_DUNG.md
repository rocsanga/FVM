# 📊 DANH MỤC DỮ LIỆU ĐẦU VÀO, CÔNG DỤNG HIỆN TẠI VÀ TIỀM NĂNG PHÁT TRIỂN HỆ THỐNG FVM
## HỆ THỐNG BẢN ĐỒ 3D THỦY VĂN, ĐỊA HÌNH VÀ MÔ PHỎNG NGẬP LỤT LIÊN TỈNH KHÁNH HÒA - NINH THUẬN

---

> **Tài liệu tham chiếu dự án:** `FVM - Khanh Hoa & Ninh Thuan 3D Hydrology & Flood Visualization Engine`  
> **Phạm vi không gian:** Toàn bộ lưu vực liên tỉnh Khánh Hòa - Ninh Thuận ($8.500+\text{ km}^2$, tọa độ $11.3^\circ\text{N} - 12.85^\circ\text{N}$, $108.5^\circ\text{E} - 109.7^\circ\text{E}$).  
> **Mục đích tài liệu:** Báo cáo tổng kiểm kê chi tiết toàn bộ dữ liệu đầu vào đang có trong hệ thống, cơ chế sử dụng thực tế trong mã nguồn, và phân tích các bài toán khoa học/ứng dụng thực tiễn có thể khai phá tiếp từ kho dữ liệu hiện tại.

---

```mermaid
flowchart TD
    subgraph INPUT["KHO DỮ LIỆU ĐẦU VÀO ĐA NGUỒN (DATA SOURCES)"]
        D1["Raster DEM & Bathymetry (NASADEM 30m, GEBCO)"]
        D2["Hình học Sông ngòi & Thủy lực (Strahler, HEC-RAS, Trắc diện)"]
        D3["Mạng lưới Quan trắc & Hồ chứa (Thủy văn, Đo mưa, Viễn trắc)"]
        D4["Viễn thám & Dự báo Toàn cầu (Sentinel-1 SAR, GloFAS)"]
        D5["Hạ tầng & Dân sinh (OSM Cầu đập, Điểm sơ tán an toàn)"]
    end

    subgraph CURRENT["ỨNG DỤNG HIỆN TẠI (CURRENT ENGINE)"]
        C1["3D Terrain & Hillshade (MapLibre WebGL)"]
        C2["Thủy văn 6 tầng đa lớp (Centerline, Banks, Water Mesh)"]
        C3["Biểu tượng nổi 3D & Thân neo (Elevated Symbols & Anchor Stems)"]
        C4["Trắc diện ngang sông & Công thức Manning Q=f(H)"]
        C5["Bản đồ rủi ro lũ & GeoAI Random Forest 500 cây"]
    end

    subgraph POTENTIAL["TIỀM NĂNG MỞ RỘNG (FUTURE HORIZONS)"]
        F1["Mô phỏng sóng lũ động thời gian thực (Dynamic Routing)"]
        F2["Mô phỏng vỡ đập dây chuyền (Cascading Dam Failure)"]
        F3["Định tuyến sơ tán tránh ngập thông minh (A* Multi-Criteria)"]
        F4["Dự báo mực nước sâu AI kết hợp LSTM / GloFAS"]
        F5["Đánh giá nguy cơ kép: Lũ sông + Triều cường nước dâng"]
    end

    INPUT --> CURRENT
    CURRENT -.-> POTENTIAL
```

---

## 🗂️ PHẦN I: TỔNG KIỂM KÊ TẤT CẢ DỮ LIỆU ĐẦU VÀO VÀ CƠ CHẾ SỬ DỤNG HIỆN TẠI

Hệ thống FVM hiện sở hữu **5 nhóm dữ liệu không gian và thuộc tính chuyên sâu**, được bố trí tại hai thư mục chính: `/data/` (nguồn gốc chuẩn hóa / xử lý GIS tiền kỳ) và `/public/data/` (nguồn phân phối trực tiếp cho Web Client). Dưới đây là chi tiết từng tệp dữ liệu, nguồn gốc và chức năng thực tế trong ứng dụng:

---

### 1. Nhóm Dữ Liệu Địa Hình Số (DEM) & Cao Độ Không Gian

#### 1.1. `data/output_be.tif` & `data/rasters_NASADEM.tar.gz`
- **Định dạng & Dung lượng:** Raster GeoTIFF 32-bit Float ($17.2\text{ MB}$) và tệp nén lưu trữ dữ liệu thô gốc ($16.8\text{ MB}$).
- **Nguồn dữ liệu:** Dữ liệu radar số độ cao **NASADEM 30m** từ Cơ quan Hàng không Vũ trụ Hoa Kỳ (NASA) và **OpenTopography** (Job ID: `rt1792845476415`), kết hợp bù khuyết từ **Copernicus DEM (GLO-30)**.
- **Phạm vi không gian:** Bao phủ trọn vẹn từ dãy Trường Sơn Nam (Khánh Vĩnh, Hòn Bà $1.578\text{m}$, đỉnh Vọng Phu $2.051\text{m}$) qua đồng bằng Nha Trang, Diên Khánh, Ninh Hòa đến vịnh Cam Ranh và toàn tỉnh Ninh Thuận.
- **Đang được sử dụng để làm gì:**
  - Là tệp gốc phục vụ quá trình biên tập gạch bản đồ địa hình dạng **Mapbox Terrain-RGB** (`elevation = -10000 + (R*65536 + G*256 + B)*0.1`).
  - Dùng để tính toán độ dốc (Slope), hướng dốc (Aspect), bóng địa hình (Hillshade), và chỉ số ẩm ướt địa hình (TWI) phục vụ huấn luyện mô hình GeoAI.

#### 1.2. `public/data/khanhhoa_ninhthuan_dem_grid.json` (và `data/khanhhoa_ninhthuan_dem_grid.json`)
- **Định dạng & Dung lượng:** JSON nén ma trận độ cao nhị phân Base64 (`Int16Array`), dung lượng $\approx 972\text{ KB}$.
- **Cấu trúc trường thuộc tính:**
  - `bounds`: Tọa độ biên giới hạn `west: 108.517`, `south: 11.299`, `east: 109.668`, `north: 12.850`.
  - `dimensions`: Số hàng, số cột và kích thước bước lưới trích xuất.
  - `stats`: `minElevation: -5m`, `maxElevation: 2051m`, `meanElevation: 284m`.
  - `landmarks`: Danh sách 16 đỉnh núi, đèo hiểm trở, cửa vịnh biển tiêu biểu kèm tọa độ và cao độ thực tế.
  - `elevationsBase64`: Chuỗi ký tự nén chứa toàn bộ mảng cao độ đã được nội suy.
- **Đang được sử dụng để làm gì:**
  - Được [`elevationService.ts`](file:///d:/projects/FVM/services/elevationService.ts) nạp thẳng vào bộ nhớ RAM khi ứng dụng khởi chạy.
  - Cung cấp hàm **truy vấn độ cao tức thời cực nhanh (< 0.01ms)** bằng thuật toán nội suy song tuyến tính (Bilinear Interpolation) khi người dùng di chuột trên bản đồ.
  - Cung cấp cao trình mặt đất tức thời phục vụ ghim gốc thân neo (`DynamicAnchorStemsLayer.tsx`).

#### 1.3. `public/data/hypsometric_elevation_bands.json`
- **Định dạng & Dung lượng:** GeoJSON Polygon ($13.8\text{ KB}$, 18 đa giác phân dải độ cao).
- **Cấu trúc trường thuộc tính:** `id`, `name`, `min_elev`, `max_elev`, `color` (phân bậc từ dải $<10\text{m}$, $10-50\text{m}$, qua các cấp đồi núi đến dải $>1800\text{m}$).
- **Đang được sử dụng để làm gì:**
  - Hiển thị bản đồ phân tầng cao độ trực quan (Hypsometric Tints) theo bảng màu quy chuẩn bản đồ học quốc tế, giúp người dùng phân biệt nhanh vùng rốn lũ trũng thấp ven biển với thung lũng thoát nước và vùng núi cao đón mưa.

---

### 2. Nhóm Dữ Liệu Hình Học Sông Ngòi 3D & Thủy Lực Lòng Dẫn

#### 2.1. `public/data/hydrology/khanhhoa_ninhthuan_rivers_strahler.geojson`
- **Định dạng & Dung lượng:** GeoJSON LineString 3D ($18.2\text{ KB}$, 18 nhánh sông chính).
- **Cấu trúc trường thuộc tính:**  
  `id`, `name`, `strahler` (Cấp 1 đến 7), `flow_accumulation`, `dis_av_cms` (lưu lượng trung bình $m^3/s$), `width_m`, `depth_m`, `bed_elevation_m`, `province`, `basin_name`, mảng tọa độ 3D `[lon, lat, elevation_m]`.
- **Đang được sử dụng để làm gì:**
  - Hiển thị **Tầng 2 (Layer 2 - River Centerline)** trong [`Hydro3DEngineLayers.tsx`](file:///d:/projects/FVM/src/components/Hydro3DEngineLayers.tsx) và [`StrahlerRiverNetworkLayer.tsx`](file:///d:/projects/FVM/src/components/StrahlerRiverNetworkLayer.tsx).
  - Kết hợp với thanh trượt [`StrahlerRiverControls.tsx`](file:///d:/projects/FVM/src/components/StrahlerRiverControls.tsx) cho phép người dùng lọc hiển thị sông theo cấp bậc (cấp 1-3 cho suối nhánh, cấp 4-5 cho sông phụ lưu, cấp 6-7 cho trục chính sông Cái Nha Trang và sông Dinh Phan Rang).
  - Đường nét được áp dụng hiệu ứng phát sáng (glow shader) và độ dày nét vẽ co giãn tự động theo cấp độ phân nhánh Strahler.

#### 2.2. `public/data/hydrology/khanhhoa_ninhthuan_river_banks.geojson`
- **Định dạng & Dung lượng:** GeoJSON LineString ($28.8\text{ KB}$, 30 đoạn đê/bờ kè).
- **Cấu trúc trường thuộc tính:**  
  `id`, `river_id`, `river_name`, `bank_side` (`left` hoặc `right`), `bank_side_vn`, `strahler`, `crest_elevation_m` (cao trình đỉnh đê), `dyke_type` (đê tự nhiên, kè bê tông kiên cố, đê đất), `protection_level`.
- **Đang được sử dụng để làm gì:**
  - Hiển thị **Tầng 3 (Layer 3 - River Bank)** trong [`Hydro3DEngineLayers.tsx`](file:///d:/projects/FVM/src/components/Hydro3DEngineLayers.tsx).
  - Vẽ hai viền bờ kè nổi sắc nét chạy song song với tim sông, giúp người vận hành nhận định trực quan ranh giới an toàn của lòng dẫn và các đoạn xung yếu dễ tràn bờ.

#### 2.3. `public/data/hydrology/khanhhoa_ninhthuan_water_surface_poly.geojson`
- **Định dạng & Dung lượng:** GeoJSON Polygon ($25.0\text{ KB}$, 19 thực thể mặt nước lớn).
- **Cấu trúc trường thuộc tính:**  
  `id`, `name`, `water_body_type` (`river_channel`, `reservoir_lake`, `estuary_bay`), `strahler`, `avg_width_m`, `mean_surface_ele_m`, `color_hex`, `opacity`.
- **Đang được sử dụng để làm gì:**
  - Hiển thị **Tầng 4 (Layer 4 - Water Surface Mesh)** trong [`Hydro3DEngineLayers.tsx`](file:///d:/projects/FVM/src/components/Hydro3DEngineLayers.tsx).
  - Render mặt phẳng nước thực tế tại các vùng hồ chứa lớn (Đá Bàn, Suối Dầu, Sông Sắt) và hạ lưu cửa biển, áp dụng màu sắc phản quang thủy văn trong suốt.

#### 2.4. `public/data/hydrology/khanhhoa_ninhthuan_river_bathymetry.json`
- **Định dạng & Dung lượng:** JSON dữ liệu đo đạc trắc ngang chuyên ngành ($7.0\text{ KB}$, 5 trạm trọng điểm).
- **Danh sách 5 trạm trắc diện:**
  1. **Cầu Vĩnh Phương** (Hạ du Sông Cái Nha Trang).
  2. **Cầu Dinh Ninh Hòa** (Sông Dinh Ninh Hòa).
  3. **Cầu Diên Khánh** (Trung du Sông Cái).
  4. **Đập dâng Nha Trinh** (Trung du Sông Dinh Phan Rang).
  5. **Cầu Đạo Long 1** (Hạ lưu Sông Dinh Phan Rang ra biển).
- **Cấu trúc trường thuộc tính:**
  - Thông số hình học: `river_width_m`, `bank_left_ele_m`, `bank_right_ele_m`, `bed_min_ele_m`, `bridge_clearance_m`.
  - Mảng điểm trắc ngang `points`: Danh sách tọa độ chi tiết `[khoảng cách x từ bờ trái, cao độ đáy z]`.
  - Mực nước kiểm soát `water_levels`: Mực nước kiệt mùa khô, mực nước thiết kế bình thường, các cấp báo động 1, 2, 3 và đỉnh lũ lịch sử.
  - Tham số thủy lực `hydraulic_params`: Hệ số nhám Manning $n = 0.032 - 0.035$, độ dốc đáy sông $S_0 = 0.0007 - 0.0012$.
- **Đang được sử dụng để làm gì:**
  - Hiển thị điểm trắc diện **Tầng 5 (Layer 5)** trên bản đồ 3D với biểu tượng trắc ngang.
  - Tích hợp trực tiếp vào hộp thoại [`RiverCrossSectionModal.tsx`](file:///d:/projects/FVM/src/components/RiverCrossSectionModal.tsx): Vẽ biểu đồ SVG mặt cắt đáy sông, vạch cao trình mực nước, khoảng trống thông thuyền tĩnh không cầu, và **tính toán tự động thông số thủy lực theo công thức Manning**:
    $$\text{Diện tích ướt } A\text{ }(m^2),\quad \text{Chu vi ướt } P\text{ }(m),\quad \text{Bán kính thủy lực } R = \frac{A}{P},\quad \text{Lưu lượng dòng chảy } Q = \frac{1}{n} A R^{2/3} S_0^{1/2}$$

#### 2.5. `public/data/hydrology/khanhhoa_ninhthuan_flood_depth_hecras.geojson`
- **Định dạng & Dung lượng:** GeoJSON MultiPolygon ($49.7\text{ KB}$, 21 vùng ngập phân cấp).
- **Cấu trúc trường thuộc tính:**  
  `id`, `zone_name`, `district`, `province`, `scenario` (`RP10`, `RP50`, `RP100`), `return_period_years`, `water_depth_min_m`, `water_depth_max_m`, `water_depth_mean_m`, `flood_hazard_level` (`low`, `moderate`, `high`, `extreme`), `color_code`, `opacity`.
- **Đang được sử dụng để làm gì:**
  - Hiển thị **Tầng 6 (Layer 6 - HEC-RAS Flood Depth)** trong [`Hydro3DEngineLayers.tsx`](file:///d:/projects/FVM/src/components/Hydro3DEngineLayers.tsx).
  - Cho phép người dùng chọn xem từng kịch bản chu kỳ lũ: **RP10** (lũ 10 năm), **RP50** (lũ 50 năm), **RP100** (đại hồng thủy 100 năm) hoặc hiển thị toàn bộ chồng lớp.
  - Khi nhấp chuột vào từng vùng ngập, hiển thị bảng popup tóm tắt độ sâu ngập trung bình, khuyến cáo ứng phó và cao trình an toàn cần di chuyển.

---

### 3. Nhóm Dữ Liệu Trạm Quan Trắc Khí Tượng, Thủy Văn & Hồ Chứa Nước

#### 3.1. `public/data/hydrology_stations_phase3.json`
- **Định dạng & Dung lượng:** GeoJSON FeatureCollection ($19.5\text{ KB}$, 32 thực thể quan trắc tổng hợp).
- **Phân loại trạm tích hợp bên trong:**
  - **9 trạm thủy văn chính:** Đồng Trăng, Ninh Hòa, Diên Khánh, Vĩnh Phương, Phan Rang, Tân Mỹ, Phước Hà, Sông Pha, Lâm Sơn.
  - **13 trạm đo mưa tự động:** Hòn Bà, Khánh Sơn, Khánh Vĩnh, Vạn Ninh, Cam Ranh, Ninh Sơn, Thuận Bắc, Bác Ái, Phan Rang,...
  - **8 hồ chứa thủy lợi lớn:** Hồ Đá Bàn ($81\text{ tr }m^3$), Hồ Suối Dầu ($33\text{ tr }m^3$), Hồ Hoa Sơn ($22\text{ tr }m^3$), Hồ Cam Ranh, Hồ Am Chúa, Hồ Sông Sắt ($69\text{ tr }m^3$), Hồ Sông Trâu, Hồ Tân Giang.
  - **2 nhà máy thủy điện điều tiết dòng chảy:** Thủy điện Ea Krông Rou, Thủy điện Đa Nhim - Sông Pha.
- **Cấu trúc thuộc tính quan trắc:**  
  `elevation_m`, `water_level_m`, `alert_level_1_m`, `alert_level_2_m`, `alert_level_3_m`, `historical_flood_max_m`, `flow_rate_m3s`, `trend` (`up`/`down`/`stable`), `alert_status` (`normal`, `alert1`, `alert2`, `alert3`), `spillway_open`, `capacity_current_pct`, `rainfall_1h_mm`, `rainfall_24h_mm`.
- **Đang được sử dụng để làm gì:**
  - Nguồn cấp dữ liệu cho [`ElevatedSymbolsLayer.tsx`](file:///d:/projects/FVM/src/components/ElevatedSymbolsLayer.tsx): Render các biểu tượng SVG chuyên biệt (trạm thủy văn, đám mây mưa, đập hồ chứa, nhà máy điện) lơ lửng ở cao độ $+55\text{m}$ đến $+80\text{m}$ trên nền địa hình 3D.
  - Nguồn cấp cho [`DynamicAnchorStemsLayer.tsx`](file:///d:/projects/FVM/src/components/DynamicAnchorStemsLayer.tsx) và [`SmartBadge3D.tsx`](file:///d:/projects/FVM/src/components/SmartBadge3D.tsx) để hiển thị nhãn số liệu nổi theo thời gian thực.
  - Được [`telemetryStreamService.ts`](file:///d:/projects/FVM/services/telemetryStreamService.ts) liên tục cập nhật theo chu kỳ giả lập biến động nước lũ thời gian thực.

#### 3.2. `public/data/hydrology_stations_unified.json` & `public/data/rain_stations_unified.json`
- **Định dạng:** JSON danh mục quan trắc chuyên biệt (tương ứng $8.3\text{ KB}$ và $7.7\text{ KB}$).
- **Đang được sử dụng để làm gì:**
  - Cung cấp dữ liệu nền tảng cho bảng thống kê phân tích số liệu tại [`HydrologyDashboard.tsx`](file:///d:/projects/FVM/src/components/HydrologyDashboard.tsx).
  - Phân loại nhanh các trạm mưa thượng nguồn có nguy cơ gây lũ quét để phát cảnh báo trước cho hạ du.

#### 3.3. `public/data/reservoirs_unified.json`
- **Định dạng & Dung lượng:** JSON thông số kỹ thuật đập hồ chứa ($12.6\text{ KB}$, 10 công trình).
- **Cấu trúc trường thuộc tính chi tiết:**  
  `capacity_total_m3`, `capacity_useful_m3`, `capacity_dead_m3`, `capacity_current_m3`, `capacity_current_pct`, `water_level_m`, `water_level_normal_m` (MNDBT), `water_level_flood_design_m` (MNLTK), `water_level_dead_m` (MNC), `inflow_m3s` ($Q_{về}$), `outflow_m3s` ($Q_{xả}$), `spillway_type`, `spillway_gates_total`, `spillway_gates_open`, `dam_height_m`, `dam_length_m`, `year_built`, `operator`.
- **Đang được sử dụng để làm gì:**
  - Truyền dữ liệu vào hộp thoại chi tiết hồ chứa [`ReservoirDetailModal.tsx`](file:///d:/projects/FVM/src/components/ReservoirDetailModal.tsx).
  - Tính toán trực quan thanh đo dung tích hữu ích, dung tích chết và hiển thị trạng thái xả lũ khẩn cấp khi $Q_{xả} > 150\text{ }m^3/s$ hoặc khi mực nước vượt cao trình lũ thiết kế.

---

### 4. Nhóm Dữ Liệu Vùng Ngập Lụt, Viễn Thám Vệ Tinh & Dự Báo Toàn Cầu

#### 4.1. `public/data/flood_zones_unified.json`
- **Định dạng & Dung lượng:** GeoJSON FeatureCollection ($11.6\text{ KB}$, 10 phân vùng rủi ro).
- **Cấu trúc trường thuộc tính:**  
  `id`, `name`, `return_period` (10yr, 50yr, 100yr), `probability_pct`, `depth_class`, `depth_range_m`, `inundated_area_km2`, `affected_population`, `basin`, `region`.
- **Đang được sử dụng để làm gì:**
  - Hiển thị trên [`FloodHazardLayer.tsx`](file:///d:/projects/FVM/src/components/FloodHazardLayer.tsx) kết hợp bộ lọc rủi ro [`FloodRiskControls.tsx`](file:///d:/projects/FVM/src/components/FloodRiskControls.tsx).
  - Dùng để thống kê số lượng nhân khẩu bị đe dọa trực tiếp trong modal báo cáo tác chiến tình hình khẩn cấp [`EmergencySitRepModal.tsx`](file:///d:/projects/FVM/src/components/EmergencySitRepModal.tsx).

#### 4.2. `public/data/hydro/sentinel1_flood_extent.json`
- **Định dạng & Dung lượng:** GeoJSON FeatureCollection ($4.8\text{ KB}$, 3 vùng ngập viễn thám).
- **Nguồn dữ liệu:** Dữ liệu vệ tinh radar khẩu độ tổng hợp **Sentinel-1 SAR (C-band)** với phân cực kép VV+VH, chụp trong các đợt mưa lũ lịch sử tại hạ du sông Cái và sông Dinh.
- **Cấu trúc trường thuộc tính:**  
  `zone_name`, `inundated_area_km2`, `inundated_area_ha`, `avg_water_depth_m`, `sensor: Sentinel-1 SAR`, `polarisation: VV/VH`.
- **Đang được sử dụng để làm gì:**
  - Đối chiếu kiểm chứng độc lập (Ground-truth validation) giữa vùng ngập thực tế mà vệ tinh chụp được qua mây bão với kết quả chạy mô hình toán HEC-RAS 2D.

#### 4.3. `public/data/hydro/glofas_forecast_timeline.json`
- **Định dạng & Dung lượng:** JSON chuỗi thời gian dự báo toàn cầu ($23.3\text{ KB}$, dự báo liên tục 10 ngày).
- **Nguồn dữ liệu:** Dịch vụ Quản lý Khẩn cấp Copernicus (**GloFAS - Global Flood Awareness System**).
- **Cấu trúc trường thuộc tính:**  
  `base_date`, `timeline`: 10 bước thời gian (Lead time Ngày +1 đến Ngày +10), mỗi bước lưu trữ: `alert_level`, `return_period_exceedance`, `predicted_discharge_m3s`, `spillway_emergency_active`, `total_predicted_inundated_km2`, và danh sách trạng thái chi tiết theo từng tiểu vùng hạ lưu.
- **Đang được sử dụng để làm gì:**
  - Cung cấp kịch bản dự báo sớm dòng chảy đỉnh lũ trước từ 3 đến 10 ngày cho toàn lưu vực để phục vụ tính năng kích hoạt kịch bản diễn tập phòng chống bão lũ trong ứng dụng.

#### 4.4. `public/data/hydro/gebco_bathymetry_zones.json`
- **Định dạng & Dung lượng:** GeoJSON FeatureCollection ($4.8\text{ KB}$, 5 vùng độ sâu thềm lục địa).
- **Nguồn dữ liệu:** Bản đồ số độ sâu đại dương toàn cầu **GEBCO 2023** (General Bathymetric Chart of the Oceans).
- **Cấu trúc trường thuộc tính:**  
  `depth_min_m`, `depth_mean_m`, `depth_mouth_m`, `tidal_range_m` (biên độ triều), `storm_surge_risk` (nguy cơ nước dâng bão), `flow_resistance`.
- **Đang được sử dụng để làm gì:**
  - Mô phỏng điều kiện biên thoát lũ tại 5 cửa biển chính (Vịnh Nha Trang, Đầm Nha Phu, Vịnh Cam Ranh, Cửa Phan Rang). Hỗ trợ xem xét yếu tố triều cường cản trở dòng chảy lũ thoát ra biển Đông.

#### 4.5. `public/data/hydro/hydrobasins_khanhhoa_ninhthuan.json` & `hydrorivers_khanhhoa_ninhthuan.json`
- **Định dạng:** GeoJSON trích xuất theo chuẩn quốc tế **HydroSHEDS / HydroBASINS** cấp Pfafstetter 8-12 ($6.8\text{ KB}$ và $8.4\text{ KB}$).
- **Cấu trúc thuộc tính:** `pfafstetter_level`, `area_km2`, `upstream_area_km2`, `tc_hours` (thời gian tập trung dòng chảy), `peak_flood_m3s`.
- **Đang được sử dụng để làm gì:**
  - Định hình ranh giới thủy văn tự nhiên cho 6 tiểu lưu vực (Thượng lưu Sông Cái, Hạ lưu Sông Cái, Sông Dinh Ninh Hòa, Thượng lưu Sông Dinh Phan Rang, Hạ du Sông Dinh Phan Rang, Vùng đệm ven biển Cam Ranh).

---

### 5. Nhóm Dữ Liệu Hạ Tầng Xung Yếu & Sơ Tán Khẩn Cấp

#### 5.1. `public/data/evacuation_points_unified.json`
- **Định dạng & Dung lượng:** GeoJSON Point ($12.4\text{ KB}$, 16 điểm sơ tán kiên cố).
- **Cấu trúc trường thuộc tính:**  
  `id`, `name`, `type` (`school`, `cultural_center`, `government_hq`, `stadium`), `capacity_people` (sức chứa từ 500 đến 3.500 người/điểm), `elevation_safe_m` (cao trình an toàn tuyệt đối so với mực nước lũ), `contact_phone`, `address`, `district`, `province`.
- **Đang được sử dụng để làm gì:**
  - Hiển thị trên lớp sơ tán cứu hộ [`EvacuationNetworkLayer.tsx`](file:///d:/projects/FVM/src/components/EvacuationNetworkLayer.tsx).
  - Ghim các điểm tập kết dân cư an toàn khi xảy ra sự cố ngập lụt hoặc xả tràn khẩn cấp, cung cấp thông tin liên hệ cho ban chỉ huy phòng chống thiên tai.

#### 5.2. `public/data/hydro/quickosm_infrastructure.json`
- **Định dạng & Dung lượng:** GeoJSON Point/Line ($6.5\text{ KB}$, 9 công trình cầu đập giao thông xung yếu).
- **Nguồn dữ liệu:** Trích xuất từ OpenStreetMap thông qua công cụ Overpass API / QuickOSM.
- **Cấu trúc trường thuộc tính:**  
  `structure_type` (`railway_bridge`, `highway_bridge`, `weir_dam`), `river`, `deck_elevation_m` (cao trình mặt cầu), `clearance_height_m` (khoảng tĩnh không dạ cầu), `flood_risk_level`, `capacity_note`.
- **Đang được sử dụng để làm gì:**
  - Giám sát các điểm nghẽn thủy lực (hydraulic choke points). Khi mực nước dâng cao hơn khoảng tĩnh không dạ cầu, hệ thống sẽ xác định đây là điểm cản trở thoát lũ và có nguy cơ ngập tuyến giao thông huyết mạch (như Quốc lộ 1A hoặc Đường sắt Bắc - Nam).

#### 5.3. `public/data/hydro/river_corridors_3d.json`
- **Định dạng:** JSON hành lang thoát lũ 3 chiều ($4.4\text{ KB}$).
- **Đang được sử dụng để làm gì:**
  - Định nghĩa không gian hành lang an toàn thoát lũ dọc theo các dải trũng thấp, phục vụ kiểm soát không gian xây dựng ven sông.

---

### 6. Mô Hình Trí Tuệ Nhân Tạo & Dữ Liệu Học Máy (GeoAI Workbench)
- **Tập tin hiện thực:** [`services/geoaiUnifiedService.ts`](file:///d:/projects/FVM/services/geoaiUnifiedService.ts) & [`src/components/GeoAIWorkbenchModal.tsx`](file:///d:/projects/FVM/src/components/GeoAIWorkbenchModal.tsx).
- **Thuật toán & Trọng số đặc trưng:**
  - Mô hình học máy Random Forest gồm **500 cây quyết định** được xây dựng trên dữ liệu lũ lịch sử tổng hợp các năm 2010, 2016, 2017, 2020, 2022.
  - Sử dụng 5 thuộc tính đầu vào chuẩn hóa từ các tập dữ liệu trên:
    1. **Cao độ địa hình (Elevation từ DEM):** Trọng số đóng góp $28\%$.
    2. **Độ dốc bề mặt (Slope Gradient):** Trọng số đóng góp $22\%$.
    3. **Khoảng cách đến lòng dẫn sông (River Proximity):** Trọng số đóng góp $20\%$.
    4. **Chỉ số ẩm ướt địa hình (TWI - Topographic Wetness Index):** Trọng số đóng góp $16\%$.
    5. **Lượng mưa vệ tinh tích lũy 24h (CHIRPS / GPM IMERG):** Trọng số đóng góp $14\%$.
- **Đang được sử dụng để làm gì:**
  - Tính toán ngay lập tức xác suất ngập lụt ($0 - 100\%$) và phân cấp rủi ro (`low`, `moderate`, `high`, `very_high`) cho bất kỳ tọa độ địa lý nào mà người dùng chỉ định.
  - Tự động sinh mã nguồn kịch bản **Google Earth Engine (GEE JavaScript Script)** để người dùng xuất file sang nền tảng đám mây phân tích chuyên sâu.

---

## 🚀 PHẦN II: NHỮNG GÌ DỮ LIỆU HIỆN CÓ CÓ THỂ LÀM ĐƯỢC (TIỀM NĂNG MỞ RỘNG)

Với sự hội tụ đầy đủ của **DEM độ phân giải cao**, **trắc diện ngang lòng sông chi tiết**, **mạng sông phân cấp Strahler**, **chuỗi quan trắc viễn trắc theo thời gian**, **dự báo toàn cầu GloFAS**, **viễn thám radar Sentinel-1** và **danh mục điểm sơ tán an toàn**, hệ thống hoàn toàn có thể hiện thực hóa các bài toán tính năng vượt trội mà **không cần phải mua thêm hoặc thu thập thêm dữ liệu mới**:

```mermaid
mindmap
  root((KHO DỮ LIỆU HIỆN CÓ))
    Mô Phỏng Thủy Lực Động
      Mô phỏng sóng lũ lan truyền theo thời gian
      Mô phỏng kịch bản vỡ đập dây chuyền
      Tính toán thời gian nước rút và bồi lắng
    Cảnh Báo Thông Minh & AI
      Dự báo mực nước bằng LSTM Deep Learning
      Bản đồ nguy cơ sạt lở bờ sông và sườn dốc
      Phân tích lũ kép: Sông + Triều cường + Nước dâng
    Ứng Phó Khẩn Cấp & Cứu Hộ
      Định tuyến sơ tán tránh ngập thời gian thực
      Tối ưu hóa phân bổ dân cư vào điểm sơ tán
      Tự động tạo bản tin SitRep & phát lệnh cảnh báo
    Tích Hợp Dịch Vụ Dữ Liệu
      Tự động hóa pipeline cập nhật Sentinel-1 SAR
      Cổng chia sẻ dữ liệu OGC WMS WFS cho Sở ngành
```

---

### 1. Mô Phỏng Động Học Thủy Lực & Lan Truyền Lũ Theo Thời Gian (Dynamic Flood Wave Propagation)

*Hiện tại hệ thống đang hiển thị các kịch bản ngập ở trạng thái tĩnh (Static Hazard Map: RP10, RP50, RP100).*  
**Dữ liệu hiện có có thể làm được:**

1. **Mô phỏng tiến trình ngập lụt từng giờ (Hour-by-hour Flood Inundation Animation):**
   - **Cách làm:** Kết hợp lưu lượng dòng chảy dự báo từ `glofas_forecast_timeline.json` (hoặc chuỗi xả lũ từ `reservoirs_unified.json`), công thức thủy lực Manning tại 5 trạm trắc diện `khanhhoa_ninhthuan_river_bathymetry.json` và lưới cao độ `khanhhoa_ninhthuan_dem_grid.json`.
   - **Kết quả:** Thanh trượt thời gian (Time-slider 0h - 72h) cho thấy trực quan dòng nước tràn qua bờ sông tại vị trí nào trước, tốc độ ngập lan tỏa qua từng thôn xã theo từng giờ, thay vì chỉ xem một bản đồ ngập cố định.

2. **Mô phỏng kịch bản vỡ đập hoặc xả lũ khẩn cấp liên hồ chứa (Cascading Dam Failure / Coordinated Spillway Release):**
   - **Cách làm:** Tận dụng dữ liệu dung tích toàn bộ ($81\text{ tr }m^3$ Đá Bàn, $33\text{ tr }m^3$ Suối Dầu, $69\text{ tr }m^3$ Sông Sắt) và cao trình đập trong `reservoirs_unified.json`.
   - **Kết quả:** Tính toán lưu lượng sóng xung kích (Dam-break Flood Wave) khi vỡ đập hoặc khi tất cả các cửa xả tràn mở $100\%$ đồng thời; tính toán chính xác sau bao nhiêu phút thì đỉnh sóng lũ ập đến TP. Nha Trang, TT. Diên Khánh hoặc TP. Phan Rang.

3. **Tính toán thời gian nước rút (Flood Recession Time):**
   - Dựa vào độ dốc địa hình và dữ liệu thềm lục địa `gebco_bathymetry_zones.json`, mô phỏng tốc độ tiêu thoát lũ ra biển khi triều kiệt, dự báo thời điểm nước rút an toàn để người dân trở về nhà.

---

### 2. Nâng Cấp Trí Tuệ Nhân Tạo & Dự Báo Sớm Toàn Diện (AI Early Warning Extensions)

*Hiện tại mô hình GeoAI Random Forest dự báo tĩnh theo tọa độ đơn lẻ.*  
**Dữ liệu hiện có có thể làm được:**

1. **Dự báo chuỗi thời gian mực nước sông trước 6h - 24h bằng Deep Learning (LSTM / GRU):**
   - **Cách làm:** Kết hợp dữ liệu lượng mưa tích lũy 1h, 3h, 24h của 13 trạm đo mưa (`rain_stations_unified.json`) ở vùng thượng nguồn (Khánh Sơn, Khánh Vĩnh, Bác Ái), thời gian tập trung dòng chảy $T_c$ trong `hydrobasins_khanhhoa_ninhthuan.json` và mực nước hiện tại tại trạm thủy văn.
   - **Kết quả:** Biểu đồ dự báo trước mực nước sông Cái tại trạm Đồng Trăng hoặc sông Dinh tại Ninh Hòa sẽ đạt đỉnh lũ lúc mấy giờ, có vượt báo động 3 hay không với độ chính xác cao.

2. **Bản đồ chỉ số nhạy cảm sạt lở đất sườn dốc và xói lở bờ sông (Landslide & Bank Erosion Susceptibility Map):**
   - **Cách làm:** Lưới DEM `khanhhoa_ninhthuan_dem_grid.json` cho phép tính toán độ dốc (Slope), độ cong mặt sườn (Curvature) và chỉ số Stream Power Index ($SPI = A_s \times \tan\beta$). Kết hợp với 30 đoạn đê kè `khanhhoa_ninhthuan_river_banks.geojson`.
   - **Kết quả:** Phát hiện tự động các cung trượt nguy hiểm dọc Quốc lộ 27C (đèo Khánh Lê nối Nha Trang - Đà Lạt) và các đoạn bờ sông bị xói lở chân kè trong mùa mưa lũ.

3. **Phân tích nguy cơ ngập lụt kép (Compound Coastal-River Flooding):**
   - **Cách làm:** Kết hợp lưu lượng lũ từ thượng nguồn sông Cái đổ về với dữ liệu dao động thủy triều và nước dâng do bão trong `gebco_bathymetry_zones.json`.
   - **Kết quả:** Cảnh báo các khu vực ngập sâu nghiêm trọng do hiện tượng "nước sông không thoát được ra biển vì gặp triều cường dâng cao".

---

### 3. Tác Chiến Ứng Phó Khẩn Cấp & Định Tuyến Cứu Hộ Thông Minh (Tactical Disaster Response)

*Hiện tại các điểm sơ tán và vùng ngập chỉ được hiển thị ở dạng vị trí phân tán.*  
**Dữ liệu hiện có có thể làm được:**

1. **Thuật toán định tuyến sơ tán tránh ngập thời gian thực (Dynamic Evacuation Routing with Dijkstra / A*):**
   - **Cách làm:** Tích hợp mạng lưới đường bộ, các điểm xung yếu cầu cống `quickosm_infrastructure.json`, các vùng ngập lụt HEC-RAS theo kịch bản và 16 điểm sơ tán `evacuation_points_unified.json`.
   - **Kết quả:** Khi người dùng chọn một khu dân cư ngập lụt, hệ thống tự động tìm và vẽ tuyến đường ngắn nhất **chỉ đi qua các cung đường cao ráo, tuyệt đối tránh các cầu có tĩnh không bị ngập hoặc các đoạn đường có độ sâu $> 0.3\text{m}$**.

2. **Bài toán tối ưu hóa phân bổ dân cư sơ tán (Optimal Evacuation Load Balancing):**
   - **Cách làm:** Dựa vào thuộc tính số dân bị ảnh hưởng trong `flood_zones_unified.json` và sức chứa tối đa của từng điểm sơ tán trong `evacuation_points_unified.json`.
   - **Kết quả:** Tự động điều phối dân cư từng thôn/xã về đúng điểm sơ tán gần nhất mà không làm quá tải cơ sở vật chất (tránh trường hợp một trường học bị quá tải 300% trong khi nhà văn hóa bên cạnh còn trống chỗ).

3. **Tự động xuất bản tin chỉ huy tác chiến khẩn cấp (Automated Tactical SitRep Generation):**
   - **Cách làm:** Tổng hợp dữ liệu từ luồng viễn trắc `telemetryStreamService.ts`, xác định số trạm vượt BĐ3, hồ xả lũ và vùng ngập.
   - **Kết quả:** Xuất tự động bản tin báo cáo tình hình khẩn cấp (dưới dạng PDF / Word hoặc bản tin SMS cảnh báo) phục vụ Ban Chỉ huy Phòng chống thiên tai & Tìm kiếm cứu nạn tỉnh Khánh Hòa và Ninh Thuận.

---

### 4. Tự Động Hóa Dữ Liệu & Nền Tảng Dịch Vụ Mở (Data Automation & Open Services)

1. **Pipeline tự động phát hiện vết ngập bằng vệ tinh Sentinel-1 SAR định kỳ:**
   - Sử dụng script có sẵn `scripts/sentinel1_flood_detection.js` để kết nối API Google Earth Engine hoặc Copernicus Open Access Hub. Cứ sau mỗi chu kỳ vệ tinh bay qua (mỗi 6-12 ngày), hệ thống tự động trích xuất ảnh radar và tạo lớp ngập mới cập nhật vào Web 3D.
2. **Cung cấp API dịch vụ địa không gian mở (OGC Compliant API):**
   - Đóng gói dữ liệu thành các dịch vụ WMS (Web Map Service), WFS (Web Feature Service) và GeoJSON Vector Tiles để các cơ quan sở ngành khác (Sở NN&PTNT, Sở GTVT, Sở TN&MT) có thể nhúng trực tiếp dữ liệu thủy văn 3D vào hệ thống điều hành đô thị thông minh (IOC) của tỉnh.

---

## 📋 PHẦN III: BẢNG TỔNG HỢP MA TRẬN DỮ LIỆU ĐẦU VÀO VÀ ĐỀ XUẤT NÂNG CẤP

| TT | Tên Tệp Dữ Liệu | Thư Mục | Định Dạng | Nguồn Gốc | Chức Năng Đang Dùng | Tiềm Năng Mở Rộng Trọng Tâm |
| :---: | :--- | :--- | :---: | :--- | :--- | :--- |
| **1** | `output_be.tif` | `data/` | GeoTIFF 32-bit | NASADEM / Copernicus | Nguồn tạo Terrain-RGB | Sinh bản đồ độ dốc, hướng dòng chảy & TWI chuẩn |
| **2** | `khanhhoa_ninhthuan_dem_grid.json` | `public/data/` | JSON (Base64) | Nội suy từ DEM | Tra cứu cao độ chuột tức thời (<0.01ms) | Ma trận chi phí độ cao (Cost surface) cho thuật toán tìm đường |
| **3** | `hypsometric_elevation_bands.json` | `public/data/` | GeoJSON Polygon | Phân tầng cao độ | Hiển thị 18 dải màu địa hình | Lọc vùng trũng có nguy cơ úng ngập tự nhiên |
| **4** | `khanhhoa_ninhthuan_rivers_strahler.geojson` | `public/data/hydrology/` | GeoJSON LineString 3D | Phân tích DEM + GRASS GIS | Hiển thị tim sông 3D & lọc bậc Strahler 1-7 | Mô hình hóa lan truyền sóng lũ dọc theo chiều dài sông |
| **5** | `khanhhoa_ninhthuan_river_banks.geojson` | `public/data/hydrology/` | GeoJSON LineString | Thiết kế GIS đê kè | Hiển thị viền bờ sông & đê bao 3D | Đánh giá nguy cơ tràn đê và vị trí xung yếu cần gia cố |
| **6** | `khanhhoa_ninhthuan_water_surface_poly.geojson` | `public/data/hydrology/` | GeoJSON Polygon | Vệ tinh Sentinel-2 MNDWI | Render mặt nước PBR thủy văn | Mô phỏng biến động dâng cao mặt thoáng nước theo giờ |
| **7** | `khanhhoa_ninhthuan_river_bathymetry.json` | `public/data/hydrology/` | JSON Thủy lực | Đo đạc trắc diện thực tế | Vẽ mặt cắt ngang sông & tính công thức Manning | Xây dựng đường cong quan hệ $Q=f(H)$ tự động theo thời gian thực |
| **8** | `khanhhoa_ninhthuan_flood_depth_hecras.geojson` | `public/data/hydrology/` | GeoJSON MultiPoly | Mô phỏng HEC-RAS 2D | Hiển thị độ sâu ngập RP10, RP50, RP100 | Làm rào cản động (Obstacles) cho thuật toán định tuyến cứu nạn |
| **9** | `hydrology_stations_phase3.json` | `public/data/` | GeoJSON FeatureColl | Quan trắc thủy văn liên tỉnh | Biểu tượng nổi 3D, thân neo & smart badge | Dự báo mực nước trước 24h bằng mô hình AI LSTM |
| **10** | `reservoirs_unified.json` | `public/data/` | JSON | Hồ chứa thủy lợi/thủy điện | Modal chi tiết hồ & cảnh báo xả lũ | Mô phỏng kịch bản xả lũ phối hợp liên hồ chứa |
| **11** | `flood_zones_unified.json` | `public/data/` | GeoJSON Polygon | Đánh giá nguy cơ thiên tai | Phân tích rủi ro & báo cáo số dân ảnh hưởng | Tự động phân bổ cứu trợ và nhu yếu phẩm theo số dân |
| **12** | `evacuation_points_unified.json` | `public/data/` | GeoJSON Point | Dữ liệu phòng chống thiên tai | Hiển thị 16 điểm sơ tán & bán kính an toàn | Tối ưu hóa phân luồng di dân tránh quá tải điểm sơ tán |
| **13** | `sentinel1_flood_extent.json` | `public/data/hydro/` | GeoJSON FeatureColl | Vệ tinh radar Sentinel-1 SAR | Đối chiếu kiểm chứng vết ngập thực tế | Pipeline tự động hóa cập nhật vết lũ vệ tinh sau mỗi cơn bão |
| **14** | `glofas_forecast_timeline.json` | `public/data/hydro/` | JSON Chuỗi thời gian | Copernicus GloFAS | Kịch bản dự báo sớm dòng chảy 10 ngày | Kích hoạt chu trình cảnh báo sớm tự động trước 3 - 5 ngày |
| **15** | `gebco_bathymetry_zones.json` | `public/data/hydro/` | GeoJSON FeatureColl | Thềm lục địa GEBCO 2023 | Đánh giá thoát lũ vùng cửa biển | Mô phỏng ngập lụt kép: Lũ sông kết hợp triều cường & bão |
| **16** | `quickosm_infrastructure.json` | `public/data/hydro/` | GeoJSON Point/Line | OpenStreetMap | Giám sát điểm nghẽn tĩnh không cầu cống | Đóng ngắt cung đường giao thông bị ngập trên bản đồ cứu nạn |

---

## 🎯 KẾT LUẬN & KIẾN NGHỊ THỰC HIỆN

1. **Tính hoàn chỉnh của kho dữ liệu:** Dự án FVM hiện đang sở hữu một cấu trúc dữ liệu không gian thủy văn - địa hình **rất hoàn chỉnh và chuẩn hóa**, kết hợp hài hòa giữa dữ liệu viễn thám độ phân giải cao toàn cầu (NASA, Copernicus, GEBCO) với dữ liệu quan trắc viễn trắc và công trình địa phương tại Khánh Hòa - Ninh Thuận.
2. **Hướng đi ưu tiên tiếp theo:**
   - **Ưu tiên 1 (Ứng phó tác chiến):** Xây dựng tính năng **Tìm kiếm tuyến đường sơ tán an toàn vượt lũ (Safe Evacuation Path)** kết nối từ khu dân cư ngập lụt tới 16 điểm sơ tán an toàn, dựa trên dữ liệu `evacuation_points_unified.json` và `khanhhoa_ninhthuan_flood_depth_hecras.geojson`.
   - **Ưu tiên 2 (Mô phỏng động):** Tích hợp chuỗi dự báo 10 ngày từ `glofas_forecast_timeline.json` vào thanh trượt thời gian để mô phỏng diễn tiến lũ dâng và rút.
   - **Ưu tiên 3 (Dự báo nâng cao):** Nâng cấp mô hình GeoAI từ phân loại tĩnh sang dự báo chuỗi thời gian mực nước sông sử dụng dữ liệu trắc diện và trạm đo mưa.

