# 🌊 KẾ HOẠCH PHÁT TRIỂN TÍNH NĂNG: DỰ BÁO LŨ LỤT & NGẬP ÚNG THEO TỪNG GIAI ĐOẠN
## HỆ THỐNG MÔ PHỎNG 3D THỦY VĂN, ĐỊA HÌNH & ĐÁNH GIÁ TÁC ĐỘNG KHÁNH HÒA - NINH THUẬN
> **Mã tài liệu:** `FVM-PLAN-FLOOD-FORECAST-2026`  
> **Trạng thái:** Sẵn sàng thẩm định & Thực thi  
> **Phạm vi không gian:** Lưu vực Sông Cái Nha Trang - Sông Dinh Ninh Hòa (Khánh Hòa) và Sông Cái Phan Rang (Ninh Thuận) ($8.500+\text{ km}^2$)

---

## 📌 I. TỔNG QUAN & MỤC TIÊU TÍNH NĂNG

Hệ thống FVM 3D hiện đã có khả năng hiển thị địa hình DEM 3D, mạng lưới sông phân cấp Strahler và phân vùng ngập tĩnh theo chu kỳ $10 - 50 - 100$ năm. Tính năng mới **Dự Báo Lũ Lụt & Ngập Úng Theo Từng Giai Đoạn (Multi-Stage Dynamic Flood Forecasting & Impact Assessment)** nhằm nâng cấp hệ thống từ mô phỏng tĩnh sang **mô hình cảnh báo động thời gian thực (Dynamic Real-time Forecasting)**:

1. **Dự báo chuỗi thời gian liên tục**: Cung cấp các mốc dự báo lũ theo từng chặng $+1\text{h}$, $+3\text{h}$, $+6\text{h}$, $+12\text{h}$, $+24\text{h}$.
2. **Tích hợp liên hoàn Địa hình - Khí tượng - Thủy lực**: Kết hợp mô hình mưa dự báo (QPF), mô hình thấm đất và tập trung dòng chảy (SCS-CN) với mô hình lan truyền thủy lực trên lưới DEM độ phân giải cao.
3. **Mô phỏng trường dòng chảy và độ sâu 3D**: Thể hiện trực quan hướng nước chảy, vận tốc lan truyền và mực nước ngập theo thang màu chuẩn cứu hộ quốc tế.
4. **Phân tích tác động không gian & Hỗ trợ cứu nạn**: Tự động nhận diện khu dân cư, trường học, bệnh viện, tuyến giao thông bị cô lập, tính toán số hộ dân bị ảnh hưởng và tự động chỉ dẫn tuyến đường đến nơi trú ẩn an toàn nhất.

```mermaid
flowchart TD
    subgraph INPUT["NGUỒN DỮ LIỆU ĐẦU VÀO"]
        DEM["Lưới địa hình DEM 30m / 12.5m (Bathymetry-corrected)"]
        RAIN["Dự báo mưa không gian (QPF Radar / GFS / GloFAS)"]
        RES["Viễn trắc xả lũ 18 hồ chứa (Qxả, Qvề, Cao trình)"]
        INFRA["Lớp hạ tầng: Dân cư, Trường học, Bệnh viện, Giao thông"]
    end

    subgraph ENGINE["BỘ TÍNH TOÁN DỰ BÁO ĐA TẦNG"]
        HYDRO_RUNOFF["1. Mô hình Mưa - Dòng chảy (SCS-CN & Lưu lượng Q)"]
        HYDRAULIC_2D["2. Mô phỏng Thủy lực Lan truyền & Độ sâu (2D Inundation)"]
        TEMPORAL_ENGINE["3. Động cơ Tua thời gian (+1h, +3h, +6h, +12h, +24h)"]
        IMPACT_ENGINE["4. Phân tích Không gian & Ma trận Rủi ro Dân sinh"]
    end

    subgraph OUTPUT["GIAO DIỆN & TRỰC QUAN HÓA 3D (FVM)"]
        MAP_LAYER["Lớp 3D: Mặt nước, Thang màu độ sâu, Hướng dòng chảy (Vector)"]
        TIMELINE_UI["Timeline Bar: Tua mốc thời gian, Đỉnh lũ, Tốc độ rút"]
        IMPACT_PANEL["Bảng tổng hợp: Hộ dân, Điểm chia cắt, POI nguy hiểm"]
        EVAC_ROUTE["Định tuyến sơ tán an toàn tự động (Safe Evacuation)"]
    end

    INPUT --> ENGINE
    ENGINE --> OUTPUT
```

