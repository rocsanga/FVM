"""
scripts/generate_khanhhoa_boundary.py
Chuẩn hóa ranh giới và 65 Đơn vị hành chính cấp xã của Tỉnh Khánh Hòa mới
Theo Nghị quyết 202/2025/QH15 và Nghị quyết 1667/NQ-UBTVQH15 (Áp dụng từ 01/07/2025):
- Sáp nhập tỉnh Khánh Hòa và Ninh Thuận thành 1 Tỉnh Khánh Hòa mới
- Chuyển sang mô hình chính quyền địa phương 2 cấp (không còn cấp huyện)
- Toàn tỉnh gồm 65 đơn vị hành chính: 48 xã, 16 phường, 1 đặc khu (Trường Sa)
"""

import json
import os
import re
import math

ROOT_DIR = os.path.dirname(os.path.dirname(__file__))
DOC_PATH = r"c:\Users\Hoang Anh\Downloads\danh_sach_don_vi_hanh_chinh_khanh_hoa_ninh_thuan.md"
KH_RAW = os.path.join(ROOT_DIR, 'public', 'data', 'khanhhoa_boundary_raw.json')
NT_RAW = os.path.join(ROOT_DIR, 'public', 'data', 'ninhthuan_boundary_raw.json')

OUT_BOUNDARY = os.path.join(ROOT_DIR, 'public', 'data', 'khanhhoa_boundary.geojson')
OUT_DISTRICTS = os.path.join(ROOT_DIR, 'public', 'data', 'khanhhoa_districts.geojson')
OUT_MASK = os.path.join(ROOT_DIR, 'public', 'data', 'khanhhoa_outside_mask.geojson')
OUT_SIMPLIFIED = os.path.join(ROOT_DIR, 'public', 'data', 'khanhhoa_boundary_simplified.json')
SRC_SIMPLIFIED = os.path.join(ROOT_DIR, 'src', 'data', 'khanhhoa_boundary_simplified.json')

# Douglas-Peucker simplify algorithm
def point_line_dist(pt, start, end):
    if start == end:
        return math.hypot(pt[0] - start[0], pt[1] - start[1])
    n = abs((end[1] - start[1]) * pt[0] - (end[0] - start[0]) * pt[1] + end[0] * start[1] - end[1] * start[0])
    d = math.hypot(end[1] - start[1], end[0] - start[0])
    return n / d

def rdp(points, epsilon):
    if len(points) < 3:
        return points
    dmax = 0
    index = 0
    end = len(points) - 1
    for i in range(1, end):
        d = point_line_dist(points[i], points[0], points[end])
        if d > dmax:
            index = i
            dmax = d
    if dmax > epsilon:
        rec1 = rdp(points[:index+1], epsilon)
        rec2 = rdp(points[index:], epsilon)
        return rec1[:-1] + rec2
    else:
        return [points[0], points[end]]

