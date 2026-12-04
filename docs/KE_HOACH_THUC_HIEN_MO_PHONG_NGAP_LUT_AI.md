# 📋 BẢN KẾ HOẠCH HÀNH ĐỘNG DÀNH CHO AI / KỸ SƯ THỰC HIỆN TÍNH NĂNG MÔ PHỎNG NGẬP LỤT THỜI GIAN THỰC & CẢNH BÁO ĐIỂM NGUY HIỂM 3D (FVM SYSTEM)

> **Dự án**: Bản đồ 3D Thủy văn, Địa hình & Mô phỏng ngập lụt liên tỉnh Khánh Hòa - Ninh Thuận (FVM 3D)  
> **Phiên bản kế hoạch**: v1.0 - Sẵn sàng cho AI Agent hoặc Lập trình viên thực hiện trực tiếp  
> **Mục tiêu cốt lõi**:
> 1. Mô phỏng khối ngập lụt thời gian thực với **kích thước thực tế** (Cao trình Z, Độ sâu ngập $h$, Diện tích $S$, Thể tích khối nước $V$, Vận tốc dòng chảy $v$).
> 2. Tính năng **Điểm ngập lụt nguy hiểm** (Tự động kích hoạt **Dấu chấm đỏ nhấp nháy phát xung radar** kèm chân neo 3D và điều hướng sơ tán).
> 3. Tích hợp dữ liệu thềm lục địa đo sâu **GEBCO 2026** và vết ngập radar **Sentinel-1 SAR** để hoàn thiện điều kiện biên thoát lũ và rốn lũ lịch sử.

---

## 🏗️ 1. TỔNG QUAN KIẾN TRÚC HỆ THỐNG & DÒNG DỮ LIỆU

```mermaid
flowchart TD
    subgraph S1 ["TẦNG 1: DỮ LIỆU ĐẦU VÀO (INGESTION LAYER)"]
        D1["Địa hình DEM 30m + Đo sâu GEBCO 2026"]
        D2["Trắc diện lòng dẫn 5 trạm + Định luật Leopold-Maddock"]
        D3["Dòng Telemetry Trạm Mưa & Mực nước H(t) thời gian thực"]
        D4["Vết ngập Sentinel-1 SAR (Ground Truth 82.4 km²)"]
        D5["Danh mục 14+ Điểm hạ tầng xung yếu POI"]
    end

    subgraph S2 ["TẦNG 2: ĐỘNG CƠ TÍNH TOÁN (ENGINE & BACKEND SERVICE)"]
        E1["Service Giao thoa Topo-Bathy (DEM + GEBCO)"]
        E2["Mô hình Fast-AI / HAND tính trường độ sâu h(x,y) < 1s"]
        E3["Bộ quy tắc kích hoạt Hotspot: h >= 1.0m, v x h >= 0.6 m²/s"]
        E4["Thuật toán tìm đường sơ tán kiên cố gần nhất (Safe Haven Router)"]
    end

    subgraph S3 ["TẦNG 3: KẾT XUẤT WEBGL 3D (PRESENTATION LAYER)"]
        UI1["Mặt nước ngập 3D Polygon Extrusion theo độ sâu h thật"]
        UI2["Shader sóng nước vật lý + Hạt vector vận tốc dòng chảy"]
        UI3["Dấu chấm đỏ phát xung radar (@keyframes radarPulse)"]
        UI4["Thẻ nổi 3D Billboard hiển thị thông tin & dẫn đường sơ tán"]
    end

    S1 --> S2
    S2 --> S3
```

---

## 📅 2. BỐN GIAI ĐOẠN THỰC HIỆN CHI TIẾT (ACTIONABLE PHASES)

### 🔹 GIAI ĐOẠN 1: CHUẨN BỊ DỮ LIỆU & GHÉP NỐI ĐỊA HÌNH - ĐO SÂU (DATA PIPELINE)
> **Mục tiêu**: Hợp nhất độ cao đất liền với độ sâu đáy biển GEBCO 2026 để làm phẳng biên thoát lũ cửa sông; cấu trúc danh mục điểm đen ngập lụt.

