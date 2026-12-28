# BÁO CÁO ĐÁNH GIÁ ĐỘ CHÍNH XÁC AI — PHIÊN BẢN `1_0` (FVM-AI v1.0)

> **Tóm tắt nâng cấp từ `v0_1 / v0_2` → `v1_0`:**
> - **ML-3 (Cảnh báo lũ 24 / 48 / 72h):** Bứt phá mạnh nhất — chữa dứt điểm lỗi sụp ngưỡng `POD = 0,0` ở `24h` & `48h` (đẩy lên `F1 = 0,4938 / 0,5906`, `ROC-AUC = 0,9856 / 0,9766`); chân trời chính `72h` tăng **`+124%` `CSI`** (`0,2232 → 0,5000`), **`+82,7%` `F1`** (`0,3650 → 0,6667`), giảm **`-28,4%` `Brier`** (`0,0141 → 0,0101`), thời gian báo trước LOEO tăng lên **`116,0 giờ`**, và tuân thủ tuyệt đối **ràng buộc đơn điệu vật lý** (`dry = 0,01% < moderate = 55,2% < extreme = 74,8%`).
> - **AI 1D 12 Trạm Thủy văn (`v2.5`):** Khắc phục triệt để tình trạng `NSE` âm ở mốc `+12h .. +72h` nhờ thay dữ liệu tổng hợp bằng **3 năm ERA5 giờ thực (26.208 giờ/trạm)** + **mưa dự báo tương lai có nhiễu NWP** + **truyền sóng thượng lưu → hạ lưu** + **Peak-Weighted LightGBM**: NSE trung bình 12 trạm tăng từ `-0,10 .. -0,13` lên **`+0,845` (`+24h`)**, **`+0,800` (`+48h`)**, và **`+0,778` (`+72h`)**.
> - **ML-1 (Hiệu chỉnh dự báo mưa — 0% Train–Serve Skew):** Loại bỏ hoàn toàn `ERA5` cùng ngày, tích hợp **3 mô hình NWP độc lập (`ECMWF IFS + GFS + ICON`)** trên 6 điểm (gồm Hòn Bà) + kiến trúc **Hurdle & Physics-Residual**: giảm `MAE` còn **`3,585 mm/ngày`** (`-22,4%` so với dự báo thô `4,618 mm`), giảm `RMSE` còn **`8,390 mm/ngày`** (`-17,1%` so với thô), khôi phục khả năng bắt mưa lớn `≥ 50 mm` & `≥ 100 mm` ở bản dự báo chính (`POD = 0,209 / 0,200`, trước đó là `0,000`) và đẩy `Q90` `POD ≥ 100 mm` từ `0,000 → 0,400`.
> - **ML-2 (Nguy cơ ngập không gian 90 m) & Web Edge GeoAI:** Mở rộng bộ nhãn Sentinel-1 RTC 10 m lên **10 trận lũ + đỉnh 2025-11** (`59,85 km²`, `913.126` ô đất liền sạch 90 m), xây bộ **26 đặc trưng địa mạo – thủy văn bất biến không gian** (D8 Flow Accumulation thật, TWI thật, SPI, Plan/Profile Curvature, TPI 3×3/5×5/15×15, TRI, SCS-CN) đã lọc bỏ biến định vị gây quá khớp theo kiểm toán SHAP: `ML-2 XGBoost/LightGBM` đạt **`F1 = 0,3963`**, **`IoU = 0,2471`**, `Stacking + 2D Smooth` đạt **`PR-AUC = 0,3142`** (`+6,6%` vs `v0_1`), trên `100% Pixel S1 10 trận` đạt **`F1 = 0,4265 / IoU = 0,2711 / PR-AUC = 0,3448`**, và Cross-Event chưa từng thấy `KH-2025-11` tăng **`+127%` `F1`** (`0,0591 → 0,1342`) & **`+198%` `PR-AUC`** (`0,0285 → 0,0848`). Đồng thời **Web Edge GeoAI RF** nâng `Test F1` lên **`0,2427`** (`+26,6%` vượt Baseline `0,1917`), `PR-AUC = 0,1579`, `ROC-AUC = 0,9240`, dung lượng gọn **`62,8 KB`**.

---

## 1. Bảng Đối chiếu Toàn diện `v0_1 / v0_2` vs `v1_0`

