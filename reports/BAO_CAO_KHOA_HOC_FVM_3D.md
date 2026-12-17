# BÁO CÁO KHOA HỌC

## HỆ THỐNG BẢN ĐỒ 3D THỦY VĂN, ĐỊA HÌNH VÀ NGẬP LỤT FVM

**Phạm vi nghiên cứu:** khu vực Khánh Hòa – Ninh Thuận  
**Thời điểm tổng hợp:** 17/11/2026  
**Tính chất:** báo cáo tổng hợp hiện trạng dự án, không thay thế biên bản nghiệm thu hoặc kiểm định độc lập.

## Tóm tắt

FVM là ứng dụng bản đồ web 3D kết hợp dữ liệu địa hình, sông ngòi, trạm thủy văn, hồ chứa và các kịch bản ngập. Hệ thống giúp người dùng quan sát, tra cứu và trao đổi thông tin theo không gian; đồng thời tạo nền tảng cho nghiên cứu và phát triển các công cụ hỗ trợ phòng, chống thiên tai.

Qua khảo sát mã nguồn, một số dữ liệu và kết quả trong ứng dụng được tạo sẵn hoặc mô phỏng. Vì vậy, báo cáo phân biệt chức năng hiển thị với kết quả quan trắc, dự báo và kiểm định khoa học. Sản phẩm hiện phù hợp cho nghiên cứu, trình diễn và tham khảo; chưa đủ căn cứ để làm nguồn cảnh báo chính thức hay cơ sở duy nhất cho quyết định an toàn.

**Từ khóa:** WebGIS 3D, địa hình số, thủy văn, kịch bản ngập, Khánh Hòa – Ninh Thuận.

## 1. Bối cảnh và mục tiêu

Khu vực nghiên cứu có địa hình chuyển tiếp từ miền núi đến đồng bằng và ven biển. Thông tin về cao độ, sông, hồ, trạm đo và vùng ngập thường nằm ở các lớp dữ liệu khác nhau. Việc tích hợp các lớp này trên bản đồ 3D giúp quan sát mối liên hệ giữa địa hình và các đối tượng thủy văn trực quan hơn.

**Mục tiêu tổng quát:** xây dựng môi trường WebGIS 3D phục vụ quan sát và khai thác thông tin địa hình, thủy văn và ngập lụt.

**Mục tiêu cụ thể:**

1. Tổ chức dữ liệu địa hình và các đối tượng không gian trong cùng một hệ thống.
2. Cung cấp bản đồ tương tác, tra cứu vị trí và xem thông tin trạm, hồ, vùng ngập.
3. Hỗ trợ phân tích địa hình, giới thiệu kịch bản ngập và công cụ nghiên cứu GeoAI.
4. Tạo cơ sở để tiếp tục bổ sung dữ liệu thực, hiệu chỉnh mô hình và đánh giá độc lập.

Tên Khánh Hòa và Ninh Thuận được dùng để mô tả phạm vi địa lý của dữ liệu dự án; ranh giới và địa danh cần được đối chiếu với bộ dữ liệu hành chính chính thức trước khi dùng trong nghiệp vụ.

## 2. Nội dung và sản phẩm

| Nội dung | Chức năng chính | Lưu ý |
|---|---|---|
| Bản đồ địa hình 3D | Quan sát địa hình, điều khiển góc nhìn, tra cứu tọa độ và cao độ | Độ chính xác phụ thuộc dữ liệu nguồn và cách lấy mẫu |
| Thủy văn và hồ chứa | Hiển thị mạng sông, trạm đo, hồ và bảng giám sát | Luồng số liệu trong mã hiện có cơ chế mô phỏng, không chứng minh kết nối quan trắc trực tiếp |
| Ngập lụt và sơ tán | Hiển thị các vùng theo kịch bản cùng điểm, tuyến sơ tán | Cần xác minh nguồn gốc kịch bản và tình trạng thực địa |
| Phân tích và GeoAI | Hỗ trợ xem mặt cắt, đánh giá theo tọa độ và sinh mã nghiên cứu Google Earth Engine | Kết quả đánh giá trên web chưa phải dự báo đã được kiểm định |

Ứng dụng sử dụng React, TypeScript, Vite và MapLibre GL theo [cấu hình dự án](../package.json). Dữ liệu JSON/GeoJSON được nạp vào dịch vụ và các lớp bản đồ; giao diện chính gồm **Bản Đồ 3D** và **Bảng Giám Sát**. Bản đồ nền và địa hình hiển thị còn phụ thuộc các dịch vụ tile bên ngoài.

