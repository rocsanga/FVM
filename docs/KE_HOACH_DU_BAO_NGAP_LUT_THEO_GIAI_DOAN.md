# 🌊 KẾ HOẠCH PHÁT TRIỂN TÍNH NĂNG: DỰ BÁO LŨ LỤT & NGẬP ÚNG THEO TỪNG GIAI ĐOẠN (PHIÊN BẢN TINH GỌN & TỐI ƯU HÓA)
## HỆ THỐNG MÔ PHỎNG 3D THỦY VĂN, ĐỊA HÌNH & ĐÁNH GIÁ TÁC ĐỘNG TỈNH KHÁNH HÒA
> **Mã tài liệu:** `FVM-PLAN-FLOOD-FORECAST-2026-V2`  
> **Trạng thái:** Bản hiệu chỉnh chuẩn hóa kiến trúc AI & Thủy lực  
> **Phạm vi không gian:** Lưu vực Sông Cái Nha Trang - Sông Dinh Ninh Hòa và Sông Cái Phan Rang (Tỉnh Khánh Hòa) ($8.500+\text{ km}^2$)

---

## 📌 I. TỔNG QUAN & ĐỊNH HƯỚNG MÔ HÌNH HÓA (CORE STRATEGY)

Hệ thống FVM 3D chuyển đổi từ mô phỏng tĩnh sang **Hệ thống Dự báo Lũ Động Theo Từng Giai Đoạn (Multi-Stage Dynamic Flood Forecasting)**. Để vừa đảm bảo **tính chân thực vật lý thủy văn**, vừa **đạt hiệu năng cao thời gian thực trên nền tảng Web 3D (60 FPS)**, hệ thống áp dụng kiến trúc **Kết hợp 2 Bước (Two-Stage Hybrid Architecture)**:

1. **Bước 1 (Mô hình Chuỗi Thời Gian Temporal Model)**:
   * **Mô hình lựa chọn:** **LSTM / GRU (Long Short-Term Memory)** kết hợp **XGBoost / LightGBM Regressor**.
   * **Nhiệm vụ:** Dự báo mực nước sông $H(t)$ và lưu lượng đỉnh $Q(t)$ tại các trạm đo chính (Đồng Trăng, Diên Phú, Tân Mỹ, Phan Rang) qua 5 mốc thời gian: $+1\text{h}$, $+3\text{h}$, $+6\text{h}$, $+12\text{h}$, $+24\text{h}$.
   * **Đầu vào:** Chuỗi mưa quá khứ $24\text{h}$, mưa dự báo $24\text{h}$ tới và số liệu viễn trắc xả lũ của 18 hồ chứa.
2. **Bước 2 (Mô hình Lan Truyền Không Gian & Phân Tầng Độ Sâu Spatial Inundation Model)**:
   * **Mô hình lựa chọn:** **HAND (Height Above Nearest Drainage)** kết hợp **Thư viện Kịch bản Thủy lực tính sẵn (Precomputed HEC-RAS 2D Surrogate Library)**.
   * **Nhiệm vụ:** Chiếu mực nước dự báo $H(t)$ lên nền địa hình DEM 3D để xác định ranh giới ngập, phân lớp độ sâu theo nguyên tắc bảo toàn khối lượng và hiển thị hướng lan truyền dòng chảy.
   * **GeoAI hỗ trợ:** Random Forest Ensemble (500 Decision Trees từ `geoaiUnifiedService.ts`) dùng để đánh giá điểm nhạy cảm/nguy cơ ngập cục bộ tại các vi phân vùng.