---

## 🎯 II. ĐẶC TẢ CHI TIẾT TỪNG PHÂN HỆ YÊU CẦU

### 1. Phân hệ Mô phỏng Ngập lụt & Trực quan hóa Dòng chảy 3D
| Hạng mục | Yêu cầu Kỹ thuật & Nghiệp vụ | Tiêu chí Hoàn thành |
| :--- | :--- | :--- |
| **Thể hiện khu vực bị ngập trên bản đồ** | - Tự động nội suy vùng ngập dựa trên mặt nước dâng $H(t)$ phủ lên lưới địa hình DEM thực tế.<br>- Khử bỏ các vùng trũng giả lập cô lập (depression filtering) không nối thông với dòng lũ chính.<br>- Dựng mặt nước 3D tương thích với góc nghiêng Camera (Pitch/Bearing) trên WebGL. | Lớp polygon/mesh ngập nước hiển thị sắc nét, không bị hiện tượng z-fighting với nền DEM. |
| **Độ sâu ngập theo từng khu vực** | - Phân dải độ sâu theo từng pixel DEM: $\text{Depth} = H_{\text{nước}} - Z_{\text{địa hình}}$.<br>- Hiển thị nhãn số liệu độ sâu (m) trực tiếp khi người dùng hover chuột hoặc click chọn điểm bất kỳ.<br>- Cắt mặt cắt trắc ngang dòng sông/khu ngập (Cross-section) thể hiện cao độ đáy, mặt nước và bờ kè. | Sai số tính toán độ sâu $\le 0.05\text{ m}$. Độ trễ phản hồi hover tooltip $< 16\text{ ms}$ (60 FPS). |
| **Phạm vi ngập & Tô màu cảnh báo** | - Phân vùng màu sắc trực quan theo quy chuẩn thủy lợi & PCTT:<br>&nbsp;&nbsp;• Xanh lơ ($< 0.5\text{ m}$): Ngập nông, ngập sân vườn, đường sá vẫn đi được xe lớn.<br>&nbsp;&nbsp;• Vàng cam ($0.5 - 1.5\text{ m}$): Ngập tầng 1, xe cộ đình trệ, bắt đầu di dời tài sản.<br>&nbsp;&nbsp;• Đỏ tươi ($1.5 - 3.0\text{ m}$): Ngập sâu, cô lập hoàn toàn, bắt buộc sơ tán khẩn cấp.<br>&nbsp;&nbsp;• Tím đậm ($> 3.0\text{ m}$): Vùng nguy hiểm đặc biệt, ngập mái nhà, dòng xiết. | Dải màu gradient phân biệt rõ ràng, hỗ trợ bật/tắt đường viền ranh giới viễn cảnh ngập (contour line). |
| **Mô phỏng Hướng & Lan truyền dòng chảy** | - Mô phỏng hướng dòng chảy nước mặt bằng hạt chuyển động (particle animation) hoặc mũi tên vector định hướng (Flow Vectors).<br>- Vận tốc chuyển động của hạt tỷ lệ thuận với gradient độ dốc thủy lực $\nabla H$ và độ sâu dòng chảy $V = \frac{1}{n} R^{2/3} S^{1/2}$.<br>- Thể hiện hiệu ứng nước tràn bờ đê (overtopping) lan vào đồng bằng theo thời gian. | Tốc độ khung hình mượt mà $\ge 50\text{ FPS}$ khi bật chế độ mô phỏng dòng chảy động toàn màn hình. |

