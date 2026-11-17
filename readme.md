# Hệ Thống Bản Đồ 3D Thủy Văn & Địa Hình Tỉnh Khánh Hòa (Khanh Hoa 3D Hydrology & Terrain System)

Hệ thống thông tin địa lý và bản đồ 3D tương tác chuyên sâu phục vụ giám sát thủy văn, dự báo nguy cơ ngập lụt, cảnh báo hồ đập và phân tích địa hình thực tế tại tỉnh Khánh Hòa. Ứng dụng tích hợp dữ liệu mô hình số độ cao thực tế NASADEM 30m từ OpenTopography, công nghệ biểu tượng nổi 3D (Elevated Symbols Above Terrain) trên MapLibre GL JS, và mô hình học máy GeoAI Random Forest (500 cây quyết định) đánh giá tính dễ bị tổn thương do ngập lụt.

---

## 🌟 1. Danh Sách Tính Năng & Chức Năng Của Chương Trình

Hệ thống được thiết kế với đầy đủ các phân hệ chức năng từ trực quan hóa địa không gian 3D, quan trắc dữ liệu thời gian thực đến phân tích AI nâng cao:

### 1.1. Bản Đồ Địa Hình 3D Thực Tế (MapLibre 3D Terrain Engine)
- **Tích hợp dữ liệu độ cao NASADEM 30m**: Sử dụng tập dữ liệu DEM độ phân giải cao trích xuất từ OpenTopography (Job ID: `rt1792845476415`) bao phủ toàn bộ tỉnh Khánh Hòa (từ vùng núi cao Khánh Vĩnh, Hòn Bà 1.578m đến đồng bằng Diên Khánh, Nha Trang và vịnh Cam Ranh).
- **Mã hóa gạch Terrain-RGB chuẩn quốc tế**: Dữ liệu raster GeoTIFF được chuyển đổi thành các lát gạch địa hình `raster-dem` định dạng Mapbox Terrain-RGB (`elevation = -10000 + ((R * 256 * 256 + G * 256 + B) * 0.1)`).
- **Tùy chỉnh hệ số phóng đại địa hình (Terrain Exaggeration)**: Cho phép chuyển đổi linh hoạt độ nổi khối địa hình giữa các mức `x1.0`, `x1.5`, `x2.0` và `x3.0` để quan sát rõ nét hẻm núi, thung lũng sông và sườn dốc thoát nước.
- **Tự do điều khiển góc nhìn không gian 3 chiều**:
  - Xoay hướng la bàn (Bearing: 0° - 360°), tự động khóa và đưa về hướng Bắc chuẩn.
  - Thay đổi góc nghiêng camera (Pitch: 0° - 85°) để quan sát toàn cảnh từ trên cao hoặc nhìn nghiêng theo sườn núi.
  - Chuyển đổi nhanh chế độ hiển thị 2D (bản đồ phẳng) và 3D (bản đồ địa hình thực).

### 1.2. Công Nghệ Biểu Tượng Nổi 3D & Thân Neo Địa Hình (Elevated Symbols Above Terrain)
- **Kỹ thuật Symbol Height Offset của MapLibre GL JS**: Các biểu tượng trạm đo, hồ chứa nước và điểm cảnh báo được nâng lơ lửng trên không trung ở cao độ cố định so với mặt đất (`symbol-height-offset: 55m - 80m` và `symbol-height-anchor: ground`).
- **Thân neo 3D (Dynamic Anchor Stems)**: Các đường thẳng đồ họa 3D nối từ đáy biểu tượng ghim thẳng đứng xuống bề mặt địa hình gồ ghề bên dưới, giúp người dùng định vị chính xác vị trí thực tế trên mặt đất bất kể góc nghiêng của camera mà không bị địa hình che khuất.
- **Hệ thống nhãn thông minh (Smart 3D Badges)**: Hiển thị tên trạm, giá trị mực nước, lượng mưa và dung tích hồ ngay trên không gian 3D với màu sắc phân cấp theo mức độ an toàn và cảnh báo.

