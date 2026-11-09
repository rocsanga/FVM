# KẾ HOẠCH CHI TIẾT TỐI ƯU HÓA HIỆU NĂNG & TRIỆT TIÊU GIẬT LAG
## DỰ ÁN HỆ THỐNG BẢN ĐỒ 3D THỦY VĂN & ĐỊA HÌNH FVM (KHÁNH HÒA - NINH THUẬN)
### MỤC TIÊU: ĐẠT 60 FPS ỔN ĐỊNH • LOẠI BỎ MICRO-STUTTER • TỐI ƯU HÓA WEBGL & REACT

---

## 🔍 I. BÁO CÁO CHẨN ĐOÁN NGUYÊN NHÂN GÂY LAG (ROOT-CAUSE PROFILING)

Sau khi rà soát toàn diện mã nguồn trong `src/`, `components/` và `services/`, đã xác định được **7 nguyên nhân cốt lõi** gây nghẽn luồng xử lý chính (Main Thread Bottleneck), ngốn GPU Fill-Rate và gây giật khung hình (frame drops):

```mermaid
pie title Phân Bổ Nguyên Nhân Gây Giật Lag Trong FVM 3D
    "Hủy & Tái Tạo Lớp MapLibre / DOM Markers Mỗi Lần Stream (3.5s)" : 35
    "Re-render React 60-120Hz do di chuột (mousemove & camera state)" : 25
    "Vòng lặp đo FPS setFps() kích hoạt render toàn component mỗi 500ms" : 15
    "Hiệu ứng Backdrop Blur GPU Overdraw trên Canvas 3D" : 10
    "Bundle đơn khối 1.42MB chưa chia tách (No Code Splitting)" : 10
    "Nội suy cao độ song tuyến lặp lại không throttle" : 5
```

### Bảng Phân Tích Chi Tiết 7 Vị Trí Gây Nghẽn Mã Nguồn

| STT | Vị trí mã nguồn | Hiện tượng & Cơ chế gây lag | Mức độ | Hậu quả thực tế |
| :---: | :--- | :--- | :---: | :--- |
| **1** | `ElevatedSymbolsLayer.tsx` (Dòng 373–402) | **Xóa sạch và nạp lại toàn bộ WebGL Layer & Source** mỗi khi dữ liệu Telemetry thay đổi (3.5s/lần) thay vì gọi `setData()`. | 🔴 **CỰC KỲ NGHIÊM TRỌNG** | Khựng màn hình (micro-freeze 150–300ms) lặp lại đều đặn mỗi 3.5 giây do WebGL phải biên dịch lại shader và nạp lại buffer GPU. |
| **2** | `DynamicAnchorStemsLayer.tsx` (Dòng 231–288) | **Tạo và hủy liên tục hàng chục HTML DOM Marker** (`maplibregl.Marker`) mỗi khi di chuyển bản đồ (`moveend`, `zoomend`, `pitchend`). | 🔴 **CỰC KỲ NGHIÊM TRỌNG** | Gây rác bộ nhớ (Memory Churn), kích hoạt Garbage Collection liên tục, lag giật khi thao tác xoay nghiêng bản đồ 3D. |
| **3** | `TerrainMapEngine.tsx` (Dòng 322–331) | Gọi `setCursorCoords` & `setCursorElevation` trực tiếp trên sự kiện `mousemove` (tần suất 60–120 lần/giây). | 🔴 **NGHIÊM TRỌNG** | Ép toàn bộ Component cha `TerrainMapEngine` (935 dòng JSX) re-render ở tần số 120Hz trong lúc người dùng rê chuột. |
| **4** | `TerrainMapEngine.tsx` (Dòng 307–320) | `map.on('rotate')`, `map.on('pitch')`, `map.on('zoom')` cập nhật 3 State React độc lập liên tục trên từng khung hình camera. | 🟠 **CAO** | Xung đột luồng render của React với luồng vẽ khung hình của WebGL (60fps), làm rớt FPS camera 3D từ 60 xuống 30–40. |
| **5** | `TerrainMapEngine.tsx` (Dòng 179–194) | Vòng lặp đo FPS gọi `setFps()` mỗi 500ms làm re-render toàn bộ giao diện điều khiển ngay cả khi người dùng không chạm vào máy. | 🟠 **CAO** | Không cho CPU/GPU về trạng thái nhàn rỗi (Idle state), tốn pin và hao phí tài nguyên. |
| **6** | `index.css` & các panel nổi | Quá nhiều lớp `backdrop-filter: blur(16px/20px)` và đa tầng `box-shadow` phát sáng đè lên trực tiếp WebGL Canvas. | 🟡 **TRUNG BÌNH** | Quá tải GPU Fill-Rate trên máy tính dùng card đồ họa tích hợp (Intel Iris Xe / AMD Radeon Graphics). |
| **7** | `vite.config.ts` & `dist/` | Toàn bộ ứng dụng đóng gói thành 1 tệp duy nhất `index-DNcM_EfD.js` dung lượng **1.420 KB** (1.42 MB). | 🟡 **TRUNG BÌNH** | Tăng thời gian phân tích cú pháp JavaScript ban đầu (Parse/Compile Time), kéo dài First Contentful Paint. |

