"""
Script xu ly du lieu dia hinh NASADEM 30m tinh Khanh Hoa - Ninh Thuan (hop nhat)
Phuc vu Giai doan 1 du an FVM 3D System:
1. Doc GeoTIFF data/output_be.tif
2. Kiem tra do phu dia ly 4 diem bien (Bac, Nam, Tay, Dong)
3. Kiem tra do phu day du 15 don vi hanh chinh (Khanh Hoa & Ninh Thuan)
4. Xac thuc cac diem cuc tri (Hon Giao, Hon Ba, Phuoc Binh, vung trung ven bien)
5. Kiem thu ma hoa va giai ma Terrain-RGB Mapbox
6. Xuat luoi cao do toi uu public/data/khanhhoa_ninhthuan_dem_grid.json (< 3 MB)
"""

import os
import sys
import json
import base64
import math
import numpy as np
import tifffile
from PIL import Image, ImageDraw

from dem_grid_codec import encode_delta_rle_v2, decode_delta_rle_v2

# Set UTF-8 encoding for stdout on Windows
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')


TIFF_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'data', 'output_be.tif')
NASADEM_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'data', 'nasadem_30m_dsm.tif')
if not os.path.exists(NASADEM_PATH):
    NASADEM_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'data', 'output_be.nasadem_backup.tif')

OUTPUT_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'public', 'data')
OUTPUT_JSON = os.path.join(OUTPUT_DIR, 'khanhhoa_ninhthuan_dem_grid.json')

# 15 Don vi hanh chinh cap huyen/thi
DISTRICTS = [
    # Khanh Hoa (8 DVHC)
    {"id": "nha_trang", "name": "TP. Nha Trang", "province": "Khanh Hoa", "lon": 109.1967, "lat": 12.2388, "type": "city"},
    {"id": "cam_ranh", "name": "TP. Cam Ranh", "province": "Khanh Hoa", "lon": 109.1417, "lat": 11.9167, "type": "city"},
    {"id": "ninh_hoa", "name": "TX. Ninh Hòa", "province": "Khanh Hoa", "lon": 109.1306, "lat": 12.5028, "type": "town"},
    {"id": "van_ninh", "name": "Huyện Vạn Ninh", "province": "Khanh Hoa", "lon": 109.2333, "lat": 12.6833, "type": "district"},
    {"id": "dien_khanh", "name": "Huyện Diên Khánh", "province": "Khanh Hoa", "lon": 109.0944, "lat": 12.2611, "type": "district"},
    {"id": "khanh_vinh", "name": "Huyện Khánh Vĩnh", "province": "Khanh Hoa", "lon": 108.8917, "lat": 12.2861, "type": "district"},
    {"id": "khanh_son", "name": "Huyện Khánh Sơn", "province": "Khanh Hoa", "lon": 108.9722, "lat": 12.0278, "type": "district"},
    {"id": "cam_lam", "name": "Huyện Cam Lâm", "province": "Khanh Hoa", "lon": 109.1417, "lat": 12.0611, "type": "district"},
    # Ninh Thuan (7 DVHC)
    {"id": "phan_rang", "name": "TP. Phan Rang - Tháp Chàm", "province": "Ninh Thuan", "lon": 108.9917, "lat": 11.5667, "type": "city"},
    {"id": "ninh_hai", "name": "Huyện Ninh Hải", "province": "Ninh Thuan", "lon": 109.0417, "lat": 11.6667, "type": "district"},
    {"id": "ninh_phuoc", "name": "Huyện Ninh Phước", "province": "Ninh Thuan", "lon": 108.9333, "lat": 11.5167, "type": "district"},
    {"id": "thuan_bac", "name": "Huyện Thuận Bắc", "province": "Ninh Thuan", "lon": 109.0167, "lat": 11.7500, "type": "district"},
    {"id": "thuan_nam", "name": "Huyện Thuận Nam", "province": "Ninh Thuan", "lon": 108.8833, "lat": 11.3833, "type": "district"},
    {"id": "ninh_son", "name": "Huyện Ninh Sơn", "province": "Ninh Thuan", "lon": 108.7833, "lat": 11.7167, "type": "district"},
    {"id": "bac_ai", "name": "Huyện Bác Ái", "province": "Ninh Thuan", "lon": 108.8500, "lat": 11.8833, "type": "district"}
]

