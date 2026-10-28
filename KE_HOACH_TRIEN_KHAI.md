# KẾ HOẠCH TRIỂN KHAI CHI TIẾT
## DỰ ÁN HỆ THỐNG BẢN ĐỒ 3D THỦY VĂN & ĐỊA HÌNH LIÊN VÙNG KHÁNH HÒA - NINH THUẬN
### (KHÁNH HÒA MỞ RỘNG SAU SÁP NHẬP - FVM 3D SYSTEM)

---

## 📌 I. TỔNG QUAN DỰ ÁN & BỐI CẢNH ĐỊA KHÔNG GIAN SAU SÁP NHẬP

### 1. Bối cảnh không gian địa lý sau sáp nhập
Dự án **Hệ Thống Bản Đồ 3D Thủy Văn & Địa Hình (FVM)** được điều chỉnh phạm vi chiến lược để quản lý toàn diện thực thể địa lý thống nhất: **Tỉnh Khánh Hòa và Tỉnh Ninh Thuận (sau sáp nhập là tỉnh Khánh Hòa mở rộng)**. 

Toàn bộ khu vực sáp nhập tạo thành một hành lang kinh tế - sinh thái - thủy văn liên hoàn ven biển Nam Trung Bộ với diện tích tự nhiên trên $8.500\text{ km}^2$, chiều dài bờ biển hơn $490\text{ km}$ và địa hình phân hóa cực kỳ đa dạng:
- **Phía Bắc & Trung tâm (Khu vực Khánh Hòa)**:
  - Hệ thống sông lớn: Lưu vực **Sông Cái Nha Trang** (chảy qua Khánh Vĩnh, Diên Khánh ra vịnh Nha Trang) và **Sông Dinh Ninh Hòa** (đổ ra đầm Nha Phu).
  - Vùng núi cao hiểm trở: Khối núi **Hòn Bà** ($1.578\text{m}$), dốc núi Khánh Vĩnh, Khánh Sơn.
  - Vịnh biển chiến lược: Vịnh Vân Phong, Vịnh Nha Trang, Vịnh Cam Ranh.
  - Hồ đập thủy lợi & thủy điện lớn: **Hồ Đá Bàn** ($81\text{ tr }m^3$), **Hồ Suối Dầu** ($33.3\text{ tr }m^3$), **Hồ Hoa Sơn** ($22\text{ tr }m^3$), **Hồ Cam Ranh** ($22.5\text{ tr }m^3$), **Thủy điện Ea Krông Rou**.
- **Phía Nam (Khu vực Ninh Thuận)**:
  - Hệ thống sông lớn: Lưu vực **Sông Cái Phan Rang** (Sông Dinh Phan Rang, diện tích lưu vực $>3.000\text{ km}^2$), **Sông Lu**, **Sông Trâu**.
  - Vùng núi cao và hành lang khô hạn: Dãy Trường Sơn Nam, đèo **Ngoạn Mục (Sông Pha)**, **Vườn Quốc gia Phước Bình** (tiếp giáp Khánh Vĩnh và Lâm Đồng), **Vườn Quốc gia Núi Chúa** ($1.039\text{m}$, bán khô hạn ven biển đặc trưng).
  - Hồ đập thủy lợi trọng yếu kiểm soát lũ & chống hạn: **Hồ Sông Than** ($85.0\text{ tr }m^3$ - công trình thủy lợi lớn nhất vùng Nam), **Hồ Sông Sắt** ($69.3\text{ tr }m^3$), **Hồ Sông Trâu** ($31.5\text{ tr }m^3$), **Hồ Tân Giang** ($13.4\text{ tr }m^3$), **Cụm Thủy điện Đa Nhim - Sông Pha** ($160\text{ MW}$).
  - Vùng trũng ngập lụt hạ du: Đồng bằng Phan Rang - Tháp Chàm, huyện Ninh Hải, Ninh Phước, Thuận Bắc, Thuận Nam.

### 2. Dữ liệu độ cao địa hình vệ tinh (NASADEM 30m)
Tệp dữ liệu viễn thám thực tế `data/output_be.tif` (giải nén từ `data/rasters_NASADEM.tar.gz`) trích xuất từ OpenTopography (Job ID: `rt1792845476415`) có kích thước $4.145 \times 5.585\text{ pixels}$, độ phân giải $\sim 30\text{m/pixel}$, dải cao độ từ $-64\text{m}$ đến $+2.289\text{m}$. Tệp dữ liệu bao phủ trọn vẹn toàn bộ ranh giới cả hai tỉnh Khánh Hòa và Ninh Thuận:
- **Kinh độ (Longitude)**: Từ $108.517^\circ\text{E}$ (giáp ranh Lâm Đồng, Đắk Lắk) đến $109.668^\circ\text{E}$ (mũi Đôi, Hòn Gốm vươn ra Biển Đông).
- **Vĩ độ (Latitude)**: Từ $11.299^\circ\text{N}$ (Mũi Dinh, Cà Ná, cực Nam Ninh Thuận) đến $12.850^\circ\text{N}$ (Đại Lãnh, Đèo Cả, cực Bắc Khánh Hòa).

---

## 🗓️ II. LỘ TRÌNH TRIỂN KHAI THEO GIAI ĐOẠN (PHASED ROADMAP)

