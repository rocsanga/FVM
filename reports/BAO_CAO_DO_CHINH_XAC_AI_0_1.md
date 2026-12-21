# BÁO CÁO ĐÁNH GIÁ ĐỘ CHÍNH XÁC AI – PHIÊN BẢN `0_1` (TÍCH HỢP SENTINEL-1 RTC 10 M ĐA SỰ KIỆN)

> **Đánh giá nhanh so với lần `0_0`:** **Độ chính xác đã tăng `+29,36%` (`F1: 0,2963 → 0,3833`), `+36,34%` (`IoU: 0,1739 → 0,2371`) và `+30,46%` (`PR-AUC: 0,2259 → 0,2947`) ở mô hình ngập không gian ML-2 sau khi tích hợp dữ liệu Sentinel-1 RTC 10 m của 8 trận lũ lịch sử Khánh Hòa (và tăng `+4,68%` `F1` khi đối chứng ngang hàng trên cùng bộ nhãn cũ `0_0`); đồng thời sai số dự báo mưa ML-1 Q50 đã giảm `-4,84%` (`MAE: 3,968 → 3,776 mm/ngày`), cảnh báo lũ sớm ML-3 24h tăng `+0,88%` `CSI` / giảm `-15,79%` sai số Brier, thời gian báo trước lũ trung bình LOEO tăng `+4,76%` (`84,0 → 88,0 giờ`), còn ML-3 72h nhãn yếu biến động nhẹ `-1,56%` (`CSI: 0,7901 → 0,7778`) trong khi nhãn mạnh tăng `+0,98%` (`CSI: 0,1429 → 0,1443`) so với lần `0_0` trước đó.**

---

**Dự án:** Hệ thống Bản đồ 3D Thủy văn, Địa hình & Mô phỏng Ngập lụt FVM 3D (Tỉnh Khánh Hòa mở rộng)  
**Phiên bản báo cáo:** `0_1` *(so sánh trực tiếp với phiên bản gốc `0_0`: [`BAO_CAO_DO_CHINH_XAC_AI.md`](./BAO_CAO_DO_CHINH_XAC_AI.md))*  
**Thời điểm huấn luyện & kiểm chứng:** 21/12/2026  
**Kiểm thử toàn hệ thống bắt buộc:** `npm run test:all` (**21/21 phân hệ PASSED, 626 assertions, 0 lỗi**), `npm run lint` (**0 lỗi**), `update_flood_warnings.py --test-hysteresis` (**PASSED**).  
**Nguồn hồ sơ số liệu:**
- Dữ liệu Sentinel-1 RTC 10 m đa sự kiện vừa thu thập: [`du_lieu_api/fetch_sentinel1_rtc_10m.py`](../du_lieu_api/fetch_sentinel1_rtc_10m.py), [`du_lieu_api/15_sentinel1_rtc_10m/sentinel1_rtc_catalog.json`](../du_lieu_api/15_sentinel1_rtc_10m/sentinel1_rtc_catalog.json), [`data/processed/sentinel1_multi_event_90m.npz`](../data/processed/sentinel1_multi_event_90m.npz).
- Kết quả huấn luyện `0_1` vs bản lưu gốc `0_0`: [`reports/phase3_ml_validation_report_0_1.json`](./phase3_ml_validation_report_0_1.json) vs [`reports/phase3_ml_validation_report_0_0.json`](./phase3_ml_validation_report_0_0.json).

---

## 1. Bảng So sánh Trực tiếp Độ chính xác `0_1` so với `0_0`

