# 📋 KẾ HOẠCH NÂNG CẤP & HOÀN THIỆN DỰ ÁN FVM 3D THEO CHUẨN KHKT (DỮ LIỆU MỞ MIỄN PHÍ)

> **Dự án**: **FVM 3D** — Bản đồ 3D Địa hình, Thủy văn, Mô phỏng Ngập lụt & Cảnh báo Lũ tỉnh **Khánh Hòa** (mở rộng sau sáp nhập 2025: 65 ĐVHC, $> 8.500\text{ km}^2$)  
> **Cập nhật**: 15/12/2026  
> **Nguyên tắc cốt lõi**: Kế thừa nền tảng WebGIS 3D + GeoAI đã hoàn thiện (21/21 phân hệ PASSED), chọn **mô phỏng Dâng phẳng (Planar Water-Level Rise + nối thông thủy lực)** làm **phương pháp mô phỏng ngập chính**, dùng **HAND (Height Above Nearest Drainage)** kết hợp ảnh vệ tinh **Sentinel-1 SAR** làm **dữ liệu đối chứng đúng/sai (cross-check & validation)**; bổ sung trọn vẹn các nguồn dữ liệu **công khai – miễn phí** trong [`du_lieu_api/`](file:///d:/projects/FVM/du_lieu_api/), chuẩn hóa 3 mô hình ML trung thực (đo lường POD/FAR/CSI/IoU so với baseline), tự động hóa cảnh báo miễn phí bằng GitHub Actions và hoàn thiện phân hệ **Giáo dục – Phổ cập + PWA Offline**.

---

## 1. ĐỐI CHIẾU HIỆN TRẠNG DỰ ÁN FVM 3D VS. CHECKLIST KHKT

| Trụ cột | Đã hoàn thiện trong FVM 3D | Cần bổ sung / nâng cấp theo chuẩn KHKT |
|---|---|---|
| **Bản đồ 3D & Địa hình** | MapLibre GL JS v5.2 (60 FPS), FABDEM 30 m DTM, GEBCO 2026 5 vịnh, `khanhhoa-dem://` tắt độ cao ngoài tỉnh, 65 ĐVHC, River Editor Studio | Đối chứng sai số DSM (`Copernicus GLO-30`) vs DTM (`FABDEM`), tích hợp lớp phủ đất **ESA WorldCover 10 m** & lớp công trình OSM mới tải |
| **Mô phỏng ngập chính (Dâng phẳng) & Đối chứng HAND** | Đã có FABDEM 30 m, mặt nước 3D WebGL, Priority-Flood 2-Pass, raster HAND 90 m (`fvm_hydro_raster_90m.bin.gz`), RP10/50/100, tra điểm *"Nhà tôi có ngập không?"* | Chuẩn hóa **Dâng phẳng (`WSE − DEM` + nối thông thủy lực)** làm động cơ mô phỏng ngập **chính**; dùng **HAND** làm lớp **so sánh đúng/sai** (bản đồ đồng thuận/sai khác 3 trạng thái, phát hiện ngập ảo FP & bỏ sót vùng dốc FN) và hiệu chuẩn `WSE` theo chu kỳ lặp GloFAS + Sentinel-1 |
| **Dữ liệu mở miễn phí (`du_lieu_api/`)** | Đã tải **~84 MB (22 tệp thực)** gồm Forecast 16d, GloFAS 1984–2026 + p25/p75, Elevation, OSM 4 lớp, Marine triều cường, NASA POWER 1981–2026, ESA WorldCover 10 m, Copernicus DEM, GDACS + 9 sự kiện lũ | Tải bổ sung **Open-Meteo ERA5 (#2)** & **Historical Forecast (#3)** sau khi reset quota ngày; tải **JRC GSW**; chạy script GEE lấy **Sentinel-1 đa sự kiện & CHIRPS/IMERG** |
| **3 Mô hình Học máy (ML-1, ML-2, ML-3)** | Đã có **ML-2** (GeoAI Random Forest 60 cây, Spatial Block CV, ROC-AUC 0.967) và AI 1D 12 trạm | Bổ sung **ML-1** (LightGBM Quantile hiệu chỉnh mưa), nâng cấp **ML-2** (RF vs LightGBM + SHAP giải thích), hoàn thiện **ML-3** (nhãn nhiều tầng + GloFAS return period + Isotonic Calibration + Baseline + Replay 2021+) |
| **Cảnh báo tự động miễn phí** | Có Open-Meteo Live HUD, Emergency SitRep, Disclaimer thử nghiệm | Tạo **GitHub Actions (chạy mỗi 3 giờ)** → xuất `warnings.json`, thêm logic **chống nhấp nháy (hysteresis)**, trang **Lịch sử cảnh báo**, kênh **Telegram Bot / Web Push** |
| **Giáo dục – Phổ cập & PWA** | Có tra cứu điểm ngập, hướng dẫn sơ tán 11 điểm trú ẩn | Bổ sung **Bài học tương tác**, **Thí nghiệm ảo mưa/độ dốc/độ ẩm đất**, **Quiz + Từ điển**, **Chế độ giáo viên (xuất PDF)**, **Chế độ chữ lớn/tương phản cao**, **PWA hoạt động offline** |

---

## 2. KIỂM KÊ 18+ NGUỒN DỮ LIỆU MIỄN PHÍ (CẬP NHẬT THỰC TẾ)

### Nhóm A – API gọi trực tiếp (không cần tài khoản)

| # | Nguồn dữ liệu | Vị trí trong dự án | Trạng thái | Lệnh cập nhật / tải bổ sung |
|---|---|---|---|---|
| 1 | **Open-Meteo Forecast API** (16 ngày, ECMWF + GFS) | `du_lieu_api/01_open_meteo_forecast/` | `[x]` Đã tải (290 KB) | `python -u du_lieu_api/fetch_all_apis.py --only 1` |
| 2 | **Open-Meteo Historical Weather (ERA5)** | `du_lieu_api/02_open_meteo_historical_weather/` | `[x]` Đã tải ERA5 daily 2015–2026 (530,1 KB) | `python -u du_lieu_api/fetch_all_apis.py --only 2` |
| 3 | **Open-Meteo Historical Forecast (2021+)** | `du_lieu_api/03_open_meteo_historical_forecast/` | `[x]` Đã tải Historical Forecast daily 2021–2026 (207,3 KB, 2.024 ngày) | `python -u du_lieu_api/fetch_all_apis.py --only 3` |
| 4 | **Open-Meteo Flood API (GloFAS 5 km, 1984–2026 + p25/p75)** | `du_lieu_api/04_open_meteo_flood_glofas/` | `[x]` Đã tải (1,51 MB) | `python -u du_lieu_api/fetch_all_apis.py --only 4` |
| 5 | **Open-Meteo Elevation API** | `du_lieu_api/05_open_meteo_elevation/` | `[x]` Đã tải (1,8 KB, 12 điểm) | `python -u du_lieu_api/fetch_all_apis.py --only 5` |
| 6 | **OpenStreetMap Overpass API** (sông, đường, trường/BV, nhà) | `du_lieu_api/06_osm_overpass/` | `[x]` Đã tải (6,27 MB, 6.168 đối tượng) | `python -u du_lieu_api/fetch_all_apis.py --only 6` |
| 7 | **Open-Meteo Marine API** (mực nước biển/triều, sóng 4 vịnh) | `du_lieu_api/07_open_meteo_marine/` | `[x]` Đã tải (53,5 KB) | `python -u du_lieu_api/fetch_missing_datasets.py --only 7` |
| 8 | **NASA POWER API** (mưa vệ tinh `PRECTOTCORR` + độ ẩm đất 1981–2026) | `du_lieu_api/08_nasa_power_imerg_era/` | `[x]` Đã tải (5,16 MB, 4 lưu vực) | `python -u du_lieu_api/fetch_missing_datasets.py --only 8` |
| 9 | **AWS Terrarium & NASA GIBS WMTS** | `du_lieu_api/09_tiles_terrarium_gibs/` | `[x]` Đã tải tile mẫu + config | `python -u du_lieu_api/fetch_missing_datasets.py --only 9` |

### Nhóm B – Tải về xử lý offline (không cần tài khoản)

| # | Nguồn dữ liệu | Vị trí trong dự án | Trạng thái | Lệnh tải / Ghi chú |
|---|---|---|---|---|
| 10 | **FABDEM 30 m DTM + Copernicus DEM GLO-30** | `data/fabdem_30m_dtm.tif` + `du_lieu_api/11_copernicus_dem_glo30/` | `[x]` Đã có FABDEM 22 MB + ô Copernicus Nha Trang 13,9 MB | Thêm `--download-all-dem` nếu cần đủ 4 ô (~99 MB) |
| 11 | **ESA WorldCover 10 m (2021 v200)** | `du_lieu_api/10_esa_worldcover_10m/` | `[x]` Đã tải đủ 2 ô GeoTIFF (56,7 MB) | `python -u du_lieu_api/fetch_missing_datasets.py --only 10` |
| 12 | **HydroSHEDS / RiverATLAS / HydroBASINS / LakeATLAS** | `public/data/hydro/` | `[x]` Đã có sẵn trong dự án | Đã tích hợp sẵn vào bản đồ 3D & Strahler |
| 13 | **JRC Global Surface Water (30 m)** | `du_lieu_api/12_jrc_surface_water/` & `data/processed/jrc_permanent_water_mask_90m.npz` | `[x]` Đã tải đủ `occurrence` (92,2 MB) & `seasonality` (34,0 MB) + cắt mặt nạ 90 m | `python -u scripts/run_phase1_geodata_pipeline.py` |
| 14 | **Sự kiện lũ (GDACS + Bảng nhãn mạnh Khánh Hòa 2010–2025)** | `du_lieu_api/13_flood_events_catalog/` | `[x]` Đã tải GDACS + xuất 9 sự kiện (JSON & CSV) | Tiếp tục bổ sung link báo chí & tọa độ ảnh thực tế |

### Nhóm C – Cần tài khoản miễn phí (đã viết sẵn script)

| # | Nguồn dữ liệu | Script sẵn có | Trạng thái | Cách thực hiện |
|---|---|---|---|---|
| 15 | **Google Earth Engine** (Sentinel-1 đa sự kiện, JRC GSW, CHIRPS) | `du_lieu_api/14_nhom_c_gee_earthdata_scripts/gee_export_khanhhoa_datasets.js` | `[ ]` Chờ đăng nhập GEE | Dán vào GEE Code Editor → Run Exports về Google Drive |
| 16 | **NASA GPM IMERG Final v07** (mưa thực 0,1°) | `du_lieu_api/14_nhom_c_gee_earthdata_scripts/download_nasa_imerg_earthaccess.py` | `[ ]` Chờ đăng nhập Earthdata | `pip install earthaccess` → chạy script tải vào `imerg_downloads/` |
| 17 | **Sentinel-1 SAR Ground Truth (Damrey 2017)** | `public/data/flood/sentinel1_flood_groundtruth_2017.geojson` | `[x]` Đã có sẵn (96,85 km²) | Mở rộng thêm các trận lũ 2020, 2021, 2024, 2025 từ GEE |

---

## 3. LỘ TRÌNH THỰC HIỆN THEO TỪNG GIAI ĐOẠN (CÓ CHECKLIST KIỂM TRA)

### 🟦 GIAI ĐOẠN 0: Hoàn tất Kho dữ liệu mở & Sổ dữ liệu (`du_lieu_api/`) — *Tuần 1*

**Mục tiêu:** Đảm bảo 100% nguồn dữ liệu miễn phí sạch, có truy xuất nguồn gốc, không phụ thuộc số liệu trạm đo nhà nước.

- [x] Khởi tạo thư mục `du_lieu_api/` và script gọi 6 API Nhóm A (`fetch_all_apis.py`, `chay_tat_ca_api.bat`, `chay_tat_ca_api.ps1`)
- [x] Tải thành công **Open-Meteo Forecast 16 ngày** (#1), **GloFAS 1984–2026 + ensemble p25/p75** (#4), **Elevation** (#5), **OSM Overpass 4 lớp** (#6)
- [x] Tải thành công **Open-Meteo Marine** (#7), **NASA POWER 1981–2026** (#8), **Terrarium & NASA GIBS** (#9), **ESA WorldCover 10 m** (#10), **Copernicus DEM Nha Trang** (#11), **GDACS + 9 sự kiện lũ Khánh Hòa** (#13)
- [x] Chạy bổ sung tải **ERA5 daily 2015–2026** (#2, 530,1 KB) và **Historical Forecast daily 2021–2026** (#3, 207,3 KB, 2.024 ngày × 4 lưu vực) vào `du_lieu_api/`
- [x] Chạy `python -u du_lieu_api/fetch_missing_datasets.py --only 12 --download-jrc` để lấy lớp nước thường trực **JRC GSW** (`occurrence` 92,15 MB + `seasonality` 34,02 MB)
- [ ] Đăng ký/đăng nhập **Google Earth Engine** (miễn phí học thuật) và chạy `gee_export_khanhhoa_datasets.js` để xuất ảnh ngập **Sentinel-1 SAR** cho các trận lũ `2020-11`, `2021-11`, `2024-11`, `2025-11` và bảng mưa ngày **CHIRPS 2015–2025**
- [ ] Đăng ký **NASA Earthdata** (nếu muốn tải trực tiếp IMERG Final) và chạy `download_nasa_imerg_earthaccess.py`
- [ ] Bổ sung link bài báo xác minh cho từng trận lũ trong `du_lieu_api/13_flood_events_catalog/khanhhoa_flood_events_strong_labels.csv`

> **Tiêu chí nghiệm thu Giai đoạn 0:** `manifest.json` và `manifest_bo_sung.json` đều ghi nhận `errors: []`; có tối thiểu 4 trận lũ đã có mặt nạ ngập Sentinel-1 SAR và dữ liệu mưa đối chứng (NASA POWER / ERA5 / CHIRPS / IMERG).

---

### 🟩 GIAI ĐOẠN 1: Chuẩn hóa Địa hình 3D, Lớp phủ đất & Công trình OSM — *Tuần 2*

**Mục tiêu:** Cắt ghép các lớp dữ liệu mở mới tải về đúng ranh giới 65 ĐVHC Khánh Hòa, nâng cao độ chính xác đầu vào cho mô hình ngập **Dâng phẳng (chính)**, lớp **HAND (đối chứng)**, ML-2 và lớp hiển thị công trình trên sa bàn 3D.

- [x] Nền sa bàn 3D MapLibre GL JS v5.2 + FABDEM 30 m + GEBCO 2026 + giao thức `khanhhoa-dem://`
- [x] Viết script Python cắt và tái chiếu **ESA WorldCover 10 m** (`scripts/run_phase1_geodata_pipeline.py` → `data/processed/worldcover_90m_grid.npz` 1,96 MB & `public/data/hydro/worldcover_basin_stats.json`: Rừng 68,96%, Cây bụi/Cỏ 13,67%, Nông nghiệp 10,07%, Đô thị 3,33%, Nước 2,45%)
- [x] Viết script đối chứng định lượng **FABDEM 30 m (DTM)** vs **Copernicus DEM GLO-30 (DSM)** tại Nha Trang – Ninh Hòa (`reports/phase1_fabdem_vs_copernicus_dsm_audit.json` & biểu đồ `reports/figures/phase1_fabdem_vs_copernicus_comparison.png`: Mean ΔZ = +5,25 m; Rừng +7,18 m / P90 +19,65 m; Đô thị +1,58 m / P90 +3,45 m)
- [x] Dùng lớp **JRC Global Surface Water (`occurrence >= 50%`)** tạo mặt nạ loại bỏ mặt nước thường trực khỏi nhãn ngập (`data/processed/jrc_permanent_water_mask_90m.npz` & `public/data/hydro/jrc_water_mask_summary.json`: 128,87 km² nội địa, chiếm 1,56% tỉnh)
- [x] Tích hợp lớp công trình OSM thực từ `public/data/osm_schools_hospitals_khanhhoa.geojson` (444 trường học/bệnh viện/phòng khám) và `public/data/osm_major_roads_khanhhoa.geojson` (1.862 đoạn đường chính) vào `CriticalInfrastructureLayer.tsx` (tự đổi màu cảnh báo trong vùng ngập, giữ 60 FPS)
- [x] Tích hợp biến `sea_level_height_msl` từ **Open-Meteo Marine API** (`public/data/hydro/marine_tide_khanhhoa.json`, `WeatherApiLoader.fetchCoastalMarineTide`, `hydroFloodSpreadEngine.ts` `coastalTideOffset_m`, `OpenMeteoLiveHUD.tsx`) vào mô phỏng **triều cường kết hợp xả lũ** tại 4 vịnh ven biển Khánh Hòa

> **Tiêu chí nghiệm thu Giai đoạn 1:** Mỗi ô lưới 90 m có đủ bộ đặc trưng địa hình + lớp phủ đất WorldCover + mặt nạ JRC; lớp trường học/bệnh viện OSM hiển thị mượt ở $\ge 55\text{ FPS}$; `npm.cmd run lint` và `npm.cmd run test:all` đạt 100%.

---

### 🟨 GIAI ĐOẠN 2: Mô phỏng Ngập Dâng phẳng (Chính) & Đối chứng Đúng/Sai bằng HAND + GloFAS — *Tuần 3–4*

**Mục tiêu:** Xây dựng mô hình **Dâng phẳng (Planar Water-Level Rise + lọc nối thông thủy lực)** làm lớp mô phỏng ngập **chính** trên sa bàn 3D, đồng thời sử dụng **HAND** làm **dữ liệu so sánh đúng/sai** và đối chiếu độc lập với ảnh vệ tinh **Sentinel-1 SAR** + chuỗi lưu lượng **GloFAS 1984–2026**.

#### Kiến trúc kết hợp Dâng phẳng (Chính) + HAND (Đối chứng đúng/sai)
```
  [Mực nước dâng WSE + Triều Marine] ──► (1) Dâng phẳng trên FABDEM 30m (CHÍNH)
                                             • Độ sâu: d_planar = max(0, WSE − DEM)
                                             • Lọc nối thông 2-Pass Priority-Flood (tránh hồ trũng cô lập)
                                                     │
                                                     ▼  So sánh chéo đúng/sai
  [Raster HAND 90m (fvm_hydro_raster)] ──► (2) Kiểm chứng HAND (ĐỐI CHỨNG)
                                             • Đồng thuận (Cả 2 cùng ngập) → Độ tin cậy cao
                                             • Chỉ Dâng phẳng báo ngập → Cảnh báo nguy cơ ngập ảo (FP)
                                             • Chỉ HAND báo ngập → Cảnh báo bỏ sót vùng dốc thượng lưu (FN)
                                                     │
                                                     ▼  Kiểm định độc lập
                                           (3) Ảnh ngập thật Sentinel-1 SAR (IoU / F1 / TP-FP-FN)
```

- [x] Đã có lưới địa hình FABDEM 30 m, Priority-Flood 2-Pass, raster HAND 90 m (`fvm_hydro_raster_90m.bin.gz`) và thanh trượt/kịch bản ngập trên bản đồ 3D
- [x] Chuẩn hóa động cơ **Dâng phẳng làm mô phỏng chính**: tính độ sâu ngập `d_planar = max(0, WSE − DEM)` kết hợp cộng dồn mực nước triều ven biển (`coastalTideOffset_m` từ Open-Meteo Marine) và tùy chọn bật/tắt lọc nối thông thủy lực (`enforceConnectivity`) trong `hydroFloodSpreadEngine.ts`
- [x] Xây dựng module **Đối chứng Đúng/Sai bằng HAND (`Planar vs HAND Cross-Check`)** (`scripts/run_phase2_planar_hand_glofas.py` & `evaluatePlanarVsHandPoint`):
  - [x] So khớp pixel-by-pixel giữa vùng ngập **Dâng phẳng (chính)** và vùng ngập **HAND (`HAND < h_ref`)** trên toàn bộ 4 kịch bản RP2 / RP5 / RP20 / Damrey 2017 (`public/data/hydro/planar_vs_hand_crosscheck.json`)
  - [x] Xuất **Bản đồ Sai khác 3 trạng thái** (`public/data/hydro/planar_vs_hand_agreement_map.geojson`, 667,5 KB, 1.837 ô) kèm nút bật/tắt trực tiếp lên sa bàn 3D và biểu đồ KHKT `reports/figures/phase2_planar_vs_hand_crosscheck.png`
  - [x] Tính và hiển thị các chỉ số so sánh: **Đồng thuận ngập (268,83 km²)**, **Chỉ Dâng phẳng FP (70,69 km²)**, **Chỉ HAND dốc FN (413,72 km²)**, **IoU đồng bằng = 0,4827**, và hiệu chuẩn trên Sentinel-1 SAR (**Dâng phẳng + Nối thông [CHÍNH] đạt F1 = 0,3217 / IoU = 0,1917** > Dâng phẳng thuần F1 = 0,3164 > HAND thuần F1 = 0,2249)
- [x] Viết script phân tích chuỗi **GloFAS 1984–2026** (43 năm) bằng phân phối cực trị **Gumbel / GEV** tính chính xác ngưỡng chu kỳ lặp **2 / 5 / 10 / 20 / 50 năm** cho 5 điểm tim sông (`public/data/hydro/glofas_return_periods.json` & biểu đồ `reports/figures/phase2_glofas_return_periods_and_ensemble.png`)
- [x] Hiệu chuẩn mực nước **Dâng phẳng `WSE*` = 5,5 m** và **HAND `h*` = 3,5 m** trực tiếp trên **Sentinel-1 SAR Damrey 2017** (đã lọc JRC) & quy đổi tỷ lệ `Q/Q_RP5` cho 5 trận lũ lớn (2017, 2020, 2021, 2024, 2025) tại `reports/phase2_planar_vs_hand_calibration_report.json` *(bổ sung kiểm định trực tiếp thêm 3–4 mask Sentinel-1 khi chạy script GEE Nhóm C ở GĐ0)*
- [x] Chuẩn hóa **4 kịch bản lũ** (RP2 / RP5 / RP20 / Damrey 2017) trên `DynamicFloodForecastModal.tsx` và hiển thị độ sâu **Dâng phẳng (chính)** kèm trạng thái **Đối chứng HAND (Khớp / Lệch FP / Lệch FN)** trong `PointLocationInfoCard.tsx` tại mọi điểm nhấn đúp chuột
- [x] Hiển thị **dải bất định (`p25–p75`)** kèm Trung vị & Trung bình của lưu lượng GloFAS 30 ngày trên biểu đồ SVG tương tác cho 5 điểm tim sông trong `DynamicFloodForecastModal.tsx`

> **Tiêu chí nghiệm thu Giai đoạn 2:** Xuất `glofas_return_periods.json` cho 5 điểm tim sông; xuất báo cáo & bản đồ đối chứng đúng/sai `Dâng phẳng (chính) vs HAND (đối chứng) vs Sentinel-1 SAR` (IoU, F1, TP/FP/FN) trên nhiều trận lũ.

---

### 🟧 GIAI ĐOẠN 3: Chuẩn hóa 3 Mô hình Học máy Trung thực (ML-1, ML-2, ML-3) — *Tuần 5–7*

**Mục tiêu:** Thực thi nghiêm ngặt chuẩn khoa học không rò rỉ dữ liệu, so sánh công bằng với baseline đơn giản và minh bạch cả ưu điểm lẫn hạn chế.

#### 🔹 ML-1: Hiệu chỉnh dự báo mưa (LightGBM Quantile Regression)
- [x] Ghép cặp dữ liệu **Open-Meteo Historical Forecast (2021–2026)** với **mưa vệ tinh NASA POWER `PRECTOTCORR`** & **ERA5** theo ngày & tọa độ (Train 5.240 ngày 2021–2024 | Test 2.836 ngày 2025–2026, chia thời gian không rò rỉ)
- [x] Huấn luyện **LightGBM Quantile** (`α = 0.50` & `α = 0.90`, lưu tại `models/phase3_ml1_rain_calibration.joblib`) với 12 đặc trưng đa mô hình, trễ mưa, gió, mùa & cao độ
- [x] Đo **MAE, Bias, RMSE, POD/FAR** (>50 mm & >100 mm/24h) và xuất biểu đồ `reports/figures/phase3_ml1_rain_calibration.png`
- [x] Áp dụng **quy tắc trung thực**: LightGBM Q50 giảm **MAE còn 3,968 mm/ngày** (vượt dự báo thô & trung bình đa mô hình `4,633 mm/ngày`, giảm 14,4% sai số) + Q90 đạt **POD mưa >50 mm = 0,44** → **CHẤP NHẬN ML-1**

#### 🔹 ML-2: Bản đồ nguy cơ ngập không gian (Random Forest vs LightGBM + Đối chứng Dâng phẳng & HAND + SHAP)
- [x] Đã có mô hình Random Forest 60 cây + kiểm định Spatial Block CV Bắc–Nam (`scripts/train_geoai_model.py`, ROC-AUC = 0.967)
- [x] Bổ sung đặc trưng **ESA WorldCover 10 m**, độ sâu ngập **Dâng phẳng (`planar_depth_m`)**, chỉ số **HAND (`hand_m`)**, độ dốc, TWI và loại trừ mặt nước thường trực **JRC GSW (`occurrence >= 50%`)** trong `scripts/run_phase3_ml_suite.py`
- [x] Huấn luyện & so sánh công bằng 4 phương pháp trên **Spatial Block CV 3 khối Bắc–Trung–Nam** (`models/phase3_ml2_spatial_lgbm.joblib`): **Dâng phẳng + Nối thông [CHÍNH]** (`F1 = 0,3167 / IoU = 0,1881`) vs **HAND [Đối chứng]** (`F1 = 0,1904`) vs **Random Forest** (`ROC-AUC = 0,9381 / PR-AUC = 0,2444 / F1 = 0,2971`) vs **LightGBM** (`ROC-AUC = 0,9376 / PR-AUC = 0,2259 / F1 = 0,2963`)
- [x] Phân tích sai số học máy theo 2 vùng (đồng bằng hạ lưu `DEM <= 15 m` vs thung lũng dốc thượng lưu `DEM > 15 m`) trong `reports/phase3_ml_validation_report.json`
- [x] Tích hợp **Exact TreeSHAP** (`pred_contrib=True`: Top-3 `dem_m 58,12%`, `hand_m 14,39%`, `twi_proxy 5,60%`, biểu đồ `reports/figures/phase3_ml2_shap_and_comparison.png`) vào cả `PointLocationInfoCard.tsx` và tab **Bộ 3 ML** của `GeoAIWorkbenchModal.tsx`

#### 🔹 ML-3: Mô hình cảnh báo lũ theo thời gian 24/48/72 giờ (Nhãn nhiều tầng)
- [x] Xây dựng bảng đặc trưng đa nguồn 17.448 dòng ngày (2015–2026 × 4 lưu vực): mưa dự báo 24/48/72h + mưa đã rơi 3/7/14/30 ngày + độ ẩm đất NASA POWER (`GWETTOP`/`GWETROOT`) + tỷ lệ `Q_GloFAS / Q_RP5`, `Q / Q_RP2`, xu hướng 3 ngày + mùa + tỷ lệ đô thị/rừng WorldCover
- [x] Gắn **nhãn nhiều tầng**: huấn luyện bằng **nhãn yếu** (`Q_GloFAS >= 0,85 × Q_RP5` hoặc mưa $\ge P_{98}$) → kiểm chứng độc lập bằng **nhãn mạnh** (8 trận lũ xác nhận 2016–2025)
- [x] Huấn luyện **LightGBM phân loại** (24h / 48h / 72h) + **Isotonic Probability Calibration** (`models/phase3_ml3_warning_lgbm_isotonic.joblib` & mô hình gọn JSON `public/data/ml/ml3_lightweight_model.json`), giảm **Brier Score từ 0,0049 → 0,0036**; so sánh đầy đủ với **Logistic Regression** & **2 Baseline bắt buộc** (`mưa 24h >= 75 mm`, `GloFAS >= 0,85 × Q_RP2`)
- [x] Kiểm chứng chia theo **thời gian** (`2015–2021` train / `2022–2023` calibrate / `2024–2026` test) và **Leave-One-Event-Out (LOEO)** trên 8 trận lũ mạnh: phát hiện **6/8 trận (`POD = 75%`)**, **thời gian báo trước TB = 84,0 giờ**, kèm Reliability Diagram (`reports/figures/phase3_ml3_reliability_and_replay.png`) & phân tích lỗi 2 trận bỏ sót
- [x] Dựng **3 Kịch bản Phát lại (Replay)** các trận lũ thật từ 2021+ (`KH-2021-11`, `KH-2024-11`, `KH-2025-11`) sử dụng **dự báo cũ Open-Meteo thật** và hiển thị trực quan trong `GeoAIWorkbenchModal.tsx`

> **Tiêu chí nghiệm thu Giai đoạn 3:** Xuất mô hình nhẹ (JSON/ONNX/joblib); thời gian suy luận trên web giữ nguyên $< 50\text{ ms}$; có đủ biểu đồ Reliability, SHAP, bảng so sánh Baseline và bảng phân tích lỗi (trận bỏ sót / báo giả).

---

### 🟥 GIAI ĐOẠN 4: Tự động hóa Cập nhật Trạng thái Lũ Miễn phí 24/7 — *Tuần 8–9*

**Mục tiêu:** Vận hành cập nhật định kỳ hoàn toàn miễn phí không cần máy chủ trả phí, có lịch sử chạy liên tục làm bằng chứng cho hội đồng KHKT *(không tích hợp thông báo đẩy / Telegram theo cấu hình tinh gọn)*.

- [x] Chuẩn hóa logic **4 mức đánh giá rủi ro**: `0 Bình thường → 1 Theo dõi → 2 Nguy cơ → 3 Nguy hiểm` gắn trực tiếp với xác suất **ML-3**, mực nước ngập **Dâng phẳng (chính)** và chỉ số **đồng thuận đối chứng HAND** (`scripts/update_flood_warnings.py`)
- [x] Cài đặt và kiểm thử cơ chế **chống nhấp nháy (hysteresis)** (`--test-hysteresis` PASSED): tăng mức ngay lập tức, chỉ hạ mức khi điều kiện an toàn duy trì liên tục $\ge 2$ chu kỳ cập nhật (6 giờ)
- [x] Tạo workflow **GitHub Actions** (`.github/workflows/update_flood_warnings.yml`) chạy định kỳ mỗi **3 giờ** (thuần Python 3 chuẩn, 0 thư viện ngoài):
  1. Gọi theo lô 3 API Open-Meteo (Forecast + GloFAS p25–p75 + Marine)
  2. Tính 16 đặc trưng & chạy mô hình nhẹ `public/data/ml/ml3_lightweight_model.json`
  3. Cập nhật `public/data/warnings.json` và nối lịch sử vào `public/data/warnings_history.json` (tối đa 240 chu kỳ = 30 ngày)
  4. Tự động fallback giữ dữ liệu cũ kèm nhãn *"Dữ liệu cũ lúc …"* nếu API mất kết nối
- [x] Xây dựng tab **Nhật Ký Tự Động 3h (ML-3)** trong `DynamicFloodForecastModal.tsx` đọc từ `warnings.json` & `warnings_history.json` để chứng minh hệ thống chạy thực tế liên tục
- [x] Rà soát banner miễn trừ trách nhiệm rõ ràng trên mọi màn hình (`SimulationSafetyDisclaimer` & `warnings.json`): *"Mô hình nghiên cứu – giáo dục, không thay thế cảnh báo chính thức của cơ quan KTTV & PCTT"*

> **Tiêu chí nghiệm thu Giai đoạn 4:** GitHub Actions chạy xanh liên tục tối thiểu 2–4 tuần không lỗi quota; có nhật ký `warnings_history.json` thực tế để đưa vào báo cáo.

---

### 🟪 GIAI ĐOẠN 5: Phân hệ Giáo dục – Phổ cập & PWA Hoạt động Offline — *Tuần 9–11*

**Mục tiêu:** Hoàn thiện giá trị cốt lõi phục vụ cộng đồng, học sinh – giáo viên và đảm bảo ứng dụng chạy mượt trên điện thoại ngay cả khi mất mạng lúc bão lũ hoặc khi thi KHKT.

#### 🎓 Cho học sinh & giáo viên
- [x] **Bài học tương tác trực quan**: 3 chuyên đề ngắn về địa hình núi sát biển Khánh Hòa, 3 cơ chế lũ (lũ quét / ngập hạ lưu / triều cường) và phương pháp Dâng phẳng + đối chứng HAND kèm nút bay camera 3D (`EducationSafetyHubModal.tsx`)
- [x] **Thí nghiệm ảo (Virtual Flood Lab)**: 4 thanh trượt tương tác *Lượng mưa 24h* + *Độ ẩm đất* + *Che phủ rừng* + *Đô thị hóa* tính SCS-CN trực tiếp, kèm nút **Áp dụng Dâng phẳng lên Sa bàn 3D** và nút bật/tắt **Lớp so sánh đúng/sai HAND**
- [x] **Quiz kiến thức & Từ điển thuật ngữ**: 8 câu hỏi trắc nghiệm chấm điểm & giải thích tức thời + từ điển 10 thuật ngữ thủy văn – địa hình – AI có ô lọc nhanh
- [x] **Chế độ giáo viên**: 3 bài tập thực hành STEM THPT (Địa lý / Vật lý / Tin học) kèm nút **Xuất / In Phiếu bài tập PDF** chuẩn `@media print` khổ A4

#### 🏠 Cho người dân & Khả năng tiếp cận
- [x] Tính năng **"Nhà tôi có ngập không?"** (chọn/nhập địa chỉ hoặc GPS → xem cao độ, khoảng cách tới sông, độ sâu ngập Dâng phẳng + đối chứng HAND + SHAP)
- [x] Gắn trực tiếp danh sách **Top-3 trường học, bệnh viện, phòng khám OSM gần nhất (bán kính 5 km)** từ `osm_schools_hospitals_khanhhoa.geojson` ngay trong thẻ kiểm tra điểm `PointLocationInfoCard.tsx`
- [x] Thêm mục **Hướng dẫn an toàn trước – trong – sau lũ**, checklist túi đồ khẩn cấp tự lưu cục bộ (`localStorage`) và **danh bạ cứu hộ chính thống** (`112 / 113 / 114 / 115`, BCH PCTT Khánh Hòa)
- [x] Bổ sung **Chế độ chữ lớn & tương phản cao** (`fvm-accessible-large` trong `src/index.css`, lưu `localStorage`, bật/tắt ngay trên thanh tiêu đề Giáo dục)
- [x] Cấu hình **PWA đầy đủ hoạt động offline** (`public/manifest.webmanifest`, `public/pwa-icon.svg`, `public/sw.js` precache dữ liệu lõi + chiến lược Network-First/Cache-Fallback, đăng ký trong `src/main.tsx` & `index.html`)

> **Tiêu chí nghiệm thu Giai đoạn 5:** Thử nghiệm thực tế với 5–10 học sinh/giáo viên (ghi nhận phản hồi usability); tắt Wi-Fi/4G trên trình duyệt vẫn mở được bản đồ 3D mẫu + hướng dẫn an toàn + kịch bản phát lại.

---

### 🟫 GIAI ĐOẠN 6: Nghiệm thu Toàn diện, Hồ sơ KHKT & Diễn tập Trình diễn — *Tuần 12*

**Mục tiêu:** Đảm bảo 0 lỗi kỹ thuật, hồ sơ khoa học trung thực – thuyết phục và phương án demo an toàn tuyệt đối.

- [x] Chạy và vượt qua 100% quy định chất lượng bắt buộc trong [`AGENTS.md`](file:///d:/projects/FVM/AGENTS.md):
  - [x] `npm.cmd run lint` → **0 lỗi**
  - [x] `npm.cmd run test:all` → **21/21 phân hệ PASSED (100%, 621 assertions, 0 lỗi)**
  - [x] `npm.cmd run build` → **Thành công (10,67s), 0 cảnh báo**
  - [x] Benchmark độ trễ truy vấn DEM `0,00198 ms` ($< 0,01\text{ ms}$), suy luận GeoAI `0,770 ms` ($< 50\text{ ms}$), dung lượng `khanhhoa_ninhthuan_dem_grid.json` = **2,34 MB** ($< 3,0\text{ MB}$)
- [x] Cập nhật [`reports/BAO_CAO_KHOA_HOC_FVM_3D.md`](file:///d:/projects/FVM/reports/BAO_CAO_KHOA_HOC_FVM_3D.md) (Mục 8) & [`reports/CHUAN_BI_VAN_DAP.md`](file:///d:/projects/FVM/reports/CHUAN_BI_VAN_DAP.md) (Câu 9–11 & Kịch bản Demo 4 phút) với:
  - [x] Câu hỏi nghiên cứu rõ ràng về khả năng mô phỏng ngập & cảnh báo lũ bằng 100% dữ liệu mở miễn phí
  - [x] Bảng so sánh trung thực **Dâng phẳng (chính) vs HAND (đối chứng đúng/sai) vs Sentinel-1 SAR** và các mô hình ML-1/ML-2/ML-3 với Baseline (POD, FAR, CSI, IoU, F1, Brier)
  - [x] Mục phân tích lỗi (2 trận bỏ sót `KH-2022-12` & `KH-2024-11` do lũ cục bộ/xả điều tiết hồ chứa, vùng đồng thuận & sai khác Dâng phẳng ↔ HAND) và hạn chế thực tế
  - [x] Sổ dữ liệu & trích dẫn đầy đủ tất cả nguồn (Open-Meteo CC BY 4.0, © OpenStreetMap ODbL, Copernicus DEM/FABDEM, ESA WorldCover, NASA POWER/IMERG/GIBS, JRC GSW, GloFAS, GEBCO, GDACS/DFO)
- [x] Đóng gói & xác thực **Bản dự phòng Offline** (đủ 12/12 tài nguyên PWA precache trong `dist/`, 6/6 biểu đồ PNG trong `reports/figures/phase*.png`, kho dữ liệu mẫu trong `du_lieu_api/`; *ghi chú: tự quay thêm video màn hình 3–5 phút trên máy trước ngày thi*)
- [x] Rà soát bảo mật Git: **0 tệp nhạy cảm** (`.env`, khóa API, Earthdata/GEE/Token) bị theo dõi trong `git ls-files`
- [x] Biên soạn kịch bản trình bày 4 phút & phương án chạy offline trong `reports/CHUAN_BI_VAN_DAP.md` *(sẵn sàng để học sinh tập dượt trực tiếp trước hội đồng)*

---

## 4. GHI NGUỒN DỮ LIỆU CHUẨN (DÙNG CHO CHÂN TRANG WEB & SLIDE CUỐI)

- **Thời tiết, Dự báo, Lưu lượng sông & Triều biển:** Weather, Historical, Flood (GloFAS) & Marine data by [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0); Copernicus Emergency Management Service (GloFAS).
- **Mưa vệ tinh & Khí tượng dài hạn:** NASA Langley Research Center (LaRC) POWER Project; NASA GPM IMERG & GIBS/Worldview.
- **Địa hình & Đo sâu biển:** FABDEM 30 m (University of Bristol); Copernicus DEM GLO-30 (© DLR/Airbus, EU & ESA); Mapzen/AWS Terrarium Terrain Tiles; GEBCO 2026 Bathymetry.
- **Lớp phủ đất, Mặt nước & Ảnh vệ tinh:** © ESA WorldCover 2021 (CC BY 4.0); EC JRC/Google Global Surface Water; Copernicus Sentinel-1 SAR; HydroSHEDS / RiverATLAS / HydroBASINS.
- **Bản đồ công trình & Sự kiện thiên tai:** © OpenStreetMap contributors (ODbL); GDACS (UN OCHA & EC JRC); Dartmouth Flood Observatory.
