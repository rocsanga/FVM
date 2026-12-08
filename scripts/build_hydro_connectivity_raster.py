"""
scripts/build_hydro_connectivity_raster.py
Tiền xử lý lưới Raster Thủy Văn & Kết Nối Tràn Bờ Theo Địa Hình (Two-Pass HAND + Priority-Flood)
Khu vực: Khánh Hòa - Ninh Thuận

Thuật toán 2 bước chuẩn khoa học (Nobre et al. 2011 + Connected Priority-Flood):
1. Đọc FABDEM Bare-Earth 30m (data/fabdem_30m_dtm.tif) & NASADEM DSM 30m (nếu có).
2. Giảm mẫu 3x (~92.8m/cell) ở độ phân giải decimet (0.1m Int16) để giữ mượt dốc đồng bằng.
3. Raster hóa tập nguồn nước khởi phát:
   - Mạng sông RiverATLAS (public/data/hydro/riveratlas_khanhhoa_ninhthuan.geojson)
   - Hồ chứa & đầm phá LakeATLAS (public/data/hydro/khanhhoa_ninhthuan_water_surface_poly.geojson)
4. Pass 1 (HAND Drainage Attribution - Priority-Flood theo DEM tăng dần):
   - Gán cho mọi ô địa hình đúng cao trình đường thoát thủy văn gần nhất (valley_base_wse_dm)
     mà KHÔNG BAO GIỜ để hồ/suối trên núi cao tràn ngược xuống đồng bằng ven biển.
   - Tính HAND(r, c) = DEM(r, c) - valley_base_wse(r, c).
5. Pass 2 (Overbank Hydrological Connectivity - Priority-Flood theo ngưỡng tràn tăng dần):
   - Khởi phát từ lòng sông & hồ (spill_rise = 0), vượt qua cao độ bờ sông (bank_crest),
     lan truyền theo địa hình nối thông 8 hướng với tổn thất cột nước & thời gian truyền sóng Manning.
   - Đảm bảo 100% không ngập vùng trũng bị cô lập sau đê/đồi hoặc vùng núi cao.
6. Xuất tệp nhị phân nén gzip: public/data/hydro/fvm_hydro_raster_90m.bin.gz & metadata JSON.
"""

import os
import sys
import json
import gzip
import math
import heapq
import struct
import numpy as np
import tifffile
from PIL import Image, ImageDraw
from scipy import ndimage

if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FABDEM_PATH = os.path.join(ROOT_DIR, "data", "fabdem_30m_dtm.tif")
NASADEM_PATH = os.path.join(ROOT_DIR, "data", "nasadem_30m_dsm.tif")
RIVERS_PATH = os.path.join(ROOT_DIR, "public", "data", "hydro", "riveratlas_khanhhoa_ninhthuan.geojson")
LAKES_PATH = os.path.join(ROOT_DIR, "public", "data", "hydro", "khanhhoa_ninhthuan_water_surface_poly.geojson")
CATALOG_PATH = os.path.join(ROOT_DIR, "public", "data", "hydro", "river_studio_custom_catalog.json")
OUT_DIR = os.path.join(ROOT_DIR, "public", "data", "hydro")
OUT_BIN_GZ = os.path.join(OUT_DIR, "fvm_hydro_raster_90m.bin.gz")
OUT_META = os.path.join(OUT_DIR, "fvm_hydro_raster_meta.json")

DOWNSAMPLE_FACTOR = 3
MAX_SPILL_RISE_DM = 160  # Tối đa +16.0m mực nước dâng vượt ngưỡng lưu vực
UNREACHABLE_DM = 32767

STATIONS = [
    ("KH-TV-01", 108.8167, 12.2533),  # 0: Đồng Trăng (Sông Cái NT thượng)
    ("KH-TV-02", 109.1167, 12.4883),  # 1: Ninh Hòa (Sông Dinh)
    ("KH-TV-03", 109.0317, 12.2133),  # 2: Diên Khánh (Sông Cái NT trung)
    ("KH-TV-04", 109.1522, 12.2824),  # 3: Vĩnh Phương (Sông Cái NT hạ)
    ("KH-TV-05", 109.0874, 12.1850),  # 4: Suối Dầu
    ("KH-TV-06", 109.1006, 12.6517),  # 5: Đá Bàn
    ("KH-TV-07", 109.2150, 12.6950),  # 6: Vạn Giã
    ("NT-TV-01", 108.9750, 11.5767),  # 7: Phan Rang
    ("NT-TV-02", 108.8400, 11.8633),  # 8: Tân Mỹ
    ("NT-TV-03", 108.7067, 11.6317),  # 9: Phước Hà
    ("NT-TV-04", 109.0283, 11.5450),  # 10: Ba Tháp
    ("NT-TV-05", 108.9167, 11.4500),  # 11: Quán Thẻ
]
STATION_COORDS = np.array([[s[1], s[2]] for s in STATIONS], dtype=np.float64)


