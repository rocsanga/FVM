# 📚 BỘ CHỈ MỤC & TRỰC QUAN HÓA TOÀN BỘ DỮ LIỆU CHUẨN FVM 3D
> **Hệ thống Bản đồ 3D Thủy văn, Địa hình & Mô phỏng ngập lụt liên tỉnh Khánh Hòa - Ninh Thuận**
> *(Đã phân loại rõ ràng: 24 Notebooks Dữ liệu Vận hành & 5 Notebooks Chuyên đề Phân tích tại `analysis/`)*

---

## 📌 Tổng Quan Hệ Sinh Thái Dữ Liệu
Toàn bộ dữ liệu của dự án FVM 3D được chuẩn hóa và quản lý minh bạch theo nguyên tắc:
1. **Mỗi bộ dữ liệu thực tế tương ứng với 1 Notebook Jupyter (`.ipynb`) độc lập** tại thư mục `notebooks/`, được đặt tên theo quy chuẩn rõ ràng: `[TÊN_DỮ_LIỆU] <STT>_<tên_mô_tả>.ipynb`.
2. **Notebooks phân tích khoa học & mô hình học máy** được tách biệt hoàn toàn vào thư mục con [`notebooks/analysis/`](./analysis/).
3. **Loại bỏ 100% dữ liệu trùng lặp thừa thãi**: Giải phóng toàn bộ các tệp copy dư thừa trong `data/` và `public/data/stations/`.
4. **Hiển thị trực quan có sẵn (Pre-computed Outputs)**: Mọi biểu đồ, đồ thị khoa học và phân tích thống kê đều đã được render sẵn trong output cell và lưu ảnh tại [`notebooks/images/`](./images/).

---

## 📑 Danh Mục 24 Notebooks Dữ Liệu Thực Tế (STT 00 - 23)

