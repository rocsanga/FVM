"""
scripts/run_priority_validation.py
Kiểm định thực nghiệm bổ sung các kết quả ưu tiên cho FVM 3D:
1. Đối chiếu cao độ lưới web (~247m) và raster thủy văn (~92.8m) với DEM 30m nguồn (FABDEM DTM & NASADEM DSM)
   cùng cao độ ghi nhận tại 32 trạm/hồ.
2. Kiểm tra nguồn gốc, tính đồng bộ và tính nhất quán vật lý của dữ liệu trạm & hồ.
3. Kiểm định không gian thực tế (giao & hợp hình học thật trên lưới ~92.8m) giữa các kịch bản ngập
   và đa giác Sentinel-1 SAR 2017, kèm đối chiếu chuỗi mưa/mực nước Damrey 2017.

Chú ý: Kết quả chỉ phản ánh đối chiếu nội bộ giữa các lớp dữ liệu có trong kho mã;
KHÔNG thay thế điểm đo trắc địa GNSS/thủy chuẩn độc lập (VN2000/Hòn Dấu) hay quan trắc chính thức.
"""

import gzip
import json
import math
import os
import re
import struct
import sys
from datetime import datetime, timezone

import numpy as np
import tifffile
from PIL import Image, ImageDraw

if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC_DATA = os.path.join(ROOT_DIR, "public", "data")
DATA_DIR = os.path.join(ROOT_DIR, "data")


def load_dem_json():
    path = os.path.join(PUBLIC_DATA, "khanhhoa_ninhthuan_dem_grid.json")
    with open(path, "r", encoding="utf-8") as f:
        d = json.load(f)
    import base64

    dtm = np.frombuffer(base64.b64decode(d["elevationsBase64"]), dtype=np.int16).reshape(
        d["dimensions"]["rows"], d["dimensions"]["cols"]
    )
    dsm = None
    if d.get("dsmElevationsBase64"):
        dsm = np.frombuffer(base64.b64decode(d["dsmElevationsBase64"]), dtype=np.int16).reshape(
            d["dimensions"]["rows"], d["dimensions"]["cols"]
        )
    return d, dtm, dsm, os.path.getsize(path)


def bilinear_web_dem(d, grid, lon, lat):
    b = d["bounds"]
    dim = d["dimensions"]
    rows, cols = dim["rows"], dim["cols"]
    if lon < b["west"] or lon > b["east"] or lat < b["south"] or lat > b["north"]:
        return None
    col_f = (lon - b["west"]) / dim["cellWidth"]
    row_f = (b["north"] - lat) / dim["cellHeight"]
    c0 = max(0, min(cols - 1, int(math.floor(col_f))))
    r0 = max(0, min(rows - 1, int(math.floor(row_f))))
    c1 = min(cols - 1, c0 + 1)
    r1 = min(rows - 1, r0 + 1)
    dx = max(0.0, min(1.0, col_f - c0))
    dy = max(0.0, min(1.0, row_f - r0))
    v00 = float(grid[r0, c0])
    v10 = float(grid[r0, c1])
    v01 = float(grid[r1, c0])
    v11 = float(grid[r1, c1])
    return (1.0 - dy) * ((1.0 - dx) * v00 + dx * v10) + dy * ((1.0 - dx) * v01 + dx * v11)


def open_geotiff_meta(tif_path):
    with tifffile.TiffFile(tif_path) as tif:
        page = tif.pages[0]
        arr = page.asarray()
        ps = page.tags["ModelPixelScaleTag"].value
        tp = page.tags["ModelTiepointTag"].value
        scale_x = float(ps[0])
        scale_y = float(ps[1])
        west = float(tp[3])
        north = float(tp[4])
    rows, cols = arr.shape
    return {
        "arr": arr,
        "rows": rows,
        "cols": cols,
        "scale_x": scale_x,
        "scale_y": scale_y,
        "west": west,
        "north": north,
        "east": west + cols * scale_x,
        "south": north - rows * scale_y,
    }


