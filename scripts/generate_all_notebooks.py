"""
Main runner: Tự động chạy toàn bộ 20 generators và sinh tệp notebooks/README.md
Đã tinh chỉnh theo đúng dữ liệu hiện có trong hệ thống FVM 3D (Đã loại bỏ dữ liệu trùng lặp).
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
    print("🚀 BẮT ĐẦU SINH 20 NOTEBOOKS .IPYNB THEO ĐÚNG DỮ LIỆU HIỆN CÓ CỦA FVM 3D")
    print("=" * 80)

    from scripts.generators_operational import (
        gen_nb_01, gen_nb_02, gen_nb_03, gen_nb_04, gen_nb_05, gen_nb_06,
        gen_nb_07, gen_nb_08, gen_nb_09, gen_nb_10, gen_nb_11, gen_nb_12, gen_nb_13
    )
    from scripts.generators_benchmarks import (
        gen_nb_14, gen_nb_15, gen_nb_16, gen_nb_17, gen_nb_18, gen_nb_19, gen_nb_20
    )

    print("\n--- PHẦN 1: DỮ LIỆU VẬN HÀNH WEB 3D CỐT LÕI (STT 01 - 13) ---")
    gen_nb_01()
    gen_nb_02()
    gen_nb_03()
    gen_nb_04()
    gen_nb_05()
    gen_nb_06()
    gen_nb_07()
    gen_nb_08()
    gen_nb_09()
    gen_nb_10()
    gen_nb_11()
    gen_nb_12()
    gen_nb_13()

    print("\n--- PHẦN 2: DỮ LIỆU ĐỐI SÁNH & KIỂM ĐỊNH TOÀN CẦU (STT 14 - 20) ---")
    gen_nb_14()
    gen_nb_15()
    gen_nb_16()
    gen_nb_17()
    gen_nb_18()
    gen_nb_19()
    gen_nb_20()

    print("\n--- Sinh tệp mục lục chuẩn xác README.md ---")
    create_readme_index()
    print("=" * 80)
    print("🎉 HOÀN THÀNH TOÀN BỘ 20 NOTEBOOKS VÀ CÁC BIỂU ĐỒ MINH HỌA XUẤT SẮC!")
    print("=" * 80)


def create_readme_index():
    readme_content = """# 📚 BỘ NOTEBOOK NGHIÊN CỨU & TRỰC QUAN HÓA DỮ LIỆU CHUẨN FVM 3D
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
| **01** | [`01_nasadem_dem_raster.ipynb`](./01_nasadem_dem_raster.ipynb) | `data/output_be.tif` | 17.2 MB | Raster GeoTIFF NASADEM 30m gốc; nguồn trích xuất ma trận cao độ và đổ bóng Hillshade |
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

---

## 🧹 Ghi Chú Về Dọn Dẹp Dữ Liệu Trùng Lặp
Nhằm đảm bảo trang web hoạt động với hiệu năng cao nhất và mã nguồn tinh gọn:
1. **Loại bỏ bản sao `data/*.json`**: Đã xóa các file copy trùng lặp 100% tại thư mục `data/` (`dem_grid.json`, `hydrology_stations_unified.json`, `reservoirs_unified.json`, `rain_stations_unified.json`), giải phóng 17.8 MB. Web chỉ nạp từ `public/data/`.
2. **Loại bỏ file gộp `hydrology_stations_phase3.json`**: File này trước đây là bản sao ghép 32 trạm từ 3 file (04, 05, 06). Ứng dụng web đã được tối ưu để `TelemetryStreamService` sinh GeoJSON tự động, loại bỏ tải trùng lặp.
3. **Phân định rõ nhóm đối sánh**: Thư mục `public/data/hydro/` chỉ lưu trữ tài liệu đối sánh ngoại tuyến, không tải vào Web Runtime để giảm băng thông.

---

## 🖼️ Thư Viện Hình Ảnh Trực Quan Hóa (20 Biểu Đồ Minh Họa)
Tất cả biểu đồ minh họa độc lập được xuất ra định dạng `.png` độ phân giải cao tại thư mục [`notebooks/images/`](./images/):
- `01_nasadem_dem_raster.png`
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

---
*Bản quyền dữ liệu và mô hình: FVM 3D Hydrology & Flood Simulation - Khánh Hòa & Ninh Thuận*
"""
    with open(os.path.join(OUTPUT_NB_DIR, "README.md"), "w", encoding="utf-8") as f:
        f.write(readme_content)
    print("Generated: notebooks/README.md")

if __name__ == "__main__":
    main()
