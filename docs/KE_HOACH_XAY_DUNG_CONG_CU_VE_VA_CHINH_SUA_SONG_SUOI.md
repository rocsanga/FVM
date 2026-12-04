# THIẾT KẾ & KẾ HOẠCH XÂY DỰNG CÔNG CỤ SỐ HÓA VÀ BIÊN TẬP MẠNG LƯỚI SÔNG SUỐI (FVM RIVER EDITOR STUDIO)

> **Dự án**: FVM 3D - Hệ Thống Bản Đồ Thủy Văn, Địa Hình & Mô Phỏng Ngập Lụt Tỉnh Khánh Hòa & Ninh Thuận  
> **Tài liệu**: Đặc tả Yêu cầu Kỹ thuật & Thiết kế Kiến trúc Phân hệ River Digitizer & Vector Editor  
> **Ngày lập**: 19/11/2026  
> **Trạng thái**: Đã phê duyệt ý tưởng kiến trúc - Sẵn sàng khởi tạo mã nguồn  

---

## 1. Đặt Vấn Đề & Ý Tưởng Cốt Lõi

### 1.1. Hiện trạng dữ liệu sông suối
Dữ liệu mạng lưới sông suối hiện thời của hệ thống được tổng hợp từ nguồn toàn cầu (HydroSHEDS/RiverATLAS) và mô hình nội suy Catmull-Rom Spline qua script Python (`scripts/generate_high_precision_rivers.py`). Mặc dù đã phủ hơn 45 tuyến sông chính, thực tế địa hình thực tế tại Khánh Hòa & Ninh Thuận vẫn tồn tại các hạn chế:
1. **Thiếu các nhánh sông cụt, suối khe đầu nguồn**: Các suối ở Khánh Sơn, Khánh Vĩnh, Bác Ái, Ninh Sơn có độ dốc cao thường bị đứt đoạn hoặc gộp nhầm tuyến.
2. **Sai lệch nắn dòng ở vùng đồng bằng ven biển**: Do độ phân giải vệ tinh toàn cầu, các khúc uốn qua đô thị (Sông Quán Trường, Sông Tắc tại Nha Trang, sông Dinh Ninh Hòa, phân lưu Sông Lu tại Phan Rang) có thể lệch từ $50\text{ m} - 200\text{ m}$ so với dòng chảy thực tế.
3. **Kênh mương thoát lũ nhân tạo**: Các kênh thủy lợi liên hồ (như kênh dẫn hồ Cam Ranh, kênh Chàm, hệ thống xả đập Đồng Cam/Nha Trinh) chưa có trong dữ liệu tự nhiên.

### 1.2. Mục tiêu ý tưởng của người dùng
Xây dựng một **Công cụ trực quan tích hợp ngay trong FVM (River Vector Digitizer & Editor)** cho phép chuyên gia/người quản trị:
- Tự do click vẽ mới các tuyến sông, nhánh suối, kênh dẫn nước trực tiếp trên nền ảnh vệ tinh phân giải cao và bản đồ bóng địa hình 3D (Hillshade DEM).
- Bấm chọn bất kỳ tuyến sông nào để uốn nắn, kéo thả các đỉnh (vertices), chèn thêm nốt cong, xóa nốt thừa.
- Tự động bắt dính (Snap-to-Grid / Snap-to-DEM) để tuyến vẽ bám đúng khe trũng thấp nhất của địa hình.
- Điền bảng thông số thủy văn (Tên sông, Cấp Strahler 1-5, Bề rộng m, Chiều sâu đáy m, Lưu lượng dòng chảy $Q$, Chiều dòng chảy).
- Xuất dữ liệu trực tiếp ra chuẩn GeoJSON của dự án hoặc lưu tức thì vào hệ thống để mô phỏng ngập lụt và mặt cắt lòng sông 3D có hiệu lực ngay lập tức.

---

## 2. Kiến Trúc Tổng Thể Công Cụ (FVM River Editor Studio)