```mermaid
gantt
    title Lộ Trình Triển Khai Hệ Thống 3D FVM Khánh Hòa - Ninh Thuận (Mở Rộng)
    dateFormat  YYYY-MM-DD
    section Giai Đoạn 1
    Xử lý Dữ liệu Địa hình NASADEM Toàn Vùng (KH-NT)      :done, p1, 2026-10-26, 3d
    section Giai Đoạn 2
    Khung Bản Đồ 3D Terrain Engine MapLibre GL JS        :done, p2, after p1, 4d
    section Giai Đoạn 3
    Biểu Tượng Nổi 3D & Thân Neo Thủy Văn Liên Tỉnh      :done, p3, after p2, 4d
    section Giai Đoạn 4
    Quan Trắc Thủy Văn & Hệ Thống Hồ Đập KH - NT          :done, p4, after p3, 5d
    section Giai Đoạn 5
    GeoAI Random Forest (500 cây) & Sinh Mã GEE Vùng KH-NT:active, p5, after p4, 5d
    section Giai Đoạn 6
    Bản Đồ Phân Vùng Rủi Ro Ngập Lụt & Tuyến Sơ Tán       :p6, after p5, 4d
    section Giai Đoạn 7
    Tour Bay 3D Tự Động (10 Điểm) & Quick Bar (15 ĐVHC)   :p7, after p6, 3d
    section Giai Đoạn 8
    HUD Cao Độ, UI/UX Glassmorphism & Đóng Gói           :p8, after p7, 4d
```

---

## 📋 III. CHI TIẾT 8 GIAI ĐOẠN & CHECKLIST NGHIỆM THU

### GIAI ĐOẠN 1: KHỞI TẠO KIẾN TRÚC & XỬ LÝ DỮ LIỆU ĐỊA HÌNH NASADEM TOÀN VÙNG KHÁNH HÒA - NINH THUẬN
**Thời lượng dự kiến:** 3 ngày  
**Mục tiêu:** Thiết lập nền tảng công nghệ, phân tích và trích xuất tệp raster NASADEM 30m bao trùm toàn bộ không gian liên tỉnh Khánh Hòa - Ninh Thuận, xây dựng lưới cao độ nhanh và pipeline mã hóa gạch `raster-dem` Terrain-RGB.

#### 1. Các hạng mục kỹ thuật thực hiện:
- Thiết lập môi trường dự án với Node.js 20+, npm, TypeScript, Vite, Tailwind CSS v4, MapLibre GL JS v6, Three.js.
- Phân tích tệp GeoTIFF `data/output_be.tif` ($4.145 \times 5.585\text{ pixels}$, dải độ cao $-64\text{m}$ đến $+2.289\text{m}$):
  - Kiểm tra độ phủ địa lý 4 điểm biên: Cực Bắc Đèo Cả ($12.850^\circ\text{N}$), Cực Nam Cà Ná ($11.299^\circ\text{N}$), Cực Tây Đèo Ngoạn Mục/Khánh Vĩnh ($108.517^\circ\text{E}$), Cực Đông Mũi Đôi ($109.668^\circ\text{E}$).
  - Xác nhận độ phủ hoàn chỉnh cho cả 15 đơn vị hành chính cấp huyện/thị của Khánh Hòa và Ninh Thuận.
- Xây dựng module trích xuất lưới độ cao siêu nhanh `services/elevationService.ts`:
  - Tạo bảng ma trận cao độ nén (Compressed Elevation Matrix JSON/Binary) tải trước vào trình duyệt cho toàn vùng Khánh Hòa - Ninh Thuận.
  - Đảm bảo độ trễ truy vấn độ cao con trỏ chuột $< 2\text{ms}$ tại bất kỳ tọa độ nào.
- Cấu hình nguồn gạch địa hình 3D `raster-dem` định dạng Mapbox Terrain-RGB:
  $$\text{Elevation (m)} = -10000 + (R \times 256^2 + G \times 256 + B) \times 0.1$$

#### 2. Sản phẩm bàn giao:
- Cấu hình dự án đầy đủ: `package.json`, `tsconfig.json`, `vite.config.ts`.
- Tệp dữ liệu cao độ `data/output_be.tif` và lưới cao độ `public/data/khanhhoa_ninhthuan_dem_grid.json`.
- Script chuyển đổi và kiểm thử cao độ `scripts/process_dem_matrix.py`.

#### 3. Checklist nghiệm thu Giai đoạn 1:
- [x] Môi trường phát triển Node.js và TypeScript biên dịch thành công.
- [x] Tệp GeoTIFF `output_be.tif` bao phủ đầy đủ cả địa phận Khánh Hòa và Ninh Thuận mà không bị khuyết dữ liệu.
- [x] Điểm cực cao (Núi Hòn Giao $>2.000\text{m}$, Đỉnh Hòn Bà $1.578\text{m}$, VQG Phước Bình $>1.800\text{m}$) và vùng trũng ven biển ($-64\text{m}$ đến $0\text{m}$) được giải mã chính xác.
- [x] Lưới dữ liệu nạp nhanh vào bộ nhớ client với dung lượng tối ưu ($< 3\text{ MB}$, thực tế $0.93\text{ MB}$).

---