def sample_geotiff(meta, lon, lat):
    c = int((lon - meta["west"]) / meta["scale_x"])
    r = int((meta["north"] - lat) / meta["scale_y"])
    if 0 <= r < meta["rows"] and 0 <= c < meta["cols"]:
        return float(meta["arr"][r, c])
    return None


def compute_error_stats(preds, refs):
    diff = np.asarray(preds, dtype=np.float64) - np.asarray(refs, dtype=np.float64)
    abs_diff = np.abs(diff)
    return {
        "n": int(len(diff)),
        "mean_bias_m": round(float(np.mean(diff)), 3),
        "mae_m": round(float(np.mean(abs_diff)), 3),
        "rmse_m": round(float(np.sqrt(np.mean(diff ** 2))), 3),
        "median_abs_m": round(float(np.median(abs_diff)), 3),
        "p95_abs_m": round(float(np.percentile(abs_diff, 95)), 3),
        "max_abs_m": round(float(np.max(abs_diff)), 3),
    }


def load_hydro_raster():
    meta_path = os.path.join(PUBLIC_DATA, "hydro", "fvm_hydro_raster_meta.json")
    bin_path = os.path.join(PUBLIC_DATA, "hydro", "fvm_hydro_raster_90m.bin.gz")
    with open(meta_path, "r", encoding="utf-8") as f:
        meta = json.load(f)
    with gzip.open(bin_path, "rb") as gz:
        raw = gz.read()
    magic = raw[:4].decode("ascii")
    assert magic == "FVMH", f"Bad magic: {magic}"
    rows, cols = struct.unpack_from("<HH", raw, 6)
    n = rows * cols
    offset = 12
    dem_dm = np.frombuffer(raw, dtype=np.int16, count=n, offset=offset).reshape(rows, cols)
    offset += n * 2
    spill_dm = np.frombuffer(raw, dtype=np.int16, count=n, offset=offset).reshape(rows, cols)
    offset += n * 2
    valley_dm = np.frombuffer(raw, dtype=np.int16, count=n, offset=offset).reshape(rows, cols)
    offset += n * 2
    flags = np.frombuffer(raw, dtype=np.uint8, count=n, offset=offset).reshape(rows, cols)
    return meta, dem_dm, spill_dm, valley_dm, flags


def rasterize_geojson_features(features, bounds, rows, cols):
    west = bounds["west"]
    north = bounds["north"]
    east = bounds["east"]
    south = bounds["south"]
    dx = (east - west) / cols
    dy = (north - south) / rows

    img = Image.new("L", (cols, rows), 0)
    draw = ImageDraw.Draw(img)

    def to_px(ring):
        return [((pt[0] - west) / dx, (north - pt[1]) / dy) for pt in ring]

    for feat in features:
        geom = feat.get("geometry") or {}
        gtype = geom.get("type")
        coords = geom.get("coordinates") or []
        if gtype == "Polygon" and coords:
            pts = to_px(coords[0])
            if len(pts) >= 3:
                draw.polygon(pts, fill=1)
        elif gtype == "MultiPolygon":
            for poly in coords:
                if poly and len(poly[0]) >= 3:
                    draw.polygon(to_px(poly[0]), fill=1)
    return np.asarray(img, dtype=bool)


def polygon_area_km2_geodesic_approx(features):
    """Approximate planar/spherical area (km2) of GeoJSON polygons using local cos(lat)."""
    total_km2 = 0.0
    for feat in features:
        geom = feat.get("geometry") or {}
        gtype = geom.get("type")
        coords = geom.get("coordinates") or []
        polys = [coords] if gtype == "Polygon" else (coords if gtype == "MultiPolygon" else [])
        for poly in polys:
            if not poly or len(poly[0]) < 3:
                continue
            ring = poly[0]
            mean_lat = sum(p[1] for p in ring) / len(ring)
            kx = 111.320 * math.cos(math.radians(mean_lat))
            ky = 110.574
            area = 0.0
            for i in range(len(ring) - 1):
                x1, y1 = ring[i][0] * kx, ring[i][1] * ky
                x2, y2 = ring[i + 1][0] * kx, ring[i + 1][1] * ky
                area += x1 * y2 - x2 * y1
            total_km2 += abs(area) * 0.5
    return total_km2