- [ ] **Nhiệm vụ 1.1**: Viết script xử lý raster `scripts/process_gebco_topobathy.py`:
  - Đọc file `data/gebco/gebco_2026_n13.204_s10.741_w108.029_e110.535_ascii.asc`.
  - Trích xuất dải đo sâu ven bờ (độ sâu từ $0\text{ m}$ đến $-50\text{ m}$) tại 3 cửa sông trọng điểm:
    * Cửa Sông Cái Nha Trang (Cửa Lớn, Cửa Bé - Vịnh Nha Trang).
    * Cửa Sông Dinh Phan Rang (Đông Hải, An Hải).
    * Đầm Thủy Triều - Vịnh Cam Ranh.
  - Xuất ra tệp JSON nén nhẹ: `public/data/hydro/gebco_coastal_bathymetry_zones.json` ($< 50\text{ KB}$) để Web runtime tải siêu tốc.
- [ ] **Nhiệm vụ 1.2**: Cập nhật danh mục điểm hạ tầng nguy cơ ngập `public/data/critical_infrastructure_poi.json`:
  - Bổ sung các điểm đen ngập lụt đô thị thực tế:
    * Ngã ba Cây Dừa - Đường 23/10 (Nha Trang).
    * Khu trũng Chợ Mới - Xã Vĩnh Ngọc (Nha Trang).
    * Đường 2/4 - Cầu Chợ Xóm Mới.
    * Ngã tư Đạo Long - Cầu Phan Rang (Ninh Thuận).
  - Schema mỗi điểm cần có: `{ id, name, type, coordinates: [lon, lat], base_elevation_m, critical_depth_threshold_m, affected_households }`.
- [ ] **Nhiệm vụ 1.3**: Tích hợp vết ngập Sentinel-1 SAR:
  - Sử dụng `public/data/hydro/sentinel1_flood_extent.json` (3 vùng ngập 82.4 km²) làm lớp mặt nạ ranh giới lũ lịch sử để neo các vùng rủi ro.

---

### 🔹 GIAI ĐOẠN 2: PHÁT TRIỂN SERVICE TÍNH TOÁN LŨ THỜI GIAN THỰC & BỘ KÍCH HOẠT CHẤM ĐỎ
> **Mục tiêu**: Cung cấp API/Service tính toán độ sâu ngập kích thước thực tế và quét điều kiện kích hoạt dấu chấm đỏ trong $< 5\text{ ms}$.

- [ ] **Nhiệm vụ 2.1**: Cập nhật Service `services/floodForecastingService.ts`:
  - **Thuật toán khôi phục độ sâu thực tế ($h$)**:
    $$h(x, y) = \max\left(0, Z_{water\_surface}(t) - Z_{DEM}(x, y)\right)$$
    Trong đó $Z_{water\_surface}(t)$ được nội suy từ mực nước trạm thủy văn đo thời gian thực hoặc dự báo lũ 5 mốc (+1h, +3h, +6h, +12h, +24h).
  - **Tính thể tích khối nước ngập thực tế ($V$)**:
    $$V = \sum_{i=1}^{N} h_i \times \Delta x \times \Delta y \quad (\text{đơn vị: triệu m}^3)$$
- [ ] **Nhiệm vụ 2.2**: Xây dựng Engine phát hiện Điểm ngập nguy hiểm `services/hazardHotspotDetector.ts`:
  - Hàm `detectCriticalHotspots(floodZones, telemetryData, poiList)` quét toàn bộ các điểm POI:
    1. Kiểm tra độ sâu ngập: $h_{poi} \ge 1.0\text{ m} \rightarrow$ **Trạng thái: BÁO ĐỘNG ĐỎ (CRITICAL_RED)**.
    2. Kiểm tra chỉ số thủy nguy cấp: $v_{poi} \times h_{poi} \ge 0.6\text{ m}^2/\text{s} \rightarrow$ **BÁO ĐỘNG ĐỎ CUỐN TRÔI**.
    3. Kiểm tra tốc độ nước dâng: $\Delta h / \Delta t \ge 0.5\text{ m/h} \rightarrow$ **BÁO ĐỘNG ĐỎ LŨ QUÉT**.
    4. Nếu $0.5\text{ m} \le h < 1.0\text{ m} \rightarrow$ Cảnh báo cam (WARNING_ORANGE).
    5. Nếu $0.2\text{ m} \le h < 0.5\text{ m} \rightarrow$ Chú ý vàng (ATTENTION_YELLOW).