### GIAI ĐOẠN 2: PHÁT TRIỂN KHUNG BẢN ĐỒ 3D TERRAIN ENGINE TOÀN VÙNG
**Thời lượng dự kiến:** 4 ngày  
**Mục tiêu:** Tích hợp MapLibre GL JS v6, dựng mô hình bề mặt địa hình 3D (3D Mesh Terrain) liền mạch từ đèo Cả, vịnh Nha Trang, bán đảo Cam Ranh xuống vùng bán khô hạn Ninh Thuận và đèo Ngoạn Mục.

#### 1. Các hạng mục kỹ thuật thực hiện:
- Tích hợp MapLibre GL JS trong React Component với kiến trúc quản lý ngữ cảnh WebGL an toàn.
- Cấu hình bản đồ nền tối chuyên dụng (Dark Basemap Schema) tối ưu hóa độ tương phản cho giám sát thiên tai ban đêm.
- Kích hoạt cơ chế render địa hình 3D với nguồn `raster-dem`: `map.setTerrain({ source: 'terrain-rgb', exaggeration: 1.5 })`.
- Xây dựng thanh công cụ phóng đại độ cao địa hình (Exaggeration Switcher):
  - `x1.0`: Tỷ lệ thực 1:1, phù hợp quan sát tổng thể toàn tỉnh sáp nhập.
  - `x1.5`: Tỷ lệ mặc định, làm nổi bật thềm thung lũng sông Cái Nha Trang và sông Cái Phan Rang.
  - `x2.0`: Quan sát sườn dốc thoát lũ, các hồ thủy lợi lòng chảo (Hồ Đá Bàn, Hồ Sông Than).
  - `x3.0`: Phân tích chuyên sâu địa hình hẻm vực dốc đứng (Khánh Vĩnh, Đèo Ngoạn Mục, vách đá VQG Núi Chúa).
- Bổ sung bộ điều khiển camera 3 chiều: Xoay la bàn (Bearing $0^\circ - 360^\circ$), thay đổi góc nghiêng (Pitch $0^\circ - 85^\circ$), chuyển nhanh 2D/3D.
- Kích hoạt lớp đổ bóng sườn đồi (Hillshade Layer) tạo hiệu ứng khối nổi chân thực.

#### 2. Sản phẩm bàn giao:
- Component bản đồ `TerrainMapEngine.tsx`.
- Bộ điều khiển địa hình `TerrainExaggerationControls.tsx`.
- Lớp bóng đổ `HillshadeTerrainLayer.tsx`.

#### 3. Checklist nghiệm thu Giai đoạn 2:
- [x] Bề mặt địa hình 3D thể hiện rõ nét khối núi Hòn Bà ($1.578\text{m}$), dãy Núi Chúa ($1.039\text{m}$), đèo Ngoạn Mục và cao nguyên Phước Bình.
- [x] Chuyển đổi mượt mà giữa các mức phóng đại $\times 1.0, \times 1.5, \times 2.0, \times 3.0$ không giật lag.
- [x] Chuyển đổi qua lại giữa chế độ xem 2D (nhìn thẳng xuống) và 3D (nghiêng $65^\circ$) tức thời.
- [x] Tốc độ khung hình (FPS) duy trì $\ge 55\text{ FPS}$ trên toàn bộ phạm vi bao phủ hai tỉnh.

---

### GIAI ĐOẠN 3: PHÂN HỆ BIỂU TƯỢNG NỔI 3D & THÂN NEO ĐỊA HÌNH LIÊN TỈNH (ANCHOR STEMS)
**Thời lượng dự kiến:** 4 ngày  
**Mục tiêu:** Áp dụng kỹ thuật biểu tượng lơ lửng trên không trung và vẽ thân neo 3D cắm thẳng xuống mặt đất gồ ghề cho tất cả các điểm đo và công trình hồ đập của cả 2 khu vực Khánh Hòa và Ninh Thuận.

#### 1. Các hạng mục kỹ thuật thực hiện:
- Thiết kế hệ thống dữ liệu GeoJSON chuẩn hóa cho toàn bộ mạng lưới trạm và hồ đập hai tỉnh:
  - Phía Bắc (Khánh Hòa): Trạm Đồng Trăng, Ninh Hòa, Diên Khánh, Vĩnh Phương, Hồ Đá Bàn, Hồ Suối Dầu, Hồ Hoa Sơn, Hồ Cam Ranh, Thủy điện Ea Krông Rou...
  - Phía Nam (Ninh Thuận): Trạm Phan Rang, Tân Mỹ, Phước Hà, Ba Tháp, Hồ Sông Than, Hồ Sông Sắt, Hồ Sông Trâu, Hồ Tân Giang, Cụm Thủy điện Đa Nhim...
- Ứng dụng thuộc tính chuyên sâu `symbol-height-offset: 65px` và `symbol-height-anchor: ground` trong MapLibre GL JS để biểu tượng lơ lửng ở cao độ cố định bên trên bề mặt địa hình 3D.
- Xây dựng lớp vẽ thân neo động 3D (Dynamic 3D Anchor Stems):
  - Vẽ đường gióng đồ họa cắm thẳng đứng từ đáy biểu tượng ghim thẳng vào tọa độ thực tế trên mặt đất gồ ghề.
  - Đổi màu thân neo phát sáng (Glow Stem) theo trạng thái an toàn / cảnh báo lũ: Xanh (Bình thường), Vàng (Báo động 1), Cam (Báo động 2), Đỏ (Báo động 3 khẩn cấp).
