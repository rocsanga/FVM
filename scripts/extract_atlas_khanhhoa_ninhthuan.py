"""
scripts/extract_atlas_khanhhoa_ninhthuan.py
========================================================================================
TRÍCH XUẤT DỮ LIỆU SÔNG HỒ KHÁNH HÒA - NINH THUẬN TỪ HYDROATLAS (LakeATLAS & RiverATLAS)
========================================================================================
- Nguồn dữ liệu:
    1. LakeATLAS_Data_v10_shp.zip (HydroLAKES / HydroATLAS v1.0)
    2. RiverATLAS_Data_v10_shp.zip (HydroRIVERS / HydroATLAS v1.0)
- Phạm vi trích xuất: Hành lang liên tỉnh Khánh Hòa & Ninh Thuận (BBOX: 108.50E - 109.68E, 11.28N - 12.86N)
- Kết quả xuất ra:
    + public/data/hydro/lakeatlas_khanhhoa_ninhthuan.geojson (31 hồ đập, đầm phá, mặt nước lớn)
    + public/data/hydro/riveratlas_khanhhoa_ninhthuan.geojson (1.256 đoạn sông suối đa cấp Strahler 1-5)
    + Đồng bộ sang dist/data/hydro/
    + Bổ sung mặt nước hồ vào khanhhoa_ninhthuan_water_surface_poly.geojson phục vụ hiển thị 3D WebGL
========================================================================================
"""

import os
import sys
import json
import math
import zipfile
import shapefile
import shutil

# UTF-8 stdout on Windows
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC_HYDRO_DIR = os.path.join(PROJECT_ROOT, 'public', 'data', 'hydro')
PUBLIC_HYDROLOGY_DIR = os.path.join(PROJECT_ROOT, 'public', 'data', 'hydrology')
DIST_HYDRO_DIR = os.path.join(PROJECT_ROOT, 'dist', 'data', 'hydro')
DIST_HYDROLOGY_DIR = os.path.join(PROJECT_ROOT, 'dist', 'data', 'hydrology')

for d in [PUBLIC_HYDRO_DIR, PUBLIC_HYDROLOGY_DIR, DIST_HYDRO_DIR, DIST_HYDROLOGY_DIR]:
    os.makedirs(d, exist_ok=True)

# Default Zip Paths
DEFAULT_LAKE_ZIP = r"C:\Users\Hoang Anh\Downloads\LakeATLAS_Data_v10_shp.zip"
DEFAULT_RIVER_ZIP = r"C:\Users\Hoang Anh\Downloads\RiverATLAS_Data_v10_shp.zip"
SCRATCH_DIR = r"C:\Users\Hoang Anh\.gemini\antigravity\brain\20ada7d6-bc1f-4d3f-b705-5cd909721014\scratch\atlas_data"

# Bounding box for Khanh Hoa and Ninh Thuan
BBOX = (108.50, 11.28, 109.68, 12.86)

