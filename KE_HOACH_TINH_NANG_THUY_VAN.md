# KẾ HOẠCH TÍNH NĂNG & KIẾN TRÚC DỮ LIỆU THỦY VĂN CHUYÊN SÂU
## DỰ ÁN BẢN ĐỒ 3D FVM KHÁNH HÒA - NINH THUẬN (MỞ RỘNG)
### TÍCH HỢP TOPOBATHY, QUAN TRẮC RADAR SENTINEL-1 VÀ DỰ BÁO LŨ SỚM GLOFAS / COPERNICUS CDS

---

## 📌 I. TỔNG QUAN & TẦM NHÌN HỆ THỐNG

Tài liệu này xác định chi tiết **Kế hoạch tính năng** và **Quy trình tích hợp công nghệ không gian địa lý** phục vụ nâng cấp nền tảng **FVM 3D** thành hệ thống giám sát thủy văn và cảnh báo thiên tai toàn diện. 

Hệ thống kết hợp sức mạnh của 6 nguồn dữ liệu và công cụ chuyên ngành thủy văn - viễn thám:
1. **HydroSHEDS / HydroRIVERS / HydroBASINS**: Mạng lưới phân cấp sông suối và ranh giới lưu vực chuẩn thủy văn thế giới.
2. **QuickOSM (QGIS Plugin)**: Dữ liệu cơ sở hạ tầng thủy lợi, đê kè, cống đập, cầu tràn từ OpenStreetMap.
3. **Qgis2threejs (QGIS Plugin)**: Xuất bản mô hình 3D thực tế lòng sông, hành lang thoát lũ và trắc dọc/trắc ngang 3D.
4. **GEBCO (General Bathymetric Chart of the Oceans)**: Địa hình độ sâu lòng sông hạ du, cửa sông và thềm lục địa ven biển (Topobathy liền mạch).
5. **Sentinel-1 (S1 SAR)**: Vệ tinh Radar khẩu độ tổng hợp xuyên mây mưa, đo đạc diện tích ngập lụt thực tế theo thời gian thực.
6. **GloFAS & Copernicus Climate Data Store (CDS)**: Dữ liệu mô phỏng dự báo dòng chảy và nguy cơ ngập lụt trong $1 - 10$ ngày tới.

```mermaid
flowchart TD
    subgraph S1["1. DỮ LIỆU ĐẦU VÀO ĐA NGUỒN"]
        A1["HydroSHEDS / HydroRIVERS / HydroBASINS"]
        A2["QuickOSM (QGIS): Đê, Cầu, Đập, Kênh mương"]
        A3["GEBCO: Cao độ đáy biển & Lòng sông cửa biển"]
        A4["Sentinel-1 SAR: Ảnh vệ tinh xuyên mây (Thực tế)"]
        A5["Copernicus CDS / GloFAS: Dự báo dòng chảy T+1 đến T+10"]
    end

    subgraph S2["2. QUY TRÌNH XỬ LÝ (ETL PIPELINE & QGIS)"]
        B1["QGIS Processing + Qgis2threejs: Xuất 3D Mesh / glTF"]
        B2["Sát nhập Địa hình Liên tục Topobathy (NASADEM + GEBCO)"]
        B3["GEE / Python SAR Engine: Phân ngưỡng tán xạ Otsu"]
        B4["Python CDS-API Engine: Trích xuất chuỗi thời gian GloFAS"]
    end

    subgraph S3["3. LỚP DỊCH VỤ WEB FVM 3D"]
        C1["Vector Tiles / GeoJSON Mạng lưới sông & Điểm nghẽn"]
        C2["Mặt cắt 3D Lòng sông & Hành lang thoát lũ"]
        C3["Lớp ngập lụt thực tế SAR (Actual Inundation)"]
        C4["Lớp mô phỏng ngập lụt dự báo theo Time-slider (Forecast)"]
    end

    subgraph S4["4. GIAO DIỆN NGƯỜI DÙNG FVM 3D (CLIENT)"]
        D1["MapLibre 3D + Three.js Layer"]
        D2["HUD Giám sát & Thanh trượt so sánh Thực tế vs Dự báo"]
        D3["Bảng điều khiển cảnh báo xả lũ hồ đập liên tỉnh"]
    end

    A1 & A2 --> B1 --> C1 --> D1
    A3 --> B2 --> C2 --> D1
    A4 --> B3 --> C3 --> D2
    A5 --> B4 --> C4 --> D2
    C1 & C2 & C3 & C4 --> D3
```