---

### 2. Dự báo Mực nước theo Giai đoạn (Mục 3.1)
Hệ thống cung cấp thanh trượt thời gian động (Future Timeline Slider) với 5 mốc dự báo chuẩn xác:

```mermaid
flowchart LR
    T0["T0: Hiện tại<br>(Baseline)"] --> T1["+1 Giờ<br>(Phản ứng cục bộ)"]
    T1 --> T3["+3 Giờ<br>(Lũ tập trung suối nhánh)"]
    T3 --> T6["+6 Giờ<br>(Đầy lòng dẫn - BĐ 1)"]
    T6 --> T12["+12 Giờ<br>(Tràn đê bãi bồi - BĐ 2)"]
    T12 --> T24["+24 Giờ<br>(Đỉnh lũ lịch sử - BĐ 3+)"]
```

* **Dự báo trong 1 giờ tiếp theo ($+1\text{h}$)**:
  * Đánh giá phản ứng nhanh tại các điểm rốn trũng đô thị (Nha Trang, Phan Rang) do mưa lớn không tiêu thoát kịp qua cống rãnh.
  * Tích hợp lưu lượng xả tức thời từ các hồ Suối Dầu, Am Chúa, Sông Sắt.
* **Dự báo trong 3 giờ ($+3\text{h}$)**:
  * Mô hình hóa dòng chảy mặt tập trung từ các sườn đồi dốc huyện Khánh Vĩnh, Khánh Sơn đổ về hợp lưu Sông Cái.
  * Mực nước dâng thêm từ $0.5 - 1.2\text{ m}$ tại các trạm đầu nguồn (Đồng Trăng, Tân Mỹ).
* **Dự báo trong 6 giờ ($+6\text{h}$)**:
  * Nước lũ dồn về thân sông chính, chạm ngưỡng đầy lòng dẫn (Bankfull Discharge - Báo động 1).
  * Cảnh báo nguy cơ sạt lở bờ sông và các ngầm tràn giao thông nông thôn bị ngập sâu $> 0.5\text{ m}$.
* **Dự báo trong 12 giờ ($+12\text{h}$)**:
  * Lũ chính diện đổ về hạ lưu Diên Khánh, Vĩnh Phương, Ninh Hà. Mực nước vượt Báo động 2.
  * Nước tràn qua các đê đất thấp, bãi bồi ven sông, bắt đầu chia cắt các tuyến liên xã.
* **Dự báo trong 24 giờ ($+24\text{h}$)**:
  * Đỉnh lũ cực đại (Peak Discharge), tương ứng các kịch bản lũ kết hợp triều cường vùng cửa biển Nha Trang - Cà Ná.
  * Mực nước dâng cao kỷ lục chạm Báo động 3+, mở rộng phạm vi ngập sâu lên đến $30 - 60\text{ km}^2$.

---

### 3. Dự báo Lượng mưa & Đánh giá Dòng chảy (Mục 3.2)
1. **Phân bố Lưới Mưa Dự Báo Không Gian (Spatial Rainfall Grid)**:
   * Thu nhận dữ liệu viễn thám GSMaP, Radar thời tiết Phù Cát / Nha Trang và mô hình dự báo số trị WRF/GFS.
   * Lập bản đồ đẳng lượng mưa dự báo ($1\text{h}, 3\text{h}, 6\text{h}, 12\text{h}, 24\text{h}$) dạng ô lưới $0.02^\circ \times 0.02^\circ$ phủ trọn Khánh Hòa & Ninh Thuận.
2. **Đánh giá Khả năng Gia Tăng Dòng Chảy (Runoff Surge Estimation)**:
   * Áp dụng phương pháp SCS Runoff Curve Number (SCS-CN) dựa trên phân loại sử dụng đất và cấp độ ẩm đất trước lũ (Antecedent Soil Moisture Condition - AMC II/III):
     $$Q = \frac{(P - 0.2S)^2}{P + 0.8S} \quad (\text{với } S = \frac{25400}{CN} - 254)$$
   * Tự động tính toán tỷ lệ tăng dòng chảy lưu vực ($\Delta Q_{\text{inflow}}\text{ m}^3/\text{s}$) đổ về 18 hồ chứa chính và hệ thống sông chính.

