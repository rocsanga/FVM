"""
Script sinh dữ liệu GeoJSON cho Giai đoạn 6:
1. public/data/flood_zones_unified.json (Phân vùng ngập 10 năm, 50 năm, 100 năm và độ sâu ngập)
2. public/data/evacuation_points_unified.json (Điểm sơ tán khẩn cấp & Tuyến đường sơ tán an toàn)
Bao phủ toàn vùng Khánh Hòa - Ninh Thuận (8.500+ km2)
"""

import json
import os

# Đảm bảo thư mục public/data tồn tại
os.makedirs("public/data", exist_ok=True)

# ════════════════════════════════════════════════════════════════════════════
# 1. PHÂN VÙNG RỦI RO NGẬP LỤT ĐA CHU KỲ (10Y, 50Y, 100Y)
# ════════════════════════════════════════════════════════════════════════════
flood_features = []

# --- KỊCH BẢN 10 NĂM (P = 10%) - Ngập ven sông suối chính & đồng trũng hạ lưu ---
# Vĩnh Phương - Diên An (Khánh Hòa)
flood_features.append({
    "type": "Feature",
    "properties": {
        "id": "fz_10y_vinh_phuong",
        "name": "Vùng trũng hạ lưu Sông Cái Nha Trang (Vĩnh Phương - Vĩnh Thạnh)",
        "return_period": 10,
        "probability_pct": 10,
        "depth_class": "medium", # 0.5 - 1.5m
        "depth_range_m": "0.5 - 1.2m",
        "inundated_area_km2": 18.6,
        "affected_population": 14200,
        "basin": "Sông Cái Nha Trang",
        "region": "Khanh Hoa",
        "color": "#eab308" # Amber / Yellow
    },
    "geometry": {
        "type": "Polygon",
        "coordinates": [[
            [109.135, 12.260],
            [109.172, 12.265],
            [109.185, 12.290],
            [109.160, 12.305],
            [109.128, 12.285],
            [109.135, 12.260]
        ]]
    }
})

# Đồng bằng Diên Khánh (Khánh Hòa)
flood_features.append({
    "type": "Feature",
    "properties": {
        "id": "fz_10y_dien_khanh",
        "name": "Vùng đồng trũng Diên An - Diên Toàn - Diên Lạc",
        "return_period": 10,
        "probability_pct": 10,
        "depth_class": "low", # < 0.5m
        "depth_range_m": "0.3 - 0.7m",
        "inundated_area_km2": 14.2,
        "affected_population": 9800,
        "basin": "Sông Cái Nha Trang",
        "region": "Khanh Hoa",
        "color": "#38bdf8" # Sky blue
    },
    "geometry": {
        "type": "Polygon",
        "coordinates": [[
            [109.080, 12.235],
            [109.125, 12.240],
            [109.130, 12.265],
            [109.095, 12.275],
            [109.075, 12.250],
            [109.080, 12.235]
        ]]
    }
})

# Hạ lưu Sông Dinh Ninh Hòa (Khánh Hòa)
flood_features.append({
    "type": "Feature",
    "properties": {
        "id": "fz_10y_ninh_hoa",
        "name": "Hạ lưu Sông Dinh Ninh Hòa (Ninh Hiệp - Ninh Đa)",
        "return_period": 10,
        "probability_pct": 10,
        "depth_class": "medium",
        "depth_range_m": "0.6 - 1.4m",
        "inundated_area_km2": 16.5,
        "affected_population": 11500,
        "basin": "Sông Dinh Ninh Hòa",
        "region": "Khanh Hoa",
        "color": "#eab308"
    },
    "geometry": {
        "type": "Polygon",
        "coordinates": [[
            [109.110, 12.485],
            [109.155, 12.490],
            [109.175, 12.520],
            [109.140, 12.535],
            [109.105, 12.510],
            [109.110, 12.485]
        ]]
    }
})