### 1.3. Phân Hệ Quan Trắc Thủy Văn & Khí Tượng Thời Gian Thực
- **Mạng lưới trạm thủy văn chính**: Trạm Đồng Trăng (sông Cái Nha Trang), trạm Ninh Hòa (sông Dinh), trạm Diên Khánh, trạm Vĩnh Phương...
  - Giám sát mực nước thực tế (m) so với mực nước lịch sử.
  - Cảnh báo phân cấp tự động theo cấp độ lũ Việt Nam: Bình thường, Báo động 1 (BD1), Báo động 2 (BD2), Báo động 3 (BD3 - khẩn cấp).
  - Đo đạc lưu lượng dòng chảy ($m^3/s$) và xu thế mực nước (đang lên, đang xuống, ổn định).
- **Mạng lưới trạm đo mưa tự động**: Các trạm Khánh Sơn, Khánh Vĩnh, Hòn Bà, Cam Ranh, Vạn Ninh:
  - Cập nhật lượng mưa tích lũy 1h, 3h, 24h và lượng mưa dự báo.
  - Phân loại cấp độ mưa: Mưa nhỏ, mưa vừa, mưa to, mưa rất to (trên 150mm/24h).

### 1.4. Phân Hệ Giám Sát Hồ Chứa Thủy Lợi & Thủy Điện
- **Giám sát hệ thống hồ đập trọng yếu tỉnh Khánh Hòa**: Hồ Đá Bàn (81 triệu $m^3$), Hồ Suối Dầu (33 triệu $m^3$), Hồ Hoa Sơn (22 triệu $m^3$), Hồ Cam Ranh (22.5 triệu $m^3$), Thủy điện Ea Krông Rou...
- **Thông số kỹ thuật chi tiết**:
  - Dung tích thiết kế toàn bộ và dung tích hiện tại (% dung tích hữu ích).
  - Cao trình mực nước dâng bình thường vs cao trình mực nước thực tế.
  - Lưu lượng nước về hồ ($Q_{về}$) và lưu lượng xả qua tràn/phát điện ($Q_{xả}$).
  - Trạng thái cửa xả tràn (đóng hoàn toàn, xả điều tiết, xả tràn khẩn cấp).

### 1.5. Phân Hệ GeoAI Workbench - Mô Hình Random Forest Dự Báo Ngập Lụt
- **Mô hình học máy 500 cây quyết định (Random Forest 500-Tree Classifier)**:
  - Huấn luyện trên bộ dữ liệu tổng hợp từ các trận lũ lịch sử tỉnh Khánh Hòa (2016, 2017, 2020, 2022).
  - Tích hợp 5 lớp dữ liệu viễn thám và không gian đa nguồn:
    1. Chỉ số viễn thám nước bề mặt Sentinel-2 (MNDWI / NDWI) & thực vật (NDVI).
    2. Dữ liệu lượng mưa vệ tinh CHIRPS & GPM IMERG độ phân giải cao.
    3. Mô hình số độ cao NASADEM 30m và bản đồ độ dốc địa hình (Slope Gradient).
    4. Mạng lưới thủy hệ và khoảng cách đến dòng chính (HydroSHEDS River Proximity).
    5. Chỉ số ẩm ướt địa hình (Topographic Wetness Index - TWI).
- **Báo cáo chỉ số hiệu năng chuẩn khoa học**:
  - Độ chính xác tổng thể (Accuracy): **89.2%**.
  - Diện tích dưới đường cong ROC (AUC-ROC): **0.924**.
  - Điểm F1-Score: **0.887**.
  - Ma trận nhầm lẫn (Confusion Matrix) và bảng đóng góp thuộc tính (Feature Importance).
- **Công cụ kiểm thử dự báo tọa độ tương tác (Interactive Coordinate Predictor)**:
  - Cho phép người dùng nhập tọa độ Kinh độ/Vĩ độ bất kỳ tại Khánh Hòa hoặc chọn điểm mẫu (Vĩnh Phương, Ninh Diêm, Diên An, Thung lũng Khánh Vĩnh).
  - Trả về xác suất ngập lụt (%), phân loại mức độ rủi ro (Rất cao, Cao, Trung bình, Thấp) kèm giải thích đặc trưng địa hình tại chỗ.