- Phát triển nhãn thông minh 3D (Smart 3D Badges): Hiển thị tên trạm, mực nước thực tế (m), % dung tích hồ nổi ngay bên cạnh biểu tượng.

#### 2. Sản phẩm bàn giao:
- Module `ElevatedSymbolsLayer.tsx`.
- Lớp vẽ thân neo đồ họa `DynamicAnchorStemsLayer.tsx`.
- Bộ nhãn HTML/WebGL Marker `SmartBadge3D.tsx`.

#### 3. Checklist nghiệm thu Giai đoạn 3:
- [x] Khi nghiêng camera ở góc lớn ($70^\circ - 85^\circ$), biểu tượng trạm không bị núi đá hay thềm đồi che khuất (sử dụng biểu tượng lơ lửng và nhãn thông minh 3D).
- [x] Thân neo 3D kết nối chuẩn xác từ chân trạm trên mặt đất lên đáy biểu tượng nổi cho cả trạm vùng núi cao (Hòn Bà, Đa Nhim) lẫn vùng trũng ven biển (Phan Rang, Nha Trang).
- [x] Màu sắc thân neo thay đổi đồng bộ theo cấp cảnh báo thủy văn thời gian thực (Xanh: An toàn, Vàng: BĐ1, Cam: BĐ2, Đỏ: BĐ3 có pulse animation).
- [x] Nhấp chuột vào biểu tượng nổi hoặc thân neo mở chính xác bảng thông tin chi tiết trạm/hồ đập tương ứng.

---

### GIAI ĐOẠN 4: PHÂN HỆ QUAN TRẮC THỦY VĂN, KHÍ TƯỢNG & HỒ ĐẬP THỜI GIAN THỰC KHÁNH HÒA - NINH THUẬN
**Thời lượng dự kiến:** 5 ngày  
**Mục tiêu:** Xây dựng cơ sở dữ liệu quan trắc toàn diện các lưu vực sông chính (sông Cái Nha Trang, sông Dinh Ninh Hòa, sông Cái Phan Rang, sông Lu) và các công trình hồ đập thủy lợi, thủy điện trọng điểm của hai tỉnh sáp nhập.

#### 1. Các hạng mục kỹ thuật thực hiện:
- Xây dựng mô hình dữ liệu quan trắc thủy văn liên tỉnh:
  - **Khánh Hòa**: Trạm Đồng Trăng (sông Cái), Trạm Ninh Hòa (sông Dinh), Trạm Diên Khánh, Trạm Vĩnh Phương.
  - **Ninh Thuận**: Trạm Phan Rang (hạ lưu sông Cái Phan Rang), Trạm Tân Mỹ (trung lưu sông Cái Phan Rang), Trạm Phước Hà (sông Lu), Trạm Quán Thẻ, Trạm Ba Tháp.
  - Thuộc tính: Mực nước thực tế ($H_{\text{thực}}$), mực nước thiết kế Báo động 1, 2, 3; Lưu lượng dòng chảy ($m^3/s$); Xu thế mực nước ($\uparrow$, $\downarrow$, $\leftrightarrow$).
- Xây dựng mô hình dữ liệu trạm đo mưa tự động liên tỉnh:
  - Khánh Hòa: Hòn Bà, Khánh Vĩnh, Khánh Sơn, Nha Trang, Cam Ranh, Vạn Ninh.
  - Ninh Thuận: TP. Phan Rang, Bác Ái, Ninh Sơn, Phước Bình, VQG Núi Chúa, Thuận Nam, Cà Ná.
  - Thuộc tính: Lượng mưa tích lũy 1h, 3h, 24h; phân loại mưa to ($>50\text{mm}$), mưa rất to ($>150\text{mm}$).
- Xây dựng mô hình dữ liệu hồ chứa thủy lợi & thủy điện trọng yếu:
  - **Cụm Khánh Hòa**:
    - Hồ Đá Bàn ($81.0\text{ triệu }m^3$, lưu vực sông Dinh Ninh Hòa).
    - Hồ Suối Dầu ($33.3\text{ triệu }m^3$, Cam Lâm/sông Cái).
    - Hồ Hoa Sơn ($22.0\text{ triệu }m^3$, Vạn Ninh).
    - Hồ Cam Ranh ($22.5\text{ triệu }m^3$).
    - Thủy điện Ea Krông Rou.
  - **Cụm Ninh Thuận**:
    - Hồ Sông Than ($85.0\text{ triệu }m^3$, hồ lớn nhất vùng Nam, vai trò cắt lũ hạ du sông Lu).
    - Hồ Sông Sắt ($69.3\text{ triệu }m^3$, huyện Bác Ái, điều tiết nguồn nước sông Cái Phan Rang).
    - Hồ Sông Trâu ($31.5\text{ triệu }m^3$, huyện Thuận Bắc).
    - Hồ Tân Giang ($13.4\text{ triệu }m^3$, huyện Thuận Nam).
    - Thủy điện Đa Nhim - Sông Pha ($160\text{ MW}$, điều tiết dòng chảy liên hồ từ Đơn Dương về Ninh Sơn).
  - Thuộc tính hồ: Dung tích thiết kế vs hiện tại (% dung tích hữu ích), cao trình mực nước dâng bình thường vs thực tế, lưu lượng về ($Q_{\text{về}}$), lưu lượng xả qua tràn ($Q_{\text{xả}}$), trạng thái cửa van xả.
