# Kho Dữ Liệu API & Dữ Liệu Mở Miễn Phí (`du_lieu_api`)

Thư mục này chứa toàn bộ script gọi API, script tải dữ liệu mở công khai (không cần API key / AWS CLI) và dữ liệu thực đã tải cho dự án **FVM 3D – Bản đồ 3D & Cảnh báo lũ tỉnh Khánh Hòa**.

Xem kế hoạch triển khai tổng thể theo từng giai đoạn tại: [KE_HOACH_NANG_CAP_CHUAN_KHKT.md](../KE_HOACH_NANG_CAP_CHUAN_KHKT.md).

---

## 1. Lệnh chạy nhanh

### A. Nhóm 6 API cốt lõi (Open-Meteo x5 + OpenStreetMap Overpass)
```powershell
# Chạy toàn bộ 6 API cốt lõi
python -u du_lieu_api/fetch_all_apis.py

# Hoặc chạy 1-click trên Windows (không bị vướng ExecutionPolicy)
.\du_lieu_api\chay_tat_ca_api.bat

# Chỉ chạy các API cần thiết (ví dụ tải bổ sung #2 ERA5 và #3 Historical Forecast)
python -u du_lieu_api/fetch_all_apis.py --only 2,3

# Mở rộng chuỗi ERA5 về tận 1940
python -u du_lieu_api/fetch_all_apis.py --only 2 --era5-start 1940-01-01

# Tra nhanh cao độ 1 tọa độ bất kỳ ("nhà tôi cao bao nhiêu?")
python -u du_lieu_api/fetch_all_apis.py --only 5 --elevation-point "12.245,109.185"
```

### B. Nhóm dữ liệu mở bổ sung không cần tài khoản (Marine, NASA POWER, WorldCover 10 m, Copernicus DEM, JRC, GDACS)
```powershell
# Tải toàn bộ các nguồn mở bổ sung (mục 07 -> 13)
python -u du_lieu_api/fetch_missing_datasets.py

# Tùy chọn tải thêm:
# - Tải đủ cả 4 ô Copernicus DEM GLO-30 (~99 MB)
python -u du_lieu_api/fetch_missing_datasets.py --only 11 --download-all-dem

# - Tải trực tiếp GeoTIFF JRC Global Surface Water (~96.6 MB)
python -u du_lieu_api/fetch_missing_datasets.py --only 12 --download-jrc
```