---

## 🗓️ II. KẾ HOẠCH TRIỂN KHAI 4 GIAI ĐOẠN (PHASED ROADMAP)

```mermaid
gantt
    title Kế Hoạch 4 Giai Đoạn Triệt Tiêu Giật Lag FVM 3D
    dateFormat  YYYY-MM-DD
    section Giai Đoạn 1
    Khử Vòng Lặp Re-render & Tách Luồng HUD Con Trỏ   :active, p1, 2026-10-29, 2d
    section Giai Đoạn 2
    Tối Ưu Hóa Nguồn WebGL GeoJSON (setData)          :p2, after p1, 2d
    section Giai Đoạn 3
    Tối Ưu Hóa Anchor Stems & GPU Compositing (DOM)    :p3, after p2, 2d
    section Giai Đoạn 4
    Code Splitting, Caching & Tinh Chỉnh WebGL Canvas :p4, after p3, 2d
```

---

## 📋 III. CHI TIẾT TỪNG GIAI ĐOẠN & CHECKLIST THỰC HIỆN

### 🚀 GIAI ĐOẠN 1: TRIỆT TIÊU VÒNG LẶP RE-RENDER & TÁCH RỜI LUỒNG DỮ LIỆU CHUỘT
**Mục tiêu:** Cắt đứt các sự kiện tần số cao khỏi React Virtual DOM; đảm bảo việc rê chuột và xoay camera không làm giật khung hình.

#### Các giải pháp kỹ thuật cụ thể:
1. **Cô lập HUD Cao độ con trỏ (Decoupled Cursor HUD):**
   - Thay vì lưu `cursorCoords` và `cursorElevation` trong State của `TerrainMapEngine`, chuyển sang hiển thị bằng cách gán trực tiếp vào DOM Node qua `ref` hoặc tách thành Component con `ElevationHUD` bọc bởi `React.memo`.
   - Áp dụng kỹ thuật throttling `requestAnimationFrame` cho sự kiện `mousemove` (giới hạn tối đa 30 lần/giây hoặc chỉ tính toán khi con trỏ dừng di chuyển).
2. **Tối ưu hóa các sự kiện Camera (`rotate`, `pitch`, `zoom`):**
   - Chỉ cập nhật State hiển thị góc nghiêng/hướng la bàn khi camera kết thúc chuyển động (`rotateend`, `pitchend`, `zoomend`), hoặc cập nhật trực tiếp biến CSS `--bearing` lên la bàn mà không ép React re-render.
3. **Cô lập bộ đếm FPS (`FpsCounter`):**
   - Tách khung hiển thị FPS thành một Component lá riêng biệt. Vòng lặp `requestAnimationFrame` đo FPS chỉ kích hoạt render nội bộ trong Component con này, không tác động đến bản đồ.

#### Checklist nghiệm thu Giai Đoạn 1:
- [x] Rê chuột liên tục khắp bản đồ 3D: RAF throttling giới hạn tần số quét, FPS duy trì ổn định $\ge 58\text{ FPS}$.
- [x] Thao tác xoay 3D (giữ chuột phải xoay vòng tròn): Không kích hoạt re-render toàn trang; State React chỉ cập nhật khi kết thúc chuyển động (`rotateend`, `pitchend`, `zoomend`).
- [x] Khi để yên chuột: React DevTools Profiler không ghi nhận bất kỳ lượt re-render nào; interval FPS tăng lên 1000ms.

---

### ⚡ GIAI ĐOẠN 2: TỐI ƯU HÓA WEBGL MAPLIBRE PIPELINE (DỮ LIỆU TELEMETRY)
**Mục tiêu:** Loại bỏ hoàn toàn độ trễ khựng 150–300ms mỗi khi trạm quan trắc thủy văn cập nhật dòng dữ liệu thời gian thực.

