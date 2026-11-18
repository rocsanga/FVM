# 📚 BỘ NOTEBOOK NGHIÊN CỨU & TRỰC QUAN HÓA DỮ LIỆU CHUẨN FVM 3D
> **Hệ thống Bản đồ 3D Thủy văn, Địa hình & Mô phỏng ngập lụt liên tỉnh Khánh Hòa - Ninh Thuận**
> *(Đã tinh chỉnh, đồng bộ và loại bỏ hoàn toàn các tệp trùng lặp dữ liệu)*

---

## 📌 Tổng Quan
Mỗi tệp dữ liệu thực tế đang tồn tại trong dự án FVM được trang bị **1 Notebook Jupyter (`.ipynb`) độc lập** nhằm:
1. **Khám phá & phân tích cấu trúc dữ liệu**: Schema GeoJSON, cấu trúc ma trận, các trường thuộc tính thủy văn.
2. **Trực quan hóa đồ thị khoa học**: Bản đồ độ cao raster, biểu đồ thanh, histogram phân bố, thủy đồ thời gian thực và trắc diện cắt ngang sông.
3. **Phân định ranh giới rõ ràng**: Nêu rõ tệp nào là **Dữ liệu Vận hành Web 3D Cốt lõi** và tệp nào là **Dữ liệu Đối sánh / Kiểm định Ngoại tuyến**.
4. **Hiển thị tức thì (Pre-computed Outputs)**: Toàn bộ đồ thị, bảng phân tích chỉ số đã được render sẵn trong cell outputs (kèm ảnh lưu tại thư mục `notebooks/images/`).

---

## 📑 Danh Mục 20 Notebooks Theo 2 Phân Loại Rõ Ràng

### 🌐 PHẦN 1: DỮ LIỆU VẬN HÀNH TRÊN WEB 3D CỐT LÕI (STT 01 - 13)
*Các bộ dữ liệu được tải và sử dụng trực tiếp bởi các Service và Component giao diện người dùng trên web:*