# Đồng bằng Phan Rang - Cầu Đạo Long (Ninh Thuận)
flood_features.append({
    "type": "Feature",
    "properties": {
        "id": "fz_10y_phan_rang",
        "name": "Vùng trũng hạ lưu Sông Cái Phan Rang (TP Phan Rang - Cầu Đạo Long)",
        "return_period": 10,
        "probability_pct": 10,
        "depth_class": "medium",
        "depth_range_m": "0.5 - 1.3m",
        "inundated_area_km2": 21.4,
        "affected_population": 22400,
        "basin": "Sông Cái Phan Rang",
        "region": "Ninh Thuan",
        "color": "#eab308"
    },
    "geometry": {
        "type": "Polygon",
        "coordinates": [[
            [108.965, 11.545],
            [109.015, 11.550],
            [109.030, 11.580],
            [108.995, 11.595],
            [108.960, 11.570],
            [108.965, 11.545]
        ]]
    }
})

# Vùng trũng Sông Lu (Ninh Thuận)
flood_features.append({
    "type": "Feature",
    "properties": {
        "id": "fz_10y_song_lu",
        "name": "Hành lang thoát lũ Sông Lu (Phước Nam - Phước Dân)",
        "return_period": 10,
        "probability_pct": 10,
        "depth_class": "low",
        "depth_range_m": "0.4 - 0.9m",
        "inundated_area_km2": 15.8,
        "affected_population": 8900,
        "basin": "Sông Lu",
        "region": "Ninh Thuan",
        "color": "#38bdf8"
    },
    "geometry": {
        "type": "Polygon",
        "coordinates": [[
            [108.905, 11.440],
            [108.955, 11.455],
            [108.965, 11.485],
            [108.930, 11.500],
            [108.895, 11.470],
            [108.905, 11.440]
        ]]
    }
})


# --- KỊCH BẢN 50 NĂM (P = 2%) - Ngập sâu diện rộng hầu hết các xã trũng ---
flood_features.append({
    "type": "Feature",
    "properties": {
        "id": "fz_50y_song_cai_nha_trang",
        "name": "Ngập diện rộng toàn lưu vực hạ du Sông Cái Nha Trang (50 năm)",
        "return_period": 50,
        "probability_pct": 2,
        "depth_class": "high", # > 1.5m
        "depth_range_m": "1.5 - 2.8m",
        "inundated_area_km2": 45.2,
        "affected_population": 48500,
        "basin": "Sông Cái Nha Trang",
        "region": "Khanh Hoa",
        "color": "#f97316" # Orange
    },
    "geometry": {
        "type": "Polygon",
        "coordinates": [[
            [109.070, 12.220],
            [109.180, 12.235],
            [109.205, 12.295],
            [109.165, 12.330],
            [109.085, 12.310],
            [109.055, 12.255],
            [109.070, 12.220]
        ]]
    }
})

flood_features.append({
    "type": "Feature",
    "properties": {
        "id": "fz_50y_ninh_hoa",
        "name": "Ngập sâu cánh đồng Ninh Hòa - Đầm Nha Phu (50 năm)",
        "return_period": 50,
        "probability_pct": 2,
        "depth_class": "high",
        "depth_range_m": "1.4 - 2.5m",
        "inundated_area_km2": 38.7,
        "affected_population": 32100,
        "basin": "Sông Dinh Ninh Hòa",
        "region": "Khanh Hoa",
        "color": "#f97316"
    },
    "geometry": {
        "type": "Polygon",
        "coordinates": [[
            [109.085, 12.460],
            [109.185, 12.470],
            [109.215, 12.540],
            [109.155, 12.565],
            [109.075, 12.530],
            [109.085, 12.460]
        ]]
    }
})

flood_features.append({
    "type": "Feature",
    "properties": {
        "id": "fz_50y_phan_rang",
        "name": "Ngập sâu TP Phan Rang - Tháp Chàm & Ninh Hải - Ninh Phước (50 năm)",
        "return_period": 50,
        "probability_pct": 2,
        "depth_class": "high",
        "depth_range_m": "1.6 - 3.2m",
        "inundated_area_km2": 52.8,
        "affected_population": 65000,
        "basin": "Sông Cái Phan Rang",
        "region": "Ninh Thuan",
        "color": "#f97316"
    },
    "geometry": {
        "type": "Polygon",
        "coordinates": [[
            [108.930, 11.515],
            [109.040, 11.530],
            [109.065, 11.620],
            [108.985, 11.635],
            [108.915, 11.585],
            [108.930, 11.515]
        ]]
    }
})


