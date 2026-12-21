#!/usr/bin/env python3
"""
du_lieu_api/fetch_sentinel1_rtc_10m.py
=============================================================================
Thu thập tự động ảnh Radar Sentinel-1 RTC (độ phân giải gốc 10 m, COG)
qua Microsoft Planetary Computer STAC API (không cần tài khoản / API key)
cho TOÀN BỘ 8 trận lũ lịch sử thời kỳ Sentinel-1 tại Khánh Hòa (2016–2025).

Đầu ra:
  1. du_lieu_api/15_sentinel1_rtc_10m/sentinel1_rtc_catalog.json
     - Hồ sơ truy xuất nguồn gốc STAC (Item ID, thời gian UTC, quỹ đạo, diện tích ngập km²)
  2. du_lieu_api/15_sentinel1_rtc_10m/raw_10m/<event>_nhatrang_10m_*.tif
     - Ảnh GeoTIFF 10 m gốc thực sự (VV dB, ΔVV dB, mặt nạ ngập 10 m) cho rốn lũ Nha Trang – Diên Khánh
  3. data/processed/sentinel1_multi_event_90m.npz
     - Bộ mặt nạ ngập đa sự kiện 8 trận lũ đồng bộ chuẩn lưới 1861 × 1381 (92,77 m)
       khớp fvm_hydro_raster_90m + worldcover_90m_grid + jrc_permanent_water_mask_90m
  4. public/data/flood/sentinel1_multi_event_summary.json
     - Thống kê tóm tắt đa sự kiện cho WebGIS & huấn luyện AI
=============================================================================
"""

from __future__ import annotations

import datetime as dt
import gzip
import json
import math
import struct
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import numpy as np
import rasterio
from PIL import Image, ImageDraw
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject, transform_bounds
from scipy.ndimage import binary_opening, median_filter

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", line_buffering=True)

ROOT = Path(__file__).resolve().parent.parent
API_DIR = ROOT / "du_lieu_api"
S1_DIR = API_DIR / "15_sentinel1_rtc_10m"
RAW_10M_DIR = S1_DIR / "raw_10m"
PROC_DIR = ROOT / "data" / "processed"
PUBLIC_DATA = ROOT / "public" / "data"
PUBLIC_HYDRO = PUBLIC_DATA / "hydro"
PUBLIC_FLOOD = PUBLIC_DATA / "flood"

for d in (S1_DIR, RAW_10M_DIR, PROC_DIR, PUBLIC_FLOOD):
    d.mkdir(parents=True, exist_ok=True)

STAC_SEARCH_URL = "https://planetarycomputer.microsoft.com/api/stac/v1/search"
SAS_TOKEN_URL = "https://planetarycomputer.microsoft.com/api/sas/v1/token/sentinel-1-rtc"

# Cấu hình cặp ngày ngập (flood) & quỹ đạo chuẩn nhất cho 8 trận lũ lịch sử Khánh Hòa (2016–2025)
# Chọn cùng relative_orbit giữa ảnh ngập và ảnh nền khô để loại trừ sai lệch góc chiếu radar!
EVENT_ORBIT_PLAN: list[dict[str, Any]] = [
    {
        "event_id": "KH-2016-12",
        "flood_date": "2016-12-13",
        "rel_orbit": 120,
        "dry_window": ("2016-08-15", "2016-10-20"),
        "export_raw_10m": False,
    },
    {
        "event_id": "KH-2017-11-DAMREY",
        "flood_date": "2017-11-10",
        "rel_orbit": 55,
        "dry_window": ("2017-08-01", "2017-10-15"),
        "export_raw_10m": True,
    },
    {
        "event_id": "KH-2018-11-TORAJI",
        "flood_date": "2018-11-21",
        "rel_orbit": 120,
        "dry_window": ("2018-08-01", "2018-10-20"),
        "export_raw_10m": False,
    },
    {
        "event_id": "KH-2020-11",
        "flood_date": "2020-11-30",
        "rel_orbit": 55,
        "dry_window": ("2020-08-01", "2020-10-15"),
        "export_raw_10m": True,
    },
    {
        "event_id": "KH-2021-11",
        "flood_date": "2021-11-29",
        "rel_orbit": 120,
        "dry_window": ("2021-08-01", "2021-10-15"),
        "export_raw_10m": True,
    },
    {
        "event_id": "KH-2022-12",
        "flood_date": "2022-12-02",
        "rel_orbit": 55,
        "dry_window": ("2022-08-01", "2022-10-15"),
        "export_raw_10m": False,
    },
    {
        "event_id": "KH-2024-11",
        "flood_date": "2024-11-25",
        "rel_orbit": 120,
        "dry_window": ("2024-04-01", "2024-08-31"),
        "export_raw_10m": False,
    },
    {
        "event_id": "KH-2025-11",
        "flood_date": "2025-11-16",
        "rel_orbit": 55,
        "dry_window": ("2025-07-15", "2025-10-15"),
        "export_raw_10m": True,
    },
]

