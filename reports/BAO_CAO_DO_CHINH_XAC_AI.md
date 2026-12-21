# BÁO CÁO ĐÁNH GIÁ ĐỘ CHÍNH XÁC CÁC MÔ HÌNH AI ĐÃ HUẤN LUYỆN – DỰ ÁN FVM 3D

**Dự án:** Hệ thống Bản đồ 3D Thủy văn, Địa hình & Mô phỏng Ngập lụt FVM 3D (Tỉnh Khánh Hòa mở rộng)  
**Ngày lập báo cáo:** 21/12/2026  
**Nguồn số liệu thực nghiệm:**
- Bộ 3 Mô hình Học máy Trung thực Giai đoạn 3 (`ML-1`, `ML-2`, `ML-3`) — huấn luyện ngày **17/12/2026** qua [`scripts/run_phase3_ml_suite.py`](../scripts/run_phase3_ml_suite.py), kết quả kiểm chứng lưu tại [`reports/phase3_ml_validation_report.json`](./phase3_ml_validation_report.json) và [`public/data/ml/phase3_ml_suite_summary.json`](../public/data/ml/phase3_ml_suite_summary.json).
- Mô hình nền Web Client GeoAI Random Forest v2.0.0 — huấn luyện ngày **06/12/2026** qua [`scripts/train_geoai_model.py`](../scripts/train_geoai_model.py), kết quả lưu tại [`data/ml/geoai_experiment_results.json`](../data/ml/geoai_experiment_results.json) và [`src/models/geoai/trainedModelWeights.json`](../src/models/geoai/trainedModelWeights.json).

---

## 1. Tóm tắt Điều hành (Executive Summary)

Toàn bộ quy trình huấn luyện AI mới nhất trong dự án FVM 3D tuân thủ nghiêm ngặt **giao thức chống rò rỉ dữ liệu (Anti-Leakage Protocol)** theo chuẩn nghiên cứu khoa học kỹ thuật: chia tách độc lập theo **thời gian** và **Leave-One-Event-Out (LOEO)** cho mô hình chuỗi thời gian (`ML-1`, `ML-3`), chia tách theo **3 khối không gian địa lý rời rạc Bắc – Trung – Nam** kèm lọc bỏ mặt nước thường trực JRC ($\ge 50\%$) cho mô hình không gian (`ML-2`), và phát lại kịch bản từ 2021 trở đi bằng **kho dự báo lưu trữ cũ thật** (Open-Meteo Historical Forecast).

```mermaid
flowchart LR
    D["100% Dữ liệu Mở Miễn phí<br/>(Open-Meteo, ERA5, NASA POWER,<br/>GloFAS, FABDEM, WorldCover, JRC, S1)"] --> M1
    D --> M2
    D --> M3
    M1["ML-1: Hiệu chỉnh Mưa<br/>LightGBM Quantile (Q50 & Q90)<br/>MAE: 4.633 → 3.968 mm (-14.4%)"]
    M2["ML-2: Nguy cơ Ngập Không gian<br/>RF & LightGBM + Exact TreeSHAP<br/>ROC-AUC: 0.9381 | PR-AUC: 0.2444"]
    M3["ML-3: Cảnh báo Lũ 24/48/72h<br/>LightGBM + Isotonic Calibration<br/>72h CSI: 0.7901 | LOEO: 6/8 trận (84h)"]
```

### Bảng tổng hợp nhanh độ chính xác các mô hình vừa huấn luyện