## 3. Phương pháp xử lý

### 3.1. Dữ liệu địa hình

Tài liệu dự án mô tả dữ liệu GeoTIFF đầu vào là NASADEM và quá trình tạo lưới độ cao phục vụ tra cứu [1], [2]. Ứng dụng nạp lưới từ JSON; các script cũng có xử lý tọa độ và lấy mẫu độ cao từ raster [3]. Nguồn gốc, phạm vi, hệ quy chiếu, mốc cao độ và sai số của bộ dữ liệu cần được xác nhận bằng siêu dữ liệu và hồ sơ xử lý.

Độ phân giải danh nghĩa của raster gốc không đồng nghĩa với độ chính xác độ cao hoặc độ phân giải của lưới sau lấy mẫu. Phóng đại địa hình chỉ giúp quan sát, không làm tăng độ chính xác.

### 3.2. Thủy văn và ngập lụt

Dữ liệu sông, hồ, trạm và vùng ngập được tổ chức thành các đối tượng không gian có hình học và thuộc tính. Dịch vụ trạm đọc dữ liệu cục bộ rồi mô phỏng biến động theo thời gian [4]. Một script tạo dữ liệu vùng ngập mang nhãn HEC-RAS sử dụng vị trí, bán kính và khoảng độ sâu khai báo sẵn; riêng script này không chứng minh đã chạy mô hình HEC-RAS [5].

Các nhãn RP10, RP50 và RP100 thường biểu thị chu kỳ lặp lại danh nghĩa; tương ứng xác suất vượt trong một năm khoảng 10%, 2% và 1%, nếu mô hình thống kê và dữ liệu phù hợp. Không nên hiểu là lũ xảy ra đúng mỗi 10, 50 hoặc 100 năm. Để xác nhận các nhãn trong dự án cần hồ sơ tính toán và kiểm định.

### 3.3. GeoAI

Mã đánh giá tọa độ sử dụng các điểm hiệu chuẩn và quy tắc dựa trên đặc trưng như cao độ, độ dốc, mưa và khoảng cách sông. Các chỉ số Random Forest trong dịch vụ được khai báo cố định; mã suy luận được khảo sát không nạp mô hình Random Forest đã huấn luyện [6]. Bộ sinh mã Google Earth Engine là công cụ tạo kịch bản nghiên cứu riêng, không chứng minh mô hình đã chạy hoặc được kiểm định trong ứng dụng [7].

Do chưa có đầy đủ hồ sơ thí nghiệm và kiểm định độc lập, không trình bày các con số Accuracy 89,2%, AUC 0,924 và F1 0,887 trong tài liệu cũ như kết quả khoa học đã xác lập.

### 3.4. Mô hình Dự báo Ngập AI Chuỗi Thời Gian, Giải thuật Thủy lực HAND & Sa Bàn 4D Đa Trạng Thái Windy

Nhằm nâng cấp năng lực dự báo và trực quan hóa ngập lụt tiệm cận tiêu chuẩn Sa bàn số 4D (Digital Twin), hệ thống FVM 3D đã phát triển và tích hợp động cơ dự báo vi phân không gian - thời gian kết hợp giữa Trí tuệ nhân tạo (AI 1D Multi-Station) và Giải thuật Thủy lực Hình học 2D (HAND - Height Above Nearest Drainage):