| Phân hệ AI | Chỉ số kiểm định độc lập | Trước nâng cấp (`v0_1 / v0_2`) | Phiên bản mới (`v1_0`) | Thay đổi | Ghi chú kỹ thuật chính |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **ML-1**<br>*Hiệu chỉnh mưa (Test 2025–2026)* | `MAE` / `RMSE` (bản chính, mm/ngày) | `3,669` / `9,010` | **`3,585` / `8,390`** | **`-2,3%` / `-6,9%`** | 0% ERA5 cùng ngày; Đa NWP (`ECMWF+GFS+ICON`) + Physics-Residual |
| | `POD ≥ 50 mm` / `≥ 100 mm` (bản chính) | `0,000` / `0,000` | **`0,209` / `0,200`** | **Khôi phục đuôi** | Hết bị nén cực trị về trung vị như Q50 phẳng |
| | `Q90 POD ≥ 100 mm` (mưa cực đoan) | `0,000` | **`0,400`** | **+0,400** | Residual Quantile trên phần dư đa NWP |
| **ML-2**<br>*Ngập không gian (Full 90 m, 3-Block Spatial CV)* | `F1` / `IoU` (toàn tỉnh, 10 trận+Damrey) | `0,3833` / `0,2371` | **`0,3963` / `0,2471`** | **`+3,4%` / `+4,2%`** | 26 đặc trưng bất biến không gian + Full 90 m (`913.126` ô) |
| | `PR-AUC` (`Stacking LGBM+CatBoost+XGB + 2D`) | `0,2947` | **`0,3142`** | **`+6,6%`** | Gấp **1,98×** Dâng phẳng (`0,1584`) |
| | `100% Pixel S1`: `F1 / IoU / PR-AUC` | `0,4101 / 0,2579 / 0,3261` | **`0,4265 / 0,2711 / 0,3448`** | **`+4,0% / +5,1% / +5,7%`** | Mở rộng 8 → 10 trận S1 RTC 10 m (`59,85 km²`) |
| | `Cross-Event KH-2025-11`: `F1 / PR-AUC` | `0,0591 / 0,0285` | **`0,1342 / 0,0848`** | **`+127%` / `+198%`** | Bổ sung ảnh `2025-11-20` & `2025-11-28` (`977` ô ngập) |
| **Web Edge GeoAI**<br>*Random Forest 60 cây trên trình duyệt* | `Test F1` / `PR-AUC` / `ROC-AUC` (Nam) | `0,2236 / 0,1334 / 0,9668` *(4 đa giác cũ)* | **`0,2427 / 0,1579 / 0,9240`** *(10 trận S1 + JRC)* | **`+8,5%` F1 / `+18,4%` PR** | Vượt Baseline LR (`0,1917`) `+26,6%`, gọn `62,8 KB` |
| **ML-3**<br>*Cảnh báo sớm (Test 2024–2026)* | `24h`: `ROC-AUC / POD / CSI / F1 / Brier` | `0,9054 / 0,000 / 0,000 / 0,000 / 0,0068` | **`0,9856 / 0,6061 / 0,3279 / 0,4938 / 0,0059`** | **Khắc phục 100%** | Anti-Shift Forecast-Noise + F1.5 threshold + Monotone |
| | `48h`: `ROC-AUC / POD / CSI / F1 / Brier` | `0,9340 / 0,000 / 0,000 / 0,000 / 0,0106` | **`0,9766 / 0,8148 / 0,4190 / 0,5906 / 0,0080`** | **Khắc phục 100%** | Stacking `LGBM+CatBoost+LR` + Platt mượt |
| | `72h`: `ROC-AUC / POD / CSI / F1 / Brier` | `0,9194 / 0,3425 / 0,2232 / 0,3650 / 0,0141` | **`0,9744 / 0,7945 / 0,5000 / 0,6667 / 0,0101`** | **`+124%` CSI / `-28,4%` Brier** | Vượt gấp `2,0×` Logistic (`CSI 0,250`) & `5,0×` Baseline mưa |
| | `LOEO 8 trận`: `Lead Time TB` & `Monotonicity` | `96,0h` *(chưa ràng buộc đơn điệu)* | **`116,0h` (`dry 0,01% < mod 55,2% < ext 74,8%`)** | **`+20,8%` báo sớm** | 23 biến động lực thủy văn – hồ chứa khóa đơn điệu `+1` |
| **AI 1D (12 Trạm)**<br>*Dự báo mực nước `+1h..+72h`* | `NSE TB` ở `+1h / +6h / +12h` | `0,83 / 0,28 / 0,02` | **`0,978 / 0,934 / 0,878`** | **Bứt phá toàn diện** | ERA5 giờ thực 2023–2025 + Dự báo mưa NWP + Thượng→Hạ lưu |
| | `NSE TB` ở `+24h / +48h / +72h` | `-0,10 / -0,13 / -0,13` *(âm)* | **`0,845 / 0,800 / 0,778`** | **Từ âm → `> 0,77`** | Peak-Weighted LightGBM (3× BĐ1, 6× BĐ2+) |

