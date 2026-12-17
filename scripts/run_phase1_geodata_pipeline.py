#!/usr/bin/env python3
"""
FVM 3D - GIAI ĐOẠN 1: Pipeline Chuẩn hóa Địa hình, Lớp phủ đất (ESA WorldCover 10m),
Đối chứng FABDEM vs Copernicus DEM GLO-30, Mặt nạ nước thường trực JRC GSW,
Công trình & Đường giao thông OSM, và Dữ liệu Triều cường Open-Meteo Marine.

Đầu ra:
  1. data/processed/worldcover_90m_grid.npz                (1861 x 1381 khớp fvm_hydro_raster_90m)
  2. public/data/hydro/worldcover_basin_stats.json         (Thống kê lớp phủ đất toàn tỉnh & từng tiểu lưu vực)
  3. reports/phase1_fabdem_vs_copernicus_dsm_audit.json    (Đối chứng định lượng DSM vs DTM theo lớp phủ đất)
  4. reports/figures/phase1_fabdem_vs_copernicus_comparison.png (Biểu đồ phân tích sai số chiều cao cây & nhà)
  5. data/processed/jrc_permanent_water_mask_90m.npz       (Mặt nạ JRC occurrence >= 50% khớp 1861 x 1381)
  6. public/data/hydro/jrc_water_mask_summary.json         (Thống kê diện tích nước thường trực loại trừ khỏi nhãn ngập)
  7. public/data/osm_schools_hospitals_khanhhoa.geojson    (444 trường học, bệnh viện, phòng khám OSM thực tế)
  8. public/data/osm_major_roads_khanhhoa.geojson          (Mạng đường giao thông chính OSM tối ưu cho WebGL 60 FPS)
  9. public/data/hydro/marine_tide_khanhhoa.json           (Triều cường sea_level_height_msl & sóng 4 vịnh Khánh Hòa)
"""

from __future__ import annotations

import datetime as dt
import json
import math
import sys
import time
from pathlib import Path
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import tifffile
from PIL import Image, ImageDraw

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", line_buffering=True)

ROOT = Path(__file__).resolve().parent.parent
API_DIR = ROOT / "du_lieu_api"
DATA_DIR = ROOT / "data"
PROC_DIR = DATA_DIR / "processed"
PUBLIC_DATA = ROOT / "public" / "data"
PUBLIC_HYDRO = PUBLIC_DATA / "hydro"
REPORTS_DIR = ROOT / "reports"
FIGURES_DIR = REPORTS_DIR / "figures"

PROC_DIR.mkdir(parents=True, exist_ok=True)
PUBLIC_HYDRO.mkdir(parents=True, exist_ok=True)
FIGURES_DIR.mkdir(parents=True, exist_ok=True)

WORLDCOVER_LABELS = {
    10: "Rừng cây (Tree cover)",
    20: "Cây bụi (Shrubland)",
    30: "Đồng cỏ (Grassland)",
    40: "Đất nông nghiệp (Cropland)",
    50: "Đô thị / Xây dựng (Built-up)",
    60: "Đất trống (Bare / sparse)",
    80: "Mặt nước thường trực (Water)",
    90: "Đất ngập nước thân thảo (Wetland)",
    95: "Rừng ngập mặn (Mangroves)",
}


# ---------------------------------------------------------------------------
# Bộ đọc cửa sổ GeoTIFF dạng Tile/Strip dùng thuần tifffile + numpy (ít RAM)
# ---------------------------------------------------------------------------
def get_geotiff_meta(tf: tifffile.TiffFile) -> dict[str, Any]:
    p = tf.pages[0]
    scale = p.tags["ModelPixelScaleTag"].value
    tie = p.tags["ModelTiepointTag"].value
    return {
        "rows": p.shape[0],
        "cols": p.shape[1],
        "dtype": p.dtype,
        "dx": float(scale[0]),
        "dy": float(scale[1]),
        "origin_x": float(tie[3]),
        "origin_y": float(tie[4]),
        "is_tiled": p.is_tiled,
        "tile_h": int(p.tilelength) if p.is_tiled else int(p.rowsperstrip),
        "tile_w": int(p.tilewidth) if p.is_tiled else int(p.shape[1]),
    }


def read_geotiff_window(
    path: Path,
    west: float,
    south: float,
    east: float,
    north: float,
    fill_value: int | float = 0,
) -> tuple[np.ndarray, dict[str, float]]:
    """Đọc đúng cửa sổ không gian [west, south, east, north] từ GeoTIFF cực lớn mà không nạp toàn tệp."""
    with tifffile.TiffFile(path) as tf:
        p = tf.pages[0]
        meta = get_geotiff_meta(tf)
        rows, cols = meta["rows"], meta["cols"]
        dx, dy = meta["dx"], meta["dy"]
        ox, oy = meta["origin_x"], meta["origin_y"]

        c0 = max(0, int(math.floor((west - ox) / dx)))
        c1 = min(cols, int(math.ceil((east - ox) / dx)))
        r0 = max(0, int(math.floor((oy - north) / dy)))
        r1 = min(rows, int(math.ceil((oy - south) / dy)))

        if c1 <= c0 or r1 <= r0:
            return np.empty((0, 0), dtype=meta["dtype"]), {"west": west, "south": south, "east": east, "north": north, "dx": dx, "dy": dy}

        out_h = r1 - r0
        out_w = c1 - c0
        out = np.full((out_h, out_w), fill_value, dtype=meta["dtype"])

        if not meta["is_tiled"]:
            full = p.asarray()
            out[:, :] = full[r0:r1, c0:c1]
        else:
            th, tw = meta["tile_h"], meta["tile_w"]
            tiles_across = math.ceil(cols / tw)
            tr0, tr1 = r0 // th, (r1 - 1) // th
            tc0, tc1 = c0 // tw, (c1 - 1) // tw
            fh = tf.filehandle
            offsets = p.dataoffsets
            counts = p.databytecounts

            for tr in range(tr0, tr1 + 1):
                for tc in range(tc0, tc1 + 1):
                    tidx = tr * tiles_across + tc
                    byte_count = counts[tidx]
                    if byte_count == 0:
                        continue
                    fh.seek(offsets[tidx])
                    raw = fh.read(byte_count)
                    decoded, _, _ = p.decode(raw, tidx)
                    tile2d = np.squeeze(decoded)
                    if tile2d.ndim != 2:
                        tile2d = tile2d.reshape(th, tw)

                    tile_r_start = tr * th
                    tile_c_start = tc * tw
                    inter_r0 = max(r0, tile_r_start)
                    inter_r1 = min(r1, tile_r_start + th)
                    inter_c0 = max(c0, tile_c_start)
                    inter_c1 = min(c1, tile_c_start + tw)

                    out[
                        inter_r0 - r0 : inter_r1 - r0,
                        inter_c0 - c0 : inter_c1 - c0,
                    ] = tile2d[
                        inter_r0 - tile_r_start : inter_r1 - tile_r_start,
                        inter_c0 - tile_c_start : inter_c1 - tile_c_start,
                    ]

        win_meta = {
            "west": ox + c0 * dx,
            "north": oy - r0 * dy,
            "east": ox + c1 * dx,
            "south": oy - r1 * dy,
            "dx": dx,
            "dy": dy,
        }
        return out, win_meta