# Danh mục các hồ, đập, đầm phá địa phương chuẩn xác để gán tên và thông tin chuyên sâu
LOCAL_WATER_BODIES = [
    # Khánh Hòa
    {"name": "Hồ Đá Bàn", "province": "Khánh Hòa", "district": "TX. Ninh Hòa", "type": "Hồ chứa thủy lợi", "coords": [109.1002, 12.6515], "design_cap_mcm": 81.0},
    {"name": "Hồ Suối Dầu", "province": "Khánh Hòa", "district": "Huyện Cam Lâm", "type": "Hồ chứa thủy lợi", "coords": [109.0878, 12.0965], "design_cap_mcm": 33.3},
    {"name": "Hồ Cam Ranh", "province": "Khánh Hòa", "district": "TP. Cam Ranh", "type": "Hồ chứa thủy lợi", "coords": [109.0552, 11.9298], "design_cap_mcm": 22.5},
    {"name": "Hồ Hoa Sơn", "province": "Khánh Hòa", "district": "Huyện Vạn Ninh", "type": "Hồ chứa thủy lợi", "coords": [109.1343, 12.6824], "design_cap_mcm": 22.0},
    {"name": "Hồ Suối Trầu", "province": "Khánh Hòa", "district": "TX. Ninh Hòa", "type": "Hồ chứa thủy lợi", "coords": [109.0321, 12.4999], "design_cap_mcm": 9.5},
    {"name": "Hồ Suối Sim", "province": "Khánh Hòa", "district": "TX. Ninh Hòa", "type": "Hồ chứa thủy lợi", "coords": [109.0219, 12.5755], "design_cap_mcm": 4.2},
    {"name": "Hồ Am Chúa", "province": "Khánh Hòa", "district": "Huyện Diên Khánh", "type": "Hồ chứa thủy lợi", "coords": [109.0964, 12.3143], "design_cap_mcm": 4.5},
    {"name": "Hồ Cây Sung", "province": "Khánh Hòa", "district": "Huyện Diên Khánh", "type": "Hồ chứa thủy lợi", "coords": [108.9814, 12.2276], "design_cap_mcm": 3.2},
    {"name": "Đầm Thủy Triều (Cam Lâm)", "province": "Khánh Hòa", "district": "Huyện Cam Lâm", "type": "Đầm phá ven biển", "coords": [109.198, 12.011], "design_cap_mcm": 15.0},
    {"name": "Vịnh Cam Ranh (Vùng Nước Phía Trong)", "province": "Khánh Hòa", "district": "TP. Cam Ranh", "type": "Vịnh mặt nước", "coords": [109.1202, 11.8967], "design_cap_mcm": 50.0},
    {"name": "Vịnh Vân Phong / Đầm Nha Phu", "province": "Khánh Hòa", "district": "TX. Ninh Hòa", "type": "Đầm ven vịnh biển", "coords": [109.2226, 12.5473], "design_cap_mcm": 30.0},
    {"name": "Hồ Sông Hinh (Giáp ranh Bắc Khánh Hòa)", "province": "Khánh Hòa / Phú Yên", "district": "Bắc Khánh Hòa", "type": "Hồ thủy điện lớn", "coords": [108.9615, 12.8799], "design_cap_mcm": 357.0},
    
    # Ninh Thuận
    {"name": "Hồ Đa Nhim (Đơn Dương)", "province": "Ninh Thuận / Lâm Đồng", "district": "Đơn Dương / Đèo Ngoạn Mục", "type": "Hồ thủy điện liên tỉnh", "coords": [108.6140, 11.8801], "design_cap_mcm": 165.0},
    {"name": "Đầm Nại", "province": "Ninh Thuận", "district": "Huyện Ninh Hải", "type": "Đầm phá nước lợ ven biển", "coords": [109.0276, 11.6239], "design_cap_mcm": 24.5},
    {"name": "Hồ Sông Sắt", "province": "Ninh Thuận", "district": "Huyện Bác Ái", "type": "Hồ chứa thủy lợi", "coords": [108.8729, 11.6408], "design_cap_mcm": 69.3},
    {"name": "Hồ Sông Trâu", "province": "Ninh Thuận", "district": "Huyện Thuận Bắc", "type": "Hồ chứa thủy lợi", "coords": [108.9688, 11.6718], "design_cap_mcm": 31.5},
    {"name": "Hồ Tân Giang", "province": "Ninh Thuận", "district": "Huyện Thuận Nam", "type": "Hồ chứa thủy lợi", "coords": [108.7425, 11.3271], "design_cap_mcm": 13.4},
    {"name": "Đầm Cà Ná", "province": "Ninh Thuận", "district": "Huyện Thuận Nam", "type": "Đầm phá ven biển", "coords": [108.8946, 11.3469], "design_cap_mcm": 9.1},
    {"name": "Hồ Lanh Ra", "province": "Ninh Thuận", "district": "Huyện Ninh Phước", "type": "Hồ chứa thủy lợi", "coords": [108.9989, 11.4099], "design_cap_mcm": 14.0},
    
    # Hồ chuẩn hóa bổ sung theo Google Maps
    {"name": "Hồ Ea Knốp (Ea Kar)", "province": "Đắk Lắk (Giáp ranh Khánh Hòa)", "district": "Huyện Ea Kar", "type": "Hồ thủy lợi lớn", "coords": [108.52573, 12.7939], "design_cap_mcm": 12.3},
    {"name": "Hồ Ea Đar (Ea Kar)", "province": "Đắk Lắk", "district": "Huyện Ea Kar", "type": "Hồ thủy lợi", "coords": [108.49756, 12.80455], "design_cap_mcm": 2.0},
    {"name": "Hồ C9 Cư Ni (Ea Kar)", "province": "Đắk Lắk", "district": "Huyện Ea Kar", "type": "Hồ thủy lợi", "coords": [108.49434, 12.78381], "design_cap_mcm": 2.1},
    {"name": "Hồ Ea Ksung (M'Đrắk)", "province": "Đắk Lắk", "district": "Huyện M'Đrắk", "type": "Hồ thủy lợi", "coords": [108.80676, 12.77118], "design_cap_mcm": 0.7},
    {"name": "Hồ Krông Jing (M'Đrắk)", "province": "Đắk Lắk", "district": "Huyện M'Đrắk", "type": "Hồ thủy lợi", "coords": [108.70029, 12.75978], "design_cap_mcm": 0.4},
    {"name": "Hồ Ea M'Đoan (M'Đrắk)", "province": "Đắk Lắk", "district": "Huyện M'Đrắk", "type": "Hồ thủy lợi", "coords": [108.75845, 12.73719], "design_cap_mcm": 1.0},
    {"name": "Hồ Đồi 500 (Xuân Phú - Ea Kar)", "province": "Đắk Lắk", "district": "Huyện Ea Kar", "type": "Hồ điều tiết", "coords": [108.56041, 12.73753], "design_cap_mcm": 0.9},
    {"name": "Hồ Krông Pách Thượng (Cư Yang)", "province": "Đắk Lắk (Giáp ranh Khánh Hòa)", "district": "Huyện Ea Kar / M'Đrắk", "type": "Hồ đại thủy lợi", "coords": [108.63087, 12.64923], "design_cap_mcm": 2.0},
    {"name": "Hồ Nước Ngọt (Bán đảo Cam Lập)", "province": "Khánh Hòa", "district": "TP. Cam Ranh", "type": "Hồ chứa nước ngọt bán đảo", "coords": [109.23366, 11.89781], "design_cap_mcm": 1.7},
    {"name": "Hồ Cay An (Tà Năng)", "province": "Lâm Đồng (Giáp ranh Ninh Thuận)", "district": "Huyện Đức Trọng / Đơn Dương", "type": "Hồ thủy lợi cao nguyên", "coords": [108.55642, 11.70816], "design_cap_mcm": 1.2},
]