def main():
    print("=" * 74)
    print("🌊 XÂY DỰNG RASTER THỦY LỰC 2-PASS (HAND + PRIORITY-FLOOD ~92m/cell)")
    print("=" * 74)

    if not os.path.exists(FABDEM_PATH):
        raise FileNotFoundError(f"Thiếu tệp FABDEM: {FABDEM_PATH}")

    with tifffile.TiffFile(FABDEM_PATH) as tif:
        page = tif.pages[0]
        raw_dem = page.asarray().astype(np.float32)
        ps = page.tags["ModelPixelScaleTag"].value
        tp = page.tags["ModelTiepointTag"].value
        scale_x = float(ps[0])
        scale_y = float(ps[1])
        west = float(tp[3])
        north = float(tp[4])

    rows_raw, cols_raw = raw_dem.shape
    rows = rows_raw // DOWNSAMPLE_FACTOR
    cols = cols_raw // DOWNSAMPLE_FACTOR
    cell_w = scale_x * DOWNSAMPLE_FACTOR
    cell_h = scale_y * DOWNSAMPLE_FACTOR
    east = west + cols * cell_w
    south = north - rows * cell_h
    cell_meters = cell_w * 111320.0

    dem_f = raw_dem[: rows * DOWNSAMPLE_FACTOR, : cols * DOWNSAMPLE_FACTOR]
    dem_f = dem_f.reshape(rows, DOWNSAMPLE_FACTOR, cols, DOWNSAMPLE_FACTOR).mean(axis=(1, 3))

    canopy_f = np.zeros((rows, cols), dtype=np.float32)
    if os.path.exists(NASADEM_PATH):
        with tifffile.TiffFile(NASADEM_PATH) as tif_dsm:
            raw_dsm = tif_dsm.pages[0].asarray().astype(np.float32)
            dsm_f = raw_dsm[: rows * DOWNSAMPLE_FACTOR, : cols * DOWNSAMPLE_FACTOR]
            dsm_f = dsm_f.reshape(rows, DOWNSAMPLE_FACTOR, cols, DOWNSAMPLE_FACTOR).mean(axis=(1, 3))
            canopy_f = np.clip(dsm_f - dem_f, 0.0, 40.0)

    dem_dm = np.round(dem_f * 10.0).astype(np.int16)
    print(f"📐 Lưới raster: {cols} x {rows} = {rows * cols:,} ô (~{cell_meters:.1f}m/ô)")

    # 1. Mặt nạ biển khơi (connected <= 0.35m tới biên Đông/Bắc/Nam)
    sea_cand = dem_f <= 0.35
    labeled, _ = ndimage.label(sea_cand)
    edge_labels = set(np.unique(labeled[:, -1])) | set(np.unique(labeled[0, :])) | set(np.unique(labeled[-1, :]))
    edge_labels.discard(0)
    ocean_mask = np.isin(labeled, list(edge_labels))

    # 2. Đọc danh mục tùy biến & tẩy xóa từ River Studio (nếu có)
    deleted_ids = set()
    deleted_names = set()
    custom_rivers = []
    custom_lakes = []
    if os.path.exists(CATALOG_PATH):
        with open(CATALOG_PATH, "r", encoding="utf-8") as cf:
            catalog = json.load(cf)
        for item in catalog.get("deleted", []):
            if item.get("id") is not None:
                deleted_ids.add(str(item.get("id")))
            if item.get("name"):
                deleted_names.add(str(item.get("name")))
        custom_rivers = catalog.get("rivers", [])
        custom_lakes = catalog.get("lakes", [])
        print(f"🧹 Catalog River Studio: {len(custom_rivers)} sông, {len(custom_lakes)} hồ tùy biến, {len(catalog.get('deleted', []))} đối tượng đã tẩy xóa")

    def is_deleted_river(props):
        hy_id = props.get("hyriv_id")
        str_id = props.get("id")
        name = props.get("name")
        if hy_id is not None and str(hy_id) in deleted_ids:
            return True
        if str_id is not None and str(str_id) in deleted_ids:
            return True
        if name and str(name) in deleted_names:
            return True
        return False

    def is_deleted_lake(props):
        str_id = props.get("id")
        lake_id = props.get("lake_id")
        code = props.get("reservoir_code")
        name = props.get("name")
        if str_id is not None and str(str_id) in deleted_ids:
            return True
        if lake_id is not None and (str(lake_id) in deleted_ids or f"custom_lake_{lake_id}" in deleted_ids):
            return True
        if code is not None and str(code) in deleted_ids:
            return True
        if name and str(name) in deleted_names:
            return True
        return False

    # 2b. Raster hóa mạng sông RiverATLAS (lọc bỏ sông đã tẩy xóa + gộp sông tùy biến)
    with open(RIVERS_PATH, "r", encoding="utf-8") as f:
        rivers_data = json.load(f)

    river_img = Image.new("L", (cols, rows), 0)
    river_draw = ImageDraw.Draw(river_img)
    river_strahler_img = Image.new("L", (cols, rows), 0)
    strahler_draw = ImageDraw.Draw(river_strahler_img)

    base_rivers = [
        feat
        for feat in rivers_data.get("features", [])
        if not is_deleted_river(feat.get("properties", {}))
        and int(feat.get("properties", {}).get("strahler", 1) or 1) != 5
        and "nắn vệ tinh" not in str(feat.get("properties", {}).get("name", ""))
    ]
    active_custom_rivers = [
        feat for feat in custom_rivers if not is_deleted_river(feat.get("properties", {}))
    ]
    riv_features = sorted(
        base_rivers + active_custom_rivers,
        key=lambda feat: int(feat.get("properties", {}).get("strahler", 1) or 1),
    )

    for feat in riv_features:
        props = feat.get("properties", {})
        strahler = int(props.get("strahler", 1) or 1)
        is_custom = bool(props.get("is_custom_edited"))
        if (strahler == 5 and not is_custom) or "nắn vệ tinh" in str(props.get("name", "")):
            continue
        geom = feat.get("geometry", {})
        if geom.get("type") != "LineString":
            continue
        coords = geom.get("coordinates", [])
        if len(coords) < 2:
            continue
        px_pts = [((pt[0] - west) / cell_w, (north - pt[1]) / cell_h) for pt in coords]
        width_px = 3 if strahler >= 4 else (2 if strahler == 3 else 1)
        river_draw.line(px_pts, fill=1, width=width_px)
        strahler_draw.line(px_pts, fill=min(4, max(1, strahler)), width=width_px)

    river_mask = np.array(river_img, dtype=np.uint8) > 0
    river_strahler = np.array(river_strahler_img, dtype=np.uint8)

    # 3. Raster hóa các hồ chứa & đầm phá (lọc bỏ hồ đã tẩy xóa + gộp hồ tùy biến)
    with open(LAKES_PATH, "r", encoding="utf-8") as f:
        lakes_data = json.load(f)

    filtered_base_lakes = [
        feat for feat in lakes_data.get("features", []) if not is_deleted_lake(feat.get("properties", {}))
    ]
    active_custom_lakes = [
        feat for feat in custom_lakes if not is_deleted_lake(feat.get("properties", {}))
    ]
    all_lake_features = filtered_base_lakes + active_custom_lakes

    lake_mask = np.zeros((rows, cols), dtype=bool)
    estuary_mask = np.zeros((rows, cols), dtype=bool)
    lake_surface_dm = np.zeros((rows, cols), dtype=np.int16)
    lake_depth_dm = np.zeros((rows, cols), dtype=np.int16)
    lake_bank_dm = np.full((rows, cols), UNREACHABLE_DM, dtype=np.int16)

    def draw_ring(draw_obj, ring, fill_val):
        pts = [((pt[0] - west) / cell_w, (north - pt[1]) / cell_h) for pt in ring]
        if len(pts) >= 3:
            draw_obj.polygon(pts, fill=fill_val)

    for feat in all_lake_features:
        props = feat.get("properties", {})
        geom = feat.get("geometry", {})
        gtype = geom.get("type")
        coords = geom.get("coordinates", [])
        tmp_img = Image.new("L", (cols, rows), 0)
        tmp_draw = ImageDraw.Draw(tmp_img)

        if gtype == "Polygon" and coords:
            draw_ring(tmp_draw, coords[0], 1)
        elif gtype == "MultiPolygon" and coords:
            for poly in coords:
                if poly:
                    draw_ring(tmp_draw, poly[0], 1)
        else:
            continue

        pmask = np.array(tmp_img, dtype=np.uint8) > 0
        if not np.any(pmask):
            continue

        wtype = str(props.get("water_body_type", "")).lower()
        name = str(props.get("name", "")).lower()
        is_open_bay = ("vịnh" in name) or ("vịnh" in wtype)
        is_est = (not is_open_bay) and (("đầm" in name) or ("đầm" in wtype))
        if is_open_bay:
            # Vịnh biển mở nối trực tiếp Biển Đông -> xếp vào mặt nạ biển, không phát sinh tràn lũ sông
            ocean_mask |= pmask
            continue
        surf_prop = props.get("mean_surface_ele_m")
        depth_prop = props.get("depth_m") if props.get("depth_m") is not None else props.get("avg_depth_m")
        bank_prop = props.get("bank_crest_m")

        interior_dem = dem_f[pmask]
        med_dem = float(np.median(interior_dem)) if interior_dem.size > 0 else 0.0
        if surf_prop is not None and not is_est:
            surf_m = max(float(surf_prop), med_dem) if abs(float(surf_prop) - med_dem) < 35.0 else med_dem
        elif is_est:
            surf_m = max(0.1, float(surf_prop) if surf_prop is not None else 0.2)
        else:
            surf_m = med_dem

        depth_m = float(depth_prop) if depth_prop is not None else (2.5 if is_est else 4.0)
        depth_m = max(1.2, min(12.0, depth_m))

        dil = ndimage.binary_dilation(pmask, iterations=2) & (~pmask)
        rim_vals = dem_f[dil]
        rim_m = float(np.percentile(rim_vals, 30)) if rim_vals.size > 0 else (surf_m + 1.4)
        bank_m = float(bank_prop) if bank_prop is not None else max(surf_m + 0.9, rim_m)

        lake_mask |= pmask
        if is_est:
            estuary_mask |= pmask
            ocean_mask[pmask] = False

        lake_surface_dm[pmask] = int(round(surf_m * 10.0))
        lake_depth_dm[pmask] = int(round(depth_m * 10.0))
        lake_bank_dm[pmask] = int(round(bank_m * 10.0))

    river_coastal_buf = ndimage.binary_dilation(river_mask, iterations=2)
    ocean_mask[river_coastal_buf & (dem_f > -0.5)] = False
    river_mask[ocean_mask] = False

    seed_type = np.zeros((rows, cols), dtype=np.uint8)  # 0=land, 1=river, 2=lake, 3=ocean
    seed_type[ocean_mask] = 3
    seed_type[river_mask] = 1
    seed_type[lake_mask] = 2

    is_seed = (seed_type == 1) | (seed_type == 2)
    print(
        f"🌱 Hạt giống: sông={int((seed_type==1).sum()):,} ô, hồ/đầm={int((seed_type==2).sum()):,} ô, biển={int((seed_type==3).sum()):,} ô"
    )

    # 4. Tính WSE nền, cao độ đáy khắc lòng dẫn và cao độ bờ cho từng ô hạt giống
    valley_min_f = ndimage.minimum_filter(dem_f, size=3)
    land_near_river = (~is_seed) & (~ocean_mask)

    base_wse_dm = np.zeros((rows, cols), dtype=np.int16)
    bank_crest_dm = np.full((rows, cols), UNREACHABLE_DM, dtype=np.int16)
    effective_dem_dm = dem_dm.copy()

    riv_ys, riv_xs = np.where(seed_type == 1)
    for r, c in zip(riv_ys, riv_xs):
        st_ord = int(river_strahler[r, c])
        ch_depth_m = 2.4 if st_ord >= 4 else (1.6 if st_ord == 3 else (1.1 if st_ord == 2 else 0.7))
        v_elev = float(valley_min_f[r, c])
        r0, r1 = max(0, r - 2), min(rows, r + 3)
        c0, c1 = max(0, c - 2), min(cols, c + 3)
        sub_land = land_near_river[r0:r1, c0:c1]
        if np.any(sub_land):
            bank_vals = dem_f[r0:r1, c0:c1][sub_land]
            # Trung vị vùng bờ liền kề - 0.15m để phản ánh gờ bờ tự nhiên không bị quá thấp hay quá cao
            low_bank = float(np.percentile(bank_vals, 35))
            bank_m = max(v_elev + 0.65, low_bank)
        else:
            bank_m = v_elev + 0.9

        wse0_m = min(v_elev + 0.05, bank_m - 0.55)
        bed_m = wse0_m - ch_depth_m

        effective_dem_dm[r, c] = int(round(bed_m * 10.0))
        base_wse_dm[r, c] = int(round(wse0_m * 10.0))
        bank_crest_dm[r, c] = int(round(bank_m * 10.0))

    lake_ys, lake_xs = np.where(seed_type == 2)
    for r, c in zip(lake_ys, lake_xs):
        wse0_dm = int(lake_surface_dm[r, c])
        bed_dm = wse0_dm - int(lake_depth_dm[r, c])
        effective_dem_dm[r, c] = bed_dm
        base_wse_dm[r, c] = wse0_dm
        bank_crest_dm[r, c] = int(lake_bank_dm[r, c])

    # Gán trạm thủy văn gần nhất cho hạt giống
    seed_station = np.zeros((rows, cols), dtype=np.uint8)
    seed_ys, seed_xs = np.where(is_seed)
    seed_lons = west + (seed_xs + 0.5) * cell_w
    seed_lats = north - (seed_ys + 0.5) * cell_h
    d2_all = (
        (seed_lons[:, None] - STATION_COORDS[None, :, 0]) ** 2
        + (seed_lats[:, None] - STATION_COORDS[None, :, 1]) ** 2
    )
    seed_station[seed_ys, seed_xs] = np.argmin(d2_all, axis=1).astype(np.uint8)

    # ═══════════════════════════════════════════════════════════════════════════
    # PASS 1: HAND DRAINAGE ATTRIBUTION (Priority-Flood sắp xếp theo DEM tăng dần)
    # Bảo đảm mọi điểm đất gán về đường thoát thủy văn thấp nhất liền kề (Nobre 2011)
    # Không bao giờ để hồ/suối núi cao gán xuống đồng bằng ven biển!
    # ═══════════════════════════════════════════════════════════════════════════
    print("🔄 Pass 1: Tính bề mặt chuẩn thoát lũ HAND (Priority-Flood theo cao độ DEM)...")
    valley_base_wse_dm = np.full((rows, cols), UNREACHABLE_DM, dtype=np.int16)
    origin_station = np.zeros((rows, cols), dtype=np.uint8)
    visited_p1 = np.zeros((rows, cols), dtype=bool)

    heap1 = []
    for r, c in zip(seed_ys, seed_xs):
        valley_base_wse_dm[r, c] = base_wse_dm[r, c]
        origin_station[r, c] = seed_station[r, c]
        visited_p1[r, c] = True
        heapq.heappush(heap1, (int(dem_dm[r, c]), int(r), int(c)))

    neighbors_4 = [(-1, 0), (1, 0), (0, -1), (0, 1)]
    neighbors_8 = [
        (-1, 0, 1.0, 90.0),
        (1, 0, 1.0, 270.0),
        (0, -1, 1.0, 180.0),
        (0, 1, 1.0, 0.0),
        (-1, -1, 1.4142, 135.0),
        (-1, 1, 1.4142, 45.0),
        (1, -1, 1.4142, 225.0),
        (1, 1, 1.4142, 315.0),
    ]

    while heap1:
        _, r, c = heapq.heappop(heap1)
        u_wse = int(valley_base_wse_dm[r, c])
        u_st = int(origin_station[r, c])
        for dr, dc in neighbors_4:
            nr, nc = r + dr, c + dc
            if nr < 0 or nr >= rows or nc < 0 or nc >= cols:
                continue
            if visited_p1[nr, nc] or seed_type[nr, nc] == 3:
                continue
            visited_p1[nr, nc] = True
            valley_base_wse_dm[nr, nc] = u_wse
            origin_station[nr, nc] = u_st
            heapq.heappush(heap1, (int(dem_dm[nr, nc]), nr, nc))

    # Tính HAND(r, c) = max(0, DEM_land - valley_base_wse) cho đất liền
    hand_dm = np.maximum(0, dem_dm.astype(np.int32) - valley_base_wse_dm.astype(np.int32))
    hand_dm[is_seed] = 0

    # ═══════════════════════════════════════════════════════════════════════════
    # PASS 2: OVERBANK HYDROLOGICAL CONNECTIVITY (Priority-Flood theo spill_rise)
    # Chỉ lan từ lòng sông/hồ khi vượt cao độ bờ sông; gặp đê/đồi cao sẽ bị chặn,
    # bảo đảm vùng trũng kín bị cô lập phía sau không bao giờ ngập.
    # ═══════════════════════════════════════════════════════════════════════════
    print("🔄 Pass 2: Tính ngưỡng tràn bờ & kết nối thủy văn 8 hướng...")
    spill_rise_dm = np.full((rows, cols), UNREACHABLE_DM, dtype=np.int16)
    arrival_min = np.full((rows, cols), 65535, dtype=np.uint16)
    flow_dir = np.full((rows, cols), 255, dtype=np.uint8)
    dist_loss_dm = np.zeros((rows, cols), dtype=np.float32)

    heap2 = []
    # Các dòng suối nguồn Strahler 1 trên sườn núi cao (DEM > 80m) có lưu lượng nhỏ
    # không đóng vai trò nguồn gây ngập đồng bằng diện rộng -> chỉ giữ nước trong lòng suối
    for r, c in zip(seed_ys, seed_xs):
        spill_rise_dm[r, c] = 0
        arrival_min[r, c] = 0
        # Chỉ phát tràn bờ từ sông Strahler >= 2, sông vùng thấp (<= 80m), hoặc hồ chứa/đầm phá
        if seed_type[r, c] == 2 or river_strahler[r, c] >= 2 or dem_f[r, c] <= 60.0:
            heapq.heappush(heap2, (0, int(r), int(c)))

    while heap2:
        cur_spill, r, c = heapq.heappop(heap2)
        if cur_spill > spill_rise_dm[r, c]:
            continue

        u_is_seed = is_seed[r, c]
        u_origin_wse = int(valley_base_wse_dm[r, c])
        u_arr = int(arrival_min[r, c])
        u_loss = float(dist_loss_dm[r, c])
        u_dem = int(effective_dem_dm[r, c])
        # Độ dâng cần thiết để vượt qua chính bờ sông/hồ tại điểm nguồn
        bank_req_dm = (int(bank_crest_dm[r, c]) - u_origin_wse) if u_is_seed else -32768
        # Suối nhỏ cấp 1 ở vùng trung du có bờ tự nhiên tối thiểu +1.2m
        if u_is_seed and seed_type[r, c] == 1 and river_strahler[r, c] == 1:
            bank_req_dm = max(bank_req_dm, 12)

        for dr, dc, dist_mult, angle_deg in neighbors_8:
            nr, nc = r + dr, c + dc
            if nr < 0 or nr >= rows or nc < 0 or nc >= cols:
                continue
            if seed_type[nr, nc] != 0:
                continue

            # Chặn nhảy cóc qua ranh giới lưu vực có cao độ nền chênh > 18m
            v_valley_wse = int(valley_base_wse_dm[nr, nc])
            if v_valley_wse == UNREACHABLE_DM or abs(v_valley_wse - u_origin_wse) > 180:
                continue

            v_hand = int(hand_dm[nr, nc])
            v_dem = int(effective_dem_dm[nr, nc])
            step_m = cell_meters * dist_mult

            # Tổn thất thủy lực trên bãi tràn theo khoảng cách & nhám thảm phủ (~0.25 m/km cơ sở)
            rough_factor = 1.0 + min(1.5, float(canopy_f[nr, nc]) * 0.08)
            step_loss_dm = (step_m / 1000.0) * 2.5 * rough_factor
            new_loss = u_loss + step_loss_dm

            terrain_req_dm = v_hand + int(round(new_loss))
            new_spill = cur_spill
            if bank_req_dm > new_spill:
                new_spill = bank_req_dm
            if terrain_req_dm > new_spill:
                new_spill = terrain_req_dm

            if new_spill > MAX_SPILL_RISE_DM:
                continue

            if new_spill < spill_rise_dm[nr, nc]:
                spill_rise_dm[nr, nc] = new_spill
                dist_loss_dm[nr, nc] = new_loss

                slope = max(0.0006, abs(v_dem - u_dem) * 0.1 / step_m + 0.0005)
                manning_n = 0.035 + min(0.10, float(canopy_f[nr, nc]) * 0.005)
                vel = max(0.25, min(2.2, (1.0 / manning_n) * (0.65 ** 0.6667) * math.sqrt(slope)))
                dt_min = max(1, int(round((step_m / vel) / 60.0)))
                arrival_min[nr, nc] = min(65534, u_arr + dt_min)

                flow_dir[nr, nc] = int(round((angle_deg / 360.0) * 254.0)) % 255
                heapq.heappush(heap2, (new_spill, nr, nc))

    connected_land = (seed_type == 0) & (spill_rise_dm <= MAX_SPILL_RISE_DM)
    print(
        f"✅ Hoàn tất 2-Pass: {int(connected_land.sum()):,} ô vùng trũng/đồng bằng kết nối thủy văn "
        f"({100.0 * connected_land.sum() / (rows * cols):.1f}%)"
    )

    # ═══════════════════════════════════════════════════════════════════════════
    # PASS 3: PLUVIAL DEPRESSION & URBAN LOW-BASIN PONDING CAPACITY
    # Xác định các hố trũng kín (DEM_filled - DEM) và vùng trũng đô thị bằng phẳng
    # nơi nước mưa lắng đọng dâng cao dù không liên thông trực tiếp với sông/biển.
    # ═══════════════════════════════════════════════════════════════════════════
    print("🔄 Pass 3: Tính dung tích trũng kín & vùng tụ nước mưa đô thị (Pluvial Ponding)...")
    gy, gx = np.gradient(dem_f, cell_meters, cell_meters)
    slope_deg = np.degrees(np.arctan(np.hypot(gx, gy)))

    filled_f = np.full((rows, cols), 99999.0, dtype=np.float32)
    vis_p3 = np.zeros((rows, cols), dtype=bool)
    heap3 = []
    for r in range(rows):
        for c in (0, cols - 1):
            vis_p3[r, c] = True
            filled_f[r, c] = float(dem_f[r, c])
            heapq.heappush(heap3, (float(dem_f[r, c]), r, c))
    for c in range(1, cols - 1):
        for r in (0, rows - 1):
            vis_p3[r, c] = True
            filled_f[r, c] = float(dem_f[r, c])
            heapq.heappush(heap3, (float(dem_f[r, c]), r, c))
    oy3, ox3 = np.where((seed_type == 3) | is_seed)
    for r, c in zip(oy3, ox3):
        if not vis_p3[r, c]:
            vis_p3[r, c] = True
            filled_f[r, c] = float(dem_f[r, c])
            heapq.heappush(heap3, (float(dem_f[r, c]), int(r), int(c)))

    while heap3:
        z_cur, r, c = heapq.heappop(heap3)
        for dr, dc, _, _ in neighbors_8:
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and not vis_p3[nr, nc]:
                vis_p3[nr, nc] = True
                z_next = max(z_cur, float(dem_f[nr, nc]))
                filled_f[nr, nc] = z_next
                heapq.heappush(heap3, (z_next, nr, nc))

    sink_m = np.maximum(0.0, filled_f - dem_f)
    sink_low_m = np.where(
        (seed_type == 0) & (dem_f >= 0.0) & (dem_f <= 25.0) & (slope_deg <= 6.0) & (sink_m >= 0.15),
        sink_m,
        0.0,
    )
    # Vùng trũng đồng bằng/đô thị thấp phẳng (DEM <= 5.0m, dốc <= 2.2 độ, thung lũng thấp)
    # cho phép mô phỏng nước mưa lắng đọng dâng dần từ đáy trũng và rút chậm khi ngừng mưa
    urban_low_mask = (
        (seed_type == 0)
        & (dem_f >= 0.1)
        & (dem_f <= 5.0)
        & (slope_deg <= 2.2)
        & (valley_base_wse_dm <= 120)
    )
    urban_pond_m = np.where(urban_low_mask, np.clip((5.0 - dem_f) * 0.45, 0.0, 2.2), 0.0)
    pluvial_cap_m = np.clip(np.maximum(sink_low_m, urban_pond_m), 0.0, 4.5)
    pluvial_cap_dm = np.clip(np.round(pluvial_cap_m * 10.0), 0, 250).astype(np.uint8)
    pluvial_cells = int((pluvial_cap_dm > 0).sum())
    print(f"✅ Pass 3: {pluvial_cells:,} ô trũng kín / tụ mưa đô thị ({int(round(pluvial_cells * (cell_meters ** 2) / 10000.0)):,} ha)")

    cell_area_ha = (cell_meters * cell_meters) / 10000.0
    for rise_m in [0.0, 0.5, 1.5, 2.75, 4.2]:
        rise_dm = int(round(rise_m * 10.0))
        flooded_land = connected_land & (spill_rise_dm < rise_dm)
        print(f"   • Mực nước dâng +{rise_m:.2f}m -> diện tích tràn bờ kết nối: {int(round(flooded_land.sum() * cell_area_ha)):,} ha")

    # Kiểm chứng các điểm then chốt
    check_pts = [
        ("Vĩnh Phương (trũng ven sông)", 109.1522, 12.2824),
        ("Diên Khánh (bãi bồi)", 109.0917, 12.2533),
        ("Ninh Hòa (Sông Dinh)", 109.1167, 12.4883),
        ("Phan Rang (Sông Cái PR)", 108.9950, 11.5650),
        ("Đỉnh Hòn Bà (núi cao)", 108.9499, 12.1201),
    ]
    for pname, plon, plat in check_pts:
        pc = int((plon - west) / cell_w)
        pr = int((north - plat) / cell_h)
        print(
            f"   • {pname:28s}: DEM={effective_dem_dm[pr, pc]/10:6.1f}m | ValleyWSE={valley_base_wse_dm[pr, pc]/10:6.1f}m "
            f"| HAND={hand_dm[pr, pc]/10:5.1f}m | SpillRise={spill_rise_dm[pr, pc]}"
        )

    # 7. Đóng gói nhị phân nén gzip
    flags_station = (origin_station & 0x0F) | ((seed_type & 0x03) << 4) | (estuary_mask.astype(np.uint8) << 6)
    arrival_q = np.where(arrival_min >= 65535, 255, np.clip(np.round(arrival_min / 5.0), 0, 254)).astype(np.uint8)

    header = struct.pack("<4sHHHH", b"FVMH", 2, rows, cols, 0)
    payload_bytes = (
        header
        + effective_dem_dm.astype("<i2").tobytes()
        + spill_rise_dm.astype("<i2").tobytes()
        + valley_base_wse_dm.astype("<i2").tobytes()
        + flags_station.astype(np.uint8).tobytes()
        + arrival_q.astype(np.uint8).tobytes()
        + flow_dir.astype(np.uint8).tobytes()
        + pluvial_cap_dm.astype(np.uint8).tobytes()
    )

    os.makedirs(OUT_DIR, exist_ok=True)
    with gzip.open(OUT_BIN_GZ, "wb", compresslevel=6) as gz:
        gz.write(payload_bytes)

    gz_mb = os.path.getsize(OUT_BIN_GZ) / (1024 * 1024)
    meta = {
        "title": "FVM 3D Hydrological Connectivity & Pluvial Ponding Raster (~92m)",
        "version": 2,
        "format": "FVMH_v2_int16_decimeters",
        "bounds": {
            "west": round(west, 8),
            "south": round(south, 8),
            "east": round(east, 8),
            "north": round(north, 8),
        },
        "dimensions": {
            "rows": rows,
            "cols": cols,
            "cellWidth": cell_w,
            "cellHeight": cell_h,
            "cellMeters": round(cell_meters, 2),
            "totalPoints": rows * cols,
        },
        "stats": {
            "riverSeedCells": int((seed_type == 1).sum()),
            "lakeSeedCells": int((seed_type == 2).sum()),
            "oceanCells": int((seed_type == 3).sum()),
            "connectedFloodplainCells": int(connected_land.sum()),
            "pluvialPondingCells": pluvial_cells,
            "maxSpillRiseMeters": MAX_SPILL_RISE_DM / 10.0,
            "binaryRawBytes": len(payload_bytes),
            "binaryGzipBytes": os.path.getsize(OUT_BIN_GZ),
        },
        "stations": [{"index": i, "id": s[0], "lon": s[1], "lat": s[2]} for i, s in enumerate(STATIONS)],
    }

    with open(OUT_META, "w", encoding="utf-8") as mf:
        json.dump(meta, mf, ensure_ascii=False, indent=2)

    print(f"💾 Đã xuất: {OUT_BIN_GZ} ({gz_mb:.2f} MB gzipped, {len(payload_bytes)/1024/1024:.2f} MB raw)")


if __name__ == "__main__":
    main()