```mermaid
flowchart TD
    subgraph INPUT["I. NGUỒN DỮ LIỆU ĐẦU VÀO CHUẨN HÓA"]
        D_STATIC["DỮ LIỆU TĨNH:<br>• DEM 30m/12.5m (Bathymetry-corrected)<br>• Mạng sông Strahler & Lớp phủ đất (CN)<br>• POI: Trường học, Bệnh viện, Tuyến QL1A"]
        D_DYNAMIC["DỮ LIỆU ĐỘNG (Thời gian thực):<br>• Lưới mưa QPF (Open-Meteo / Radar / GFS)<br>• Viễn trắc xả lũ 18 hồ (Qxả, Qvề)<br>• Mực nước trạm thủy văn & Thủy triều biển"]
    end

    subgraph ENGINE["II. BỘ MÔ HÌNH HÓA KẾT HỢP (HYBRID AI + HYDROLOGY)"]
        M_TEMP["1. DỰ BÁO CHUỖI MỰC NƯỚC (LSTM / XGBoost):<br>Dự báo mực nước H(t) tại +1h, +3h, +6h, +12h, +24h"]
        M_SPAT["2. MÔ HÌNH LAN TRUYỀN KHÔNG GIAN (HAND + DEM 3D):<br>Tính toán ranh giới ngập & Độ sâu = H(t) - Z(DEM)"]
        M_IMPACT["3. PHÂN TÍCH TÁC ĐỘNG GIS:<br>Lọc POI nguy hiểm, đường bị chia cắt, hộ dân ảnh hưởng"]
        M_ROUTE["4. ĐỊNH TUYẾN THOÁT NẠN (A* Routing):<br>Tìm nơi an toàn gần nhất & chỉ đường tránh vùng ngập"]
    end

    subgraph OUTPUT["III. GIAO DIỆN FVM 3D WEBGL (60 FPS)"]
        UI_MAP["Bản đồ 3D: Mặt nước, Thang màu độ sâu, Vector dòng chảy"]
        UI_TIMELINE["Thanh Timeline Bar (+1h .. +24h) kèm Hydrograph"]
        UI_ALERTS["Bảng cảnh báo hạ tầng & Điểm sơ tán an toàn"]
    end

    INPUT --> ENGINE
    M_TEMP --> M_SPAT
    M_SPAT --> M_IMPACT
    M_IMPACT --> M_ROUTE
    ENGINE --> OUTPUT
```

---

## ✂️ II. RÀ SOÁT CÔNG NGHỆ: CÁC HẠNG MỤC LOẠI BỎ (PRUNING)

Nhằm đảm bảo hệ thống vận hành ổn định trên Web/Mobile của ban chỉ huy phòng chống thiên tai và cứu hộ thực địa, dự án kiên quyết loại bỏ các thành phần phi thực tế và gây nghẽn hiệu năng sau:

```
❌ DANH MỤC CẮT BỎ ĐỂ TỐI ƯU HIỆU NĂNG & ĐỘ KHẢ THI
─────────────────────────────────────────────────────────────────────────────────────────
1. [LOẠI BỎ] Giải phương trình Saint-Venant 2D / HEC-RAS 2D thời gian thực trên trình duyệt
   • Lý do: Đòi hỏi tài nguyên máy chủ HPC, giải phương trình vi phân trên WebGL ngốn GB RAM, gây sập tab trình duyệt.
   • Giải pháp chuẩn: Chạy trước bộ kịch bản thủy lực HEC-RAS 2D offline (Surrogate Model) kết hợp thuật toán tràn HAND trên nền DEM.

2. [LOẠI BỎ] Particle Fluid Simulation (mô phỏng động học hàng triệu hạt nước trôi tự do)
   • Lý do: Gây sụt FPS nghiêm trọng (< 15 FPS) trên điện thoại và máy tính bảng thực địa.
   • Giải pháp chuẩn: Hiển thị Animated Flow Vectors (mũi tên định hướng xoay theo độ dốc) hoặc UV Flow Mapping dọc theo sông chính (Strahler ≥ 4). Tải trọng cực nhẹ, đạt 60 FPS.

3. [LOẠI BỎ] Tự chạy mô hình dự báo thời tiết WRF từ đầu
   • Lý do: Tốn kém hạ tầng tính toán, mất 4-6 giờ mỗi lần chạy, vượt quá phạm vi dự án.
   • Giải pháp chuẩn: Kéo dữ liệu dự báo mưa lưới ô cờ QPF có sẵn qua API mở (Open-Meteo API / GSMaP Nowcast / GFS).

4. [LOẠI BỎ] Quá nhiều mốc thời gian vi mô (+15p, +30p, +2h, +4h, +5h...)
   • Lý do: Lũ lưu vực lớn 8.500 km² có độ trễ 3-6 tiếng, chia quá nhiều mốc gây nhiễu loạn thông tin chỉ huy.
   • Giải pháp chuẩn: Giữ đúng 5 mốc chiến lược chuẩn: +1h, +3h, +6h, +12h, +24h.

5. [LOẠI BỎ] Dự báo độ sâu từng centimet độc lập bằng Black-Box ML
   • Lý do: ML thuần túy thiếu hiểu biết về độ dốc vật lý, dễ dự đoán nước dâng leo dốc ngược hoặc vi phạm định luật bình thông nhau.
   • Giải pháp chuẩn: AI chỉ dự báo mực nước H(t), độ sâu ngập được tính bằng phép trừ địa hình vật lý Depth = H(t) - Z(DEM).
─────────────────────────────────────────────────────────────────────────────────────────
```