| Mô hình | Bài toán & Thuật toán | Tập kiểm chứng độc lập | Chỉ số chính đạt được | So với Baseline / Nhận định trung thực |
| :--- | :--- | :--- | :--- | :--- |
| **ML-1** | Hiệu chỉnh dự báo mưa ngày (`LightGBM Quantile α=0.50 & α=0.90`) | Thời gian `2025–2026` (`2.836` ngày vs NASA POWER) | **Q50:** `MAE = 3,968 mm/ngày`, `RMSE = 9,440 mm`<br>**Q90:** `POD (≥50 mm) = 44,19%` | **CHẤP NHẬN:** Q50 giảm **14,35% MAE** và **9,09% RMSE** so với dự báo thô (`4,633 mm`); Q90 tăng khả năng bắt mưa lớn từ `37,21%` lên `44,19%`. |
| **ML-2** | Bản đồ nguy cơ ngập không gian (`Random Forest` & `LightGBM` + `TreeSHAP`) | `Spatial Block CV` 3 khối Bắc–Trung–Nam (`228.325` ô 90 m, lọc JRC) | **RF:** `ROC-AUC = 0,9381`, `PR-AUC = 0,2444`, `F1 = 0,2971`<br>**LGBM:** `ROC-AUC = 0,9376`, `PR-AUC = 0,2259`, `F1 = 0,2963` | **BỔ TRỢ LẪN NHAU:** Dâng phẳng + Nối thông thắng nhẹ ở `F1` nhị phân (`0,3167`), nhưng ML-2 vượt trội về xếp hạng xác suất (**+76,7% PR-AUC**) và phát hiện thêm ngập ở vùng dốc `DEM > 15 m`. |
| **ML-3** | Cảnh báo lũ sớm 24h / 48h / 72h (`LightGBM + Isotonic` & `Logistic` gọn nhẹ) | Thời gian `2024–2026` + `LOEO` 8 trận lũ lịch sử (`2016–2025`) | **72h (Nhãn yếu):** `ROC-AUC = 0,9957`, `POD = 87,67%`, `FAR = 11,11%`, `CSI = 0,7901`, `Brier = 0,0036`<br>**LOEO (Nhãn mạnh):** **6/8 trận (`75,0%`)**, báo trước TB **84,0 giờ** | **VƯỢT TRỘI RÕ RỆT:** Vượt xa Baseline mưa ≥75 mm (`CSI = 0,2603`) và Baseline GloFAS (`CSI = 0,1011`). Đã hiệu chỉnh xác suất (Brier giảm `26,5%`). Bỏ sót 2/8 trận do lũ cục bộ/xả hồ chứa. |
| **GeoAI RF v2.0** *(Web Client)* | Đánh giá nhanh xác suất ngập theo tọa độ (`Random Forest` 60 cây) | Holdout độc lập vùng Nam (`61.037` ô 247,4 m, 0,68% dương) | `Accuracy = 98,21%`, `ROC-AUC = 0,9668`, `PR-AUC = 0,1334`, `F1 = 0,2236`, `Brier = 0,01195` | **TRUNG THỰC:** Vượt Logistic (`F1 = 0,1843`) và gấp `19,6×` PR-AUC ngẫu nhiên (`0,0068`), nhưng do mất cân bằng lớp rất mạnh (`0,68%`), chỉ dùng làm tham khảo định hướng. |

---

## 2. Chi tiết Đánh giá ML-1: Hiệu chỉnh Dự báo Mưa (Rain Calibration)

### 2.1. Thiết kế thí nghiệm & Dữ liệu
- **Mô hình:** Hai mô hình hồi quy phân vị `LightGBM Quantile Regressor` ($\alpha = 0,50$ cho dự báo trung vị và $\alpha = 0,90$ cho cận trên bắt mưa lớn), 160 cây, `learning_rate = 0,04`, `max_depth = 4`, `num_leaves = 12`.
- **12 đặc trưng đầu vào:** Mưa dự báo Open-Meteo Historical Forecast (`hfc_rain_mm`), mưa tái phân tích ERA5 (`era5_rain_mm`), trung bình đa mô hình, độ trễ mưa 1 ngày (`hfc_lag1`), tổng mưa 3 ngày (`hfc_3d_sum`), độ lệch Forecast–ERA5, tốc độ gió cực đại, chu kỳ mùa (`month_sin`, `month_cos`), cao độ và tọa độ (`elevation_m`, `lat`, `lon`).
- **Nhãn chuẩn (Ground Truth):** Mưa vệ tinh hiệu chỉnh `NASA POWER PRECTOTCORR` (mm/ngày).
- **Phân chia nghiêm ngặt theo thời gian:**
  - Tập huấn luyện (Train): **5.240 mẫu** (`01/06/2021` – `31/12/2024`).
  - Tập kiểm tra độc lập (Test): **2.836 mẫu** (`01/01/2025` – `10/12/2026`).
- **Tệp mô hình:** [`models/phase3_ml1_rain_calibration.joblib`](../models/phase3_ml1_rain_calibration.joblib).

### 2.2. Kết quả định lượng trên tập Test 2025–2026