- [ ] **Nhiệm vụ 2.3**: Viết Unit Test tự động cho Engine:
  - Đảm bảo thời gian tính toán cho 100 điểm POI $< 2\text{ ms}$.

---

### 🔹 GIAI ĐOẠN 3: XÂY DỰNG GIAO DIỆN & LỚP HIỂN THỊ WEBGL 3D (UI/UX & SHADER)
> **Mục tiêu**: Tạo lớp hiển thị mặt nước 3D kích thước thật và các dấu chấm đỏ nhấp nháy phát xung radar nổi bật trên bản đồ.

- [ ] **Nhiệm vụ 3.1**: Nâng cấp Component `src/components/FloodHazardLayer.tsx` hoặc `src/components/Hydro3DEngineLayers.tsx`:
  - Tạo Layer hiển thị mặt nước ngập dạng **3D Polygon Extrusion**:
    * Độ cao đỉnh mặt nước: `fill-extrusion-height` $= Z_{DEM} + h$.
    * Độ cao đáy: `fill-extrusion-base` $= Z_{DEM}$.
    * Màu sắc theo độ sâu ngập: Xanh ngọc nhạt ($h < 0.5\text{ m}$), Xanh dương ($0.5 \le h < 1.5\text{ m}$), Xanh đậm pha tím ($h \ge 1.5\text{ m}$).
- [ ] **Nhiệm vụ 3.2**: Xây dựng Component Dấu Chấm Đỏ `src/components/HazardHotspotBeaconLayer.tsx`:
  - Dựng marker 3D MapLibre sử dụng cấu trúc HTML/CSS:
    ```html
    <div class="hazard-beacon-container">
      <div class="radar-pulse-ring ring-1"></div>
      <div class="radar-pulse-ring ring-2"></div>
      <div class="radar-pulse-ring ring-3"></div>
      <div class="beacon-red-core"></div>
      <div class="beacon-stem-line"></div>
    </div>
    ```
  - CSS Animation nhấp nháy phát xung radar:
    ```css
    @keyframes radarPulse {
      0% { transform: scale(0.5); opacity: 1; }
      100% { transform: scale(3.5); opacity: 0; }
    }
    .beacon-red-core {
      width: 14px; height: 14px;
      background: #ef4444;
      border: 2px solid #ffffff;
      border-radius: 50%;
      box-shadow: 0 0 15px #ef4444, 0 0 30px #dc2626;
    }
    ```
- [ ] **Nhiệm vụ 3.3**: Tích hợp Thẻ tác chiến & Dẫn đường sơ tán (SitRep Modal / Hover Card):
  - Khi người dùng rê chuột hoặc click vào Dấu Chấm Đỏ:
    * Bật Thẻ nổi hiển thị: **Tên vị trí**, **Mức ngập hiện tại ($h$ mét)**, **Vận tốc nước chảy ($v$ m/s)**, **Dân số đang bị cô lập**.
    * Tự động vẽ tuyến đường line màu xanh lá dẫn từ điểm chấm đỏ đến **Điểm sơ tán kiên cố cao ráo gần nhất** (từ dữ liệu `evacuation_shelters_verified.json`).

---

### 🔹 GIAI ĐOẠN 4: KIỂM THỬ HỆ THỐNG, BENCHMARK HIỆU NĂNG & NGHIỆM THU
> **Mục tiêu**: Đảm bảo tuân thủ 100% quy tắc kiểm thử trong `AGENTS.md`.