| STT | Tệp Notebook | Tệp Nguồn Dữ Liệu | Dung Lượng | Vai Trò & Ứng Dụng Trong Hệ Thống Web 3D |
| :---: | :--- | :--- | :---: | :--- |
| **01** | [`01_nasadem_dem_raster.ipynb`](./01_nasadem_dem_raster.ipynb) | `data/output_be.tif` | 17.2 MB | Raster GeoTIFF NASADEM 30m gốc; nguồn trích xuất ma trận cao độ, đổ bóng Hillshade và suy luận mạng lưới sông hồ tự động từ địa hình (D8 Flow Routing & TWI) |
| **02** | [`02_dem_elevation_grid.ipynb`](./02_dem_elevation_grid.ipynb) | `public/data/khanhhoa_ninhthuan_dem_grid.json` | 950 KB | Lưới DEM 2D (699x519) nén Int16 Base64; tra cứu độ cao siêu tốc (<0.001ms) cho GeoAI |
| **03** | [`03_hypsometric_elevation_bands.ipynb`](./03_hypsometric_elevation_bands.ipynb) | `public/data/hypsometric_elevation_bands.json` | 13.8 KB | 18 đai cao phân tầng địa hình; cung cấp bảng màu Hypsometric Tinting 3D |
| **04** | [`04_rain_stations_unified.ipynb`](./04_rain_stations_unified.ipynb) | `public/data/rain_stations_unified.json` | 7.7 KB | 13 trạm đo mưa tự động liên tỉnh; kích hoạt kịch bản lũ cực đoan khi mưa >200mm |
| **05** | [`05_hydrology_stations_unified.ipynb`](./05_hydrology_stations_unified.ipynb) | `public/data/hydrology_stations_unified.json` | 8.2 KB | 9 trạm thủy văn cấp tỉnh; đối chiếu mực nước thực tế với 3 cấp Báo động lũ |
| **06** | [`06_reservoirs_unified.ipynb`](./06_reservoirs_unified.ipynb) | `public/data/reservoirs_unified.json` | 12.6 KB | 10 hồ đập lớn (568 triệu m³); mô phỏng xả lũ khẩn cấp và quy trình liên hồ chứa |
| **07** | [`07_flood_zones_unified.ipynb`](./07_flood_zones_unified.ipynb) | `public/data/flood_zones_unified.json` | 11.6 KB | 10 vùng ngập trọng điểm (RP10-RP100); dựng khối ngập 3D Polygon Extrusion |
| **08** | [`08_evacuation_points_unified.ipynb`](./08_evacuation_points_unified.ipynb) | `public/data/evacuation_points_unified.json` | 12.4 KB | 10 điểm trú ẩn (27.300 người) & 6 hành lang sơ tán; dẫn đường cứu hộ an toàn |
| **09** | [`09_rivers_strahler_geojson.ipynb`](./09_rivers_strahler_geojson.ipynb) | `public/data/hydrology/khanhhoa_ninhthuan_rivers_strahler.geojson` | 18.2 KB | 18 đoạn sông phân cấp Strahler (cấp 1-7); tạo hiệu ứng hạt nước chuyển động 3D |
| **10** | [`10_hecras_flood_depth.ipynb`](./10_hecras_flood_depth.ipynb) | `public/data/hydrology/khanhhoa_ninhthuan_flood_depth_hecras.geojson` | 49.6 KB | 21 đa giác ngập mô phỏng HEC-RAS 2D; trường độ sâu ngập chi tiết từng xã/phường |
| **11** | [`11_river_banks_dikes.ipynb`](./11_river_banks_dikes.ipynb) | `public/data/hydrology/khanhhoa_ninhthuan_river_banks.geojson` | 28.8 KB | 30 đoạn đê kè bờ tả/bờ hữu; thuật toán kiểm tra tràn đỉnh đê (overtopping) |
| **12** | [`12_water_surface_poly.ipynb`](./12_water_surface_poly.ipynb) | `public/data/hydrology/khanhhoa_ninhthuan_water_surface_poly.geojson` | 25.0 KB | 19 đa giác mặt nước tĩnh cơ sở; Shader phản chiếu ánh sáng và sóng nước 3D |
| **13** | [`13_river_bathymetry_sections.ipynb`](./13_river_bathymetry_sections.ipynb) | `public/data/hydrology/khanhhoa_ninhthuan_river_bathymetry.json` | 6.9 KB | 5 trạm trắc diện lòng dẫn đo sâu; tính toán thủy lực Manning 1D (Q, A, P, R) |

---

### 🛰️ PHẦN 2: DỮ LIỆU ĐỐI SÁNH, KIỂM ĐỊNH & GROUND TRUTH TOÀN CẦU (STT 14 - 20)
*Các bộ dữ liệu nghiên cứu dùng để đối chiếu sai số, kiểm tra mô hình AI và so sánh với chuẩn thế giới (trang web không cần fetch vào runtime):*