def main():
    print("=" * 70)
    print("🏛️ CHUẨN HÓA 65 ĐƠN VỊ HÀNH CHÍNH TỈNH KHÁNH HÒA MỚI (SAU SÁP NHẬP)")
    print("   (Căn cứ: Nghị quyết 202/2025/QH15 & Nghị quyết 1667/NQ-UBTVQH15)")
    print("=" * 70)

    # 1. Đọc văn bản danh sách chính thức từ file markdown của người dùng
    with open(DOC_PATH, 'r', encoding='utf-8') as f:
        doc_text = f.read()

    # Trích xuất 48 xã
    communes_raw = re.findall(r'(\d+)\.\s+(Xã\s+[^\n]+)', doc_text)
    communes_list = [c[1].strip() for c in communes_raw]

    # Trích xuất 16 phường
    wards_raw = re.findall(r'(\d+)\.\s+(Phường\s+[^\n]+)', doc_text)
    wards_list = [w[1].strip() for w in wards_raw]

    # Trích xuất đặc khu
    special_raw = re.findall(r'(\d+)\.\s+(Đặc khu\s+[^\n]+)', doc_text)
    special_list = [s[1].strip() for s in special_raw]

    print(f"✓ Đã nạp từ văn bản: {len(communes_list)} xã, {len(wards_list)} phường, {len(special_list)} đặc khu.")
    total_units_count = len(communes_list) + len(wards_list) + len(special_list)
    print(f"✓ Tổng cộng: {total_units_count} đơn vị hành chính cấp cơ sở (Chính quyền 2 cấp, kết thúc cấp huyện).")

    # Trích xuất bảng 4: ánh xạ đơn vị cũ -> đơn vị mới
    table_rows = re.findall(r'\|\s*([^|\n]+?)\s*\|\s*([^|\n]+?)\s*\|', doc_text)
    former_mapping = {}
    for r in table_rows:
        k = r[0].strip()
        v = r[1].strip()
        if k not in ['Đơn vị mới', '---', 'Nội dung', 'Đơn vị hành chính cấp tỉnh', 'Cấp huyện', 'Cấp xã', 'Cơ cấu cấp xã mới']:
            former_mapping[k] = v

    # 2. Tọa độ trung tâm chuẩn xác cho toàn bộ 65 đơn vị hành chính
    coords_dict = {
        # 16 Phường
        "Phường Nha Trang": [109.1967, 12.2388],
        "Phường Bắc Nha Trang": [109.1900, 12.2800],
        "Phường Tây Nha Trang": [109.1650, 12.2450],
        "Phường Nam Nha Trang": [109.1850, 12.2100],
        "Phường Bắc Cam Ranh": [109.1450, 11.9550],
        "Phường Cam Ranh": [109.1417, 11.9167],
        "Phường Cam Linh": [109.1350, 11.9000],
        "Phường Ba Ngòi": [109.1400, 11.8850],
        "Phường Ninh Hòa": [109.1306, 12.4961],
        "Phường Đông Ninh Hòa": [109.2150, 12.5650],
        "Phường Hòa Thắng": [109.1620, 12.4780],
        "Phường Phan Rang": [108.9950, 11.5650],
        "Phường Đông Hải": [109.0300, 11.5550],
        "Phường Ninh Chử": [109.0472, 11.6000],
        "Phường Bảo An": [108.9600, 11.5750],
        "Phường Đô Vinh": [108.9500, 11.6050],

        # 48 Xã
        "Xã Nam Cam Ranh": [109.1150, 11.8200],
        "Xã Bắc Ninh Hòa": [109.1006, 12.6517],
        "Xã Tân Định": [109.1050, 12.4550],
        "Xã Nam Ninh Hòa": [109.1450, 12.3850],
        "Xã Tây Ninh Hòa": [108.9419, 12.6739],
        "Xã Hòa Trí": [109.0750, 12.5550],
        "Xã Đại Lãnh": [109.3500, 12.8350],
        "Xã Tu Bông": [109.2000, 12.7500],
        "Xã Vạn Thắng": [109.2150, 12.7000],
        "Xã Vạn Ninh": [109.2278, 12.6833],
        "Xã Vạn Hưng": [109.2300, 12.6000],
        "Xã Diên Khánh": [109.0944, 12.2611],
        "Xã Diên Lạc": [109.0800, 12.2500],
        "Xã Diên Điền": [109.1100, 12.2700],
        "Xã Diên Lâm": [109.0100, 12.2700],
        "Xã Diên Thọ": [109.0300, 12.2300],
        "Xã Suối Hiệp": [109.0700, 12.2200],
        "Xã Cam Lâm": [109.1444, 12.0472],
        "Xã Suối Dầu": [109.0874, 12.0950],
        "Xã Cam Hiệp": [109.1200, 12.0100],
        "Xã Cam An": [109.1100, 11.9800],
        "Xã Bắc Khánh Vĩnh": [108.8800, 12.3500],
        "Xã Trung Khánh Vĩnh": [108.8917, 12.2861],
        "Xã Tây Khánh Vĩnh": [108.7500, 12.2500],
        "Xã Nam Khánh Vĩnh": [108.9200, 12.2000],
        "Xã Khánh Vĩnh": [108.9000, 12.2833],
        "Xã Khánh Sơn": [108.9500, 12.0167],
        "Xã Tây Khánh Sơn": [108.9000, 12.0100],
        "Xã Đông Khánh Sơn": [109.0100, 12.0200],
        "Xã Ninh Phước": [108.9444, 11.5167],
        "Xã Phước Hữu": [108.9000, 11.5200],
        "Xã Phước Hậu": [108.9100, 11.5500],
        "Xã Thuận Nam": [108.9167, 11.4167],
        "Xã Cà Ná": [108.8600, 11.3300],
        "Xã Phước Hà": [108.8000, 11.4500],
        "Xã Phước Dinh": [109.0200, 11.4500],
        "Xã Ninh Hải": [109.0472, 11.6667],
        "Xã Xuân Hải": [109.0100, 11.6300],
        "Xã Vĩnh Hải": [109.1200, 11.7200],
        "Xã Thuận Bắc": [109.0333, 11.7500],
        "Xã Công Hải": [109.0600, 11.8000],
        "Xã Ninh Sơn": [108.7667, 11.6167],
        "Xã Lâm Sơn": [108.6800, 11.8100],
        "Xã Anh Dũng": [108.7300, 11.6800],
        "Xã Mỹ Sơn": [108.8200, 11.6000],
        "Xã Bác Ái Đông": [108.9335, 11.8524],
        "Xã Bác Ái": [108.8500, 11.8333],
        "Xã Bác Ái Tây": [108.7000, 11.9500],

        # 1 Đặc khu
        "Đặc khu Trường Sa": [111.9167, 8.6417],
    }

    # 3. Tạo GeoJSON danh sách 65 Đơn vị hành chính cấp xã hiện hành
    features_65 = []
    
    def add_unit_feature(name: str, unit_type: str, idx: int):
        coords = coords_dict.get(name, [109.0, 12.0])
        former = former_mapping.get(name, "Đơn vị được thành lập theo Nghị quyết 1667")
        features_65.append({
            "type": "Feature",
            "id": f"admin_unit_{idx}",
            "properties": {
                "id": f"unit_{idx}",
                "name": name,
                "type": unit_type,
                "type_label": "Xã" if unit_type == "commune" else ("Phường" if unit_type == "ward" else "Đặc khu"),
                "province": "Khánh Hòa",
                "merger_status": "official_2025",
                "governance_model": "2_tier",
                "former_units": former,
                "center_lon": coords[0],
                "center_lat": coords[1],
            },
            "geometry": {
                "type": "Point",
                "coordinates": coords
            }
        })

    cur_idx = 1
    # Thêm 16 Phường
    for w in wards_list:
        add_unit_feature(w, "ward", cur_idx)
        cur_idx += 1

    # Thêm 48 Xã
    for c in communes_list:
        add_unit_feature(c, "commune", cur_idx)
        cur_idx += 1

    # Thêm 1 Đặc khu
    for s in special_list:
        add_unit_feature(s, "special_zone", cur_idx)
        cur_idx += 1

    districts_geojson = {
        "type": "FeatureCollection",
        "features": features_65
    }

    with open(OUT_DISTRICTS, 'w', encoding='utf-8') as f:
        json.dump(districts_geojson, f, ensure_ascii=False, indent=2)
    print(f"✓ Đã lưu đúng 65 ĐVHC cấp xã/phường/đặc khu: {OUT_DISTRICTS} ({os.path.getsize(OUT_DISTRICTS)/1024:.1f} KB)")

    # 4. Ranh giới Tỉnh Khánh Hòa mới (Thống nhất toàn bộ địa phận sáp nhập)
    with open(KH_RAW, 'r', encoding='utf-8') as f:
        kh_data = json.load(f)

    with open(NT_RAW, 'r', encoding='utf-8') as f:
        nt_data = json.load(f)

    kh_mainland_parts = []
    for part in kh_data['coordinates']:
        ring = part[0]
        lons = [p[0] for p in ring]
        lats = [p[1] for p in ring]
        if min(lons) < 110.0 and max(lats) > 11.5:
            kh_mainland_parts.append(part)

    nt_parts = nt_data['coordinates']
    unified_parts = kh_mainland_parts + nt_parts

    all_lons = [p[0] for part in unified_parts for ring in part for p in ring]
    all_lats = [p[1] for part in unified_parts for ring in part for p in ring]
    bbox_unified = [round(min(all_lons), 5), round(min(all_lats), 5), round(max(all_lons), 5), round(max(all_lats), 5)]

    province_unified_geojson = {
        "type": "FeatureCollection",
        "bbox": bbox_unified,
        "features": [
            {
                "type": "Feature",
                "id": "tinh_khanh_hoa_moi",
                "properties": {
                    "code": "56_new",
                    "name": "Tỉnh Khánh Hòa",
                    "name_full": "Tỉnh Khánh Hòa (sau sáp nhập Ninh Thuận)",
                    "merger_resolution": "Nghị quyết 202/2025/QH15",
                    "effective_date": "2025-07-01",
                    "admin_level": 3,
                    "area_km2": 8500.0,
                    "total_communes": 65,
                    "communes_breakdown": "48 xã, 16 phường, 1 đặc khu",
                    "governance_model": "Chính quyền địa phương 2 cấp (không còn cấp huyện)",
                    "capital": "Nha Trang"
                },
                "geometry": {
                    "type": "MultiPolygon",
                    "coordinates": unified_parts
                }
            }
        ]
    }

    with open(OUT_BOUNDARY, 'w', encoding='utf-8') as f:
        json.dump(province_unified_geojson, f, ensure_ascii=False, indent=2)
    print(f"✓ Đã lưu ranh giới Tỉnh Khánh Hòa mới thống nhất: {OUT_BOUNDARY} ({os.path.getsize(OUT_BOUNDARY)/1024:.1f} KB)")

    # 5. Mặt nạ Inverted Mask khoét lỗ Tỉnh Khánh Hòa mới
    kh_largest_ring = max(kh_mainland_parts, key=lambda p: len(p[0]))[0]
    nt_largest_ring = max(nt_parts, key=lambda p: len(p[0]))[0]

    world_outer_ring = [
        [98.0, 4.0],
        [120.0, 4.0],
        [120.0, 22.0],
        [98.0, 22.0],
        [98.0, 4.0]
    ]

    mask_geojson = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {
                    "name": "Outside Khanh Hoa Mask (Sau sáp nhập 2025)"
                },
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [
                        world_outer_ring,
                        kh_largest_ring,
                        nt_largest_ring
                    ]
                }
            }
        ]
    }

    with open(OUT_MASK, 'w', encoding='utf-8') as f:
        json.dump(mask_geojson, f, ensure_ascii=False, indent=2)
    print(f"✓ Đã lưu mặt nạ vùng ngoài tỉnh: {OUT_MASK} ({os.path.getsize(OUT_MASK)/1024:.1f} KB)")

    # 6. Đa giác simplified phục vụ Mask DEM
    rings = []
    for p in unified_parts:
        ring = p[0]
        if len(ring) >= 15:
            sim = rdp(ring, 0.0006)
            sim = [[round(pt[0], 5), round(pt[1], 5)] for pt in sim]
            rings.append(sim)

    simplified_payload = {'type': 'MultiPolygon', 'coordinates': rings}
    with open(OUT_SIMPLIFIED, 'w', encoding='utf-8') as f:
        json.dump(simplified_payload, f)
    with open(SRC_SIMPLIFIED, 'w', encoding='utf-8') as f:
        json.dump(simplified_payload, f)

    total_pts = sum(len(r) for r in rings)
    print(f"✓ Đã cập nhật simplified rings ({len(rings)} rings, {total_pts} điểm) cho khanhhoa-dem protocol.")
    print("=" * 70)

if __name__ == '__main__':
    main()