```mermaid
flowchart TD
    subgraph UI ["Giao Diện Người Dùng (Editor Workspace)"]
        Toolbar["Thanh Công Cụ Vẽ (Toolbar)\n[Vẽ mới | Chỉnh đỉnh | Cắt/Nối | Xóa]"]
        MapCanvas["MapLibre 3D Canvas\n(Ảnh vệ tinh + DEM 30m)"]
        AttrDrawer["Bảng Thuộc Tính Thủy Văn\n(Tên sông, Cấp Strahler, Rộng, Sâu, Q)"]
        TopoInspector["Bảng Kiểm Tra Liên Tục\n(Độ dốc Z, Chiều dòng chảy, Điểm giao)"]
    end

    subgraph CoreEngine ["Lõi Xử Lý Vector & Thủy Văn (Client Engine)"]
        SnapEngine["Bộ Bắt Dính Địa Hình (DEM Valley Snapping)\nTruy vấn min(Z) trong bán kính r=50m"]
        SplineSmooth["Bộ Làm Mượt Catmull-Rom / Chaikin Spline\nTạo đường cong tự nhiên bám lòng suối"]
        ElevationSampler["Bộ Lấy Cao Độ Z Từ Ma Trận DEM\n(khanhhoa_ninhthuan_dem_grid.json)"]
    end

    subgraph StorageEngine ["Lưu Trữ & Xuất Dữ Liệu"]
        DraftStore["Bộ Nhớ Tạm (IndexedDB / LocalStorage)\nTự động sao lưu chống mất dữ liệu"]
        GeoJSONExport["Xuất File GeoJSON Chuẩn FVM\n(khanhhoa_ninhthuan_rivers_strahler.geojson)"]
        HotReload["Nạp Trực Tiếp Vào Runtime Map Layers\n(Xem trước hiệu ứng dòng chảy 3D)"]
    end

    Toolbar --> MapCanvas
    MapCanvas <--> CoreEngine
    AttrDrawer --> StorageEngine
    CoreEngine --> StorageEngine
    StorageEngine --> HotReload
```

---

## 3. Các Tính Năng Chuyên Sâu Của Công Cụ

### 3.1. Chế độ vẽ Vector thông minh (Interactive Drawing Modes)
| Chế độ | Mô tả thao tác | Thuật toán hỗ trợ |
| :--- | :--- | :--- |
| **Vẽ tự do (Freehand / Polyline Click)** | Click chuột trái để tạo từng đỉnh (vertex), double-click hoặc Enter để kết thúc tuyến sông. | Tự động tính chiều dài tuyến (km) theo thời gian thực. |
| **Vẽ bám thung lũng (DEM Auto-Snapping)** | Khi người dùng click gần một thung lũng, thuật toán tự động dò tìm điểm có cao độ $Z$ thấp nhất trong bán kính $30 - 60\text{ m}$ để điểm nốt nằm chính xác giữa lòng suối. | Quét ma trận DEM $30\text{m}$ cục bộ, tối thiểu hóa độ dốc ngang. |
| **Bắt dính điểm nối (Topology Snapping)** | Tự động hít vào điểm đầu/cuối của các nhánh sông hiện có khi con trỏ di chuyển vào bán kính $15\text{ px}$. | Tránh lỗi hở mạng lưới thủy văn (dangling nodes). |
| **Làm mượt tự nhiên (Smooth Sinuosity)** | Nút bật/tắt làm mượt tự động bằng thuật toán Catmull-Rom Spline để biến các đoạn gấp khúc thô thành dòng sông uốn lượn mềm mại. | Nội suy tham số bậc 3 bảo toàn các điểm kiểm soát. |