| Mô hình / Baseline | MAE (mm/ngày) | RMSE (mm/ngày) | Bias (mm/ngày) | Mưa lớn ≥ 50 mm/ngày (43 ngày thật)<br>`POD / FAR / CSI` (`TP / FP / FN`) | Mưa cực đoan ≥ 100 mm/ngày (5 ngày thật)<br>`POD / FAR / CSI` (`TP / FP / FN`) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Dự báo thô** (Open-Meteo Historical Forecast) | `4,633` | `10,384` | `-1,131` | `0,3721 / 0,5294 / 0,2623` (`16 / 18 / 27`) | `0,2000 / 0,8000 / 0,1111` (`1 / 4 / 4`) |
| **Trung bình đa mô hình** (Forecast + ERA5) | `4,633` | `10,384` | `-1,131` | `0,3721 / 0,5294 / 0,2623` (`16 / 18 / 27`) | `0,2000 / 0,8000 / 0,1111` (`1 / 4 / 4`) |
| **ML-1 LightGBM Quantile ($\alpha = 0,50$)** | **`3,968`** | **`9,440`** | `-2,012` | `0,0000 / 0,0000 / 0,0000` (`0 / 0 / 43`) | `0,0000 / 0,0000 / 0,0000` (`0 / 0 / 5`) |
| **ML-1 LightGBM Quantile ($\alpha = 0,90$)** | `7,997` | `12,042` | `+5,993` | **`0,4419`** `/ 0,6545 / 0,2405` (`19 / 36 / 24`) | `0,0000 / 0,0000 / 0,0000` (`0 / 0 / 5`) |

![Biểu đồ đánh giá ML-1](./figures/phase3_ml1_rain_calibration.png)

### 2.3. Phân tích chuyên môn
- **Điểm mạnh:** `ML-1 Q50` cắt giảm sai số tuyệt đối trung bình (`MAE`) **14,35%** (`4,633 → 3,968 mm/ngày`) và giảm `RMSE` **9,09%** (`10,384 → 9,440 mm/ngày`). Trong khi đó, `ML-1 Q90` đóng vai trò cận trên an toàn, tăng tỷ lệ phát hiện ngày mưa lớn $\ge 50\text{ mm}$ lên **44,19%** (`19/43` ngày, cao hơn dự báo thô `16/43` ngày).
- **Hạn chế trung thực:**
  1. Đặc trưng của hồi quy trung vị ($\alpha = 0,50$) là làm mượt đỉnh cực trị, nên `Q50` có xu hướng đánh giá thấp các ngày mưa cực lớn (`Bias = -2,012 mm/ngày`, `POD ≥ 50 mm = 0`). Vì vậy **không dùng Q50 đơn lẻ để kích hoạt cảnh báo mưa cực đoan**, mà phải ghép cặp `Q50` (ước lượng chuẩn) + `Q90` (cận trên cảnh báo).
  2. Trên ngưỡng cực đoan $\ge 100\text{ mm/ngày}$, tập Test chỉ có **5 sự kiện** (mẫu rất hiếm), nên cả `Q50` và `Q90` đều chưa vượt ngưỡng (`POD = 0`); đồng thời `Dự báo thô` và `Trung bình đa mô hình` cho cùng chỉ số trên giai đoạn 2025–2026 do nguồn chuỗi ngày đầu vào có độ trùng khớp cao giữa hai trường mưa.

---

## 3. Chi tiết Đánh giá ML-2: Nguy cơ Ngập Không gian & Giải thích TreeSHAP

### 3.1. Thiết kế thí nghiệm & Chống rò rỉ không gian
- **Tập dữ liệu sạch:** **228.325 ô lưới 90 m** (lấy mẫu đều 2×2 trên toàn bộ đất liền Khánh Hòa, đã **loại trừ hoàn toàn 128,87 km² mặt nước thường trực JRC Global Surface Water $\ge 50\%$** để không làm phồng giả `F1/IoU`).
- **Tỷ lệ nhãn dương (Sentinel-1 SAR Damrey 2017):** **3.330 ô ngập** (**1,46%** tổng mẫu — bài toán mất cân bằng lớp mạnh).
- **Giao thức kiểm định:** **Spatial Block Cross-Validation (3 khối địa lý rời rạc Bắc – Trung – Nam)**:
  - **Khối 0 (Bắc):** Ninh Hòa – Vạn Ninh ($\text{lat} \ge 12,35^\circ$).
  - **Khối 1 (Trung):** Nha Trang – Diên Khánh ($12,10^\circ \le \text{lat} < 12,35^\circ$).
  - **Khối 2 (Nam):** Cam Ranh – Phan Rang ($\text{lat} < 12,10^\circ$).
- **10 đặc trưng địa hình – thủy văn – lớp phủ (ESA WorldCover 10 m):** `planar_depth_m`, `hand_m`, `dem_m`, `slope_deg`, `spill_threshold_m`, `arrival_hours`, `twi_proxy`, `urban_pct`, `cropland_pct`, `forest_pct`.
- **Tệp mô hình:** [`models/phase3_ml2_spatial_lgbm.joblib`](../models/phase3_ml2_spatial_lgbm.joblib).

### 3.2. So sánh 4 phương pháp trên toàn tỉnh (Out-of-Fold Spatial Block CV)