def haversine_km(lon1, lat1, lon2, lat2):
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat/2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon/2)**2
    return 2 * R * math.atan2(math.sqrt(a), math.sqrt(1 - a))

def ensure_shapefiles(lake_zip=DEFAULT_LAKE_ZIP, river_zip=DEFAULT_RIVER_ZIP, extract_dir=SCRATCH_DIR):
    """Đảm bảo các tệp shapefile đã được giải nén sẵn sàng để đọc."""
    os.makedirs(extract_dir, exist_ok=True)
    lake_shp = os.path.join(extract_dir, 'LakeATLAS_v10_shp', 'LakeATLAS_v10_pol_east.shp')
    river_shp = os.path.join(extract_dir, 'RiverATLAS_v10_shp', 'RiverATLAS_v10_as.shp')

    if not os.path.exists(lake_shp):
        print(f"📦 Đang giải nén LakeATLAS từ {lake_zip}...")
        with zipfile.ZipFile(lake_zip) as z:
            for member in z.namelist():
                if 'LakeATLAS_v10_pol_east' in member:
                    z.extract(member, extract_dir)

    if not os.path.exists(river_shp):
        print(f"📦 Đang giải nén RiverATLAS từ {river_zip}...")
        with zipfile.ZipFile(river_zip) as z:
            for member in z.namelist():
                if 'RiverATLAS_v10_as' in member:
                    z.extract(member, extract_dir)

    return lake_shp, river_shp