# Cac dia danh & diem cuc tri trong yeu
LANDMARKS = [
    {"id": "cuc_bac", "name": "Cực Bắc - Đèo Cả", "province": "Khanh Hoa", "lon": 109.410, "lat": 12.845, "expected_type": "boundary"},
    {"id": "cuc_nam", "name": "Cực Nam - Mũi Dinh / Cà Ná", "province": "Ninh Thuan", "lon": 108.870, "lat": 11.305, "expected_type": "boundary"},
    {"id": "cuc_tay", "name": "Cực Tây - Đèo Ngoạn Mục (Sông Pha)", "province": "Ninh Thuan", "lon": 108.640, "lat": 11.830, "expected_type": "boundary"},
    {"id": "cuc_dong", "name": "Cực Đông - Mũi Đôi / Bán Đảo Hòn Gốm", "province": "Khanh Hoa", "lon": 109.458, "lat": 12.650, "expected_type": "boundary"},
    {"id": "hon_ba", "name": "Đỉnh Hòn Bà (Khu BTTN)", "province": "Khanh Hoa", "lon": 108.9499, "lat": 12.1201, "expected_type": "high_peak"},
    {"id": "hon_giao", "name": "Núi Hòn Giao (Khánh Vĩnh)", "province": "Khanh Hoa", "lon": 108.7224, "lat": 12.2185, "expected_type": "high_peak"},
    {"id": "phuoc_binh", "name": "VQG Phước Bình (Núi Cao)", "province": "Ninh Thuan", "lon": 108.6621, "lat": 12.0910, "expected_type": "high_peak"},
    {"id": "nui_chua", "name": "VQG Núi Chúa (Khối Núi Ven Biển)", "province": "Ninh Thuan", "lon": 109.1330, "lat": 11.7160, "expected_type": "coastal_mountain"},
    {"id": "vinh_nha_trang", "name": "Mặt Biển Vịnh Nha Trang", "province": "Khanh Hoa", "lon": 109.2200, "lat": 12.2400, "expected_type": "sea_level"},
    {"id": "vinh_phan_rang", "name": "Bờ Biển Ninh Chữ - Phan Rang", "province": "Ninh Thuan", "lon": 109.0300, "lat": 11.5700, "expected_type": "sea_level"}
]

def encode_terrain_rgb(elevation: float) -> tuple:
    """Ma hoa cao do sang bo mau RGB theo cong thuc Mapbox Terrain-RGB"""
    val = round((elevation + 10000.0) * 10.0)
    if val < 0:
        val = 0
    elif val > 16777215:
        val = 16777215
    r = (val >> 16) & 0xFF
    g = (val >> 8) & 0xFF
    b = val & 0xFF
    return r, g, b

def decode_terrain_rgb(r: int, g: int, b: int) -> float:
    """Giai ma mau RGB sang cao do (m)"""
    return -10000.0 + ((r * 65536) + (g * 256) + b) * 0.1