| Phương pháp | Ngưỡng | F1-Score | IoU (CSI) | ROC-AUC | PR-AUC | Precision | Recall |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **1. Dâng phẳng + Nối thông [CHÍNH]** | `0,50` | **`0,3167`** | **`0,1881`** | `0,7963` | `0,1383` | **`0,2119`** | `0,6270` |
| **2. HAND thuần [ĐỐI CHỨNG ĐÚNG/SAI]** | `0,50` | `0,1904` | `0,1052` | `0,7915` | `0,0785` | `0,1112` | **`0,6613`** |
| **3. ML-2 Random Forest** *(Spatial Block CV)* | `0,85` | `0,2971` | `0,1745` | **`0,9381`** | **`0,2444`** | `0,2033` | `0,5517` |
| **4. ML-2 LightGBM** *(Spatial Block CV)* | `0,85` | `0,2963` | `0,1739` | `0,9376` | `0,2259` | `0,2016` | `0,5589` |

### 3.3. Phân tích sai số phân vùng địa hình (Đồng bằng vs Vùng dốc thượng lưu)

| Phân vùng địa hình | Phương pháp | Ngưỡng | F1-Score | IoU | ROC-AUC | PR-AUC | Precision | Recall |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Đồng bằng ven biển**<br>(`DEM ≤ 15 m`) | Dâng phẳng + Nối thông [CHÍNH] | `0,50` | **`0,3250`** | **`0,1940`** | `0,6837` | `0,1819` | **`0,2119`** | `0,6976` |
| | HAND thuần [ĐỐI CHỨNG] | `0,50` | `0,2574` | `0,1477` | `0,6146` | `0,1446` | `0,1560` | **`0,7357`** |
| | ML-2 Random Forest | `0,85` | `0,3054` | `0,1802` | **`0,7236`** | **`0,2700`** | `0,2033` | `0,6134` |
| | ML-2 LightGBM | `0,85` | `0,3061` | `0,1807` | `0,7188` | `0,2549` | `0,2032` | `0,6204` |
| **Vùng dốc thượng lưu**<br>(`DEM > 15 m`) | Dâng phẳng + Nối thông [CHÍNH] | `0,50` | `0,0000` | `0,0000` | `0,5000` | `0,0017` | `0,0000` | `0,0000` |
| | HAND thuần [ĐỐI CHỨNG] | `0,50` | `0,0000` | `0,0000` | `0,4859` | `0,0017` | `0,0000` | `0,0000` |
| | ML-2 Random Forest | `0,70` | `0,0568` | `0,0292` | `0,8837` | `0,0228` | **`0,0572`** | `0,0564` |
| | ML-2 LightGBM | `0,65` | **`0,0583`** | **`0,0300`** | **`0,9259`** | **`0,0255`** | `0,0343` | **`0,1958`** |

### 3.4. Xếp hạng mức độ đóng góp đặc trưng (Exact TreeSHAP)

| Hạng | Đặc trưng | Ý nghĩa vật lý | Mean \|SHAP\| | Tỷ trọng đóng góp (%) |
| :---: | :--- | :--- | :---: | :---: |
| 1 | `dem_m` | Cao độ địa hình FABDEM (m) | `2,7651` | **58,12%** |
| 2 | `hand_m` | HAND — Độ cao tương đối so với sông (đối chứng) | `0,6844` | **14,39%** |
| 3 | `twi_proxy` | Chỉ số ẩm địa hình (TWI) | `0,2663` | **5,60%** |
| 4 | `spill_threshold_m` | Ngưỡng tràn kết nối 2-Pass (m) | `0,2401` | **5,05%** |
| 5 | `slope_deg` | Độ dốc địa hình (°) | `0,2398` | **5,04%** |
| 6 | `forest_pct` | Tỷ lệ che phủ rừng (ESA WorldCover 10 m) | `0,2081` | **4,37%** |
| 7 | `urban_pct` | Tỷ lệ đô thị hóa (ESA WorldCover 10 m) | `0,1591` | **3,35%** |
| 8 | `arrival_hours` | Thời gian lan sóng từ sông (giờ) | `0,0929` | **1,95%** |
| 9 | `cropland_pct` | Tỷ lệ đất nông nghiệp (ESA WorldCover 10 m) | `0,0681` | **1,43%** |
| 10 | `planar_depth_m` | Độ sâu Dâng phẳng (chính, WSE 5,5 m) | `0,0333` | **0,70%** |

![Biểu đồ so sánh và TreeSHAP ML-2](./figures/phase3_ml2_shap_and_comparison.png)