---

## 🎯 III. ĐẶC TẢ CHI TIẾT TỪNG PHÂN HỆ YÊU CẦU

### 1. Phân hệ Mô phỏng Ngập lụt & Trực quan hóa Dòng chảy 3D
| Hạng mục | Quy chuẩn Nghiệp vụ & Kỹ thuật | Tiêu chí Nghiệm thu |
| :--- | :--- | :--- |
| **Thể hiện khu vực bị ngập trên bản đồ** | - Tự động nội suy polygon ngập bằng mô hình HAND trên lưới DEM.<br>- Khử bỏ các vùng trũng giả lập (depressions) không thông với dòng chảy chính.<br>- Dựng mặt nước 3D mượt mà, khử triệt để hiện tượng nhấp nháy z-fighting. | Lớp ngập nước hiển thị sắc nét ở mọi góc nghiêng camera 3D (Pitch $0^\circ - 60^\circ$). |
| **Độ sâu ngập theo từng khu vực** | - Độ sâu chuẩn hóa theo pixel DEM: $\text{Depth} = H_{\text{nước}}(t) - Z_{\text{DEM}}$.<br>- Hiển thị nhãn độ sâu (m) tức thời khi hover chuột hoặc click chọn điểm bất kỳ.<br>- Cắt mặt cắt trắc ngang (Cross-section) thể hiện đáy sông, mặt nước và bờ kè. | Sai số tính toán độ sâu $\le 0.05\text{ m}$. Độ trễ phản hồi hover tooltip $< 16\text{ ms}$ (60 FPS). |
| **Phạm vi ngập & Tô màu cảnh báo** | - Thang màu cảnh báo 4 cấp độ quốc tế:<br>&nbsp;&nbsp;• Xanh lơ ($< 0.5\text{ m}$): Ngập nông, phương tiện lớn vẫn lưu thông được.<br>&nbsp;&nbsp;• Vàng cam ($0.5 - 1.5\text{ m}$): Ngập tầng 1, xe cộ đình trệ, di dời đồ đạc.<br>&nbsp;&nbsp;• Đỏ tươi ($1.5 - 3.0\text{ m}$): Ngập sâu, cô lập hoàn toàn, sơ tán khẩn cấp.<br>&nbsp;&nbsp;• Tím thẫm ($> 3.0\text{ m}$): Vùng nguy hiểm đặc biệt, ngập lút mái nhà. | Dải màu gradient phân biệt rõ ràng, hỗ trợ bật/tắt đường đẳng mức ngập (contour). |
| **Mô phỏng Dòng chảy Tinh gọn** | - Dùng **Mũi tên Vector Động (Animated Flow Vectors)** dọc các hành lang sông chính (Strahler $\ge 4$).<br>- Chiều mũi tên xoay theo hướng dốc thủy lực $\nabla H$, tần số chớp nháy tỷ lệ thuận với lưu tốc dòng chảy $V = \frac{1}{n} R^{2/3} S^{1/2}$. | Không gây tụt khung hình, duy trì ổn định $\ge 50\text{ FPS}$ trên mọi thiết bị. |

---

### 2. Dự báo Mực nước theo Giai đoạn (Mục 3.1)
Hệ thống chuẩn hóa 5 mốc dự báo thời gian trên thanh trượt tương tác (Timeline Bar):