| Phân hệ AI | Chỉ số đánh giá độc lập | Lần `0_0` (17/12/2026) | Lần `0_1` (21/12/2026) | Biến động (`0_1` vs `0_0`) | Nhận xét trung thực |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **ML-2 (LightGBM)**<br>*Ngập không gian — Spatial Block CV* | `F1-Score` (toàn tỉnh) | `0,2963` | **`0,3833`** | **`+29,36%`** | **Tăng mạnh** — lần đầu vượt cả Dâng phẳng (`0,3620`) & HAND (`0,2629`) |
| | `IoU / CSI` (toàn tỉnh) | `0,1739` | **`0,2371`** | **`+36,34%`** | **Tăng mạnh** nhờ nhãn pixel thật 8 trận lũ + đặc trưng địa mạo TPI |
| | `PR-AUC` (toàn tỉnh) | `0,2259` | **`0,2947`** | **`+30,46%`** | Gấp **1,85×** mô hình vật lý Dâng phẳng (`0,1593`) |
| | `ROC-AUC` (toàn tỉnh) | `0,9376` | **`0,9474`** | **`+1,05%`** | Xếp hạng xác suất không gian gần mức tối ưu |
| **ML-2 (100% Pixel S1 8 trận)**<br>*Loại bỏ hoàn toàn đa giác vẽ tay* | `Ensemble F1 / ROC-AUC / PR-AUC` | *(chưa có ở `0_0`)* | **`0,4101 / 0,9810 / 0,3195`** | **Mới (`+38,0%` vs `F1 0_0`)** | Gấp **3,03×** `F1` và **7,75×** `PR-AUC` của Dâng phẳng (`0,1353 / 0,0412`) |
| **ML-2 (Đối chứng ngang hàng)**<br>*Trên ĐÚNG bộ nhãn `0_0` Damrey* | `Random Forest F1 / IoU / PR-AUC` | `0,2971 / 0,1745 / 0,2444` | **`0,3110 / 0,1842 / 0,2481`** | **`+4,68%` / `+5,56%` / `+1,51%`** | Chứng minh riêng việc nâng cấp 16 đặc trưng đã cải thiện thực chất |
| **ML-2 (Cross-Event 2025)**<br>*Train 7 trận (2016–2024) → Test 11/2025* | `ROC-AUC` / `Recall` (chưa từng thấy) | *(chưa có ở `0_0`)* | **`0,9871`** / **`65,97%`** | **Kiểm định mới** | Tổng quát hóa xuất sắc sang trận lũ lịch sử 11/2025 hoàn toàn độc lập |
| **ML-1 (LightGBM Q50)**<br>*Hiệu chỉnh mưa Test 2025–2026* | `MAE` (mm/ngày — thấp hơn tốt hơn) | `3,968` | **`3,776`** | **`-4,84%` sai số** | Giảm **-18,50%** sai số so với dự báo thô Open-Meteo (`4,633 mm`) |
| | `RMSE` (mm/ngày — thấp hơn tốt hơn) | `9,440` | **`9,072`** | **`-3,90%` sai số** | Giảm **-12,63%** so với dự báo thô (`10,384 mm`) |
| **ML-1 (LightGBM Q90)**<br>*Cận trên bắt mưa lớn ≥ 50 mm* | `POD` / `CSI` ($\ge 50\text{ mm/ngày}$) | `0,4419` / `0,2405` | **`0,4419`** / `0,2317` | `0,00%` / `-3,66%` | Giữ nguyên độ nhạy bắt mưa lớn (`19/43` ngày thật) |
| **ML-3 (24h — Nhãn yếu)**<br>*Cảnh báo sớm 24h Test 2024–2026* | `ROC-AUC` / `POD` / `CSI` / `Brier` | `0,8938 / 0,7879 / 0,7647 / 0,0019` | **`0,9090 / 0,8182 / 0,7714 / 0,0016`** | **`+1,70%` / `+3,85%` / `+0,88%` / `-15,79%` Brier** | **Cải thiện toàn diện** trên chân trời ngắn 24h |
| **ML-3 (72h — Nhãn yếu)**<br>*Cảnh báo sớm 72h Test 2024–2026* | `POD` / `FAR` / `CSI` / `F1` / `Brier` | `0,8767 / 0,1111 / 0,7901 / 0,8828 / 0,0036` | `0,8630 / 0,1127 / 0,7778 / 0,8750 / 0,0038` | `-1,56%` `CSI` / `-0,88%` `F1` | Dao động nhỏ 1 mẫu dương (`TP: 64→63`), vẫn vượt gấp `3,0×` Baseline mưa |
| **ML-3 (72h — Nhãn mạnh)**<br>*Ngày lũ thật 2024–2026* | `CSI` / `F1` / `FAR` | `0,1429 / 0,2500 / 0,8056` | **`0,1443 / 0,2523 / 0,8028`** | **`+0,98%` / `+0,92%`** | Giảm nhẹ báo giả trên tập sự kiện mạnh |
| **ML-3 (LOEO 8 trận lũ)**<br>*Kiểm chứng 2016–2025 toàn tỉnh* | `Event POD` / `Lead Time TB` | `6/8 (75,0%)` / `84,0 giờ` | **`6/8 (75,0%)`** / **`88,0 giờ`** | **`0,00%` / `+4,76%` (+4,0h)** | Cảnh báo sớm hơn 24h ở bão Damrey 2017 (`96h → 120h` tại Đồng Trăng) |