### 3.2. Bộ công cụ chỉnh sửa đỉnh (Vertex Manipulation Studio)
1. **Kéo thả đỉnh (Drag & Drop)**: Click chọn đường sông $\rightarrow$ các vòng tròn nốt điều khiển (control points) hiện ra $\rightarrow$ kéo thả vị trí đỉnh bất kỳ; tuyến sông cập nhật mượt mà 60 FPS.
2. **Thêm đỉnh giữa đoạn (Insert Midpoint Vertex)**: Hover chuột lên đoạn thẳng nối 2 đỉnh, hiển thị nốt mờ tạm thời; click để chia đoạn và tạo đỉnh mới.
3. **Xóa đỉnh (Delete Vertex)**: Nhấp chuột phải (Right-click) vào nốt bất kỳ hoặc bấm phím `Delete` / `Backspace` để loại bỏ đỉnh.
4. **Đảo chiều dòng chảy (Reverse Stream Direction)**: Sông ngòi luôn chảy từ nguồn cao xuống hạ lưu thấp. Một nút bấm cho phép đảo ngược thứ tự các điểm tọa độ từ Thượng nguồn $\rightarrow$ Cửa biển nếu người dùng lỡ vẽ ngược.
5. **Cắt đoạn / Nối đoạn (Split / Merge Lines)**:
   - *Split*: Cắt 1 tuyến sông thành 2 nhánh tại điểm chọn (dùng cho ngã ba sông).
   - *Merge*: Nối 2 nhánh liền kề thành một sông thống nhất.

### 3.3. Bảng thuộc tính Thủy văn Đồng bộ (Hydrological Metadata Editor)
Mỗi tuyến sông được vẽ sẽ có form nhập liệu tiêu chuẩn hóa theo cấu trúc FVM 3D:
- **Tên sông**: Tên tiếng Việt có dấu (ví dụ: *Sông Cái Nha Trang*, *Sông Chò*, *Suối Dầu*, *Sông Dinh Ninh Hòa*, *Sông Lu*).
- **Lưu vực chính**: Dropdown chọn lưu vực (*Lưu vực sông Cái Nha Trang*, *Lưu vực sông Dinh Ninh Hòa*, *Lưu vực sông Cái Phan Rang*, *Lưu vực vịnh Cam Ranh*).
- **Cấp Strahler (Strahler Stream Order)**: Dropdown cấp 1 đến cấp 5.
  - *Cấp 1*: Suối nguồn vùng cao ($< 5\text{ m}$ rộng).
  - *Cấp 2*: Nhánh hợp lưu đầu tiên ($5 - 15\text{ m}$).
  - *Cấp 3*: Sông nhánh cấp trung ($15 - 40\text{ m}$).
  - *Cấp 4*: Trục sông cấp huyện/tỉnh ($40 - 100\text{ m}$).
  - *Cấp 5*: Trục sông chính đổ ra biển ($> 100\text{ m}$).
- **Bề rộng lòng sông trung bình ($W\text{ [m]}$)**: Có thể tự nhập hoặc chọn tính tự động theo cấp Strahler.
- **Độ sâu đáy sông ($H\text{ [m]}$)**: Chiều sâu âm phục vụ mô hình Bathymetry 3D.
- **Lưu lượng trung bình ($Q_{av}\text{ [m}^3/\text{s]}$) & Đỉnh lũ ($Q_{max}$)**: Dữ liệu tính toán ngập lụt.
- **Cao độ mặt cắt**: Hệ thống tự động tính độ cao đáy sông tại điểm đầu và điểm cuối từ tệp DEM.

### 3.4. Các lớp đối chiếu thực địa (Reference Base Layers)
Để người vẽ nắn dòng chuẩn đến từng mét:
- **Lớp Vệ tinh độ nét cao**: Esri World Imagery / Google Satellite / Sentinel-2 RGB.
- **Lớp Địa hình bóng đổ 3D (Hillshade & Slope 3D)**: Thể hiện rõ các hẻm núi, rãnh xói mòn và lòng chảo.
- **Lớp Đo đạc trắc địa cũ**: Bật mờ tuyến sông RiverATLAS cũ màu vàng cam để làm căn cứ so sánh trước/sau khi nắn chỉnh.
- **Lớp Bản đồ địa chính / OpenStreetMap**: Hiển thị tên cầu, cống qua sông, đê kè ven sông.

---

## 4. Đặc Tả Cấu Trúc Dữ Liệu GeoJSON Chuẩn Đầu Ra

Đầu ra của công cụ sẽ tương thích 100% với file `public/data/hydrology/khanhhoa_ninhthuan_rivers_strahler.geojson` và bộ điều khiển `riverLayersController.ts`:

```json
{
  "type": "FeatureCollection",
  "name": "khanhhoa_ninhthuan_custom_rivers",
  "crs": { "type": "name", "properties": { "name": "urn:ogc:def:crs:OGC:1.3:CRS84" } },
  "features": [
    {
      "type": "Feature",
      "properties": {
        "hyriv_id": 901001,
        "name": "Sông Quán Trường (Nắn Chuẩn)",
        "river_system": "Sông Cái Nha Trang",
        "basin_name": "Lưu Vực Vịnh Nha Trang",
        "province": "Khánh Hòa",
        "strahler": 3,
        "length_km": 14.85,
        "width_m": 45.0,
        "depth_m": 2.8,
        "dis_av_cms": 32.5,
        "dis_max_cms": 180.0,
        "slope_deg": 0.42,
        "is_custom_edited": true,
        "edited_timestamp": "2026-11-19T13:30:00Z"
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [109.16524, 12.26132, 1.8],
          [109.16845, 12.25410, 1.5],
          [109.17210, 12.24580, 1.2],
          [109.18040, 12.22150, 0.4],
          [109.19120, 12.20230, 0.0]
        ]
      }
    }
  ]
}
```

---

## 5. Thiết Kế Giao Diện Người Dùng (UI/UX Mockup)

### 5.1. Bố cục tổng thể (Editor Layout)
```
+---------------------------------------------------------------------------------------+
|  [FVM 3D RIVER STUDIO]  | Chế độ: [Biên tập sông] [Vẽ mới] | Đã lưu: 48 tuyến sông     |
+---------------------------------------------------------------------------------------+
| TOOLBAR BÊN TRÁI          |                                     | THUỘC TÍNH BÊN PHẢI |
| [ + ] Vẽ tuyến mới        |          BẢN ĐỒ MAPLIBRE 3D         | ------------------- |
| [   ] Chọn & Sửa đỉnh     |                                     | Tuyến: Sông Quán Tr.|
| [ S ] Bắt dính DEM (ON)   |       o======o (Điểm khống chế)     | Cấp Strahler: [ 3 ] |
| [ ~ ] Làm mượt (Spline)   |             \                       | Rộng: [ 45 ] mét    |
| [ < ] Đảo chiều dòng chảy |              o                      | Sâu:  [ 2.8] mét    |
| [ X ] Xóa đoạn đã chọn    |               \                     | Q_tb: [ 32.5] m³/s  |
| ------------------------- |                o======o             | Chiều dài: 14.85 km |
| LỚP NỀN:                  |                        \            | Cao độ Z: 1.8m -> 0m|
| (x) Ảnh Vệ Tinh Maxar     |                         (Ra biển)   | ------------------- |
| ( ) Hillshade DEM 30m     |                                     | [ LƯU TUYẾN NÀY ]   |
| (x) Hiện sông cũ (mờ)     |                                     | [ XUẤT GEOJSON ]    |
|                           |                                     | [ ÁP DỤNG VÀO 3D ]  |
+---------------------------------------------------------------------------------------+
| TỌA ĐỘ CON TRỎ: 109.1784°E, 12.2415°N | CAO ĐỘ DEM: 3.4m | TRẠNG THÁI: Đang chỉnh đỉnh #4|
+---------------------------------------------------------------------------------------+
```

---

## 6. Kế Hoạch Triển Khai Kỹ Thuật Chi Tiết (Phân Kỳ 4 Bước)

### Bước 1: Xây dựng Module Quản lý Vẽ Vector Tương tác (`RiverDrawingEngine.ts`)
- Sử dụng trực tiếp MapLibre Native Events (`click`, `mousemove`, `drag`) hoặc custom canvas layer để có độ phản hồi thời gian thực tức thì ($60\text{ FPS}$).
- Quản lý danh sách các `ControlPoint` (Node) và tự động nội suy đoạn nối theo tọa độ WGS84 $[Lon, Lat, Ele]$.
- Tích hợp hàm nội suy `catmullRomSpline` chạy trực tiếp trên TypeScript phía client để người dùng kéo thả đỉnh đến đâu, đường cong mềm mại uốn lượn theo đến đó.