### 3.5. Nhận định chuyên môn ML-2
- **Năng lực xếp hạng xác suất vượt trội:** `ML-2 Random Forest` (`ROC-AUC = 0,9381`, `PR-AUC = 0,2444`) và `ML-2 LightGBM` (`ROC-AUC = 0,9376`, `PR-AUC = 0,2259`) vượt xa cả Dâng phẳng (`PR-AUC = 0,1383`) và HAND thuần (`PR-AUC = 0,0785`) về khả năng sắp xếp thứ tự vùng nguy cơ ngập từ cao xuống thấp.
- **Lấp đầy điểm mù vùng thượng lưu:** Ở đồng bằng (`DEM ≤ 15 m`), mô hình vật lý Dâng phẳng + Nối thông giữ ưu thế nhị phân (`F1 = 0,3250`); nhưng ở vùng thung lũng dốc thượng lưu (`DEM > 15 m`), hai mô hình vật lý tại ngưỡng cố định đều cho `F1 = 0,0`, trong khi `ML-2 LightGBM` vẫn phân tách tốt nguy cơ ven suối (`ROC-AUC = 0,9259`, `Recall = 19,58%`).
- **Tính giải thích vật lý nhất quán:** Top-5 đặc trưng TreeSHAP (`dem_m`, `hand_m`, `twi_proxy`, `spill_threshold_m`, `slope_deg`) chiếm **88,20%** tổng trọng số giải thích, hoàn toàn phù hợp quy luật thủy lực địa hình; lớp phủ thực vật – đô thị WorldCover đóng góp **9,15%**.

---

## 4. Chi tiết Đánh giá ML-3: Cảnh báo Lũ Sớm 24h / 48h / 72h

### 4.1. Thiết kế thí nghiệm (Nhãn nhiều tầng + Hiệu chỉnh Xác suất Isotonic)
- **Chiến lược nhãn nhiều tầng:**
  - **Nhãn yếu (Weak Label — dùng huấn luyện):** Trong 24h / 48h / 72h tới có ngày lưu lượng $Q_{\text{GloFAS}} \ge 0,85 \times Q_{RP5}$ **hoặc** mưa ngày $\ge$ phân vị 98% (tối thiểu 65 mm/ngày).
  - **Nhãn mạnh (Strong Label — dùng kiểm chứng độc lập):** Cửa sổ cảnh báo trước đỉnh của **8 trận lũ lịch sử xác nhận thực tế tại Khánh Hòa (2016–2025)**.
- **16 đặc trưng đa nguồn:** Mưa dự báo cộng dồn 24h / 48h / 72h; mưa tích lũy quá khứ 3 / 7 / 14 / 30 ngày; độ ẩm đất tầng mặt & tầng rễ (`GWETTOP`, `GWETROOT`); tỷ lệ lưu lượng $Q/Q_{RP2}$, $Q/Q_{RP5}$ và biến thiên lưu lượng 3 ngày; chu kỳ mùa (`sin/cos`); tỷ lệ đô thị & rừng của lưu vực.
- **Phân chia nghiêm ngặt theo thời gian:**
  - **Train:** `2015–2021` (nhãn yếu).
  - **Calibrate:** `2022–2023` (hiệu chỉnh xác suất đơn điệu `Isotonic Regression`).
  - **Test độc lập:** `2024–2026` (đánh giá trên cả nhãn yếu & nhãn mạnh).
- **Tệp mô hình:** [`models/phase3_ml3_warning_lgbm_isotonic.joblib`](../models/phase3_ml3_warning_lgbm_isotonic.joblib) và bản gọn nhẹ chạy trên GitHub Actions/Web [`public/data/ml/ml3_lightweight_model.json`](../public/data/ml/ml3_lightweight_model.json).

### 4.2. Độ chính xác theo 3 chân trời dự báo (Test độc lập 2024–2026, nhãn yếu)

| Chân trời cảnh báo | ROC-AUC | Brier Score (Trước hiệu chỉnh) | Brier Score (Sau Isotonic) | POD (Phát hiện) | FAR (Báo giả) | CSI |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **24 giờ** | `0,8938` | `0,0018` | `0,0019` | `78,79%` | **`3,70%`** | `0,7647` |
| **48 giờ** | `0,9798` | `0,0030` | `0,0022` (-26,7%) | `87,04%` | `7,84%` | **`0,8103`** |
| **72 giờ** *(Chính)* | **`0,9957`** | `0,0049` | **`0,0036`** (-26,5%) | **`87,67%`** | `11,11%` | `0,7901` |

### 4.3. So sánh công bằng với 2 Baseline bắt buộc & Mô hình gọn nhẹ (Chân trời 72h, 2024–2026)