---

## 🌐 II. MA TRẬN 6 PHÂN HỆ DỮ LIỆU CHUYÊN SÂU

| STT | Tên Phân Hệ | Công cụ / Nguồn dữ liệu | Định dạng & Cổng truy cập | Vai trò kỹ thuật trong FVM 3D |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Mạng sông & Lưu vực** | HydroSHEDS, HydroRIVERS, HydroBASINS | Shapefile / GeoPackage (`hydrosheds.org`) | Phân cấp bậc sông (Strahler order), tính toán lưu lượng lũ tích lũy, phân chia tiểu lưu vực cấp 6–12. |
| **2** | **Cơ sở hạ tầng & Điểm nghẽn** | QuickOSM (Plugin QGIS) | Overpass API (OSM PBF / GeoJSON) | Trích xuất cống xả, cầu tràn, đê kè, đập chắn; nhận diện vật cản dòng chảy khi nước lũ dâng. |
| **3** | **Địa hình lòng sông 3D** | Qgis2threejs (Plugin QGIS) | 3D glTF/GLB, Three.js Object scene | Tái tạo mặt cắt ngang lòng sông 3D chân thực, mô phỏng thể tích chứa lũ tự nhiên của thung lũng sông. |
| **4** | **Độ sâu đáy sông & Cửa biển** | GEBCO 2024 Grid (15 arc-sec) | GeoTIFF 15" (`gebco.net`) | Ghép nối độ cao NASADEM trên cạn với độ sâu đáy biển/cửa sông tạo mô hình **Topobathy** kiểm soát triều cường dâng. |
| **5** | **Vết ngập thực tế xuyên mây** | Sentinel-1 SAR (C-band Radar) | GRD (Ground Range Detected), GEE / Copernicus Open Hub | Bóc tách bề mặt nước ngập ngụa dù trời mưa to bão lớn (bất chấp mây mù bao phủ toàn diện). |
| **6** | **Mô phỏng dự báo ngập tương lai** | GloFAS & Copernicus CDS | GRIB / NetCDF (`cds.climate.copernicus.eu`) | Dự báo lưu lượng đỉnh lũ và phạm vi ngập từ $T+1$ đến $T+10$ ngày tới theo chu kỳ lặp lại 2, 5, 20 năm. |

---

## 🎯 III. ĐẶC TẢ TÍNH NĂNG CHI TIẾT TRÊN GIAO DIỆN WEB

### Tính năng 1: Khung nhìn địa hình 3D liên tục Topobathy (NASADEM + GEBCO)
* **Ý nghĩa:** Thông thường DEM vệ tinh dừng lại ở cao trình mặt biển ($0\text{m}$), gây mù thông tin ở vùng cửa sông (Cửa Lớn Nha Trang, Đầm Nha Phu, Vịnh Phan Rang, Cà Ná). Việc ghép **GEBCO** cho phép hiển thị luồng lạch sâu dưới mực nước biển.
* **Chức năng hiển thị:**
  - Shader 3D phân hóa dải màu từ tím/xanh thẫm (độ sâu $-50\text{m} \to 0\text{m}$) qua xanh lục (đồng bằng) đến nâu/trắng tuyết (đỉnh Hòn Bà $+1.578\text{m}$, Phước Bình $+2.000\text{m}$).
  - Công cụ đo trắc dọc dòng sông từ thượng nguồn chảy xuyên qua hạ du và đổ ra thềm lục địa đáy biển.
  - Mô phỏng kịch bản nước dâng do bão (Storm Surge) kết hợp triều cường đẩy mặn ngược vào sông Cái Phan Rang và sông Cái Nha Trang.