- **Xuất mã nguồn Google Earth Engine (GEE Script Generator)**:
  - Tạo sẵn đoạn mã JavaScript hoàn chỉnh để chạy trực tiếp trên Google Earth Engine Code Editor phục vụ nghiên cứu khoa học và báo cáo chuyên ngành.


### 1.8. Thước Đo Cao Độ Địa Hình & Tọa Độ Con Trỏ Thực Tế
- **Đọc cao độ tức thời từ lớp Raster-DEM**: Khi di chuyển chuột trên bản đồ, hệ thống liên tục truy vấn giá trị pixel độ cao thực tế của địa hình bên dưới.
- Hiển thị HUD thông số: Kinh độ (Longitude), Vĩ độ (Latitude), Cao độ so với mực nước biển (Elevation in meters AMSL).

### 1.9. Bản Đồ Vùng Nguy Cơ Ngập Lụt & Tuyến Đường Sơ Tán Khẩn Cấp
- Bản đồ nhiệt phân vùng ngập lụt theo chu kỳ lặp lại 10 năm, 50 năm và 100 năm.
- Hệ thống đường sơ tán an toàn vượt lũ nối các khu dân cư trũng thấp đến các điểm sơ tán tập trung (trường học, nhà văn hóa, trụ sở UBND kiên cố trên đồi cao).

---

## 📦 2. Danh Sách Các Thư Viện Đang Sử Dụng Trong Dự Án

Dự án được xây dựng trên nền tảng công nghệ hiện đại nhất với kiến trúc module hóa chặt chẽ. Dưới đây là bảng phân loại và vai trò chi tiết của từng thư viện được khai báo trong `package.json`:

### 2.1. Thư Viện Runtime Chính (Dependencies)