- [ ] **Nhiệm vụ 4.1**: Tích hợp bài test mới vào bộ kiểm thử chung:
  - Bổ sung test suite cho `HazardHotspotBeaconLayer` và `GEBCO Coastal Boundary` vào `scripts/test_all_features.ts`.
- [ ] **Nhiệm vụ 4.2**: Chạy kiểm thử tự động toàn diện:
  - Chạy lệnh bắt buộc:
    ```powershell
    npm.cmd run test:all
    ```
    *Tiêu chí*: Toàn bộ các phân hệ đạt **100% PASSED (0 lỗi)**.
  - Chạy kiểm tra kiểu dữ liệu tĩnh:
    ```powershell
    npm.cmd run lint
    ```
    *Tiêu chí*: 0 lỗi cảnh báo TypeScript (`tsc --noEmit`).
- [ ] **Nhiệm vụ 4.3**: Benchmark hiệu năng:
  - Đo độ trễ truy vấn độ cao kết hợp Topo-Bathy: $< 0.01\text{ ms/truy vấn}$.
  - Thời gian phản hồi tính toán Điểm Chấm Đỏ: $< 50\text{ ms}$.

---

## 💻 3. CODE MẪU CHI TIẾT ĐỂ BẮT TAY VÀO THỰC HIỆN NGAY

### Code Module: `services/hazardHotspotDetector.ts`
```typescript
/**
 * services/hazardHotspotDetector.ts
 * Bộ phát hiện Điểm ngập nguy hiểm & Kích hoạt Dấu chấm đỏ cảnh báo FVM 3D
 */

export interface CriticalHotspotPOI {
  id: string;
  name: string;
  type: 'school' | 'hospital' | 'bridge' | 'crossroad' | 'residential';
  coords: [number, number]; // [Lon, Lat]
  base_elevation_m: number;
  current_depth_m: number;
  flow_velocity_mps: number;
  hazard_index: number; // v * h (m2/s)
  water_rise_rate_mh: number; // dh/dt (m/h)
  alert_level: 'SAFE_GREEN' | 'ATTENTION_YELLOW' | 'WARNING_ORANGE' | 'CRITICAL_RED';
  trigger_reason?: string;
  affected_households: number;
  nearest_safe_haven: {
    id: string;
    name: string;
    distance_km: number;
    elevation_m: number;
  };
}

export class HazardHotspotDetector {
  public static readonly CRITICAL_DEPTH_THRESHOLD_M = 1.0;
  public static readonly CRITICAL_HAZARD_INDEX_M2S = 0.6; // v * h (Defra / ARR standard)
  public static readonly CRITICAL_RISE_RATE_MH = 0.5; // dh/dt

  public static evaluatePOI(
    poi: { id: string; name: string; type: any; coords: [number, number]; base_elevation_m: number; affected_households?: number },
    waterSurfaceLevel_m: number,
    velocity_mps: number,
    previousDepth_m: number,
    deltaTimeHours: number = 1.0,
    safeShelters: Array<{ id: string; name: string; coords: [number, number]; elevation_m: number }> = []
  ): CriticalHotspotPOI {
    // 1. Tính độ sâu ngập kích thước thực tế h = Z_water - Z_ground
    const current_depth_m = Math.max(0, parseFloat((waterSurfaceLevel_m - poi.base_elevation_m).toFixed(2)));
    const hazard_index = parseFloat((velocity_mps * current_depth_m).toFixed(2));
    
    // Tốc độ nước dâng
    const water_rise_rate_mh = deltaTimeHours > 0 
      ? parseFloat(((current_depth_m - previousDepth_m) / deltaTimeHours).toFixed(2)) 
      : 0;

    // 2. Logic kích hoạt Dấu chấm đỏ (Trigger Logic)
    let alert_level: CriticalHotspotPOI['alert_level'] = 'SAFE_GREEN';
    let trigger_reason = '';

    if (current_depth_m >= this.CRITICAL_DEPTH_THRESHOLD_M) {
      alert_level = 'CRITICAL_RED';
      trigger_reason = `Độ sâu ngập vượt ngưỡng nguy hiểm (${current_depth_m}m >= ${this.CRITICAL_DEPTH_THRESHOLD_M}m)`;
    } else if (hazard_index >= this.CRITICAL_HAZARD_INDEX_M2S) {
      alert_level = 'CRITICAL_RED';
      trigger_reason = `Tích số thủy lực cuốn trôi nguy cấp (v x h = ${hazard_index} m²/s >= ${this.CRITICAL_HAZARD_INDEX_M2S} m²/s)`;
    } else if (water_rise_rate_mh >= this.CRITICAL_RISE_RATE_MH && current_depth_m >= 0.3) {
      alert_level = 'CRITICAL_RED';
      trigger_reason = `Nước dâng đột biến lũ quét (+${water_rise_rate_mh} m/h)`;
    } else if (current_depth_m >= 0.5) {
      alert_level = 'WARNING_ORANGE';
      trigger_reason = `Ngập mức độ trung bình (${current_depth_m}m)`;
    } else if (current_depth_m >= 0.2) {
      alert_level = 'ATTENTION_YELLOW';
      trigger_reason = `Bắt đầu có ngập cục bộ (${current_depth_m}m)`;
    }

    // 3. Tìm điểm trú ẩn an toàn cao nhất gần nhất
    let nearest_safe_haven = { id: 'none', name: 'Đang rà soát', distance_km: 0, elevation_m: 50 };
    if (safeShelters.length > 0) {
      let minDst = Infinity;
      for (const sh of safeShelters) {
        // Haversine distance
        const dLat = (sh.coords[1] - poi.coords[1]) * Math.PI / 180;
        const dLon = (sh.coords[0] - poi.coords[0]) * Math.PI / 180;
        const a = Math.sin(dLat/2)**2 + Math.cos(poi.coords[1]*Math.PI/180) * Math.cos(sh.coords[1]*Math.PI/180) * Math.sin(dLon/2)**2;
        const dst = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        if (dst < minDst && sh.elevation_m > waterSurfaceLevel_m + 5) {
          minDst = dst;
          nearest_safe_haven = {
            id: sh.id,
            name: sh.name,
            distance_km: parseFloat(dst.toFixed(2)),
            elevation_m: sh.elevation_m
          };
        }
      }
    }

    return {
      id: poi.id,
      name: poi.name,
      type: poi.type,
      coords: poi.coords,
      base_elevation_m: poi.base_elevation_m,
      current_depth_m,
      flow_velocity_mps: velocity_mps,
      hazard_index,
      water_rise_rate_mh,
      alert_level,
      trigger_reason,
      affected_households: poi.affected_households || 150,
      nearest_safe_haven
    };
  }
}
```