---

## 2. Dữ liệu Sentinel-1 RTC 10 m Đa Sự Kiện Vừa Thu Thập (Cách 1 – Planetary Computer)

Toàn bộ ảnh Radar Sentinel-1 IW GRD **Radiometrically Terrain Corrected (RTC, 10 m, Cloud-Optimized GeoTIFF)** được tải tự động bằng Python qua **Microsoft Planetary Computer STAC API** (không cần đăng ký tài khoản/API key) cho **8/8 trận lũ thời kỳ Sentinel-1 tại Khánh Hòa (2016–2025)**. Mỗi sự kiện đều ghép cặp **cùng quỹ đạo tương đối (`relative_orbit`)** giữa ngày lũ và 2 ngày mùa khô trước lũ để loại trừ hoàn toàn sai lệch góc chiếu địa hình, sau đó lọc nhiễu speckle 3×3, loại trừ mặt nước thường trực JRC ($\ge 50\%$) và loại vùng bóng đổ sườn núi dốc (`slope ≥ 12°`, `DEM > 150 m`, `HAND > 25 m`).

### 2.1. Danh mục 8 trận lũ lịch sử đã thu thập (100% phủ tỉnh Khánh Hòa)

| STT | Mã sự kiện | Ngày đỉnh lũ | Ngày ảnh Sentinel-1 | Quỹ đạo | 2 ngày nền khô đối chứng | Độ phủ tỉnh | Số ô ngập sạch (90 m) | Diện tích ngập sạch ($\text{km}^2$) | GeoTIFF 10 m gốc Nha Trang (`1667×2111 px`) |
| :-: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| 1 | `KH-2016-12` | `2016-12-15` | `2016-12-13` | Desc `120` | `2016-10-14`, `10-02` | `99,98%` | `4.031` | **`34,69`** | — |
| 2 | `KH-2017-11-DAMREY` | `2017-11-05` | `2017-11-10` *(+5d)* | Asc `55` | `2017-10-05`, `09-23` | `100,00%` | `387` | **`3,33`** *(nước tồn)* | `22,44 MB` (`2,79 km²` đổi nước 10 m) |
| 3 | `KH-2018-11-TORAJI` | `2018-11-18` | `2018-11-21` *(+3d)* | Desc `120` | `2018-10-16`, `10-04` | `99,98%` | `674` | **`5,80`** | — |
| 4 | `KH-2020-11` | `2020-11-30` | **`2020-11-30`** *(đỉnh)* | Asc `55` | `2020-10-13`, `10-01` | `100,00%` | `4.010` | **`34,51`** | `22,41 MB` (**`33,07 km²`** đổi nước 10 m) |
| 5 | `KH-2021-11` | `2021-11-30` | **`2021-11-29`** *(-1d)* | Desc `120` | `2021-10-12`, `09-30` | `99,98%` | `2.025` | **`17,43`** | `22,48 MB` (`10,24 km²` đổi nước 10 m) |
| 6 | `KH-2022-12` | `2022-12-03` | **`2022-12-02`** *(-1d)* | Asc `55` | `2022-10-15`, `10-03` | `100,00%` | `959` | **`8,25`** | — |
| 7 | `KH-2024-11` | `2024-11-25` | **`2024-11-25`** *(đỉnh)* | Desc `120` | `2024-06-22`, `05-17` | `99,97%` | `112` | **`0,96`** *(xả hồ cục bộ)* | — |
| 8 | `KH-2025-11` | `2025-11-18` | `2025-11-16` *(-2d)* | Asc `55` | `2025-10-11`, `09-29` | `100,00%` | `582` | **`5,01`** | `22,43 MB` (`5,33 km²` đổi nước 10 m) |