| Tên Thư Viện | Phiên Bản | Mục Đích & Vai Trò Trong Dự Án |
| :--- | :--- | :--- |
| **`maplibre-gl`** | `^6.15.0` | **Trục xương sống của bản đồ 3D**: Thư viện bản đồ WebGL vector mã nguồn mở hàng đầu thế giới. Chịu trách nhiệm render địa hình 3D thực tế thông qua nguồn dữ liệu `raster-dem`, áp dụng kỹ thuật ghim biểu tượng lơ lửng trên không trung (`symbol-height-offset` và `symbol-height-anchor: ground`), điều khiển camera xoay (bearing) và nghiêng (pitch) 3 chiều mượt mà. |
| **`react`** | `^19.0.1` | **Thư viện giao diện cốt lõi**: Khung thư viện JavaScript xây dựng cấu trúc UI dạng component, cung cấp Virtual DOM thế hệ mới của React 19, tối ưu hóa quá trình re-render các bảng dữ liệu điều khiển phức tạp. |
| **`react-dom`** | `^19.0.1` | **Cầu nối React với trình duyệt**: Thực thi render cây React Component vào cấu trúc DOM thật của trình duyệt web. |
| **`three`** | `^0.186.1` | **Đồ họa không gian 3D WebGL**: Thư viện đồ họa 3D tính toán ma trận tọa độ không gian, hỗ trợ các hiệu ứng hạt nước mô phỏng dòng chảy, vẽ các đường gióng thân neo (anchor stems) và tích hợp các lớp trực quan hóa 3D chuyên sâu. |
| **`geotiff`** | `^3.0.5` | **Giải mã dữ liệu ảnh viễn thám / GIS**: Thư viện chuyên dụng để đọc trực tiếp file ảnh vệ tinh GeoTIFF định dạng `nasadem_khanhhoa.tif` từ OpenTopography, trích xuất ma trận giá trị độ cao thực tế (elevation matrix) và siêu dữ liệu không gian (Bounding Box, BPS, NoData values). |
| **`pngjs`** | `^7.0.0` | **Xử lý và tạo ảnh Terrain-RGB**: Thư viện mã hóa và giải mã định dạng ảnh PNG ở mức độ byte nhị phân thô (Red, Green, Blue, Alpha). Được sử dụng trong quá trình biên tập dữ liệu độ cao thành các gạch địa hình Terrain-RGB chuẩn `{z}/{x}/{y}.png`. |
| **`lucide-react`** | `^0.546.0` | **Hệ thống Icon trực quan**: Bộ icon SVG phong phú, tải nhẹ và hiện đại dùng cho toàn bộ hệ thống nút bấm, thanh điều khiển camera, trạng thái cảnh báo hồ đập, trạm khí tượng và hộp thoại phân tích. |
| **`motion`** *(Framer Motion)* | `^12.23.24` | **Tạo hoạt cảnh giao diện chuyên nghiệp**: Cung cấp hiệu ứng chuyển động mượt mà cho các thanh trượt (sliders), cửa sổ modal (GeoAI Workbench, bảng thông tin chi tiết trạm), các thông báo động và hiệu ứng hover. |
| **`@google/genai`** | `^2.4.0` | **Google Gemini SDK thế hệ mới**: Cung cấp kết nối trực tiếp đến mô hình ngôn ngữ lớn và trí tuệ nhân tạo của Google, phục vụ tính năng trợ lý phân tích dữ liệu khí tượng thủy văn, tổng hợp kịch bản vận hành xả lũ tự động. |
| **`express`** | `^4.21.2` | **Máy chủ Node.js backend**: Đóng vai trò máy chủ trung gian nhẹ, phục vụ cung cấp các API dữ liệu quan trắc, điều phối dữ liệu gạch bản đồ địa hình cục bộ trong môi trường tích hợp. |
| **`dotenv`** | `^17.2.3` | **Quản lý biến môi trường**: Nạp an toàn các thông số cấu hình, cổng kết nối (port), khóa truy cập từ tệp `.env` vào bộ nhớ tiến trình Node.js. |
| **`vite`** | `^8.3.0` | **Công cụ phát triển & Build Tool siêu tốc**: Môi trường dev server với tính năng Hot Module Replacement (HMR) cực nhanh, tối ưu hóa đóng gói mã nguồn và xử lý các tệp tài nguyên tĩnh. |
| **`@vitejs/plugin-react`** | `^6.1.1` | **Plugin Vite cho React**: Tích hợp Fast Refresh và tối ưu hóa biên dịch mã nguồn JSX/TSX thông qua Babel/esbuild trong Vite. |
| **`@tailwindcss/vite`** | `^4.3.3` | **Plugin Vite cho Tailwind CSS v4**: Tích hợp trình biên dịch CSS tốc độ cao mới nhất của Tailwind trực tiếp vào chu trình build của Vite. |

---

### 2.2. Thư Viện Hỗ Trợ Phát Triển & Biên Dịch (devDependencies)

| Tên Thư Viện | Phiên Bản | Mục Đích & Vai Trò Trong Dự Án |
| :--- | :--- | :--- |
| **`typescript`** | `^7.0.2` | **Ngôn ngữ có định kiểu an toàn**: Kiểm tra kiểu tĩnh (Static Type Checking) cho toàn bộ logic bản đồ, định nghĩa kiểu dữ liệu GeoJSON, thuộc tính trạm đo, ngăn chặn triệt để các lỗi runtime tiềm ẩn. |
| **`tailwindcss`** | `^4.3.3` | **Framework CSS Utility-First**: Xây dựng toàn bộ giao diện người dùng theo phong cách Dark Mode chuyên nghiệp, thiết kế mặt kính mờ (Glassmorphism), thanh cuộn tùy chỉnh và bố cục linh hoạt trên mọi kích thước màn hình. |
| **`tsx`** | `^4.21.0` | **Trình thực thi TypeScript cho Node.js**: Cho phép chạy trực tiếp các tệp server hoặc các kịch bản chuyển đổi dữ liệu không gian viết bằng TypeScript mà không cần cấu hình biên dịch phức tạp. |
| **`esbuild`** | `^0.25.0` | **Trình đóng gói và biên dịch siêu tốc**: Lõi biên dịch bằng ngôn ngữ Go hỗ trợ tăng tốc độ đóng gói mã nguồn của Vite lên gấp nhiều lần so với các công cụ truyền thống. |
| **`autoprefixer`** | `^10.4.21` | **Tự động thêm tiền tố trình duyệt**: Tự động chèn các tiền tố CSS (-webkit-, -moz-) để đảm bảo giao diện 3D và các hiệu ứng hiển thị hoàn hảo trên Google Chrome, Mozilla Firefox, Apple Safari và Microsoft Edge. |
| **`@types/react`** & **`@types/react-dom`** | `^19.3.0` | Cung cấp định nghĩa kiểu TypeScript đầy đủ cho React 19 và React DOM. |
| **`@types/three`** | `^0.186.0` | Định nghĩa kiểu TypeScript cho thư viện đồ họa 3D Three.js. |
| **`@types/geojson`** | `^7946.0.16` | Định nghĩa chuẩn kiểu cấu trúc không gian quốc tế GeoJSON (Feature, FeatureCollection, Point, LineString, Polygon). |
| **`@types/pngjs`** | `^6.0.5` | Định nghĩa kiểu TypeScript cho thư viện xử lý ảnh nhị phân PNGjs. |
| **`@types/express`** | `^4.17.21` | Định nghĩa kiểu TypeScript cho các handler, request, response của máy chủ Express. |
| **`@types/node`** | `^22.14.0` | Định nghĩa kiểu TypeScript cho các API gốc của môi trường Node.js (Buffer, Path, FS, Process, v.v.). |