def rasterize_polygon(coords_ring: list[list[float]], bounds: dict[str, float], rows: int, cols: int) -> np.ndarray:
    """Chuyển đa giác lon/lat sang mặt nạ boolean trên lưới (rows, cols)."""
    img = Image.new("L", (cols, rows), 0)
    draw = ImageDraw.Draw(img)
    west, east = bounds["west"], bounds["east"]
    north, south = bounds["north"], bounds["south"]
    dx = (east - west) / cols
    dy = (north - south) / rows
    pts = [((lon - west) / dx, (north - lat) / dy) for lon, lat in coords_ring]
    draw.polygon(pts, outline=1, fill=1)
    return np.array(img, dtype=bool)


def load_khanhhoa_land_mask(bounds: dict[str, float], rows: int, cols: int) -> np.ndarray:
    """Tạo mặt nạ đất liền ranh giới Khánh Hòa (65 ĐVHC) từ public/data/khanhhoa_boundary.geojson."""
    bpath = PUBLIC_DATA / "khanhhoa_boundary.geojson"
    gj = json.loads(bpath.read_text(encoding="utf-8"))
    img = Image.new("L", (cols, rows), 0)
    draw = ImageDraw.Draw(img)
    west, east = bounds["west"], bounds["east"]
    north, south = bounds["north"], bounds["south"]
    dx = (east - west) / cols
    dy = (north - south) / rows

    def draw_poly(poly_coords: list[Any]) -> None:
        if not poly_coords:
            return
        outer = [((lon - west) / dx, (north - lat) / dy) for lon, lat in poly_coords[0]]
        draw.polygon(outer, outline=1, fill=1)

    features = gj.get("features", [gj]) if gj.get("type") == "FeatureCollection" else [gj]
    for feat in features:
        geom = feat.get("geometry", feat)
        gtype = geom.get("type")
        if gtype == "Polygon":
            draw_poly(geom["coordinates"])
        elif gtype == "MultiPolygon":
            for poly in geom["coordinates"]:
                draw_poly(poly)
    return np.array(img, dtype=bool)