### Tính năng 2: Bản đồ mạng lưới sông phân cấp HydroRIVERS & Tiểu lưu vực HydroBASINS
* **Ý nghĩa:** Giúp cơ quan điều hành nhận diện cấp độ ưu tiên của từng nhánh phụ lưu và phạm vi thu nước của từng hồ đập.
* **Chức năng hiển thị:**
  - **Bậc dòng chảy (Strahler Order):** Nhánh cấp 1–2 hiển thị nét mảnh (suối nhánh), nhánh cấp 5–7 (Sông Cái, Sông Dinh) hiển thị dòng chảy lớn với hiệu ứng dòng nước chuyển động dạng hạt (particle flow vector).
  - **Lớp phủ HydroBASINS:** Click chọn từng tiểu lưu vực để xem diện tích lưu vực ($km^2$), thời gian tập trung nước lũ về cửa xả (Time of Concentration $T_c$).
  - Truy vết ngược dòng (Upstream Trace) và xuôi dòng (Downstream Trace): Nhấp vào bất kỳ điểm nào trên sông để làm nổi bật toàn bộ vùng sinh thủy phía trên.

### Tính năng 3: Lớp cơ sở hạ tầng thủy lợi & Điểm nghẽn QuickOSM
* **Ý nghĩa:** Xác định các điểm giao cắt giữa sông và công trình giao thông / thủy lợi dễ bị sạt lở hoặc ngập sâu.
* **Chức năng hiển thị:**
  - Lớp trích xuất tự động từ QuickOSM gồm: Cầu tràn (Bridge/Ford), Đê bao (Embankment), Cống thủy lợi (Sluice gate), Đập thủy điện/thủy lợi.
  - Khi mực nước mô phỏng chạm cao độ gầm cầu (Bridge clearance height), hệ thống tự động đổi màu biểu tượng thành đỏ nhấp nháy (Cảnh báo nguy cơ cuốn trôi hoặc tắc nghẽn rác lũ).
  - Tích hợp bộ lọc nhanh theo loại công trình trên thanh điều khiển bên cạnh.

### Tính năng 4: Tái hiện 3D lòng sông chuyên sâu từ Qgis2threejs
* **Ý nghĩa:** Trực quan hóa hình học không gian thật của thung lũng sông và các đoạn uốn khúc nghẽn dòng.
* **Chức năng hiển thị:**
  - Nút chuyển đổi sang chế độ xem **"3D Corridor Inspector"**: Hiển thị mô hình Mesh 3D trích xuất từ Qgis2threejs dạng khối lập thể.
  - Thước đo mặt cắt ngang 3D (Virtual Cross-Section): Cho phép người dùng kẻ đường cắt ngang sông để xem biểu đồ cao trình bờ bao, đáy sông và mức nước dâng.

### Tính năng 5: Lớp giám sát vết ngập thực tế vệ tinh Sentinel-1 SAR (Actual Flood Map)
* **Ý nghĩa:** Khi có bão lũ, ảnh quang học (Sentinel-2, Landsat) bị mây che khuất $100\%$. Ảnh radar Sentinel-1 bắn sóng xuyên qua mây để xác định ranh giới ngập nước thực tế ngay tức thì.
* **Chức năng hiển thị:**
  - Lớp phủ đa giác ngập lụt thực tế (màu xanh neon phản quang) chồng đè trên nền bản đồ 3D.
  - Thống kê diện tích ngập thực tế theo từng đơn vị hành chính xã/huyện thuộc Khánh Hòa và Ninh Thuận.
  - Bộ so sánh trước - sau lũ (Pre-flood vs Post-flood SAR backscatter change detection) với thanh trượt Swipe màn hình.

### Tính năng 6: Bảng điều khiển mô phỏng lũ tương lai GloFAS & Copernicus CDS (Forecast Timeline)
* **Ý nghĩa:** Đóng vai trò then chốt giúp chính quyền và người dân biết trước tình trạng lũ trong $1 - 10$ ngày tới.
* **Chức năng hiển thị:**
  - **Thanh trượt thời gian tương lai (Time-slider $T+1 \to T+10$ ngày):** Kéo thanh trượt để xem diện tích ngập lan tỏa theo từng mốc thời gian $24\text{h}, 48\text{h}, 72\text{h}, \dots, 240\text{h}$.
  - Biểu đồ lưu lượng xả dự báo ($Q\text{ [m}^3\text{/s]}$) tại các trạm kiểm soát trọng điểm: Trạm Thủy văn Đồng Trăng, Ninh Hòa, Phan Rang, Tân Mỹ.
  - Hiển thị mức cảnh báo vượt ngưỡng: Báo động I (vàng), Báo động II (cam), Báo động III (đỏ) dựa trên ngưỡng chu kỳ lặp (Return Period 2-year, 5-year, 20-year).

