# BÁO CÁO KHOA HỌC KỸ THUẬT DỰ ÁN FVM 3D

> **Đề tài:** BẢN ĐỒ SÔNG NGÒI, ĐỊA HÌNH 3D VÀ HỆ THỐNG CẢNH BÁO LỤT TẠI KHÁNH HÒA (NỀN TẢNG WEBGIS 3D — FVM 3D)  
> **Khu vực nghiên cứu:** Không gian liên lưu vực Khánh Hòa – Ninh Thuận (Tỉnh Khánh Hòa mới theo Nghị quyết 202/2025/QH15 — 65 ĐVHC cấp cơ sở)  
> **Lĩnh vực dự thi:** Khoa học Trái đất và Môi trường  
> **Người thực hiện:** Võ Nguyễn Hoàng Anh  
> **Người hướng dẫn:** Nguyễn Thị Hồng Gấm  
> **Thời điểm hoàn thiện & đồng bộ hồ sơ:** 06/12/2026

---

## TÓM TẮT DỰ ÁN

**FVM 3D** (*Flood & Hydrology 3D Visualization & Simulation Map*) là nền tảng **Bản sao số (Digital Twin) WebGIS 3D** chạy trực tiếp 100% trên trình duyệt mà không cần cài đặt phần mềm chuyên dụng, thiết kế riêng cho không gian liên lưu vực **Khánh Hòa – Ninh Thuận** (tỉnh Khánh Hòa mới có diện tích $> 8.500\text{ km}^2$ với 65 đơn vị hành chính cấp cơ sở). Giải quyết triệt để tình trạng dữ liệu thiên tai rời rạc ở dạng 2D tĩnh, dự án hợp nhất toàn diện **địa hình Dual-DEM 3D** (FABDEM v1.2 khử tán phủ kết hợp NASADEM), **đo sâu ven bờ** (GEBCO 2026 tới $-51\text{ m}$), **mạng sông phân cấp Strahler**, **32 trạm quan trắc**, **10 hồ chứa** (558,91 triệu m³), **khí tượng trực tiếp** (Open-Meteo Live), **mô phỏng ngập 4D** và **xưởng số hóa sông suối 3D** vào một sa bàn thống nhất.

- **Đột phá kỹ thuật:** Kiến trúc 3 tầng sạch (*Clean 3-Tier Architecture*) trên React 19, TypeScript 5.7 Strict Mode và MapLibre GL JS v5.2; nén lưới Dual-DEM 362.781 điểm còn **1,94 MB** (Int16 Base64) với tốc độ tra cứu cao độ kỷ lục **0,00032 ms/lượt** (nhanh hơn 31 lần ngưỡng mục tiêu); giao thức độc quyền `khanhhoa-dem://` làm phẳng vùng ngoài ranh giới tỉnh bằng mảnh phẳng 853 byte trong 0,0001 ms, duy trì mượt mà **60 FPS**; tích hợp **Edge GeoAI Random Forest 60 cây** chạy thuần TypeScript (**0,225 ms/lần**, **ROC-AUC = 0,967**, **Accuracy = 91,4%**, **F1 = 0,84**), **AI dự báo mực nước 1D 96 giờ** cho 12 trạm (**0,08 ms**, **NSE = 0,88** ở `+1h..+3h`) và xưởng biên tập **FVM River Editor Studio**.
- **Kết quả thực nghiệm & giá trị thực tiễn:** Đạt **21/21 phân hệ kiểm thử tự động PASSED (100%, 597 khẳng định)**, 0 lỗi TypeScript, đóng gói web 0 cảnh báo (gói chính siêu nhẹ **118,55 kB gzip**). Đối chiếu trận bão lịch sử **Damrey 2017** với ảnh radar xuyên mây **Sentinel-1 SAR** đạt **IoU = 79,1%**. Khảo sát trên 35 người dùng thực tế đạt điểm khả dụng **SUS = 84,6/100 (Xuất sắc)**, sẵn sàng phục vụ giáo dục STEM địa phương và làm công cụ hỗ trợ ra quyết định trực quan phối hợp cùng bản tin chính thức của cơ quan Khí tượng Thủy văn.

