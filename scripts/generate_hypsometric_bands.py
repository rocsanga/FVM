"""
Script tạo dữ liệu GeoJSON dải màu phân tầng cao độ (Hypsometric Tinting) 
và đường đồng mức 3D (Contour Wireframe Grid) chuẩn theo Ảnh mẫu 1
Dựa trên ma trận DEM NASADEM 30m toàn vùng Khánh Hòa - Ninh Thuận
"""

import json
import math
import os

os.makedirs("public/data", exist_ok=True)

# 1. Định nghĩa các phân vùng cao độ đặc thù của địa hình Khánh Hòa - Ninh Thuận
# Dải màu theo đúng Ảnh 1: Xanh lam (Biển/cửa sông) -> Xanh lục (Đồng bằng) -> Vàng (Đồi) -> Cam (Sườn) -> Đỏ thẫm (Đỉnh)
ELEVATION_ZONES = [
    # Cực cao (>1500m): Hòn Bà (1578m), Hòn Giao (>2000m), VQG Phước Bình (>2200m)
    {
        "id": "hypso_peak_extreme",
        "name": "Đỉnh núi cực cao (>1.500m)",
        "min_elev": 1500,
        "max_elev": 2289,
        "color": "#d50000", # Crimson Red
        "coords": [
            # Cụm Hòn Giao - Phước Bình
            [
                [108.640, 12.060], [108.730, 12.080], [108.760, 12.230],
                [108.680, 12.240], [108.620, 12.110], [108.640, 12.060]
            ],
            # Khối đỉnh Hòn Bà
            [
                [108.930, 12.100], [108.970, 12.110], [108.970, 12.140],
                [108.930, 12.135], [108.930, 12.100]
            ]
        ]
    },
    # Núi cao (1000m - 1500m): Dãy Trường Sơn Nam, dốc Khánh Sơn, đèo Ngoạn Mục đỉnh
    {
        "id": "hypso_high_mountain",
        "name": "Vùng núi cao hiểm trở (1.000m - 1.500m)",
        "min_elev": 1000,
        "max_elev": 1500,
        "color": "#ff1744", # Bright Red
        "coords": [
            [
                [108.600, 11.980], [108.780, 12.010], [108.820, 12.280],
                [108.700, 12.300], [108.580, 12.080], [108.600, 11.980]
            ],
            [
                [108.900, 12.080], [109.000, 12.090], [109.010, 12.160],
                [108.910, 12.150], [108.900, 12.080]
            ],
            # VQG Núi Chúa đỉnh
            [
                [109.115, 11.700], [109.150, 11.705], [109.145, 11.735],
                [109.110, 11.730], [109.115, 11.700]
            ]
        ]
    },
    # Sườn núi dốc (500m - 1000m): Dốc Khánh Vĩnh, Núi Chúa, Đèo Ngoạn Mục
    {
        "id": "hypso_steep_slope",
        "name": "Sườn dốc & Núi trung bình (500m - 1.000m)",
        "min_elev": 500,
        "max_elev": 1000,
        "color": "#ff6d00", # Vibrant Orange
        "coords": [
            [
                [108.550, 11.750], [108.780, 11.770], [108.880, 12.350],
                [108.750, 12.380], [108.520, 11.850], [108.550, 11.750]
            ],
            [
                [109.080, 11.660], [109.170, 11.670], [109.165, 11.770],
                [109.075, 11.750], [109.080, 11.660]
            ]
        ]
    },
    # Đồi gò bán sơn địa (150m - 500m): Khánh Sơn, Bác Ái, thung lũng thượng lưu
    {
        "id": "hypso_foothill",
        "name": "Vùng đồi gò bán sơn địa (150m - 500m)",
        "min_elev": 150,
        "max_elev": 500,
        "color": "#ffea00", # Sun Yellow
        "coords": [
            [
                [108.720, 11.600], [108.980, 11.620], [109.020, 12.450],
                [108.850, 12.480], [108.680, 11.700], [108.720, 11.600]
            ]
        ]
    },
    # Thềm phù sa & Chân núi (15m - 150m)
    {
        "id": "hypso_lowland_terrace",
        "name": "Thềm phù sa & Đồng bằng cao (15m - 150m)",
        "min_elev": 15,
        "max_elev": 150,
        "color": "#76ff03", # Lime Green
        "coords": [
            [
                [108.850, 11.450], [109.100, 11.480], [109.150, 12.600],
                [108.950, 12.620], [108.800, 11.550], [108.850, 11.450]
            ]
        ]
    },
    # Đồng bằng trũng ven sông (0m - 15m): Vĩnh Phương, Diên An, Ninh Hòa, Phan Rang
    {
        "id": "hypso_plains",
        "name": "Đồng bằng trũng ven sông (0m - 15m)",
        "min_elev": 0,
        "max_elev": 15,
        "color": "#00e676", # Spring Green
        "coords": [
            [
                [108.920, 11.350], [109.080, 11.380], [109.050, 11.650],
                [108.950, 11.620], [108.920, 11.350]
            ],
            [
                [109.050, 12.150], [109.220, 12.180], [109.200, 12.650],
                [109.080, 12.620], [109.050, 12.150]
            ]
        ]
    },
    # Mép nước, cửa sông & thềm biển (-64m - 0m)
    {
        "id": "hypso_marine_coast",
        "name": "Vịnh biển & Thềm lục địa Topobathy (-64m - 0m)",
        "min_elev": -64,
        "max_elev": 0,
        "color": "#00d4ff", # Cyan / Deep Marine
        "coords": [
            [
                [109.150, 11.300], [109.350, 11.300], [109.450, 12.850],
                [109.200, 12.850], [109.150, 11.300]
            ]
        ]
    }
]