```mermaid
flowchart LR
    T1["+1 Giờ<br>(Ngập cục bộ & Xả hồ)"] --> T3["+3 Giờ<br>(Lũ dồn suối nhánh)"]
    T3 --> T6["+6 Giờ<br>(Đầy bờ kè - BĐ 1)"]
    T6 --> T12["+12 Giờ<br>(Tràn đê bãi bồi - BĐ 2)"]
    T12 --> T24["+24 Giờ<br>(Đỉnh lũ lịch sử - BĐ 3+)"]
```

* **Dự báo trong 1 giờ tiếp theo ($+1\text{h}$)**:
  * Phản ứng nghẽn tiêu thoát đô thị (Nha Trang, Phan Rang) và tác động xả lũ tức thời từ các hồ Suối Dầu, Am Chúa, Sông Sắt.
* **Dự báo trong 3 giờ ($+3\text{h}$)**:
  * Lũ tập trung từ các sườn dốc đồi núi (Khánh Vĩnh, Bác Ái) dồn về hợp lưu sông chính. Mực nước dâng $0.5 - 1.2\text{ m}$ tại trạm Đồng Trăng, Tân Mỹ.
* **Dự báo trong 6 giờ ($+6\text{h}$)**:
  * Nước lũ dồn về thân sông chính, chạm ngưỡng đầy lòng dẫn (Báo động 1). Cảnh báo nguy cơ tràn ngầm giao thông liên xã.
* **Dự báo trong 12 giờ ($+12\text{h}$)**:
  * Lũ chính diện tràn qua đê thấp Diên Khánh, Vĩnh Phương, Ninh Hà. Mực nước vượt ngưỡng Báo động 2, chia cắt đường liên huyện.
* **Dự báo trong 24 giờ ($+24\text{h}$)**:
  * Đỉnh lũ toàn lưu vực kết hợp triều cường vùng cửa biển. Mực nước vượt Báo động 3+, mở rộng phạm vi ngập sâu lên đến $30 - 60\text{ km}^2$.

---

### 3. Dự báo Lượng mưa & Đánh giá Dòng chảy (Mục 3.2)
1. **Dữ liệu Mưa Lưới Ô cờ (Spatial Rainfall Grid - QPF)**:
   * Kết nối nguồn dữ liệu mưa dự báo mở độ phân giải $0.02^\circ$ (Open-Meteo API / Radar KTTV).
   * Thể hiện lớp phủ nhiệt lượng mưa tích lũy: Mưa vừa ($16 - 50\text{ mm}$), Mưa to ($51 - 100\text{ mm}$), Mưa rất to ($> 100\text{ mm}$).
2. **Đánh giá Gia tăng Dòng chảy Lưu vực (SCS-CN Model)**:
   * Tính toán lượng dòng chảy sinh ra dựa trên nhóm đất thủy văn và lớp phủ thảm thực vật:
     $$Q = \frac{(P - 0.2S)^2}{P + 0.8S} \quad (\text{với } S = \frac{25400}{CN} - 254)$$
   * Tự động ước lượng lưu lượng bổ sung $\Delta Q$ đổ về 18 hồ chứa chính.

---

### 4. Dự báo Phạm vi & Chu kỳ Biến thiên Ngập (Mục 3.3)
* **Khu vực có nguy cơ ngập**: Tự động sinh polygon ngập từ mô hình HAND + DEM đã hiệu chỉnh.
* **Diện tích ngập dự kiến ($S_{\text{ngập}}$)**: Tính toán diện tích ngập ($\text{km}^2$ và ha) cho từng xã/huyện cập nhật theo thời gian thực.
* **Độ sâu ngập dự kiến ($H_{\text{ngập}}$)**: Thống kê độ sâu trung bình, cực đại tại từng khu dân cư.
* **Thời điểm bắt đầu ngập ($T_{\text{start}}$)**: Xác định thời điểm nước vượt bờ tràn vào đường giao thông dân sinh (tính bằng giờ:phút).
* **Thời gian nước có thể rút ($T_{\text{drain}}$)**: Ước lượng thời điểm nước rút xuống $< 0.2\text{ m}$ căn cứ vào triều rút và khả năng tự thoát nước của cửa biển (Cửa Bé, Cửa Lớn, Đầm Nại).

---