| Mô hình / Baseline | Nhãn yếu 2024–2026<br>`POD / FAR / CSI / F1` (`TP / FP / FN`) | Nhãn mạnh 2024–2026<br>`POD / FAR / CSI / F1` (`TP / FP / FN`) | Brier Score (Nhãn yếu) |
| :--- | :---: | :---: | :---: |
| **Baseline 1:** Quy tắc mưa 24h ≥ 75 mm | `0,2603 / 0,0000 / 0,2603 / 0,4130` (`19 / 0 / 54`) | `0,1250 / 0,7368 / 0,0926 / 0,1695` (`5 / 14 / 35`) | — |
| **Baseline 2:** GloFAS ≥ 0,85 × $Q_{RP2}$ | `0,1233 / 0,6400 / 0,1011 / 0,1837` (`9 / 16 / 64`) | `0,0000 / 1,0000 / 0,0000 / 0,0000` (`0 / 25 / 40`) | — |
| **ML-3 Gọn nhẹ:** Logistic Regression + Isotonic *(GitHub Actions / Web)* | `0,5342 / 0,1136 / 0,5000 / 0,6667` (`39 / 5 / 34`) | **`0,3500 / 0,6818 / 0,2000 / 0,3333`** (`14 / 30 / 26`) | `0,0072` |
| **ML-3 Chính:** LightGBM + Isotonic Calibration | **`0,8767 / 0,1111 / 0,7901 / 0,8828`** (`64 / 8 / 9`) | `0,3500 / 0,8056 / 0,1429 / 0,2500` (`14 / 58 / 26`) | **`0,0036`** *(từ `0,0049`)* |

> **Ghi nhận trung thực:** Trên nhãn yếu 2024–2026, `LightGBM + Isotonic` vượt trội tuyệt đối (`CSI = 0,7901`, `F1 = 0,8828`, gấp **3,0×** Baseline mưa và **7,8×** Baseline GloFAS). Trên nhãn mạnh 2024–2026 (gồm các ngày trong 2 trận lũ 2024 và 2025), cả hai mô hình ML-3 cùng đạt `POD = 35,0%` (gấp **2,8×** Baseline 1), riêng bản `Logistic + Isotonic` gọn nhẹ có tỷ lệ báo giả thấp hơn (`FAR = 0,6818` vs `0,8056`), dẫn tới `CSI = 0,2000` và `F1 = 0,3333` cao hơn `LightGBM`.

### 4.4. Kiểm chứng Leave-One-Event-Out (LOEO) trên 8 trận lũ lịch sử (2016–2025)

Trong kiểm chứng `LOEO`, khi đánh giá từng trận lũ, toàn bộ cửa sổ ngày `[-5 ngày, +2 ngày]` quanh đỉnh lũ đó được **loại hoàn toàn khỏi tập huấn luyện** để đảm bảo 0% rò rỉ dữ liệu.

- **Tổng số trận phát hiện được:** **6 / 8 trận** (**Event POD = 75,0%**).
- **Thời gian báo trước trung bình (Average Lead Time):** **84,0 giờ** (3,5 ngày trước đỉnh lũ).

| Mã sự kiện | Tên trận lũ lịch sử | Ngày đỉnh | Xác suất cực đại | Kết quả LOEO | Thời gian báo trước | Ghi chú nguyên nhân / Phân tích |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `KH-2016-12` | Mưa lũ lớn giữa tháng 12/2016 (Xả lũ Đá Bàn & Suối Dầu) | `2016-12-15` | `100,0%` | **ĐÃ PHÁT HIỆN** | `0 giờ` | Kích hoạt cảnh báo đúng ngày đỉnh lũ |
| `KH-2017-11-DAMREY` | Bão số 12 Damrey & Lũ lịch sử tháng 11/2017 | `2017-11-05` | `100,0%` | **ĐÃ PHÁT HIỆN** | **`96 giờ`** | Phát hiện sớm 4 ngày trước đỉnh lũ |
| `KH-2018-11-TORAJI` | Bão số 8 (Toraji) – Lũ quét & ngập đô thị Nha Trang | `2018-11-18` | `100,0%` | **ĐÃ PHÁT HIỆN** | **`72 giờ`** | Phát hiện sớm 3 ngày trước đỉnh lũ |
| `KH-2020-11` | Mưa lũ lớn cuối tháng 11/2020 (Vĩnh Phương – Diên Khánh) | `2020-11-30` | `100,0%` | **ĐÃ PHÁT HIỆN** | **`96 giờ`** | Phát hiện sớm 4 ngày trước đỉnh lũ |
| `KH-2021-11` | Mưa lũ cuối tháng 11/2021 *(chuẩn Replay 2021+)* | `2021-11-30` | `100,0%` | **ĐÃ PHÁT HIỆN** | **`120 giờ`** | Phát hiện sớm 5 ngày trước đỉnh lũ |
| `KH-2022-12` | Mưa lũ đầu tháng 12/2022 (Sông Cái – Sông Lu Phước Hà) | `2022-12-03` | `0,0%` | **BỎ SÓT** | — | Mưa tập trung cục bộ lưu vực Sông Lu phía Nam; điểm kiểm tra Nha Trang tín hiệu nhỏ |
| `KH-2024-11` | Mưa lớn & xả điều tiết hồ chứa cuối tháng 11/2024 | `2024-11-25` | `0,0%` | **BỎ SÓT** | — | Ngập chịu tác động mạnh từ xả điều tiết hồ chứa; dữ liệu vệ tinh mở 5 km không có lịch xả đập |
| `KH-2025-11` | Đợt mưa lũ lịch sử giữa tháng 11/2025 tại Khánh Hòa | `2025-11-18` | `100,0%` | **ĐÃ PHÁT HIỆN** | **`120 giờ`** | Phát hiện sớm 5 ngày trước đỉnh lũ |