# ---------------------------------------------------------------------------
# 1.1. ESA WorldCover 10 m -> lưới 90 m (1861 x 1381) + thống kê tiểu lưu vực
# ---------------------------------------------------------------------------
def process_worldcover_90m(hydro_meta: dict[str, Any], land_mask: np.ndarray) -> dict[str, Any]:
    print("\n[1/5] Cắt & tái chiếu ESA WorldCover 10 m -> lưới 90 m (1861 × 1381)...")
    t0 = time.perf_counter()
    bounds = hydro_meta["bounds"]
    rows = hydro_meta["dimensions"]["rows"]
    cols = hydro_meta["dimensions"]["cols"]
    cell_w = hydro_meta["dimensions"]["cellWidth"]
    cell_h = hydro_meta["dimensions"]["cellHeight"]

    wc_dir = API_DIR / "10_esa_worldcover_10m"
    north_tile = wc_dir / "ESA_WorldCover_10m_2021_v200_N12E108_Map.tif"
    south_tile = wc_dir / "ESA_WorldCover_10m_2021_v200_N09E108_Map.tif"

    # Tạo lưới 10x tinh hơn (18610 x 13810) tương ứng chính xác 10x10 pixel WorldCover / 1 ô 90m
    fine_rows = rows * 10
    fine_cols = cols * 10
    fine_dx = cell_w / 10.0
    fine_dy = cell_h / 10.0

    # Khởi tạo các mảng kết quả ở độ phân giải 90m (1861 x 1381)
    forest_pct = np.zeros((rows, cols), dtype=np.uint8)
    urban_pct = np.zeros((rows, cols), dtype=np.uint8)
    cropland_pct = np.zeros((rows, cols), dtype=np.uint8)
    water_pct = np.zeros((rows, cols), dtype=np.uint8)
    shrub_grass_pct = np.zeros((rows, cols), dtype=np.uint8)
    bare_pct = np.zeros((rows, cols), dtype=np.uint8)
    dominant_cls = np.zeros((rows, cols), dtype=np.uint8)

    # Xử lý theo từng băng vĩ độ (tile Bắc >= 12.0N và tile Nam < 12.0N) để tiết kiệm RAM
    w_arr_n, w_meta_n = read_geotiff_window(north_tile, bounds["west"], 12.0, bounds["east"], bounds["north"])
    w_arr_s, w_meta_s = read_geotiff_window(south_tile, bounds["west"], bounds["south"], bounds["east"], 12.0)

    # Tọa độ tâm của từng pixel 10m con thuộc lưới 90m
    col_lons = bounds["west"] + (np.arange(fine_cols) + 0.5) * fine_dx
    row_lats = bounds["north"] - (np.arange(fine_rows) + 0.5) * fine_dy

    # Xử lý theo lô 100 hàng 90m (= 1000 hàng 10m) để cực nhanh & nhẹ RAM
    cls_codes = np.array([10, 20, 30, 40, 50, 60, 80, 90, 95], dtype=np.uint8)

    for r_block_start in range(0, rows, 100):
        r_block_end = min(rows, r_block_start + 100)
        bh = r_block_end - r_block_start
        fr0, fr1 = r_block_start * 10, r_block_end * 10
        sub_lats = row_lats[fr0:fr1]

        block_fine = np.zeros((bh * 10, fine_cols), dtype=np.uint8)

        # Hàng nằm ở tile Bắc (lat >= 12.0)
        n_mask = sub_lats >= 12.0
        if np.any(n_mask) and w_arr_n.size > 0:
            rr = np.clip(((w_meta_n["north"] - sub_lats[n_mask]) / w_meta_n["dy"]).astype(np.int32), 0, w_arr_n.shape[0] - 1)
            cc = np.clip(((col_lons - w_meta_n["west"]) / w_meta_n["dx"]).astype(np.int32), 0, w_arr_n.shape[1] - 1)
            block_fine[n_mask, :] = w_arr_n[rr[:, None], cc[None, :]]

        # Hàng nằm ở tile Nam (lat < 12.0)
        s_mask = ~n_mask
        if np.any(s_mask) and w_arr_s.size > 0:
            rr = np.clip(((w_meta_s["north"] - sub_lats[s_mask]) / w_meta_s["dy"]).astype(np.int32), 0, w_arr_s.shape[0] - 1)
            cc = np.clip(((col_lons - w_meta_s["west"]) / w_meta_s["dx"]).astype(np.int32), 0, w_arr_s.shape[1] - 1)
            block_fine[s_mask, :] = w_arr_s[rr[:, None], cc[None, :]]

        # Gộp chính xác từng khối 10x10 -> 100 pixel/ô 90m (phần trăm = tổng số pixel)
        cells = block_fine.reshape(bh, 10, cols, 10).transpose(0, 2, 1, 3).reshape(bh, cols, 100)

        c10 = np.sum(cells == 10, axis=2, dtype=np.uint8)
        c20 = np.sum(cells == 20, axis=2, dtype=np.uint8)
        c30 = np.sum(cells == 30, axis=2, dtype=np.uint8)
        c40 = np.sum(cells == 40, axis=2, dtype=np.uint8)
        c50 = np.sum(cells == 50, axis=2, dtype=np.uint8)
        c60 = np.sum(cells == 60, axis=2, dtype=np.uint8)
        c80 = np.sum(cells == 80, axis=2, dtype=np.uint8)
        c90 = np.sum(cells == 90, axis=2, dtype=np.uint8)
        c95 = np.sum(cells == 95, axis=2, dtype=np.uint8)

        forest_pct[r_block_start:r_block_end] = c10 + c95
        urban_pct[r_block_start:r_block_end] = c50
        cropland_pct[r_block_start:r_block_end] = c40
        water_pct[r_block_start:r_block_end] = c80 + c90
        shrub_grass_pct[r_block_start:r_block_end] = c20 + c30
        bare_pct[r_block_start:r_block_end] = c60

        counts_stack = np.stack([c10, c20, c30, c40, c50, c60, c80, c90, c95], axis=0)
        dom_idx = np.argmax(counts_stack, axis=0)
        dom = cls_codes[dom_idx]
        dom[np.max(counts_stack, axis=0) == 0] = 0
        dominant_cls[r_block_start:r_block_end] = dom

    # Lưu raster nén NPZ phục vụ trực tiếp cho GĐ2 & ML-2
    npz_path = PROC_DIR / "worldcover_90m_grid.npz"
    np.savez_compressed(
        npz_path,
        dominant_class=dominant_cls,
        forest_pct=forest_pct,
        urban_pct=urban_pct,
        cropland_pct=cropland_pct,
        water_pct=water_pct,
        shrub_grass_pct=shrub_grass_pct,
        bare_pct=bare_pct,
    )

    # Thống kê trên toàn tỉnh đất liền Khánh Hòa & từng tiểu lưu vực HydroBASINS
    cell_km2 = (hydro_meta["dimensions"]["cellMeters"] ** 2) / 1e6

    def summarize_mask(mask: np.ndarray) -> dict[str, Any]:
        valid = mask & (dominant_cls > 0)
        n = int(np.sum(valid))
        if n == 0:
            return {"cells": 0, "area_km2": 0.0}
        return {
            "cells": n,
            "area_km2": round(n * cell_km2, 2),
            "forest_pct": round(float(np.mean(forest_pct[valid])), 2),
            "urban_pct": round(float(np.mean(urban_pct[valid])), 2),
            "cropland_pct": round(float(np.mean(cropland_pct[valid])), 2),
            "shrub_grass_pct": round(float(np.mean(shrub_grass_pct[valid])), 2),
            "water_wetland_pct": round(float(np.mean(water_pct[valid])), 2),
            "bare_pct": round(float(np.mean(bare_pct[valid])), 2),
        }

    province_stats = summarize_mask(land_mask)

    basins_gj = json.loads((PUBLIC_HYDRO / "hydrobasins_khanhhoa_ninhthuan.json").read_text(encoding="utf-8"))
    basin_stats = []
    for feat in basins_gj.get("features", []):
        props = feat.get("properties", {})
        geom = feat.get("geometry", {})
        if geom.get("type") == "Polygon":
            bmask = rasterize_polygon(geom["coordinates"][0], bounds, rows, cols) & land_mask
            st = summarize_mask(bmask)
            basin_stats.append({
                "id": props.get("id"),
                "name": props.get("name"),
                "main_river": props.get("main_river"),
                "province": props.get("province"),
                **st,
            })

    summary = {
        "meta": {
            "title": "Thống kê Lớp phủ đất ESA WorldCover 10 m tái chiếu về lưới thủy văn 90 m",
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "source_tiles": ["ESA_WorldCover_10m_2021_v200_N09E108_Map.tif", "ESA_WorldCover_10m_2021_v200_N12E108_Map.tif"],
            "grid_dimensions": {"rows": rows, "cols": cols, "cell_meters": hydro_meta["dimensions"]["cellMeters"]},
            "raster_npz": "data/processed/worldcover_90m_grid.npz",
            "attribution": "© ESA WorldCover project 2021 (CC BY 4.0)",
        },
        "province_khanhhoa_merged": province_stats,
        "subbasins": basin_stats,
    }
    stats_path = PUBLIC_HYDRO / "worldcover_basin_stats.json"
    stats_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")

    elapsed = time.perf_counter() - t0
    print(f"  ✓ {npz_path.relative_to(ROOT)} ({npz_path.stat().st_size / 1024 / 1024:.2f} MB) | {elapsed:.1f}s")
    print(
        f"  ✓ Toàn tỉnh đất liền ({province_stats['area_km2']} km²): "
        f"Rừng {province_stats['forest_pct']}% | Nông nghiệp {province_stats['cropland_pct']}% | "
        f"Đô thị {province_stats['urban_pct']}% | Cây bụi/Cỏ {province_stats['shrub_grass_pct']}% | Nước {province_stats['water_wetland_pct']}%"
    )
    return {"worldcover_npz": str(npz_path), "summary": summary, "dominant_90m": dominant_cls}