### 5. Đánh giá Rủi ro Dân sinh & Tuyến Thoát nạn An toàn
* **Khu dân cư nguy hiểm**: Tự động khoanh vùng các thôn ven sông Vĩnh Phương, Vĩnh Trung, Diên Toàn, Phước Nam, Thuận Nam.
* **Trường học & Bệnh viện**: Gắn cờ cảnh báo đỏ nhấp nháy cho các cơ sở giáo dục, y tế có độ sâu ngập dự kiến $\ge 0.3\text{ m}$.
* **Giao thông bị chia cắt**: Tự động nhận diện các đoạn Quốc lộ 1A, Quốc lộ 27, đường sắt Bắc Nam ngập $> 0.3\text{ m}$ (ngưỡng xe chết máy) và $> 0.5\text{ m}$ (cấm tuyệt đối).
* **Ước tính số hộ dân ảnh hưởng**: Nhân diện tích ngập với mật độ dân cư cấp xã để xuất số lượng hộ dân cần sơ tán.
* **Phân loại cấp độ rủi ro (Risk Matrix)**: 4 mức (Thấp - Xanh, Trung bình - Vàng, Cao - Cam, Khẩn cấp - Đỏ thẫm).
* **Tìm kiếm Nơi an toàn gần nhất & Định tuyến (A* Router)**:
  * Quét các điểm sơ tán kiên cố (UBND xã, nhà thi đấu, trường học cao tầng ngoài vùng lũ).
  * Vẽ đường sơ tán ngắn nhất và **tránh tuyệt đối các tuyến đường đang bị ngập sâu hoặc cầu tràn nguy hiểm**.

---

## 📋 IV. CHECKLIST YÊU CẦU CHI TIẾT (ACCEPTANCE CHECKLIST)

### 1. Phân hệ Trực quan hóa & Dòng chảy (Visualization)
- [ ] **REQ-VIS-01**: Tích hợp lớp phủ mặt nước 3D (3D Water Surface) bám sát cao độ địa hình DEM.
- [ ] **REQ-VIS-02**: Hiển thị ranh giới vùng ngập (Inundation Polygons) sắc nét ở zoom level $8 - 18$.
- [ ] **REQ-VIS-03**: Phân lớp độ sâu 4 màu: Xanh ($<0.5\text{m}$), Vàng ($0.5-1.5\text{m}$), Cam ($1.5-3\text{m}$), Tím ($>3\text{m}$).
- [ ] **REQ-VIS-04**: Tooltip tương tác: Hover/click điểm bất kỳ hiển thị tọa độ $[Lon, Lat]$, cao trình DEM và độ sâu ngập tức thời.
- [ ] **REQ-VIS-05**: Hiển thị trường Vector dòng chảy tinh gọn (Animated Flow Vectors) xoay theo hướng dốc thủy lực.
- [ ] **REQ-VIS-06**: Tối ưu hiệu năng WebGL đạt tốc độ khung hình ổn định $\ge 50\text{ FPS}$.

### 2. Phân hệ Dự báo Mực nước theo Giai đoạn (Timeline Stages)
- [ ] **REQ-TIM-01**: Cung cấp thanh tua thời gian trực quan (Timeline Bar) với 5 mốc: $+1\text{h}$, $+3\text{h}$, $+6\text{h}$, $+12\text{h}$, $+24\text{h}$.
- [ ] **REQ-TIM-02**: Mốc $+1\text{h}$: Mô phỏng ngập nghẽn đô thị và phản ứng xả hồ tức thời.
- [ ] **REQ-TIM-03**: Mốc $+3\text{h}$: Mô phỏng lũ dồn suối nhánh thượng nguồn (Khánh Vĩnh, Bác Ái).
- [ ] **REQ-TIM-04**: Mốc $+6\text{h}$: Mô phỏng nước đầy lòng dẫn (BĐ 1) và ngập các ngầm tràn.
- [ ] **REQ-TIM-05**: Mốc $+12\text{h}$: Mô phỏng tràn bờ hạ du Diên Khánh, Phan Rang (BĐ 2).
- [ ] **REQ-TIM-06**: Mốc $+24\text{h}$: Mô phỏng đỉnh lũ diện rộng kết hợp triều cường (BĐ 3+).
- [ ] **REQ-TIM-07**: Nút Play / Pause tự động phát diễn tiến lũ theo tốc độ $1\times, 2\times, 5\times$.
- [ ] **REQ-TIM-08**: Mini Hydrograph hiển thị đường cong lưu lượng $Q(t)$ tương ứng từng mốc.