def classify_river_reach(main_id, center, strahler):
    lon, lat = center
    if lat >= 12.15:
        prov = "Khánh Hòa"
    elif lat <= 11.82:
        prov = "Ninh Thuận"
    else:
        prov = "Khánh Hòa" if lon >= 109.05 else "Ninh Thuận"

    if main_id == 41362376:
        basin = "Lưu vực Sông Cái Nha Trang"
        riv_name = "Sông Cái Nha Trang" if strahler >= 4 else "Nhánh Sông Cái Nha Trang"
    elif main_id == 41373748:
        basin = "Lưu vực Sông Cái Phan Rang (Sông Dinh)"
        riv_name = "Sông Dinh Phan Rang" if strahler >= 4 else "Nhánh Sông Dinh Phan Rang"
    elif main_id == 41359078:
        basin = "Lưu vực Sông Dinh Ninh Hòa"
        riv_name = "Sông Dinh Ninh Hòa" if strahler >= 3 else "Nhánh Sông Dinh Ninh Hòa"
    elif main_id == 41386179:
        basin = "Tiểu lưu vực Sông Lu - Hồ Sông Than"
        riv_name = "Sông Lu" if strahler >= 3 else "Nhánh Sông Lu"
    elif main_id in [41392598, 41365542, 41368178, 41369565]:
        basin = "Tiểu lưu vực Vịnh Cam Ranh & Suối Dầu"
        riv_name = "Sông Suối Dầu / Ba Ngòi" if strahler >= 3 else "Suối Vùng Cam Ranh"
    elif main_id in [41354657, 41354097]:
        basin = "Tiểu lưu vực Vạn Ninh & Bán Đảo Hòn Gốm"
        riv_name = "Sông Vạn Giã" if strahler >= 2 else "Suối Vạn Ninh"
    elif main_id == 41373048:
        basin = "Lưu vực Bán khô hạn VQG Núi Chúa - Vịnh Vĩnh Hy"
        riv_name = "Suối VQG Núi Chúa"
    elif main_id in [41377741, 41378489]:
        basin = "Tiểu lưu vực Thuận Nam - Mũi Dinh - Cà Ná"
        riv_name = "Suối Cà Ná - Thuận Nam"
    elif main_id == 41347969:
        basin = "Lưu vực Thượng nguồn Sông Ba - Sông Hinh"
        riv_name = "Sông Hinh (Thượng nguồn)"
    else:
        if prov == "Khánh Hòa":
            basin = "Lưu vực Sông Suối Nội tỉnh Khánh Hòa"
            riv_name = f"Suối Thủy Văn Khánh Hòa (Cấp {strahler})"
        else:
            basin = "Lưu vực Sông Suối Nội tỉnh Ninh Thuận"
            riv_name = f"Suối Thủy Văn Ninh Thuận (Cấp {strahler})"

    return prov, basin, riv_name