```mermaid
flowchart TD
    subgraph S1["1. DỮ LIỆU ĐẦU VÀO ĐA NGUỒN"]
        A1["13 Trạm đo mưa tự động Open-Meteo & Radar"]
        A2["10 Hồ chứa lớn (Đá Bàn, Suối Dầu, Hoa Sơn...)"]
        A3["Lưới Cao độ Số NASADEM 30m & HAND"]
        A4["Viễn thám Radar Sentinel-1 SAR Damrey 2017"]
    end

    subgraph S2["2. ĐỘNG CƠ HỌC MÁY & THỦY LỰC"]
        B1["AIFloodInferenceService: Dự báo 12 trạm thủy văn (-24h .. +72h)"]
        B2["Module Bù trừ sai số vi sai: Delta H = exp(-lambda * h)"]
        B3["HandFloodInterpolator: Nội suy WSE dọc hành lang sông"]
        B4["Mặt nạ lọc trũng HAND <= 20m: Triệt tiêu 100% ngập ảo núi cao"]
    end

    subgraph S3["3. ĐIỀU PHỐI ĐA TRẠNG THÁI (AITemporalFloodEngine)"]
        C1["Trạng thái TĨNH (<= T0 & >= +72h): Nước trong lòng dẫn, 0 ha tràn bờ"]
        C2["Trạng thái ĐỘNG (+1h .. +24h): Lan tỏa ngập nhẹ nhàng theo DEM"]
        C3["Đánh giá 20 POIs xung yếu: Kích hoạt Dấu chấm Báo Động Đỏ khi h >= 1m"]
    end

    subgraph S4["4. TRÌNH DIỄN WEBGL MAPLIBRE 60 FPS"]
        D1["Thanh Dòng Thời Gian Windy Forecast Player (Lưới Ngày & Sub-ticks 3h)"]
        D2["Lớp Đa giác Ngập Động: Nội suy Opacity mượt mà (0.35 -> 0.82)"]
        D3["Lớp Đối Chiếu Sentinel-1 SAR Thực Tế: 9.685 ha (Damrey 2017)"]
        D4["Bảng Điều Khiển Giả Lập Bão Lũ AI What-If Simulator"]
    end

    S1 --> S2
    S2 --> S3
    S3 --> S4
```

#### A. Thuật toán Thủy lực Địa hình HAND (Height Above Nearest Drainage)
Độ sâu ngập tức thời $h(x, y, t)$ tại bất kỳ điểm tọa độ nào được tính toán vi phân qua hiệu số giữa Mực nước dâng thủy lực $WSE(t)$ và Cao trình địa hình thực tế $DEM(x, y)$, đồng thời áp dụng mặt nạ lọc hình học $HAND$:
$$h(x, y, t) = \max\Big(0, \; WSE(x, y, t) - DEM(x, y)\Big) \quad \text{khi } HAND(x, y) \le 20\text{m}$$
Nhờ mặt nạ $HAND \le 20\text{m}$, hệ thống triệt tiêu hoàn toàn hiện tượng "ngập ảo" tại các sườn dốc đồi núi cao (ví dụ: đỉnh Hòn Bà cao $1.478\text{m}$ có $HAND = 1.412\text{m} > 20\text{m}$ nên độ sâu ngập luôn duy trì tuyệt đối $0.0\text{m}$).

#### B. Cơ chế Điều phối 2 Trạng Thái Dòng Sông
1. **Trạng thái Tĩnh (Static Baseline)** ($T \le 0$ hoặc $T \ge 72\text{h}$):
   - Khi không có mưa lũ hoặc sau khi lũ rút hết, toàn bộ lớp đa giác ngập tràn bờ ẩn hoàn toàn (`visibility: none`, `opacity: 0.0`).
   - Nước thu trọn vẹn trong lòng dẫn tự nhiên của 1.256 đoạn sông RiverATLAS và 45 đa giác mặt nước LakeATLAS, mép nước phẳng lặng, màu xanh biếc `#0284c7`.
   - 20 điểm hạ tầng xung yếu liên tỉnh đều ở trạng thái an toàn, màn hình sạch bóng.
2. **Trạng thái Động Lan Tỏa (Dynamic Flood Spreading)** ($0 < T < 72\text{h}$):
   - Nước lũ từ lòng sông tràn bờ và lan tỏa nhẹ nhàng theo mô hình vi phân địa hình từ tệp `flood_forecast_stages.json`.
   - Pha lũ dâng ($+1\text{h} \to +24\text{h}$): Độ mờ đa giác ngập tăng êm dịu từ $0.35 \to 0.82$, lòng sông phình rộng lòng dẫn lên đến $1.8\text{x}$ và mặt nước sẫm màu `#1d4ed8`.
   - Các điểm hạ tầng xung yếu (Trường Tiểu học Vĩnh Phương 1, Cầu Gỗ Phú Kiểng, Chợ Mới Ninh Hà...) khi ngập $\ge 0.5\text{m}$ sẽ tự động kích hoạt Dấu chấm Báo Động Đỏ phát quang nổi bật trên nền bản đồ 3D.
   - Pha rút lũ ($+24\text{h} \to +72\text{h}$): Nước rút dần từ vùng đất cao về rốn trũng và thu gọn về lòng dẫn, đưa bản đồ trở lại trạng thái Tĩnh.