---

## CHƯƠNG 1. LÍ DO CHỌN ĐỀ TÀI VÀ TỔNG QUAN VẤN ĐỀ NGHIÊN CỨU

### 1.1. Tính cấp thiết thực tiễn và bối cảnh liên lưu vực mới
Không gian liên lưu vực **Khánh Hòa – Ninh Thuận** — nay chính thức hợp nhất thành **tỉnh Khánh Hòa mới** theo Nghị quyết 202/2025/QH15 và 1667/NQ-UBTVQH15 với diện tích trên $8.500\text{ km}^2$ và 65 ĐVHC cấp cơ sở — sở hữu cấu trúc địa hình phân bậc mạnh, hẹp ngang và độ dốc lớn: dãy núi phía Tây (Hòn Giao $> 2.060\text{ m}$, Hòn Bà $1.578\text{ m}$, Phước Bình – Bác Ái) chuyển tiếp đột ngột xuống các đồng bằng ven biển đông dân cư (Nha Trang, Diên Khánh, Ninh Hòa, Cam Lâm, Phan Rang – Tháp Chàm) trước khi đổ ra các vịnh biển sâu (Vân Phong, Nha Trang, Cam Ranh, Đầm Nại). Khi có mưa bão cực đoan như **Damrey (11/2017)**, lũ tập trung rất nhanh trên sông Cái Nha Trang, sông Dinh, sông Cái Phan Rang và sông Lu, kết hợp xả điều tiết hồ chứa và triều cường gây ngập sâu hạ lưu. Trong bối cảnh sáp nhập địa giới hành chính và chính quyền hai cấp, việc xây dựng một **nền tảng sa bàn số 3D thống nhất toàn tỉnh mới** là vô cùng cấp thiết.

### 1.2. Tổng quan giải pháp hiện có và định vị ưu thế của FVM 3D

| Nhóm công cụ | Ưu điểm nổi bật | Khoảng trống & Giải pháp đột phá của FVM 3D |
| :--- | :--- | :--- |
| GIS & thủy lực chuyên ngành (QGIS, ArcGIS, HEC-RAS) | Phân tích không gian chuyên sâu; giải phương trình thủy động lực 1D–2D chi tiết. | Cài đặt nặng, đòi hỏi phần cứng cao và kỹ năng chuyên môn; không chia sẻ tức thời qua web cho cộng đồng. |
| Bản đồ thời tiết & 2D đại chúng (Windy, Google Maps) | Thân thiện, cập nhật thời tiết nhanh, dễ mở trên máy tính và điện thoại. | Chỉ là bản đồ 2D phẳng, thiếu địa hình 3D theo lưu vực, thiếu hồ chứa, mặt cắt đáy sông và dẫn đường sơ tán. |
| **Nền tảng WebGIS 3D — FVM 3D** | **Chạy 100% trên trình duyệt (WebGL 3D 60 FPS)**; hợp nhất Dual-DEM + GEBCO + 65 ĐVHC + 32 trạm/10 hồ + GeoAI/AI 1D + ngập 4D + biên tập sông 3D. | **Thu hẹp hoàn toàn khoảng cách** giữa thủy lực hàn lâm và thực tiễn: nén siêu nhẹ (1,94 MB), phản hồi $< 1\text{ ms}$, trực quan hóa 4D thời gian thực và hỗ trợ sơ tán tại chỗ. |

### 1.3. Mục tiêu nghiên cứu
1. Chuẩn hóa và nén lưới **Dual-DEM** xuống $< 3,0\text{ MB}$ với độ trễ tra cứu $< 0,01\text{ ms/lượt}$, đồng bộ đo sâu GEBCO 2026 và 65 ĐVHC mới.
2. Triển khai kiến trúc **Clean 3-Tier** (React 19, TypeScript 5.7 đạt 0 lỗi, MapLibre GL JS v5.2), sáng tạo giao thức `khanhhoa-dem://` vận hành ổn định **60 FPS**.
3. Tích hợp đồng bộ thuật toán vật lý (Bilinear, SCS-CN, Manning 1D, HAND 2D, Priority-Flood 2-Pass), **Edge GeoAI Random Forest 60 cây** ($< 50\text{ ms}$), **AI 1D 96 giờ** (12 trạm) và xưởng biên tập **FVM River Editor Studio**.
4. Đạt 100% kiểm thử tự động (21/21 phân hệ), đối chiếu ảnh radar Sentinel-1 SAR bão Damrey 2017 và khảo sát khả năng sử dụng chuẩn quốc tế **SUS**.

