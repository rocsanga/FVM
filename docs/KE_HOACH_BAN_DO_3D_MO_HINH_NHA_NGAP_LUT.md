# KẾ HOẠCH XÂY DỰNG TÍNH NĂNG ĐỘC LẬP: BẢN ĐỒ 3D MÔ HÌNH NHÀ CỬA & MỰC NƯỚC NGẬP DÂN SINH (FVM URBAN FLOOD 3D)

> **Dự án**: FVM 3D — Hệ Thống Bản Đồ 3D Thủy Văn, Địa Hình & Mô Phỏng Ngập Lụt Tỉnh Khánh Hòa  
> **Tên phân hệ mới**: **Nhà 3D Ngập Lụt (`Urban Flood 3D` / `Mô Hình Nhà 3D`)**  
> **Phân loại kiến trúc**: **Tính năng phụ trợ độc lập (Standalone Sub-Application)** — tách biệt hoàn toàn với tính năng chính của dự án, cơ chế bật/tắt tương tự **River Studio**  
> **Đối tượng mục tiêu**: Người dân, hộ gia đình, ban chỉ huy phòng chống thiên tai cấp xã/phường  
> **Trạng thái**: Đã hoàn tất 100% toàn bộ 6 giai đoạn (8 khu vực đô thị sẵn sàng, **169.068 công trình 3D** hợp nhất OSM + Microsoft Global ML Buildings 2026 + FABDEM 30m, đạt chuẩn kiểm thử `lint`, `test:ui`, `test:all`, `build`)

---

## 1. Xác Định Rõ Phạm Vi: Sự Khác Biệt Với Tính Năng Chính Của Dự Án

Để tránh nhầm lẫn về mục tiêu sản phẩm cũng như tránh làm nặng hiệu năng WebGL của bản đồ địa hình chính, tài liệu này **phân định rạch ròi** giữa **Hệ thống chính (`Bản Đồ 3D`)** và **Tính năng mới (`Nhà 3D Ngập Lụt`)**:

| Tiêu chí | Tính Năng Chính (`Bản Đồ 3D` — `TerrainMapEngine`) | Tính Năng Mới Độc Lập (`Nhà 3D Ngập Lụt` — `UrbanBuildingFloodPage`) |
| :--- | :--- | :--- |
| **Mục tiêu cốt lõi** | Mô phỏng thủy văn – địa hình **cấp tỉnh & lưu vực** (8.500+ km²), phân tích dòng chảy, hồ chứa, GeoAI, kịch bản khí tượng thủy văn. | Trực quan hóa **cận cảnh quy mô khu dân cư & từng ngôi nhà** để người dân nhìn rõ **nước dâng đến đâu** (mặt đường, đầu gối, tầng 1, tầng 2, mái nhà). |
| **Tỷ lệ hiển thị (Scale)** | Tỷ lệ vùng (`zoom 8 – 14`), lưới địa hình DEM `~92 m – 123 m`, hệ thống sông 6 tầng, 10 hồ chứa, 32 trạm đo. | Tỷ lệ đô thị chi tiết (`zoom 15.5 – 19`), hiển thị **khối 3D các tòa nhà, nhà cửa, trường học, bệnh viện** kèm chiều cao & số tầng. |
| **Phạm vi nạp dữ liệu** | Nạp toàn tỉnh ngay khi khởi động (`khanhhoa_ninhthuan_dem_grid.json`, `fvm_hydro_raster_90m.bin.gz`). | **Chọn khu vực nào mới tải khu vực đó (On-Demand per Zone)**: Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang, Cam Ranh, Vạn Ninh, Cam Lâm... |
| **Cách kích hoạt** | Tab mặc định khi mở ứng dụng (`activeTab === 'map3d'`). | Nút tab riêng trên thanh Header **giống hệt nút `River Studio`** (`activeTab === 'urban_flood_3d'`). |
| **Mức độ độc lập kỹ thuật** | Chạy `MapLibre` WebGL chính, luôn được giữ trong DOM. | Chạy **instance `MapLibre` riêng biệt**, `React.lazy` tải lười, **unmount hoàn toàn khi đóng** để trả 100% RAM/GPU cho bản đồ chính. |
| **Tương tác dữ liệu** | Nguồn chân lý (Single Source of Truth) cho DEM, thủy lực, cảnh báo ML-3. | **Chỉ đọc (Read-only)** cao độ DEM, dữ liệu ngập nền & điểm sơ tán từ lõi dự án; **không sửa đổi hay ghi đè** trạng thái bản đồ chính. |