---

### 4. Dự báo Phạm vi & Chu kỳ Biến thiên Ngập (Mục 3.3)
Kết hợp Địa hình (DEM 3D) + Mưa dự báo + Mực nước sông + Mô hình thủy lực phân tán 2D:

* **Khu vực có nguy cơ ngập**: Tự động đánh dấu polygon các lưu vực trũng thấp có độ cao địa hình nhỏ hơn cao trình mực nước thủy tĩnh hiệu chỉnh.
* **Diện tích ngập dự kiến ($S_{\text{ngập}}$)**: Thống kê chi tiết diện tích ngập theo $\text{km}^2$ và hecta (ha) cho từng xã/phường/huyện.
* **Độ sâu ngập dự kiến ($H_{\text{ngập}}$)**: Phân bố phổ độ sâu min/max/average cho từng phân vùng.
* **Thời điểm có thể bắt đầu ngập ($T_{\text{start}}$)**: Dự báo chính xác thời khắc nước tràn mép bờ kè bờ sông tràn vào đường dân sinh (tính bằng giờ:phút kể từ T0).
* **Thời gian nước có thể rút ($T_{\text{drain}}$)**: Dựa trên lưu tốc dòng chảy rút ra cửa biển (Cửa Bé, Cửa Lớn, Cửa Đông Tác, Đầm Nại) và chu kỳ thủy triều để ước tính thời điểm nước rút xuống dưới mức an toàn ($< 0.2\text{ m}$).

---

### 5. Đánh giá Tác động Rủi ro & Hỗ trợ Cứu hộ Dân sinh
Tự động kích hoạt lớp phân tích giao thoa GIS giữa viễn cảnh ngập nước và cơ sở dữ liệu hạ tầng:

```mermaid
flowchart TD
    FLOOD_POLY["Lớp Polygon Ngập Lụt Động (Theo Giờ)"]
    
    subgraph OVERLAY["PHÂN TÍCH GIAO THOA GIS TRỌNG YẾU"]
        O1["Giao thoa Lớp Dân cư & Nhà ở"]
        O2["Giao thoa Lớp Trường học & Y tế"]
        O3["Giao thoa Lớp Mạng lưới Đường bộ & Cầu"]
    end

    subgraph ACTION["KẾT QUẢ ĐẦU RA HÀNH ĐỘNG CỨU NẠN"]
        R1["Ước tính số hộ dân & nhân khẩu cần di dời khẩn cấp"]
        R2["Báo động Đỏ: Trường học, Bệnh viện nằm trong vùng nguy hiểm"]
        R3["Cảnh báo các đoạn QL1A, Tỉnh lộ, Cầu tràn bị tê liệt"]
        R4["Thuật toán tìm Nơi sơ tán an toàn gần nhất & Vẽ lộ trình thoát lũ"]
    end

    FLOOD_POLY --> OVERLAY
    O1 --> R1
    O2 --> R2
    O3 --> R3
    OVERLAY --> R4
```

* **Xác định khu dân cư có nguy cơ ngập**:
  * Đánh dấu các tổ hợp dân cư, bản làng trũng thấp (ví dụ: các thôn ven sông Vĩnh Phương, Vĩnh Trung, Diên Toàn, Phước Nam, Thuận Nam).
* **Xác định trường học, trạm y tế, bệnh viện trong vùng nguy hiểm**:
  * Phát cảnh báo biểu tượng đỏ nhấp nháy cho các POI giáo dục và y tế có độ sâu ngập dự báo $\ge 0.3\text{ m}$.