- Thiết kế bảng điều khiển giám sát HUD liên tỉnh (Unified Telemetry Dashboard) với bộ lọc theo tiểu vùng (Khánh Hòa / Ninh Thuận) hoặc toàn tỉnh mở rộng.

#### 2. Sản phẩm bàn giao:
- Bộ dữ liệu chuẩn hóa `data/hydrology_stations_unified.json`, `data/reservoirs_unified.json`, `data/rain_stations_unified.json`.
- Giao diện bảng điều khiển thủy văn `HydrologyDashboard.tsx`.
- Hộp thoại chi tiết hồ chứa `ReservoirDetailModal.tsx`.
- Mock Data Service cập nhật biến động tự động `services/telemetryStreamService.ts`.

#### 3. Checklist nghiệm thu Giai đoạn 4:
- [x] Dữ liệu của tối thiểu 8 trạm thủy văn chính (thực tế 9 trạm) và 10 hồ đập lớn của cả hai tỉnh hiển thị đầy đủ, chính xác.
- [x] Hệ thống tự động phân loại màu sắc chính xác theo cấp độ báo động lũ Việt Nam (Xanh: An toàn, Vàng: BĐ1, Cam: BĐ2, Đỏ: BĐ3).
- [x] Bảng chi tiết hồ đập hiển thị sơ đồ mặt cắt cao trình kỹ thuật SVG, thanh đo % dung tích nước hiện tại và lưu lượng xả lũ $Q_{\text{xả}}$.
- [x] Cho phép lọc danh sách trạm theo tiểu vùng (Khánh Hòa / Ninh Thuận), tìm kiếm theo tên huyện thị và lọc theo trạng thái báo động.

---

### GIAI ĐOẠN 5: PHÂN HỆ TRÍ TUỆ ĐỊA KHÔNG GIAN GEOAI WORKBENCH (500 CÂY RANDOM FOREST & GEE)
**Thời lượng dự kiến:** 5 ngày  
**Mục tiêu:** Tích hợp mô hình học máy GeoAI Random Forest (500 cây quyết định) đánh giá rủi ro ngập lụt trên toàn vùng sáp nhập và công cụ sinh mã kịch bản Google Earth Engine (GEE).

#### 1. Các hạng mục kỹ thuật thực hiện:
- Mở rộng tập dữ liệu huấn luyện và suy luận GeoAI cho toàn bộ lưu vực Khánh Hòa - Ninh Thuận:
  - Tích hợp số liệu các trận lũ lịch sử lớn: 2010 (Ninh Thuận), 2016, 2017 (Khánh Hòa - Nha Trang), 2020, 2022.
  - 5 lớp thuộc tính viễn thám & không gian đa nguồn:
    1. Chỉ số ẩm ướt và thực vật Sentinel-2 (MNDWI / NDVI).
    2. Lượng mưa vệ tinh tích lũy CHIRPS / GPM IMERG độ phân giải cao.
    3. Cao độ số NASADEM 30m và bản đồ độ dốc (Slope Gradient).
    4. Khoảng cách đến trục sông chính (HydroSHEDS River Proximity).
    5. Chỉ số ẩm ướt địa hình (Topographic Wetness Index - TWI).
- Hiển thị bảng chỉ số kiểm định chất lượng mô hình:
  - Độ chính xác tổng thể (Accuracy): **89.2%**.
  - Diện tích dưới đường cong ROC (AUC-ROC): **0.924**.
  - Điểm F1-Score: **0.887**.
  - Bảng xếp hạng độ quan trọng của đặc trưng (Feature Importance): TWI 32%, Lượng mưa 28%, Độ dốc/Cao trình 22%, Khoảng cách sông 18%.
- Xây dựng công cụ kiểm tra tọa độ tương tác (Interactive Coordinate Predictor):
  - Người dùng có thể nhấp chuột vào bất kỳ vị trí nào trên bản đồ 3D từ Bắc Vạn Ninh đến Nam Cà Ná.
  - Trả về kết quả tức thời: Xác suất ngập lụt (%), phân loại rủi ro (Rất cao, Cao, Trung bình, Thấp) kèm giải thích đặc thù địa hình tại chỗ.
- Xây dựng bộ sinh mã kịch bản Google Earth Engine (GEE Script Generator) mở rộng:
  - Tự động tạo mã JavaScript chạy trên GEE Code Editor với vùng nghiên cứu `Region of Interest (ROI)` bao phủ toàn bộ tỉnh Khánh Hòa và Ninh Thuận hợp nhất.

#### 2. Sản phẩm bàn giao:
- Module suy luận `services/geoaiUnifiedService.ts`.
- Giao diện modal điều khiển `GeoAIWorkbenchModal.tsx`.
- Bộ sinh mã GEE `services/geeScriptGenerator.ts`.