---

## 2. Những Phát hiện Khoa học Quan trọng từ Kiểm toán Lỗi trong Quá trình Nâng cấp

1. **Bẫy quá khớp địa lý (Spatial Proxy Confounding) trong ML-2:** Khi thử nghiệm đưa `dist_coast_m`, `res_exposure`, `dist_jrc_m` vào Spatial Block CV, Exact TreeSHAP chỉ ra 3 biến này chiếm tới `~29%` tầm quan trọng và kéo tụt `F1` từ `0,383` xuống `0,305` do cấu trúc khoảng cách bờ biển khác nhau giữa Nha Trang, Ninh Hòa và Phan Rang. Sau khi loại bỏ nhóm biến định vị và giữ **26 đặc trưng địa mạo – thủy văn bất biến không gian**, `F1` lập tức tăng vượt `0,396` (`Pure S1 = 0,4265`) và `PR-AUC` đạt `0,3142`.
2. **Bẫy lệch phân phối ERA5 vs Forecast trong ML-3:** Ở `v0_1`, 6/7 năm tập Train (`2015–2020`) dùng mưa quan trắc ERA5 tương lai "hoàn hảo" trong khi Test (`2024–2026`) dùng mưa dự báo thực có nhiễu. Áp dụng **Anti-Shift Forecast-Noise Injection** học từ sai số thực `2021–2023` đã giúp `72h CSI` tăng hơn gấp đôi (`0,223 → 0,500`).
3. **Nghịch lý cực trị bão và Ràng buộc Đơn điệu Vật lý (Physics-Informed Monotone Constraints):** Kiểm thử tự động `--test-hysteresis` đã phát hiện biến `res_fill_anomaly` không bị ràng buộc đơn điệu học nhầm tín hiệu "sau lũ hồ đầy nhưng trời tạnh" (`-1,487` log-odds), làm giảm xác suất khi siêu bão đổ bộ lúc hồ đầy. Khóa ràng buộc đơn điệu `+1` trên 23 biến động lực thủy văn vừa đảm bảo an toàn vật lý tuyệt đối (`dry < moderate < extreme`), vừa đồng thời tăng `CSI` ở cả `24h` (`0,256 → 0,328`) và `48h` (`0,389 → 0,419`).

---

## 3. Kho Tệp Đầu ra & Truy xuất Nguồn gốc `v1_0`

- **Dữ liệu mở mới thu thập & tổng hợp:**
  - `du_lieu_api/03_open_meteo_historical_forecast/multimodel_hfc_daily_2021_2026.json` (`1,86 MB`, ECMWF + GFS + ICON × 6 điểm)
  - `du_lieu_api/07_open_meteo_marine/marine_historical_daily_2022_2026.json` (`183,6 KB`)
  - `du_lieu_api/02_open_meteo_historical_weather/era5_hourly_4basins_2023_2025.json` (`2,97 MB`, 3 năm ERA5 giờ thực)
  - `data/processed/virtual_reservoir_daily_2015_2026.json` (`2,42 MB`) & `public/data/hydro/virtual_reservoir_params.json`
  - `data/processed/sentinel1_multi_event_v1_90m.npz` (`22,16 MB`, 10 trận S1 RTC + đỉnh 2025-11)
  - `data/processed/ml2_geomorphology_features_90m.npz` (`45,01 MB`, D8 FlowAcc, TWI thật, SPI, Curvature, TPI/TRI, SCS-CN)
- **Mô hình & Báo cáo đã cập nhật:**
  - `public/data/ml/phase3_ml_suite_summary.json` & `reports/phase3_ml_validation_report_1_0.json`
  - `public/data/ml/ml3_lightweight_model.json` (`v1_0`, 200 cây LightGBM đơn điệu + Platt mượt, sai số xuất `8,22e-06`)
  - `public/data/ml/ml2_lightweight_model.json` (`v1_0`, 60 cây gọn nhẹ)
  - `src/models/geoai/trainedModelWeights.json` (`62,8 KB`, 60 cây RF trên nhãn 10 trận S1 + lọc JRC)
  - `public/data/stations/multi_station_forecast_weights.json` & `ai_flood_forecast/models/all_stations_evaluation_report.json` (`v2.5`)
