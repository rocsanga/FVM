"""
scripts/process_gebco_topobathy.py
Trích xuất và chuẩn hóa dữ liệu đo sâu ven bờ GEBCO 2026 Grid 
(Vịnh Nha Trang, Vịnh Cam Ranh, Vịnh Phan Rang, Vịnh Vân Phong, Cà Ná)
cho Hệ Thống Bản Đồ 3D Thủy Văn & Thoát Lũ FVM (Khánh Hòa - Ninh Thuận).
"""

import os
import sys
import json
import numpy as np

# Ensure utf-8
if sys.stdout.encoding != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

ASCII_PATH = r"data\gebco\gebco_2026_n13.204_s10.741_w108.029_e110.535_ascii.asc"
OUTPUT_PATH = r"public\data\hydro\gebco_coastal_bathymetry_zones.json"

# Danh mục các vịnh & cửa sông chiến lược ven biển Khánh Hòa - Ninh Thuận
COASTAL_ZONES = [
    {
        "id": "gebco_nha_trang_bay",
        "name": "Cửa Sông Cái & Vịnh Nha Trang",
        "zone_type": "estuary_deep_bay",
        "province": "Khánh Hòa",
        "river_system": "Sông Cái Nha Trang",
        "mouth_name": "Cửa Lớn - Cửa Bé",
        "bbox": [109.180, 12.160, 109.340, 12.320], # [min_lon, min_lat, max_lon, max_lat]
        "color": "#0284c7",
        "description": "Vùng cửa sông chính thoát lũ TP. Nha Trang và Diên Khánh ra vịnh biển sâu"
    },
    {
        "id": "gebco_cam_ranh_bay",
        "name": "Vịnh Cam Ranh & Đầm Thủy Triều",
        "zone_type": "deep_harbor_lagoon",
        "province": "Khánh Hòa",
        "river_system": "Suối Dầu - Sông Cạn",
        "mouth_name": "Cửa Hẹp Cam Ranh",
        "bbox": [109.080, 11.820, 109.280, 12.060],
        "color": "#1d4ed8",
        "description": "Quân cảng nước sâu tự nhiên và hồ đầm tiêu thoát lũ phía Nam Khánh Hòa"
    },
    {
        "id": "gebco_phan_rang_bay",
        "name": "Cửa Sông Dinh & Vịnh Phan Rang",
        "zone_type": "river_mouth_coastal",
        "province": "Ninh Thuận",
        "river_system": "Sông Dinh Phan Rang",
        "mouth_name": "Cửa Đông Hải - An Hải",
        "bbox": [108.970, 11.500, 109.100, 11.640],
        "color": "#0ea5e9",
        "description": "Cửa thoát lũ chính của toàn bộ lưu vực Sông Dinh và Ninh Phước"
    },
    {
        "id": "gebco_van_phong_bay",
        "name": "Vịnh Vân Phong & Cửa Vạn Giã",
        "zone_type": "open_deep_bay",
        "province": "Khánh Hòa",
        "river_system": "Sông Lốt - Sông Bút",
        "mouth_name": "Cửa Lạch Cổ Cò",
        "bbox": [109.180, 12.500, 109.460, 12.850],
        "color": "#0369a1",
        "description": "Vịnh nước sâu phía Bắc tỉnh Khánh Hòa, tiếp giáp Đèo Cả"
    },
    {
        "id": "gebco_ca_na_coastal",
        "name": "Vùng Biển Nước Sâu Cà Ná - Mũi Dinh",
        "zone_type": "open_coastal_trench",
        "province": "Ninh Thuận",
        "river_system": "Sông Quao",
        "mouth_name": "Cửa Cà Ná",
        "bbox": [108.780, 11.280, 109.050, 11.450],
        "color": "#1e3a8a",
        "description": "Khu vực có sườn thềm lục địa dốc đứng nhất duyên hải Nam Trung Bộ"
    }
]