### C. Nhóm dữ liệu cần tài khoản miễn phí (Google Earth Engine & NASA Earthdata)
- **Google Earth Engine:** mở `14_nhom_c_gee_earthdata_scripts/gee_export_khanhhoa_datasets.js`, dán vào [GEE Code Editor](https://code.earthengine.google.com/) để xuất Sentinel-1 đa trận lũ, JRC GSW và CHIRPS.
- **NASA GPM IMERG Final:** cài `pip install earthaccess` rồi chạy `python du_lieu_api/14_nhom_c_gee_earthdata_scripts/download_nasa_imerg_earthaccess.py`.

---

## 2. Cấu trúc thư mục dữ liệu hiện có

| Thư mục | Nguồn dữ liệu | Nội dung chính |
|---|---|---|
| `01_open_meteo_forecast/` | Open-Meteo Forecast API | Dự báo 16 ngày (hourly & daily) đa mô hình `ecmwf_ifs025`, `gfs_seamless` cho 8 điểm |
| `02_open_meteo_historical_weather/` | Open-Meteo Historical Weather (ERA5) | Mưa & độ ẩm đất lịch sử ERA5 (mặc định từ 2015, hỗ trợ về 1940) |
| `03_open_meteo_historical_forecast/` | Open-Meteo Historical Forecast | Kho dự báo cũ (2021+) phục vụ ML-1 & phát lại trận lũ |
| `04_open_meteo_flood_glofas/` | Open-Meteo Flood API (GloFAS 5 km) | Lưu lượng sông 1984–2026 & dự báo 30 ngày kèm phân vị `p25/p75` tại 5 điểm tim sông |
| `05_open_meteo_elevation/` | Open-Meteo Elevation API | Cao độ nhanh 12 điểm trọng điểm Khánh Hòa |
| `06_osm_overpass/` | OpenStreetMap (Overpass API) | 757 sông suối, 444 trường học/bệnh viện, 3.216 tuyến đường, 1.751 nhà vùng trũng Nha Trang |
| `07_open_meteo_marine/` | Open-Meteo Marine API | Mực nước biển (`sea_level_height_msl`), sóng & dòng chảy 4 vịnh ven biển Khánh Hòa |
| `08_nasa_power_imerg_era/` | NASA POWER API | Mưa vệ tinh (`PRECTOTCORR`), độ ẩm đất (`GWETTOP`/`GWETROOT`), gió 1981–2026 cho 4 lưu vực |
| `09_tiles_terrarium_gibs/` | AWS Terrarium & NASA GIBS | Tile địa hình Terrarium mẫu Nha Trang + cấu hình WMTS NASA GIBS (IMERG/MODIS/VIIRS) |
| `10_esa_worldcover_10m/` | ESA WorldCover 10 m (AWS S3) | 2 ô GeoTIFF 10 m (`N09E108` & `N12E108`, tổng 56,7 MB) phủ trọn Khánh Hòa mở rộng |
| `11_copernicus_dem_glo30/` | Copernicus DEM GLO-30 (AWS S3) | Ô GeoTIFF Nha Trang–Ninh Hòa (`N12_00_E109_00`, 13,9 MB) đối chứng DSM vs FABDEM + catalog 4 ô |
| `12_jrc_surface_water/` | JRC Global Surface Water | Catalog link tải trực tiếp Google Cloud Storage (hỗ trợ tải bằng `--download-jrc`) |
| `13_flood_events_catalog/` | GDACS API & Tổng hợp Khánh Hòa | Dữ liệu GDACS Việt Nam 2015–2026 + Bảng 9 sự kiện lũ lịch sử Khánh Hòa (JSON & CSV) |
| `14_nhom_c_gee_earthdata_scripts/` | Script Nhóm C | Script mẫu Google Earth Engine (`.js`) và NASA Earthdata IMERG (`.py`) |
| `17_thoat_nuoc_khu_vuc/` | OSM Overpass + ISRIC SoilGrids v2.0 + Open-Meteo + Raster FVM 10m–90m + News RSS | Chỉ số mức độ thoát nước (DCI) cho 65 phường/xã/đặc khu & 6 lưu vực (CSV, JSON, GeoJSON, thực chứng ngập úng) |
| `manifest.json` & `manifest_bo_sung.json` | Sổ dữ liệu tự động | Ghi nhận ngày tải, URL, dung lượng, số đối tượng & trích dẫn nguồn |

---

## 3. Lưu ý hạn mức & bản quyền
- **Open-Meteo (API #1–#5, #7):** Miễn phí phi thương mại (~10.000 lượt gọi có trọng số/ngày, đặt lại lúc `00:00 UTC` = `07:00` sáng giờ Việt Nam), giấy phép **CC BY 4.0**. Nếu gặp `HTTP 429 Daily API request limit exceeded`, chạy tách riêng `--only 2` / `--only 3` sau khi đặt lại hạn mức.
- **OpenStreetMap (#6):** Giấy phép **ODbL** — ghi nguồn *"© OpenStreetMap contributors"*.
- **ESA WorldCover / Copernicus DEM / NASA POWER / JRC / GDACS:** Xem chi tiết trích dẫn nguồn trong từng tệp `*_catalog.json` và mục 4 của [KE_HOACH_NANG_CAP_CHUAN_KHKT.md](../KE_HOACH_NANG_CAP_CHUAN_KHKT.md).
