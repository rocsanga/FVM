# KẾ HOẠCH CƠ CHẾ ĐỊNH VỊ CHÍNH XÁC, HIỂN THỊ DẤU CHẤM 3D & GIÁM SÁT NGẬP LỤT – MƯA – GIÓ TẠI VỊ TRÍ NGƯỜI DÙNG

**Phiên bản thiết kế:** `v1.1` (Strict GPS + Opt-In HUD)  
**Phạm vi áp dụng:** Hệ thống FVM 3D (`Khánh Hòa & Ninh Thuận` + tra cứu khí tượng toàn cầu qua Open-Meteo)  
**Kiến trúc chuẩn:** Clean 3-Tier Architecture (`Data Layer` → `Hydrologic/Hydraulic Model Layer` → `MapLibre 3D & UI Presentation Layer`)

---

## 1. Mục Tiêu & Quy Tắc Trải Nghiệm Người Dùng (UX Rules)

1. **Không sử dụng định vị IP thiếu chính xác:** Loại bỏ hoàn toàn tra cứu IP công cộng (vốn thường sai lệch `5–50 km` theo trạm ISP). Hệ thống chỉ sử dụng **HTML5 Geolocation độ chính xác cao (`enableHighAccuracy: true, maximumAge: 0`)** hoặc **Ghim tọa độ thủ công chính xác trên bản đồ 3D**.
2. **Hỏi người dùng khi mở trang web (`pending` → `accepted` / `declined`):**
   - Lúc mới mở trang web, hộp thoại [UserLocationConsentPrompt.tsx](file:///d:/projects/FVM/src/components/UserLocationConsentPrompt.tsx) cho phép người dùng chọn **"Bật Vị Trí"** hoặc **"Không"**.
   - **Nếu chọn "Không" (hoặc chưa chọn):** **Ẩn hết toàn bộ HUD về vị trí** (ẩn chip `📍 Vị trí của tôi`, ẩn nút `LocateFixed` trên [CameraCluster.tsx](file:///d:/projects/FVM/src/components/map-hud/CameraCluster.tsx), ẩn thẻ [UserLocationInspectorCard.tsx](file:///d:/projects/FVM/src/components/UserLocationInspectorCard.tsx) và tắt toàn bộ lớp chấm 3D trên bản đồ).
   - **Nếu chọn "Bật Vị Trí":** Gắn chấm vị trí 3D lên bản đồ và hiển thị các nút chọn vị trí (`📍 Vị trí của tôi`, nút `LocateFixed`, chấm 3D có thể click) **để người dùng tự chủ động bấm xem — tuyệt đối không tự động bật bung bảng chi tiết hay cướp góc nhìn camera**.
3. **Bay tới gần & Xem ngập – mưa – gió:** Khi người dùng chủ động click vào chấm 3D, chip `📍 Vị trí của tôi`, hoặc nút `LocateFixed`, camera bay cận cảnh (`flyTo` tới `zoom 15.2, pitch 65°`) và mở thẻ [UserLocationInspectorCard.tsx](file:///d:/projects/FVM/src/components/UserLocationInspectorCard.tsx) hiển thị mức ngập lụt xung quanh theo 8 hướng và dữ liệu Mưa – Gió thực tế từ Open-Meteo.

---

## 2. Kiến Trúc & Luồng Dữ Liệu Thực Tế

```mermaid
flowchart TD
    U["Mở trang web FVM 3D (consent = 'pending')"] --> PROMPT["UserLocationConsentPrompt: Bật vị trí hay Không?"]
    PROMPT -->|"Chọn 'Không'"| HIDE["consent = 'declined': Ẩn toàn bộ HUD & lớp chấm 3D"]
    PROMPT -->|"Chọn 'Bật Vị Trí'"| GPS["requestBrowserGeolocation (enableHighAccuracy: true, maximumAge: 0)"]

    GPS -->|"Thành công"| DOT["Hiển thị chấm 3D + Nút chọn HUD (Không tự bật bảng chi tiết)"]
    GPS -->|"Thất bại / Từ chối quyền"| RECOVER["Cho phép Thử lại GPS / Ghim Điểm trên bản đồ 3D / Ẩn vị trí"]
    RECOVER -->|"Người dùng ghim trên bản đồ"| PIN["Manual Pin (sai số ~5 m)"]

    DOT -->|"Người dùng bấm chấm 3D / nút 'Vị trí của tôi' / LocateFixed"| FLY["flyTo(coords, zoom 15.2, pitch 65) + Mở UserLocationInspectorCard"]
    PIN --> FLY

    FLY --> FLOOD["HydroFloodSpreadEngine.scanFloodAroundPoint (500m / 1km / 3km, 8 hướng)"]
    FLY --> WEATHER["WeatherApiLoader.fetchPointRainWind (Mưa, Hướng/Tốc độ/Giật gió)"]
```

---

## 3. Cơ Chế Định Vị Chính Xác & Xử Lý Ngoài Vùng

- **Tầng GPS Trình Duyệt (`gps`):** Gọi `navigator.geolocation.getCurrentPosition` với `enableHighAccuracy: true`, `maximumAge: 0`, `timeout: 15000` trong [userLocationLoader.ts](file:///d:/projects/FVM/src/data/loaders/userLocationLoader.ts) để buộc thiết bị dùng GPS/GNSS/Wi-Fi thực tế mới nhất.
- **Tầng Ghim Thủ Công (`manual`):** Nếu máy tính để bàn không có GPS phần cứng (thiết bị trả về `accuracyMeters > 300 m` hoặc báo `position_unavailable`), thẻ [UserLocationInspectorCard.tsx](file:///d:/projects/FVM/src/components/UserLocationInspectorCard.tsx) cảnh báo rõ sai số và cung cấp nút **"Ghim Điểm"** cho phép nhấp trực tiếp lên nền địa hình 3D để đặt vị trí chuẩn xác 100%.
- **Ngoài phạm vi Khánh Hòa – Ninh Thuận (`isInsideStudyDomain === false`):** Lưới thủy lực [hydroFloodSpreadEngine.ts](file:///d:/projects/FVM/src/services/hydroFloodSpreadEngine.ts) phủ khung bao `108.5174°E–109.6682°E, 11.2996°N–12.8504°N`. Ngoài vùng này, hệ thống vẫn vẽ chấm 3D + hiển thị Mưa & Gió toàn cầu từ Open-Meteo, đồng thời thông báo ngoài phạm vi mô phỏng lũ 3D và cung cấp nút **"Bay Về Vùng Mô Phỏng Khánh Hòa – Ninh Thuận"**.

---

## 4. Các Thành Phần Đã Triển Khai Trong Dự Án

| Tầng | Tệp | Trách nhiệm |
| :--- | :--- | :--- |
| **Types** | [src/types/location.types.ts](file:///d:/projects/FVM/src/types/location.types.ts) | Giao ước `UserLocationConsent` (`pending`/`accepted`/`declined`), `UserLocationSource` (`gps`/`manual`), `NearbyFloodSummary`, `PointWeatherWindSummary`. |
| **Data Loader** | [src/data/loaders/userLocationLoader.ts](file:///d:/projects/FVM/src/data/loaders/userLocationLoader.ts) | `requestBrowserGeolocation`, `watchBrowserGeolocation`, `createUserLocationPoint`, `isInsideHydroDomain`, `getFlyZoomForUserLocation`. |
| **Data Loader** | [src/data/loaders/weatherApiLoader.ts](file:///d:/projects/FVM/src/data/loaders/weatherApiLoader.ts) | `WeatherApiLoader.fetchPointRainWind(lat, lon)` kèm `wind_direction_10m`, `wind_gusts_10m`, cấp Beaufort và chuỗi `12h`. |
| **Domain Service** | [src/services/hydroFloodSpreadEngine.ts](file:///d:/projects/FVM/src/services/hydroFloodSpreadEngine.ts) | `scanFloodAroundPoint(lon, lat, radiusMeters, timelineHour, scenario)` quét bán kính và 8 hướng la bàn trong `< 1 ms`. |
| **State Store** | [src/store/useAppStore.ts](file:///d:/projects/FVM/src/store/useAppStore.ts) | Trạng thái `userLocationConsent`, `userLocation`, `userFloodSummary`, `userPointWeather`, `userInspectionRadiusM`. |
| **Map Controller** | [src/map/controllers/userLocationController.ts](file:///d:/projects/FVM/src/map/controllers/userLocationController.ts) | Lớp MapLibre WebGL nổi trên [WaterSurface3DLayer.ts](file:///d:/projects/FVM/src/map/layers/WaterSurface3DLayer.ts): `user-loc-dot`, `user-loc-pulse-halo`, `user-loc-radius-fill/line`, `user-loc-accuracy-*`, `user-loc-wind-arrow`. |
| **Map Hook** | [src/map/hooks/useUserLocationMonitor.ts](file:///d:/projects/FVM/src/map/hooks/useUserLocationMonitor.ts) | Điều phối lựa chọn `Có/Không`, cập nhật quét ngập theo `timelineHour` + `whatIfScenario`, ghim tay và `flyTo`. |
| **UI Components** | [src/components/UserLocationConsentPrompt.tsx](file:///d:/projects/FVM/src/components/UserLocationConsentPrompt.tsx) & [src/components/UserLocationInspectorCard.tsx](file:///d:/projects/FVM/src/components/UserLocationInspectorCard.tsx) | Hộp thoại chọn bật/tắt vị trí khi mở trang & Thẻ xem ngập 8 hướng + Mưa/Gió khi người dùng chọn mở. |
| **UI Integration** | [src/components/map-hud/CameraCluster.tsx](file:///d:/projects/FVM/src/components/map-hud/CameraCluster.tsx), [src/components/map-hud/MapLiveTelemetryHUD.tsx](file:///d:/projects/FVM/src/components/map-hud/MapLiveTelemetryHUD.tsx), [src/components/TerrainMapEngine.tsx](file:///d:/projects/FVM/src/components/TerrainMapEngine.tsx) | Ẩn toàn bộ HUD vị trí khi chưa đồng ý hoặc chọn "Không"; hiển thị nút định vị & chip khi đồng ý. |