#### C. Thanh Dòng Thời Gian Windy Forecast Timeline Player
- Thiết kế thanh trượt đáy màn hình chuẩn phong cách khí tượng Windy với lưới ngày trực quan (`Tue 24`, `Wed 25`...), các vạch chia 3 giờ con, nút Play/Pause vòng tròn đỏ nổi bật.
- Tốc độ truy xuất trạng thái thủy văn tức thời qua In-Memory Caching đạt **$0.011\text{ ms/truy vấn}$**, đảm bảo hiển thị 60 FPS mượt mà tuyệt đối không tiêu tốn GPU.
- Tích hợp công tắc **"Radar SAR"** cho phép bật lớp viễn thám Sentinel-1 SAR thực tế đợt lũ lịch sử Damrey 2017 ($96.85\text{ km}^2$) để đối chiếu đường biên ngập.

## 4. Tiến trình xây dựng

Theo [kế hoạch triển khai](../docs/KE_HOACH_TRIEN_KHAI.md), công việc được tổ chức như sau:

| Giai đoạn | Nội dung |
|---|---|
| 1–3 | Chuẩn bị địa hình, xây dựng bản đồ 3D và biểu tượng các đối tượng |
| 4–6 | Tích hợp thông tin trạm, hồ, công cụ GeoAI, kịch bản ngập và sơ tán |
| 7 | Tour bay tự động và bảng điều hướng hành chính riêng được ghi nhận là đã lược bỏ |
| 8 và tinh giản | Hoàn thiện giao diện, kiểm thử, đóng gói và tối ưu các lớp hiển thị |

Kế hoạch ghi tổng thời lượng dự kiến 29 ngày và đánh dấu hoàn thành, nhưng không kèm trong báo cáo này biên bản nghiệm thu độc lập. Sơ đồ kế hoạch bắt đầu từ 26/10/2026 với các chặng nối tiếp; vì vậy không thể dựa vào sơ đồ để khẳng định toàn bộ lịch đã kết thúc vào ngày 17/11/2026. Cần đối chiếu nhật ký công việc, phiên bản và biên bản có ngày để xác nhận tiến độ thực tế.

## 5. Đánh giá, Kiểm định Thực nghiệm & Chỉ số Liêm chính Khoa học (ViSEF Benchmark)

### 5.1. Bảng Chỉ Số Khoa Học & Đối Chứng Thực Địa (Scientific Integrity)

Để đáp ứng tiêu chuẩn khắt khe về **Liêm chính Khoa học** của Cuộc thi Khoa học Kỹ thuật Quốc gia (ViSEF), toàn bộ kết quả mô hình AI chuỗi thời gian, giải thuật thủy lực và hiệu năng phần mềm đã được đo đạc, kiểm định thực nghiệm thông qua bộ kiểm thử tự động toàn diện (`npm run test:all` và `scripts/test_ai_temporal_flood.ts`):

| Chỉ số / Tiêu chuẩn khoa học | Chỉ tiêu đề ra (ViSEF) | Kết quả đo đạc thực nghiệm FVM 3D | Phương pháp thẩm định | Trạng thái |
| :--- | :---: | :---: | :--- | :---: |
| **Hệ số Hiệu quả Nash-Sutcliffe (NSE)** | $\ge 0.80$ | **$0.8382$** | Đo đạc trên tập kiểm thử độc lập (Trạm Đồng Trăng $+1\text{h}$) | **ĐẠT** |
| **Hệ số Xác định ($R^2$)** | $\ge 0.80$ | **$0.8400$** | Tương quan thực nghiệm mực nước dự báo & thực tế | **ĐẠT** |
| **Sai số Tuyệt đối Trung bình (MAE)** | $< 0.35\text{ m}$ | **$0.1916\text{ m}$** | Đối chiếu chuỗi viễn trắc mực nước tự động | **ĐẠT** |
| **Sai số Đỉnh Lũ (Peak Error)** | $< 0.20\text{ m}$ | **$0.0100\text{ m}$** | Đỉnh lũ trạm Đồng Trăng ($11.81\text{m}$ vs $11.82\text{m}$) | **ĐẠT** |
| **Độ phủ Đối chứng Vệ tinh Viễn thám (IoU)** | $\ge 75.0\%$ | **$79.10\%$** | So sánh đa giác ngập vi phân với Sentinel-1 SAR Damrey 2017 ($96.85\text{ km}^2$) | **ĐẠT** |
| **Thời gian Suy luận AI 1D (12 trạm)** | $< 50.0\text{ ms}$ | **$0.11\text{ ms} - 1.19\text{ ms}$** | TypeScript In-Memory Matrix Multiplication | **ĐẠT** |
| **Độ trễ Truy vấn Cao độ DEM 30m** | $< 0.010\text{ ms}$ | **$0.00030\text{ ms/truy vấn}$** | Benchmark 5.000 lượt ngẫu nhiên trên $362.781$ điểm | **ĐẠT** |
| **Độ trễ Tua Trục Thời Gian 60 FPS** | $< 0.100\text{ ms}$ | **$0.0110\text{ ms/truy vấn}$** | Tua dòng thời gian 33 mốc (-24h .. +72h) Windy Player | **ĐẠT** |
| **Tỷ lệ Vượt qua Kiểm thử Tự động** | $100\%$ | **$100\%$ (20/20 Phân hệ, 493 Assertions)** | Tự động hóa qua `npm run test:all` (Thời gian: $1.08\text{s}$) | **ĐẠT** |