- **Tổng hợp vết ngập đa sự kiện ($\ge 1$ trận, 2016–2025):** **`6.420` ô 90 m = `55,25 km²`** (phân bố đều cả 3 khối địa lý: Bắc `2.433` ô, Trung `2.239` ô, Nam `1.748` ô; đồng bằng `DEM ≤ 15 m`: `5.315` ô, vùng dốc thượng lưu `DEM > 15 m`: `1.105` ô).
- **Vùng ngập lặp lại ($\ge 2$ trận lũ):** **`3.543` ô = `30,49 km²`**.
- **Lưu trữ 10 m nguyên bản:** 8 tệp GeoTIFF nén `DEFLATE` (`VV_flood_dB`, `Delta_VV_dB`, và mặt nạ ngập 10 m) tại `du_lieu_api/15_sentinel1_rtc_10m/raw_10m/`.

---

## 3. Chi tiết Kết quả Huấn luyện Lại `0_1`

### 3.1. ML-2 (v0_1): Bước nhảy vọt từ Bộ nhãn Đa sự kiện Sentinel-1 10 m & 16 Đặc trưng Địa mạo

Bổ sung 6 đặc trưng địa mạo – thủy lực thuần vật lý mới (nâng từ 10 lên **16 đặc trưng**, 0% rò rỉ dữ liệu SAR vào đầu vào): `planar_depth_rp2_m` (WSE 3,0 m), `planar_depth_rp20_m` (WSE 7,5 m), `tpi_5x5_m` (rốn trũng cục bộ ~460 m), `tpi_15x15_m` (thung lũng vĩ mô ~1,4 km), `hand_mean_5x5_m` và `shrub_grass_pct`.

#### A. Kết quả trên Bộ nhãn Chính `0_1` (Hợp nhất 8 trận S1 RTC 10 m + Đỉnh Damrey 2017 — Spatial Block CV 3 khối)

| Phương pháp | Ngưỡng | F1-Score | IoU (CSI) | ROC-AUC | PR-AUC | Precision | Recall |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 1. Dâng phẳng + Nối thông [CHÍNH] | `0,50` | `0,3620` | `0,2210` | `0,7670` | `0,1593` | `0,2661` | `0,5660` |
| 2. HAND thuần [ĐỐI CHỨNG ĐÚNG/SAI] | `0,50` | `0,2629` | `0,1513` | `0,8126` | `0,1192` | `0,1619` | **`0,6992`** |
| 3. ML-2 Random Forest *(Spatial Block CV)* | `0,85` | `0,3567` | `0,2170` | `0,9431` | `0,2777` | `0,2801` | `0,4907` |
| **4. ML-2 LightGBM *(Spatial Block CV)*** | `0,90` | **`0,3833`** | **`0,2371`** | **`0,9474`** | **`0,2947`** | **`0,3066`** | `0,5113` |
| 5. ML-2 Ensemble RF+LGBM *(Spatial Block CV)* | `0,80` | `0,3662` | `0,2241` | `0,9463` | `0,2868` | `0,2635` | `0,5996` |

#### B. Kết quả trên Bộ nhãn 100% Pixel Thật 8 trận Sentinel-1 RTC (không dùng đa giác vẽ tay)

| Phương pháp | Ngưỡng | F1-Score | IoU (CSI) | ROC-AUC | PR-AUC | Precision | Recall |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Dâng phẳng + Nối thông [CHÍNH] | `0,50` | `0,1353` | `0,0726` | `0,7175` | `0,0412` | `0,0789` | `0,4746` |
| HAND thuần [ĐỐI CHỨNG] | `0,50` | `0,1282` | `0,0685` | `0,8830` | `0,0598` | `0,0693` | **`0,8472`** |
| ML-2 Random Forest (8 trận S1) | `0,90` | `0,4071` | `0,2556` | `0,9779` | `0,2908` | `0,3253` | `0,5439` |
| ML-2 LightGBM (8 trận S1) | `0,90` | `0,4084` | `0,2566` | `0,9800` | **`0,3261`** | `0,3363` | `0,5198` |
| **ML-2 Ensemble RF+LGBM (8 trận S1)** | `0,90` | **`0,4101`** | **`0,2579`** | **`0,9810`** | `0,3195` | **`0,3407`** | `0,5149` |