---

## 🛠️ IV. KIẾN TRÚC KỸ THUẬT & QUY TRÌNH ETL (DATA PIPELINE)

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Kỹ sư Thủy văn / GIS
    participant QGIS as QGIS Desktop (QuickOSM & Qgis2threejs)
    participant CDS as Copernicus CDS API (GloFAS)
    participant GEE as Google Earth Engine (Sentinel-1)
    participant Pipe as Python ETL Pipeline
    participant Server as FVM Web API Server
    participant UI as Giao diện Web 3D (Client)

    Dev->>QGIS: Chạy QuickOSM trích xuất Đê, Cầu, Đập Khánh Hòa - Ninh Thuận
    Dev->>QGIS: Chạy Qgis2threejs xuất mô hình 3D glTF lòng sông
    Dev->>Pipe: Tích hợp dữ liệu HydroRIVERS & GEBCO Bathymetry
    CDS-->>Pipe: Tải dữ liệu dự báo lũ GloFAS NetCDF qua cdsapi
    GEE-->>Pipe: Tải ảnh phân ngưỡng ngập Radar Sentinel-1 SAR (GeoJSON)
    Pipe->>Server: Đóng gói Vector Tiles, GeoJSON & Raster 3D vào /public/data
    Server->>UI: Phục vụ API dữ liệu theo luồng
    UI->>UI: Render bản đồ 3D Topobathy & Thanh trượt mô phỏng T+1 -> T+10