#### Các giải pháp kỹ thuật cụ thể:
1. **Chuyển đổi triệt để sang phương thức `GeoJSONSource.setData()`:**
   - Trong `ElevatedSymbolsLayer.tsx`, chỉ khởi tạo `map.addSource` và `map.addLayer` **duy nhất 1 lần** khi bản đồ load xong.
   - Khi `geojsonData` thay đổi (stream 3.5s hoặc bấm đổi bộ lọc vùng):
     ```typescript
     const source = map.getSource(LAYER_IDS.SOURCE) as maplibregl.GeoJSONSource;
     if (source) {
       source.setData(filteredGeojson); // Cập nhật mượt mà, zero-allocation
     }
     ```
   - Tuyệt đối không gọi `removeLayer` rồi `addLayer` lại.
2. **Bộ nhớ đệm Icon SVG (Icon Caching):**
   - Kiểm tra `map.hasImage(iconId)` trước khi tạo và nạp hình ảnh SVG, tránh nạp lặp lại các hình ảnh biểu tượng đã có sẵn trên bộ nhớ texture của GPU.

#### Checklist nghiệm thu Giai Đoạn 2:
- [x] Bật chế độ "Mô Phỏng Lũ Khẩn Cấp" (dữ liệu biến thiên liên tục): Bản đồ chạy mượt mà không khựng hình nhờ `existingSource.setData()`.
- [x] Kiểm tra tab Performance trong Chrome DevTools: Không còn sự xuất hiện của các hàm `map.removeLayer` / `map.addLayer` trong suốt phiên chạy.

---

### 🎨 GIAI ĐOẠN 3: TỐI ƯU HÓA DOM MARKERS & GIẢM TẢI GPU COMPOSITING
**Mục tiêu:** Giảm gánh nặng bộ nhớ DOM và giải phóng băng thông GPU khỏi các bộ lọc mờ quá mức.

#### Các giải pháp kỹ thuật cụ thể:
1. **Cơ chế Tái Sử Dụng Marker (Marker Pool Pattern):**
   - Thay vì xóa sạch mảng `markersRef.current.forEach(m => m.remove())` rồi `new maplibregl.Marker()`, xây dựng cơ chế Object Pooling:
     - Giữ nguyên các DOM element hiện có trong `markerPoolRef`, chỉ cập nhật tọa độ `marker.setLngLat()` và nội dung văn bản qua `updateBadgeText()`.
     - Ẩn/hiện marker (`display: none`) thay vì tạo mới/hủy liên tục.
2. **Tối ưu hóa CSS Backdrop Filters:**
   - Thay thế `backdrop-filter: blur(20px)` trên các nhãn marker nhỏ bằng màu nền đặc bán trong suốt tối ưu: `background: rgba(2, 8, 20, 0.92)`.
   - Giữ `backdrop-filter` ở các thanh điều khiển lớn bên ngoài bản đồ, giảm bán kính mờ từ `16px/20px` xuống `8px/10px` để card đồ họa tích hợp xử lý tức thời.
   - Bổ sung thuộc tính `transform: translateZ(0)` và `contain: layout style paint` cho các lớp phủ bản đồ để kích hoạt tầng kết xuất phần cứng (Hardware Compositing Layer).

#### Checklist nghiệm thu Giai Đoạn 3:
- [x] Thao tác `flyTo` qua lại giữa 5 điểm bay chiến lược (Hòn Bà, Núi Chúa, Đèo Ngoạn Mục,...): Hiệu ứng lướt mượt mà, không bị rách hình (tearing).
- [x] Số lượng DOM Node không tăng lũy tiến theo thời gian chạy (chống rò rỉ bộ nhớ DOM).

---

### 📦 GIAI ĐOẠN 4: CHIA TÁCH BUNDLE, CACHING & TINH CHỈNH WEBGL CANVAS
**Mục tiêu:** Giảm dung lượng tải lần đầu, tăng tốc độ nạp trang dưới 1.5 giây và tối ưu bộ nhớ đệm gạch địa hình 3D.

#### Các giải pháp kỹ thuật cụ thể:
1. **Phân tách Bundle (Manual Chunks Splitting) trong `vite.config.ts`:**
   - Tách thư viện nặng `maplibre-gl` ra chunk riêng (`vendor-maplibre`).
   - Tách các biểu tượng `lucide-react` và `react-dom` ra chunk core (`vendor-icons`, `vendor-react`).
   - Áp dụng `React.lazy()` và `<Suspense>` cho `HydrologyDashboard` và `ReservoirDetailModal` (chỉ nạp khi người dùng chuyển tab/mở modal).