### 3. Phân hệ Dự báo Lượng mưa & Dòng chảy (Precipitation & Runoff)
- [ ] **REQ-PRC-01**: Tích hợp module nạp lưới mưa dự báo QPF dạng GeoJSON $0.02^\circ$.
- [ ] **REQ-PRC-02**: Thể hiện trực quan lớp nhiệt lượng mưa theo 3 cấp độ (Vừa, To, Rất to).
- [ ] **REQ-PRC-03**: Tự động tính toán lưu lượng gia tăng $\Delta Q$ theo SCS-CN cho từng tiểu lưu vực.
- [ ] **REQ-PRC-04**: Cảnh báo sớm lưu lượng nước dồn về 18 hồ chứa chính.

### 4. Phân hệ Dự báo Phạm vi & Chu kỳ Biến thiên Ngập (Inundation Extent & Duration)
- [ ] **REQ-EXT-01**: Tự động tính toán tổng diện tích ngập dự kiến ($S_{\text{ngập}}$ theo $\text{km}^2$ và ha) cập nhật theo từng mốc.
- [ ] **REQ-EXT-02**: Tự động ước lượng thời điểm bắt đầu ngập ($T_{\text{start}}$) cho từng khu vực trũng.
- [ ] **REQ-EXT-03**: Tự động ước lượng thời gian nước rút hoàn toàn ($T_{\text{drain}}$) căn cứ vào chu kỳ triều.
- [ ] **REQ-EXT-04**: Chuyển đổi so sánh đối chiếu giữa kịch bản dự báo và vết lũ vệ tinh Sentinel-1 SAR.

### 5. Phân hệ Đánh giá Rủi ro Dân sinh & Tuyến Thoát nạn (Impact & Evacuation)
- [ ] **REQ-IMP-01**: Nhận diện danh sách các cụm dân cư nằm trong vùng ngập cảnh báo.
- [ ] **REQ-IMP-02**: Lọc danh sách các trường học, trạm y tế ngập $\ge 0.3\text{ m}$, phát cảnh báo đỏ.
- [ ] **REQ-IMP-03**: Phát hiện các đoạn tuyến Quốc lộ 1A, Quốc lộ 27 và đường sắt bị ngập, gắn nhãn chia cắt.
- [ ] **REQ-IMP-04**: Thống kê số hộ dân và nhân khẩu chịu ảnh hưởng trực tiếp.
- [ ] **REQ-IMP-05**: Bảng phân loại rủi ro 4 cấp độ (Thấp, Trung bình, Cao, Khẩn cấp).
- [ ] **REQ-IMP-06**: Tính năng "Tìm nơi an toàn gần nhất": Tự động tìm kiếm điểm sơ tán cao ráo ngoài vùng ngập.
- [ ] **REQ-IMP-07**: Thuật toán vẽ tuyến sơ tán an toàn (Safe Evacuation Path) tránh các cung đường ngập sâu.
- [ ] **REQ-IMP-08**: Xuất báo cáo tóm tắt tình huống khẩn cấp (Emergency SitRep) dạng PDF/Markdown.

---

## 🛠️ V. BỐ CỤC MÃ NGUỒN & KẾ HOẠCH TRIỂN KHAI

### 1. Kiến trúc Tệp Tin Mã Nguồn