* **Xác định đường giao thông bị chia cắt**:
  * Kiểm tra các cung đường giao thông (Quốc lộ 1A, Quốc lộ 27, Đường sắt Bắc - Nam, các Tỉnh lộ 2, 8, 9) bị ngập nước $> 0.3\text{ m}$ (ngưỡng xe ô tô chết máy) và $> 0.5\text{ m}$ (ngưỡng cấm toàn bộ phương tiện cơ giới).
* **Thống kê diện tích & Ước tính số hộ dân bị ảnh hưởng**:
  * Tích hợp mật độ dân số phân vùng cấp xã để xuất số lượng hộ dân, trẻ em, người cao tuổi cần ưu tiên cứu trợ.
* **Phân loại khu vực theo cấp độ rủi ro (Risk Matrix)**:
  * Ma trận 4 cấp độ: Cấp 1 (Thấp - Xanh), Cấp 2 (Trung bình - Vàng), Cấp 3 (Cao - Cam), Cấp 4 (Rất cao / Khẩn cấp - Đỏ thẫm).
* **Tìm kiếm địa điểm an toàn gần nhất & Định tuyến cứu nạn**:
  * Tự động quét các điểm sơ tán đã đăng ký (trụ sở UBND, nhà thi đấu, trường học kiên cố cao tầng trên gò đất) nằm ngoài vùng ngập lụt.
  * Tự động tính toán đường đi ngắn nhất (Dijkstra/A* Router) từ vị trí nguy hiểm đến điểm sơ tán an toàn, loại bỏ hoàn toàn các tuyến đường đang bị ngập hoặc có nguy cơ sạt lở.

---

## 📋 III. CHECKLIST YÊU CẦU CHI TIẾT & TIÊU CHÍ NGHIỆM THU

Checklist theo dõi tiến độ triển khai kỹ thuật được chuẩn hóa dưới dạng bảng điều phối:

### 1. Phân hệ Mô phỏng Ngập lụt & Trực quan 3D (Visualization)
- [ ] **REQ-VIS-01**: Tích hợp lớp phủ mặt nước động 3D (3D Water Surface Mesh) phủ khớp cao độ DEM.
- [ ] **REQ-VIS-02**: Hiển thị ranh giới vùng ngập (Inundation Polygons) sắc nét ở mọi mức thu phóng zoom level $8 - 18$.
- [ ] **REQ-VIS-03**: Phân lớp độ sâu theo 4 thang màu chuẩn quốc tế: Xanh ($<0.5\text{m}$), Vàng ($0.5-1.5\text{m}$), Cam ($1.5-3\text{m}$), Tím ($>3\text{m}$).
- [ ] **REQ-VIS-04**: Tooltip/Card tương tác: Click hoặc hover vào điểm bất kỳ hiển thị tọa độ $[Lon, Lat]$, cao trình DEM, mực nước tuyệt đối và độ sâu ngập tức thời.
- [ ] **REQ-VIS-05**: Hiển thị trường Vector dòng chảy (Flow Direction Vectors) với mũi tên xoay theo hướng dốc thủy lực.
- [ ] **REQ-VIS-06**: Tích hợp hoạt họa các hạt nước trôi (Particle Flow Animation) thể hiện tốc độ lan truyền của lũ.
- [ ] **REQ-VIS-07**: Đảm bảo tốc độ render đạt chuẩn hiệu năng $\ge 50\text{ FPS}$ trên WebGL / MapLibre.