# Rốn lũ Nha Trang – Diên Khánh để xuất GeoTIFF 10 m gốc nguyên bản (EPSG:4326, ~0.00009 deg ≈ 10 m)
NHATRANG_10M_BOUNDS = (109.04, 12.18, 109.23, 12.33)  # west, south, east, north (~20.6 x 16.6 km)

GDAL_ENV = {
    "GDAL_DISABLE_READDIR_ON_OPEN": "EMPTY_DIR",
    "CPL_VSIL_CURL_ALLOWED_EXTENSIONS": ".tif,.tiff",
    "GDAL_HTTP_MULTIRANGE": "YES",
    "GDAL_HTTP_MERGE_CONSECUTIVE_RANGES": "YES",
    "GDAL_HTTP_MAX_RETRY": "4",
    "GDAL_HTTP_RETRY_DELAY": "1.5",
    "VSI_CACHE": "TRUE",
    "VSI_CACHE_SIZE": "67108864",
}


class SasTokenManager:
    def __init__(self) -> None:
        self._token = ""
        self._expires_at = 0.0

    def get(self) -> str:
        now = time.time()
        if not self._token or now > self._expires_at - 300:
            req = urllib.request.Request(SAS_TOKEN_URL, headers={"User-Agent": "FVM-3D-Research/1.0"})
            with urllib.request.urlopen(req, timeout=25) as r:
                payload = json.loads(r.read().decode("utf-8"))
            self._token = payload["token"]
            self._expires_at = now + 2400  # refresh after 40m
        return self._token


SAS_MGR = SasTokenManager()