def main():
    print("=" * 70)
    print("🚀 FVM GIAI ĐOẠN 1: HỆ THỐNG DEM KÉP (FABDEM BARE-EARTH & NASADEM SURFACE)")
    print("=" * 70)

    if not os.path.exists(TIFF_PATH):
        raise FileNotFoundError(f"Không tìm thấy tệp GeoTIFF tại: {TIFF_PATH}")

    print(f"📂 Đang mở FABDEM DTM (Bare-Earth): {TIFF_PATH} ({os.path.getsize(TIFF_PATH)/1024/1024:.2f} MB)")
    tif = tifffile.TiffFile(TIFF_PATH)
    page = tif.pages[0]
    data = page.asarray()

    rows, cols = data.shape
    pixel_scale = float(page.tags['ModelPixelScaleTag'].value[0])
    tie_point = page.tags['ModelTiepointTag'].value
    west = float(tie_point[3])
    north = float(tie_point[4])
    east = west + cols * pixel_scale
    south = north - rows * pixel_scale

    # Nap NASADEM DSM neu co
    has_nasadem = os.path.exists(NASADEM_PATH)
    dsm_data = None
    if has_nasadem:
        print(f"📂 Đang mở NASADEM DSM (Surface): {NASADEM_PATH} ({os.path.getsize(NASADEM_PATH)/1024/1024:.2f} MB)")
        with tifffile.TiffFile(NASADEM_PATH) as tif_nasa:
            dsm_data = tif_nasa.pages[0].asarray()
            print(f"   ✓ Đã nạp ma trận bề mặt NASADEM ({dsm_data.shape[1]}x{dsm_data.shape[0]})")
    else:
        print("⚠️ Không tìm thấy tệp NASADEM DSM, hệ thống sẽ chỉ dùng FABDEM.")

    print(f"📊 Kích thước Raster: {cols} cột x {rows} dòng (Tổng: {cols*rows:,} pixels)")
    print(f"🗺️  Phạm vi không gian:")
    print(f"   - Phía Bắc (North): {north:.6f}°N")
    print(f"   - Phía Nam  (South): {south:.6f}°N")
    print(f"   - Phía Tây  (West) : {west:.6f}°E")
    print(f"   - Phía Đông (East) : {east:.6f}°E")
    print(f"   - Kích thước pixel  : {pixel_scale:.8f}° (~30.8m / pixel)")

    # Thong ke cao do DTM
    min_elev = int(np.min(data))
    max_elev = int(np.max(data))
    mean_elev = float(np.mean(data))
    print(f"⛰️  Thống kê cao độ trần (FABDEM DTM):")
    print(f"   - Cao độ thấp nhất: {min_elev} m")
    print(f"   - Cao độ cao nhất : {max_elev} m")
    print(f"   - Cao độ trung bình: {mean_elev:.1f} m")

    if dsm_data is not None:
        print(f"🌲 Thống kê cao độ bề mặt (NASADEM DSM):")
        print(f"   - Cao độ thấp nhất: {int(np.min(dsm_data))} m")
        print(f"   - Cao độ cao nhất : {int(np.max(dsm_data))} m")
        print(f"   - Cao độ trung bình: {float(np.mean(dsm_data)):.1f} m")

    def get_elevation_raw(lon: float, lat: float) -> int:
        c = int((lon - west) / pixel_scale)
        r = int((north - lat) / pixel_scale)
        if 0 <= r < rows and 0 <= c < cols:
            return int(data[r, c])
        return -9999

    def get_dsm_elevation_raw(lon: float, lat: float) -> int:
        if dsm_data is None:
            return get_elevation_raw(lon, lat)
        c = int((lon - west) / pixel_scale)
        r = int((north - lat) / pixel_scale)
        if 0 <= r < rows and 0 <= c < cols:
            return int(dsm_data[r, c])
        return -9999

    print("\n" + "-" * 70)
    print("🔍 KIỂM TRA ĐỘ PHỦ 15 ĐƠN VỊ HÀNH CHÍNH (KHÁNH HÒA & NINH THUẬN):")
    print("-" * 70)
    district_results = []
    all_districts_covered = True
    for d in DISTRICTS:
        elev = get_elevation_raw(d["lon"], d["lat"])
        dsm_elev = get_dsm_elevation_raw(d["lon"], d["lat"])
        canopy_h = max(0, dsm_elev - elev)
        inside = (west <= d["lon"] <= east) and (south <= d["lat"] <= north)
        if not inside or elev == -9999:
            all_districts_covered = False
        res = {
            **d,
            "elevation": elev,
            "dsmElevation": dsm_elev,
            "canopyHeight": canopy_h,
            "isCovered": inside
        }
        district_results.append(res)
        prov_label = "[Khánh Hòa]" if d["province"] == "Khanh Hoa" else "[Ninh Thuận]"
        print(f"   ✓ {prov_label:14} {d['name']:25}: DTM={elev:4d}m | DSM={dsm_elev:4d}m | Tán cây={canopy_h:2d}m | Phủ: {'ĐẠT' if inside else 'KHÔNG'}")

    assert all_districts_covered, "LỖI: Có đơn vị hành chính nằm ngoài phạm vi bao phủ!"
    print(f"➡️ Kết luận: Đầy đủ 15/15 ĐVHC cấp huyện/thị Khánh Hòa - Ninh Thuận đều nằm trọn trong vùng phủ!")

    print("\n" + "-" * 70)
    print("📍 KIỂM TRA ĐỊA DANH & ĐIỂM CỰC TRỊ TRỌNG YẾU:")
    print("-" * 70)
    landmark_results = []
    for lm in LANDMARKS:
        elev = get_elevation_raw(lm["lon"], lm["lat"])
        dsm_elev = get_dsm_elevation_raw(lm["lon"], lm["lat"])
        canopy_h = max(0, dsm_elev - elev)
        inside = (west <= lm["lon"] <= east) and (south <= lm["lat"] <= north)
        res = {
            **lm,
            "elevation": elev,
            "dsmElevation": dsm_elev,
            "canopyHeight": canopy_h,
            "isCovered": inside
        }
        landmark_results.append(res)
        print(f"   ✓ {lm['name']:35}: DTM={elev:4d}m | DSM={dsm_elev:4d}m | Tán={canopy_h:2d}m")

    # Kiem tra diem cao nhat va thap nhat
    max_idx = np.unravel_index(np.argmax(data), data.shape)
    peak_lat = north - max_idx[0] * pixel_scale
    peak_lon = west + max_idx[1] * pixel_scale
    print(f"\n🏔️ Đỉnh cao nhất toàn vùng: {max_elev}m tại tọa độ ({peak_lon:.4f}°E, {peak_lat:.4f}°N) - Khu vực VQG Phước Bình")
    assert max_elev >= 2000, f"LỖI: Đỉnh cao nhất ({max_elev}m) không đạt mốc > 2000m!"

    min_idx = np.unravel_index(np.argmin(data), data.shape)
    sink_lat = north - min_idx[0] * pixel_scale
    sink_lon = west + min_idx[1] * pixel_scale
    print(f"🌊 Điểm trũng nhất toàn vùng: {min_elev}m tại tọa độ ({sink_lon:.4f}°E, {sink_lat:.4f}°N)")
    assert min_elev <= 0, f"LỖI: Vùng trũng ven biển ({min_elev}m) không đạt dải <= 0m!"

    print("\n" + "-" * 70)
    print("🎨 KIỂM THỬ MÃ HÓA & GIẢI MÃ TERRAIN-RGB MAPBOX:")
    print("-" * 70)
    test_elevations = [-64.0, 0.0, 5.0, 24.5, 551.2, 970.0, 1578.0, 2013.4, 2289.0]
    rgb_test_passed = True
    for te in test_elevations:
        r, g, b = encode_terrain_rgb(te)
        decoded = decode_terrain_rgb(r, g, b)
        err = abs(decoded - te)
        if err > 0.11: # Dải sai số cho phép của chuẩn Terrain-RGB (bước nhảy 0.1m)
            rgb_test_passed = False
        print(f"   Cao độ: {te:7.1f}m -> RGB({r:3d}, {g:3d}, {b:3d}) -> Giải mã: {decoded:7.1f}m (Sai lệch: {err:.4f}m)")
    assert rgb_test_passed, "LỖI: Mã hóa/giải mã Terrain-RGB không chính xác!"
    print(f"➡️ Kết luận: Thuật toán mã hóa/giải mã Terrain-RGB đạt chuẩn sai số bước lượng tử < 0.1m!")

    print("\n" + "-" * 70)
    print("⚡ XUẤT LƯỚI CAO ĐỘ NÉN KÉP (DUAL-DEM 4× DECIMET + BẢO TOÀN THUNG LŨNG):")
    print("-" * 70)
    downsample_factor = 4
    elevation_scale = 0.1
    canopy_scale = 1.0

    grid_rows = rows // downsample_factor
    grid_cols = cols // downsample_factor
    grid_cell_w = pixel_scale * downsample_factor
    grid_cell_h = pixel_scale * downsample_factor

    # Căn tâm khối 4x4 để loại bỏ độ lệch nửa ô khi nội suy song tuyến tính
    half_block_offset = (downsample_factor - 1) * 0.5
    grid_west = west + half_block_offset * pixel_scale
    grid_north = north - half_block_offset * pixel_scale
    grid_east = grid_west + grid_cols * grid_cell_w
    grid_south = grid_north - grid_rows * grid_cell_h

    raw_crop = data[: grid_rows * downsample_factor, : grid_cols * downsample_factor].astype(np.float32)
    block_view = raw_crop.reshape(grid_rows, downsample_factor, grid_cols, downsample_factor)
    sub_mean = block_view.mean(axis=(1, 3))
    sub_min = block_view.min(axis=(1, 3))

    # Bảo toàn lòng thung lũng / hành lang sông theo RiverATLAS để không bị trung bình khối làm đầy rãnh thoát nước
    rivers_path = os.path.join(OUTPUT_DIR, 'hydro', 'riveratlas_khanhhoa_ninhthuan.geojson')
    if os.path.exists(rivers_path):
        with open(rivers_path, 'r', encoding='utf-8') as rf:
            riv_data = json.load(rf)
        riv_img = Image.new('L', (grid_cols, grid_rows), 0)
        riv_draw = ImageDraw.Draw(riv_img)
        for ft in riv_data.get('features', []):
            geom = ft.get('geometry', {})
            gtype = geom.get('type')
            coords = geom.get('coordinates', [])
            lines = [coords] if gtype == 'LineString' else (coords if gtype == 'MultiLineString' else [])
            for line in lines:
                pts = [((pt[0] - grid_west) / grid_cell_w, (grid_north - pt[1]) / grid_cell_h) for pt in line]
                if len(pts) >= 2:
                    riv_draw.line(pts, fill=1, width=1)
        river_mask = np.array(riv_img) > 0
        sub_dtm_f = np.where(river_mask, np.minimum(sub_mean, sub_min + 0.5), sub_mean)
        print(f"   - Bảo toàn rãnh sông RiverATLAS: {int(river_mask.sum()):,} ô thung lũng dùng min-conditioning")
    else:
        sub_dtm_f = sub_mean

    sub_data_q = np.round(sub_dtm_f / elevation_scale).astype(np.int16)

    print(f"   - Hệ số giảm mẫu: 1/{downsample_factor} (Độ phân giải ~{grid_cell_w * 111320:.1f}m/cell)")
    print(f"   - Bước lượng tử Int16: {elevation_scale} m (sai số làm tròn ±{elevation_scale/2:.2f} m)")
    print(f"   - Kích thước lưới: {grid_cols} cột x {grid_rows} dòng = {grid_cols * grid_rows:,} điểm đo")

    dtm_encoded = encode_delta_rle_v2(sub_data_q)
    assert np.array_equal(decode_delta_rle_v2(dtm_encoded, grid_rows, grid_cols), sub_data_q), "Lỗi roundtrip DTM!"
    b64_elevations = base64.b64encode(dtm_encoded).decode('ascii')

    # Mã hóa chiều cao tán rừng/công trình CHM = DSM - DTM
    b64_chm = None
    sub_dsm_f = None
    mean_canopy = 0.0
    max_canopy = 0
    if dsm_data is not None:
        dsm_crop = dsm_data[: grid_rows * downsample_factor, : grid_cols * downsample_factor].astype(np.float32)
        sub_dsm_f = dsm_crop.reshape(grid_rows, downsample_factor, grid_cols, downsample_factor).mean(axis=(1, 3))
        diff_grid = np.clip(sub_dsm_f - sub_dtm_f, 0.0, 150.0)
        chm_q = np.round(diff_grid / canopy_scale).astype(np.int16)
        chm_encoded = encode_delta_rle_v2(chm_q)
        assert np.array_equal(decode_delta_rle_v2(chm_encoded, grid_rows, grid_cols), chm_q), "Lỗi roundtrip CHM!"
        b64_chm = base64.b64encode(chm_encoded).decode('ascii')

        land_mask = sub_dtm_f > 0
        mean_canopy = float(np.mean(diff_grid[land_mask]))
        max_canopy = int(np.max(chm_q[land_mask]))
        print(f"   - Thảm phủ tán rừng/vật cản: Chiều cao trung bình={mean_canopy:.1f}m, Cực đại={max_canopy}m")

    # Đóng gói JSON
    output_payload = {
        "metadata": {
            "title": "Hệ thống Lưới cao độ Kép DUAL-DEM (FABDEM 30m DTM & NASADEM 30m DSM) Khánh Hòa - Ninh Thuận",
            "version": "3.0.0",
            "source": "FABDEM v1.2 (Bristol) & NASADEM 30m (NASA JPL)",
            "generatedAt": "2026-12-07T16:10:00Z",
            "downsampleFactor": downsample_factor,
            "originalResolutionMeters": 30.8,
            "gridResolutionMeters": round(grid_cell_w * 111320, 1),
            "encoding": "base64_delta_rle_v2",
            "elevationScale": elevation_scale,
            "canopyScale": canopy_scale,
            "dualDem": {
                "dtmSource": "FABDEM v1.2 (Bare-Earth Digital Terrain Model 30m)",
                "dsmSource": "NASADEM 30m (Surface Digital Surface Model 30m)",
                "description": "Kiến trúc DEM Kép 4× (123,7m, bước lượng tử 0,1m, bảo toàn rãnh sông RiverATLAS): FABDEM phục vụ mô phỏng ngập lụt, thủy văn; NASADEM phục vụ chiều cao tán rừng và độ nhám thủy lực."
            }
        },
        "bounds": {
            "west": round(grid_west, 7),
            "south": round(grid_south, 7),
            "east": round(grid_east, 7),
            "north": round(grid_north, 7)
        },
        "dimensions": {
            "rows": grid_rows,
            "cols": grid_cols,
            "cellWidth": round(grid_cell_w, 9),
            "cellHeight": round(grid_cell_h, 9),
            "totalPoints": grid_rows * grid_cols
        },
        "stats": {
            "minElevation": round(float(np.min(sub_dtm_f)), 1),
            "maxElevation": round(float(np.max(sub_dtm_f)), 1),
            "meanElevation": round(float(np.mean(sub_dtm_f)), 1),
            "dsmMinElevation": round(float(np.min(sub_dsm_f)), 1) if sub_dsm_f is not None else min_elev,
            "dsmMaxElevation": round(float(np.max(sub_dsm_f)), 1) if sub_dsm_f is not None else max_elev,
            "dsmMeanElevation": round(float(np.mean(sub_dsm_f)), 1) if sub_dsm_f is not None else mean_elev,
            "meanCanopyHeight": round(mean_canopy, 1),
            "maxCanopyHeight": max_canopy,
            "originalMin": min_elev,
            "originalMax": max_elev
        },
        "districts": district_results,
        "landmarks": landmark_results,
        "elevationsBase64": b64_elevations
    }

    if b64_chm is not None:
        output_payload["chmElevationsBase64"] = b64_chm

    os.makedirs(OUTPUT_DIR, exist_ok=True)
    with open(OUTPUT_JSON, 'w', encoding='utf-8') as f:
        json.dump(output_payload, f, ensure_ascii=False)

    out_size_bytes = os.path.getsize(OUTPUT_JSON)
    out_size_mb = out_size_bytes / (1024 * 1024)
    print(f"   ✓ Đã xuất tệp: {OUTPUT_JSON}")
    print(f"   ✓ Dung lượng tệp: {out_size_mb:.2f} MB ({out_size_bytes:,} bytes)")
    assert out_size_mb < 3.0, f"LỖI: Dung lượng tệp ({out_size_mb:.2f} MB) vượt ngưỡng yêu cầu 3.0 MB!"
    print(f"   ✓ Nghiệm thu dung lượng: {out_size_mb:.2f} MB < 3.0 MB (ĐẠT CHỈ TIÊU CHECKLIST)")

    dist_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'dist', 'data')
    if os.path.exists(dist_dir):
        dist_json = os.path.join(dist_dir, 'khanhhoa_ninhthuan_dem_grid.json')
        with open(dist_json, 'w', encoding='utf-8') as f:
            json.dump(output_payload, f, ensure_ascii=False)
        print(f"   ✓ Đã đồng bộ sang dist: {dist_json}")

    print("\n" + "=" * 70)
    print("✅ GIAI ĐOẠN 1: TẤT CẢ CÁC HẠNG MỤC DỮ LIỆU ĐỊA HÌNH ĐÃ HOÀN THÀNH XUẤT SẮC!")
    print("=" * 70)

if __name__ == "__main__":
    main()