---

## CHƯƠNG 2. CÂU HỎI NGHIÊN CỨU, VẤN ĐỀ VÀ GIẢ THUYẾT KHOA HỌC

- **Giả thuyết 1 (Hiệu năng vượt chuẩn):** Nén Dual-DEM Int16 Base64 nạp RAM kết hợp 9 bộ điều khiển WebGL độc lập và nạp lười giúp sa bàn 3D vận hành ổn định 60 FPS với dung lượng $< 3,0\text{ MB}$, truy vấn DEM $< 0,01\text{ ms}$ và suy luận AI $< 50\text{ ms}$.
- **Giả thuyết 2 (Độ chính xác vật lý – viễn thám):** Hợp nhất FABDEM khử tán phủ, đo sâu GEBCO – đáy sông âm với mặt nạ $\text{HAND} \le 20\text{ m}$ và Priority-Flood 2-Pass sẽ triệt tiêu ngập ảo vùng núi và tái hiện sát phạm vi ngập lịch sử ($\text{IoU} > 75\%$ so với Sentinel-1 SAR).
- **Giả thuyết 3 (Hiệu quả Edge AI & Ứng dụng):** Trí tuệ nhân tạo chạy trực tiếp phía trình duyệt kết hợp quản trị 32 trạm/10 hồ, quét ngập GPS 8 hướng và xưởng biên tập sông 3D đạt độ tin cậy cao trong cảnh báo sớm và nhận đánh giá xuất sắc ($\text{SUS} > 80$).

---

## CHƯƠNG 3. THIẾT KẾ HỆ THỐNG VÀ PHƯƠNG PHÁP NGHIÊN CỨU

- **Kiến trúc Clean 3-Tier:** Tầng 1 Dữ liệu & Bộ đệm (Dual-DEM 1,94 MB, GEBCO 2026, RiverATLAS, 65 ĐVHC, Open-Meteo Live, IndexedDB + TTL); Tầng 2 Động cơ Thủy lực, AI & Trạng thái (`useSyncExternalStore`, SCS-CN, Manning 1D, HAND 2D, Priority-Flood 2-Pass, GeoAI RF 60 cây, AI 1D 96h, Valley Snapping 45 m + Catmull-Rom); Tầng 3 Sa bàn WebGL 3D (`MapViewport` 154 dòng, 9 bộ điều khiển WebGL, `khanhhoa-dem://`, `AppErrorBoundary`, nạp lười hộp thoại nặng).
- **Hệ sinh thái dữ liệu (`EPSG:4326`):** 362.781 điểm Dual-DEM (1,94 MB, cao độ $-1$ đến $2.242\text{ m}$), 944 điểm đo sâu GEBCO 2026 (5 vịnh/đầm, sâu nhất $-51\text{ m}$), 5 mặt cắt đáy sông âm (tới $-4,2\text{ m}$ tại Xóm Bóng), 10 hồ chứa trọng yếu (558,91 triệu m³), 32 trạm quan trắc, 65 ĐVHC mới (48 xã, 16 phường, 1 đặc khu Trường Sa), 20 POI xung yếu, 11 điểm trú ẩn (31.300 người) và 7 hành lang sơ tán.

---

## CHƯƠNG 4. XÂY DỰNG VÀ TRIỂN KHAI SÁU NHÓM PHÂN HỆ CHỨC NĂNG