def spatial_iou_metrics(pred_mask, obs_mask, cell_area_km2):
    inter = int(np.logical_and(pred_mask, obs_mask).sum())
    union = int(np.logical_or(pred_mask, obs_mask).sum())
    pred_n = int(pred_mask.sum())
    obs_n = int(obs_mask.sum())
    iou = (inter / union) if union > 0 else 0.0
    precision = (inter / pred_n) if pred_n > 0 else 0.0
    recall = (inter / obs_n) if obs_n > 0 else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0
    far = ((pred_n - inter) / pred_n) if pred_n > 0 else 0.0
    mdr = ((obs_n - inter) / obs_n) if obs_n > 0 else 0.0
    return {
        "pred_area_km2": round(pred_n * cell_area_km2, 2),
        "obs_area_km2": round(obs_n * cell_area_km2, 2),
        "intersection_km2": round(inter * cell_area_km2, 2),
        "union_km2": round(union * cell_area_km2, 2),
        "iou_pct": round(iou * 100.0, 2),
        "precision_pct": round(precision * 100.0, 2),
        "recall_pct": round(recall * 100.0, 2),
        "f1_pct": round(f1 * 100.0, 2),
        "false_alarm_rate_pct": round(far * 100.0, 2),
        "missed_detection_rate_pct": round(mdr * 100.0, 2),
    }