# --- KỊCH BẢN 100 NĂM (P = 1%) - Lũ lịch sử cực đoan kết hợp triều cường & xả tràn hồ ---
flood_features.append({
    "type": "Feature",
    "properties": {
        "id": "fz_100y_khanh_hoa_mega",
        "name": "Đại hồng thủy 100 năm: Lưu vực liên hoàn Khánh Hòa (Sông Cái - Sông Dinh - Cam Lâm)",
        "return_period": 100,
        "probability_pct": 1,
        "depth_class": "extreme",
        "depth_range_m": "2.5 - 4.5m",
        "inundated_area_km2": 94.5,
        "affected_population": 118000,
        "basin": "Liên lưu vực Khánh Hòa",
        "region": "Khanh Hoa",
        "color": "#dc2626" # Deep Red
    },
    "geometry": {
        "type": "Polygon",
        "coordinates": [[
            [109.050, 12.180],
            [109.195, 12.200],
            [109.225, 12.340],
            [109.180, 12.580],
            [109.050, 12.560],
            [109.030, 12.350],
            [109.050, 12.180]
        ]]
    }
})

flood_features.append({
    "type": "Feature",
    "properties": {
        "id": "fz_100y_ninh_thuan_mega",
        "name": "Đại hồng thủy 100 năm: Trũng Phan Rang - Ninh Hải - Sông Lu cực đoan",
        "return_period": 100,
        "probability_pct": 1,
        "depth_class": "extreme",
        "depth_range_m": "2.8 - 4.8m",
        "inundated_area_km2": 88.6,
        "affected_population": 104500,
        "basin": "Liên lưu vực Sông Cái - Sông Lu",
        "region": "Ninh Thuan",
        "color": "#dc2626"
    },
    "geometry": {
        "type": "Polygon",
        "coordinates": [[
            [108.880, 11.410],
            [109.060, 11.450],
            [109.085, 11.660],
            [108.970, 11.680],
            [108.890, 11.610],
            [108.860, 11.490],
            [108.880, 11.410]
        ]]
    }
})

flood_zones_geojson = {
    "type": "FeatureCollection",
    "metadata": {
        "title": "Bản Đồ Phân Vùng Rủi Ro Ngập Lụt Đa Chu Kỳ Khánh Hòa - Ninh Thuận",
        "scenarios": ["10_year", "50_year", "100_year"],
        "depth_classes": {
            "low": "< 0.5m",
            "medium": "0.5 - 1.5m",
            "high": "1.5 - 2.5m",
            "extreme": "> 2.5m"
        },
        "total_zones": len(flood_features)
    },
    "features": flood_features
}

with open("public/data/flood_zones_unified.json", "w", encoding="utf-8") as f:
    json.dump(flood_zones_geojson, f, ensure_ascii=False, indent=2)

print(f"✅ Đã tạo tệp public/data/flood_zones_unified.json ({len(flood_features)} vùng ngập)")


# ════════════════════════════════════════════════════════════════════════════
# 2. ĐIỂM SƠ TÁN KHẨN CẤP & TUYẾN ĐƯỜNG SƠ TÁN AN TOÀN
# ════════════════════════════════════════════════════════════════════════════
evac_features = []