| STT | Tệp Notebook | Tệp Nguồn Dữ Liệu | Dung Lượng | Vai Trò & Ứng Dụng Trong Hệ Thống Web 3D / Nghiên Cứu |
| :---: | :--- | :--- | :---: | :--- |
| **00** | [`[CATALOG] 00_master_data_catalog_inventory.ipynb`](./%5BCATALOG%5D%2000_master_data_catalog_inventory.ipynb) | Toàn bộ 23 tệp dữ liệu dự án | ~20.5 MB | **Bảng Tổng Mục Dữ Liệu Master**: Quét, thẩm định cấu trúc, đo đạc kích thước và kiểm tra toàn vẹn tự động |
| **01** | [`[NASADEM] 01_dem_raster_30m.ipynb`](./%5BNASADEM%5D%2001_dem_raster_30m.ipynb) | `data/output_be.tif` | 17.26 MB | Raster GeoTIFF NASADEM 30m gốc; trích xuất ma trận cao độ, đổ bóng Hillshade và suy luận mạng lưới sông hồ |
| **02** | [`[DEM_GRID] 02_elevation_grid_compressed.ipynb`](./%5BDEM_GRID%5D%2002_elevation_grid_compressed.ipynb) | `public/data/khanhhoa_ninhthuan_dem_grid.json` | 972 KB | Lưới DEM 2D (699x519) nén Int16 Base64; tra cứu cao độ siêu tốc (<0.001ms) cho GeoAI và mặt cắt 3D |
| **03** | [`[HYPSOMETRIC] 03_elevation_bands.ipynb`](./%5BHYPSOMETRIC%5D%2003_elevation_bands.ipynb) | `public/data/hypsometric_elevation_bands.json` | 13.8 KB | 18 đai cao phân tầng địa hình; cung cấp bảng màu Hypsometric Tinting 3D chuẩn quốc tế |
| **04** | [`[RAIN_STATIONS] 04_unified_monitoring.ipynb`](./%5BRAIN_STATIONS%5D%2004_unified_monitoring.ipynb) | `public/data/rain_stations_unified.json` | 8.07 KB | 13 trạm đo mưa tự động liên tỉnh; kích hoạt kịch bản lũ cực đoan khi lượng mưa >200mm |
| **05** | [`[HYDROLOGY_STATIONS] 05_river_gauge_levels.ipynb`](./%5BHYDROLOGY_STATIONS%5D%2005_river_gauge_levels.ipynb) | `public/data/hydrology_stations_unified.json` | 8.50 KB | 9 trạm thủy văn cấp tỉnh; đối chiếu mực nước thực tế với 3 cấp Báo động lũ quốc gia |
| **06** | [`[RESERVOIRS] 06_dam_capacity_discharge.ipynb`](./%5BRESERVOIRS%5D%2006_dam_capacity_discharge.ipynb) | `public/data/reservoirs_unified.json` | 14.82 KB | 10 hồ đập lớn (568 triệu m³); mô phỏng quy trình điều tiết liên hồ chứa và xả lũ khẩn cấp |
| **07** | [`[FLOOD_ZONES] 07_return_period_hazard.ipynb`](./%5BFLOOD_ZONES%5D%2007_return_period_hazard.ipynb) | `public/data/flood_zones_unified.json` | 8.82 KB | 10 vùng ngập trọng điểm (RP10-RP100); dựng khối ngập 3D Polygon Extrusion trên sa bàn |
| **08** | [`[EVACUATION] 08_points_and_corridors.ipynb`](./%5BEVACUATION%5D%2008_points_and_corridors.ipynb) | `public/data/evacuation_points_unified.json` | 12.12 KB | 10 điểm trú ẩn (27.300 người) & 6 hành lang sơ tán; thuật toán dẫn đường cứu hộ an toàn |
| **09** | [`[RIVERATLAS] 09_high_res_river_network.ipynb`](./%5BRIVERATLAS%5D%2009_high_res_river_network.ipynb) | `public/data/hydro/riveratlas_khanhhoa_ninhthuan.geojson` | 949.5 KB | Mạng sông RiverATLAS 1.256 đoạn (cấp Strahler 1-7); tạo hiệu ứng hạt nước chuyển động 3D |
| **10** | [`[HECRAS] 10_flood_depth_simulation.ipynb`](./%5BHECRAS%5D%2010_flood_depth_simulation.ipynb) | `public/data/hydro/khanhhoa_ninhthuan_flood_depth_hecras.geojson` | 24.4 KB | 21 đa giác ngập mô phỏng thủy lực HEC-RAS 2D; trường độ sâu ngập chi tiết từng xã/phường |
| **11** | [`[LAKEATLAS] 11_water_bodies_polygons.ipynb`](./%5BLAKEATLAS%5D%2011_water_bodies_polygons.ipynb) | `public/data/hydro/lakeatlas_khanhhoa_ninhthuan.geojson` | 44.1 KB | 31 hồ chứa & đầm nước HydroATLAS / LakeATLAS; diện tích, chu vi và dung tích nước |
| **12** | [`[WATER_SURFACE] 12_poly_hydrology.ipynb`](./%5BWATER_SURFACE%5D%2012_poly_hydrology.ipynb) | `public/data/hydro/khanhhoa_ninhthuan_water_surface_poly.geojson` | 124.2 KB | 19 đa giác mặt nước tĩnh cơ sở; Shader phản chiếu ánh sáng và sóng nước 3D |
| **13** | [`[BATHYMETRY] 13_river_cross_sections.ipynb`](./%5BBATHYMETRY%5D%2013_river_cross_sections.ipynb) | `public/data/hydro/khanhhoa_ninhthuan_river_bathymetry.json` | 6.6 KB | 5 trạm trắc diện lòng dẫn đo sâu; tính toán thủy lực hở Manning 1D (Q, A, P, R, n) |
| **14** | [`[GLOFAS] 14_copernicus_forecast_timeline.ipynb`](./%5BGLOFAS%5D%2014_copernicus_forecast_timeline.ipynb) | `public/data/hydro/glofas_forecast_timeline.json` | 23.3 KB | Dự báo dòng chảy 10 ngày Copernicus GloFAS toàn cầu; đối chiếu xu thế lũ |
| **15** | [`[SENTINEL1_SAR] 15_flood_groundtruth.ipynb`](./%5BSENTINEL1_SAR%5D%2015_flood_groundtruth.ipynb) | `public/data/flood/sentinel1_flood_groundtruth_2017.geojson` | 6.1 KB | Vết ngập vệ tinh Radar Sentinel-1 SAR bão Damrey 2017 (96.85 km²); nhãn Ground Truth kiểm chứng GeoAI |
| **16** | [`[HYDROBASINS] 16_catchment_delineation.ipynb`](./%5BHYDROBASINS%5D%2016_catchment_delineation.ipynb) | `public/data/hydro/hydrobasins_khanhhoa_ninhthuan.json` | 6.5 KB | 6 tiểu lưu vực HydroBASINS; đối sánh ranh giới phân thủy hứng nước mưa toàn tỉnh |
| **17** | [`[GEBCO_2026] 17_coastal_bathymetry_zones.ipynb`](./%5BGEBCO_2026%5D%2017_coastal_bathymetry_zones.ipynb) | `public/data/hydro/gebco_coastal_bathymetry_zones.json` | 7.0 KB | 5 vùng vịnh thềm lục địa GEBCO 2026; đo sâu cửa biển, điều kiện biên triều cường & sóng dâng |
| **18** | [`[RIVER_CORRIDORS] 18_3d_flood_escape.ipynb`](./%5BRIVER_CORRIDORS%5D%2018_3d_flood_escape.ipynb) | `public/data/hydro/river_corridors_3d.json` | 4.3 KB | 2 hành lang thoát lũ chiến lược (108km); kiểm chứng với module cắt trắc diện DEM động |
| **19** | [`[CRITICAL_INFRASTRUCTURE] 19_poi_hazard_hotspots.ipynb`](./%5BCRITICAL_INFRASTRUCTURE%5D%2019_poi_hazard_hotspots.ipynb) | `public/data/critical_infrastructure_poi.json` | 14.9 KB | 20 công trình hạ tầng trọng yếu & 6 điểm rốn ngập nguy hiểm (Đèn hiệu Báo động đỏ 3D) |
| **20** | [`[EVACUATION_SHELTERS] 20_verified_safe_shelters.ipynb`](./%5BEVACUATION_SHELTERS%5D%2020_verified_safe_shelters.ipynb) | `public/data/evacuation_shelters_verified.json` | 6.3 KB | 8 điểm tránh trú bão lũ thẩm định kiên cố (cao trình +15m đến +42m, máy phát điện, y tế) |
| **21** | [`[FLOOD_FORECAST] 21_multi_stage_scenarios.ipynb`](./%5BFLOOD_FORECAST%5D%2021_multi_stage_scenarios.ipynb) | `public/data/flood_forecast_stages.json` | 48.2 KB | Chuỗi mô phỏng ngập lụt 5 giai đoạn (+1h, +3h, +6h, +12h, +24h) qua 30 phân vùng |
| **22** | [`[RAINFALL_FORECAST] 22_qpf_spatial_grid.ipynb`](./%5BRAINFALL_FORECAST%5D%2022_qpf_spatial_grid.ipynb) | `public/data/rainfall_forecast_grid.json` | 56.3 KB | 50 ô lưới dự báo mưa định lượng QPF 0.05° & mô hình dòng sinh lũ mặt đất SCS-CN |
| **23** | [`[HISTORICAL_FLOOD] 23_damrey_2017_replay_series.ipynb`](./%5BHISTORICAL_FLOOD%5D%2023_damrey_2017_replay_series.ipynb) | `public/data/flood/historical_flood_events.json` | 10.2 KB | Chuỗi thời gian 7 mốc T+00h đến T+72h tái hiện trận lũ lịch sử bão Damrey 2017 (Replay Engine) |