def extract_lakes(lake_shp):
    print("=" * 80)
    print("🌊 1. ĐANG TRÍCH XUẤT DỮ LIỆU HỒ CHỨA & ĐẦM PHÁ TỪ LAKEATLAS (HYDROLAKES)...")
    print("=" * 80)

    sf = shapefile.Reader(lake_shp)
    features = []
    water_poly_entries = []

    fields_needed = [
        'Hylak_id', 'Lake_name', 'Lake_type', 'Grand_id', 'Lake_area',
        'Shore_len', 'Shore_dev', 'Vol_total', 'Depth_avg', 'Dis_avg',
        'Res_time', 'Elevation', 'Wshd_area', 'dor_pc_pva', 'pre_mm_syr',
        'for_pc_use', 'urb_pc_use'
    ]

    for i, s in enumerate(sf.iterShapes()):
        b = s.bbox
        if b[2] < BBOX[0] or b[0] > BBOX[2] or b[3] < BBOX[1] or b[1] > BBOX[3]:
            continue

        rec = sf.record(i)
        coords = s.points
        parts = list(s.parts) + [len(coords)]
        rings = []
        for p_idx in range(len(parts) - 1):
            ring = coords[parts[p_idx]:parts[p_idx+1]]
            rings.append([[round(float(pt[0]), 5), round(float(pt[1]), 5)] for pt in ring])

        center_lon = round((b[0] + b[2]) / 2, 5)
        center_lat = round((b[1] + b[3]) / 2, 5)

        # Match with known local lakes
        matched_local = None
        min_dist = 999.0
        for local in LOCAL_WATER_BODIES:
            d = haversine_km(center_lon, center_lat, local['coords'][0], local['coords'][1])
            if d < min_dist:
                min_dist = d
                matched_local = local

        if min_dist <= 5.5 and matched_local:
            lake_name = matched_local['name']
            province = matched_local['province']
            district = matched_local['district']
            lake_type_desc = matched_local['type']
        else:
            province = "Khánh Hòa" if center_lat >= 12.0 else "Ninh Thuận"
            district = "Vùng núi cao / Nội địa"
            ltype = rec['Lake_type']
            lake_type_desc = "Hồ chứa thủy điện" if ltype == 2 else ("Hồ tự nhiên" if ltype == 1 else "Hồ điều tiết")
            lake_name = f"Hồ Thủy văn #{rec['Hylak_id']} ({province})"

        hylak_id = int(rec['Hylak_id'])
        area_km2 = round(float(rec['Lake_area']), 2)
        vol_mcm = round(float(rec['Vol_total']), 2)
        depth_m = round(float(rec['Depth_avg']), 1)
        dis_cms = round(float(rec['Dis_avg']), 2)
        elev_m = round(float(rec['Elevation']), 1)
        res_time = round(float(rec['Res_time']), 1) if rec['Res_time'] else None
        shore_km = round(float(rec['Shore_len']), 1)
        wshd_km2 = round(float(rec['Wshd_area']), 1)

        prop = {
            'id': f"lake_atlas_{hylak_id}",
            'hylak_id': hylak_id,
            'name': lake_name,
            'province': province,
            'district': district,
            'lake_type': int(rec['Lake_type']),
            'water_body_type': lake_type_desc,
            'grand_id': int(rec['Grand_id']) if rec['Grand_id'] else 0,
            'area_km2': area_km2,
            'volume_mcm': vol_mcm,
            'depth_avg_m': depth_m,
            'dis_avg_cms': dis_cms,
            'elevation_m': elev_m,
            'res_time_days': res_time,
            'shore_len_km': shore_km,
            'watershed_area_km2': wshd_km2,
            'center_coordinates': [center_lon, center_lat],
            'bbox': [round(x, 5) for x in b],
            'source': 'HydroATLAS v1.0 (LakeATLAS / HydroLAKES)'
        }

        # Safe optional HydroATLAS attributes
        for attr, key in [('dor_pc_pva', 'dor_pc'), ('pre_mm_syr', 'annual_precip_mm'), ('for_pc_use', 'forest_pct'), ('urb_pc_use', 'urban_pct')]:
            if attr in rec:
                val = rec[attr]
                prop[key] = round(float(val), 1) if val is not None else None

        feature = {
            'type': 'Feature',
            'properties': prop,
            'geometry': {
                'type': 'Polygon' if len(rings) == 1 else 'MultiPolygon',
                'coordinates': rings if len(rings) == 1 else [rings]
            }
        }
        features.append(feature)

        # Mặt nước 3D cho khanhhoa_ninhthuan_water_surface_poly.geojson
        water_poly_entries.append({
            'type': 'Feature',
            'properties': {
                'id': f"water_poly_lake_{hylak_id}",
                'name': lake_name,
                'water_body_type': f"{lake_type_desc} (LakeATLAS)",
                'strahler': 6 if vol_mcm >= 20 else 5,
                'area_km2': area_km2,
                'volume_mcm': vol_mcm,
                'depth_m': depth_m,
                'mean_surface_ele_m': elev_m,
                'province': province,
                'is_carved_water_body': True,
                'color_hex': '#0284c7',
                'opacity': 0.88
            },
            'geometry': feature['geometry']
        })

    geojson_data = {
        'type': 'FeatureCollection',
        'metadata': {
            'title': 'Dữ Liệu Hồ Chứa, Thủy Điện & Đầm Phá Liên Tỉnh Khánh Hòa - Ninh Thuận',
            'source': 'HydroATLAS v1.0 (LakeATLAS_v10_pol_east)',
            'coordinate_system': 'EPSG:4326 (WGS84)',
            'total_lakes': len(features),
            'total_surface_area_km2': round(sum(f['properties']['area_km2'] for f in features), 2),
            'total_volume_mcm': round(sum(f['properties']['volume_mcm'] for f in features), 2),
            'extracted_at': '2026-11-16T15:30:00Z'
        },
        'features': features
    }

    out_public = os.path.join(PUBLIC_HYDRO_DIR, 'lakeatlas_khanhhoa_ninhthuan.geojson')
    out_dist = os.path.join(DIST_HYDRO_DIR, 'lakeatlas_khanhhoa_ninhthuan.geojson')
    for p in [out_public, out_dist]:
        with open(p, 'w', encoding='utf-8') as f:
            json.dump(geojson_data, f, ensure_ascii=False, indent=2)

    print(f"✅ Đã xuất {len(features)} hồ chứa & đầm phá sang:")
    print(f"   -> {out_public}")
    print(f"   -> {out_dist}")
    print(f"   📊 Tổng diện tích mặt nước: {geojson_data['metadata']['total_surface_area_km2']} km2 | Tổng dung tích: {geojson_data['metadata']['total_volume_mcm']} triệu m3")

    return water_poly_entries

