"""
Main runner: Tự động chạy toàn bộ 21 generators và sinh tệp notebooks/README.md
"""

import os
import sys

sys.path.insert(0, os.path.abspath("."))

import json
import io
import base64
import numpy as np

if sys.stdout.encoding != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

plt.rcParams['font.sans-serif'] = ['Segoe UI', 'Arial', 'DejaVu Sans']
plt.rcParams['axes.unicode_minus'] = False

OUTPUT_NB_DIR = "notebooks"
OUTPUT_IMG_DIR = os.path.join(OUTPUT_NB_DIR, "images")
os.makedirs(OUTPUT_IMG_DIR, exist_ok=True)

def build_notebook_dict(cells):
    return {
        "cells": cells,
        "metadata": {
            "kernelspec": {
                "display_name": "Python 3 (ipykernel)",
                "language": "python",
                "name": "python3"
            },
            "language_info": {
                "codemirror_mode": {"name": "ipython", "version": 3},
                "file_extension": ".py",
                "mimetype": "text/x-python",
                "name": "python",
                "nbformat": 4,
                "nbformat_minor": 5
            }
        },
        "nbformat": 4,
        "nbformat_minor": 5
    }

def md_cell(text):
    return {
        "cell_type": "markdown",
        "metadata": {},
        "source": [line + "\n" for line in text.strip().split("\n")]
    }

def code_cell(code_text, stdout_text="", fig=None, img_filename=None):
    outputs = []
    if stdout_text:
        outputs.append({
            "name": "stdout",
            "output_type": "stream",
            "text": [line + "\n" for line in stdout_text.strip().split("\n")]
        })
    if fig is not None:
        buf = io.BytesIO()
        fig.savefig(buf, format='png', dpi=120, bbox_inches='tight')
        buf.seek(0)
        img_bytes = buf.read()
        b64 = base64.b64encode(img_bytes).decode('utf-8')
        if img_filename:
            img_path = os.path.join(OUTPUT_IMG_DIR, img_filename)
            with open(img_path, 'wb') as f_img:
                f_img.write(img_bytes)
        outputs.append({
            "data": {
                "image/png": b64,
                "text/plain": ["<Figure size ...>"]
            },
            "metadata": {},
            "output_type": "display_data"
        })
        plt.close(fig)

    return {
        "cell_type": "code",
        "execution_count": 1,
        "metadata": {},
        "outputs": outputs,
        "source": [line + "\n" for line in code_text.strip().split("\n")]
    }

def main():
    print("=" * 80)
    print("🚀 BẮT ĐẦU SINH 21 NOTEBOOKS .IPYNB CHO 21 TỆP DỮ LIỆU NGUỒN FVM 3D")
    print("=" * 80)

    from scripts.generators_part1 import (
        gen_nb_01, gen_nb_02, gen_nb_03, gen_nb_04, gen_nb_05, gen_nb_06
    )
    from scripts.generators_part2 import (
        gen_nb_07, gen_nb_08, gen_nb_09, gen_nb_10, gen_nb_11, gen_nb_12, gen_nb_13, gen_nb_14
    )
    from scripts.generators_part3 import (
        gen_nb_15, gen_nb_16, gen_nb_17, gen_nb_18, gen_nb_19, gen_nb_20, gen_nb_21
    )

    print("\n--- Nhóm 1: Địa hình & Lưới DEM ---")
    gen_nb_01()
    gen_nb_02()
    gen_nb_03()

    print("\n--- Nhóm 2: Mạng Lưới Quan Trắc Viễn Trắc ---")
    gen_nb_04()
    gen_nb_05()
    gen_nb_06()

    print("\n--- Nhóm 3: Hồ Chứa & Quản Lý Đập ---")
    gen_nb_07()

    print("\n--- Nhóm 4: Thiên Tai & Sơ Tán Cứu Nạn ---")
    gen_nb_08()
    gen_nb_09()

    print("\n--- Nhóm 5: Thủy Văn Toàn Cầu & Viễn Thám ---")
    gen_nb_10()
    gen_nb_11()
    gen_nb_12()
    gen_nb_13()
    gen_nb_14()

    print("\n--- Nhóm 6: Thủy Lực & Mạng Sông Chi Tiết ---")
    gen_nb_15()
    gen_nb_16()
    gen_nb_17()
    gen_nb_18()
    gen_nb_19()
    gen_nb_20()
    gen_nb_21()

    print("\n--- Sinh tệp tổng mục lục README.md ---")
    create_readme_index()
    print("=" * 80)
    print("🎉 HOÀN THÀNH TOÀN BỘ 21 NOTEBOOKS VÀ CÁC BIỂU ĐỒ MINH HỌA XUẤT SẮC!")
    print("=" * 80)