def main():
    report = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "scope_note": "Đối chiếu kỹ thuật nội bộ trên dữ liệu hiện có trong kho mã; chưa có điểm đo trắc địa GNSS/VN2000 độc lập hoặc quan trắc cơ quan thẩm quyền bên ngoài.",
    }

    # 1. ELEVATION COMPARISON
    dem_json, web_dtm, web_dsm, dem_bytes = load_dem_json()
    fabdem_30m = open_geotiff_meta(os.path.join(DATA_DIR, "fabdem_30m_dtm.tif"))
    nasadem_30m = open_geotiff_meta(os.path.join(DATA_DIR, "nasadem_30m_dsm.tif"))
    hydro_meta, hydro_dem_dm, hydro_spill_dm, _, hydro_flags = load_hydro_raster()

    # 1a. 5000 deterministic random valid points inside bounds
    rng = np.random.default_rng(2026)
    b = dem_json["bounds"]
    lons = rng.uniform(b["west"] + 0.005, b["east"] - 0.005, 5000)
    lats = rng.uniform(b["south"] + 0.005, b["north"] - 0.005, 5000)

    web_vals, fab_vals, nasa_vals, hydro_vals = [], [], [], []
    hb = hydro_meta["bounds"]
    hrows, hcols = hydro_meta["dimensions"]["rows"], hydro_meta["dimensions"]["cols"]
    hcw, hch = hydro_meta["dimensions"]["cellWidth"], hydro_meta["dimensions"]["cellHeight"]

    for lon, lat in zip(lons, lats):
        w = bilinear_web_dem(dem_json, web_dtm, float(lon), float(lat))
        f30 = sample_geotiff(fabdem_30m, float(lon), float(lat))
        n30 = sample_geotiff(nasadem_30m, float(lon), float(lat))
        hc = int((float(lon) - hb["west"]) / hcw)
        hr = int((hb["north"] - float(lat)) / hch)
        if w is not None and f30 is not None and n30 is not None and 0 <= hr < hrows and 0 <= hc < hcols:
            web_vals.append(w)
            fab_vals.append(f30)
            nasa_vals.append(n30)
            hydro_vals.append(float(hydro_dem_dm[hr, hc]) / 10.0)

    # 1b. District centers & Landmarks
    district_diffs = []
    for d in dem_json["districts"]:
        w = bilinear_web_dem(dem_json, web_dtm, d["lon"], d["lat"])
        f30 = sample_geotiff(fabdem_30m, d["lon"], d["lat"])
        n30 = sample_geotiff(nasadem_30m, d["lon"], d["lat"])
        district_diffs.append({
            "name": d["name"],
            "lon": d["lon"],
            "lat": d["lat"],
            "web_dtm_247m": round(w, 2) if w is not None else None,
            "fabdem_30m": round(f30, 2) if f30 is not None else None,
            "nasadem_30m": round(n30, 2) if n30 is not None else None,
            "diff_web_vs_fabdem_m": round(w - f30, 2) if (w is not None and f30 is not None) else None,
        })

    landmark_diffs = []
    for lm in dem_json["landmarks"]:
        w = bilinear_web_dem(dem_json, web_dtm, lm["lon"], lm["lat"])
        f30 = sample_geotiff(fabdem_30m, lm["lon"], lm["lat"])
        n30 = sample_geotiff(nasadem_30m, lm["lon"], lm["lat"])
        landmark_diffs.append({
            "name": lm["name"],
            "lon": lm["lon"],
            "lat": lm["lat"],
            "web_dtm_247m": round(w, 2) if w is not None else None,
            "fabdem_30m": round(f30, 2) if f30 is not None else None,
            "nasadem_30m": round(n30, 2) if n30 is not None else None,
            "diff_web_vs_fabdem_m": round(w - f30, 2) if (w is not None and f30 is not None) else None,
        })

    # 2. STATION & RESERVOIR SOURCE + ELEVATION AUDIT
    with open(os.path.join(PUBLIC_DATA, "stations", "hydrology_stations_unified.json"), "r", encoding="utf-8") as f:
        hydro_stations = json.load(f)
    with open(os.path.join(PUBLIC_DATA, "stations", "rain_stations_unified.json"), "r", encoding="utf-8") as f:
        rain_stations = json.load(f)
    with open(os.path.join(PUBLIC_DATA, "stations", "reservoirs_unified.json"), "r", encoding="utf-8") as f:
        reservoirs = json.load(f)

    # Check duplicates between public/data/*.json and public/data/stations/*.json
    duplicate_sync = {}
    for fname in ["hydrology_stations_unified.json", "rain_stations_unified.json", "reservoirs_unified.json"]:
        p1 = os.path.join(PUBLIC_DATA, fname)
        p2 = os.path.join(PUBLIC_DATA, "stations", fname)
        if os.path.exists(p1) and os.path.exists(p2):
            with open(p1, "rb") as f1, open(p2, "rb") as f2:
                duplicate_sync[fname] = (f1.read() == f2.read())
        else:
            duplicate_sync[fname] = False

    # Parse coordinates from aiFloodInferenceService.ts to check alignment
    with open(os.path.join(ROOT_DIR, "src", "services", "aiFloodInferenceService.ts"), "r", encoding="utf-8") as f:
        ai_src = f.read()
    ai_station_coords = {}
    for m in re.finditer(r"'(KH-TV-\d+|NT-TV-\d+)':\s*\{[^}]*?name:\s*'([^']+)'[^}]*?coordinates:\s*\[([0-9.]+),\s*([0-9.]+)\][^}]*?elevation_m:\s*([0-9.]+)", ai_src, re.S):
        ai_station_coords[m.group(1)] = {
            "name": m.group(2),
            "lon": float(m.group(3)),
            "lat": float(m.group(4)),
            "elevation_m": float(m.group(5)),
        }

    station_elev_checks = []
    coord_discrepancies = []
    for st in hydro_stations["stations"]:
        lon, lat = st["coordinates"]
        f30 = sample_geotiff(fabdem_30m, lon, lat)
        w = bilinear_web_dem(dem_json, web_dtm, lon, lat)
        diff_f30 = round(st["elevation_m"] - f30, 2) if f30 is not None else None
        station_elev_checks.append({
            "id": st["id"],
            "name": st["name"],
            "category": "hydrology",
            "recorded_elev_m": st["elevation_m"],
            "fabdem_30m": round(f30, 2) if f30 is not None else None,
            "web_dtm_247m": round(w, 2) if w is not None else None,
            "diff_recorded_vs_fabdem_m": diff_f30,
        })
        ai_match = ai_station_coords.get(st["id"])
        if ai_match:
            dlon = abs(ai_match["lon"] - lon)
            dlat = abs(ai_match["lat"] - lat)
            if dlon > 0.001 or dlat > 0.001:
                coord_discrepancies.append({
                    "id": st["id"],
                    "name": st["name"],
                    "stations_json_coords": [lon, lat],
                    "ai_service_coords": [ai_match["lon"], ai_match["lat"]],
                    "approx_distance_km": round(math.hypot(dlon * 108.5, dlat * 110.6), 2),
                })

    for st in rain_stations["stations"]:
        lon, lat = st["coordinates"]
        f30 = sample_geotiff(fabdem_30m, lon, lat)
        w = bilinear_web_dem(dem_json, web_dtm, lon, lat)
        station_elev_checks.append({
            "id": st["id"],
            "name": st["name"],
            "category": "rain",
            "recorded_elev_m": st["elevation_m"],
            "fabdem_30m": round(f30, 2) if f30 is not None else None,
            "web_dtm_247m": round(w, 2) if w is not None else None,
            "diff_recorded_vs_fabdem_m": round(st["elevation_m"] - f30, 2) if f30 is not None else None,
        })

    reservoir_checks = []
    for res in reservoirs["reservoirs"]:
        lon, lat = res["coordinates"]
        f30 = sample_geotiff(fabdem_30m, lon, lat)
        w = bilinear_web_dem(dem_json, web_dtm, lon, lat)
        station_elev_checks.append({
            "id": res["id"],
            "name": res["name"],
            "category": "reservoir",
            "recorded_elev_m": res["elevation_m"],
            "fabdem_30m": round(f30, 2) if f30 is not None else None,
            "web_dtm_247m": round(w, 2) if w is not None else None,
            "diff_recorded_vs_fabdem_m": round(res["elevation_m"] - f30, 2) if f30 is not None else None,
        })
        cap_sum = res["capacity_useful_m3"] + res["capacity_dead_m3"]
        cap_ok = abs(cap_sum - res["capacity_total_m3"]) <= res["capacity_total_m3"] * 0.02
        level_ok = (
            res["water_level_dead_m"] < res["water_level_normal_m"]
            <= res["water_level_flood_design_m"]
            < res["dam_crest_elevation_m"]
        )
        reservoir_checks.append({
            "id": res["id"],
            "name": res["name"],
            "operator": res.get("operator"),
            "has_source_field": "source" in res,
            "capacity_balance_ok": cap_ok,
            "water_level_hierarchy_ok": level_ok,
            "dam_crest_m": res["dam_crest_elevation_m"],
            "flood_design_m": res["water_level_flood_design_m"],
            "normal_m": res["water_level_normal_m"],
            "dead_m": res["water_level_dead_m"],
        })

    missing_provenance = {
        "hydrology_stations_missing_source_count": sum(1 for s in hydro_stations["stations"] if "source" not in s),
        "rain_stations_missing_source_count": sum(1 for s in rain_stations["stations"] if "source" not in s),
        "reservoirs_missing_source_count": sum(1 for r in reservoirs["reservoirs"] if "source" not in r),
        "hydrology_json_top_source": hydro_stations.get("source"),
        "rain_json_top_source": rain_stations.get("source"),
        "reservoirs_json_top_source": reservoirs.get("source"),
    }

    report["elevation_comparison"] = {
        "dem_grid_file_bytes": dem_bytes,
        "dem_grid_points": dem_json["dimensions"]["totalPoints"],
        "web_dtm_247m_vs_fabdem_30m_5000pts": compute_error_stats(web_vals, fab_vals),
        "web_dtm_247m_vs_nasadem_30m_5000pts": compute_error_stats(web_vals, nasa_vals),
        "hydro_raster_92m_vs_fabdem_30m_5000pts": compute_error_stats(hydro_vals, fab_vals),
        "fabdem_30m_vs_nasadem_30m_5000pts": compute_error_stats(fab_vals, nasa_vals),
        "station_recorded_elev_vs_fabdem_30m": compute_error_stats(
            [x["recorded_elev_m"] for x in station_elev_checks if x["fabdem_30m"] is not None],
            [x["fabdem_30m"] for x in station_elev_checks if x["fabdem_30m"] is not None],
        ),
        "district_checks": district_diffs,
        "landmark_checks": landmark_diffs,
        "station_elev_outliers_gt_15m": [
            x for x in station_elev_checks
            if x["diff_recorded_vs_fabdem_m"] is not None and abs(x["diff_recorded_vs_fabdem_m"]) > 15.0
        ],
    }

    report["station_reservoir_audit"] = {
        "duplicate_file_sync": duplicate_sync,
        "missing_provenance": missing_provenance,
        "coordinate_discrepancies_vs_ai_service": coord_discrepancies,
        "reservoir_engineering_checks": reservoir_checks,
    }

    # 3. SPATIAL SCENARIO VALIDATION (REAL INTERSECTION / UNION ON ~92.8m GRID)
    with open(os.path.join(PUBLIC_DATA, "flood", "sentinel1_flood_groundtruth_2017.geojson"), "r", encoding="utf-8") as f:
        sar_gt = json.load(f)
    with open(os.path.join(PUBLIC_DATA, "flood_forecast_stages.json"), "r", encoding="utf-8") as f:
        stages_geo = json.load(f)
    with open(os.path.join(PUBLIC_DATA, "hydro", "khanhhoa_ninhthuan_flood_depth_hecras.geojson"), "r", encoding="utf-8") as f:
        hecras_geo = json.load(f)
    with open(os.path.join(PUBLIC_DATA, "flood", "historical_flood_events.json"), "r", encoding="utf-8") as f:
        hist_events = json.load(f)

    cell_lat_mid = 0.5 * (hb["north"] + hb["south"])
    cell_area_km2 = (hcw * 111.320 * math.cos(math.radians(cell_lat_mid))) * (hch * 110.574)

    sar_mask = rasterize_geojson_features(sar_gt["features"], hb, hrows, hcols)
    sar_geom_area_km2 = round(polygon_area_km2_geodesic_approx(sar_gt["features"]), 2)
    sar_declared_area_km2 = sar_gt["metadata"]["total_inundated_area_km2"]

    stage_iou_results = {}
    for hr in [1, 3, 6, 12, 24]:
        feats = [ft for ft in stages_geo["features"] if ft["properties"].get("hour") == hr]
        mask = rasterize_geojson_features(feats, hb, hrows, hcols)
        stage_iou_results[f"T+{hr}h"] = spatial_iou_metrics(mask, sar_mask, cell_area_km2)

    hecras_iou_results = {}
    for scen in ["RP10", "RP50", "RP100"]:
        feats = [ft for ft in hecras_geo["features"] if ft["properties"].get("scenario") == scen]
        mask = rasterize_geojson_features(feats, hb, hrows, hcols)
        hecras_iou_results[scen] = spatial_iou_metrics(mask, sar_mask, cell_area_km2)
    hecras_iou_results["ALL"] = spatial_iou_metrics(
        rasterize_geojson_features(hecras_geo["features"], hb, hrows, hcols),
        sar_mask,
        cell_area_km2,
    )

    # Check Priority-Flood raster at uniform river rise levels (+0.5m, +1.5m, +2.5m, +4.2m) vs SAR 2017
    land_reachable = (hydro_spill_dm >= 0) & (hydro_spill_dm < 32767) & ((hydro_flags & 0x30) == 0)
    priority_flood_iou = {}
    for rise_m in [0.5, 1.5, 2.5, 4.2]:
        rise_dm = int(round(rise_m * 10))
        pf_mask = land_reachable & (hydro_spill_dm <= rise_dm)
        priority_flood_iou[f"rise_+{rise_m}m"] = spatial_iou_metrics(pf_mask, sar_mask, cell_area_km2)

    # Historical Damrey 2017 check against hydrology_stations_unified.json IDs
    damrey = next(ev for ev in hist_events["events"] if ev["id"] == "damrey_2017")
    hydro_map = {s["id"]: s for s in hydro_stations["stations"]}
    damrey_station_checks = []
    for sid, peak_val in damrey["peakWaterLevels"].items():
        st = hydro_map.get(sid)
        damrey_station_checks.append({
            "station_id": sid,
            "station_name": st["name"] if st else "MISSING_IN_UNIFIED_JSON",
            "alert_level_3_m": st["alert_level_3_m"] if st else None,
            "damrey_peak_m": peak_val,
            "historical_max_in_station_json": st["historical_flood_max_m"] if st else None,
            "matches_station_json_max": (abs(st["historical_flood_max_m"] - peak_val) < 0.01) if st else False,
        })

    report["scenario_validation"] = {
        "sentinel1_sar_2017_declared_km2": sar_declared_area_km2,
        "sentinel1_sar_2017_polygon_geom_km2": sar_geom_area_km2,
        "sentinel1_sar_2017_rasterized_km2": round(int(sar_mask.sum()) * cell_area_km2, 2),
        "sentinel1_vertex_counts": [len(ft["geometry"]["coordinates"][0]) for ft in sar_gt["features"]],
        "forecast_stages_vs_sar_spatial_iou": stage_iou_results,
        "hecras_layers_vs_sar_spatial_iou": hecras_iou_results,
        "priority_flood_uniform_rise_vs_sar_iou": priority_flood_iou,
        "damrey_2017_peak_vs_station_catalog": damrey_station_checks,
    }

    out_json = os.path.join(ROOT_DIR, "reports", "priority_validation_results.json")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)

    print("=== VALIDATION SUMMARY ===")
    print("DEM file bytes:", dem_bytes)
    print("Web 247m vs FABDEM 30m (5000 pts):", report["elevation_comparison"]["web_dtm_247m_vs_fabdem_30m_5000pts"])
    print("Hydro 92.8m vs FABDEM 30m (5000 pts):", report["elevation_comparison"]["hydro_raster_92m_vs_fabdem_30m_5000pts"])
    print("Station recorded elev vs FABDEM 30m:", report["elevation_comparison"]["station_recorded_elev_vs_fabdem_30m"])
    print("Station outliers >15m:", len(report["elevation_comparison"]["station_elev_outliers_gt_15m"]))
    print("Coord discrepancies:", coord_discrepancies)
    print("Duplicate sync:", duplicate_sync)
    print("Missing provenance:", missing_provenance)
    print("SAR declared km2:", sar_declared_area_km2, "| Polygon geom km2:", sar_geom_area_km2)
    print("Spatial IoU forecast stages vs SAR:", {k: v["iou_pct"] for k, v in stage_iou_results.items()})
    print("Spatial IoU Priority-Flood vs SAR:", {k: v["iou_pct"] for k, v in priority_flood_iou.items()})
    print("Saved JSON to:", out_json)


if __name__ == "__main__":
    main()
