# KẾ HOẠCH CƠ CHẾ ĐỊNH VỊ TRUY CẬP, HIỂN THỊ DẤU CHẤM 3D & GIÁM SÁT NGẬP LỤT – MƯA – GIÓ TẠI VỊ TRÍ NGƯỜI DÙNG

**Phiên bản thiết kế:** `v1.0`  
**Phạm vi áp dụng:** Hệ thống FVM 3D (`Khánh Hòa & Ninh Thuận` + tra cứu khí tượng toàn cầu qua Open-Meteo)  
**Kiến trúc chuẩn:** Clean 3-Tier Architecture (`Data Layer` → `Hydrologic/Hydraulic Model Layer` → `MapLibre 3D & UI Presentation Layer`)

---

## 1. Mục Tiêu & Trải Nghiệm Người Dùng (UX Goal)

Bổ sung cơ chế định vị chủ động và tự động giúp bất kỳ người dùng nào truy cập website FVM 3D đều có thể:

1. **Tự động nhận diện vị trí truy cập** (theo địa chỉ IP ở mức ước lượng vùng, kèm tùy chọn nâng cấp lên **GPS/Wi-Fi trình duyệt chính xác đến vài mét** hoặc **chấm ghim thủ công**).
2. **Hiển thị vị trí đó như một dấu chấm 3D trực quan trên sa bàn địa hình** (bám địa hình DEM 3D, luôn nổi trên lớp mặt nước lũ [WaterSurface3DLayer.ts](file:///d:/projects/FVM/src/map/layers/WaterSurface3DLayer.ts), kèm vòng bán kính khảo sát ngập và mũi tên hướng gió).
3. **Cho phép "Bay tới gần" (`Camera Fly-To`)** chỉ bằng một cú bấm vào dấu chấm trên bản đồ hoặc nút định vị trên cụm điều khiển góc phải ([CameraCluster.tsx](file:///d:/projects/FVM/src/components/map-hud/CameraCluster.tsx)), đưa camera lại gần ở góc nghiêng 3D quanh vị trí đứng.
4. **Xem ngay lượng nước ngập lụt xung quanh họ** tại thời điểm hiện tại hoặc khi kéo thanh dòng thời gian lũ (`0h → +72h`): nước đang ngập bao nhiêu ngay tại điểm đứng, mép nước ngập gần nhất cách bao nhiêu mét theo hướng nào, độ sâu cực đại và tỷ lệ ngập trong bán kính `500 m / 1 km / 3 km`.
5. **Xem trực tiếp tình hình Mưa & Gió tại chỗ** (lượng mưa `1h`, tích lũy `24h`, dự báo ngắn hạn, tốc độ gió `km/h`, hướng gió la bàn, gió giật `km/h`) thông qua API Open-Meteo thời gian thực.

---

## 2. Kiến Trúc Tổng Thể & Luồng Dữ Liệu

```mermaid
flowchart TD
    U["Người dùng mở trang web FVM 3D"] --> CONSENT{"Chính sách & Quyền định vị"}
    CONSENT -->|"Khởi tạo thụ động (từ địa chỉ truy cập)"| IP["Tầng 1: IP Geolocation Loader (Sai số ~5-50 km)"]
    CONSENT -->|"Bấm 'Định vị chính xác' / Cấp quyền"| GPS["Tầng 2: Browser Geolocation API (Sai số ~5-100 m)"]
    CONSENT -->|"Người dùng chấm/kéo thủ công"| PIN["Tầng 3: Ghim tọa độ thủ công trên bản đồ 3D"]

    IP --> STORE["AppStore: userLocation + accuracy_m + source"]
    GPS --> STORE
    PIN --> STORE

    STORE --> MAPLAYER["UserLocationController: Dấu chấm 3D + Vòng bán kính + Halo ngập"]
    STORE --> BOUNDS{"Kiểm tra trong khung bao raster KH-NT?"}

    BOUNDS -->|"Trong vùng mô phỏng"| FLOOD["HydroFloodSpreadEngine: Quét điểm đứng + Bán kính xung quanh"]
    BOUNDS -->|"Ngoài vùng mô phỏng"| OOB["Cảnh báo ngoài vùng thủy lực + Nút bay về KH-NT"]

    STORE --> WEATHER["WeatherApiLoader: Open-Meteo Mưa + Tốc độ/Hướng/Giật gió"]

    MAPLAYER -->|"Click dấu chấm / Bấm nút định vị"| FLY["flyTo(coords, zoom 15.2, pitch 65)"]
    FLOOD --> CARD["UserLocationInspectorCard (Ngập xung quanh + Mưa + Gió)"]
    OOB --> CARD
    WEATHER --> CARD
```

---

## 3. Cơ Chế Thu Thập Địa Chỉ Truy Cập & Quyền Riêng Tư (Privacy-First)

### 3.1. Phân Tầng Thu Thập Vị Trí (3-Tier Resolution Strategy)

Trong thực tế hạ tầng mạng tại Việt Nam, địa chỉ IP (IPv4/IPv6 từ nhà mạng cố định hoặc 4G/5G) thường quy về trạm cổng cấp tỉnh hoặc đầu mối TP.HCM/Hà Nội nên không đủ chi tiết để kết luận ngập theo từng tuyến đường hay khu dân cư. Do đó hệ thống phân tách rõ **3 mức độ tin cậy**:

| Tầng | Nguồn thu thập | Cơ chế kỹ thuật | Độ chính xác điển hình | Cách hiển thị trên UI & Bản đồ |
| :---: | :--- | :--- | :---: | :--- |
| **Tầng 1** | **Địa chỉ truy cập (`ip`)** | Tra cứu tọa độ ước lượng từ IP truy cập (qua endpoint nội bộ đọc header mạng hoặc API GeoIP HTTPS không lưu vết). | `5 km – 50 km` | Vẽ dấu chấm + vòng sai số nét đứt lớn, gắn nhãn **`Ước lượng theo IP`**, gợi ý người dùng bấm nâng cấp GPS. |
| **Tầng 2** | **Định vị trình duyệt (`gps`)** | Gọi `navigator.geolocation.getCurrentPosition` (kèm `watchPosition` tùy chọn khi bật theo dõi di chuyển) với `enableHighAccuracy: true`. | `5 m – 100 m` | Dấu chấm sắc nét + vòng tròn bán kính khảo sát ngập (`500 m / 1 km / 3 km`), nhãn **`Vị trí GPS chính xác`**. |
| **Tầng 3** | **Ghim thủ công (`manual`)** | Người dùng bấm nút *"Chọn điểm đứng trên bản đồ"* rồi click trực tiếp lên nền địa hình 3D hoặc kéo marker. | Tuyệt đối (`~1 m`) | Cho phép kiểm tra nhà người thân / điểm thử nghiệm bất kỳ, nhãn **`Vị trí tự chọn`**. |

### 3.2. Nguyên Tắc Bảo Mật & Tuân Thủ Riêng Tư

1. **Giảm thiểu & Không lưu địa chỉ IP thô (`Raw IP Minimization`):** Nếu sử dụng endpoint backend để đọc header truy cập (`X-Forwarded-For` / `CF-Connecting-IP`), server chỉ chuyển đổi sang tọa độ làm tròn cấp khu vực (`lat, lon, city, region`) và **không lưu IP thô** vào `localStorage`, `IndexedDB` hay log gửi ra client.
2. **Minh bạch nguồn tọa độ & quyền từ chối:**
   - Lần đầu khởi tạo bằng IP Geolocation phải gắn rõ nhãn nguồn (*"Vị trí ước lượng từ kết nối mạng"*), kèm nút **Tắt / Ẩn vị trí** bất cứ lúc nào.
   - Kích hoạt **HTML5 Geolocation** luôn tuân theo hộp thoại cấp quyền gốc của trình duyệt (hoạt động trên `https://` hoặc `localhost`).
3. **Cache ngắn hạn phía client:** Lưu tạm kết quả phân giải IP tối đa `15 phút` trong [offlineCache.ts](file:///d:/projects/FVM/src/data/cache/offlineCache.ts) để tránh gọi API lặp lại khi chuyển tab hoặc re-render.

### 3.3. Xử Lý Trường Hợp Truy Cập Ngoài Phạm Vi Mô Phỏng Thủy Lực 3D

Dữ liệu DEM ([DemRepository.ts](file:///d:/projects/FVM/src/data/repositories/DemRepository.ts)) và lưới thủy lực kết nối ([HydroFloodSpreadEngine](file:///d:/projects/FVM/src/services/hydroFloodSpreadEngine.ts) trong [fvm_hydro_raster_meta.json](file:///d:/projects/FVM/public/data/hydro/fvm_hydro_raster_meta.json)) hiện phủ khung bao liên tỉnh **Khánh Hòa – Ninh Thuận**:
- Kinh độ (`west → east`): `108.5174°E` → `109.6682°E`
- Vĩ độ (`south → north`): `11.2996°N` → `12.8504°N`

Khi tọa độ người dùng thu được nằm **ngoài** khung bao này (`isInside === false`, ví dụ IP ISP đặt tại TP.HCM hoặc Hà Nội):
- **Bản đồ & Mưa/Gió vẫn hoạt động đầy đủ:** Dấu chấm vị trí người dùng vẫn hiển thị tại đúng tọa độ đó trên bản đồ nền thế giới, vẫn cho phép bay tới gần (`flyTo`) để xem **Mưa & Gió thực tế từ Open-Meteo** (vì Open-Meteo hỗ trợ toàn cầu).
- **Ngập lụt 3D hiển thị trung thực:** Thay vì báo nhầm *"Độ sâu ngập 0.0 m (An toàn)"*, thẻ thông tin hiển thị rõ trạng thái **`Ngoài phạm vi mô phỏng thủy lực 3D (Khánh Hòa – Ninh Thuận)`**, đồng thời cung cấp:
  1. Nút **"Bật GPS thực tế"** (hữu ích khi người dùng đang ở Khánh Hòa/Ninh Thuận nhưng IP ISP bị định tuyến qua tỉnh khác).
  2. Nút **"Bay về vùng mô phỏng Khánh Hòa – Ninh Thuận"** (khôi phục về `DEFAULT_CAMERA` trong [useMapNavigation.ts](file:///d:/projects/FVM/src/map/hooks/useMapNavigation.ts) hoặc trung tâm khu vực gần nhất).

---

## 4. Hiển Thị Dấu Chấm 3D & Cơ Chế "Bay Tới Gần" Trên Bản Đồ

### 4.1. Kiến Trúc Layer WebGL Trong MapLibre GL JS

Để dấu chấm định vị mượt ở `60 FPS` khi xoay nghiêng địa hình 3D (`pitch 62°–70°`) và không bị che khuất bởi mặt nước lũ [WaterSurface3DLayer.ts](file:///d:/projects/FVM/src/map/layers/WaterSurface3DLayer.ts), cần tạo bộ điều khiển riêng `src/map/controllers/userLocationController.ts` quản lý source `fvm-user-location-src` gồm các lớp sau (chèn **trên** lớp `WATER_SURFACE_3D` `fvm-water-surface-3d-layer` và `FLOOD_FILL`, **dưới** lớp nhãn `hydrology-label-layer`):

| ID Layer | Loại MapLibre | Vai trò trực quan | Quy tắc đổi màu theo trạng thái |
| :--- | :--- | :--- | :--- |
| `user-loc-radius-fill` | `fill` | Đĩa bán kính khảo sát ngập quanh người dùng (`500 m / 1 km / 3 km`) | Xanh lơ nhạt (`rgba(56, 189, 248, 0.08)`) nếu xung quanh khô; hổ phách/đỏ nhạt nếu phát hiện điểm ngập trong bán kính |
| `user-loc-radius-line` | `line` | Đường viền nét đứt đánh dấu ranh giới bán kính quét | `#38bdf8` (khô) / `#f59e0b` (có ngập lân cận) / `#ef4444` (ngập tại chỗ) |
| `user-loc-accuracy-ring` | `fill` / `line` | Vòng sai số định vị thực tế (nhỏ với GPS, lớn với IP) | `#94a3b8` mờ `15%` |
| `user-loc-pulse-halo` | `circle` | Vòng hào quang xung quanh dấu chấm định vị | Nhấp nháy/tỏa sáng nhẹ quanh tâm định vị |
| `user-loc-dot` | `circle` | **Dấu chấm định vị trung tâm** nổi bật trên sa bàn 3D | Lõi xanh cyan `#0ea5e9` (an toàn) / cam `#f97316` (nước sát nhà) / đỏ `#ef4444` (đang ngập tại điểm đứng), viền trắng `#ffffff` dày `2.5 px` |
| `user-loc-wind-arrow` | `symbol` | Mũi tên hướng gió xoay theo góc `wind_direction_10m` đặt sát dấu chấm | Xoay `icon-rotate` theo góc thổi thực tế |

### 4.2. Cơ Chế "Bay Tới Gần" (`Fly-To User Location`)

Sử dụng trực tiếp hàm `flyTo` sẵn có trong [useMapNavigation.ts](file:///d:/projects/FVM/src/map/hooks/useMapNavigation.ts) và [TerrainMapEngine.tsx](file:///d:/projects/FVM/src/components/TerrainMapEngine.tsx):

- **3 điểm kích hoạt đồng nhất:**
  1. Bấm nút biểu tượng định vị (`LocateFixed`) đặt trong [CameraCluster.tsx](file:///d:/projects/FVM/src/components/map-hud/CameraCluster.tsx) (cạnh nút la bàn và zoom góc phải dưới).
  2. Click trực tiếp lên **dấu chấm vị trí** (`user-loc-dot`) ngay trên bản đồ 3D.
  3. Bấm nút **"Bay tới vị trí của tôi"** trên thẻ `UserLocationInspectorCard` hoặc trên thanh điều hướng nhanh.
- **Tham số bay cận cảnh đề xuất:**
  - `center`: `[userLon, userLat]`
  - `zoom`: `15.2` đối với nguồn `gps` hoặc `manual` (đủ gần để quan sát từng ô lưới thủy lực `~92.77 m`, mặt nước B-Spline và địa hình dốc quanh điểm đứng); tự động dùng `zoom: 12.2` nếu đang ở nguồn `ip` có `accuracyMeters > 3000` để bao quát vòng sai số.
  - `pitch`: `65°` (góc nghiêng sa bàn 3D để quan sát độ dốc địa hình & chiều cao dâng của nước).
  - `bearing`: `-15°` (hoặc xoay nhẹ về hướng mép nước ngập gần nhất để người dùng quan sát rõ nguồn nước đang tiến tới).
  - `duration`: `1800 – 2200 ms`, `essential: true`.

---

## 5. Mô Hình Tính Lượng Nước Ngập Lụt Xung Quanh Người Dùng

Một điểm đứng của người dùng (ví dụ nền nhà cao hơn mặt đường `0.6 m`) có thể vẫn khô ở thời điểm `+6h`, nhưng khu vực cách đó `150 – 400 m` đã ngập sâu `1.2 m`. Vì vậy ngoài độ sâu tại đúng chân người dùng, hệ thống cần **quét vùng lân cận theo bán kính** trực tiếp trên bộ nhớ RAM của [hydroFloodSpreadEngine.ts](file:///d:/projects/FVM/src/services/hydroFloodSpreadEngine.ts).

### 5.1. Thuật Toán `scanFloodAroundPoint` (Độ Trễ `< 0.5 ms`)

Lưới raster kết nối Priority-Flood có kích thước `1861 x 1381` (`cellMeters ≈ 92.77 m`).
Với bán kính khảo sát mặc định `R = 1000 m` (khoảng `±11` ô theo hai trục, tương ứng tối đa `~380` ô trong hình tròn):

1. Đồng bộ trường ngập ở mốc `timelineHour` và kịch bản `whatIfScenario` hiện hành bằng `hydroFloodSpreadEngine.updateFloodField(timelineHour, scenario)` (dùng cache signature nên khi mốc thời gian không đổi, chi phí cập nhật gần như `0 ms`).
2. Tính thông số **tại đúng điểm đứng** qua `hydroFloodSpreadEngine.evaluatePoint(lon, lat, timelineHour, scenario)`:
   - `demElevation_m`: Cao độ nền đất tại chân người dùng.
   - `depth_m`: Độ sâu ngập ngay tại vị trí đứng (`0 m` nếu khô).
   - `wse_m`: Cao trình mặt nước tại vị trí.
   - `spillThresholdRise_m`: Ngưỡng nước sông cần dâng thêm (`m`) để bắt đầu tràn tới vị trí đứng (cho biết người dùng đang *"an toàn hơn ngưỡng tràn bao nhiêu mét"*).
   - `flowVelocity_mps`, `arrivalHours`, `stationId`.
3. Duyệt các ô `(r, c)` trong hình tròn bán kính `R`:
   - Đếm số ô đất có `depth > 0.05 m` (`floodedCells`) trên tổng số ô đất hợp lệ trong vòng tròn (`landCells`, loại bỏ ô biển `seedCode === 3`) để tính **tỷ lệ ngập xung quanh (`%`)** và **diện tích ngập (`ha`)**.
   - Tìm ô ngập có **khoảng cách ngắn nhất** tới vị trí đứng để xác định **`nearestFloodDistanceM`** và **`nearestFloodDirectionVi`** (8 hướng: *Bắc, Đông Bắc, Đông, Đông Nam, Nam, Tây Nam, Tây, Tây Bắc*).
   - Ghi nhận **độ sâu cực đại xung quanh (`maxDepthM`)** và phân bổ ngập theo **8 hướng la bàn quanh người dùng** (cho biết hướng nào đang khô ráo để di chuyển, hướng nào có nước dâng).

### 5.2. Liên Kết Dữ Liệu Giao Diện Đọc Ngập Xung Quanh

Các chỉ số trả về cho UI (`NearbyFloodSummary`) được diễn giải trực quan:

- **Trạng thái ngay tại chỗ:** *"Khô ráo (Cao độ nền +4.2 m, an toàn hơn ngưỡng tràn 1.6 m)"* hoặc *"Đang ngập 0.85 m (Dòng chảy 0.82 m/s)"*.
- **Khoảng cách tới vùng ngập gần nhất:** *"Mép nước ngập cách bạn ~280 m về hướng Đông Bắc (sâu tối đa 1.35 m)"*.
- **Mức độ ngập trong bán kính `1 km`:** Thanh tiến trình phần trăm diện tích ngập (`18.4% khu vực lân cận bị ngập • 58 ha`).
- **Đồng bộ thanh dòng thời gian:** Khi người dùng kéo [FutureTimelineBar.tsx](file:///d:/projects/FVM/src/components/FutureTimelineBar.tsx) (`0h → +6h → +24h → +48h`) hoặc chạy mô phỏng trong [AIWhatIfSimulatorModal.tsx](file:///d:/projects/FVM/src/components/AIWhatIfSimulatorModal.tsx), dấu chấm giữ nguyên vị trí trong khi vòng tròn bán kính và toàn bộ thông số ngập xung quanh **cập nhật tức thời theo từng giờ**.

---

## 6. Cơ Chế Xem Mưa & Gió Tại Vị Trí Người Dùng (Open-Meteo Point Weather)

### 6.1. Mở Rộng `WeatherApiLoader` Cho Dữ Liệu Gió & Mưa Chi Tiết Tại Điểm

Hiện tại [weatherApiLoader.ts](file:///d:/projects/FVM/src/data/loaders/weatherApiLoader.ts) gọi `Open-Meteo` cho 11 vùng cố định (`REGIONAL_AREAS_CONFIG`) và mới lấy `wind_speed_10m` trong `current` (chưa lấy `wind_direction_10m`, `wind_gusts_10m` và chuỗi gió theo giờ). Để phục vụ đúng tọa độ người dùng tại bất kỳ điểm nào, bổ sung phương thức `WeatherApiLoader.fetchPointRainWind(lat, lon)`:

- **URL truy vấn Open-Meteo (0 API Key):**
  ```text
  https://api.open-meteo.com/v1/forecast
    ?latitude={lat}&longitude={lon}
    &current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,showers,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m
    &hourly=precipitation,rain,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m
    &wind_speed_unit=kmh
    &timezone=Asia%2FBangkok
    &forecast_days=2
  ```
- **Cache & Fallback:**
  - Lưu đệm theo khóa làm tròn tọa độ `fvm_point_weather_${lat.toFixed(2)}_${lon.toFixed(2)}` (`~1.1 km`) trong [offlineCache.ts](file:///d:/projects/FVM/src/data/cache/offlineCache.ts) với `TTL = 10 phút` để di chuyển nhỏ không gọi API liên tục.
  - Nếu mất kết nối Internet: nội suy từ trạm đo mưa gần nhất trong [HydrologyRepository.ts](file:///d:/projects/FVM/src/data/repositories/HydrologyRepository.ts) hoặc fallback khu vực kèm cờ `isLive: false`.

### 6.2. Các Chỉ Số Mưa & Gió Hiển Thị Cho Người Dùng

| Nhóm thông số | Trường dữ liệu | Đơn vị & Diễn giải |
| :--- | :--- | :--- |
| **Mưa hiện thời** | `precipitation1hMm`, `rainState`, `weatherDescription` | `mm/h` + phân loại (*Tạnh ráo / Mưa nhẹ / Mưa vừa / Mưa to / Dông bão cực đoan*) giải mã bằng `decodeWmoWeatherCode` |
| **Tích lũy & Dự báo mưa** | `accumulated24hMm`, `forecast6hMm`, `forecast24hMm` | Tổng lượng mưa `24h` qua và dự báo `6h / 24h` tới |
| **Tốc độ gió & Gió giật** | `windSpeedKmh`, `windGustsKmh`, `beaufortLevel` | Gió duy trì tại độ cao `10 m` và gió giật cực đại (`km/h`), quy đổi **Cấp gió Beaufort** |
| **Hướng gió** | `windDirectionDeg`, `windDirectionVi` | Góc `0°–360°` quy đổi hướng tiếng Việt (*Bắc, Đông Bắc, Đông,...*) + xoay mũi tên quanh chấm 3D |
| **Diễn biến 12h tới** | `hourlyNext12h` | Chuỗi dự báo lượng mưa (`mm`) và tốc độ/hướng gió (`km/h`) theo giờ |

---

## 7. Cấu Trúc Mã Nguồn & Hợp Đồng Dữ Liệu Đề Xuất

Giữ nguyên kiến trúc 3 tầng sạch của FVM 3D và giới hạn [MapViewport.tsx](file:///d:/projects/FVM/src/map/MapViewport.tsx) dưới `200` dòng:

### 7.1. Danh Sách Tệp Dự Kiến Tạo Mới / Cập Nhật

| Tầng | Tệp | Trách nhiệm chính |
| :--- | :--- | :--- |
| **Types** | `src/types/location.types.ts` *(Mới)* | Định nghĩa `UserLocationSource`, `UserLocationPoint`, `NearbyFloodSummary`, `DirectionSectorRisk`, `PointWeatherWindSummary`. |
| **Data Loader** | `src/data/loaders/userLocationLoader.ts` *(Mới)* | Quản lý `resolveIpLocation()` (IP Geolocation + ẩn danh/cache + timeout) và `requestBrowserGeolocation()` (`navigator.geolocation` + xử lý từ chối quyền / timeout). |
| **Data Loader** | [src/data/loaders/weatherApiLoader.ts](file:///d:/projects/FVM/src/data/loaders/weatherApiLoader.ts) *(Mở rộng)* | Thêm `fetchPointRainWind(lat, lon)` với hướng gió `wind_direction_10m`, gió giật `wind_gusts_10m` và chuỗi `12h`. |
| **Domain Service** | [src/services/hydroFloodSpreadEngine.ts](file:///d:/projects/FVM/src/services/hydroFloodSpreadEngine.ts) *(Mở rộng)* | Thêm `scanFloodAroundPoint(lon, lat, radiusMeters, timelineHour, scenario)` quét bán kính và 8 hướng la bàn. |
| **State Store** | [src/store/useAppStore.ts](file:///d:/projects/FVM/src/store/useAppStore.ts) *(Mở rộng)* | Thêm `userLocation`, `userInspectionRadiusM`, `userFloodSummary`, `userPointWeather`, `showUserLocationDot`. |
| **Map Controller** | `src/map/controllers/userLocationController.ts` *(Mới)* | Render dấu chấm 3D, vòng bán kính quét, vòng sai số, mũi tên hướng gió, đổi màu theo ngập và xử lý click bay tới gần. |
| **UI Component** | `src/components/UserLocationInspectorCard.tsx` *(Mới)* | Thẻ nổi Glassmorphism hiển thị nguồn định vị (`IP / GPS / Tự chọn`), 2 khối **Ngập xung quanh** (`500m / 1km / 3km`) & **Mưa - Gió tại chỗ**, nút **Bay tới gần** & **Bật GPS chính xác**. |
| **UI Controls** | [src/components/map-hud/CameraCluster.tsx](file:///d:/projects/FVM/src/components/map-hud/CameraCluster.tsx) & [src/components/TerrainMapEngine.tsx](file:///d:/projects/FVM/src/components/TerrainMapEngine.tsx) *(Mở rộng)* | Gắn nút `LocateFixed` vào cụm camera, nối sự kiện click dấu chấm và đồng bộ tự động với `timelineHour` + `whatIfScenario`. |

### 7.2. Phác Thảo Interface Cốt Lõi (`src/types/location.types.ts`)

```typescript
export type UserLocationSource = 'ip' | 'gps' | 'manual';

export interface UserLocationPoint {
  lon: number;
  lat: number;
  source: UserLocationSource;
  accuracyMeters: number;
  label: string;           // VD: "TP. Nha Trang (Ước lượng IP)" hoặc "Vị trí GPS của bạn"
  provinceHint?: string;
  isInsideStudyDomain: boolean;
  updatedAtIso: string;
}

export interface DirectionSectorRisk {
  sector: 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';
  labelVi: string;         // VD: "Đông Bắc"
  minDistanceM: number | null;
  maxDepthM: number;
  floodedCells: number;
}

export interface NearbyFloodSummary {
  lon: number;
  lat: number;
  radiusMeters: 500 | 1000 | 3000;
  timelineHour: number;
  isInsideStudyDomain: boolean;
  isOcean: boolean;
  atPoint: {
    demElevationM: number;
    depthM: number;
    wseM: number;
    spillThresholdRiseM: number;
    flowVelocityMps: number;
    arrivalHours: number;
    status: 'dry' | 'shallow' | 'moderate' | 'deep';
  };
  around: {
    floodedPct: number;
    floodedAreaHa: number;
    maxDepthM: number;
    nearestFloodDistanceM: number | null;
    nearestFloodDirectionVi: string | null;
    nearestStationId: string;
    sectors: DirectionSectorRisk[];
  };
}

export interface PointWeatherWindSummary {
  lat: number;
  lon: number;
  temperatureC: number;
  apparentTemperatureC: number;
  humidityPct: number;
  precipitation1hMm: number;
  accumulated24hMm: number;
  forecast6hMm: number;
  forecast24hMm: number;
  rainState: 'dry' | 'light_rain' | 'moderate_rain' | 'heavy_rain' | 'torrential';
  weatherDescription: string;
  windSpeedKmh: number;
  windGustsKmh: number;
  windDirectionDeg: number;
  windDirectionVi: string;
  beaufortLevel: number;
  hourlyNext12h: Array<{
    timeIso: string;
    rainMm: number;
    windSpeedKmh: number;
    windDirectionDeg: number;
  }>;
  fetchedAt: string;
  isLive: boolean;
}
```

---

## 8. Bố Cục Giao Diện UI Đề Xuất (Không Chồng Chéo HUD Hiện Có)

Các vị trí UI đang dùng trong [TerrainMapEngine.tsx](file:///d:/projects/FVM/src/components/TerrainMapEngine.tsx):
- **Trên-trái (`top-16 left-4`):** [OpenMeteoLiveHUD.tsx](file:///d:/projects/FVM/src/components/map-hud/OpenMeteoLiveHUD.tsx)
- **Trên-phải (`top-16 right-4`):** [RightToolstripDock.tsx](file:///d:/projects/FVM/src/components/RightToolstripDock.tsx)
- **Dưới-trái (`bottom-3 left-4`):** Nút mở / thanh [FutureTimelineBar.tsx](file:///d:/projects/FVM/src/components/FutureTimelineBar.tsx)
- **Dưới-phải (`bottom-14 right-4` & `bottom-3 right-4`):** [CameraCluster.tsx](file:///d:/projects/FVM/src/components/map-hud/CameraCluster.tsx) & [ElevationHUD.tsx](file:///d:/projects/FVM/src/components/map-hud/ElevationHUD.tsx)

**Vị trí gắn kết tối ưu cho tính năng mới:**
1. **Nút thao tác nhanh (`LocateFixed`):** Đặt ngay trên đầu [CameraCluster.tsx](file:///d:/projects/FVM/src/components/map-hud/CameraCluster.tsx) với 3 trạng thái màu (`Chưa định vị` → `Đang dùng IP (gợi ý GPS)` → `Đã định vị GPS`) — bấm vào sẽ **bay tới dấu chấm** và mở thẻ chi tiết.
2. **Thẻ kiểm tra vị trí (`UserLocationInspectorCard`):** Neo gọn phía dưới [OpenMeteoLiveHUD.tsx](file:///d:/projects/FVM/src/components/map-hud/OpenMeteoLiveHUD.tsx) (có nút thu gọn/đóng để không che sa bàn và tự ẩn/thu nhỏ khi thanh `FutureTimelineBar` bung rộng), gồm 3 phần:
   - **Header vị trí:** Chấm tròn màu theo trạng thái + nhãn nguồn (`IP` / `GPS` / `Tự chọn`) + sai số + 2 nút **`Bay tới`** & **`GPS chính xác`**.
   - **Khối Ngập Lụt Xung Quanh:** Chọn bán kính `500 m | 1 km | 3 km`, hiển thị độ sâu tại chỗ, mép nước gần nhất cách bao nhiêu mét & hướng nào, phần trăm diện tích ngập và bản đồ radar 8 hướng mini.
   - **Khối Mưa & Gió Trực Tiếp:** Mưa `1h` / tích lũy `24h`, tốc độ gió + gió giật (`km/h`), hướng gió (`la bàn`) và dự báo `12h` tới.

---

## 9. Lộ Trình Thực Hiện & Tiêu Chuẩn Nghiệm Thu

### Giai đoạn 1: Tầng Dữ Liệu & Mô Hình Không Gian
- Tạo `src/types/location.types.ts` và `src/data/loaders/userLocationLoader.ts` (IP Geolocation fallback + Browser Geolocation + ẩn danh hóa địa chỉ truy cập).
- Bổ sung `WeatherApiLoader.fetchPointRainWind(lat, lon)` trong [weatherApiLoader.ts](file:///d:/projects/FVM/src/data/loaders/weatherApiLoader.ts).
- Bổ sung `scanFloodAroundPoint()` vào [hydroFloodSpreadEngine.ts](file:///d:/projects/FVM/src/services/hydroFloodSpreadEngine.ts) và tận dụng cache không lặp tính toán khi `timelineHour` không đổi.

### Giai đoạn 2: Tầng Bản Đồ 3D & Điều Hướng Camera
- Xây dựng `src/map/controllers/userLocationController.ts` dựng các lớp MapLibre (dấu chấm 3D nổi trên `WATER_SURFACE_3D`, vòng bán kính, vòng sai số, mũi tên hướng gió).
- Kết nối sự kiện click dấu chấm và nút `LocateFixed` trên [CameraCluster.tsx](file:///d:/projects/FVM/src/components/map-hud/CameraCluster.tsx) với `flyTo` cận cảnh (`zoom 15.2`, `pitch 65°`).

### Giai đoạn 3: Thẻ Giám Sát Ngập – Mưa – Gió & Đồng Bộ Timeline
- Tạo `UserLocationInspectorCard.tsx` và gắn vào [TerrainMapEngine.tsx](file:///d:/projects/FVM/src/components/TerrainMapEngine.tsx) (đồng bộ tự động khi `timelineHour` hoặc `whatIfScenario` thay đổi).
- Hoàn thiện thông báo ngoài vùng mô phỏng (`isInsideStudyDomain === false`) và chế độ ghim thử nghiệm vị trí bất kỳ trên bản đồ 3D.

### Giai đoạn 4: Kiểm Thử Bắt Buộc (`AGENTS.md`)
- Bổ sung kịch bản kiểm thử vào [scripts/test_all_features.ts](file:///d:/projects/FVM/scripts/test_all_features.ts):
  - Kiểm tra `scanFloodAroundPoint()` tại điểm khô ven vùng ngập (xác nhận tìm ra `nearestFloodDistanceM > 0` và hướng chính xác), tại điểm ngập sâu, tại vùng cô lập sau đê (giữ nguyên `0 m`), và tại tọa độ ngoài phạm vi Khánh Hòa – Ninh Thuận (`isInsideStudyDomain === false`).
  - Benchmark tốc độ quét bán kính `1 km` và `3 km` đảm bảo `< 1.0 ms/lượt` để không ảnh hưởng `60 FPS` khi tua Timeline.
- Chạy xác thực sau khi hoàn tất lập trình tính năng:
  - `npm.cmd run lint` (`0` lỗi TypeScript).
  - `npm.cmd run test:all` (`100%` các phân hệ `PASSED`, truy vấn DEM `< 0.01 ms`, GeoAI `< 50 ms`).
  - Giữ [src/map/MapViewport.tsx](file:///d:/projects/FVM/src/map/MapViewport.tsx) dưới `200` dòng và dung lượng `khanhhoa_ninhthuan_dem_grid.json` không vượt `3.0 MB`.