---

## 🔬 Danh Mục 5 Notebooks Chuyên Đề Phân Tích & Nghiên Cứu (`notebooks/analysis/`)

*Các nghiên cứu chuyên sâu về mô hình học máy, giải thuật thủy văn và viễn thám không gắn liền với 1 tệp dữ liệu đơn lẻ:*

| STT | Tệp Notebook Phân Tích | Phân Loại Chuyên Đề | Nội Dung Nghiên Cứu Khoa Học |
| :---: | :--- | :---: | :--- |
| **01** | [`[GEOAI_ML] train_evaluate_random_forest.ipynb`](./analysis/%5BGEOAI_ML%5D%20train_evaluate_random_forest.ipynb) | Trí Tuệ Nhân Tạo GeoAI | Huấn luyện và đánh giá mô hình Random Forest trên 2.000 mẫu thực tế nhãn Sentinel-1 SAR (Accuracy 98.5%, ROC-AUC 0.99, F1 0.977) |
| **02** | [`[SYNTHESIS] hydrology_synthesis_and_bathymetry.ipynb`](./analysis/%5BSYNTHESIS%5D%20hydrology_synthesis_and_bathymetry.ipynb) | Nghiên Cứu Tổng Hợp | Tích hợp đa nguồn: Mạng sông suối, Vực nước, Copernicus DEM 30m, Trắc diện đo sâu & Tương quan thủy lực |
| **03** | [`[GAP_FILLING] free_hydrology_data_sources.ipynb`](./analysis/%5BGAP_FILLING%5D%20free_hydrology_data_sources.ipynb) | Bù Đắp Lỗ Hổng Dữ Liệu | Đánh giá 6 nguồn mở toàn cầu (FABDEM, MERIT Hydro, GEBCO, GeoDAR, SoilGrids, SWOT) & Giải thuật hình thái Leopold-Maddock |
| **04** | [`[ALGORITHM] high_precision_river_network.ipynb`](./analysis/%5BALGORITHM%5D%20high_precision_river_network.ipynb) | Thuật Toán Hình Học | Ứng dụng Catmull-Rom Spline qua raster DEM 30m nâng cấp mạng sông suối lên 34 nhánh uốn lượn tự nhiên (1.736 điểm) |
| **05** | [`[SATELLITE_EVAL] satellite_flood_data_evaluation.ipynb`](./analysis/%5BSATELLITE_EVAL%5D%20satellite_flood_data_evaluation.ipynb) | Viễn Thám Vệ Tinh | Đánh giá tính toàn diện dữ liệu Sentinel-1 SAR, Sentinel-2 MSI & Ứng dụng tích hợp mô phỏng ngập lụt kích thước thực |

---
*Bản quyền dữ liệu và mô hình: FVM 3D Hydrology & Flood Simulation - Khánh Hòa & Ninh Thuận*