```

---

## 📋 V. LỘ TRÌNH TRIỂN KHAI THEO GIAI ĐOẠN (SPRINT ROADMAP)

### SPRINT 1: TÍCH HỢP MẠNG LƯỚI HYDROS HEDS & XỬ LÝ TOPOBATHY GEBCO
* **Nhiệm vụ:**
  - [ ] Tải bộ dữ liệu **HydroRIVERS** và **HydroBASINS** khu vực Đông Nam Á (vùng bao phủ Khánh Hòa - Ninh Thuận).
  - [ ] Lọc trích xuất hệ thống sông chính: Sông Cái Nha Trang, Sông Dinh Ninh Hòa, Sông Cái Phan Rang, Sông Lu, Sông Trâu.
  - [ ] Chuyển đổi định dạng sang `GeoJSON` và tạo `MapLibre Vector Tiles` tối ưu dung lượng tải web.
  - [ ] Tải tệp lưới độ sâu **GEBCO 2024** vùng biển Nam Trung Bộ (từ vĩ độ $11.0^\circ\text{N} \to 13.0^\circ\text{N}$, kinh độ $108.5^\circ\text{E} \to 110.0^\circ\text{E}$).
  - [ ] Viết script Python (`scripts/merge_topobathy.py`) ghép nối `NASADEM` (cao độ dương) và `GEBCO` (cao độ âm) tạo tệp `topobathy_merged.tif`.

### SPRINT 2: TRÍCH XUẤT CÔNG TRÌNH QUICKOSM & MÔ HÌNH HÓA QGIS2THREEJS
* **Nhiệm vụ:**
  - [ ] Thiết lập QGIS Project chuẩn hệ tọa độ `WGS84 / UTM zone 49N (EPSG:32649)`.
  - [ ] Cài đặt plugin **QuickOSM**, viết câu truy vấn Overpass trích xuất toàn bộ:
    ```overpass
    [out:json][timeout:90];
    (
      node["waterway"~"dam|weir"](11.29,108.51,12.85,109.67);
      way["bridge"="yes"]["waterway"](11.29,108.51,12.85,109.67);
      way["man_made"="dyke"](11.29,108.51,12.85,109.67);
      way["waterway"="canal"](11.29,108.51,12.85,109.67);
    );
    out body; >; out skel qt;
    ```
  - [ ] Cài đặt plugin **Qgis2threejs**: Cấu hình xuất mô hình 3D cho 3 hành lang thoát lũ trọng điểm:
    1. Vùng hạ lưu Sông Cái Nha Trang (qua TP. Nha Trang và Diên Khánh).
    2. Vùng hạ lưu Sông Dinh Ninh Hòa.
    3. Vùng hạ lưu Sông Cái Phan Rang (qua Ninh Hải, Ninh Phước và TP. Phan Rang - Tháp Chàm).
  - [ ] Đóng gói mô hình dưới định dạng chuẩn `glTF/GLB` đưa vào thư mục `/public/models/rivers/`.

### SPRINT 3: TÍCH HỢP QUAN TRẮC VẾT NGẬP THỰC TẾ SENTINEL-1 SAR
* **Nhiệm vụ:**
  - [ ] Xây dựng kịch bản xử lý ảnh Sentinel-1 SAR Ground Range Detected (GRD) trên Google Earth Engine (GEE) hoặc thư viện Python `snappy` / `sentinelsat`.
  - [ ] Thuật toán phân tách nước ngập:
    - Hiệu chỉnh bức xạ (Radiometric Calibration) $\to \sigma^0$ (Sigma Nought dB).
    - Bộ lọc giảm nhiễu hạt (Lee Speckle Filter $7\times 7$).
    - Phân ngưỡng Otsu trên phân cực kép VH và VV để tách mặt nước mở và vùng ngập dưới tán thực vật.
  - [ ] Trích xuất ranh giới vùng ngập thành đa giác vector `sentinel1_flood_extent.geojson`.
  - [ ] Xây dựng Component hiển thị trên Web FVM: Đèn báo trạng thái thu nhận ảnh radar, độ tin cậy và bảng điều khiển so sánh vết lũ.

### SPRINT 4: TÍCH HỢP DỰ BÁO LŨ TƯƠNG LAI GLOFAS & COPERNICUS CDS
* **Nhiệm vụ:**
  - [ ] Đăng ký tài khoản và cấu hình khóa API tại `cds.climate.copernicus.eu` (tệp `~/.cdsapirc`).
  - [ ] Viết dịch vụ Python tự động định kỳ kéo dữ liệu dự báo lũ GloFAS:
    - Bộ dữ liệu: `cems-glofas-forecast` (dòng chảy dự báo ensemble 30 ngày).
    - Trích xuất lưới tọa độ lưu vực Khánh Hòa - Ninh Thuận ($11^\circ\text{N} - 13^\circ\text{N}$, $108.5^\circ\text{E} - 110^\circ\text{E}$).
  - [ ] Tính toán chuyển đổi lưu lượng dòng chảy $Q$ thành diện tích ngập lan tỏa theo cao độ DEM (Hydraulic bathtub / HAND model - Height Above Nearest Drainage).
  - [ ] Xuất ra chuỗi dữ liệu đa thời gian `glofas_forecast_timeline.json` chứa thông tin ngập từ ngày $T+1$ đến ngày $T+10$.
  - [ ] Phát triển thanh trượt điều khiển **Time-slider Forecast** trên giao diện React/Vite.

### SPRINT 5: TÍNH NĂNG TƯƠNG TÁC ĐỐI SOÁT & CẢNH BÁO TỔNG HỢP
* **Nhiệm vụ:**
  - [ ] Tích hợp tính năng **"So sánh Đối soát Kép"**: Cho phép trượt chia màn hình (Split Slider) đối sánh một bên là vết ngập thực tế đo bởi Sentinel-1 SAR và một bên là vết ngập dự báo bởi GloFAS CDS.
  - [ ] Tích hợp liên kết cảnh báo hồ đập: Khi GloFAS dự báo lưu lượng về hồ Sông Than, Sông Sắt, Đá Bàn vượt ngưỡng thiết kế, hệ thống tự động kích hoạt trạng thái "Mô phỏng xả lũ khẩn cấp" trên bản đồ 3D.
  - [ ] Kiểm thử hiệu năng hiển thị bản đồ trên các trình duyệt hiện đại (FPS $\ge 50$ khi mở cùng lúc lớp Topobathy, mạng sông và mặt nước ngập).

---

## 💻 VI. HƯỚNG DẪN KỸ THUẬT & CODE MẪU KHỞI TẠO

### 1. Script mẫu kéo dữ liệu GloFAS từ Copernicus CDS (`scripts/fetch_glofas_forecast.py`)

```python
"""
Script thu thập dữ liệu dự báo dòng chảy lũ GloFAS từ Copernicus Climate Data Store (CDS)
Phục vụ phân hệ dự báo T+1 đến T+10 cho hệ thống FVM 3D Khánh Hòa - Ninh Thuận
"""
import cdsapi
import os
import json