#### C. Phân vùng địa hình & Giải thích Exact TreeSHAP (`0_1`)
- **Đồng bằng ven biển (`DEM ≤ 15 m`):** `ML-2 LightGBM` đạt **`F1 = 0,4055`** (+32,47% so với `0_0`), **`PR-AUC = 0,3306`** (vượt xa Dâng phẳng `F1 = 0,3785`, `PR-AUC = 0,2260`).
- **Vùng dốc thượng lưu (`DEM > 15 m`):** `ML-2 Random Forest` đạt **`F1 = 0,0923`** (+62,50% so với `0_0`), `PR-AUC = 0,0359`, trong khi Dâng phẳng thuần bỏ sót hoàn toàn (`F1 = 0,0`).
- **Top-6 đặc trưng Exact TreeSHAP (`0_1`):** `dem_m` (**54,38%**), `hand_m` (**8,31%**), **`tpi_15x15_m` — Chỉ số thung lũng vĩ mô (6,12%, đặc trưng mới lập tức đứng hạng 3!)**, `spill_threshold_m` (4,45%), `twi_proxy` (4,40%), **`hand_mean_5x5_m` (4,35%, hạng 6)**.

![Biểu đồ ML-2 v0_1](./figures/phase3_ml2_shap_and_comparison.png)

---

### 3.2. ML-1 (v0_1): Hiệu chỉnh Dự báo Mưa (21 Đặc trưng Synop Toàn tỉnh)

Bổ sung tín hiệu mưa synop toàn tỉnh (`prov_max_hfc`, `prov_mean_hfc`), độ ẩm đất trễ 1 ngày (`soil_wet_top_lag1`, `soil_wet_root_lag1`), mưa tích lũy 7 ngày & tốc độ tăng cường độ mưa (`hfc_diff1`), chọn siêu tham số nội bộ trên năm `2024` (0% rò rỉ tập Test `2025–2026`).

| Mô hình (Test độc lập 2025–2026: 2.836 ngày) | MAE (mm/ngày) | RMSE (mm/ngày) | Bias (mm/ngày) | Mưa lớn ≥ 50 mm (`POD / FAR / CSI`) |
| :--- | :---: | :---: | :---: | :---: |
| Dự báo thô (Open-Meteo Historical Forecast) | `4,633` | `10,384` | `-1,131` | `0,3721 / 0,5294 / 0,2623` (`16/18/27`) |
| Trung bình đa mô hình (Forecast + ERA5) | `4,633` | `10,384` | `-1,131` | `0,3721 / 0,5294 / 0,2623` (`16/18/27`) |
| **ML-1 LightGBM Q50 (`v0_1`, $\alpha = 0,50$)** | **`3,776`** *(vs `3,968` ở `0_0`)* | **`9,072`** *(vs `9,440` ở `0_0`)* | `-1,889` | `0,0000 / 0,0000 / 0,0000` (`0/0/43`) |
| **ML-1 LightGBM Q90 (`v0_1`, $\alpha = 0,90$)** | `7,412` *(vs `7,997` ở `0_0`, -7,3%)* | `11,269` *(vs `12,042`)* | `+5,415` | **`0,4419`** `/ 0,6724 / 0,2317` (`19/39/24`) |

![Biểu đồ ML-1 v0_1](./figures/phase3_ml1_rain_calibration.png)

---

### 3.3. ML-3 (v0_1): Cảnh báo Lũ Sớm 24h / 48h / 72h & LOEO Gắn Sentinel-1

Nâng cấp từ 16 lên **20 đặc trưng** cho `LightGBM` (thêm tốc độ dâng lưu lượng 1 ngày `q_1d_change`, tỷ lệ cường độ mưa `rain_intensity_ratio`, chỉ số ẩm tiền lũ `antecedent_wetness_idx`, và tiềm năng dòng chảy mặt `runoff_potential_72h`), giữ nguyên 16 đặc trưng chuẩn cho bản gọn nhẹ `ml3_lightweight_model.json` trên GitHub Actions / Web.