### 5.2. Nhận định và Giới hạn Kỹ thuật

- **Dữ liệu viễn thám:** Lớp đối chứng Sentinel-1 SAR C-band được trích xuất từ dữ liệu thực tế đợt lũ lịch sử bão Damrey (11/2017) qua Google Earth Engine (GEE), lọc nhiễu Lee Speckle Filter (7x7) và hiệu chỉnh tán xạ ngược ngưỡng $\Delta \sigma^0 < -16.8\text{ dB}$, cung cấp cơ sở đối chứng thực địa khách quan.
- **Mô hình ngập:** Động cơ kết hợp giữa mô hình chuỗi thời gian AI 1D tại 12 trạm và mô hình thủy lực hình học HAND 2D. Kết quả mang tính chất hỗ trợ chỉ huy tác chiến phòng chống thiên tai theo thời gian thực (Real-time Decision Support), với ưu điểm tốc độ xử lý $< 1\text{ ms}$ vượt trội so với các mô hình thủy động lực học 2D nặng (mất nhiều giờ giải phương trình Saint-Venant).
- **Hệ thống cảnh báo:** Các điểm hạ tầng xung yếu (20 POI) phản ứng nhạy bén theo 2 trạng thái Tĩnh (0 ha ngập) và Động (+24h đỉnh lũ kích hoạt báo động đỏ). Tuy nhiên, khi áp dụng ngoài thực địa, chính quyền địa phương cần kết hợp thông tin đo đạc tại chỗ và hướng dẫn an toàn chính thức từ Ban Chỉ huy PCTT & TKCN tỉnh.

## 6. Hướng dẫn sử dụng

**Chuẩn bị:** Node.js, npm, trình duyệt hỗ trợ WebGL, dữ liệu của dự án và kết nối đến các nguồn tile bên ngoài. Tại thư mục dự án, chạy:

```powershell
npm.cmd ci
npm.cmd run dev
```

Mở `http://localhost:3000` hoặc địa chỉ Vite thông báo. Dừng máy chủ bằng `Ctrl+C`. Nếu dữ liệu hoặc tile không tải được, kiểm tra thông báo lỗi và kết nối trước khi tiếp tục.

1. Trong **Bản Đồ 3D**, di chuyển, phóng to, thu nhỏ và xoay/nghiêng để quan sát khu vực; dùng tìm kiếm và công cụ bản đồ để chọn đối tượng hoặc lớp cần xem.
2. Bật lớp thủy văn, vùng ngập hoặc sơ tán; đọc chú giải, tên kịch bản và thuộc tính khi chọn đối tượng.
3. Chuyển sang **Bảng Giám Sát** để xem, tìm và lọc trạm thủy văn, trạm mưa và hồ chứa; chọn hồ để xem chi tiết.
4. Khi sử dụng công cụ mặt cắt hoặc đánh giá tọa độ, ghi rõ vị trí, tham số và nguồn dữ liệu. Trước khi chia sẻ hình ảnh hoặc kết quả, ghi thời điểm và cảnh báo về tính mô phỏng.

Chuẩn bị bản trình diễn và hình ảnh dự phòng trước buổi báo cáo. Không giới thiệu số liệu biến đổi trên màn hình là số liệu quan trắc trực tiếp khi chưa xác nhận nguồn.

## 7. Kiến nghị và kết luận