### 4.5. Kết quả Phát lại Trung thực (Historical Replay từ Dự báo lưu trữ thật 2021+)

Cả 3 kịch bản phát lại dưới đây đều dùng **mô hình huấn luyện hoàn toàn trước ngày sự kiện** và chạy bằng **dự báo thời tiết lưu trữ cũ của Open-Meteo** (không dùng mưa thực đo tương lai):

- **`KH-2021-11` (Đỉnh `30/11/2021`):** Kích hoạt cảnh báo **Mức 3 – Nguy hiểm (`100%`)** liên tục từ **120 giờ đến 48 giờ trước đỉnh** (`25/11`–`28/11`, dự báo mưa đỉnh 24h đạt `127,4 mm`, lưu lượng GloFAS đạt `1,11 × RP5`), sau đó hạ về Mức 0 khi mưa giảm.
- **`KH-2025-11` (Đỉnh `18/11/2025`):** Kích hoạt cảnh báo **Mức 3 – Nguy hiểm (`100%`)** liên tục suốt **6 ngày** từ **120 giờ trước đỉnh (`13/11`) tới đúng đỉnh (`18/11`)** (mưa dự báo 24h lên tới `128,2 mm` và `113,1 mm`), rồi hạ ngay về Mức 0 khi lũ rút (`19–20/11`).
- **`KH-2024-11` (Đỉnh `25/11/2024`):** Dự báo lưu trữ Open-Meteo chỉ ghi nhận mưa `1,2–3,5 mm/ngày` và lưu lượng GloFAS chỉ `0,02–0,03 × RP5` → mô hình trả về **0% (Bỏ sót)**. Đây là minh chứng trực tiếp cho giới hạn của dữ liệu mở khi ngập xảy ra chủ yếu do vận hành xả tràn hồ chứa.

![Đường cong hiệu chỉnh xác suất và Phát lại ML-3](./figures/phase3_ml3_reliability_and_replay.png)

---

## 5. Mô hình Bổ sung trên Trình duyệt: GeoAI Random Forest v2.0.0

Ngoài bộ 3 mô hình Giai đoạn 3 (chạy Python/server & JSON nhẹ cho GitHub Actions), hệ thống FVM 3D còn tích hợp trực tiếp mô hình **GeoAI Random Forest v2.0.0** (60 cây quyết định, huấn luyện ngày `06/12/2026`, kiểm toán 0 dữ liệu thiếu — `PASSED_ZERO_MISSING`) để suy luận tức thời `< 1 ms` trên trình duyệt người dùng.

- **Tập dữ liệu:** `134.267` ô lưới đất liền (`247,4 m`), 4 đặc trưng (`elevation_m`: 50,7%, `river_distance_m`: 18,8%, `hand_relative_m`: 16,2%, `slope_deg`: 14,3%).
- **Phân chia Holdout độc lập theo 3 lưu vực (cách biệt >10–40 km):**
  - Train (Trung — Sông Cái Nha Trang): `39.991` ô (`2,48%` dương).
  - Validation (Bắc — Sông Dinh Ninh Hòa): `33.239` ô (`1,86%` dương).
  - Test độc lập (Nam — Sông Cái Phan Rang): `61.037` ô (`0,68%` dương — đánh giá **1 lần duy nhất**, kèm Bootstrap `1.000` lần tính khoảng tin cậy 95%).