# ---------------------------------------------------------------------------
# 1.2. Đối chứng định lượng FABDEM 30 m (DTM) vs Copernicus DEM GLO-30 (DSM)
# ---------------------------------------------------------------------------
def audit_fabdem_vs_copernicus() -> dict[str, Any]:
    print("\n[2/5] Đối chứng định lượng FABDEM 30 m (DTM) vs Copernicus DEM GLO-30 (DSM) tại Nha Trang – Ninh Hòa...")
    t0 = time.perf_counter()
    fab_path = DATA_DIR / "fabdem_30m_dtm.tif"
    cop_path = API_DIR / "11_copernicus_dem_glo30" / "Copernicus_DSM_COG_10_N12_00_E109_00_DEM.tif"
    wc_n_path = API_DIR / "10_esa_worldcover_10m" / "ESA_WorldCover_10m_2021_v200_N12E108_Map.tif"

    with tifffile.TiffFile(fab_path) as tf:
        fab_meta = get_geotiff_meta(tf)
        fab_arr = tf.pages[0].asarray().astype(np.float32)

    with tifffile.TiffFile(cop_path) as tf:
        cop_meta = get_geotiff_meta(tf)
        cop_arr = tf.pages[0].asarray().astype(np.float32)

    # Vùng chồng phủ chung giữa FABDEM và ô Copernicus N12_00_E109_00 (109.0..109.668 E, 12.0..12.850 N)
    ov_west = max(fab_meta["origin_x"], cop_meta["origin_x"])
    ov_north = min(fab_meta["origin_y"], cop_meta["origin_y"])
    ov_east = min(fab_meta["origin_x"] + fab_meta["cols"] * fab_meta["dx"], cop_meta["origin_x"] + cop_meta["cols"] * cop_meta["dx"])
    ov_south = max(fab_meta["origin_y"] - fab_meta["rows"] * fab_meta["dy"], cop_meta["origin_y"] - cop_meta["rows"] * cop_meta["dy"])

    # Lấy chỉ số pixel FABDEM trong vùng chồng phủ
    fc0 = int(math.ceil((ov_west - fab_meta["origin_x"]) / fab_meta["dx"]))
    fc1 = int(math.floor((ov_east - fab_meta["origin_x"]) / fab_meta["dx"]))
    fr0 = int(math.ceil((fab_meta["origin_y"] - ov_north) / fab_meta["dy"]))
    fr1 = int(math.floor((fab_meta["origin_y"] - ov_south) / fab_meta["dy"]))

    sub_fab = fab_arr[fr0:fr1, fc0:fc1]
    lons = fab_meta["origin_x"] + (np.arange(fc0, fc1) + 0.5) * fab_meta["dx"]
    lats = fab_meta["origin_y"] - (np.arange(fr0, fr1) + 0.5) * fab_meta["dy"]

    # Lấy mẫu trực tiếp Copernicus DEM & ESA WorldCover tại chính xác tâm từng pixel 30m của FABDEM
    cc = np.clip(np.round((lons - cop_meta["origin_x"]) / cop_meta["dx"] - 0.5).astype(np.int32), 0, cop_meta["cols"] - 1)
    cr = np.clip(np.round((cop_meta["origin_y"] - lats) / cop_meta["dy"] - 0.5).astype(np.int32), 0, cop_meta["rows"] - 1)
    sub_cop = cop_arr[cr[:, None], cc[None, :]]

    wc_win, wc_meta = read_geotiff_window(wc_n_path, float(lons[0]), float(lats[-1]), float(lons[-1]), float(lats[0]))
    wc_c = np.clip(((lons - wc_meta["west"]) / wc_meta["dx"]).astype(np.int32), 0, wc_win.shape[1] - 1)
    wc_r = np.clip(((wc_meta["north"] - lats) / wc_meta["dy"]).astype(np.int32), 0, wc_win.shape[0] - 1)
    sub_wc = wc_win[wc_r[:, None], wc_c[None, :]]

    # Chỉ đánh giá trên đất liền hợp lệ (FABDEM > 0.5m, không phải biển/NoData)
    valid = (sub_fab > 0.5) & (sub_fab < 2500) & np.isfinite(sub_cop) & (sub_cop > -10) & (sub_wc > 0) & (sub_wc != 80)
    diff = sub_cop - sub_fab  # DSM - DTM (>0 nghĩa là DSM cao hơn mặt đất do nhà/cây)

    def calc_metrics(m: np.ndarray) -> dict[str, Any]:
        d = diff[m]
        if d.size == 0:
            return {"pixels": 0}
        return {
            "pixels": int(d.size),
            "area_km2": round(d.size * 0.0009, 2),
            "mean_bias_dsm_minus_dtm_m": round(float(np.mean(d)), 3),
            "median_m": round(float(np.median(d)), 3),
            "mae_m": round(float(np.mean(np.abs(d))), 3),
            "rmse_m": round(float(np.sqrt(np.mean(d ** 2))), 3),
            "p90_m": round(float(np.percentile(d, 90)), 2),
            "p95_m": round(float(np.percentile(d, 95)), 2),
            "pct_dsm_higher_gt_2m": round(float(np.mean(d > 2.0) * 100.0), 2),
            "pct_dsm_higher_gt_5m": round(float(np.mean(d > 5.0) * 100.0), 2),
        }

    overall = calc_metrics(valid)

    by_class = {}
    for code in [10, 50, 40, 20, 30, 60]:
        cmask = valid & (sub_wc == code)
        by_class[str(code)] = {"label": WORLDCOVER_LABELS[code], **calc_metrics(cmask)}

    # Các vùng trọng điểm minh họa trong báo cáo KHKT
    focus_zones = [
        ("nha_trang_urban", "Nội đô TP. Nha Trang (nhà tầng dày)", 109.17, 12.21, 109.205, 12.27),
        ("vinh_phuong_dien_khanh", "Vùng trũng Vĩnh Phương – Diên Khánh", 109.05, 12.23, 109.165, 12.30),
        ("ninh_hoa_delta", "Đồng bằng hạ lưu Sông Dinh – Ninh Hòa", 109.08, 12.44, 109.18, 12.54),
        ("van_ninh_forest_hills", "Đồi núi rừng Vạn Ninh – Đèo Cả", 109.15, 12.65, 109.38, 12.84),
    ]
    zone_results = []
    for zid, zname, zw, zs, ze, zn in focus_zones:
        zmask = valid & (lons[None, :] >= zw) & (lons[None, :] <= ze) & (lats[:, None] >= zs) & (lats[:, None] <= zn)
        zone_results.append({"id": zid, "name": zname, "bbox": [zw, zs, ze, zn], **calc_metrics(zmask)})

    audit = {
        "meta": {
            "title": "Đối chứng định lượng FABDEM 30 m (Bare-Earth DTM) vs Copernicus DEM GLO-30 (DSM)",
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "overlap_bbox": [round(ov_west, 5), round(ov_south, 5), round(ov_east, 5), round(ov_north, 5)],
            "dsm_source": "Copernicus_DSM_COG_10_N12_00_E109_00_DEM.tif (30 m)",
            "dtm_source": "data/fabdem_30m_dtm.tif (30 m)",
            "interpretation": "ΔZ = DSM(Copernicus) − DTM(FABDEM) > 0 biểu thị chiều cao tán cây rừng và khối nhà đô thị đã được FABDEM bóc tách. Dùng FABDEM làm nền Dâng phẳng giúp tránh lỗi 'ngập bị chặn ảo bởi tán cây/mái nhà'.",
        },
        "overall_land": overall,
        "by_worldcover_class": by_class,
        "focus_zones": zone_results,
    }
    audit_path = REPORTS_DIR / "phase1_fabdem_vs_copernicus_dsm_audit.json"
    audit_path.write_text(json.dumps(audit, ensure_ascii=False, indent=2), encoding="utf-8")

    # Vẽ biểu đồ 2 khung phục vụ trực tiếp báo cáo KHKT
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(13, 5.2), dpi=160)
    fig.patch.set_facecolor("#ffffff")

    d_clip = np.clip(diff[valid], -5, 25)
    ax1.hist(d_clip, bins=60, color="#0284c7", alpha=0.82, edgecolor="#0f172a", linewidth=0.35)
    ax1.axvline(0.0, color="#334155", linestyle="--", linewidth=1.2, label="ΔZ = 0 m")
    ax1.axvline(overall["mean_bias_dsm_minus_dtm_m"], color="#dc2626", linestyle="-", linewidth=1.8, label=f"Mean = +{overall['mean_bias_dsm_minus_dtm_m']:.2f} m")
    ax1.set_title("Phân bố sai lệch ΔZ = Copernicus DSM − FABDEM DTM\n(Vùng Nha Trang – Ninh Hòa – Vạn Ninh)", fontsize=10.5, fontweight="bold")
    ax1.set_xlabel("ΔZ (m) — Dương (+) là chiều cao tán cây / khối nhà được loại bỏ")
    ax1.set_ylabel("Số pixel 30 m")
    ax1.grid(alpha=0.25)
    ax1.legend(fontsize=9)

    cls_keys = ["10", "50", "20", "40", "30", "60"]
    cls_names = ["Rừng cây", "Đô thị", "Cây bụi", "Nông nghiệp", "Đồng cỏ", "Đất trống"]
    means = [by_class[k].get("mean_bias_dsm_minus_dtm_m", 0) for k in cls_keys]
    p90s = [by_class[k].get("p90_m", 0) for k in cls_keys]
    x = np.arange(len(cls_keys))
    w = 0.38
    b1 = ax2.bar(x - w / 2, means, w, label="Trung bình (Mean ΔZ)", color="#0ea5e9")
    b2 = ax2.bar(x + w / 2, p90s, w, label="Phân vị 90% (P90 ΔZ)", color="#f97316")
    ax2.set_xticks(x)
    ax2.set_xticklabels(cls_names, fontsize=9)
    ax2.set_ylabel("Chênh lệch độ cao DSM − DTM (m)")
    ax2.set_title("Sai lệch DSM − DTM theo Lớp phủ đất ESA WorldCover 10 m", fontsize=10.5, fontweight="bold")
    ax2.grid(axis="y", alpha=0.25)
    ax2.legend(fontsize=9)
    for bar in list(b1) + list(b2):
        h = bar.get_height()
        ax2.text(bar.get_x() + bar.get_width() / 2, h + 0.15, f"{h:.1f}", ha="center", va="bottom", fontsize=8)

    plt.tight_layout()
    fig_path = FIGURES_DIR / "phase1_fabdem_vs_copernicus_comparison.png"
    plt.savefig(fig_path, dpi=160)
    plt.close(fig)

    elapsed = time.perf_counter() - t0
    print(
        f"  ✓ {audit_path.relative_to(ROOT)} | Mean ΔZ = +{overall['mean_bias_dsm_minus_dtm_m']} m, "
        f"Rừng = +{by_class['10']['mean_bias_dsm_minus_dtm_m']} m (P90 +{by_class['10']['p90_m']} m), "
        f"Đô thị = +{by_class['50']['mean_bias_dsm_minus_dtm_m']} m (P90 +{by_class['50']['p90_m']} m) | {elapsed:.1f}s"
    )
    print(f"  ✓ Biểu đồ KHKT: {fig_path.relative_to(ROOT)}")
    return audit