---

## 🎯 4. TIÊU CHUẨN NGHIỆM THU (ACCEPTANCE CRITERIA)
1. **Về Kích Thước Thực Tế**:
   - Khi chọn một điểm bất kỳ trên bản đồ ngập, hệ thống trả về chính xác: Cao trình đáy $Z_{ground}$, Cao trình mặt nước $Z_{water}$, Độ sâu ngập $h = Z_{water} - Z_{ground}$ (sai số $< 0.1\text{ m}$).
   - Mặt nước 3D dựng đúng khối Polygon Extrusion với độ cao thực, không bị đứt gãy giữa sông và biển nhờ tích hợp GEBCO 2026.
2. **Về Dấu Chấm Đỏ Cảnh Báo**:
   - Các điểm có $h \ge 1.0\text{ m}$ hoặc $v \times h \ge 0.6\text{ m}^2/\text{s}$ phải lập tức hiển thị dấu chấm đỏ phát sáng với vòng xung sóng radar nhấp nháy 3D.
   - Click vào chấm đỏ mở ngay bảng SitRep tóm tắt số dân bị cô lập và vẽ đường thoát hiểm an toàn đến nơi cao.
3. **Về Mã Nguồn & Chất Lượng**:
   - `npm.cmd run test:all` phải đạt **100% PASSED** trên toàn bộ các phân hệ.
   - `npm.cmd run lint` đạt **0 lỗi cảnh báo**.