> [!IMPORTANT]
> **Nguyên tắc cách ly bắt buộc**:
> 1. Không gắn hàng chục nghìn đa giác nhà 3D (`fill-extrusion`) vào [TerrainMapEngine.tsx](file:///d:/projects/FVM/src/components/TerrainMapEngine.tsx).
> 2. Không làm phình kích thước bundle khởi động ban đầu (`lazy(() => import(...))`) và không chỉnh sửa hay làm tăng dung lượng `public/data/khanhhoa_ninhthuan_dem_grid.json` (bắt buộc giữ `< 3.0 MB` theo [AGENTS.md](file:///d:/projects/FVM/AGENTS.md)).
> 3. Không thay đổi hành vi của 21 phân hệ kiểm thử hiện có trong [test_all_features.ts](file:///d:/projects/FVM/scripts/test_all_features.ts).

---

## 2. Cơ Chế Bật Tính Năng (Giống River Studio) & Luồng Chọn Khu Vực

### 2.1. Điểm vào trên thanh điều hướng (Header Navigation)
Tương tự cách **River Studio** được tích hợp trong [App.tsx](file:///d:/projects/FVM/src/App.tsx) và [useAppStore.ts](file:///d:/projects/FVM/src/store/useAppStore.ts):
- Mở rộng kiểu `AppNavigationTab`:
  ```ts
  export type AppNavigationTab = 'map3d' | 'hydrology' | 'river_studio' | 'urban_flood_3d';
  ```
- Trên thanh `<header>` (`<nav role="tablist">`), thêm nút thứ 4 đặt ngay sau **River Studio**:
  - Icon: `Building2` (từ `lucide-react`).
  - Nhãn hiển thị: `Nhà 3D` (mobile) / `Nhà 3D Ngập Lụt` (desktop).
  - Phong cách nhận diện riêng biệt (ví dụ gradient `amber-500` → `orange-600` hoặc `teal-500` → `emerald-600`) để người dùng phân biệt ngay đây là công cụ trực quan dân sinh riêng biệt.
- Khi bấm mở, render khung toàn màn hình `UrbanBuildingFloodPage` kèm nút **`← Trở Về Bản Đồ 3D`** và nhãn **`Tính Năng Độc Lập • Xem Mực Nước Theo Nhà`** giống cấu trúc header của [RiverEditorStudioPage.tsx](file:///d:/projects/FVM/src/components/RiverEditorStudioPage.tsx).

### 2.2. Luồng trải nghiệm người dùng (User Flow)

```mermaid
flowchart TD
    START["Người dùng đang ở Bản Đồ 3D chính"] --> CLICK["Nhấn nút 'Nhà 3D Ngập Lụt' trên Header (giống River Studio)"]
    CLICK --> HUB["Màn Hình Chọn Khu Vực (Urban Zone Selector Hub)"]
    HUB -->|"Chọn khu vực (Nha Trang / Diên Khánh / Ninh Hòa / Phan Rang / ...)"| LOAD["Tải dữ liệu tòa nhà 3D riêng của khu vực + Cache IndexedDB"]
    HUB -->|"Bấm 'Chọn khu vực gần tôi'"| GPS["Xác định khu vực gần GPS nhất"] --> LOAD
    LOAD --> VIEW3D["Bản đồ 3D Cận Cảnh (pitch 62°, zoom 16.5): Khối Nhà 3D + Mặt Nước Dâng"]
    VIEW3D --> SLIDER["Kéo Thanh Mực Nước (0m → 6m) hoặc Chọn Kịch Bản (BĐ I/II/III, Lũ 2017/2025)"]
    VIEW3D --> HOUSE["Nhấp vào 1 ngôi nhà / Tìm địa chỉ"] --> CARD["Thẻ Kiểm Tra Ngập Theo Nhà (Độ sâu, Ngập tới tầng mấy, Chỉnh nền nhà thực tế)"]
    VIEW3D --> SWITCH["Đổi nhanh sang khu vực khác trên Header"] --> LOAD
    VIEW3D --> BACK["Nhấn 'Trở Về Bản Đồ 3D' (Giải phóng WebGL)"] --> START
```

### 2.3. Danh sách các khu vực (Zones) cho người dân lựa chọn

Danh mục khu vực được căn chỉnh theo địa giới 65 ĐVHC cấp xã của tỉnh Khánh Hòa (bao gồm cả khu vực Phan Rang – Ninh Thuận cũ đang có trong [khanhhoa_districts.geojson](file:///d:/projects/FVM/public/data/khanhhoa_districts.geojson) và [MapQuickNavBar.tsx](file:///d:/projects/FVM/src/components/map-engine/MapQuickNavBar.tsx)):

| Mã Zone (`zoneId`) | Tên Khu Vực Hiển Thị | Phạm Vi Trọng Tâm (Phường / Xã / Vùng Ngập) | Tọa Độ Tâm (`[lon, lat]`) | Ưu Tiên Triển Khai |
| :--- | :--- | :--- | :---: | :---: |
| `nha_trang` | **Nha Trang** | Phường Nha Trang, Tây Nha Trang, Bắc & Nam Nha Trang (hạ lưu Sông Cái, Sông Quán Trường, Vĩnh Ngọc, Vĩnh Thái, Vĩnh Điềm Trung) | `[109.1850, 12.2420]` | **Giai đoạn 1 (MVP)** |
| `dien_khanh` | **Diên Khánh** | Khu vực Thị trấn Diên Khánh & vùng ven Sông Cái (vùng rốn ngập sâu lịch sử) | `[109.0944, 12.2611]` | **Giai đoạn 1 (MVP)** |
| `ninh_hoa` | **Ninh Hòa** | Phường Ninh Hòa, Hòa Thắng, Đông Ninh Hòa (hạ lưu Sông Dinh Ninh Hòa) | `[109.1306, 12.4961]` | **Giai đoạn 1 (MVP)** |
| `phan_rang` | **Phan Rang** | Phường Phan Rang, Đông Hải, Bảo An, Đô Vinh, Ninh Chử (hạ lưu Sông Cái Phan Rang) | `[108.9950, 11.5650]` | **Giai đoạn 1 (MVP)** |
| `cam_ranh` | **Cam Ranh** | Phường Cam Ranh, Bắc Cam Ranh, Cam Linh, Ba Ngòi | `[109.1417, 11.9167]` | **Giai đoạn 2** |
| `van_ninh` | **Vạn Ninh (Vạn Giã)** | Trung tâm Vạn Giã & vùng trũng ven vịnh Vân Phong | `[109.2250, 12.6950]` | **Giai đoạn 2** |
| `cam_lam` | **Cam Lâm (Cam Đức)** | Khu đô thị Cam Đức & vùng ven đầm Thủy Triều | `[109.1550, 12.0650]` | **Giai đoạn 2** |
| `ninh_phuoc` | **Ninh Phước** | Vùng hạ lưu Sông Lu – Phước Dân, Phước Hậu | `[108.9300, 11.5250]` | **Giai đoạn 2** |

---

## 3. Thiết Kế Tính Năng Trực Quan Cho Người Dân ("Xem Nước Dâng Đến Đâu")

### 3.1. Mô hình hóa 3D Tòa Nhà & Nhà Cửa
- **Hình khối 3D (`fill-extrusion` trên MapLibre GL JS v5)**:
  - Mỗi công trình có thuộc tính chuẩn hóa: `id`, `name` (nếu có), `building_type` (`house`, `apartments`, `school`, `hospital`, `public`, `commercial`, `industrial`), `levels` (số tầng), `height_m` (chiều cao ước lượng = `levels * 3.3 m` nếu thiếu thẻ `height`), `ground_elev_m` (cao độ nền đất lấy sẵn từ lưới FABDEM/DEM lúc tiền xử lý).
  - **Tô màu trạng thái ngập trực tiếp trên khối nhà 3D** theo độ sâu ngập tại chân công trình (`depth_m = max(0, waterSurfaceElev_m - ground_elev_m)`):
    - 🟢 **An toàn / Khô ráo** (`depth_m <= 0.05 m`): Tông xám sáng / be kiến trúc tự nhiên.
    - 🟡 **Ngập sân / Mặt đường** (`0.05 – 0.4 m`): Vàng hổ phách.
    - 🟠 **Ngập vào nhà tầng trệt** (`0.4 – 1.2 m`): Cam đậm.
    - 🔴 **Ngập sâu tầng 1** (`1.2 – 2.8 m`): Đỏ cảnh báo.
    - 🟣 **Ngập qua mái nhà cấp 4 / chạm tầng 2** (`> 2.8 m`): Tím khẩn cấp.
  - **Hiển thị trực quan vạch ngập / lớp nước dâng 3D bao quanh nhà**:
    - Dựng mặt nước 3D bán trong suốt (opacity ~0.62–0.75, có hiệu ứng phản chiếu sáng) nâng lên đúng cao độ thực `waterSurfaceElev_m` tương đối so với nền đất từng ngôi nhà, giúp người dân **nhìn trực tiếp bằng mắt thường** nước đã chạm tới cửa sổ, lan can tầng 2 hay ngập lút mái nhà cấp 4.
    - Hỗ trợ 2 chế độ góc nhìn nhanh: **Góc nhìn trên cao toàn khu (`pitch 58°`)** và **Góc nhìn ngang tầm phố (`pitch 72°`, zoom `18.0`)** để quan sát vạch nước áp sát mặt tiền tòa nhà.

### 3.2. Bộ Điều Khiển Mực Nước Dâng (Citizen Water Level Controller)
Cung cấp 2 chế độ mô phỏng rõ ràng, chuyển đổi 1 chạm:
1. **Chế độ "Tự kéo mực nước dâng" (Manual / Interactive Rise)**:
   - Thanh trượt mượt `0.0 m → 6.0 m` (bước nhảy `0.1 m`), có 2 lựa chọn tham chiếu:
     - *Theo mực nước dâng thủy lực tại sông/vùng trũng* (kết nối `hydroFloodSpreadEngine` để nhà vùng thấp ngập trước, nhà vùng cao ngập sau — **thực tế địa hình**).
     - *Theo độ sâu ngập giả định ngay tại khu vực đang xem* (`+0.0 m` đến `+5.0 m` trên mặt đường) để người dân dễ thử nghiệm trực giác.
2. **Chế độ "Kịch bản thực tế FVM" (Scenario Presets)**:
   - **Hiện tại (Mưa Live / T0)** — đọc dữ liệu nền từ dự án.
   - **Báo động I / Báo động II / Báo động III** — ứng với các mức tràn sông chính của khu vực đang chọn.
   - **Đỉnh lũ lịch sử** (ví dụ: *Bão Damrey 2017*, *Áp thấp 2018*, *Lũ lịch sử 2025*).
   - **Kịch bản chu kỳ lặp** (`RP10`, `RP50`, `RP100`).
- **Thước quy đổi trực giác dân sinh (Human-Scale Reference Gauge)** luôn hiển thị cạnh thanh trượt:
  - `0.2 m`: Ngập mắt cá chân / vỉa hè.
  - `0.5 m`: Ngập nửa bánh xe máy (dễ chết máy).
  - `1.0 m`: Ngập ngang thắt lưng — nước tràn sâu vào phòng khách, hư hại đồ điện tầng trệt.
  - `1.7 m`: Ngập quá đầu người — nguy hiểm tính mạng, cần di chuyển lên gác/tầng trên.
  - `3.2 m`: Ngập ngang trần tầng 1 / ngập mái nhà cấp 4.
  - `5.0 m+`: Ngập sâu tầng 2 — tình huống khẩn cấp cần cứu hộ.

### 3.3. Thẻ Kiểm Tra Từng Căn Nhà (House Flood Inspector Card)
Khi người dân bấm vào bất kỳ khối nhà 3D nào (hoặc tìm theo tên đường / ghim GPS):
- **Đồ họa mặt cắt ngôi nhà trực quan (SVG House Water Cross-Section)**:
  - Vẽ minh họa ngôi nhà đúng theo `số tầng` (1 tầng cấp 4, 2 tầng, 3 tầng, cao ốc...) kèm cột nước dâng động màu xanh/cam/đỏ và vạch mức so với chiều cao người trưởng thành (`1.65 m`), cửa chính, sàn tầng 2, mái nhà.
- **Thông số chi tiết**:
  - Cao độ nền đất khu vực (`DEM m`), Mực nước dự kiến (`WSE m`), **Độ sâu ngập ước tính tại chân nhà (`m` & `cm`)**.
  - Trạng thái cảnh báo bằng tiếng Việt dễ hiểu (VD: *"Nước ước tính dâng khoảng 1,15 m — ngập khoảng 35% chiều cao tầng 1"*).
- **Công cụ hiệu chỉnh theo thực tế hộ gia đình ("Hiệu chỉnh nhà của tôi")**:
  - Người dân tự kéo/nhập **độ cao nền nhà so với mặt đường (`0 – 150 cm`)** và **số tầng thực tế (`1 – 10 tầng`)** vì dữ liệu bản đồ mở có thể chưa biết nhà đã tôn nền hay mới lên tầng.
  - Hệ thống tính lại ngay lập tức *độ sâu nước trong nhà* và cập nhật hình mặt cắt!
- **Hỗ trợ an toàn & sơ tán**:
  - Hiển thị **3 điểm sơ tán / nhà cao tầng công cộng gần nhất** (tái sử dụng dữ liệu `evacuation_shelters_verified.json` và `osm_schools_hospitals_khanhhoa.geojson`), khoảng cách đường chim bay và độ cao nền an toàn của điểm đó.
  - Khung **Khuyến cáo hành động tương ứng theo độ sâu ngập** (ngắt cầu dao điện, kê đồ lên cao, chuẩn bị áo phao, sơ tán sớm...).
  - Gắn `SimulationSafetyDisclaimer` rõ ràng: số liệu là ước tính mô phỏng theo địa hình DEM/OSM nhằm nâng cao nhận thức phòng tránh, không thay thế lệnh sơ tán chính thức của chính quyền địa phương.

---

## 4. Kiến Trúc Kỹ Thuật & Pipeline Dữ Liệu

### 4.1. Sơ đồ kiến trúc độc lập

```mermaid
flowchart LR
    subgraph AppShell ["App Shell (App.tsx & useAppStore.ts)"]
        Nav["Header Tab: Nhà 3D Ngập Lụt\n(activeTab = 'urban_flood_3d')"]
    end

    subgraph StandaloneModule ["Phân Hệ Độc Lập: UrbanBuildingFloodPage (Lazy-Loaded)"]
        ZoneHub["ZoneSelectorHub\n(Nha Trang, Diên Khánh,\nNinh Hòa, Phan Rang, ...)"]
        Map3D["UrbanBuildingMapEngine\n(MapLibre GL Instance Riêng\nfill-extrusion + 3D Water Plane)"]
        Controls["WaterLevelControlPanel\n(Thanh trượt + Mốc dân sinh\n+ Kịch bản lũ)"]
        Inspector["HouseFloodInspectorCard\n(Mặt cắt tầng nhà SVG\n+ Hiệu chỉnh nền nhà\n+ Điểm sơ tán gần nhất)"]
    end

    subgraph DataAndEngine ["Tầng Dữ Liệu & Tính Toán (Read-Only Reuse)"]
        ZoneFiles["public/data/urban_buildings/\nindex.json + <zone_id>.geojson.gz"]
        Cache["OfflineCacheService\n(IndexedDB Cache theo Zone)"]
        HydroCore["hydroFloodSpreadEngine\n& DemRepository (Read-Only)"]
        Shelters["evacuation_shelters_verified.json"]
    end

    Nav -->|"Mount khi mở / Unmount khi đóng"| StandaloneModule
    ZoneHub -->|"Chọn khu vực"| ZoneFiles
    ZoneFiles --> Cache --> Map3D
    HydroCore -->|"Truy vấn WSE & DEM"| Map3D
    HydroCore --> Controls
    Map3D -->|"Click tòa nhà"| Inspector
    Shelters --> Inspector
```

### 4.2. Pipeline chuẩn bị dữ liệu mô hình tòa nhà 3D (Offline Python Script)
Do dữ liệu nhà cửa toàn tỉnh rất lớn nếu tải cùng lúc, ta xây dựng một script tiền xử lý Python chạy offline (`scripts/build_urban_buildings_data.py`):
1. **Nguồn dữ liệu mở miễn phí & hợp pháp**:
   - Ưu tiên **OpenStreetMap (Overpass API / Geofabrik Vietnam extract)** để lấy polygon tòa nhà (`building=*`), số tầng (`building:levels`), chiều cao (`height`), tên công trình (`name`), loại công trình (`amenity=school|hospital|...`).
   - Bổ sung (nếu khu vực vùng ven thiếu dữ liệu OSM) từ **Microsoft Global ML Building Footprints** hoặc **Overture Maps Buildings** để phủ kín khu dân cư ở Diên Khánh, Ninh Hòa, Phan Rang.
2. **Làm giàu dữ liệu trước khi đóng gói (Pre-enrichment)**:
   - Nội suy sẵn **cao độ nền đất (`ground_elev_m`)** và **độ cao tương đối so với sông (`hand_m`)** tại tâm mỗi tòa nhà từ lưới `FABDEM` / `fvm_hydro_raster_90m` để runtime trình duyệt đạt **60 FPS** mà không phải nội suy lại hàng chục nghìn lần.
   - Ước lượng chuẩn hóa `levels` và `height_m` khi thiếu metadata OSM dựa trên diện tích footprint (`area_m2`) và phân loại khu vực (nhà dân phố, nhà cấp 4, chung cư/khách sạn ven biển).
   - Đơn giản hóa tọa độ polygon ở độ chính xác `5 chữ số thập phân (~1.1 m)` và rút gọn tên thuộc tính để tối ưu dung lượng.
3. **Đóng gói phân mảnh theo khu vực (Zone Partitioning)**:
   - Thư mục đầu ra: `public/data/urban_buildings/`
     - `zones_manifest.json` (metadata danh sách khu vực, số tòa nhà, dung lượng, bounding box, mực nước tham chiếu BĐ I/II/III).
     - `nha_trang.buildings.json.gz` (hoặc `.geojson.gz`, mục tiêu `< 1.5 MB` sau nén gzip).
     - `dien_khanh.buildings.json.gz` (`< 800 KB`).
     - `ninh_hoa.buildings.json.gz` (`< 900 KB`).
     - `phan_rang.buildings.json.gz` (`< 1.0 MB`).
     - Các khu vực Giai đoạn 2 (`cam_ranh`, `van_ninh`, `cam_lam`, `ninh_phuoc`).
4. **Cơ chế dự phòng & hiệu năng WebGL**:
   - Giải nén `.gz` trong trình duyệt bằng `DecompressionStream('gzip')` (hoặc fallback JSON) và lưu cache vào `OfflineCacheService` (IndexedDB).
   - Dùng `feature-state` hoặc expression GPU của MapLibre GL (`interpolate` / `case` trên thuộc tính `ground_elev_m` + uniform/expression `waterElevation`) để khi người dùng **kéo thanh trượt mực nước**, màu sắc trạng thái ngập của **10.000+ ngôi nhà cập nhật tức thì ở 60 FPS** mà **không cần `setData()` lại GeoJSON**!

### 4.3. Giải pháp dựng mặt nước dâng 3D tương tác với nhà (`fill-extrusion` + Water Plane)
- **Thách thức kỹ thuật**: Trên nền bản đồ nghiêng 3D (terrain phẳng tương đối theo vùng hoặc dùng cao độ tương đối `base` + `height` của `fill-extrusion`), cần đảm bảo **chiều cao nước so với chân từng ngôi nhà phải khớp trực giác**.
- **Giải pháp đề xuất (Đơn giản, siêu mượt, tương thích 100% WebGL2 MapLibre v5)**:
  - Trong khung nhìn cận cảnh đô thị của khu vực đã chọn, sử dụng **nền phẳng chuẩn hóa cao độ cục bộ (`flat datum` theo cao độ gốc vùng `zoneBaseElev_m`)** thay vì bật `terrain-exaggeration 1.5x–3.0x` của bản đồ tỉnh:
    - Mỗi ngôi nhà có:
      - `fill-extrusion-base`: `max(0, ground_elev_m - zoneBaseElev_m)`
      - `fill-extrusion-height`: `base + height_m`
    - Lớp **Khối Nước Dâng 3D (`urban-flood-water-extrusion`)** (hoặc lưới ô ngập `50m–92m` trong khu vực đã chọn):
      - `fill-extrusion-base`: `0`
      - `fill-extrusion-height`: `max(0, localWaterElev_m - zoneBaseElev_m)`
      - `fill-extrusion-opacity`: `0.58` với tông màu xanh lục/xanh đục phù sa thay đổi theo độ sâu, kèm lớp viền mép nước nổi bật.
  - **Ưu điểm vượt trội**:
    - Tòa nhà đứng trên nền cao hơn (`ground_elev_m` lớn) sẽ tự nhiên nhô cao hơn mặt nước, tòa nhà vùng trũng (`ground_elev_m` thấp) sẽ bị mặt nước dâng cắt ngang đúng tầng 1, tầng 2 hoặc ngập lút mái một cách **chính xác hình học 3D tuyệt đối**!
    - Không bị lỗi lệch độ cao Terrarium vs FABDEM ở tỷ lệ cận cảnh `zoom 17–18`.
    - Vẽ siêu nhẹ trên cả laptop đồ họa tích hợp lẫn điện thoại di động.

---

## 5. Cấu Trúc Tệp Mã Nguồn Dự Kiến (Clean 3-Tier Architecture)

Toàn bộ mã nguồn tính năng mới được gom gọn trong namespace `urbanFlood` / `urban-flood` để dễ bảo trì và cách ly hoàn toàn với bản đồ chính:

```text
public/data/urban_buildings/
├── zones_manifest.json                  # Danh mục khu vực (Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang...)
├── nha_trang.buildings.geojson.gz       # Dữ liệu khối nhà 3D khu vực Nha Trang
├── dien_khanh.buildings.geojson.gz      # Dữ liệu khối nhà 3D khu vực Diên Khánh
├── ninh_hoa.buildings.geojson.gz        # Dữ liệu khối nhà 3D khu vực Ninh Hòa
└── phan_rang.buildings.geojson.gz       # Dữ liệu khối nhà 3D khu vực Phan Rang

scripts/
└── build_urban_buildings_data.py        # Script lấy OSM/Overture footprints, gắn cao độ DEM & nén theo zone

src/
├── types/
│   └── urbanFlood.types.ts              # Kiểu dữ liệu Zone, BuildingFeature, FloodImpactLevel, HouseAdjustment
├── data/
│   └── loaders/
│       └── urbanBuildingsLoader.ts      # Tải manifest & nạp on-demand theo Zone + cache IndexedDB
├── services/
│   └── urbanBuildingFloodService.ts     # Tính độ sâu ngập từng nhà, thống kê khu vực, tìm điểm sơ tán gần nhất
├── map/
│   └── controllers/
│       └── urbanBuilding3DController.ts # Quản lý MapLibre layers (3D buildings, 3D water extrusion, highlight nhà)
└── components/
    ├── UrbanBuildingFloodPage.tsx       # Trang độc lập (cấu trúc giống RiverEditorStudioPage.tsx)
    └── urban-flood/
        ├── UrbanZoneSelectorHub.tsx     # Màn hình chọn khu vực (Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang...)
        ├── UrbanWaterLevelPanel.tsx     # Thanh trượt mực nước + Thước quy đổi dân sinh + Kịch bản nhanh
        ├── HouseFloodInspectorCard.tsx  # Thẻ kiểm tra từng căn nhà + Mặt cắt tầng nhà SVG + Hiệu chỉnh nền nhà
        └── UrbanFloodSummaryBar.tsx     # Thống kê nhanh: Số nhà an toàn / ngập tầng 1 / ngập sâu trong khu vực
```

**Các tệp hiện có chỉ cần chỉnh sửa tối thiểu (2 tệp)**:
1. [src/store/useAppStore.ts](file:///d:/projects/FVM/src/store/useAppStore.ts): Thêm `'urban_flood_3d'` vào `AppNavigationTab`.
2. [src/App.tsx](file:///d:/projects/FVM/src/App.tsx): Lazy-import `UrbanBuildingFloodPage`, thêm nút tab trên `<header>` (cạnh `River Studio`), và render panel khi `currentAppTab === 'urban_flood_3d'`.

---

## 6. Tiêu Chuẩn Hiệu Năng, An Toàn & Nghiệm Thu

Tuân thủ nghiêm ngặt [AGENTS.md](file:///d:/projects/FVM/AGENTS.md):
- **Không hồi quy hệ thống chính**: Toàn bộ 21 phân hệ kiểm thử trong `npm.cmd run test:all` phải đạt **100% PASSED** (0 lỗi), đồng thời bổ sung phân hệ kiểm thử mới cho `urbanBuildingFloodService` và tính toàn vẹn dữ liệu `zones_manifest.json`.
- **Kiểm tra kiểu & chất lượng mã**: `npm.cmd run lint` đạt **0 lỗi, 0 cảnh báo**; `npm.cmd run build` thành công với chunk tách rời (code-splitting) cho `UrbanBuildingFloodPage`.
- **Hiệu năng phân hệ mới**:
  - Thời gian nạp 1 khu vực (lần đầu): `< 2.0 giây` trên mạng chuẩn; lần sau từ IndexedDB `< 250 ms`.
  - Độ mượt khi kéo thanh trượt mực nước trên khu vực ~10.000 tòa nhà: **>= 45–60 FPS** trên desktop, **>= 30 FPS** trên mobile.
  - Dung lượng `khanhhoa_ninhthuan_dem_grid.json` không đổi (`< 3.0 MB`), độ trễ truy vấn DEM `< 0.01 ms`, GeoAI `< 50 ms`.
- **Trách nhiệm cộng đồng**:
  - Luôn hiển thị cảnh báo rõ đây là **mô phỏng trực quan dựa trên dữ liệu địa hình & bản đồ mở**, độ cao nền nhà thực tế có thể sai lệch `±0.3 – 1.0 m`, khuyến khích người dân tự hiệu chỉnh nền nhà và luôn tuân theo chỉ đạo sơ tán của chính quyền địa phương.

---

## 7. Checklist Triển Khai Chi Tiết Theo Từng Giai Đoạn

### Giai Đoạn 1: Thiết Kế Kiến Trúc, Giao Ước Dữ Liệu & Tích Hợp Điểm Vào (Entry Point)
- [x] Chốt danh sách khu vực MVP (4 khu vực ưu tiên: **Nha Trang**, **Diên Khánh**, **Ninh Hòa**, **Phan Rang**) và danh sách mở rộng (**Cam Ranh**, **Vạn Ninh**, **Cam Lâm**, **Ninh Phước**).
- [x] Định nghĩa đầy đủ TypeScript interfaces trong `src/types/urbanFlood.types.ts` (`UrbanZoneMetadata`, `UrbanBuildingProperties`, `HouseFloodEvaluation`, `CitizenWaterMilestone`, `HouseUserAdjustment`).
- [x] Mở rộng `AppNavigationTab` trong [src/store/useAppStore.ts](file:///d:/projects/FVM/src/store/useAppStore.ts) thêm `'urban_flood_3d'`.
- [x] Thêm nút điều hướng **`Nhà 3D Ngập Lụt`** trên Header trong [src/App.tsx](file:///d:/projects/FVM/src/App.tsx) (cạnh `River Studio`, có phân biệt rõ màu sắc & mô tả).
- [x] Tạo khung trang độc lập `src/components/UrbanBuildingFloodPage.tsx` bằng `React.lazy` (bảo đảm mount/unmount sạch WebGL, có nút **"← Trở Về Bản Đồ 3D"** và badge **"Phân Hệ Độc Lập"**).

### Giai Đoạn 2: Pipeline Dữ Liệu Mô Hình Nhà 3D Theo Khu Vực
- [x] Viết script `scripts/build_urban_buildings_data.py` trích xuất footprint nhà cửa từ OpenStreetMap / nguồn mở cho từng bounding box khu vực.
- [x] Xây dựng bước làm giàu dữ liệu trong script: nội suy cao độ nền `ground_elev_m` từ FABDEM/DEM dự án, chuẩn hóa `levels` (số tầng) & `height_m` (chiều cao), phân loại `building_type` (nhà dân, trường học, bệnh viện, cơ quan, cao ốc).
- [x] Làm sạch polygon lỗi, rút gọn tọa độ `1e-5` độ, xuất và nén `.geojson.gz` theo từng khu vực vào `public/data/urban_buildings/`.
- [x] Tạo tệp danh mục `public/data/urban_buildings/zones_manifest.json` gồm tâm camera, bounding box, số lượng công trình, dung lượng tệp và các mốc mực nước tham chiếu (BĐ I / BĐ II / BĐ III / Lũ lịch sử).
- [x] Viết `src/data/loaders/urbanBuildingsLoader.ts` hỗ trợ tải on-demand từng khu vực, giải nén gzip và lưu cache qua `OfflineCacheService`.

### Giai Đoạn 3: Màn Hình Chọn Khu Vực & Bản Đồ 3D Tòa Nhà Độc Lập
- [x] Xây dựng `src/components/urban-flood/UrbanZoneSelectorHub.tsx`: giao diện thẻ chọn khu vực đẹp mắt (Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang, ...), hiển thị số công trình, đặc điểm vùng ngập và nút *"Chọn khu vực gần vị trí của tôi"*.
- [x] Xây dựng bộ chọn chuyển đổi nhanh khu vực (Zone Switcher Dropdown) ngay trên thanh Header của `UrbanBuildingFloodPage`.
- [x] Xây dựng `src/map/controllers/urbanBuilding3DController.ts`:
  - [x] Khởi tạo MapLibre GL riêng biệt với ảnh vệ tinh / nền đô thị tối và camera nghiêng 3D (`pitch 60°–65°`, `zoom 16+`).
  - [x] Render lớp khối nhà 3D (`fill-extrusion`) với `base` theo cao độ nền địa hình chuẩn hóa và `height` theo chiều cao thực công trình.
  - [x] Render lớp mặt nước dâng 3D bán trong suốt (`urban-flood-water-extrusion`) nâng hạ mượt mà theo cao trình nước.
  - [x] Thiết lập biểu thức màu GPU tô màu tòa nhà theo 5 cấp độ ngập (An toàn → Ngập sân → Ngập tầng trệt → Ngập tầng 1 → Ngập mái/tầng 2) không cần reload GeoJSON.
  - [x] Hỗ trợ chọn/highlight 1 ngôi nhà cụ thể khi click và chuyển nhanh góc nhìn (Toàn khu / Ngang tầm phố / Xoay 360°).

### Giai Đoạn 4: Động Cơ Tính Ngập Dân Sinh & Giao Diện Trực Quan "Nước Dâng Đến Đâu"
- [x] Xây dựng `src/services/urbanBuildingFloodService.ts`:
  - [x] Hàm đánh giá ngập cho từng công trình (`evaluateBuildingFlood`) trả về độ sâu ngập, tầng bị ngập, tỷ lệ ngập của tầng hiện tại, mức cảnh báo và khuyến cáo an toàn.
  - [x] Hỗ trợ áp dụng tham số hiệu chỉnh hộ dân (`floorRaiseCm`, `customLevels`).
  - [x] Hàm tổng hợp nhanh thống kê khu vực đang xem (số nhà an toàn / ngập nhẹ / ngập tầng 1 / ngập sâu).
  - [x] Hàm tìm 3 điểm sơ tán an toàn gần nhất từ `evacuation_points_unified.json` / `evacuation_shelters_verified.json`.
  - [x] Tích hợp chế độ đọc mực nước từ kịch bản `hydroFloodSpreadEngine` (Read-only).
- [x] Xây dựng `src/components/urban-flood/UrbanWaterLevelPanel.tsx`:
  - [x] Thanh trượt mực nước dâng mượt mà kèm mốc dân sinh (mặt đường, bánh xe, thắt lưng, đầu người, trần tầng 1, tầng 2).
  - [x] Các nút kịch bản nhanh: *Tự kéo*, *BĐ I*, *BĐ II*, *BĐ III*, *Lũ lịch sử*.
  - [x] Nút Play/Pause xem nước dâng dần theo thời gian thực để người dân dễ hình dung diễn biến ngập.
- [x] Xây dựng `src/components/urban-flood/HouseFloodInspectorCard.tsx`:
  - [x] Đồ họa SVG mặt cắt ngôi nhà (1–5+ tầng) thể hiện mực nước đang dâng đến đâu so với cửa chính, đồ đạc, bóng người (`1.65 m`) và các tầng.
  - [x] Bộ hiệu chỉnh nhanh: *"Nền nhà tôi cao hơn mặt đường bao nhiêu cm?"* và *"Nhà tôi mấy tầng?"*.
  - [x] Danh sách điểm sơ tán gần nhất & nút bay camera tới điểm sơ tán.
  - [x] Tích hợp `SimulationSafetyDisclaimer` rõ ràng.
- [x] Xây dựng `src/components/urban-flood/UrbanFloodSummaryBar.tsx` hiển thị tóm tắt số nhà bị ảnh hưởng theo mức mực nước hiện tại.

### Giai Đoạn 5: Trải Nghiệm Người Dân (Tìm Kiếm, GPS, Responsive Mobile)
- [x] Tích hợp ô tìm kiếm tên đường / địa danh / trường học / bệnh viện ngay trong khu vực đang chọn để người dân tìm nhanh nhà mình.
- [x] Tích hợp nút **"📍 Định vị nhà tôi"** (tận dụng `requestBrowserGeolocation` từ [userLocationLoader.ts](file:///d:/projects/FVM/src/data/loaders/userLocationLoader.ts)) tự động bay tới tòa nhà gần vị trí GPS nhất và mở thẻ kiểm tra ngập.
- [x] Tối ưu giao diện Responsive cho **điện thoại di động** (bottom-sheet gọn gàng cho thanh kéo mực nước & thẻ nhà, không che khuất góc nhìn 3D).
- [x] Xử lý trạng thái ngoại lệ: mất WebGL context, không tải được file zone, người dùng ở ngoài danh sách khu vực hỗ trợ.

### Giai Đoạn 6: Kiểm Thử, Tối Ưu Hiệu Năng & Nghiệm Thu
- [x] Viết unit test kiểm tra logic tính ngập tầng nhà, hiệu chỉnh nền nhà, thống kê khu vực và cấu trúc `zones_manifest.json` trong [src/__tests__/ui_and_core.test.tsx](file:///d:/projects/FVM/src/__tests__/ui_and_core.test.tsx) và bổ sung kiểm thử trong [scripts/test_all_features.ts](file:///d:/projects/FVM/scripts/test_all_features.ts).
- [x] Kiểm tra giải phóng bộ nhớ WebGL khi chuyển qua lại nhiều lần giữa `Bản Đồ 3D` ↔ `Nhà 3D Ngập Lụt` ↔ `River Studio` (không rò rỉ GPU memory / WebGL contexts).
- [x] Đo hiệu năng thực tế: tốc độ tải zone, FPS khi kéo thanh mực nước, không làm giảm điểm hiệu năng bản đồ chính.
- [x] Chạy đầy đủ bộ xác thực bắt buộc theo [AGENTS.md](file:///d:/projects/FVM/AGENTS.md):
  - [x] `npm.cmd run lint` (0 lỗi, 0 cảnh báo)
  - [x] `npm.cmd run test:ui` (100% PASSED)
  - [x] `npm.cmd run test:all` (100% PASSED tất cả phân hệ, DEM `< 0.01 ms`, GeoAI `< 50 ms`, file DEM `< 3.0 MB`)
  - [x] `npm.cmd run build` (tạo production build thành công, tách chunk lazy riêng cho phân hệ mới)
- [x] Mở rộng dữ liệu Giai đoạn 2 cho các khu vực còn lại (**Cam Ranh**, **Vạn Ninh**, **Cam Lâm**, **Ninh Phước**).