# ---------------------------------------------------------------------------
# 1.3. Mặt nạ nước thường trực JRC Global Surface Water (occurrence >= 50%)
# ---------------------------------------------------------------------------
def process_jrc_permanent_water(hydro_meta: dict[str, Any], land_mask: np.ndarray) -> dict[str, Any]:
    print("\n[3/5] Xây dựng mặt nạ nước thường trực JRC Global Surface Water (occurrence >= 50%)...")
    t0 = time.perf_counter()
    bounds = hydro_meta["bounds"]
    rows = hydro_meta["dimensions"]["rows"]
    cols = hydro_meta["dimensions"]["cols"]
    cell_w = hydro_meta["dimensions"]["cellWidth"]
    cell_h = hydro_meta["dimensions"]["cellHeight"]

    occ_path = API_DIR / "12_jrc_surface_water" / "occurrence_100E_20Nv1_4_2021.tif"
    seas_path = API_DIR / "12_jrc_surface_water" / "seasonality_100E_20Nv1_4_2021.tif"

    occ_win, occ_meta = read_geotiff_window(occ_path, bounds["west"], bounds["south"], bounds["east"], bounds["north"], fill_value=255)
    seas_win, seas_meta = read_geotiff_window(seas_path, bounds["west"], bounds["south"], bounds["east"], bounds["north"], fill_value=255)

    # Tái chiếu về đúng lưới 90 m (1861 x 1381) bằng trung bình khối 3x3 (~30m -> ~92.8m)
    lons_30 = bounds["west"] + (np.arange(cols * 3) + 0.5) * (cell_w / 3.0)
    lats_30 = bounds["north"] - (np.arange(rows * 3) + 0.5) * (cell_h / 3.0)

    oc = np.clip(((lons_30 - occ_meta["west"]) / occ_meta["dx"]).astype(np.int32), 0, occ_win.shape[1] - 1)
    orow = np.clip(((occ_meta["north"] - lats_30) / occ_meta["dy"]).astype(np.int32), 0, occ_win.shape[0] - 1)
    occ_30 = occ_win[orow[:, None], oc[None, :]]

    sc = np.clip(((lons_30 - seas_meta["west"]) / seas_meta["dx"]).astype(np.int32), 0, seas_win.shape[1] - 1)
    srow = np.clip(((seas_meta["north"] - lats_30) / seas_meta["dy"]).astype(np.int32), 0, seas_win.shape[0] - 1)
    seas_30 = seas_win[srow[:, None], sc[None, :]]

    # Chuyển 255 (NoData) -> 0 khi tính tần suất ngập nước nội địa hợp lệ (0..100)
    occ_valid = np.where(occ_30 <= 100, occ_30, 0).astype(np.float32)
    occ_90 = occ_valid.reshape(rows, 3, cols, 3).mean(axis=(1, 3))
    occ_90_u8 = np.clip(np.round(occ_90), 0, 100).astype(np.uint8)

    seas_valid = np.where(seas_30 <= 12, seas_30, 0).astype(np.float32)
    seas_90_u8 = np.clip(np.round(seas_valid.reshape(rows, 3, cols, 3).mean(axis=(1, 3))), 0, 12).astype(np.uint8)

    # Mặt nạ loại trừ mặt nước thường trực (occurrence >= 50%)
    permanent_water_mask = occ_90_u8 >= 50
    seasonal_water_mask = (occ_90_u8 >= 10) & (occ_90_u8 < 50)
    inland_perm = permanent_water_mask & land_mask
    inland_seas = seasonal_water_mask & land_mask

    npz_path = PROC_DIR / "jrc_permanent_water_mask_90m.npz"
    np.savez_compressed(
        npz_path,
        occurrence_pct=occ_90_u8,
        seasonality_months=seas_90_u8,
        permanent_water_mask=permanent_water_mask,
        inland_permanent_water_mask=inland_perm,
    )

    cell_km2 = (hydro_meta["dimensions"]["cellMeters"] ** 2) / 1e6
    summary = {
        "meta": {
            "title": "Mặt nạ Nước thường trực JRC Global Surface Water (occurrence >= 50%) lưới 90 m",
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "threshold": "occurrence >= 50% (loại trừ sông, hồ chứa, đầm phá thường trực khỏi nhãn ngập)",
            "raster_npz": "data/processed/jrc_permanent_water_mask_90m.npz",
            "grid_dimensions": {"rows": rows, "cols": cols, "cell_meters": hydro_meta["dimensions"]["cellMeters"]},
            "attribution": "EC JRC / Google Global Surface Water 1984–2021 (Pekel et al., Nature 2016)",
        },
        "stats": {
            "total_grid_permanent_water_cells": int(np.sum(permanent_water_mask)),
            "inland_khanhhoa_permanent_water_cells": int(np.sum(inland_perm)),
            "inland_khanhhoa_permanent_water_km2": round(float(np.sum(inland_perm)) * cell_km2, 2),
            "inland_khanhhoa_seasonal_water_cells": int(np.sum(inland_seas)),
            "inland_khanhhoa_seasonal_water_km2": round(float(np.sum(inland_seas)) * cell_km2, 2),
            "inland_land_total_km2": round(float(np.sum(land_mask)) * cell_km2, 2),
            "permanent_water_share_of_province_pct": round(float(np.sum(inland_perm)) / max(1, int(np.sum(land_mask))) * 100.0, 2),
        },
    }
    sum_path = PUBLIC_HYDRO / "jrc_water_mask_summary.json"
    sum_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")

    elapsed = time.perf_counter() - t0
    print(
        f"  ✓ {npz_path.relative_to(ROOT)} ({npz_path.stat().st_size / 1024:.1f} KB) | "
        f"Nước thường trực nội địa Khánh Hòa: {summary['stats']['inland_khanhhoa_permanent_water_km2']} km² "
        f"({summary['stats']['permanent_water_share_of_province_pct']}% diện tích tỉnh) | {elapsed:.1f}s"
    )
    return summary