def extract_rivers(river_shp):
    print("=" * 80)
    print("🌊 2. ĐANG TRÍCH XUẤT MẠNG LƯỚI SÔNG SUỐI TỪ RIVERATLAS (HYDRORIVERS)...")
    print("=" * 80)

    sf = shapefile.Reader(river_shp)
    features = []

    fields = ['HYRIV_ID', 'NEXT_DOWN', 'MAIN_RIV', 'ORD_STRA', 'ORD_CLAS', 'LENGTH_KM', 
              'DIST_DN_KM', 'DIST_UP_KM', 'CATCH_SKM', 'UPLAND_SKM', 'DIS_AV_CMS', 
              'dis_m3_pmn', 'dis_m3_pmx', 'ele_mt_cav', 'slp_dg_cav', 'dor_pc_pva',
              'run_mm_cyr', 'pre_mm_cyr']

    strahler_stats = {}
    total_length = 0.0

    for i, s in enumerate(sf.iterShapes()):
        b = s.bbox
        if b[2] < BBOX[0] or b[0] > BBOX[2] or b[3] < BBOX[1] or b[1] > BBOX[3]:
            continue

        rec = sf.record(i, fields=fields)
        coords = s.points
        parts = list(s.parts) + [len(coords)]
        lines = []
        for p_idx in range(len(parts) - 1):
            line = coords[parts[p_idx]:parts[p_idx+1]]
            lines.append([[round(float(pt[0]), 5), round(float(pt[1]), 5)] for pt in line])

        center = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]
        strahler = int(rec['ORD_STRA'])
        main_riv = int(rec['MAIN_RIV'])
        prov, basin, riv_name = classify_river_reach(main_riv, center, strahler)

        length_km = round(float(rec['LENGTH_KM']), 2)
        total_length += length_km
        strahler_stats[strahler] = strahler_stats.get(strahler, 0) + 1

        geom = {'type': 'LineString', 'coordinates': lines[0]} if len(lines) == 1 else {'type': 'MultiLineString', 'coordinates': lines}

        feature = {
            'type': 'Feature',
            'properties': {
                'id': f"riv_{rec['HYRIV_ID']}",
                'hyriv_id': int(rec['HYRIV_ID']),
                'name': f"{riv_name} (Đoạn #{rec['HYRIV_ID']})",
                'river_system': riv_name,
                'province': prov,
                'basin_name': basin,
                'strahler': strahler,
                'order_class': int(rec['ORD_CLAS']),
                'next_down': int(rec['NEXT_DOWN']),
                'main_riv': main_riv,
                'length_km': length_km,
                'dist_dn_km': round(float(rec['DIST_DN_KM']), 1),
                'dist_up_km': round(float(rec['DIST_UP_KM']), 1),
                'catchment_km2': round(float(rec['CATCH_SKM']), 2),
                'upland_km2': round(float(rec['UPLAND_SKM']), 1),
                'dis_av_cms': round(float(rec['DIS_AV_CMS']), 2),
                'dis_min_cms': round(float(rec['dis_m3_pmn']), 2) if rec['dis_m3_pmn'] is not None else None,
                'dis_max_cms': round(float(rec['dis_m3_pmx']), 2) if rec['dis_m3_pmx'] is not None else None,
                'elevation_m': round(float(rec['ele_mt_cav']), 1) if rec['ele_mt_cav'] is not None else None,
                'slope_deg': round(float(rec['slp_dg_cav']), 2) if rec['slp_dg_cav'] is not None else None,
                'annual_runoff_mm': round(float(rec['run_mm_cyr']), 1) if rec['run_mm_cyr'] is not None else None,
                'annual_precip_mm': round(float(rec['pre_mm_cyr']), 1) if rec['pre_mm_cyr'] is not None else None,
                'dor_pc': round(float(rec['dor_pc_pva']), 1) if rec['dor_pc_pva'] is not None else None,
                'source': 'HydroATLAS v1.0 (RiverATLAS_v10_as)'
            },
            'geometry': geom
        }
        features.append(feature)

    geojson_data = {
        'type': 'FeatureCollection',
        'metadata': {
            'title': 'Mạng Lưới Thủy Văn Sông Suối Chuẩn Hóa HydroATLAS Liên Tỉnh Khánh Hòa - Ninh Thuận',
            'source': 'HydroATLAS v1.0 (RiverATLAS_v10_as)',
            'coordinate_system': 'EPSG:4326 (WGS84)',
            'total_reaches': len(features),
            'total_length_km': round(total_length, 2),
            'strahler_distribution': strahler_stats,
            'extracted_at': '2026-11-16T15:30:00Z'
        },
        'features': features
    }

    out_public = os.path.join(PUBLIC_HYDRO_DIR, 'riveratlas_khanhhoa_ninhthuan.geojson')
    out_dist = os.path.join(DIST_HYDRO_DIR, 'riveratlas_khanhhoa_ninhthuan.geojson')
    for p in [out_public, out_dist]:
        with open(p, 'w', encoding='utf-8') as f:
            json.dump(geojson_data, f, ensure_ascii=False, indent=2)

    print(f"✅ Đã xuất {len(features)} đoạn sông suối sang:")
    print(f"   -> {out_public}")
    print(f"   -> {out_dist}")
    print(f"   📊 Tổng chiều dài: {geojson_data['metadata']['total_length_km']} km | Phân bố cấp Strahler: {strahler_stats}")

    return features