def fetch_glofas_forecast():
    c = cdsapi.Client()
    
    output_netcdf = "data/glofas_khanhhoa_ninhthuan_latest.nc"
    
    # Bounding box: [North, West, South, East]
    # Khu vực liên tỉnh Khánh Hòa - Ninh Thuận
    area_bbox = [12.85, 108.51, 11.29, 109.67]
    
    print("⏳ Đang gửi yêu cầu trích xuất dữ liệu GloFAS từ Copernicus CDS...")
    c.retrieve(
        'cems-glofas-forecast',
        {
            'system_version': 'operational',
            'hydrological_model': 'lisflood',
            'product_type': 'control_forecast',
            'variable': 'river_discharge_in_the_last_24_hours',
            'leadtime_hour': [
                '24', '48', '72', '96', '120', '144', '168', '192', '216', '240'
            ],
            'year': '2026',
            'month': '10',
            'day': '28',
            'area': area_bbox,
            'format': 'netcdf',
        },
        output_netcdf
    )
    print(f"✅ Đã tải thành công dữ liệu GloFAS dự báo 10 ngày về: {output_netcdf}")

if __name__ == "__main__":
    fetch_glofas_forecast()
```

### 2. Kịch bản GEE trích xuất vết ngập lũ thực tế Sentinel-1 SAR (`scripts/sentinel1_flood_detection.js`)

```javascript
/**
 * Thuật toán tách mặt nước ngập lũ xuyên mây bằng ảnh Radar Sentinel-1 SAR trên GEE
 * Băng C, phân cực kép VV + VH, chế độ IW (Interferometric Wide Swath)
 */
var aoi = ee.Geometry.Rectangle([108.51, 11.29, 109.67, 12.85]);

// 1. Lọc ảnh Sentinel-1 trong đợt mưa bão
var flood_collection = ee.ImageCollection('COPERNICUS/S1_GRD')
  .filterBounds(aoi)
  .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VH'))
  .filter(ee.Filter.eq('instrumentMode', 'IW'))
  .filterDate('2026-10-20', '2026-10-28')
  .select(['VH']);

// 2. Lọc giảm nhiễu hạt (Speckle Filter)
var filtered_sar = flood_collection.mosaic().focal_median(50, 'circle', 'meters');

// 3. Phân ngưỡng mặt nước (-18 dB đến -21 dB cho vùng nước thoáng phản xạ gương)
var water_mask = filtered_sar.lt(-18.5);

// 4. Loại trừ vùng núi cao có bóng đổ radar bằng DEM NASADEM
var dem = ee.Image('NASA/NASADEM_HGT/001').select('elevation');
var slope = ee.Terrain.slope(dem);
var actual_flood = water_mask.updateMask(slope.lt(5)).updateMask(dem.lt(100));

// 5. Xuất vector đa giác GeoJSON phục vụ giao diện Web FVM 3D
Export.table.toDrive({
  collection: actual_flood.reduceToVectors({
    geometry: aoi,
    scale: 30,
    maxPixels: 1e9
  }),
  description: 'Sentinel1_Actual_Flood_Extent_KH_NT',
  fileFormat: 'GeoJSON'
});
```

### 3. Cấu hình tích hợp hiển thị 3D trên giao diện Web (`src/components/FloodForecastControls.tsx`)

```tsx
import React, { useState } from 'react';
import { Calendar, CloudRain, Satellite, Eye, AlertTriangle, Layers } from 'lucide-react';

interface FloodForecastProps {
  currentDayOffset: number;
  onDayChange: (day: number) => void;
  showActualSAR: boolean;
  onToggleSAR: (show: boolean) => void;
  showGloFASForecast: boolean;
  onToggleGloFAS: (show: boolean) => void;
}