# ---------------------------------------------------------------------------
# 1.4. Chuyển đổi OSM 444 Trường học/Bệnh viện & Đường chính sang Web GeoJSON
# ---------------------------------------------------------------------------
def simplify_linestring(coords: list[list[float]], tol: float = 0.00028) -> list[list[float]]:
    """Đơn giản hóa tuyến đường bằng Douglas-Peucker để giữ 60 FPS WebGL."""
    if len(coords) <= 2:
        return coords

    def perp_dist(pt: list[float], a: list[float], b: list[float]) -> float:
        dx = b[0] - a[0]
        dy = b[1] - a[1]
        if dx == 0 and dy == 0:
            return math.hypot(pt[0] - a[0], pt[1] - a[1])
        t = ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / (dx * dx + dy * dy)
        t = max(0.0, min(1.0, t))
        return math.hypot(pt[0] - (a[0] + t * dx), pt[1] - (a[1] + t * dy))

    stack = [(0, len(coords) - 1)]
    keep = [False] * len(coords)
    keep[0] = True
    keep[-1] = True
    while stack:
        s, e = stack.pop()
        max_d = -1.0
        idx = -1
        for i in range(s + 1, e):
            d = perp_dist(coords[i], coords[s], coords[e])
            if d > max_d:
                max_d = d
                idx = i
        if max_d > tol and idx != -1:
            keep[idx] = True
            stack.append((s, idx))
            stack.append((idx, e))
    return [[round(coords[i][0], 5), round(coords[i][1], 5)] for i, k in enumerate(keep) if k]