| STT | Tệp Notebook | Tệp Nguồn Dữ Liệu | Dung Lượng | Vai Trò Đối Sánh & Kiểm Định Khoa Học |
| :---: | :--- | :--- | :---: | :--- |
| **14** | [`14_glofas_forecast_timeline.ipynb`](./14_glofas_forecast_timeline.ipynb) | `public/data/hydro/glofas_forecast_timeline.json` | 23.3 KB | Dự báo dòng chảy 10 ngày Copernicus GloFAS toàn cầu; đối chiếu xu thế lũ |
| **15** | [`15_sentinel1_flood_extent.ipynb`](./15_sentinel1_flood_extent.ipynb) | `public/data/hydro/sentinel1_flood_extent.json` | 4.8 KB | Vết ngập vệ tinh Radar Sentinel-1 SAR xuyên mây; nhãn Ground Truth kiểm chứng GeoAI |
| **16** | [`16_hydrobasins_catchments.ipynb`](./16_hydrobasins_catchments.ipynb) | `public/data/hydro/hydrobasins_khanhhoa_ninhthuan.json` | 6.8 KB | 6 tiểu lưu vực HydroBASINS; đối sánh ranh giới phân thủy hứng nước mưa |
| **17** | [`17_hydrorivers_network.ipynb`](./17_hydrorivers_network.ipynb) | `public/data/hydro/hydrorivers_khanhhoa_ninhthuan.json` | 8.3 KB | Mạng lưới sông HydroRIVERS toàn cầu; đối chiếu độ bao phủ với mạng Strahler địa phương |
| **18** | [`18_gebco_bathymetry_zones.ipynb`](./18_gebco_bathymetry_zones.ipynb) | `public/data/hydro/gebco_bathymetry_zones.json` | 4.7 KB | 5 vùng đo sâu thềm lục địa GEBCO; đối chiếu điều kiện biên triều cường & sóng dâng |
| **19** | [`19_quickosm_infrastructure.ipynb`](./19_quickosm_infrastructure.ipynb) | `public/data/hydro/quickosm_infrastructure.json` | 6.5 KB | 9 công trình cầu cống, bệnh viện OSM; kiểm tra tĩnh không thông thuyền & ngập cầu |
| **20** | [`20_river_corridors_3d.ipynb`](./20_river_corridors_3d.ipynb) | `public/data/hydro/river_corridors_3d.json` | 4.4 KB | 2 hành lang thoát lũ chiến lược (108km); kiểm chứng với module cắt trắc diện DEM động |
| **21** | [`21_hydrology_synthesis_and_bathymetry.ipynb`](./21_hydrology_synthesis_and_bathymetry.ipynb) | Hợp nhất 4 nguồn: OSM, HydroSHEDS, Copernicus DEM, Đo sâu | ~2.0 MB | Nghiên cứu & Trực quan hóa tổng hợp: Mạng lưới sông, Hồ chứa, Ranh giới lưu vực, Địa hình DEM và Đo sâu trắc diện đáy sông (Bathymetry) |
| **22** | [`22_free_hydrology_data_sources_and_gap_filling.ipynb`](./22_free_hydrology_data_sources_and_gap_filling.ipynb) | Danh mục nguồn mở: FABDEM, MERIT Hydro, GEBCO, GeoDAR, SoilGrids, SWOT | ~1.4 MB | Bù đắp 6 khoảng trống dữ liệu thủy văn bằng các nguồn dữ liệu mở miễn phí toàn cầu & giải thuật hình thái thủy lực |
| **23** | [`23_high_precision_river_network.ipynb`](./23_high_precision_river_network.ipynb) | Mạng lưới sông uốn lượn Catmull-Rom Spline qua DEM 30m | ~1.1 MB | Tối ưu hóa mạng sông suối chuẩn xác cao: Tăng lên 34 nhánh, 1.736 điểm, bổ sung phân lưu Sông Tắc, Quán Trường, Sông Lu |
| **24** | [`24_satellite_flood_data_evaluation_and_application.ipynb`](./24_satellite_flood_data_evaluation_and_application.ipynb) | Đa nguồn: Sentinel-1 SAR, Sentinel-2 MSI, NASADEM, IoT | ~1.25 MB | Đánh giá tính toàn diện dữ liệu viễn thám vệ tinh; phân tích ứng dụng vào Mô phỏng lũ real-time (kích thước thực) & Cảnh báo Điểm ngập nguy hiểm (Dấu chấm đỏ) |

---

## 🧹 Ghi Chú Về Dọn Dẹp Dữ Liệu Trùng Lặp
Nhằm đảm bảo trang web hoạt động với hiệu năng cao nhất và mã nguồn tinh gọn:
1. **Loại bỏ bản sao `data/*.json`**: Đã xóa các file copy trùng lặp 100% tại thư mục `data/` (`dem_grid.json`, `hydrology_stations_unified.json`, `reservoirs_unified.json`, `rain_stations_unified.json`), giải phóng 17.8 MB. Web chỉ nạp từ `public/data/`.
2. **Loại bỏ file gộp `hydrology_stations_phase3.json`**: File này trước đây là bản sao ghép 32 trạm từ 3 file (04, 05, 06). Ứng dụng web đã được tối ưu để `TelemetryStreamService` sinh GeoJSON tự động, loại bỏ tải trùng lặp.
3. **Phân định rõ nhóm đối sánh**: Thư mục `public/data/hydro/` chỉ lưu trữ tài liệu đối sánh ngoại tuyến, không tải vào Web Runtime để giảm băng thông.

---