def create_readme_index():
    readme_content = """# 📚 BỘ NOTEBOOK NGHIÊN CỨU & TRỰC QUAN HÓA TOÀN BỘ DỮ LIỆU NGUỒN FVM 3D
> **Hệ thống Bản đồ 3D Thủy văn, Địa hình & Mô phỏng ngập lụt liên tỉnh Khánh Hòa - Ninh Thuận**

---

## 📌 Tổng Quan
Mỗi tệp dữ liệu nguồn trong dự án FVM được trang bị **1 Notebook Jupyter (`.ipynb`) độc lập** nhằm:
1. **Khám phá & phân tích cấu trúc dữ liệu**: schema, định dạng, các trường thuộc tính.
2. **Trực quan hóa đồ thị**: biểu đồ thanh, phân bố histogram, đồ thị trắc diện, thủy đồ chuỗi thời gian và bản đồ vị trí.
3. **Định nghĩa vai trò & ứng dụng**: nêu rõ tệp dữ liệu là gì, dùng làm gì và ứng dụng trực tiếp trong phân hệ nào của dự án FVM 3D.
4. **Hiển thị tức thì (Pre-computed Outputs)**: Các biểu đồ, bảng chỉ số đã được render sẵn trong cell outputs (kèm ảnh lưu tại thư mục `notebooks/images/`).

---

## 📑 Danh Mục 21 Notebooks Theo 6 Nhóm Chuyên Đề

### 🏔️ Nhóm 1: Địa hình & Mô hình số độ cao (DEM)
| STT | Tệp Notebook | Tệp Nguồn Dữ Liệu | Dung Lượng | Vai Trò & Ứng Dụng FVM 3D |
| :---: | :--- | :--- | :---: | :--- |
| **01** | [`01_nasadem_dem_raster.ipynb`](./01_nasadem_dem_raster.ipynb) | `data/output_be.tif` | 16.8 MB | Raster NASADEM 30m gốc; sinh gạch Terrain-RGB 3D và đổ bóng Hillshade |
| **02** | [`02_dem_elevation_grid.ipynb`](./02_dem_elevation_grid.ipynb) | `public/data/khanhhoa_ninhthuan_dem_grid.json` | 950 KB | Lưới DEM 2D (699x519); truy vấn độ cao siêu tốc (<0.001ms) cho GeoAI |
| **03** | [`03_hypsometric_elevation_bands.ipynb`](./03_hypsometric_elevation_bands.ipynb) | `public/data/hypsometric_elevation_bands.json` | 13.5 KB | 18 đai cao phân tầng địa hình; cung cấp bảng màu Hypsometric Tinting 3D |

### 📡 Nhóm 2: Mạng lưới trạm quan trắc & Viễn trắc
| STT | Tệp Notebook | Tệp Nguồn Dữ Liệu | Dung Lượng | Vai Trò & Ứng Dụng FVM 3D |
| :---: | :--- | :--- | :---: | :--- |
| **04** | [`04_rain_stations_unified.ipynb`](./04_rain_stations_unified.ipynb) | `public/data/rain_stations_unified.json` | 7.5 KB | 13 trạm đo mưa tự động; kích hoạt kịch bản lũ cực đoan khi mưa >200mm |
| **05** | [`05_hydrology_stations_unified.ipynb`](./05_hydrology_stations_unified.ipynb) | `public/data/hydrology_stations_unified.json` | 8.1 KB | 9 trạm thủy văn cấp tỉnh; đối chiếu mực nước với 3 cấp Báo động lũ |
| **06** | [`06_hydrology_stations_phase3.ipynb`](./06_hydrology_stations_phase3.ipynb) | `public/data/hydrology_stations_phase3.json` | 19.0 KB | 32 điểm viễn trắc Phase 3; dòng lưu lượng nền 1.088 m³/s cho Telemetry |

### 🏞️ Nhóm 3: Công trình Hồ chứa & Thủy lợi
| STT | Tệp Notebook | Tệp Nguồn Dữ Liệu | Dung Lượng | Vai Trò & Ứng Dụng FVM 3D |
| :---: | :--- | :--- | :---: | :--- |
| **07** | [`07_reservoirs_unified.ipynb`](./07_reservoirs_unified.ipynb) | `public/data/reservoirs_unified.json` | 12.3 KB | 10 hồ đập lớn (568 triệu m³); mô phỏng xả lũ khẩn cấp và cắt lũ hạ du |

### 🏥 Nhóm 4: Rủi ro thiên tai & Sơ tán cứu nạn
| STT | Tệp Notebook | Tệp Nguồn Dữ Liệu | Dung Lượng | Vai Trò & Ứng Dụng FVM 3D |
| :---: | :--- | :--- | :---: | :--- |
| **08** | [`08_flood_zones_unified.ipynb`](./08_flood_zones_unified.ipynb) | `public/data/flood_zones_unified.json` | 11.3 KB | 10 vùng ngập trọng điểm (RP10-RP100); dựng khối ngập 3D Polygon Extrusion |
| **09** | [`09_evacuation_points_unified.ipynb`](./09_evacuation_points_unified.ipynb) | `public/data/evacuation_points_unified.json` | 12.2 KB | 10 điểm trú ẩn (27.300 người) & 6 hành lang sơ tán; dẫn đường cứu nạn |

### 🛰️ Nhóm 5: Thủy văn toàn cầu & Vệ tinh viễn thám
| STT | Tệp Notebook | Tệp Nguồn Dữ Liệu | Dung Lượng | Vai Trò & Ứng Dụng FVM 3D |
| :---: | :--- | :--- | :---: | :--- |
| **10** | [`10_glofas_forecast_timeline.ipynb`](./10_glofas_forecast_timeline.ipynb) | `public/data/hydro/glofas_forecast_timeline.json` | 22.8 KB | Dự báo dòng chảy 10 ngày Copernicus GloFAS; thanh trượt thời gian tương lai |
| **11** | [`11_sentinel1_flood_extent.ipynb`](./11_sentinel1_flood_extent.ipynb) | `public/data/hydro/sentinel1_flood_extent.json` | 4.7 KB | Vết ngập vệ tinh Radar Sentinel-1 SAR xuyên mây; nhãn Ground Truth GeoAI |
| **12** | [`12_hydrobasins_catchments.ipynb`](./12_hydrobasins_catchments.ipynb) | `public/data/hydro/hydrobasins_khanhhoa_ninhthuan.json` | 6.7 KB | 6 tiểu lưu vực HydroBASINS; đường phân thủy hứng mưa và thời gian tập trung lũ |
| **13** | [`13_hydrorivers_network.ipynb`](./13_hydrorivers_network.ipynb) | `public/data/hydro/hydrorivers_khanhhoa_ninhthuan.json` | 8.2 KB | Mạng lưới sông HydroRIVERS toàn cầu; liên kết hình học các nhánh sông 3D |
| **14** | [`14_gebco_bathymetry_zones.ipynb`](./14_gebco_bathymetry_zones.ipynb) | `public/data/hydro/gebco_bathymetry_zones.json` | 4.7 KB | 5 vùng đo sâu thềm lục địa GEBCO; điều kiện biên triều cường & sóng dâng |

### 💧 Nhóm 6: Thủy lực hở & Mạng lưới sông chi tiết
| STT | Tệp Notebook | Tệp Nguồn Dữ Liệu | Dung Lượng | Vai Trò & Ứng Dụng FVM 3D |
| :---: | :--- | :--- | :---: | :--- |
| **15** | [`15_quickosm_infrastructure.ipynb`](./15_quickosm_infrastructure.ipynb) | `public/data/hydro/quickosm_infrastructure.json` | 6.4 KB | 9 công trình cầu cống, bệnh viện OSM; kiểm tra tĩnh không thông thuyền & ngập cầu |
| **16** | [`16_river_corridors_3d.ipynb`](./16_river_corridors_3d.ipynb) | `public/data/hydro/river_corridors_3d.json` | 4.3 KB | 2 hành lang thoát lũ chiến lược (108km); trích xuất mặt cắt địa hình đa tuyến |
| **17** | [`17_hecras_flood_depth.ipynb`](./17_hecras_flood_depth.ipynb) | `public/data/hydrology/khanhhoa_ninhthuan_flood_depth_hecras.geojson` | 48.5 KB | 21 đa giác ngập mô phỏng HEC-RAS 2D; trường độ sâu ngập chi tiết từng xã/phường |
| **18** | [`18_rivers_strahler_geojson.ipynb`](./18_rivers_strahler_geojson.ipynb) | `public/data/hydrology/khanhhoa_ninhthuan_rivers_strahler.geojson` | 17.8 KB | 18 đoạn sông phân cấp Strahler (cấp 1-7); tạo hiệu ứng hạt nước động 3D |
| **19** | [`19_river_banks_dikes.ipynb`](./19_river_banks_dikes.ipynb) | `public/data/hydrology/khanhhoa_ninhthuan_river_banks.geojson` | 28.2 KB | 30 đoạn đê kè bờ tả/bờ hữu; thuật toán kiểm tra tràn đỉnh đê (overtopping) |
| **20** | [`20_river_bathymetry_sections.ipynb`](./20_river_bathymetry_sections.ipynb) | `public/data/hydrology/khanhhoa_ninhthuan_river_bathymetry.json` | 6.8 KB | 5 trạm trắc diện lòng dẫn đo sâu; tính toán thủy lực Manning 1D (Q, A, P, R) |
| **21** | [`21_water_surface_polygons.ipynb`](./21_water_surface_poly.geojson) | `public/data/hydrology/khanhhoa_ninhthuan_water_surface_poly.geojson` | 24.5 KB | 19 đa giác mặt nước tĩnh cơ sở; Shader phản chiếu ánh sáng và sóng nước 3D |

---

## 🖼️ Thư Viện Hình Ảnh Trực Quan Hóa
Tất cả biểu đồ minh họa độc lập được xuất ra định dạng `.png` độ phân giải cao tại thư mục [`notebooks/images/`](./images/):
- `01_nasadem_dem_raster.png`
- `02_dem_elevation_grid.png`
- `03_hypsometric_elevation_bands.png`
- `04_rain_stations_unified.png`
- `05_hydrology_stations_unified.png`
- `06_hydrology_stations_phase3.png`
- `07_reservoirs_unified.png`
- `08_flood_zones_unified.png`
- `09_evacuation_points_unified.png`
- `10_glofas_forecast_timeline.png`
- `11_sentinel1_flood_extent.png`
- `12_hydrobasins_khanhhoa_ninhthuan.png`
- `13_hydrorivers_network.png`
- `14_gebco_bathymetry_zones.png`
- `15_quickosm_infrastructure.png`
- `16_river_corridors_3d.png`
- `17_hecras_flood_depth.png`
- `18_rivers_strahler_geojson.png`
- `19_river_banks_dikes.png`
- `20_river_bathymetry_sections.png`
- `21_water_surface_poly.png`

---
*Bản quyền dữ liệu và mô hình: FVM 3D Hydrology & Flood Simulation - Khánh Hòa & Ninh Thuận*
"""
    with open(os.path.join(OUTPUT_NB_DIR, "README.md"), "w", encoding="utf-8") as f:
        f.write(readme_content)
    print("Generated: notebooks/README.md")

if __name__ == "__main__":
    main()