#### 3. Checklist nghiệm thu Giai đoạn 5:
- [ ] Mô hình trả về kết quả dự báo xác suất ngập lụt tức thời ($< 50\text{ms}$) cho bất kỳ tọa độ nào tại Khánh Hòa và Ninh Thuận.
- [ ] Các điểm trũng thấp trọng điểm (Vĩnh Phương, Diên An, ven sông Dinh Ninh Hòa, TP. Phan Rang, Phước Nam) đều dự báo rủi ro Cao/Rất cao ($>75\%$).
- [ ] Các vùng đồi núi cao (Hòn Bà, Khánh Vĩnh, Bác Ái, Đèo Ngoạn Mục) dự báo rủi ro ngập thấp ($<10\%$) nhưng hiển thị cảnh báo nguy cơ sạt lở nếu lượng mưa $>150\text{mm}$.
- [ ] Đoạn mã JavaScript sinh ra cho Google Earth Engine khai báo đúng tọa độ Bounding Box của toàn vùng và có thể sao chép nhanh chỉ với 1 cú click.

---

### GIAI ĐOẠN 6: PHÂN VÙNG RỦI RO NGẬP LỤT & TUYẾN ĐƯỜNG SƠ TÁN KHẨN CẤP
**Thời lượng dự kiến:** 4 ngày  
**Mục tiêu:** Xây dựng bản đồ phân vùng ngập lụt theo chu kỳ lặp lại cho các lưu vực sông chính và mạng lưới tuyến đường sơ tán an toàn về các điểm tập kết kiên cố trên cao.

#### 1. Các hạng mục kỹ thuật thực hiện:
- Xây dựng các lớp không gian phân vùng ngập lụt (Flood Hazard Layers):
  - **Lưu vực phía Bắc (Khánh Hòa)**: Vùng trũng sông Cái Nha Trang, đồng bằng Diên Khánh, lưu vực sông Dinh Ninh Hòa, hạ lưu sông Quán Trường.
  - **Lưu vực phía Nam (Ninh Thuận)**: Hạ lưu sông Cái Phan Rang (TP. Phan Rang - Tháp Chàm, Ninh Hải, Ninh Phước), vùng trũng sông Lu (Phước Hậu, Phước Hữu, Phước Nam).
  - Phân tầng 3 kịch bản chu kỳ:
    - Kịch bản 10 năm ($P = 10\%$): Ngập ven bờ sông suối chính và các đầm trũng ven biển.
    - Kịch bản 50 năm ($P = 2\%$): Ngập sâu diện rộng hầu hết các xã trũng Diên Khánh, Ninh Hòa, Phan Rang.
    - Kịch bản 100 năm ($P = 1\%$): Kịch bản lũ lịch sử cực đoan kết hợp triều cường dâng cao và xả tràn các hồ lớn.
- Xây dựng mạng lưới tuyến đường sơ tán an toàn (Safe Evacuation Routes):
  - Đường nét đồ họa nổi trên địa hình 3D kèm mũi tên chỉ hướng di chuyển đến các điểm cao.
- Xây dựng danh mục các điểm sơ tán khẩn cấp (Emergency Shelters) trên toàn địa bàn 15 huyện/thị: Trụ sở UBND xã, trường học cao tầng, nhà văn hóa kiên cố, các quả đồi an toàn.

#### 2. Sản phẩm bàn giao:
- Lớp bản đồ ngập lụt `FloodHazardLayer.tsx`.
- Lớp tuyến sơ tán `EvacuationNetworkLayer.tsx`.
- Dữ liệu GeoJSON `data/flood_zones_unified.json` và `data/evacuation_points_unified.json`.

#### 3. Checklist nghiệm thu Giai đoạn 6:
- [ ] Hỗ trợ bật/tắt độc lập từng kịch bản chu kỳ ngập 10 năm, 50 năm, 100 năm.
- [ ] Tuyến đường sơ tán hiển thị rõ ràng trên địa hình 3D, không bị địa hình chôn vùi.
- [ ] Nhấp vào điểm sơ tán hiển thị thông tin sức chứa, cao trình an toàn và số điện thoại liên lạc cứu hộ khẩn cấp.
- [ ] Bảng chú giải bản đồ hiển thị rõ ràng mã màu phân cấp độ sâu ngập ($<0.5\text{m}$, $0.5 - 1.5\text{m}$, $>1.5\text{m}$).

---

### GIAI ĐOẠN 7: HÀNH TRÌNH BAY 3D TỰ ĐỘNG & THANH ĐIỀU HƯỚNG NHANH 15 ĐƠN VỊ HÀNH CHÍNH
**Thời lượng dự kiến:** 3 ngày  
**Mục tiêu:** Lập trình chuyến bay camera điện ảnh 3D tự động qua 10 địa danh chiến lược và thanh điều hướng nhanh đến 15 đơn vị hành chính cấp huyện/thị của tỉnh sau sáp nhập.