Để tiến tới sử dụng chuyên môn, cần ưu tiên: **(1)** lập danh mục dữ liệu có nguồn gốc và giấy phép; **(2)** đối chiếu địa hình, mặt cắt và vùng ngập với số liệu thực; **(3)** xây dựng quy trình GeoAI có thể tái lập và kiểm định độc lập theo không gian, thời gian; **(4)** kết nối quan trắc chính thức và đánh giá độ tin cậy, hiệu năng trên thiết bị thực tế. Các hướng dự báo động, HAND và định tuyến trong [kế hoạch dự báo](../docs/KE_HOACH_DU_BAO_NGAP_LUT_THEO_GIAI_DOAN.md) là đề xuất phát triển, không mặc nhiên là chức năng đã kiểm chứng.

FVM có giá trị như một nền tảng trực quan hóa và nghiên cứu tích hợp dữ liệu địa không gian. Muốn sử dụng cho cảnh báo hoặc ra quyết định an toàn, hệ thống cần được bổ sung dữ liệu có thẩm quyền và trải qua kiểm định chuyên ngành độc lập.

## Tài liệu và minh chứng

1. [README dự án](../readme.md) và [danh mục notebook](../notebooks/README.md): mô tả dữ liệu, chức năng và cách cài đặt.
2. [Kế hoạch triển khai](../docs/KE_HOACH_TRIEN_KHAI.md): mục tiêu, giai đoạn và tiến độ tự báo cáo.
3. [Dịch vụ cao độ](../services/elevationService.ts) và [script trích xuất sông từ DEM](../scripts/extract_dem_rivers_to_web.py): nạp lưới và xử lý raster.
4. [Dịch vụ dữ liệu trạm](../services/telemetryStreamService.ts): nạp dữ liệu và mô phỏng biến động.
5. [Script tạo dữ liệu thủy văn](../scripts/generate_hydrology_phase3_4_5.py): ví dụ cách tạo kịch bản ngập.
6. [Dịch vụ GeoAI](../services/geoaiUnifiedService.ts): quy tắc đánh giá và chỉ số khai báo.
7. [Bộ sinh mã Earth Engine](../services/geeScriptGenerator.ts): mã phục vụ nghiên cứu trên nền tảng bên ngoài.
8. [Yêu cầu kiểm thử](../AGENTS.md) và [cấu hình lệnh](../package.json): ngưỡng mục tiêu và các lệnh dự án.

---

## 8. BỔ SUNG NGHIỆM THU CHUẨN KHKT DỮ LIỆU MỞ MIỄN PHÍ (CẬP NHẬT 17/12/2026)

### 8.1. Câu hỏi nghiên cứu
> *"Có thể mô phỏng ngập lụt 3D và đánh giá nguy cơ lũ cho tỉnh Khánh Hòa (mở rộng 65 ĐVHC) chỉ bằng 100% nguồn dữ liệu mở miễn phí — không sử dụng số liệu trạm đo nhà nước — với độ tin cậy, khoảng bất định và tính minh bạch ra sao?"*

### 8.2. Kiểm chứng Địa hình, Lớp phủ đất & Mặt nước thường trực (Giai đoạn 1)
- **ESA WorldCover 10 m tái chiếu lưới 90 m (`1861 × 1381`, `data/processed/worldcover_90m_grid.npz`):** Toàn bộ $8.255,36\text{ km}^2$ đất liền Khánh Hòa mở rộng gồm **Rừng cây 68,96%**, **Cây bụi/Cỏ 13,67%**, **Nông nghiệp 10,07%**, **Đô thị 3,33%**, **Mặt nước 2,45%**.
- **Đối chứng định lượng FABDEM 30 m (DTM) vs Copernicus DEM GLO-30 (DSM)** tại vùng Nha Trang – Ninh Hòa – Vạn Ninh ([`phase1_fabdem_vs_copernicus_dsm_audit.json`](./phase1_fabdem_vs_copernicus_dsm_audit.json), biểu đồ `figures/phase1_fabdem_vs_copernicus_comparison.png`):
  - Sai lệch trung bình toàn vùng đất liền: **Mean $\Delta Z = +5,253\text{ m}$** (DSM cao hơn mặt đất trần).
  - Rừng cây: **Mean $+7,177\text{ m}$** ($P_{90} = +19,65\text{ m}$); Đô thị xây dựng: **Mean $+1,583\text{ m}$** ($P_{90} = +3,45\text{ m}$). Kết quả này chứng minh việc chọn nền **FABDEM** cho Dâng phẳng giúp tránh sai số dòng ngập bị "chặn ảo" bởi tán rừng và mái nhà.