# --- DANH MỤC ĐIỂM TRÚ ẨN AN TOÀN (EMERGENCY SHELTERS - POINTS) ---
shelters = [
    # Khánh Hòa
    {
        "id": "shelter_kh_01",
        "name": "Trường ĐH Nha Trang (Khu đồi Lasan cao tầng)",
        "type": "university_shelter",
        "coords": [109.202, 12.268],
        "capacity_people": 4500,
        "elevation_safe_m": 42.0,
        "contact_phone": "0258.3831149",
        "address": "Số 02 Nguyễn Đình Chiểu, P. Vĩnh Thọ, TP. Nha Trang",
        "district": "TP. Nha Trang",
        "province": "Khanh Hoa",
        "supplies": "Điện dự phòng, nước sạch 7 ngày, y tế 24/7"
    },
    {
        "id": "shelter_kh_02",
        "name": "Trụ sở UBND Huyện Diên Khánh mới",
        "type": "government_shelter",
        "coords": [109.095, 12.258],
        "capacity_people": 2200,
        "elevation_safe_m": 24.5,
        "contact_phone": "0258.3850234",
        "address": "TT. Diên Khánh, Huyện Diên Khánh",
        "district": "Huyện Diên Khánh",
        "province": "Khanh Hoa",
        "supplies": "Kho lương thực dự phòng, xuồng cứu hộ 6 chiếc"
    },
    {
        "id": "shelter_kh_03",
        "name": "Trung tâm Văn hóa Thể thao TX. Ninh Hòa (Đồi Ninh Hiệp)",
        "type": "community_shelter",
        "coords": [109.125, 12.512],
        "capacity_people": 3000,
        "elevation_safe_m": 28.0,
        "contact_phone": "0258.3844211",
        "address": "Đường Trần Quý Cáp, TX. Ninh Hòa",
        "district": "TX. Ninh Hòa",
        "province": "Khanh Hoa",
        "supplies": "Máy phát điện công suất lớn, trạm tiếp nhận cứu trợ"
    },
    {
        "id": "shelter_kh_04",
        "name": "Bệnh viện Đa khoa Huyện Cam Lâm",
        "type": "hospital_shelter",
        "coords": [109.162, 12.062],
        "capacity_people": 1800,
        "elevation_safe_m": 18.5,
        "contact_phone": "0258.3981115",
        "address": "TT. Cam Đức, Huyện Cam Lâm",
        "district": "Huyện Cam Lâm",
        "province": "Khanh Hoa",
        "supplies": "Đội cấp cứu lưu động, cơ số thuốc ngập lụt"
    },
    {
        "id": "shelter_kh_05",
        "name": "Trụ sở BCH Quân sự Huyện Khánh Vĩnh",
        "type": "military_shelter",
        "coords": [108.895, 12.285],
        "capacity_people": 2500,
        "elevation_safe_m": 75.0,
        "contact_phone": "0258.3781205",
        "address": "TT. Khánh Vĩnh, Huyện Khánh Vĩnh",
        "district": "Huyện Khánh Vĩnh",
        "province": "Khanh Hoa",
        "supplies": "Xe lội nước đặc chủng, trực thăng cứu hộ bãi đáp"
    },

    # Ninh Thuận
    {
        "id": "shelter_nt_01",
        "name": "Nhà thi đấu Thể dục Thể thao Tỉnh Ninh Thuận",
        "type": "sports_complex",
        "coords": [108.992, 11.575],
        "capacity_people": 5000,
        "elevation_safe_m": 22.0,
        "contact_phone": "0259.3822730",
        "address": "Đường 16 Tháng 4, TP. Phan Rang - Tháp Chàm",
        "district": "TP. Phan Rang - Tháp Chàm",
        "province": "Ninh Thuan",
        "supplies": "Khu tạm trú khép kín, bếp dã chiến 10.000 suất/ngày"
    },
    {
        "id": "shelter_nt_02",
        "name": "Trường Cao đẳng Sư phạm Ninh Thuận (Khu Đồi Cao)",
        "type": "university_shelter",
        "coords": [108.975, 11.595],
        "capacity_people": 3200,
        "elevation_safe_m": 35.0,
        "contact_phone": "0259.3888320",
        "address": "Đường Bác Ái, Đô Vinh, TP. Phan Rang",
        "district": "TP. Phan Rang - Tháp Chàm",
        "province": "Ninh Thuan",
        "supplies": "Khu ký túc xá 4 tầng, trạm y tế"
    },
    {
        "id": "shelter_nt_03",
        "name": "Trụ sở Huyện ủy & UBND Huyện Ninh Hải",
        "type": "government_shelter",
        "coords": [109.035, 11.605],
        "capacity_people": 2000,
        "elevation_safe_m": 26.5,
        "contact_phone": "0259.3873114",
        "address": "TT. Khánh Hải, Huyện Ninh Hải",
        "district": "Huyện Ninh Hải",
        "province": "Ninh Thuan",
        "supplies": "Ca nô cao tốc tiếp cận vùng cô lập ven đầm Nại"
    },
    {
        "id": "shelter_nt_04",
        "name": "Trung tâm Y tế Huyện Ninh Phước",
        "type": "hospital_shelter",
        "coords": [108.948, 11.520],
        "capacity_people": 1600,
        "elevation_safe_m": 19.0,
        "contact_phone": "0259.3864506",
        "address": "TT. Phước Dân, Huyện Ninh Phước",
        "district": "Huyện Ninh Phước",
        "province": "Ninh Thuan",
        "supplies": "Trạm cấp cứu lũ sông Lu, máy lọc nước tinh khiết"
    },
    {
        "id": "shelter_nt_05",
        "name": "Trường Phổ thông Dân tộc Nội trú Bác Ái",
        "type": "school_shelter",
        "coords": [108.825, 11.815],
        "capacity_people": 1500,
        "elevation_safe_m": 95.0,
        "contact_phone": "0259.3840112",
        "address": "Xã Phước Đại, Huyện Bác Ái",
        "district": "Huyện Bác Ái",
        "province": "Ninh Thuan",
        "supplies": "Điểm tập kết cao tránh lũ quét sườn núi"
    }
]