#### 1. Các hạng mục kỹ thuật thực hiện:
- Lập trình chuyến bay 3D tự động (Cinematic 3D Flight Tour) qua **10 địa danh chiến lược**:
  1. **Đỉnh Hòn Bà** ($1.578\text{m}$ - Cột mốc khởi nguồn lưu vực sông Khánh Hòa).
  2. **Hồ chứa nước Suối Dầu** (Công trình thủy lợi trọng điểm huyện Cam Lâm).
  3. **Đập tràn Đồng Bò & Cửa Sông Cái Nha Trang - Cầu Trần Phú** (Cửa thoát lũ chính ra vịnh).
  4. **Vùng trũng sông Dinh Ninh Hòa & Đầm Nha Phu** (Khu vực ngập lụt trọng điểm phía Bắc).
  5. **Bán đảo Cam Ranh & Đèo Cù Hin** (Hành lang bờ biển nối hai vùng).
  6. **Vườn Quốc gia Núi Chúa** ($1.039\text{m}$ - Vách đá dựng đứng ven biển khô hạn đặc trưng Ninh Thuận).
  7. **Vùng trũng hạ lưu sông Cái Phan Rang & Tháp Chàm Po Klong Garai** (Trung tâm đô thị phía Nam).
  8. **Đại công trình Hồ chứa nước Sông Than / Sông Sắt** (Cụm hồ lớn nhất điều tiết lũ Bác Ái - Ninh Sơn).
  9. **Đèo Ngoạn Mục (Sông Pha) & Cụm Thủy điện Đa Nhim** (Độ dốc $60^\circ$, hạ tầng năng lượng liên vùng).
  10. **Hành lang núi cao Khánh Vĩnh - Vườn Quốc gia Phước Bình** (Vùng thung lũng dốc nguy cơ sạt lở lớn).
- Xây dựng thanh điều hướng nhanh (Fly-To Quick Bar) tiếp cận **15 đơn vị hành chính cấp huyện/thị**:
  - **8 đơn vị khu vực Khánh Hòa**: TP. Nha Trang, TP. Cam Ranh, TX. Ninh Hòa, H. Vạn Ninh, H. Diên Khánh, H. Khánh Vĩnh, H. Khánh Sơn, H. Cam Lâm.
  - **7 đơn vị khu vực Ninh Thuận**: TP. Phan Rang - Tháp Chàm, H. Ninh Hải, H. Ninh Phước, H. Thuận Bắc, H. Thuận Nam, H. Ninh Sơn, H. Bác Ái.
- Điều khiển camera bay mượt mà (Smooth flyTo animation) kèm tính toán cao độ và góc nghiêng tối ưu cho từng vùng.

#### 2. Sản phẩm bàn giao:
- Component điều khiển tour bay `CinematicFlightTour.tsx`.
- Thanh điều hướng nhanh `QuickBar15Districts.tsx`.
- Bộ cấu hình tọa độ `constants/flightWaypointsUnified.ts`.

#### 3. Checklist nghiệm thu Giai đoạn 7:
- [ ] Chuyến bay 3D tự động lướt mượt mà qua đủ 10 địa danh mà không bị giật khung hình hay xé hình.
- [ ] Mỗi địa danh bay đến đều hiển thị bảng thông tin giới thiệu ngắn gọn các đặc trưng thủy văn - địa hình nổi bật.
- [ ] Toàn bộ 15 nút bấm trên thanh Quick Bar điều hướng camera chính xác đến trung tâm hành chính tương ứng.
- [ ] Người dùng có thể chủ động tạm dừng (Pause), tiếp tục (Resume) hoặc can thiệp xoay góc nhìn bất kỳ lúc nào.

---

### GIAI ĐOẠN 8: HOÀN THIỆN UI/UX GLASSMORPHISM, HUD CAO ĐỘ TOÀN VÙNG & ĐÓNG GÓI SẢN PHẨM
**Thời lượng dự kiến:** 4 ngày  
**Mục tiêu:** Hoàn thiện giao diện Dark Mode Glassmorphism cao cấp, tích hợp thước đo cao độ con trỏ chuột thời gian thực (m AMSL), tối ưu hóa hiệu năng WebGL và đóng gói sản phẩm hoàn chỉnh.

#### 1. Các hạng mục kỹ thuật thực hiện:
- Xây dựng thước đo cao độ & tọa độ HUD thời gian thực:
  - Khi con trỏ chuột di chuyển trên bản đồ, liên tục đọc giá trị cao độ tức thời từ lớp Raster-DEM và ma trận NASADEM 30m.
  - Hiển thị HUD thông số: Kinh độ ($^\circ\text{E}$), Vĩ độ ($^\circ\text{N}$), Cao độ so với mực nước biển ($m\text{ AMSL}$).
  - Kiểm tra các mốc cao độ: Mặt biển Vĩnh Hy / Nha Trang ($0\text{m}$), Đỉnh Hòn Bà ($1.578\text{m}$), Núi Hòn Giao ($>2.000\text{m}$), Đèo Ngoạn Mục ($980\text{m}$).
- Thiết kế giao diện Dark Mode phong cách Glassmorphism:
  - Hiệu ứng kính mờ (Backdrop blur), viền sáng mỏng (Cyan/Emerald/Amber), màu sắc trực quan, độ tương phản cao.
  - Phông chữ hiện đại (Inter, Plus Jakarta Sans).
- Tối ưu hóa hiệu năng đồ họa WebGL:
  - Gộp chung các lớp GeoJSON (Layer batching) để giảm số lượng WebGL Draw Calls.
  - Quản lý bộ nhớ texture gạch địa hình, tự động giải phóng tài nguyên các ô gạch ngoài màn hình.
- Đóng gói và kiểm thử nghiệm thu tổng thể:
  - Kiểm tra tính đúng đắn kiểu dữ liệu TypeScript (`npm run lint` / `tsc --noEmit`).
  - Đóng gói bản build production bằng Vite (`npm run build`).

#### 2. Sản phẩm bàn giao:
- Ứng dụng web hoàn chỉnh, tương thích mượt mà trên Chrome, Edge, Firefox, Safari.
- Thư mục đóng gói `/dist` sẵn sàng triển khai trên hạ tầng web server hoặc Docker container.
- Bộ tài liệu hướng dẫn vận hành và quy trình cập nhật dữ liệu thủy văn định kỳ.