def process_osm_web_layers() -> dict[str, Any]:
    print("\n[4/5] Chuyển đổi công trình OSM (444 trường học/bệnh viện) & đường giao thông chính sang GeoJSON WebGL...")
    fab_path = DATA_DIR / "fabdem_30m_dtm.tif"
    with tifffile.TiffFile(fab_path) as tf:
        fab_meta = get_geotiff_meta(tf)
        fab_arr = tf.pages[0].asarray()

    def sample_fabdem(lon: float, lat: float) -> float | None:
        c = int((lon - fab_meta["origin_x"]) / fab_meta["dx"])
        r = int((fab_meta["origin_y"] - lat) / fab_meta["dy"])
        if 0 <= r < fab_meta["rows"] and 0 <= c < fab_meta["cols"]:
            return float(fab_arr[r, c])
        return None

    # 4a. Trường học, bệnh viện, phòng khám OSM
    raw_poi = json.loads((API_DIR / "06_osm_overpass" / "osm_schools_hospitals_khanhhoa.json").read_text(encoding="utf-8"))
    elements = raw_poi.get("data", {}).get("elements", [])
    poi_features = []
    counts_by_type = {"hospital": 0, "clinic": 0, "school": 0}

    for el in elements:
        tags = el.get("tags", {})
        amenity = tags.get("amenity", "school")
        if amenity in ("hospital",):
            cat = "hospital"
            default_name = "Bệnh viện / Cơ sở y tế (OSM)"
        elif amenity in ("clinic", "doctors"):
            cat = "clinic"
            default_name = "Trạm y tế / Phòng khám (OSM)"
        else:
            cat = "school"
            default_name = "Trường học (OSM)"

        if el.get("type") == "node":
            lat, lon = el.get("lat"), el.get("lon")
        else:
            center = el.get("center", {})
            lat, lon = center.get("lat"), center.get("lon")
        if lat is None or lon is None:
            continue

        counts_by_type[cat] += 1
        elev = sample_fabdem(float(lon), float(lat))
        name = tags.get("name") or tags.get("name:vi") or default_name
        poi_features.append({
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [round(float(lon), 5), round(float(lat), 5)]},
            "properties": {
                "id": f"osm-{el.get('type', 'n')}-{el.get('id')}",
                "name": name,
                "category": cat,
                "amenity": amenity,
                "elevation_m": round(elev, 1) if elev is not None else None,
                "source": "© OpenStreetMap contributors",
            },
        })

    poi_out = PUBLIC_DATA / "osm_schools_hospitals_khanhhoa.geojson"
    poi_payload = {
        "type": "FeatureCollection",
        "meta": {
            "title": "Công trình giáo dục & y tế thực tế Khánh Hòa từ OpenStreetMap (Overpass API)",
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "total_features": len(poi_features),
            "counts": counts_by_type,
            "attribution": "© OpenStreetMap contributors (ODbL)",
        },
        "features": poi_features,
    }
    poi_out.write_text(json.dumps(poi_payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # 4b. Đường giao thông chính OSM (motorway / trunk / primary / secondary)
    raw_roads = json.loads((API_DIR / "06_osm_overpass" / "osm_roads_khanhhoa.json").read_text(encoding="utf-8"))
    road_elements = raw_roads.get("data", {}).get("elements", [])
    road_features = []
    road_counts: dict[str, int] = {}
    keep_classes = {"motorway", "trunk", "primary", "secondary"}

    for el in road_elements:
        tags = el.get("tags", {})
        hw = tags.get("highway", "")
        if hw not in keep_classes:
            continue
        geom_pts = el.get("geometry", [])
        if len(geom_pts) < 2:
            continue
        coords = [[float(pt["lon"]), float(pt["lat"])] for pt in geom_pts if "lon" in pt and "lat" in pt]
        if len(coords) < 2:
            continue
        simp = simplify_linestring(coords, tol=0.00028)
        mid = simp[len(simp) // 2]
        road_counts[hw] = road_counts.get(hw, 0) + 1
        road_features.append({
            "type": "Feature",
            "geometry": {"type": "LineString", "coordinates": simp},
            "properties": {
                "id": f"osm-road-{el.get('id')}",
                "name": tags.get("name") or tags.get("ref") or f"Tuyến {hw}",
                "ref": tags.get("ref") or "",
                "highway": hw,
                "mid_lon": mid[0],
                "mid_lat": mid[1],
            },
        })

    roads_out = PUBLIC_DATA / "osm_major_roads_khanhhoa.geojson"
    roads_payload = {
        "type": "FeatureCollection",
        "meta": {
            "title": "Mạng đường giao thông huyết mạch Khánh Hòa từ OpenStreetMap (tối ưu WebGL)",
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "total_segments": len(road_features),
            "counts": road_counts,
            "attribution": "© OpenStreetMap contributors (ODbL)",
        },
        "features": road_features,
    }
    roads_out.write_text(json.dumps(roads_payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print(
        f"  ✓ {poi_out.relative_to(ROOT)} ({poi_out.stat().st_size / 1024:.1f} KB, {len(poi_features)} điểm: "
        f"{counts_by_type['hospital']} bệnh viện, {counts_by_type['clinic']} phòng khám, {counts_by_type['school']} trường học)"
    )
    print(f"  ✓ {roads_out.relative_to(ROOT)} ({roads_out.stat().st_size / 1024:.1f} KB, {len(road_features)} đoạn đường chính: {road_counts})")
    return {"pois": len(poi_features), "roads": len(road_features)}


# ---------------------------------------------------------------------------
# 1.5. Chuyển đổi Open-Meteo Marine API (sea_level_height_msl) cho 4 vịnh
# ---------------------------------------------------------------------------
def process_marine_tide() -> dict[str, Any]:
    print("\n[5/5] Chuẩn hóa dữ liệu triều cường Open-Meteo Marine (sea_level_height_msl) cho 4 vịnh Khánh Hòa...")
    raw_marine = json.loads((API_DIR / "07_open_meteo_marine" / "marine_tide_wave_khanhhoa.json").read_text(encoding="utf-8"))
    bays_out = []

    bay_estuary_map = {
        "vinh_nha_trang": {"estuary": "Cửa Sông Cái Nha Trang", "region_ids": ["nha_trang", "dien_khanh"]},
        "vinh_van_phong": {"estuary": "Cửa Sông Dinh Ninh Hòa / Đầm Nha Phu", "region_ids": ["ninh_hoa", "van_ninh"]},
        "vinh_cam_ranh": {"estuary": "Vịnh Cam Ranh / Đầm Thủy Triều", "region_ids": ["cam_ranh", "cam_lam"]},
        "vinh_phan_rang": {"estuary": "Cửa Sông Cái Phan Rang / Đầm Nại", "region_ids": ["phan_rang", "ninh_hai", "ninh_phuoc"]},
    }

    for rec in raw_marine.get("records", []):
        bay = rec["bay"]
        resp = rec["response"]
        hourly = resp.get("hourly", {})
        times = hourly.get("time", [])
        sea_levels = [v for v in hourly.get("sea_level_height_msl", []) if v is not None]
        waves = [v for v in hourly.get("wave_height", []) if v is not None]
        currents = [v for v in hourly.get("ocean_current_velocity", []) if v is not None]

        # Lấy 72 giờ cuối / hiện tại làm cửa sổ dự báo triều gần
        recent_sl = sea_levels[-72:] if len(sea_levels) >= 72 else sea_levels
        recent_wv = waves[-72:] if len(waves) >= 72 else waves

        current_sl = round(float(sea_levels[len(sea_levels) // 3]), 3) if sea_levels else 0.0
        peak_sl = round(float(max(recent_sl)), 3) if recent_sl else 0.0
        min_sl = round(float(min(recent_sl)), 3) if recent_sl else 0.0
        tidal_range = round(peak_sl - min_sl, 3)
        peak_wave = round(float(max(recent_wv)), 2) if recent_wv else 0.0
        mean_cur = round(float(sum(currents) / len(currents)), 2) if currents else 0.0

        # Mức nước triều cộng thêm vào mô phỏng dâng phẳng ven bờ (chỉ lấy phần dương trên MSL)
        surge_offset_m = round(max(0.0, peak_sl), 3)

        mapping = bay_estuary_map.get(bay["id"], {"estuary": bay["name"], "region_ids": []})
        bays_out.append({
            "id": bay["id"],
            "name": bay["name"],
            "estuary": mapping["estuary"],
            "region_ids": mapping["region_ids"],
            "coordinates": [bay["lon"], bay["lat"]],
            "current_sea_level_msl_m": current_sl,
            "peak_72h_sea_level_msl_m": peak_sl,
            "min_72h_sea_level_msl_m": min_sl,
            "tidal_range_m": tidal_range,
            "recommended_tide_offset_m": surge_offset_m,
            "peak_72h_wave_height_m": peak_wave,
            "mean_ocean_current_mps": mean_cur,
            "sample_hourly": {
                "time": times[:72],
                "sea_level_height_msl": hourly.get("sea_level_height_msl", [])[:72],
                "wave_height": hourly.get("wave_height", [])[:72],
            },
        })

    max_surge = max((b["recommended_tide_offset_m"] for b in bays_out), default=0.0)
    payload = {
        "meta": {
            "title": "Dữ liệu Triều cường & Sóng ven bờ Khánh Hòa (Open-Meteo Marine API)",
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "fetched_source_utc": raw_marine.get("meta", {}).get("fetched_at_utc"),
            "max_coastal_tide_offset_m": max_surge,
            "attribution": "Marine & Sea Level data by Open-Meteo.com (CC BY 4.0)",
        },
        "bays": bays_out,
    }
    out_path = PUBLIC_HYDRO / "marine_tide_khanhhoa.json"
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"  ✓ {out_path.relative_to(ROOT)} ({out_path.stat().st_size / 1024:.1f} KB, {len(bays_out)} vịnh, đỉnh triều MSL tối đa: +{max_surge:.2f} m)")
    return payload


def main() -> int:
    started = time.perf_counter()
    print("=" * 76)
    print("  FVM 3D - GIAI ĐOẠN 1: CHUẨN HÓA ĐỊA HÌNH, WORLDCOVER 10M, JRC, OSM & MARINE")
    print("=" * 76)

    hydro_meta = json.loads((PUBLIC_HYDRO / "fvm_hydro_raster_meta.json").read_text(encoding="utf-8"))
    land_mask = load_khanhhoa_land_mask(
        hydro_meta["bounds"],
        hydro_meta["dimensions"]["rows"],
        hydro_meta["dimensions"]["cols"],
    )
    print(f"  ✓ Ranh giới đất liền Khánh Hòa (65 ĐVHC): {int(np.sum(land_mask)):,} ô 90 m")

    process_worldcover_90m(hydro_meta, land_mask)
    audit_fabdem_vs_copernicus()
    process_jrc_permanent_water(hydro_meta, land_mask)
    process_osm_web_layers()
    process_marine_tide()

    elapsed = time.perf_counter() - started
    print("\n" + "=" * 76)
    print(f"  HOÀN TẤT GIAI ĐOẠN 1 (DATA PIPELINE) trong {elapsed:.1f}s!")
    print("=" * 76)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