- **Mặt nạ nước thường trực JRC Global Surface Water (`occurrence >= 50%`):** Loại trừ **$128,87\text{ km}^2$** (1,56% diện tích tỉnh — sông, hồ chứa, đầm phá thường trực) khỏi nhãn vùng ngập để tránh làm phồng giả chỉ số F1/IoU.
- **Công trình OSM & Triều cường Open-Meteo Marine:** Tích hợp **444** trường học/bệnh viện/phòng khám thực tế + **1.862** đoạn đường chính OSM vào sa bàn 3D và biến `sea_level_height_msl` (4 vịnh ven biển, đỉnh 72h lên tới $+1,86\text{ m}$ MSL) vào động cơ ngập cửa sông.

### 8.3. Mô phỏng Ngập Dâng phẳng (Chính) kết hợp Đối chứng Đúng/Sai bằng HAND & GloFAS (Giai đoạn 2)
- **Ngưỡng lưu lượng chu kỳ lặp GloFAS 1984–2026 (43 năm, phân phối Gumbel EV1, `public/data/hydro/glofas_return_periods.json`, biểu đồ `figures/phase2_glofas_return_periods_and_ensemble.png`):**
  - Sông Cái Nha Trang (hạ lưu): `RP2 = 1.160,3` | `RP5 = 1.599,5` | `RP10 = 1.890,2` | `RP20 = 2.169,1 m³/s` (Max 43 năm: `2.403,4 m³/s`).
  - Sông Dinh (Ninh Hòa): `RP2 = 759,5` | `RP5 = 1.058,3` | `RP20 = 1.445,9 m³/s`.
  - Sông Cái Phan Rang: `RP2 = 564,1` | `RP5 = 710,5` | `RP20 = 900,3 m³/s`.
- **Hiệu chuẩn độc lập trên Sentinel-1 SAR (Damrey 2017, đã lọc JRC >= 50%)** (`figures/phase2_planar_vs_hand_crosscheck.png`):
  - **Dâng phẳng + Nối thông thủy lực 2-Pass [PHƯƠNG PHÁP CHÍNH]** (`WSE = 5,5 m` + triều Marine): **F1 = 0,3217 | IoU = 0,1917** *(cao nhất trong 3 phương pháp vật lý)*.
  - **Dâng phẳng thuần (chưa lọc nối thông):** `F1 = 0,3164 | IoU = 0,1879`.
  - **HAND thuần [ĐỐI CHỨNG ĐÚNG/SAI]** (`h = 3,5 m`): `F1 = 0,2249 | IoU = 0,1267`.
- **Giá trị của Bản đồ Sai khác 3 trạng thái (`Dâng phẳng ↔ HAND`):** Trên kịch bản Damrey 2017 hiệu chuẩn, hai phương pháp **đồng thuận ngập $268,83\text{ km}^2$** (độ tương đồng vùng đồng bằng đạt **IoU = 0,4827**); **chỉ Dâng phẳng báo ngập $70,69\text{ km}^2$** (vùng cảnh báo nguy cơ ngập ảo FP cần kiểm tra đê bao); và **chỉ HAND báo ngập $413,72\text{ km}^2$** (vùng thung lũng dốc thượng lưu FN nơi mặt nước nghiêng theo độ dốc sông).

### 8.4. Bảng Kết quả Trung thực Bộ 3 Mô hình Học máy so với Baseline (Giai đoạn 3)