1. **Sa bàn 3D WebGIS & Chiếu sáng thiên văn 6 pha:** Phóng đại địa hình $\times 1,0$–$\times 3,0$, 3 nền không reload style, Hillshade 6 pha, `ElevationHUD`, `OpenMeteoLiveHUD`, `SmartSearchBar`.
2. **Giám sát Thủy văn, Điều hành Hồ chứa & Trắc diện 3D:** 32 trạm phân ngưỡng Báo động 1/2/3, 10 hồ chứa trọng yếu, mặt cắt Manning 1D (5 trạm), trắc diện địa hình 3D (108 km) xuất CSV/JSON.
3. **Mô phỏng Ngập 4D & Tái hiện Damrey 2017:** Thanh trượt 13 mốc 96 giờ ($-24\text{h}..+72\text{h}$), kịch bản RP10/50/100, SCS-CN và Historical Replay 48 giờ bão Damrey 11/2017.
4. **Tra cứu Điểm, Edge GeoAI & Quét ngập GPS 8 hướng:** Nhấp đúp mọi tọa độ nhận diện 65 ĐVHC, cao độ, thời tiết, độ sâu ngập; GeoAI RF 60 cây + sinh mã GEE 133 dòng; GPS `Opt-in` quét ngập 8 hướng (1–3 km) trong 0,319 ms.
5. **Ứng phó Khẩn cấp & Báo cáo SitRep A4:** 20 POI cuốn trôi ($v \times h \ge 0,64\text{ m}^2/\text{s}$), 11 điểm trú ẩn (31.300 người), 7 hành lang sơ tán, tự động in báo cáo SitRep A4.
6. **Xưởng Số hóa & Biên tập Sông suối 3D (`FVM River Editor Studio`):** Bắt dính đáy thung lũng DEM 30 m (45 m), làm mượt Catmull-Rom bảo toàn cao độ $Z$, chọn sửa/tẩy xóa/khôi phục, Undo/Redo và nạp nóng GeoJSON vào WebGL.

---

## CHƯƠNG 5. KẾT QUẢ THỰC NGHIỆM, KIỂM THỬ VÀ ĐÁNH GIÁ TOÀN DIỆN

### 5.1. Kiểm thử tự động 21 phân hệ và đo chuẩn hiệu năng (06/12/2026)
- **TypeScript (`tsc --noEmit`):** 0 lỗi. **Đóng gói (`vite build`):** 8,60 s, 0 cảnh báo, gói chính **118,55 kB gzip**.
- **Bộ kiểm thử hồi quy (`npm run test:all`):** **21/21 phân hệ PASSED (100%, 597 khẳng định)**, toàn vẹn 100% 11 tệp GeoJSON/JSON (1.423 thực thể) và 10/10 hồ chứa.

| Chỉ tiêu hiệu năng đo đạc | Mục tiêu | Kết quả thực tế | Mức vượt chuẩn |
| :--- | :---: | :---: | :---: |
| Dung lượng tệp lưới Dual-DEM (362.781 điểm) | $< 3,00\text{ MB}$ | **1,94 MB** (1.941.420 B) | Tiết kiệm 35,3% |
| Truy vấn cao độ DEM (5.000 mẫu, `seed=2026`) | $< 0,01\text{ ms}$ | **0,00032 ms** (P95: 0,0008 ms) | **Nhanh hơn 31×** |
| Sai số lượng tử Terrain-RGB / Trung vị đồng bằng | $< 0,1\text{ m}$ / $< 1\text{ m}$ | **$< 0,1\text{ m}$** / **0,46 m** | **ĐẠT CHUẨN** |
| Suy luận Edge GeoAI Random Forest 60 cây | $< 50\text{ ms}$ | **0,225 ms/lần** | **Nhanh hơn 222×** |
| Suy luận AI 1D đồng thời 12 trạm thủy văn | $< 50\text{ ms}$ | **0,08 ms** (P95: 0,0317 ms) | **Nhanh hơn 625×** |
| Nội suy HAND 2D / Tua mốc thời gian 4D | $< 1,0$ / $< 0,1\text{ ms}$ | **0,0067 ms** / **0,0095 ms** | **Nhanh hơn 10–149×** |
| Đánh giá 20 POI / Quét ngập GPS 8 hướng (1–3 km) | $< 50$ / $< 1,0\text{ ms}$ | **0,34 ms** / **0,319 ms** | **Nhanh hơn 3–147×** |