for s in shelters:
    evac_features.append({
        "type": "Feature",
        "geometry": {
            "type": "Point",
            "coordinates": s["coords"]
        },
        "properties": {
            "id": s["id"],
            "feature_type": "shelter",
            "name": s["name"],
            "type": s["type"],
            "capacity_people": s["capacity_people"],
            "elevation_safe_m": s["elevation_safe_m"],
            "contact_phone": s["contact_phone"],
            "address": s["address"],
            "district": s["district"],
            "province": s["province"],
            "supplies": s["supplies"]
        }
    })


# --- TUYẾN ĐƯỜNG SƠ TÁN AN TOÀN (EVACUATION ROUTES - LINESTRINGS) ---
routes = [
    # Tuyến 1: Từ vùng trũng Vĩnh Phương về ĐH Nha Trang
    {
        "id": "route_kh_01",
        "name": "Tuyến sơ tán: Vĩnh Phương ➔ Đồi ĐH Nha Trang (QL1C)",
        "origin": "Vùng ngập sâu Vĩnh Phương",
        "destination": "ĐH Nha Trang (42m AMSL)",
        "distance_km": 5.4,
        "status": "safe",
        "priority": "Khẩn cấp 1",
        "elevation_profile": "Từ 3.5m lên 42m",
        "coords": [
            [109.155, 12.285],
            [109.172, 12.280],
            [109.188, 12.274],
            [109.202, 12.268]
        ]
    },
    # Tuyến 2: Từ Diên An về UBND Huyện Diên Khánh
    {
        "id": "route_kh_02",
        "name": "Tuyến sơ tán: Vùng trũng Diên An ➔ TT. Diên Khánh (Đường 23/10)",
        "origin": "Cánh đồng ngập Diên An",
        "destination": "UBND Huyện Diên Khánh (24.5m)",
        "distance_km": 4.1,
        "status": "safe",
        "priority": "Khẩn cấp 1",
        "elevation_profile": "Từ 5.0m lên 24.5m",
        "coords": [
            [109.112, 12.247],
            [109.105, 12.252],
            [109.095, 12.258]
        ]
    },
    # Tuyến 3: Từ đồng Ninh Hòa về Đồi Ninh Hiệp
    {
        "id": "route_kh_03",
        "name": "Tuyến sơ tán: Ven Sông Dinh ➔ Trung tâm Văn hóa Ninh Hòa",
        "origin": "Phường Ninh Đa trũng",
        "destination": "Đồi Ninh Hiệp (28m)",
        "distance_km": 3.8,
        "status": "safe",
        "priority": "Khẩn cấp 2",
        "elevation_profile": "Từ 4.8m lên 28.0m",
        "coords": [
            [109.145, 12.505],
            [109.135, 12.508],
            [109.125, 12.512]
        ]
    },
    # Tuyến 4: Từ vùng ngập Cầu Đạo Long về Nhà Thi Đấu Ninh Thuận
    {
        "id": "route_nt_01",
        "name": "Tuyến sơ tán: Cầu Đạo Long ➔ Nhà Thi Đấu Tỉnh (Đường Thống Nhất - 16/4)",
        "origin": "Hạ lưu Sông Cái Cầu Đạo Long",
        "destination": "Nhà Thi Đấu Thể Thao Tỉnh (22m)",
        "distance_km": 3.2,
        "status": "safe",
        "priority": "Khẩn cấp 1",
        "elevation_profile": "Từ 4.5m lên 22.0m",
        "coords": [
            [108.995, 11.565],
            [108.994, 11.570],
            [108.992, 11.575]
        ]
    },
    # Tuyến 5: Từ vùng ngập Phước Nam về TT. Phước Dân
    {
        "id": "route_nt_02",
        "name": "Tuyến sơ tán: Vùng ngập Sông Lu Phước Nam ➔ Trung tâm Y tế Phước Dân",
        "origin": "Vùng trũng Sông Lu Phước Nam",
        "destination": "TT Y Tế Ninh Phước (19m)",
        "distance_km": 6.8,
        "status": "safe",
        "priority": "Khẩn cấp 1",
        "elevation_profile": "Từ 6.8m lên 19.0m",
        "coords": [
            [108.925, 11.455],
            [108.935, 11.485],
            [108.948, 11.520]
        ]
    },
    # Tuyến 6: Từ Ninh Hải ven đầm Nại về Huyện ủy Ninh Hải
    {
        "id": "route_nt_03",
        "name": "Tuyến sơ tán: Vùng trũng Đầm Nại ➔ Trụ sở UBND Huyện Ninh Hải",
        "origin": "Tri Tủy - Đầm Nại trũng",
        "destination": "UBND Huyện Ninh Hải (26.5m)",
        "distance_km": 4.5,
        "status": "safe",
        "priority": "Khẩn cấp 2",
        "elevation_profile": "Từ 2.8m lên 26.5m",
        "coords": [
            [109.055, 11.595],
            [109.045, 11.600],
            [109.035, 11.605]
        ]
    }
]

for r in routes:
    evac_features.append({
        "type": "Feature",
        "geometry": {
            "type": "LineString",
            "coordinates": r["coords"]
        },
        "properties": {
            "id": r["id"],
            "feature_type": "evacuation_route",
            "name": r["name"],
            "origin": r["origin"],
            "destination": r["destination"],
            "distance_km": r["distance_km"],
            "status": r["status"],
            "priority": r["priority"],
            "elevation_profile": r["elevation_profile"]
        }
    })

evac_geojson = {
    "type": "FeatureCollection",
    "metadata": {
        "title": "Mạng Lưới Tuyến Sơ Tán An Toàn & Điểm Trú Ẩn Khẩn Cấp Khánh Hòa - Ninh Thuận",
        "total_shelters": len(shelters),
        "total_routes": len(routes),
        "total_capacity_people": sum(s["capacity_people"] for s in shelters)
    },
    "features": evac_features
}

with open("public/data/evacuation_points_unified.json", "w", encoding="utf-8") as f:
    json.dump(evac_geojson, f, ensure_ascii=False, indent=2)

print(f"✅ Đã tạo tệp public/data/evacuation_points_unified.json ({len(shelters)} điểm trú ẩn, {len(routes)} tuyến đường sơ tán)")