---

## 🚀 3. Hướng Dẫn Cài Đặt & Khởi Chạy Ứng Dụng

### Yêu Cầu Môi Trường
- **Git**
- **Node.js**: Phiên bản 20 LTS trở lên (npm được cài kèm Node.js).

### Cài Đặt Từ Đầu

Mở Terminal hoặc PowerShell tại thư mục dự án, nơi có tệp `package.json`. Nếu chưa có mã nguồn, clone repository trước:
   ```bash
   git clone https://github.com/rocsanga/FVM.git
   cd FVM
   ```

Cài đặt đúng các phiên bản phụ thuộc đã khóa trong `package-lock.json`:
   ```bash
   npm ci
   ```

Sau khi cài đặt hoàn tất, khởi chạy máy chủ phát triển:
   ```bash
   npm run dev
   ```
   Mở địa chỉ `http://localhost:3000` trong trình duyệt. Dừng máy chủ bằng `Ctrl+C`.

`node_modules/` là thư mục phụ thuộc được Git bỏ qua, không nằm trong repository. Nếu thư mục này bị xóa hoặc chưa được tạo sau khi clone, chạy lại `npm ci` tại thư mục dự án để cài đặt và khôi phục các gói cần thiết.

### Kiểm Tra & Đóng Gói

Kiểm tra kiểu dữ liệu:
   ```bash
   npm run lint
   ```

Chạy bộ kiểm thử:
   ```bash
   npm run test:all
   ```

Tạo bản build production:
   ```bash
   npm run build
   ```
   Tệp build được tạo trong thư mục `dist/`. Có thể xem thử bản build bằng:
   ```bash
   npm run preview
   ```

---

## 🗺️ 4. Nguồn Dữ Liệu Địa Không Gian (Data Attribution)

1. **NASADEM 30m Global Elevation Model**: Cung cấp bởi NASA JPL thông qua cổng dịch vụ khoa học [OpenTopography](https://portal.opentopography.org/) (Job Identifier: `rt1792845476415`).
2. **Dữ liệu thủy văn & trạm đo**: Tổng hợp dựa trên số liệu lịch sử của Đài Khí tượng Thủy văn khu vực Nam Trung Bộ và Ban Chỉ huy Phòng chống thiên tai tỉnh Khánh Hòa.
3. **Mạng lưới sông ngòi**: Dữ liệu chuẩn hóa từ cơ sở dữ liệu thủy văn toàn cầu WWF HydroSHEDS.
4. **Bản đồ nền (Base Map Tiles)**: CARTO Dark Matter / OpenStreetMap vector tile schema được tối ưu hóa cho hiển thị ban đêm và nổi bật dữ liệu chuyên đề 3D.