### 2. Phân hệ Dự báo Mực nước theo Giai đoạn (Timeline Stages)
- [ ] **REQ-TIM-01**: Cung cấp thanh trượt dòng thời gian trực quan (Interactive Timeline Bar) với các mốc định sẵn: $+1\text{h}$, $+3\text{h}$, $+6\text{h}$, $+12\text{h}$, $+24\text{h}$.
- [ ] **REQ-TIM-02**: Mốc $+1\text{h}$: Dự báo biến thiên nước dâng do nghẽn dòng và xả lũ hồ chứa tức thời.
- [ ] **REQ-TIM-03**: Mốc $+3\text{h}$: Mô phỏng lũ tập trung suối thượng nguồn (Khánh Vĩnh, Bác Ái).
- [ ] **REQ-TIM-04**: Mốc $+6\text{h}$: Mô phỏng mực nước đầy lòng dẫn (Báo động 1) và tràn ngầm tràn liên xã.
- [ ] **REQ-TIM-05**: Mốc $+12\text{h}$: Mô phỏng nước tràn đê hạ du Diên Khánh, Phan Rang (Báo động 2).
- [ ] **REQ-TIM-06**: Mốc $+24\text{h}$: Mô phỏng đỉnh lũ diện rộng kết hợp kịch bản triều cường và xả hồ cực đại (Báo động 3+).
- [ ] **REQ-TIM-07**: Nút Play / Pause tự động phát diễn tiến lũ theo thời gian với tốc độ $1\times, 2\times, 5\times$.
- [ ] **REQ-TIM-08**: Biểu đồ thủy văn mini (Mini Hydrograph) hiển thị đường cong biến thiên lưu lượng $Q(t)$ tương ứng từng mốc.

### 3. Phân hệ Dự báo Lượng mưa & Dòng chảy (Precipitation & Runoff)
- [ ] **REQ-PRC-01**: Xây dựng module nạp dữ liệu mưa dự báo dạng ô lưới (QPF Grid GeoJSON/Raster) $0.02^\circ$.
- [ ] **REQ-PRC-02**: Thể hiện trực quan lớp phủ nhiệt lượng mưa (Rainfall Heatmap Layer) theo các mức mưa: Mưa vừa ($16-50\text{mm}$), Mưa to ($51-100\text{mm}$), Mưa rất to ($>100\text{mm}$).
- [ ] **REQ-PRC-03**: Thuật toán tự động tính toán lưu lượng gia tăng $\Delta Q$ theo phương pháp SCS-CN cho từng tiểu lưu vực sông chính.
- [ ] **REQ-PRC-04**: Cảnh báo sớm lưu lượng nước đổ dồn về 18 hồ chứa thủy lợi lớn trong khu vực.

### 4. Phân hệ Dự báo Phạm vi & Chu kỳ Biến thiên Ngập (Inundation Extent & Duration)
- [ ] **REQ-EXT-01**: Tự động tính toán tổng diện tích ngập dự kiến ($S_{\text{ngập}}$ theo $\text{km}^2$ và ha) cập nhật động theo từng mốc giờ.
- [ ] **REQ-EXT-02**: Tự động xác định thời điểm bắt đầu ngập ($T_{\text{start}}$) cho từng xã/thôn trũng thấp.
- [ ] **REQ-EXT-03**: Tự động ước lượng thời gian nước rút hoàn toàn ($T_{\text{drain}}$) căn cứ vào triều rút và độ dốc thoát thủy.
- [ ] **REQ-EXT-04**: Cho phép người dùng chuyển đổi so sánh giữa kịch bản ngập lịch sử (Sentinel-1 SAR) và kịch bản dự báo tương lai.

### 5. Phân hệ Đánh giá Rủi ro Dân sinh & Tuyến Thoát nạn (Impact & Evacuation)
- [ ] **REQ-IMP-01**: Xác định và đánh dấu danh sách các khu dân cư / tổ dân phố nằm trọn trong vùng ngập cảnh báo.
- [ ] **REQ-IMP-02**: Quét và lập danh sách các trường học, bệnh viện, trạm y tế nằm trong vùng ngập $> 0.3\text{ m}$, phân loại mức nguy cấp.
- [ ] **REQ-IMP-03**: Nhận diện các đoạn tuyến Quốc lộ 1A, Tỉnh lộ và đường sắt bị ngập, gắn cờ "Giao thông bị chia cắt" (Severed Roads).
- [ ] **REQ-IMP-04**: Tính toán ước tính số hộ gia đình và số nhân khẩu chịu tác động trực tiếp tại từng địa phương.
- [ ] **REQ-IMP-05**: Bảng phân loại rủi ro 4 cấp độ (Thấp, Trung bình, Cao, Đặc biệt khẩn cấp).
- [ ] **REQ-IMP-06**: Tính năng "Tìm nơi an toàn gần nhất" (Find Nearest Safe Haven): Tự động tìm kiếm điểm sơ tán cao ráo gần nhất trong bán kính $1 - 10\text{ km}$.
- [ ] **REQ-IMP-07**: Thuật toán vẽ tuyến sơ tán an toàn (Safe Evacuation Path) tránh các cung đường ngập sâu và cầu xung yếu.
- [ ] **REQ-IMP-08**: Xuất báo cáo tình huống khẩn cấp (Emergency SitRep Summary) dạng PDF/Markdown một chạm cho ban chỉ huy PCTT.