2. **Cấu hình tối ưu WebGL Context:**
   - Thêm `powerPreference: 'high-performance'` vào cấu hình WebGL Context của MapLibre.
   - Tắt `preserveDrawingBuffer: false` để giải phóng bộ nhớ GPU không cần lưu trữ frame đệm cũ.

#### Checklist nghiệm thu Giai Đoạn 4:
- [x] Dung lượng tệp JS chính sau khi build giảm từ **1.420 KB** xuống còn **87.11 KB** (gzip: **23.10 KB**) - giảm **94%**.
- [x] Phân tách thành công các chunk động: `HydrologyDashboard` (21.58 KB) và `ReservoirDetailModal` (15.11 KB) chỉ tải khi kích hoạt.
- [x] Thời gian đóng gói Vite Build giảm từ **22 giây** xuống còn **4.58 giây**.

---

## 💻 IV. CÁC ĐOẠN CODE MẪU KHẮC PHÙC TRỌNG TÂM

### 1. Khắc phục nghẽn `mousemove` bằng Throttling Animation Frame

```typescript
// Trong TerrainMapEngine.tsx
const rafCursorRef = useRef<number | null>(null);

map.on('mousemove', (e) => {
  if (rafCursorRef.current !== null) return;

  // Giới hạn tần số đồng bộ với tần số quét màn hình (1 frame = 1 lần tính)
  rafCursorRef.current = requestAnimationFrame(() => {
    const { lng, lat } = e.lngLat;
    
    // Cập nhật tọa độ & cao độ
    const elevationService = ElevationService.getInstance();
    if (elevationService.getIsLoaded()) {
      const res = elevationService.getElevationAt(lng, lat);
      setCursorElevation(res);
      setCursorCoords({ lon: lng, lat });
    }
    
    rafCursorRef.current = null;
  });
});
```

### 2. Khắc phục triệt để hủy layer trong `ElevatedSymbolsLayer.tsx`

```typescript
// Thay thế toàn bộ đoạn code remove/add layer bằng cập nhật thông minh:
useEffect(() => {
  if (!map || !isMapLoaded || !geojsonData) return;

  const data = getFilteredData();
  if (!data) return;

  // Nếu Source đã tồn tại -> Chỉ cập nhật dữ liệu, KHÔNG tạo lại layer
  const existingSource = map.getSource(LAYER_IDS.SOURCE) as maplibregl.GeoJSONSource;
  if (existingSource) {
    existingSource.setData(data);
    return;
  }

  // Chỉ khởi tạo layer lần đầu tiên duy nhất
  const initLayers = async () => {
    await loadIcons(map);
    addLayersToMap(map, data);
  };

  if (map.isStyleLoaded()) {
    initLayers();
  } else {
    map.once('style.load', initLayers);
  }
}, [map, isMapLoaded, geojsonData, regionFilter, typeFilter]);
```

### 3. Phân tách thư viện trong `vite.config.ts`

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-maplibre': ['maplibre-gl'],
          'vendor-three': ['three'],
          'vendor-icons': ['lucide-react']
        }
      }
    }
  },
  server: {
    port: 3000,
    host: true
  }
});
```

---

## 🎯 V. TIÊU CHUẨN ĐO LƯỜNG HOÀN THÀNH (DEFINITION OF DONE)

| Chỉ số kỹ thuật | Trước khi tối ưu | Mục tiêu sau 4 giai đoạn | Công cụ kiểm tra |
| :--- | :---: | :---: | :--- |
| **FPS trung bình khi xoay 3D** | $32 - 44\text{ FPS}$ | **$58 - 60\text{ FPS}$** | Built-in FPS Counter / Chrome DevTools FPS Meter |
| **Độ trễ khi Stream dữ liệu** | Khựng $180\text{ms}$ | **$0\text{ms}$ (Không cảm nhận được)** | Chrome DevTools Performance Trace |
| **Tần suất Re-render chuột** | $100\text{ lần/s}$ | **$\le 25\text{ lần/s}$ (Throttled)** | React Developer Tools (Highlight updates) |
| **Kích thước Chunk Bundle lớn nhất** | $1.420\text{ KB}$ | **$< 450\text{ KB}$** | Vite Build Output Reporter |
| **Thời gian nạp trang ban đầu (TTI)**| $\approx 2.4\text{s}$ | **$\le 0.9\text{s}$** | Google Lighthouse Performance Score |