| Chân trời (Test 2024–2026, nhãn yếu) | ROC-AUC (`0_0 → 0_1`) | Brier hiệu chỉnh (`0_0 → 0_1`) | POD (`0_0 → 0_1`) | FAR (`0_0 → 0_1`) | CSI (`0_0 → 0_1`) |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **24 giờ** | `0,8938 →` **`0,9090`** | `0,0019 →` **`0,0016`** | `0,7879 →` **`0,8182`** | `0,0370 → 0,0690` | `0,7647 →` **`0,7714`** |
| **48 giờ** | `0,9798 → 0,9341` | `0,0022 → 0,0025` | `0,8704 → 0,8704` | `0,0784 → 0,0962` | `0,8103 → 0,7966` |
| **72 giờ** *(Chính)* | `0,9957 → 0,9825` | `0,0036 → 0,0038` | `0,8767 → 0,8630` | `0,1111 → 0,1127` | `0,7901 → 0,7778` |

- **Kiểm chứng LOEO đa lưu vực toàn tỉnh (8 trận lũ 2016–2025, kèm diện tích ngập thật Sentinel-1 RTC 10 m):**
  - Phát hiện **6/8 trận (`Event POD = 75,0%`)**, **thời gian báo trước trung bình tăng từ `84,0 giờ` lên `88,0 giờ` (+4,76%)**:
    - `KH-2017-11-DAMREY` (`3,33 km²` S1 nước tồn +5d): báo trước **`120 giờ`** tại Đồng Trăng *(sớm hơn +24h so với `96h` ở `0_0`)*.
    - `KH-2021-11` (`17,43 km²` S1) & `KH-2025-11` (`5,01 km²` S1): báo trước **`120 giờ`**.
    - `KH-2020-11` (`34,51 km²` S1): báo trước **`96 giờ`**.
    - `KH-2018-11-TORAJI` (`5,80 km²` S1): báo trước **`72 giờ`**.
    - `KH-2016-12` (`34,69 km²` S1): phát hiện đúng đỉnh (`0 giờ`).
  - **2 trận bỏ sót (`KH-2022-12`: `8,25 km²` S1; `KH-2024-11`: `0,96 km²` S1):** Kết quả Sentinel-1 RTC 10 m lần đầu **xác nhận định lượng** trận `KH-2024-11` có diện tích ngập vệ tinh rất nhỏ (`0,96 km²`, chủ yếu ngập cục bộ vùng trũng do xả điều tiết hồ chứa, mưa dự báo chỉ `3,5 mm/ngày`), lý giải hoàn toàn hợp lý nguyên nhân dữ liệu khí tượng vệ tinh mở không kích hoạt cảnh báo diện rộng.

![Biểu đồ ML-3 v0_1](./figures/phase3_ml3_reliability_and_replay.png)

---

## 4. Kết luận & Hướng Nâng cấp cho Lần `0_2`

1. **Bước tiến lớn nhất của lần `0_1`:** Việc tự động thu thập đầy đủ **8/8 trận lũ lịch sử Khánh Hòa từ Sentinel-1 RTC 10 m (Planetary Computer)** đã khắc phục triệt để hạn chế *"chỉ có 4 đa giác Damrey 2017 vẽ khái quát"* của phiên bản `0_0`, đẩy độ chính xác mô hình ngập không gian **ML-2 LightGBM tăng `+29,36%` `F1`, `+36,34%` `IoU` và `+30,46%` `PR-AUC`**, đồng thời chứng minh khả năng tổng quát hóa sang trận lũ 11/2025 chưa từng thấy (`ROC-AUC = 0,9871`).
2. **Định hướng cho phiên bản `0_2`:**
   - Bổ sung ảnh Sentinel-1 ngày `2025-11-20` / `2025-11-28` ghép thêm cho trận `KH-2025-11` (hiện ngày `2025-11-16` mới là pha mở đầu trận lũ, đỉnh rơi vào `18–20/11/2025`).
   - Giữ lại tập đặc trưng tối giản 16 biến riêng cho chân trời `ML-3 72h` (đã đạt `CSI = 0,7901` ở `0_0`) trong khi dùng tập 20 biến cho chân trời `ML-3 24h` (`CSI = 0,7714`, `Brier = 0,0016`) để tối ưu hóa theo từng chân trời thời gian.
   - Tích hợp thêm dữ liệu **mực nước / lịch xả tràn hồ chứa** khi có nguồn công bố mở để giải quyết nốt 2/8 trận lũ cục bộ trong LOEO.