### Bước 2: Tích hợp Bộ Bắt Dính Địa Hình & Cao Độ DEM (`DemSnappingService.ts`)
- Tận dụng tệp ma trận độ cao sẵn có trong dự án: `public/data/khanhhoa_ninhthuan_dem_grid.json`.
- Khi người dùng click một điểm, hệ thống tự động:
  1. Lấy cao độ $Z$ tại điểm đó với độ trễ $< 0.01\text{ ms}$.
  2. (Nếu bật Auto-Valley): Quét 9 ô lân cận để tìm điểm có độ cao thấp nhất (đáy lòng suối) và tự động kéo đỉnh vào đáy thung lũng.

### Bước 3: Giao diện Bảng Điều Khiển & Phím Tắt Tiện Dụng (`RiverEditorStudioModal.tsx`)
- Tạo Modal/Panel dạng Studio chuyên nghiệp, có thể thu gọn hoặc mở rộng toàn màn hình.
- Hệ thống phím tắt nhanh:
  - `Space` + Kéo chuột: Di chuyển bản đồ mà không tạo điểm vẽ.
  - `Ctrl + Z` / `Ctrl + Y`: Hoàn tác (Undo) và Phục hồi (Redo) các đỉnh vừa chỉnh sửa.
  - `Delete`: Xóa đỉnh đang chọn.
  - `Escape`: Hủy thao tác vẽ hiện tại.
  - `Enter`: Hoàn tất tuyến sông và mở bảng thuộc tính.

### Bước 4: Lưu Trữ, Nạp Chồng & Xuất Bản Dữ Liệu (`RiverExportManager.ts`)
- **Auto-save**: Tự động lưu bản nháp vào `IndexedDB` trình duyệt sau mỗi 3 giây thao tác.
- **Xuất GeoJSON**: Tải về tệp `.geojson` để lưu trữ lâu dài hoặc nhập vào QGIS.
- **Nạp trực tiếp vào FVM Runtime**: Một nút click *"Áp Dụng Vào Bản Đồ 3D"* sẽ cập nhật tức thời vào `RiverLayersController.ts`, làm đổi mới ngay lập tức các dòng chảy sông ngòi và lát cắt địa hình mà không cần khởi động lại máy chủ!

---

## 7. Khảo Sát & Đánh Giá Tính Khả Thi Kỹ Thuật

| Tiêu chí | Đánh giá | Giải pháp kỹ thuật |
| :--- | :--- | :--- |
| **Hiệu năng bản đồ** | Cực kỳ mượt ($60\text{ FPS}$) | Dùng `GeoJSON Source` với tính năng `setData()` của MapLibre GL, không render DOM nodes nặng nề. |
| **Độ chính xác tọa độ** | Sai số $< 1\text{ m}$ | Tọa độ chuẩn 6 chữ số thập phân WGS84 kết hợp nội suy Spline. |
| **Không phụ thuộc internet** | 100% Offline-capable | Hoạt động trực tiếp trên trình duyệt với tệp DEM cục bộ, không cần gọi API máy chủ bên ngoài. |
| **Độ tương thích dự án** | 100% kế thừa FVM | Tương thích hoàn toàn với các layer ngập lụt HEC-RAS, các trạm đo thủy văn và mô hình GeoAI. |

---

## 8. Kết Luận & Đề Xuất Thực Hiện

Ý tưởng tạo công cụ **River Vector Digitizer & Editor Studio** là một bước tiến rất giá trị cho dự án FVM 3D:
- Giúp người phát triển và chuyên gia địa phương chủ động nắn chỉnh từng khúc cua sông, bổ sung các suối cụt và kênh thủy lợi mà dữ liệu vệ tinh toàn cầu bỏ sót.
- Tạo nền tảng để bản đồ thủy văn Khánh Hòa - Ninh Thuận đạt độ chân thực tuyệt đối, nâng cao độ chính xác cho mô hình mô phỏng ngập lụt và cảnh báo thiên tai.
- Tác vụ này hoàn toàn khả thi và có thể bắt tay vào xây dựng ngay trên nền tảng React 19 + MapLibre GL JS hiện có của dự án.