def main():
    print(f"-> Bắt đầu đọc tệp lưới GEBCO 2026: {ASCII_PATH}")
    if not os.path.exists(ASCII_PATH):
        print(f"LỖI: Không tìm thấy tệp {ASCII_PATH}")
        sys.exit(1)

    with open(ASCII_PATH, 'r', encoding='utf-8') as f:
        header = {}
        for _ in range(6):
            k, v = f.readline().split()
            header[k] = float(v)
        ncols = int(header['ncols'])
        nrows = int(header['nrows'])
        xll = header['xllcorner']
        yll = header['yllcorner']
        cellsize = header['cellsize']
        print(f"   Kích thước lưới: {ncols} x {nrows}, Cell size: {cellsize:.6f}° (~{cellsize*111:.2f} km)")
        data = np.loadtxt(f)

    # Tọa độ các trục
    lons = xll + np.arange(ncols) * cellsize
    # Dữ liệu ASCII lưu từ trên xuống dưới (North -> South)
    lats = (yll + nrows * cellsize) - np.arange(nrows) * cellsize

    features = []
    for zone in COASTAL_ZONES:
        min_lon, min_lat, max_lon, max_lat = zone['bbox']
        # Lấy mask các ô nằm trong bbox
        col_idx = np.where((lons >= min_lon) & (lons <= max_lon))[0]
        row_idx = np.where((lats >= min_lat) & (lats <= max_lat))[0]

        if len(col_idx) == 0 or len(row_idx) == 0:
            continue

        sub_data = data[row_idx.min():row_idx.max()+1, col_idx.min():col_idx.max()+1]
        sea_depths = sub_data[sub_data < 0]

        if len(sea_depths) == 0:
            continue

        min_depth = float(np.min(sea_depths))
        mean_depth = float(np.mean(sea_depths))
        p10_depth = float(np.percentile(sea_depths, 10))
        p50_depth = float(np.percentile(sea_depths, 50))
        nearshore_depth = float(np.percentile(sea_depths, 90)) # Vùng nước nông mép bờ

        # Tạo polygon bao quanh vùng bbox
        poly_coords = [
            [round(min_lon, 4), round(max_lat, 4)],
            [round(max_lon, 4), round(max_lat, 4)],
            [round(max_lon, 4), round(min_lat, 4)],
            [round(min_lon, 4), round(min_lat, 4)],
            [round(min_lon, 4), round(max_lat, 4)]
        ]

        # Đánh giá rủi ro nghẽn lũ do triều dâng
        if mean_depth > -15.0:
            surge_risk = "very_high"
            flow_resist = "high"
        elif mean_depth > -25.0:
            surge_risk = "high"
            flow_resist = "medium"
        else:
            surge_risk = "moderate"
            flow_resist = "low"

        feature = {
            "type": "Feature",
            "properties": {
                "id": zone["id"],
                "name": zone["name"],
                "zone_type": zone["zone_type"],
                "province": zone["province"],
                "river_system": zone["river_system"],
                "mouth_name": zone["mouth_name"],
                "depth_min_m": round(min_depth, 1),
                "depth_mean_m": round(mean_depth, 1),
                "depth_p10_m": round(p10_depth, 1),
                "depth_p50_m": round(p50_depth, 1),
                "depth_nearshore_m": round(nearshore_depth, 1),
                "soundings_count": int(len(sea_depths)),
                "tidal_range_m": 1.85 if zone["province"] == "Khánh Hòa" else 2.1,
                "storm_surge_risk": surge_risk,
                "flow_resistance": flow_resist,
                "color": zone["color"],
                "description": zone["description"],
                "source": "GEBCO 2026 Grid (15 arc-sec measured)"
            },
            "geometry": {
                "type": "Polygon",
                "coordinates": [poly_coords]
            }
        }
        features.append(feature)
        print(f"   -> {zone['name']}: {len(sea_depths):,} điểm đo sâu | Min: {min_depth:.1f}m | Mean: {mean_depth:.1f}m | Mép bờ: {nearshore_depth:.1f}m")

    output_geojson = {
        "type": "FeatureCollection",
        "metadata": {
            "title": "GEBCO 2026 Coastal Bathymetry Zones - Khanh Hoa & Ninh Thuan",
            "source": "IHO-IOC GEBCO 2026 Grid",
            "resolution": "15 arc-second (~450m)",
            "total_zones": len(features),
            "generated_at": "2026-11-18"
        },
        "features": features
    }

    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
    with open(OUTPUT_PATH, 'w', encoding='utf-8') as f:
        json.dump(output_geojson, f, ensure_ascii=False, indent=2)

    print(f"✅ Đã xuất thành công tệp: {OUTPUT_PATH} ({os.path.getsize(OUTPUT_PATH):,} bytes)")

if __name__ == "__main__":
    main()