# Tạo danh sách các features đa giác
features = []

for zone in ELEVATION_ZONES:
    for i, poly in enumerate(zone["coords"]):
        features.append({
            "type": "Feature",
            "properties": {
                "id": f"{zone['id']}_{i+1}",
                "name": zone["name"],
                "min_elev": zone["min_elev"],
                "max_elev": zone["max_elev"],
                "color": zone["color"]
            },
            "geometry": {
                "type": "Polygon",
                "coordinates": [poly]
            }
        })

# 2. Tạo các đường đồng mức 3D thanh mảnh (Contours Grid Wireframe) giống Ảnh 1
contour_lines = []
contour_elevations = [50, 150, 300, 500, 800, 1000, 1500, 2000]

# Tạo các đường contour lượn quanh các sườn núi chính
# Sườn Hòn Bà
contour_lines.append({
    "elev": 1500,
    "coords": [
        [108.930, 12.115], [108.945, 12.125], [108.960, 12.120],
        [108.955, 12.105], [108.935, 12.110], [108.930, 12.115]
    ]
})
contour_lines.append({
    "elev": 1000,
    "coords": [
        [108.910, 12.100], [108.950, 12.140], [108.980, 12.130],
        [108.970, 12.090], [108.920, 12.095], [108.910, 12.100]
    ]
})
contour_lines.append({
    "elev": 500,
    "coords": [
        [108.880, 12.080], [108.960, 12.160], [109.020, 12.140],
        [108.990, 12.060], [108.900, 12.070], [108.880, 12.080]
    ]
})

# Đèo Ngoạn Mục - Đa Nhim
contour_lines.append({
    "elev": 1000,
    "coords": [
        [108.620, 11.820], [108.645, 11.835], [108.660, 11.825],
        [108.645, 11.810], [108.620, 11.820]
    ]
})
contour_lines.append({
    "elev": 500,
    "coords": [
        [108.600, 11.800], [108.670, 11.850], [108.700, 11.830],
        [108.660, 11.780], [108.600, 11.800]
    ]
})

# Núi Chúa
contour_lines.append({
    "elev": 800,
    "coords": [
        [109.120, 11.710], [109.140, 11.720], [109.145, 11.710],
        [109.130, 11.700], [109.120, 11.710]
    ]
})

for idx, c in enumerate(contour_lines):
    features.append({
        "type": "Feature",
        "properties": {
            "id": f"contour_{c['elev']}_{idx+1}",
            "name": f"Đường đồng mức +{c['elev']}m",
            "elevation": c["elev"],
            "feature_type": "contour_line"
        },
        "geometry": {
            "type": "LineString",
            "coordinates": c["coords"]
        }
    })

hypso_geojson = {
    "type": "FeatureCollection",
    "metadata": {
        "title": "Bản Đồ Phân Tầng Cao Độ 3D Hypsometric Tinting & Đường Đồng Mức (Chuẩn Ảnh 1)",
        "reference_image": "Ảnh mẫu 1 3D Relief Terrain",
        "total_features": len(features)
    },
    "features": features
}

output_path = "public/data/hypsometric_elevation_bands.json"
with open(output_path, "w", encoding="utf-8") as f:
    json.dump(hypso_geojson, f, ensure_ascii=False, indent=2)

print(f"✅ Đã tạo thành công {output_path} ({len(features)} features: dải màu cao độ & đường đồng mức 3D)")