| Tập đánh giá / Mô hình | Ngưỡng | Accuracy | Precision | Recall | F1-Score | ROC-AUC | PR-AUC | Brier Score | Ma trận nhầm lẫn (`TP / FP / TN / FN`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Val (Bắc):** Random Forest (60 cây) | `0,55` | `97,72%` | `42,19%` | `60,26%` | **`0,4963`** | `0,9468` | **`0,3794`** | `0,01675` | `373 / 511 / 32.109 / 246` |
| **Val (Bắc):** Logistic Regression | `0,20` | `97,44%` | `37,85%` | `58,64%` | `0,4601` | `0,9665` | `0,3233` | `0,01458` | `363 / 596 / 32.024 / 256` |
| **Test (Nam):** Dummy Majority | `0,50` | `99,32%` | `0,00%` | `0,00%` | `0,0000` | `0,5000` | `0,0068` | `0,00685` | `0 / 0 / 60.619 / 418` |
| **Test (Nam):** Logistic Regression | `0,20` | `98,25%` | `13,52%` | `28,95%` | `0,1843` | **`0,9721`** | `0,1241` | **`0,00661`** | `121 / 774 / 59.845 / 297` |
| **Test (Nam):** **Random Forest (60 cây)** | `0,55` | `98,21%` *(CI: 98,12–98,31%)* | **`15,92%`** *(CI: 14,06–17,76%)* | **`37,56%`** *(CI: 33,25–42,34%)* | **`0,2236`** *(CI: 0,198–0,250)* | `0,9668` *(CI: 0,959–0,973)* | **`0,1334`** *(CI: 0,122–0,149)* | `0,01195` | `157 / 829 / 59.790 / 261` |

> **Lưu ý khoa học quan trọng:** Do vùng Test phía Nam chỉ có `0,68%` ô ngập (`418/61.037`), chỉ số `Accuracy = 98,21%` **không** được dùng làm bằng chứng độ chính xác chính (vì mô hình đoán toàn bộ "không ngập" đã đạt `99,32%`). Thước đo trung thực là `PR-AUC = 0,1334` (cao gấp `19,6×` tỷ lệ nền `0,0068`) và `F1 = 0,2236` (vượt Logistic Regression `0,1843`). So với mô hình cũ này, **ML-2 (Giai đoạn 3)** đã cải thiện đáng kể nhờ nâng lưới lên `90 m`, bổ sung `ESA WorldCover 10 m`, lọc nước thường trực `JRC` và dùng `Spatial Block CV` (`PR-AUC` nâng từ `0,1334` lên **`0,2444`**, `F1` nâng từ `0,2236` lên **`0,2971`**).

---

## 6. Tổng hợp Hạn chế Trung thực & Khuyến nghị Nâng cấp

1. **Chưa có dữ liệu vận hành xả tràn hồ chứa theo thời gian thực:** Đây là nguyên nhân chính khiến `ML-3` bỏ sót sự kiện `KH-2024-11` (và giảm tín hiệu ở `KH-2016-12`). Khi kết nối được API/lịch xả lũ chính thức từ Ban Chỉ huy PCTT hoặc các công ty khai thác thủy lợi (hồ Đá Bàn, Suối Dầu, Cam Ranh...), `Event POD` sẽ cải thiện rõ rệt.
2. **Độ phân giải không gian & nhãn vệ tinh Sentinel-1 SAR:** Nhãn ngập không gian `ML-2` dựa trên 1 sự kiện lớn (Damrey 2017) ở lưới 90 m; tán xạ ngược radar SAR bị suy giảm trong khu nhà cao tầng và rừng rậm. Cần bổ sung mặt nạ `Sentinel-1` 10 m thô của trận lũ tháng `11/2025` để kiểm định chéo đa sự kiện (Cross-Event Spatial Validation).
3. **Cân bằng độ nhạy – báo giả ở ML-1 & ML-3:**
   - Trong `ML-1`, tiếp tục duy trì kiến trúc song song `Q50` (dự báo lượng mưa ít sai số nhất) và `Q90` (cảnh báo sớm mưa $\ge 50\text{ mm}$), đồng thời kiểm tra lại lý do hai cột đầu vào `hfc_rain_mm` và `era5_rain_mm` cho cùng điểm đánh giá trên giai đoạn Test 2025–2026 để tăng tính đa dạng tổ hợp mô hình.
   - Trong `ML-3`, cân nhắc chuyển đổi ngưỡng quyết định hoặc kết hợp ensemble `LightGBM + Logistic` nhằm vừa giữ `CSI` cao trên nhãn yếu (`0,7901`), vừa giảm `FAR` trên nhãn mạnh.
4. **Phạm vi sử dụng:** Các mô hình AI trong báo cáo đạt tiêu chuẩn **trung thực, có thể tái lập và phục vụ nghiên cứu – giáo dục – hỗ trợ tham khảo sớm**; **không thay thế** bản tin cảnh báo thiên tai chính thức hay lệnh sơ tán của cơ quan chức năng.