def stac_search(bbox: list[float], d0: str, d1: str, rel_orbit: int | None = None, limit: int = 50) -> list[dict[str, Any]]:
    body: dict[str, Any] = {
        "collections": ["sentinel-1-rtc"],
        "bbox": bbox,
        "datetime": f"{d0}T00:00:00Z/{d1}T23:59:59Z",
        "limit": limit,
    }
    if rel_orbit is not None:
        body["query"] = {"sat:relative_orbit": {"eq": rel_orbit}}
    req = urllib.request.Request(
        STAC_SEARCH_URL,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json", "User-Agent": "FVM-3D-Research/1.0"},
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8")).get("features", [])


def load_reference_grid() -> dict[str, Any]:
    meta = json.loads((PUBLIC_HYDRO / "fvm_hydro_raster_meta.json").read_text(encoding="utf-8"))
    raw = gzip.decompress((PUBLIC_HYDRO / "fvm_hydro_raster_90m.bin.gz").read_bytes())
    _, rows, cols = struct.unpack_from("<HHH", raw, 4)
    n = rows * cols
    off = 12
    dem_m = np.frombuffer(raw, dtype="<i2", count=n, offset=off).reshape(rows, cols).astype(np.float32) * 0.1
    off += n * 2
    spill_m = np.frombuffer(raw, dtype="<i2", count=n, offset=off).reshape(rows, cols).astype(np.float32) * 0.1
    off += n * 2
    base_wse_m = np.frombuffer(raw, dtype="<i2", count=n, offset=off).reshape(rows, cols).astype(np.float32) * 0.1
    off += n * 2
    flags = np.frombuffer(raw, dtype=np.uint8, count=n, offset=off).reshape(rows, cols)

    hand_m = np.maximum(0.0, dem_m - base_wse_m)
    seed_type = (flags >> 4) & 0x03
    cell_m = float(meta["dimensions"]["cellMeters"])
    gy, gx = np.gradient(dem_m, cell_m)
    slope_deg = np.degrees(np.arctan(np.hypot(gx, gy))).astype(np.float32)

    jrc = np.load(PROC_DIR / "jrc_permanent_water_mask_90m.npz")
    jrc_perm = jrc["permanent_water_mask"].astype(bool)

    bounds = meta["bounds"]
    gj = json.loads((PUBLIC_DATA / "khanhhoa_boundary.geojson").read_text(encoding="utf-8"))
    img = Image.new("L", (cols, rows), 0)
    draw = ImageDraw.Draw(img)
    dx = (bounds["east"] - bounds["west"]) / cols
    dy = (bounds["north"] - bounds["south"]) / rows
    feats = gj.get("features", [gj]) if gj.get("type") == "FeatureCollection" else [gj]
    for feat in feats:
        geom = feat.get("geometry", feat)
        gt = geom.get("type")
        polys = [geom["coordinates"]] if gt == "Polygon" else (geom["coordinates"] if gt == "MultiPolygon" else [])
        for poly in polys:
            if poly and len(poly[0]) >= 3:
                pts = [((lon - bounds["west"]) / dx, (bounds["north"] - lat) / dy) for lon, lat in poly[0]]
                draw.polygon(pts, outline=1, fill=1)
    kh_mask = np.array(img, dtype=bool)

    transform = from_bounds(bounds["west"], bounds["south"], bounds["east"], bounds["north"], cols, rows)
    return {
        "rows": rows,
        "cols": cols,
        "bounds": bounds,
        "transform": transform,
        "cell_m": cell_m,
        "dem_m": dem_m,
        "hand_m": hand_m,
        "slope_deg": slope_deg,
        "seed_type": seed_type,
        "jrc_perm": jrc_perm,
        "kh_mask": kh_mask,
    }


def warp_cog_item_to_grid(
    item: dict[str, Any],
    band_key: str,
    dst_shape: tuple[int, int],
    dst_transform: Any,
    dst_bounds_wgs84: tuple[float, float, float, float],
    dst_crs: str = "EPSG:4326",
    use_overview_level: int | None = 2,
) -> np.ndarray:
    """
    Đọc đúng cửa sổ COG từ Planetary Computer (chỉ tải đúng vùng giao Khánh Hòa + chọn overview tối ưu)
    rồi tái chiếu từ RAM sang lưới đích. Nhanh hơn 20-50× so với reproject trực tiếp toàn ảnh 28k×21k.
    """
    href = item["assets"][band_key]["href"] + "?" + SAS_MGR.get()
    dst = np.full(dst_shape, np.nan, dtype=np.float32)
    open_kwargs: dict[str, Any] = {}
    if use_overview_level is not None:
        open_kwargs["overview_level"] = use_overview_level

    with rasterio.Env(**GDAL_ENV):
        with rasterio.open(href, **open_kwargs) as src:
            # Quy đổi khung đích sang hệ tọa độ UTM của COG và cắt giao với phạm vi tile
            bx = transform_bounds(dst_crs, src.crs, *dst_bounds_wgs84, densify_pts=16)
            sb = src.bounds
            ix0, iy0 = max(bx[0], sb.left), max(bx[1], sb.bottom)
            ix1, iy1 = min(bx[2], sb.right), min(bx[3], sb.top)
            if ix1 <= ix0 or iy1 <= iy0:
                return dst

            win = rasterio.windows.from_bounds(ix0, iy0, ix1, iy1, transform=src.transform)
            win = win.round_offsets().round_lengths()
            # Kẹp cửa sổ trong kích thước ảnh hiện tại
            full_win = rasterio.windows.Window(0, 0, src.width, src.height)
            win = win.intersection(full_win)
            if win.width < 2 or win.height < 2:
                return dst

            src_arr = src.read(1, window=win).astype(np.float32)
            src_win_tf = src.window_transform(win)
            nodata = src.nodata
            if nodata is not None:
                src_arr[src_arr == nodata] = np.nan
            src_arr[src_arr <= 1e-6] = np.nan

            reproject(
                source=src_arr,
                destination=dst,
                src_transform=src_win_tf,
                src_crs=src.crs,
                src_nodata=np.nan,
                dst_transform=dst_transform,
                dst_crs=dst_crs,
                dst_nodata=np.nan,
                resampling=Resampling.bilinear,
            )
    dst[dst <= 1e-6] = np.nan
    return dst


def mosaic_date_items(
    items: list[dict[str, Any]],
    band_key: str,
    dst_shape: tuple[int, int],
    dst_transform: Any,
    dst_bounds_wgs84: tuple[float, float, float, float],
    use_overview_level: int | None = 2,
) -> np.ndarray:
    """Ghép mosaic nhiều tile cùng ngày (cùng quỹ đạo) vào lưới chuẩn bằng trung bình điểm hợp lệ."""
    acc = np.zeros(dst_shape, dtype=np.float64)
    cnt = np.zeros(dst_shape, dtype=np.uint16)

    with ThreadPoolExecutor(max_workers=min(4, max(1, len(items)))) as ex:
        futs = [
            ex.submit(
                warp_cog_item_to_grid,
                it,
                band_key,
                dst_shape,
                dst_transform,
                dst_bounds_wgs84,
                "EPSG:4326",
                use_overview_level,
            )
            for it in items
        ]
        for f in as_completed(futs):
            arr = f.result()
            valid = np.isfinite(arr)
            acc[valid] += arr[valid]
            cnt[valid] += 1

    out = np.full(dst_shape, np.nan, dtype=np.float32)
    m = cnt > 0
    out[m] = (acc[m] / cnt[m]).astype(np.float32)
    return out


def linear_to_db_filtered(arr: np.ndarray, filter_size: int = 3) -> np.ndarray:
    db = np.full(arr.shape, np.nan, dtype=np.float32)
    m = np.isfinite(arr) & (arr > 1e-6)
    db[m] = 10.0 * np.log10(arr[m])
    if filter_size > 1 and np.any(m):
        # Lọc speckle 3x3 mà không để NaN lan rộng
        med_val = float(np.nanmedian(db))
        filled = np.where(m, db, med_val)
        filt = median_filter(filled, size=filter_size).astype(np.float32)
        db = np.where(m, filt, np.nan)
    return db


def pick_best_dry_dates(items: list[dict[str, Any]], max_dates: int = 2) -> list[tuple[str, list[dict[str, Any]]]]:
    by_date: dict[str, list[dict[str, Any]]] = {}
    for it in items:
        d = it["properties"]["datetime"][:10]
        by_date.setdefault(d, []).append(it)
    # Ưu tiên ngày có đủ nhiều tile phủ tỉnh nhất và gần mùa khô trước lũ nhất
    ranked = sorted(by_date.items(), key=lambda kv: (len(kv[1]), kv[0]), reverse=True)
    return ranked[:max_dates]


def detect_flood_mask(
    vv_flood_db: np.ndarray,
    vv_dry_db: np.ndarray,
    vh_flood_db: np.ndarray,
    vh_dry_db: np.ndarray,
    land_valid: np.ndarray,
    slope_deg: np.ndarray,
    dem_m: np.ndarray,
    hand_m: np.ndarray,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    Phát hiện vết ngập chuẩn khoa học Sentinel-1 SAR (Change Detection + Low Backscatter + Terrain Guard):
      - Giảm tán xạ ngược cùng quỹ đạo: ΔVV <= -2.5 dB hoặc ΔVH <= -2.5 dB
      - Tán xạ ngược thấp đặc trưng mặt nước phẳng: VV_flood <= -13.5 dB hoặc VH_flood <= -20.0 dB
      - Loại nhiễu sườn núi dốc & bóng đổ radar: slope < 12°, dem <= 150 m, hand <= 25 m
      - Lọc nhiễu muối tiêu (binary opening 1 bước loại điểm đơn lẻ cô lập)
    """
    dvv = vv_flood_db - vv_dry_db
    dvh = vh_flood_db - vh_dry_db

    obs_ok = np.isfinite(vv_flood_db) & np.isfinite(vv_dry_db) & np.isfinite(vh_flood_db) & np.isfinite(vh_dry_db)
    vv_drop = (dvv <= -2.5) & (vv_flood_db <= -13.5)
    vh_drop = (dvh <= -2.5) & (vh_flood_db <= -20.0)
    # Điều kiện kép kết hợp: hoặc VV rõ rệt, hoặc VH rõ rệt kèm VV cũng giảm >= 1.5 dB
    sar_water = vv_drop | (vh_drop & (dvv <= -1.5))

    terrain_ok = land_valid & (slope_deg < 12.0) & (dem_m <= 150.0) & (hand_m <= 25.0)
    raw_mask = obs_ok & sar_water & terrain_ok
    # Loại bỏ nhiễu đơn pixel bằng morphological opening nhỏ (chỉ giữ cụm >= 2 pixel liên thông)
    clean_mask = binary_opening(raw_mask, structure=np.ones((2, 2), dtype=bool))
    return clean_mask, dvv.astype(np.float32), dvh.astype(np.float32)


def export_raw_10m_nhatrang(
    event_id: str,
    flood_items: list[dict[str, Any]],
    dry_items: list[dict[str, Any]],
) -> dict[str, Any]:
    """Tải và lưu ảnh GeoTIFF ĐỘ PHÂN GIẢI GỐC 10 M thực sự cho vùng hạ lưu Nha Trang – Diên Khánh."""
    w, s, e, n = NHATRANG_10M_BOUNDS
    # ~10 m theo vĩ độ/kinh độ tại 12.25°N
    res_deg = 0.00009
    cols_10m = int(round((e - w) / res_deg))
    rows_10m = int(round((n - s) / res_deg))
    tf_10m = from_bounds(w, s, e, n, cols_10m, rows_10m)

    # Chỉ lấy tile giao với vùng Nha Trang
    def overlaps_nt(it: dict[str, Any]) -> bool:
        b = it["bbox"]
        return not (b[2] < w or b[0] > e or b[3] < s or b[1] > n)

    f_nt = [it for it in flood_items if overlaps_nt(it)]
    d_nt = [it for it in dry_items if overlaps_nt(it)]
    if not f_nt or not d_nt:
        return {"exported": False, "reason": "No overlapping 10m tile"}

    vv_f = linear_to_db_filtered(
        mosaic_date_items(f_nt, "vv", (rows_10m, cols_10m), tf_10m, NHATRANG_10M_BOUNDS, use_overview_level=None),
        filter_size=3,
    )
    vv_d = linear_to_db_filtered(
        mosaic_date_items(d_nt, "vv", (rows_10m, cols_10m), tf_10m, NHATRANG_10M_BOUNDS, use_overview_level=None),
        filter_size=3,
    )
    dvv = (vv_f - vv_d).astype(np.float32)
    mask_10m = (np.isfinite(dvv) & (dvv <= -2.5) & (vv_f <= -13.5)).astype(np.uint8)
    mask_10m = binary_opening(mask_10m.astype(bool), structure=np.ones((3, 3), dtype=bool)).astype(np.uint8)

    # Lưu GeoTIFF 10 m nén DEFLATE (2 băng: VV_flood_dB, Delta_VV_dB) + mặt nạ 10 m
    vv_path = RAW_10M_DIR / f"{event_id}_nhatrang_10m_vv_dvv.tif"
    mask_path = RAW_10M_DIR / f"{event_id}_nhatrang_10m_flood_mask.tif"

    profile_f32 = {
        "driver": "GTiff",
        "height": rows_10m,
        "width": cols_10m,
        "count": 2,
        "dtype": "float32",
        "crs": "EPSG:4326",
        "transform": tf_10m,
        "compress": "DEFLATE",
        "tiled": True,
        "nodata": -9999.0,
    }
    with rasterio.open(vv_path, "w", **profile_f32) as dst:
        dst.write(np.where(np.isfinite(vv_f), vv_f, -9999.0).astype(np.float32), 1)
        dst.write(np.where(np.isfinite(dvv), dvv, -9999.0).astype(np.float32), 2)
        dst.set_band_description(1, "VV_flood_dB")
        dst.set_band_description(2, "Delta_VV_flood_minus_dry_dB")

    profile_u8 = {
        "driver": "GTiff",
        "height": rows_10m,
        "width": cols_10m,
        "count": 1,
        "dtype": "uint8",
        "crs": "EPSG:4326",
        "transform": tf_10m,
        "compress": "DEFLATE",
        "tiled": True,
        "nodata": 255,
    }
    with rasterio.open(mask_path, "w", **profile_u8) as dst:
        dst.write(mask_10m, 1)
        dst.set_band_description(1, "Sentinel1_10m_Flood_Mask")

    area_10m_km2 = float(np.sum(mask_10m == 1) * (10.0 * 10.0) / 1e6)
    return {
        "exported": True,
        "resolution_m": 10.0,
        "shape": [rows_10m, cols_10m],
        "bounds_wgs84": list(NHATRANG_10M_BOUNDS),
        "vv_dvv_tif": str(vv_path.relative_to(ROOT)).replace("\\", "/"),
        "mask_tif": str(mask_path.relative_to(ROOT)).replace("\\", "/"),
        "vv_dvv_mb": round(vv_path.stat().st_size / 1e6, 2),
        "mask_mb": round(mask_path.stat().st_size / 1e6, 2),
        "raw_water_change_km2": round(area_10m_km2, 2),
    }


def main() -> int:
    t0 = time.perf_counter()
    print("=" * 80)
    print("  FVM 3D - THU THẬP SENTINEL-1 RTC 10M (PLANETARY COMPUTER STAC API)")
    print("  Toàn bộ 8 trận lũ lịch sử Khánh Hòa (2016–2025) — Không cần tài khoản")
    print("=" * 80)

    ref = load_reference_grid()
    rows, cols = ref["rows"], ref["cols"]
    cell_area_km2 = (ref["cell_m"] * ref["cell_m"]) / 1e6
    land_valid = ref["kh_mask"] & (ref["seed_type"] == 0) & (~ref["jrc_perm"])
    bbox = [ref["bounds"]["west"], ref["bounds"]["south"], ref["bounds"]["east"], ref["bounds"]["north"]]

    ev_meta_raw = json.loads((API_DIR / "13_flood_events_catalog" / "khanhhoa_flood_events_strong_labels.json").read_text(encoding="utf-8"))
    ev_by_id = {e["event_id"]: e for e in ev_meta_raw["events"]}

    event_masks: dict[str, np.ndarray] = {}
    event_dvv: dict[str, np.ndarray] = {}
    event_records: list[dict[str, Any]] = []

    freq_count = np.zeros((rows, cols), dtype=np.uint8)
    obs_count = np.zeros((rows, cols), dtype=np.uint8)
    min_dvv_all = np.full((rows, cols), np.nan, dtype=np.float32)

    for idx, plan in enumerate(EVENT_ORBIT_PLAN, start=1):
        eid = plan["event_id"]
        fdate = plan["flood_date"]
        rel = plan["rel_orbit"]
        dry_start, dry_end = plan["dry_window"]
        ev_info = ev_by_id.get(eid, {"name": eid, "peak_date": fdate})
        t_ev = time.perf_counter()

        print(f"\n[{idx}/{len(EVENT_ORBIT_PLAN)}] {eid} | Flood={fdate} (rel={rel}) | Dry={dry_start}..{dry_end}")
        flood_items = stac_search(bbox, fdate, fdate, rel_orbit=rel, limit=10)
        dry_all = stac_search(bbox, dry_start, dry_end, rel_orbit=rel, limit=40)
        dry_groups = pick_best_dry_dates(dry_all, max_dates=2)

        if not flood_items or not dry_groups:
            print(f"  ! Bỏ qua {eid}: thiếu ảnh flood ({len(flood_items)}) hoặc dry ({len(dry_groups)})")
            continue

        print(f"  -> Tìm thấy {len(flood_items)} tile ngập ({fdate}) và {len(dry_groups)} ngày nền khô {[d for d, _ in dry_groups]}")

        # Mosaic ảnh ngập (VV & VH) về lưới 1861x1381 (overview_level=2 -> 80m, khớp 92.77m)
        prov_bounds = (ref["bounds"]["west"], ref["bounds"]["south"], ref["bounds"]["east"], ref["bounds"]["north"])
        vv_f_lin = mosaic_date_items(flood_items, "vv", (rows, cols), ref["transform"], prov_bounds, use_overview_level=2)
        vh_f_lin = mosaic_date_items(flood_items, "vh", (rows, cols), ref["transform"], prov_bounds, use_overview_level=2)
        vv_f_db = linear_to_db_filtered(vv_f_lin, filter_size=3)
        vh_f_db = linear_to_db_filtered(vh_f_lin, filter_size=3)

        # Mosaic ảnh nền khô (trung vị theo các ngày khô cùng quỹ đạo)
        dry_vv_stack = []
        dry_vh_stack = []
        dry_item_ids = []
        for d_str, d_its in dry_groups:
            dry_item_ids.extend([it["id"] for it in d_its])
            dry_vv_stack.append(
                linear_to_db_filtered(
                    mosaic_date_items(d_its, "vv", (rows, cols), ref["transform"], prov_bounds, use_overview_level=2),
                    filter_size=3,
                )
            )
            dry_vh_stack.append(
                linear_to_db_filtered(
                    mosaic_date_items(d_its, "vh", (rows, cols), ref["transform"], prov_bounds, use_overview_level=2),
                    filter_size=3,
                )
            )
        vv_d_db = np.nanmedian(np.stack(dry_vv_stack, axis=0), axis=0).astype(np.float32)
        vh_d_db = np.nanmedian(np.stack(dry_vh_stack, axis=0), axis=0).astype(np.float32)

        mask, dvv, dvh = detect_flood_mask(
            vv_f_db, vv_d_db, vh_f_db, vh_d_db,
            land_valid=land_valid,
            slope_deg=ref["slope_deg"],
            dem_m=ref["dem_m"],
            hand_m=ref["hand_m"],
        )

        observed = land_valid & np.isfinite(vv_f_db) & np.isfinite(vv_d_db)
        obs_cov_pct = float(np.sum(observed) / max(1, np.sum(land_valid)) * 100.0)
        flood_cells = int(np.sum(mask))
        flood_km2 = float(flood_cells * cell_area_km2)

        freq_count += mask.astype(np.uint8)
        obs_count += observed.astype(np.uint8)
        valid_dvv = np.isfinite(dvv)
        min_dvv_all = np.where(
            valid_dvv,
            np.where(np.isfinite(min_dvv_all), np.minimum(min_dvv_all, dvv), dvv),
            min_dvv_all,
        )

        event_masks[eid] = mask.astype(np.uint8)
        event_dvv[eid] = np.where(valid_dvv, np.round(dvv * 10.0), -32768).astype(np.int16)

        raw_10m_info = None
        if plan["export_raw_10m"]:
            print(f"  -> Xuất ảnh GeoTIFF 10 m GỐC vùng Nha Trang – Diên Khánh cho {eid}...")
            raw_10m_info = export_raw_10m_nhatrang(eid, flood_items, dry_groups[0][1])
            if raw_10m_info.get("exported"):
                print(
                    f"     ✓ 10 m GeoTIFF: {raw_10m_info['shape'][0]}x{raw_10m_info['shape'][1]} px "
                    f"({raw_10m_info['vv_dvv_mb']} MB), thay đổi nước = {raw_10m_info['raw_water_change_km2']} km²"
                )

        print(
            f"  ✓ {eid}: Phủ tỉnh={obs_cov_pct:.1f}% | Ngập sạch (đã lọc JRC & núi dốc) = "
            f"{flood_cells:,} ô = {flood_km2:.2f} km² ({time.perf_counter() - t_ev:.1f}s)"
        )
        event_records.append({
            "event_id": eid,
            "name": ev_info.get("name", eid),
            "peak_date": ev_info.get("peak_date", fdate),
            "sar_flood_date": fdate,
            "relative_orbit": rel,
            "orbit_state": flood_items[0]["properties"].get("sat:orbit_state", ""),
            "flood_stac_items": [it["id"] for it in flood_items],
            "dry_baseline_dates": [d for d, _ in dry_groups],
            "dry_stac_items": dry_item_ids,
            "province_coverage_pct": round(obs_cov_pct, 2),
            "flooded_cells_90m": flood_cells,
            "flooded_area_km2": round(flood_km2, 2),
            "raw_10m_nhatrang": raw_10m_info,
        })

    # Tổng hợp đa sự kiện
    any_flood_mask = (freq_count >= 1).astype(np.uint8)
    recurrent_flood_mask = (freq_count >= 2).astype(np.uint8)
    any_area_km2 = float(np.sum(any_flood_mask) * cell_area_km2)
    rec_area_km2 = float(np.sum(recurrent_flood_mask) * cell_area_km2)

    npz_payload: dict[str, Any] = {
        "event_ids": np.array(list(event_masks.keys())),
        "flood_frequency": freq_count,
        "observation_count": obs_count,
        "any_flood_mask": any_flood_mask,
        "recurrent_flood_mask": recurrent_flood_mask,
        "min_dvv_db": min_dvv_all,
    }
    for eid, m in event_masks.items():
        safe_key = eid.replace("-", "_")
        npz_payload[f"mask_{safe_key}"] = m
        npz_payload[f"dvv10_{safe_key}"] = event_dvv[eid]

    npz_path = PROC_DIR / "sentinel1_multi_event_90m.npz"
    np.savez_compressed(npz_path, **npz_payload)

    catalog = {
        "meta": {
            "title": "Kho dữ liệu Sentinel-1 RTC 10 m đa sự kiện lũ lịch sử Khánh Hòa (2016–2025)",
            "source": "Microsoft Planetary Computer STAC API — collection: sentinel-1-rtc (ESA Copernicus Sentinel-1 IW GRD Radiometrically Terrain Corrected, 10 m)",
            "license": "Copernicus Open Access / CC BY 4.0",
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "events_processed": len(event_records),
            "detection_algorithm": "Same-orbit change detection (ΔVV <= -2.5 dB & VV <= -13.5 dB) OR (ΔVH <= -2.5 dB & VH <= -20 dB & ΔVV <= -1.5 dB), 3x3 median speckle filter, JRC permanent water >= 50% removed, terrain guard (slope < 12°, DEM <= 150 m, HAND <= 25 m), 2x2 morphological opening.",
            "grid_alignment": f"{rows}x{cols} ({ref['cell_m']} m), khớp fvm_hydro_raster_90m.bin.gz",
            "union_any_flood_km2": round(any_area_km2, 2),
            "recurrent_ge2_flood_km2": round(rec_area_km2, 2),
            "npz_file": str(npz_path.relative_to(ROOT)).replace("\\", "/"),
            "npz_size_mb": round(npz_path.stat().st_size / 1e6, 2),
        },
        "events": event_records,
    }

    (S1_DIR / "sentinel1_rtc_catalog.json").write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")
    (PUBLIC_FLOOD / "sentinel1_multi_event_summary.json").write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")

    print("\n" + "=" * 80)
    print(f"  HOÀN TẤT THU THẬP SENTINEL-1 RTC 10M ({len(event_records)}/8 trận lũ) trong {time.perf_counter() - t0:.1f}s!")
    print(f"  ✓ Hợp nhất vết ngập đa sự kiện (>=1 trận): {any_area_km2:.2f} km²")
    print(f"  ✓ Vùng ngập lặp lại (>=2 trận lũ)        : {rec_area_km2:.2f} km²")
    print(f"  ✓ Lưu NPZ chuẩn lưới 90 m                : {npz_path.relative_to(ROOT)} ({catalog['meta']['npz_size_mb']} MB)")
    print(f"  ✓ Lưu danh mục STAC                      : du_lieu_api/15_sentinel1_rtc_10m/sentinel1_rtc_catalog.json")
    print("=" * 80)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