## 🖼️ Thư Viện Hình Ảnh Trực Quan Hóa (20 Biểu Đồ Minh Họa)
Tất cả biểu đồ minh họa độc lập được xuất ra định dạng `.png` độ phân giải cao tại thư mục [`notebooks/images/`](./images/):
- `01_nasadem_dem_raster.png` (Bản đồ suy luận mạng lưới sông hồ từ DEM)
- `01_nasadem_dem_raster_elevation.png` (Bản đồ độ cao số NASADEM 30m & Histogram cao trình)
- `01_nasadem_dem_raster_basins.png` (Phân tích cận cảnh 3 tiểu lưu vực & Trắc diện dọc cao trình)
- `01_nasadem_dem_raster_validation.png` (Bản đồ chồng lớp đối sánh không gian với Ground Truth FVM)
- `02_dem_elevation_grid.png`
- `03_hypsometric_elevation_bands.png`
- `04_rain_stations_unified.png`
- `05_hydrology_stations_unified.png`
- `06_reservoirs_unified.png`
- `07_flood_zones_unified.png`
- `08_evacuation_points_unified.png`
- `09_rivers_strahler_geojson.png`
- `10_hecras_flood_depth.png`
- `11_river_banks_dikes.png`
- `12_water_surface_poly.png`
- `13_river_bathymetry_sections.png`
- `14_glofas_forecast_timeline.png`
- `15_sentinel1_flood_extent.png`
- `16_hydrobasins_catchments.png`
- `17_hydrorivers_network.png`
- `18_gebco_bathymetry_zones.png`
- `19_quickosm_infrastructure.png`
- `20_river_corridors_3d.png`
- `21_figure1_river_stream_network.png` (Mạng lưới sông suối & Ranh giới lưu vực)
- `21_figure2_lakes_reservoirs_polygons.png` (Hồ chứa & Đa giác mặt nước)
- `21_figure3_copernicus_dem_overlay.png` (Chồng lớp Copernicus DEM 30m & Trắc dọc sông)
- `21_figure4_river_bathymetry_sections.png` (5 Trắc diện đo sâu đáy sông thực tế)
- `21_figure5_hydraulic_geometry_depth.png` (Tương quan Thủy lực & Đánh giá độ hoàn chỉnh)
- `22_figure1_gap_matrix_and_sources.png` (Sơ đồ 6 lỗ hổng dữ liệu & Nguồn mở bù đắp)
- `22_figure2_merit_hydro_vs_dem.png` (Hiệu chỉnh sai số tán rừng FABDEM / MERIT Hydro)
- `22_figure3_hydraulic_geometry_bathymetry.png` (Giải thuật tính độ sâu đáy sông Leopold-Maddock)
- `22_figure4_gebco_nearshore_bathymetry.png` (Đo sâu thềm lục địa & Cửa vịnh GEBCO 2023)
- `22_figure5_soilgrids_infiltration_cn.png` (Đặc tính thấm thổ nhưỡng SoilGrids & Đường cong lũ SCS-CN)
- `23_figure1_before_after_rivers.png` (So sánh mạng lưới thô cũ 242 điểm vs mạng chuẩn mới 1.736 điểm)
- `23_figure2_nha_trang_flood_diversion.png` (Cận cảnh phân lưu thoát lũ Sông Tắc & Sông Quán Trường)
- `23_figure3_sinuosity_and_hydraulics.png` (Phân tích chỉ số uốn khúc Sinuosity Index và mật độ điểm)
- `24_figure1_satellite_completeness_matrix.png` (Ma trận đánh giá 6 năng lực viễn thám vệ tinh vs IoT & độ trễ real-time)
- `24_figure2_sar_vs_realtime_flood_extent.png` (Vết ngập Sentinel-1 SAR & giải thuật phục hồi độ sâu ngập kích thước thực h=Z_water-Z_DEM)
- `24_figure3_hotspot_red_alert_extraction.png` (Trực quan hóa Điểm ngập nguy hiểm: dấu chấm đỏ nhấp nháy & ma trận thủy nguy cấp v x h)
- `24_figure4_integrated_realtime_pipeline.png` (Kiến trúc tích hợp 4 tầng: Vệ tinh + IoT + DEM + AI WebGL 3D)

---
*Bản quyền dữ liệu và mô hình: FVM 3D Hydrology & Flood Simulation - Khánh Hòa & Ninh Thuận*