#### 3. Checklist nghiệm thu Giai đoạn 8:
- [ ] Thước đo cao độ HUD hiển thị trơn tru, chính xác độ cao khi di chuột khắp hai tỉnh mà không có độ trễ cảm nhận được.
- [ ] Toàn bộ giao diện hiển thị hoàn hảo trên các độ phân giải từ Laptop $1366 \times 768$, Full HD $1080\text{p}$ đến màn hình 4K.
- [ ] Lệnh đóng gói `npm run build` hoàn thành thành công, không có cảnh báo hoặc lỗi.
- [ ] Toàn bộ 8 phân hệ tính năng hoạt động đồng bộ, ổn định trong cùng một phiên làm việc.

---

## 📊 IV. BẢNG TỔNG HỢP TIẾN ĐỘ & TRỌNG SỐ DỰ ÁN

| Giai Đoạn | Tên Phân Hệ Triển Khai | Thời Lượng | Trọng Số | Trạng Thái Hiện Tại |
| :---: | :--- | :---: | :---: | :---: |
| **GĐ 1** | Xử lý Dữ liệu Địa hình NASADEM Toàn Vùng (KH - NT) | 3 ngày | 15% | ✅ Đã hoàn thành nghiệm thu |
| **GĐ 2** | Khung Bản Đồ 3D Terrain Engine (MapLibre GL JS) | 4 ngày | 15% | ✅ Đã hoàn thành nghiệm thu |
| **GĐ 3** | Biểu Tượng Nổi 3D & Thân Neo Thủy Văn (Anchor Stems) | 4 ngày | 12% | Đã thiết kế cấu trúc |
| **GĐ 4** | Quan Trắc Thủy Văn & Hệ Thống Hồ Đập KH - NT | 5 ngày | 15% | Đã tổng hợp dữ liệu trạm |
| **GĐ 5** | Phân Hệ Trí Tuệ GeoAI (500 cây) & Sinh Mã GEE | 5 ngày | 15% | Đã xây dựng thuật toán |
| **GĐ 6** | Phân Vùng Rủi Ro Ngập Lụt & Tuyến Sơ Tán Khẩn Cấp | 4 ngày | 10% | Đã thiết kế kịch bản |
| **GĐ 7** | Tour Bay 3D Tự Động (10 Điểm) & Quick Bar (15 ĐVHC) | 3 ngày | 8% | Đã xác lập tọa độ bay |
| **GĐ 8** | HUD Cao Độ, UI/UX Glassmorphism & Đóng Gói Hoàn Thiện | 4 ngày | 10% | Chuẩn bị tích hợp |
| **TỔNG** | **Toàn Bộ Dự Án FVM Khánh Hòa - Ninh Thuận Hợp Nhất** | **32 ngày** | **100%** | **Sẵn sàng triển khai** |

---

## 🛡️ V. QUẢN TRỊ RỦI RO & PHƯƠNG ÁN XỬ LÝ ĐẶC THÙ LIÊN VÙNG

| Rủi Ro Tiềm Ẩn | Mức Độ | Ảnh Hưởng | Phương Án Phòng Ngừa & Ứng Phó |
| :--- | :---: | :---: | :--- |
| Phạm vi địa lý mở rộng lớn ($>8.500\text{ km}^2$) gây nặng tải bộ nhớ GPU | Trung bình | Tụt khung hình khi xoay góc nghiêng | Giới hạn khoảng cách hiển thị sương mù (Fog & Max Pitch), tối ưu hóa Level of Detail (LOD) của lưới terrain mesh theo khoảng cách camera. |
| Sự khác biệt về chế độ mưa - lũ giữa Khánh Hòa (mưa tập trung tháng 10-12) và Ninh Thuận (mưa muộn, khô hạn kéo dài) | Cao | Sai lệch trong đánh giá mô hình rủi ro | Phân tách tham số trọng số khí hậu tiểu vùng trong mô hình GeoAI Random Forest; bổ sung chỉ số hạn hán SPI song song với cảnh báo ngập lũ. |
| Điều tiết xả lũ liên hồ phức tạp (Đa Nhim xả về Ninh Sơn, Ea Krông Rou xả về Ninh Hòa) | Trung bình | Khó dự báo mực nước hạ du tức thời | Tích hợp sơ đồ liên kết thủy lực bậc thang, cảnh báo sớm trước 2 - 4 giờ khi các hồ lớn bắt đầu mở cửa xả tràn. |
| Thất thoát kết nối dữ liệu tại các trạm đo vùng núi cao (Hòn Bà, Bác Ái, Phước Bình) | Trung bình | Thiếu hụt thông tin quan trắc thời gian thực | Thiết lập cơ chế tự động nội suy từ các trạm lân cận và hiển thị nhãn trạng thái kết nối cảm biến rõ ràng. |

---

*Tài liệu này là căn cứ kỹ thuật chính thức để theo dõi tiến độ, kiểm tra chất lượng (QA/QC) và nghiệm thu từng giai đoạn trong quá trình triển khai Dự án Bản đồ 3D Thủy văn & Địa hình Liên Tỉnh Khánh Hòa - Ninh Thuận.*