export const FloodForecastControls: React.FC<FloodForecastProps> = ({
  currentDayOffset,
  onDayChange,
  showActualSAR,
  onToggleSAR,
  showGloFASForecast,
  onToggleGloFAS
}) => {
  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-slate-900/90 backdrop-blur-md border border-cyan-500/30 rounded-2xl p-4 shadow-2xl z-20 w-[92%] max-w-2xl text-slate-100">
      <div className="flex items-center justify-between mb-3 border-b border-slate-700 pb-2">
        <div className="flex items-center gap-2">
          <CloudRain className="w-5 h-5 text-cyan-400" />
          <span className="font-bold text-sm tracking-wide">DỰ BÁO LŨ TƯƠNG LAI GLOFAS & VẾT LŨ SENTINEL-1 SAR</span>
        </div>
        <div className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono flex items-center gap-1">
          <AlertTriangle className="w-3.5 h-3.5" />
          Lead Time: T+{currentDayOffset} ngày
        </div>
      </div>

      {/* Điều khiển chuyển đổi lớp dữ liệu */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <button
          onClick={() => onToggleSAR(!showActualSAR)}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition border ${
            showActualSAR 
              ? 'bg-blue-600/30 border-blue-400 text-blue-200' 
              : 'bg-slate-800 border-slate-700 text-slate-400'
          }`}
        >
          <Satellite className="w-4 h-4 text-blue-400" />
          Vết lũ thực tế Sentinel-1 SAR
        </button>

        <button
          onClick={() => onToggleGloFAS(!showGloFASForecast)}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition border ${
            showGloFASForecast 
              ? 'bg-cyan-600/30 border-cyan-400 text-cyan-200' 
              : 'bg-slate-800 border-slate-700 text-slate-400'
          }`}
        >
          <Layers className="w-4 h-4 text-cyan-400" />
          Mô phỏng GloFAS (CDS)
        </button>
      </div>

      {/* Thanh trượt Time-slider từ T+1 đến T+10 ngày */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs font-mono text-slate-400">
          <span>Hôm nay (T+0)</span>
          <span className="text-cyan-400 font-bold">Dự báo: T+{currentDayOffset} ngày</span>
          <span>T+10 ngày</span>
        </div>
        <input
          type="range"
          min="1"
          max="10"
          step="1"
          value={currentDayOffset}
          onChange={(e) => onDayChange(parseInt(e.target.value))}
          className="w-full accent-cyan-400 cursor-pointer h-2 bg-slate-700 rounded-lg"
        />
      </div>
    </div>
  );
};
```

---

## 📈 VII. BẢNG TIÊU CHUẨN NGHIỆM THU TÍNH NĂNG (DEFINITION OF DONE)

| Mã | Mục tiêu nghiệm thu | Tiêu chí đạt chuẩn | Trạng thái |
| :---: | :--- | :--- | :---: |
| **AC-01** | **Topobathy liền mạch** | Cao độ từ đất liền ($+2.000\text{m}$) nối thông suốt xuống đáy biển GEBCO ($-50\text{m}$) không xuất hiện vệt gãy (no step artifact) tại đường bờ biển. | ⏳ Đang triển khai |
| **AC-02** | **Phân cấp HydroRIVERS** | Hiển thị đầy đủ mạng lưới sông Cái Nha Trang, Sông Dinh, Sông Cái Phan Rang với thuộc tính Strahler Order chính xác. | ⏳ Chờ nạp |
| **AC-03** | **Điểm nghẽn QuickOSM** | 100% hồ đập lớn và các cầu vượt sông trọng yếu hiển thị đúng tọa độ và cảnh báo gầm tĩnh không. | ⏳ Chờ trích xuất |
| **AC-04** | **Vết lũ Sentinel-1** | Nhập thành công lớp đa giác ngập bóc tách từ ảnh Radar SAR, độ chính xác không gian $\le 30\text{m}$. | ⏳ Chờ cấu hình |
| **AC-05** | **Dự báo GloFAS CDS** | Kéo thanh trượt từ $T+1 \to T+10$ hiển thị được sự biến đổi diện tích ngập và lưu lượng dòng chảy theo từng ngày. | ⏳ Chờ tích hợp |
| **AC-06** | **Tối ưu Web 3D** | Tốc độ tải ban đầu $<3\text{s}$, FPS bản đồ 3D $\ge 45\text{ FPS}$ trên máy tính cấu hình tiêu chuẩn. | ⏳ Chuẩn bị đo kiểm |

---

> [!NOTE]
> Toàn bộ các mô hình và tệp trích xuất dữ liệu mẫu phục vụ kiểm thử sẽ được chuẩn hóa lưu trữ tập trung tại:
> - Thư mục Vector/GeoJSON: `public/data/hydro/`
> - Thư mục Mô hình 3D glTF: `public/models/rivers/`
> - Thư mục Raster Topobathy: `public/data/topobathy/`
> - Script tự động hóa: `scripts/`