```
src/
├── components/
│   ├── DynamicFloodForecastModal.tsx       # Bảng điều khiển chính Dự báo lũ theo giai đoạn
│   ├── FutureTimelineBar.tsx               # (Nâng cấp) Thanh tua thời gian 5 mốc (+1h..+24h)
│   ├── FloodHazardLayer.tsx                # (Nâng cấp) Layer hiển thị ngập động bằng HAND + DEM
│   ├── StreamflowVectorLayer.tsx           # (Mới) Layer mũi tên định hướng dòng chảy tinh gọn
│   ├── RainfallGridLayer.tsx               # (Mới) Lớp nhiệt lượng mưa QPF ô cờ
│   ├── CriticalInfrastructureAlerts.tsx    # (Mới) Danh mục trường học, bệnh viện, đường cắt
│   └── SafeHavenRoutingPanel.tsx           # (Mới) Tìm điểm sơ tán & vẽ đường an toàn
services/
│   ├── floodForecastingService.ts          # Dự báo mực nước (LSTM/XGBoost weights), thời gian rút
│   ├── spatialRiskAnalysisService.ts       # Giao thoa GIS: Dân cư, POI nguy cấp, đường giao thông
│   └── safeHavenRoutingService.ts          # Thuật toán A* tìm đường tránh ngập
public/data/
│   ├── flood_forecast_stages.json          # GeoJSON 5 mốc lũ (+1h..+24h) (< 2.8 MB)
│   ├── rainfall_forecast_grid.json         # Lưới mưa dự báo không gian
│   ├── critical_infrastructure_poi.json    # Tọa độ trường học, trạm xá, cầu tràn
│   └── evacuation_shelters_verified.json   # Danh bạ điểm sơ tán an toàn
scripts/
│   ├── generate_flood_forecast_stages.py   # Script sinh dữ liệu 5 mốc lũ từ DEM & HAND
│   └── test_all_features.ts                # (Cập nhật) Bộ test tự động kiểm thử toàn diện
```

### 2. Kế hoạch Triển khai theo 4 Sprint (4 Tuần)

```mermaid
gantt
    title LỘ TRÌNH TRIỂN KHAI TÍNH NĂNG DỰ BÁO LŨ THEO GIAI ĐOẠN (LEAN ARCHITECTURE)
    dateFormat  YYYY-MM-DD
    section Sprint 1: Dữ liệu & Thủy văn
    Pipeline sinh dữ liệu 5 mốc (+1h..+24h) bằng HAND :s1_1, 2026-11-17, 4d
    Chuẩn hóa lưới mưa QPF & Hồ chứa (JSON < 2.8MB)   :s1_2, after s1_1, 3d
    section Sprint 2: Động cơ 3D & Trực quan
    Nâng cấp TimelineBar & Thang màu 4 cấp độ        :s2_1, 2026-11-24, 3d
    Layer Mũi tên Vector dòng chảy tinh gọn (60 FPS)  :s2_2, after s2_1, 4d
    section Sprint 3: Phân tích Rủi ro & Cứu nạn
    Quét giao thoa POI hạ tầng & Đường bị chia cắt    :s3_1, 2026-12-01, 4d
    Thuật toán A* tìm nơi an toàn & Định tuyến thoát lũ:s3_2, after s3_1, 3d
    section Sprint 4: Kiểm thử & Nghiệm thu
    Kiểm thử Benchmark (<0.01ms DEM, <50ms GeoAI)     :s4_1, 2026-12-08, 3d
    Chạy toàn bộ npm run test:all (100% Pass)         :s4_2, after s4_1, 2d
    Đóng gói báo cáo SitRep & Bàn giao                :s4_3, after s4_2, 2d
```

---

## ⚡ VI. QUY CHUẨN ĐẢM BẢO CHẤT LƯỢNG (THEO AGENTS.MD)

Toàn bộ quá trình triển khai phải tuân thủ nghiêm ngặt các quy tắc kỹ thuật của dự án:
1. **Kiểm thử tự động**: Chạy `npm.cmd run test:all` phải hoàn thành với trạng thái **100% PASSED** (0 lỗi).
2. **Kiểm tra kiểu dữ liệu**: `npm.cmd run lint` đạt 0 lỗi cảnh báo.
3. **Benchmark độ trễ truy vấn DEM**: Duy trì $< 0.01\text{ ms/truy vấn}$ trên 5.000 mẫu ngẫu nhiên.
4. **Thời gian phản hồi GeoAI / Rủi ro**: Phải $< 50\text{ ms}$ cho mỗi tác vụ quét không gian.
5. **Dung lượng tệp dữ liệu**: Mọi tệp dữ liệu sinh ra trong `public/data/` không được vượt quá $3.0\text{ MB}$.

---
*Tài liệu đã được hiệu chỉnh và sẵn sàng cho giai đoạn phát triển Sprint 1.*