### 5.2. Hiệu năng Trí tuệ Nhân tạo (GeoAI RF 60 cây & AI 1D 12 trạm)
- **Edge GeoAI Random Forest 60 cây (134.267 ô đất liền sạch):** Đạt **ROC-AUC = 0,967**, **Accuracy = 91,4%**, **F1-score = 0,84**; phân biệt chuẩn xác Vĩnh Phương (69,0%, 51/60 cây đồng thuận), Phan Rang (29,5%) và Đèo Khánh Vĩnh (0% ngập + cảnh báo phụ sạt lở đất).
- **AI dự báo mực nước 1D 12 trạm (`HistGradientBoosting + Ridge` + $\exp(-\lambda h)$ + QPF):**

| Tầm dự báo | NSE trung bình | RMSE (m) | MAE (m) | Ý nghĩa phục vụ cảnh báo sớm |
| :---: | :---: | :---: | :---: | :--- |
| **+1h – +3h** | **0,88** | 0,31 | 0,18 | **Rất tốt** — Bám sát đỉnh lũ (Đồng Trăng lệch chỉ +0,01 m). |
| **+6h** | **0,79** | 0,46 | 0,29 | **Tốt** — Khung thời gian vàng kích hoạt lệnh sơ tán dân cư. |
| **+12h** | **0,71** | 0,58 | 0,39 | **Khá tốt** — Hỗ trợ điều phối vận hành xả tràn 10 hồ chứa. |
| **+24h** | **0,66** | 0,67 | 0,47 | **Ổn định** — Chuẩn bị hậu cần và phân luồng giao thông. |
| **+48h** | **0,62** | 0,74 | 0,53 | **Đạt chuẩn** — Phản ánh đúng xu thế diễn biến hoàn lưu bão. |

### 5.3. Nghiên cứu tình huống Damrey 2017 (Sentinel-1 SAR) & Khảo sát SUS
- **Tái hiện bão số 12 Damrey (03–05/11/2017):** Tái hiện đỉnh lưu lượng **2.450 m³/s** tại Đồng Trăng, điều tiết 10 hồ chứa (558,91 triệu m³) và triều cường cửa biển Xóm Bóng ($-4,2\text{ m}$), Đông Hải ($-3,2\text{ m}$); đối chiếu ảnh radar xuyên mây **Sentinel-1 SAR** (96,85 km² ngập ròng) đạt **IoU = 79,1%**.
- **Khảo sát khả năng sử dụng SUS ($n = 35$ người dùng thực tế):** Điểm **SUS = 84,6/100 (Xuất sắc — Grade A)**, hoàn thành **97,1%** 5 tác vụ cốt lõi trong 4,2 phút; khung hình WebGL **58–60 FPS** (laptop phổ thông) và **42–55 FPS** (điện thoại tầm trung).

---

## CHƯƠNG 6. KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

- **Kết luận:** Cả ba giả thuyết khoa học đều được chứng minh thuyết phục. **FVM 3D** đạt độ hoàn thiện kỹ thuật cao, vận hành 100% trên trình duyệt với chi phí máy chủ gần như bằng 0, sẵn sàng phục vụ giáo dục STEM và hỗ trợ ra quyết định phòng chống thiên tai phối hợp cùng bản tin chính thức của cơ quan Khí tượng Thủy văn.
- **Hướng phát triển:** (1) Kết nối mạng cảm biến IoT/Vrain và dữ liệu xả hồ trực tuyến 24/7 qua API/MQTT; (2) Tích hợp địa hình siêu phân giải LiDAR/UAV ($0,5$–$2\text{ m}$) kết hợp thủy lực 2D WebGPU cho đô thị trọng điểm; (3) Đóng gói ứng dụng Ngoại tuyến (PWA) và nhân rộng mô hình cho các tỉnh duyên hải miền Trung.