def update_water_surface_poly(water_poly_entries):
    print("=" * 80)
    print("🌊 3. ĐỒNG BỘ MẶT NƯỚC HỒ VÀO KHANHHOA_NINHTHUAN_WATER_SURFACE_POLY.GEOJSON...")
    print("=" * 80)

    poly_public = os.path.join(PUBLIC_HYDROLOGY_DIR, 'khanhhoa_ninhthuan_water_surface_poly.geojson')
    poly_dist = os.path.join(DIST_HYDROLOGY_DIR, 'khanhhoa_ninhthuan_water_surface_poly.geojson')

    existing_features = []
    if os.path.exists(poly_public):
        with open(poly_public, 'r', encoding='utf-8') as f:
            data = json.load(f)
            # Filter out any old lake_atlas features to prevent duplicates
            existing_features = [f for f in data.get('features', []) if 'lake_' not in f.get('properties', {}).get('id', '')]

    combined = existing_features + water_poly_entries

    updated_data = {
        'type': 'FeatureCollection',
        'metadata': {
            'title': 'Đa Giác Mặt Nước Sông Chính & Hồ Chứa Lớn (Khánh Hòa & Ninh Thuận)',
            'source': 'Sentinel-2 MNDWI Water Extraction & HydroATLAS LakeATLAS Polygons',
            'total_features': len(combined),
            'total_lakes': len(water_poly_entries),
            'total_river_polys': len(existing_features),
            'updated_at': '2026-11-16T15:30:00Z'
        },
        'features': combined
    }

    for p in [poly_public, poly_dist]:
        with open(p, 'w', encoding='utf-8') as f:
            json.dump(updated_data, f, ensure_ascii=False, indent=2)

    print(f"✅ Đã cập nhật mặt nước 3D ({len(combined)} đa giác: {len(existing_features)} đoạn sông + {len(water_poly_entries)} hồ chứa) sang:")
    print(f"   -> {poly_public}")
    print(f"   -> {poly_dist}")

def main():
    print("🚀 KHỞI ĐỘNG TIẾN TRÌNH TRÍCH XUẤT SÔNG HỒ KHÁNH HÒA - NINH THUẬN TỪ HYDROATLAS...")
    lake_shp, river_shp = ensure_shapefiles()
    water_poly_entries = extract_lakes(lake_shp)
    extract_rivers(river_shp)
    update_water_surface_poly(water_poly_entries)
    print("\n🎉 HOÀN TẤT 100% TIẾN TRÌNH TRÍCH XUẤT DỮ LIỆU SÔNG HỒ HYDROATLAS!")

if __name__ == '__main__':
    main()