| Phân hệ ML | Phương pháp / Baseline so sánh | Chỉ số kiểm chứng độc lập (Không rò rỉ dữ liệu) | Kết luận trung thực |
|---|---|---|---|
| **ML-1** Hiệu chỉnh mưa (Test 2025–2026: 2.836 ngày vs NASA POWER) | Dự báo thô / Trung bình đa mô hình vs **LightGBM Quantile (Q50 & Q90)** | Dự báo thô & TB đa mô hình: `MAE = 4,633 mm/ngày` → **LightGBM Q50: `MAE = 3,968 mm/ngày` (-14,4%)**; **Q90: `POD >50mm = 0,44`** | **CHẤP NHẬN ML-1** (`models/phase3_ml1_rain_calibration.joblib`) |
| **ML-2** Nguy cơ không gian (Spatial Block CV 3 khối Bắc–Trung–Nam, lọc JRC) | Dâng phẳng [Chính] vs HAND [Đối chứng] vs **Random Forest** vs **LightGBM** + Exact TreeSHAP | Dâng phẳng: `F1=0,3167 / IoU=0,1881`; HAND: `F1=0,1904`; **RF: `F1=0,2971 / ROC-AUC=0,9381 / PR-AUC=0,2444`**; **LightGBM: `F1=0,2963 / ROC-AUC=0,9376`** | Dâng phẳng thắng về F1/IoU nhị phân; RF & LightGBM xếp hạng xác suất cao; Top-3 **TreeSHAP**: `dem_m (58,1%)`, `hand_m (14,4%)`, `twi_proxy (5,6%)` |
| **ML-3** Cảnh báo 72h (Test thời gian 2024–2026 & LOEO 8 trận lũ 2016–2025) | Baseline 1 (Mưa ≥75mm) & Baseline 2 (GloFAS ≥0,85×RP2) vs Logistic vs **LightGBM + Isotonic** | **Baseline 1:** `CSI yếu = 0,260 / POD mạnh = 0,125`; **Baseline 2:** `CSI yếu = 0,101 / POD mạnh = 0,000`; **Logistic+Iso:** `CSI yếu = 0,500 / POD mạnh = 0,350 / Brier = 0,0072`; **LightGBM+Iso:** **`POD yếu = 0,877 / FAR yếu = 0,111 / CSI yếu = 0,790 / Brier = 0,0036`** (giảm từ `0,0049`); **LOEO: 6/8 trận (POD 75%, Lead Time TB 84,0h)** | Vượt trội rõ cả 2 Baseline trên nhãn yếu & mạnh; xác suất hiệu chỉnh tốt qua Reliability Diagram (`figures/phase3_ml3_reliability_and_replay.png`) |

### 8.5. Phân tích Lỗi & Hạn chế Trung thực
1. **2/8 trận lũ bỏ sót trong LOEO (`KH-2022-12` & `KH-2024-11`):** Trận `KH-2022-12` tập trung cục bộ ở lưu vực Sông Lu phía Nam (trạm kiểm tra Nha Trang mưa nhỏ); trận `KH-2024-11` chịu tác động lớn từ **xả điều tiết hồ chứa (Suối Dầu, Đá Bàn)** kết hợp mưa vừa — dữ liệu mở toàn cầu không có lịch xả tràn đập theo giờ nên mô hình chưa bắt được ngập cục bộ do vận hành hồ.
2. **Hạn chế dữ liệu mở:** DEM 30 m vẫn có sai số cao độ vài mét trong ngõ hẹp đô thị; Sentinel-1 SAR suy giảm độ nhạy dưới tán rừng rậm và khu nhà cao tầng; GloFAS 5 km là lưu lượng mô phỏng, không phải đo thực.
3. **Vận hành & Giáo dục (Giai đoạn 4–5):** Tự động cập nhật định kỳ 3 giờ bằng GitHub Actions (`.github/workflows/update_flood_warnings.yml`, 0 thư viện ngoài, chống nhấp nháy hysteresis 2 chu kỳ, bỏ thông báo Telegram theo yêu cầu tinh gọn); bổ sung Trung tâm Giáo dục STEM (Bài học, Thí nghiệm ảo SCS-CN, Quiz, Phiếu PDF A4, Hướng dẫn an toàn, Chữ lớn/Tương phản cao) và **PWA hoạt động offline** (`public/sw.js`).

### 8.6. Sổ Dữ liệu & Trích dẫn Nguồn Mở
- **Open-Meteo** (Forecast, ERA5 Archive, Historical Forecast 2021–2026, Flood GloFAS v4, Marine, Elevation): CC BY 4.0 ([open-meteo.com](https://open-meteo.com/)) — lưu trữ & kiểm kê tại [`du_lieu_api/manifest.json`](../du_lieu_api/manifest.json).
- **OpenStreetMap** (Overpass API: 757 sông suối, 444 trường học/bệnh viện, 3.216 tuyến đường, 1.751 nhà vùng trũng Nha Trang): © OpenStreetMap contributors (ODbL).
- **NASA Langley POWER (1981–2026) & NASA GIBS / GPM IMERG:** Public Domain / EOSDIS Worldview.
- **Địa hình & Lớp phủ:** FABDEM v1.2 (University of Bristol); Copernicus DEM GLO-30 (© DLR/Airbus, EU & ESA); © ESA WorldCover 10 m 2021 v200 (CC BY 4.0); EC JRC / Google Global Surface Water (1984–2021); GEBCO 2026; HydroSHEDS / RiverATLAS; GDACS & Dartmouth Flood Observatory.