---

## 🛠️ IV. KIẾN TRÚC PHẦN MỀM & KẾ HOẠCH TRIỂN KHAI

### 1. Kiến trúc Tích hợp Thành phần Code

```
src/
├── components/
│   ├── DynamicFloodForecastModal.tsx       # Bảng điều khiển trung tâm Dự báo lũ theo giai đoạn
│   ├── FutureTimelineBar.tsx               # (Nâng cấp) Thanh tua thời gian +1h, +3h, +6h, +12h, +24h
│   ├── FloodHazardLayer.tsx                # (Nâng cấp) Layer hiển thị phân tầng ngập động
│   ├── FlowFieldParticleLayer.tsx          # (Mới) Layer vẽ hạt động học & Vector trường dòng chảy
│   ├── RainfallForecastLayer.tsx           # (Mới) Layer hiển thị nhiệt lượng mưa và lưới QPF
│   ├── CriticalInfrastructureAlerts.tsx    # (Mới) Danh mục trường học, bệnh viện, đường chia cắt
│   └── SafeHavenRoutingPanel.tsx           # (Mới) Công cụ tìm nơi sơ tán & vẽ đường an toàn
services/
│   ├── floodForecastingService.ts          # Logic dự báo mực nước, mưa, thời gian bắt đầu & nước rút
│   ├── spatialRiskAnalysisService.ts       # Phân tích giao thoa GIS: Hộ dân, POI nguy hiểm, đường cắt
│   └── safeHavenRoutingService.ts          # Thuật toán A* định tuyến né tránh vùng ngập
public/data/
│   ├── flood_forecast_stages.json          # Bộ dữ liệu các mốc lũ +1h..+24h toàn vùng
│   ├── rainfall_forecast_grid.json         # Lưới mưa dự kiến và hệ số gia tăng dòng chảy
│   ├── critical_infrastructure_poi.json    # Tọa độ trường học, trạm xá, cầu cống trọng yếu
│   └── evacuation_shelters_verified.json   # Danh bạ các điểm sơ tán kiên cố kèm sức chứa
```

### 2. Kế hoạch Triển khai theo 4 Sprint (Lộ trình 4 Tuần)

```mermaid
gantt
    title LỘ TRÌNH TRIỂN KHAI TÍNH NĂNG DỰ BÁO LŨ THEO GIAI ĐOẠN
    dateFormat  YYYY-MM-DD
    section Sprint 1: Dữ liệu & Thủy văn
    Chuẩn hóa lưới DEM & Thuật toán SCS-CN        :s1_1, 2026-11-17, 4d
    Tạo bộ dữ liệu GeoJSON 5 mốc (+1h..+24h)     :s1_2, after s1_1, 3d
    section Sprint 2: Động cơ 3D & Dòng chảy
    Engine vẽ trường Vector dòng chảy & Hạt động  :s2_1, 2026-11-24, 4d
    Nâng cấp TimelineBar & Thang màu độ sâu       :s2_2, after s2_1, 3d
    section Sprint 3: Phân tích Tác động GIS
    Nhận diện POI trường học, viện, đường chia cắt:s3_1, 2026-12-01, 4d
    Thuật toán tìm điểm sơ tán & Định tuyến A*    :s3_2, after s3_1, 3d
    section Sprint 4: Kiểm thử & Nghiệm thu
    Kiểm thử Benchmark (<0.01ms DEM, <50ms GeoAI) :s4_1, 2026-12-08, 3d
    Chạy toàn bộ npm run test:all (100% Pass)     :s4_2, after s4_1, 2d
    Đóng gói tài liệu & Đào tạo người dùng         :s4_3, after s4_2, 2d
```

* **Sprint 1: Xây dựng Pipeline Dữ liệu Thủy văn & Khí tượng (Tuần 1)**:
  * Viết script Python `scripts/generate_flood_forecast_stages.py` để trích xuất dữ liệu ngập theo 5 mốc thời gian (+1h, +3h, +6h, +12h, +24h).
  * Xây dựng ma trận lượng mưa và hệ số dòng chảy mặt trên nền DEM.
  * Đảm bảo tệp dữ liệu JSON sinh ra tối ưu dung lượng $\le 2.8\text{ MB}$.
* **Sprint 2: Nâng cấp Động cơ Trực quan hóa 3D & Timeline Bar (Tuần 2)**:
  * Nâng cấp `FutureTimelineBar.tsx` với cơ chế Play/Pause mượt mà, đồng bộ với `TerrainMapEngine.tsx`.
  * Viết shader / WebGL canvas layer mô phỏng các mũi tên vector dòng chảy và các hạt nước chuyển động.
  * Xây dựng popup xem thông tin độ sâu chi tiết và mặt cắt ngang lòng dẫn ngập lụt.
* **Sprint 3: Phân tích Rủi ro Hạ tầng & Thuật toán Tuyến Thoát Nạn (Tuần 3)**:
  * Xây dựng `spatialRiskAnalysisService.ts`: Tự động tính toán số dân bị ảnh hưởng, xác định các đoạn đường bị cô lập.
  * Xây dựng `safeHavenRoutingService.ts`: Tìm kiếm điểm cao ráo, trụ sở cơ quan, trường học kiên cố và chỉ đường an toàn.
  * Tích hợp bảng cảnh báo trực quan `CriticalInfrastructureAlerts.tsx`.
* **Sprint 4: Tối ưu Hóa Hiệu Năng, Kiểm Thử Hệ Thống & Hoàn Thiện (Tuần 4)**:
  * Thực thi nghiêm ngặt bộ kiểm thử `npm.cmd run test:all` theo quy định `AGENTS.md`.
  * Benchmark độ trễ truy vấn DEM $< 0.01\text{ ms/truy vấn}$ và tính toán GeoAI $< 50\text{ ms}$.
  * Kiểm tra kiểu dữ liệu với `npm.cmd run lint` đạt 0 lỗi cảnh báo.

---

## ⚡ V. QUY CHUẨN ĐẢM BẢO CHẤT LƯỢNG (QA & BENCHMARKS)

Theo điều lệ dự án FVM (`AGENTS.md`), toàn bộ tính năng mới phải vượt qua các ngưỡng benchmark:
1. **Kiểm thử tự động**: Tích hợp các test case kiểm tra 5 giai đoạn dự báo vào `scripts/test_all_features.ts`. Đảm bảo toàn bộ phân hệ kiểm thử đạt **100% PASSED** (0 lỗi).
2. **Hiệu năng truy vấn DEM**: Kiểm tra hàm lấy độ sâu ngập trên 5.000 điểm ngẫu nhiên phải đạt trung bình $< 0.01\text{ ms/lần}$.
3. **Thời gian phản hồi AI / Phân tích rủi ro**: Quá trình quét rủi ro dân sinh cho toàn vùng không được vượt quá $50\text{ ms}$.
4. **Tải trọng dữ liệu mạng**: Các file dữ liệu mới trong `public/data/` không được vượt quá $3.0\text{ MB}$ để đảm bảo nạp tức thì trên trình duyệt di động và máy tính bảng cứu nạn thực địa.

---
*Kế hoạch được phê duyệt bởi Kiến trúc sư Trưởng FVM 3D.*
