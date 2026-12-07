"""
scripts/run_extended_validation.py
Bo sung cac thi nghiem doi chung cong bang va kiem dinh mo rong cho bao cao FVM 3D:
1. Kiem tra kich thuoc luoi, he so Int16 va sai so ha mau theo 30m slope vs 247m slope.
2. Doi chung cong bang (Fair Baselines): Bathtub, HAND-only, va Connected Spill
   ca tren toan tinh lan CAT THEO DUNG MAT NA 7 VUNG RP50.
3. Tinh IoU theo tung da giac SAR (4 vung) va phan tich do nhay mien danh gia.
4. Phan loai 20/32 diem tram/ho lech > 15 m so voi FABDEM 30 m.
5. Hoc may: Tinh PR-AUC / ROC-AUC cho rieng Cao do (-elevation_m) va HAND (-hand_relative_m),
   kiem dinh cheo luan phien 3 vung (LORO-CV), va Spatial Block Bootstrap tren tap Test.
6. Tong hop chi so AI 1D 12 tram tu all_stations_evaluation_report.json.
"""

import base64
import gzip
import json
import math
import os
import struct
import sys

import numpy as np
import pandas as pd
import tifffile
from matplotlib.path import Path
from PIL import Image, ImageDraw
from scipy import ndimage
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC_DATA = os.path.join(ROOT_DIR, "public", "data")
DATA_DIR = os.path.join(ROOT_DIR, "data")
OUT_JSON = os.path.join(ROOT_DIR, "reports", "extended_validation_results.json")


def load_dem_json():
    from dem_grid_codec import load_dem_grid_json

    path = os.path.join(PUBLIC_DATA, "khanhhoa_ninhthuan_dem_grid.json")
    d, dtm, _ = load_dem_grid_json(path)
    return d, dtm


def load_hydro_raster():
    meta_path = os.path.join(PUBLIC_DATA, "hydro", "fvm_hydro_raster_meta.json")
    bin_path = os.path.join(PUBLIC_DATA, "hydro", "fvm_hydro_raster_90m.bin.gz")
    with open(meta_path, "r", encoding="utf-8") as f:
        meta = json.load(f)
    with gzip.open(bin_path, "rb") as gz:
        raw = gz.read()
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


def open_geotiff(tif_path):
    with tifffile.TiffFile(tif_path) as tif:
        page = tif.pages[0]
        arr = page.asarray()
        ps = page.tags["ModelPixelScaleTag"].value
        tp = page.tags["ModelTiepointTag"].value
    rows, cols = arr.shape
    return {
        "arr": arr,
        "rows": rows,
        "cols": cols,
        "scale_x": float(ps[0]),
        "scale_y": float(ps[1]),
        "west": float(tp[3]),
        "north": float(tp[4]),
    }


def rasterize_geojson_features(features, bounds, rows, cols):
    west, north, east, south = bounds["west"], bounds["north"], bounds["east"], bounds["south"]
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


def spatial_metrics(pred_mask, obs_mask, cell_area_km2, domain_mask=None):
    if domain_mask is not None:
        pred = pred_mask & domain_mask
        obs = obs_mask & domain_mask
    else:
        pred = pred_mask
        obs = obs_mask
    inter = int(np.logical_and(pred, obs).sum())
    union = int(np.logical_or(pred, obs).sum())
    pred_n = int(pred.sum())
    obs_n = int(obs.sum())
    iou = (inter / union) if union > 0 else 0.0
    prec = (inter / pred_n) if pred_n > 0 else 0.0
    rec = (inter / obs_n) if obs_n > 0 else 0.0
    f1 = (2 * prec * rec / (prec + rec)) if (prec + rec) > 0 else 0.0
    return {
        "pred_area_km2": round(pred_n * cell_area_km2, 2),
        "obs_area_km2": round(obs_n * cell_area_km2, 2),
        "tp_km2": round(inter * cell_area_km2, 2),
        "fp_km2": round((pred_n - inter) * cell_area_km2, 2),
        "fn_km2": round((obs_n - inter) * cell_area_km2, 2),
        "union_km2": round(union * cell_area_km2, 2),
        "iou_pct": round(iou * 100.0, 2),
        "precision_pct": round(prec * 100.0, 2),
        "recall_pct": round(rec * 100.0, 2),
        "f1_pct": round(f1 * 100.0, 2),
    }


def horn_slope_deg(grid, cell_m):
    z = grid.astype(np.float64)
    slope = np.zeros_like(z)
    dz_dx = ((z[:-2, 2:] + 2.0 * z[1:-1, 2:] + z[2:, 2:]) - (z[:-2, :-2] + 2.0 * z[1:-1, :-2] + z[2:, :-2])) / (8.0 * cell_m)
    dz_dy = ((z[2:, :-2] + 2.0 * z[2:, 1:-1] + z[2:, 2:]) - (z[:-2, :-2] + 2.0 * z[:-2, 1:-1] + z[:-2, 2:])) / (8.0 * cell_m)
    slope[1:-1, 1:-1] = np.degrees(np.arctan(np.sqrt(dz_dx * dz_dx + dz_dy * dz_dy)))
    slope[0, :] = slope[1, :]
    slope[-1, :] = slope[-2, :]
    slope[:, 0] = slope[:, 1]
    slope[:, -1] = slope[:, -2]
    return slope


def analyze_downsampling():
    dem_json, web_dtm = load_dem_json()
    fab = open_geotiff(os.path.join(DATA_DIR, "fabdem_30m_dtm.tif"))
    with open(os.path.join(ROOT_DIR, "src", "data", "khanhhoa_boundary_simplified.json"), "r", encoding="utf-8") as f:
        bnd = json.load(f)

    # Check exact grid geometry
    b = dem_json["bounds"]
    dim = dem_json["dimensions"]
    rows, cols = dim["rows"], dim["cols"]
    lat_mid = 0.5 * (b["north"] + b["south"])
    dx_m = dim["cellWidth"] * 111320.0 * math.cos(math.radians(lat_mid))
    dy_m = dim["cellHeight"] * 110574.0
    dx_eq_m = dim["cellWidth"] * 111320.0

    meta = dem_json.get("metadata", {})
    elev_scale = float(meta.get("elevationScale", 1.0))
    ds_factor = int(meta.get("downsampleFactor", 8))

    # Compute slopes on BOTH 30m FABDEM and web DEM
    slope_30m = horn_slope_deg(fab["arr"], fab["scale_x"] * 111320.0 * math.cos(math.radians(lat_mid)))
    slope_247m = horn_slope_deg(web_dtm, dx_eq_m)

    # Sample same 5000 deterministic points as run_priority_validation.py (seed=2026)
    rng = np.random.default_rng(2026)
    lons = rng.uniform(b["west"] + 0.005, b["east"] - 0.005, 5000)
    lats = rng.uniform(b["south"] + 0.005, b["north"] - 0.005, 5000)

    pts = np.column_stack([lons, lats])
    in_province = np.zeros(len(pts), dtype=bool)
    for ring in bnd["coordinates"]:
        in_province |= Path(ring).contains_points(pts)

    rows_list = []
    for i, (lon, lat) in enumerate(zip(lons, lats)):
        col_f = (lon - b["west"]) / dim["cellWidth"]
        row_f = (b["north"] - lat) / dim["cellHeight"]
        c0 = max(0, min(cols - 1, int(math.floor(col_f))))
        r0 = max(0, min(rows - 1, int(math.floor(row_f))))
        c1, r1 = min(cols - 1, c0 + 1), min(rows - 1, r0 + 1)
        dx, dy = max(0.0, min(1.0, col_f - c0)), max(0.0, min(1.0, row_f - r0))
        w = (1 - dy) * ((1 - dx) * web_dtm[r0, c0] + dx * web_dtm[r0, c1]) + dy * ((1 - dx) * web_dtm[r1, c0] + dx * web_dtm[r1, c1])

        fc = int((lon - fab["west"]) / fab["scale_x"])
        fr = int((fab["north"] - lat) / fab["scale_y"])
        f30 = float(fab["arr"][fr, fc])
        s30 = float(slope_30m[fr, fc])
        s247 = float(slope_247m[r0, c0])
        rows_list.append({
            "lon": lon, "lat": lat, "web": w, "fab30": f30,
            "abs_err": abs(w - f30), "sq_err": (w - f30) ** 2,
            "slope_30m": s30, "slope_247m": s247,
            "in_province": bool(in_province[i]),
            "is_land_gt0": f30 > 0,
        })
    df_pts = pd.DataFrame(rows_list)

    def summarize(sub):
        if len(sub) == 0:
            return {}
        return {
            "n": int(len(sub)),
            "mae_m": round(float(sub["abs_err"].mean()), 2),
            "rmse_m": round(float(np.sqrt(sub["sq_err"].mean())), 2),
            "median_m": round(float(sub["abs_err"].median()), 2),
        }

    land_gt0 = df_pts[df_pts["is_land_gt0"]]
    land_prov = df_pts[df_pts["in_province"]]

    return {
        "grid_geometry": {
            "rows_ns": rows,
            "cols_ew": cols,
            "total_nodes": rows * cols,
            "cell_deg": dim["cellWidth"],
            "cell_m_equator_approx": round(dx_eq_m, 1),
            "cell_m_at_midlat_ew": round(dx_m, 1),
            "cell_m_at_midlat_ns": round(dy_m, 1),
            "downsample_method": f"block_mean_{ds_factor}x{ds_factor}_river_min ({meta.get('encoding', 'base64_int16_le')})",
            "int16_scale_m": elev_scale,
            "quantization_max_error_m": round(elev_scale * 0.5, 3),
        },
        "points_5000_breakdown": {
            "land_gt0_count": int(len(land_gt0)),
            "in_province_count": int(len(land_prov)),
            "land_gt0_all": summarize(land_gt0),
            "land_gt0_lowland_slope247_lt2": summarize(land_gt0[(land_gt0["fab30"] < 15) & (land_gt0["slope_247m"] < 2)]),
            "land_gt0_lowland_slope30_lt2": summarize(land_gt0[(land_gt0["fab30"] < 15) & (land_gt0["slope_30m"] < 2)]),
            "in_province_all": summarize(land_prov),
            "in_province_lowland_slope247_lt2": summarize(land_prov[(land_prov["fab30"] < 15) & (land_prov["slope_247m"] < 2)]),
            "in_province_lowland_slope30_lt2": summarize(land_prov[(land_prov["fab30"] < 15) & (land_prov["slope_30m"] < 2)]),
        },
    }


def analyze_spatial_baselines():
    meta, dem_dm, spill_dm, valley_dm, flags = load_hydro_raster()
    hb = meta["bounds"]
    hrows, hcols = meta["dimensions"]["rows"], meta["dimensions"]["cols"]
    hcw, hch = meta["dimensions"]["cellWidth"], meta["dimensions"]["cellHeight"]
    cell_lat_mid = 0.5 * (hb["north"] + hb["south"])
    cell_area_km2 = (hcw * 111.320 * math.cos(math.radians(cell_lat_mid))) * (hch * 110.574)

    # Uncarved FABDEM 3x averaged on exact 92.8m grid
    fab = open_geotiff(os.path.join(DATA_DIR, "fabdem_30m_dtm.tif"))
    fab_f = fab["arr"][: hrows * 3, : hcols * 3].reshape(hrows, 3, hcols, 3).mean(axis=(1, 3))

    # Ocean mask: seed_type == 3 -> (flags & 0x30) == 0x30
    seed_type = (flags >> 4) & 0x03
    not_ocean = seed_type != 3

    # Province land mask
    with open(os.path.join(ROOT_DIR, "src", "data", "khanhhoa_boundary_simplified.json"), "r", encoding="utf-8") as f:
        bnd = json.load(f)
    prov_feats = [{"geometry": {"type": "Polygon", "coordinates": [ring]}} for ring in bnd["coordinates"]]
    prov_mask = rasterize_geojson_features(prov_feats, hb, hrows, hcols) & not_ocean

    hand_m = np.maximum(0.0, fab_f - (valley_dm.astype(np.float64) / 10.0))
    # Also check carved dem_dm hand as stored in raster
    hand_carved_m = np.maximum(0.0, (dem_dm.astype(np.float64) - valley_dm.astype(np.float64)) / 10.0)
    land_reachable = (spill_dm >= 0) & (spill_dm < 32767) & not_ocean

    with open(os.path.join(PUBLIC_DATA, "flood", "sentinel1_flood_groundtruth_2017.geojson"), "r", encoding="utf-8") as f:
        sar_gt = json.load(f)
    with open(os.path.join(PUBLIC_DATA, "hydro", "khanhhoa_ninhthuan_flood_depth_hecras.geojson"), "r", encoding="utf-8") as f:
        hecras_geo = json.load(f)

    sar_mask = rasterize_geojson_features(sar_gt["features"], hb, hrows, hcols)
    rp10_mask = rasterize_geojson_features([ft for ft in hecras_geo["features"] if ft["properties"].get("scenario") == "RP10"], hb, hrows, hcols)
    rp50_mask = rasterize_geojson_features([ft for ft in hecras_geo["features"] if ft["properties"].get("scenario") == "RP50"], hb, hrows, hcols)
    rp100_mask = rasterize_geojson_features([ft for ft in hecras_geo["features"] if ft["properties"].get("scenario") == "RP100"], hb, hrows, hcols)

    # 1. Global baselines on province land (excluding ocean)
    global_bathtub = {}
    for elev_t in [0.7, 2.0, 4.0, 5.0, 6.0, 7.0, 8.0, 10.0]:
        m = prov_mask & (fab_f <= elev_t)
        global_bathtub[f"elev_le_{elev_t}m"] = spatial_metrics(m, sar_mask, cell_area_km2)

    global_hand = {}
    for h_t in [0.5, 1.0, 1.5, 2.0, 3.0, 5.0, 10.0, 20.0]:
        m = prov_mask & (hand_carved_m <= h_t)
        global_hand[f"hand_le_{h_t}m"] = spatial_metrics(m, sar_mask, cell_area_km2)

    global_spill = {}
    for r_t in [0.5, 1.5, 2.5, 3.5, 5.0]:
        r_dm = int(round(r_t * 10))
        m = prov_mask & land_reachable & (spill_dm <= r_dm)
        global_spill[f"spill_le_{r_t}m"] = spatial_metrics(m, sar_mask, cell_area_km2)
        m15 = m & (fab_f <= 15.0)
        global_spill[f"spill_le_{r_t}m_elev_le_15m"] = spatial_metrics(m15, sar_mask, cell_area_km2)

    # 2. Fair baselines CLIPPED TO THE EXACT 7-ZONE RP50 MASK!
    rp50_clipped = {
        "rp50_unfiltered": spatial_metrics(rp50_mask, sar_mask, cell_area_km2),
        "rp10_unfiltered": spatial_metrics(rp10_mask, sar_mask, cell_area_km2),
        "rp100_unfiltered": spatial_metrics(rp100_mask, sar_mask, cell_area_km2),
        "rp10_hand_le_20m": spatial_metrics(rp10_mask & (hand_carved_m <= 20.0), sar_mask, cell_area_km2),
        "rp100_hand_le_20m": spatial_metrics(rp100_mask & (hand_carved_m <= 20.0), sar_mask, cell_area_km2),
    }

    for elev_t in [3.0, 4.0, 5.0, 6.0, 7.0, 8.0, 10.0, 12.0, 15.0, 20.0]:
        m = rp50_mask & not_ocean & (fab_f <= elev_t)
        rp50_clipped[f"rp50_bathtub_le_{elev_t}m"] = spatial_metrics(m, sar_mask, cell_area_km2)

    for h_t in [2.0, 5.0, 10.0, 15.0, 20.0, 30.0]:
        m = rp50_mask & not_ocean & (hand_carved_m <= h_t)
        rp50_clipped[f"rp50_hand_le_{h_t}m"] = spatial_metrics(m, sar_mask, cell_area_km2)

    for r_t in [1.0, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0, 10.0]:
        r_dm = int(round(r_t * 10))
        m = rp50_mask & land_reachable & (spill_dm <= r_dm)
        rp50_clipped[f"rp50_spill_le_{r_t}m"] = spatial_metrics(m, sar_mask, cell_area_km2)

    # 3. Per-polygon IoU for each of the 4 SAR polygons (using local basin/zone bounding window)
    per_polygon = []
    # Map each SAR feature to a local bounding box (+0.05 deg margin) so FP from the other 3 distant zones doesn't mix
    for feat in sar_gt["features"]:
        fid = feat["properties"]["id"]
        zname = feat["properties"]["zone_name"]
        coords = feat["geometry"]["coordinates"][0]
        lons = [p[0] for p in coords]
        lats = [p[1] for p in coords]
        # Expand box enough to encompass matching RP50 zone(s) in that valley (e.g. Phan Rang includes Phuoc Son + An Hai)
        pad_lon = 0.12 if "phan_rang" in fid else 0.04
        pad_lat = 0.06
        w_box, e_box = min(lons) - pad_lon, max(lons) + pad_lon
        s_box, n_box = min(lats) - pad_lat, max(lats) + pad_lat

        xs = hb["west"] + (np.arange(hcols) + 0.5) * hcw
        ys = hb["north"] - (np.arange(hrows) + 0.5) * hch
        win_x = (xs >= w_box) & (xs <= e_box)
        win_y = (ys >= s_box) & (ys <= n_box)
        win_mask = np.outer(win_y, win_x) & not_ocean

        poly_mask = rasterize_geojson_features([feat], hb, hrows, hcols)
        # Note: Dien Khanh & Nha Trang overlap slightly near 109.12, so let's evaluate against all SAR inside window too!
        sar_in_win = sar_mask & win_mask
        per_polygon.append({
            "sar_id": fid,
            "zone_name": zname,
            "sar_poly_area_km2": round(int(poly_mask.sum()) * cell_area_km2, 2),
            "sar_in_window_km2": round(int(sar_in_win.sum()) * cell_area_km2, 2),
            "rp50_unfiltered_vs_poly": spatial_metrics(rp50_mask & win_mask, poly_mask, cell_area_km2),
            "rp50_unfiltered_vs_win_sar": spatial_metrics(rp50_mask & win_mask, sar_in_win, cell_area_km2),
            "rp50_hand20_vs_win_sar": spatial_metrics(rp50_mask & (hand_carved_m <= 20.0) & win_mask, sar_in_win, cell_area_km2),
            "rp50_hand5_vs_win_sar": spatial_metrics(rp50_mask & (hand_carved_m <= 5.0) & win_mask, sar_in_win, cell_area_km2),
            "rp50_elev10_vs_win_sar": spatial_metrics(rp50_mask & (fab_f <= 10.0) & win_mask, sar_in_win, cell_area_km2),
            "bathtub7_vs_win_sar": spatial_metrics(prov_mask & (fab_f <= 7.0) & win_mask, sar_in_win, cell_area_km2),
        })

    # 4. Evaluation domain sensitivity (province vs 4-SAR bounding box)
    all_pts = [pt for ft in sar_gt["features"] for pt in ft["geometry"]["coordinates"][0]]
    sar_bbox_w, sar_bbox_e = min(p[0] for p in all_pts) - 0.02, max(p[0] for p in all_pts) + 0.02
    sar_bbox_s, sar_bbox_n = min(p[1] for p in all_pts) - 0.02, max(p[1] for p in all_pts) + 0.02
    xs = hb["west"] + (np.arange(hcols) + 0.5) * hcw
    ys = hb["north"] - (np.arange(hrows) + 0.5) * hch
    sar_bbox_mask = np.outer((ys >= sar_bbox_s) & (ys <= sar_bbox_n), (xs >= sar_bbox_w) & (xs <= sar_bbox_e)) & not_ocean

    domain_sensitivity = {
        "province_land_km2": round(int(prov_mask.sum()) * cell_area_km2, 2),
        "sar_bbox_km2": round(int(sar_bbox_mask.sum()) * cell_area_km2, 2),
        "rp50_union_km2": round(int(rp50_mask.sum()) * cell_area_km2, 2),
        "bathtub_7m_province": spatial_metrics(prov_mask & (fab_f <= 7.0), sar_mask, cell_area_km2),
        "bathtub_7m_sar_bbox": spatial_metrics(prov_mask & (fab_f <= 7.0), sar_mask, cell_area_km2, domain_mask=sar_bbox_mask),
        "rp50_province": spatial_metrics(rp50_mask, sar_mask, cell_area_km2),
        "rp50_sar_bbox": spatial_metrics(rp50_mask, sar_mask, cell_area_km2, domain_mask=sar_bbox_mask),
    }

    return {
        "cell_area_km2": round(cell_area_km2, 6),
        "global_bathtub": global_bathtub,
        "global_hand": global_hand,
        "global_spill": global_spill,
        "rp50_clipped_fair": rp50_clipped,
        "per_polygon": per_polygon,
        "domain_sensitivity": domain_sensitivity,
    }


def analyze_ml_fair_and_loro():
    df = pd.read_csv(os.path.join(DATA_DIR, "ml", "geoai_damrey2017_spatial_dataset.csv.gz"))
    FEATURES = ["elevation_m", "slope_deg", "river_distance_m", "hand_relative_m"]

    # 1. Univariate continuous score PR-AUC & ROC-AUC on Val (North) and Test (South)
    univariate_scores = {}
    for split_name in ["val", "test"]:
        sub = df[df["split"] == split_name]
        y = sub["flooded"].values
        univariate_scores[split_name] = {
            "n": int(len(sub)),
            "pos": int(y.sum()),
            "pos_rate_pct": round(float(y.mean() * 100.0), 2),
            "neg_elevation_pr_auc": round(float(average_precision_score(y, -sub["elevation_m"].values)), 4),
            "neg_elevation_roc_auc": round(float(roc_auc_score(y, -sub["elevation_m"].values)), 4),
            "neg_hand_pr_auc": round(float(average_precision_score(y, -sub["hand_relative_m"].values)), 4),
            "neg_hand_roc_auc": round(float(roc_auc_score(y, -sub["hand_relative_m"].values)), 4),
            "neg_river_dist_pr_auc": round(float(average_precision_score(y, -sub["river_distance_m"].values)), 4),
            "neg_slope_pr_auc": round(float(average_precision_score(y, -sub["slope_deg"].values)), 4),
        }

    # 2. 3-Fold Leave-One-Region-Out (LORO) Spatial Cross-Validation
    zones = ["central_song_cai", "north_song_dinh", "south_phan_rang"]
    loro_folds = []
    for test_zone in zones:
        train_sub = df[df["basin_zone"] != test_zone]
        test_sub = df[df["basin_zone"] == test_zone]

        X_tr, y_tr = train_sub[FEATURES].values, train_sub["flooded"].values
        X_te, y_te = test_sub[FEATURES].values, test_sub["flooded"].values

        # Train RF with the exact selected hyperparameters from main experiment
        rf = RandomForestClassifier(
            n_estimators=60, max_depth=10, min_samples_leaf=10,
            max_features=0.75, class_weight=None, random_state=42, n_jobs=-1
        )
        rf.fit(X_tr, y_tr)
        rf_p_tr = rf.predict_proba(X_tr)[:, 1]
        rf_p_te = rf.predict_proba(X_te)[:, 1]

        # Tune threshold on combined train regions (or use 0.55)
        best_th, best_tr_f1 = 0.5, -1.0
        for th in np.round(np.linspace(0.10, 0.80, 15), 2):
            f1 = f1_score(y_tr, (rf_p_tr >= th).astype(int), zero_division=0)
            if f1 > best_tr_f1:
                best_tr_f1, best_th = f1, float(th)

        # Also evaluate Logistic Regression
        lr = make_pipeline(StandardScaler(), LogisticRegression(C=10.0, max_iter=1000, random_state=42))
        lr.fit(X_tr, y_tr)
        lr_p_tr = lr.predict_proba(X_tr)[:, 1]
        lr_p_te = lr.predict_proba(X_te)[:, 1]
        best_lr_th, best_lr_f1 = 0.2, -1.0
        for th in np.round(np.linspace(0.10, 0.80, 15), 2):
            f1 = f1_score(y_tr, (lr_p_tr >= th).astype(int), zero_division=0)
            if f1 > best_lr_f1:
                best_lr_f1, best_lr_th = f1, float(th)

        # Tune simple elevation threshold on train_sub!
        best_elev_t, best_elev_f1 = 5.0, -1.0
        for et in np.arange(1.0, 15.5, 0.5):
            f1 = f1_score(y_tr, (train_sub["elevation_m"].values <= et).astype(int), zero_division=0)
            if f1 > best_elev_f1:
                best_elev_f1, best_elev_t = f1, float(et)

        elev_pred_te = (test_sub["elevation_m"].values <= best_elev_t).astype(int)
        rf_pred_te = (rf_p_te >= best_th).astype(int)
        rf_pred_055 = (rf_p_te >= 0.55).astype(int)
        lr_pred_te = (lr_p_te >= best_lr_th).astype(int)

        loro_folds.append({
            "held_out_zone": test_zone,
            "test_total": int(len(test_sub)),
            "test_pos": int(y_te.sum()),
            "test_pos_rate_pct": round(float(y_te.mean() * 100.0), 2),
            "elev_rule": {
                "tuned_threshold_m": best_elev_t,
                "precision": round(float(precision_score(y_te, elev_pred_te, zero_division=0)), 4),
                "recall": round(float(recall_score(y_te, elev_pred_te, zero_division=0)), 4),
                "f1": round(float(f1_score(y_te, elev_pred_te, zero_division=0)), 4),
                "pr_auc": round(float(average_precision_score(y_te, -test_sub["elevation_m"].values)), 4),
            },
            "hand_proxy": {
                "pr_auc": round(float(average_precision_score(y_te, -test_sub["hand_relative_m"].values)), 4),
            },
            "logistic_regression": {
                "tuned_threshold": best_lr_th,
                "precision": round(float(precision_score(y_te, lr_pred_te, zero_division=0)), 4),
                "recall": round(float(recall_score(y_te, lr_pred_te, zero_division=0)), 4),
                "f1": round(float(f1_score(y_te, lr_pred_te, zero_division=0)), 4),
                "pr_auc": round(float(average_precision_score(y_te, lr_p_te)), 4),
            },
            "random_forest_tuned": {
                "tuned_threshold": best_th,
                "precision": round(float(precision_score(y_te, rf_pred_te, zero_division=0)), 4),
                "recall": round(float(recall_score(y_te, rf_pred_te, zero_division=0)), 4),
                "f1": round(float(f1_score(y_te, rf_pred_te, zero_division=0)), 4),
                "pr_auc": round(float(average_precision_score(y_te, rf_p_te)), 4),
                "roc_auc": round(float(roc_auc_score(y_te, rf_p_te)), 4),
            },
            "random_forest_th055": {
                "f1": round(float(f1_score(y_te, rf_pred_055, zero_division=0)), 4),
                "precision": round(float(precision_score(y_te, rf_pred_055, zero_division=0)), 4),
                "recall": round(float(recall_score(y_te, rf_pred_055, zero_division=0)), 4),
            },
        })

    # 3. Spatial Block Bootstrap on the original Test set (South) using 0.03 deg (~3.3 km) blocks
    train_orig = df[df["split"] == "train"]
    test_orig = df[df["split"] == "test"].copy()
    rf_orig = RandomForestClassifier(
        n_estimators=60, max_depth=10, min_samples_leaf=10,
        max_features=0.75, class_weight=None, random_state=42, n_jobs=-1
    )
    rf_orig.fit(train_orig[FEATURES].values, train_orig["flooded"].values)
    p_test_orig = rf_orig.predict_proba(test_orig[FEATURES].values)[:, 1]
    y_test_orig = test_orig["flooded"].values

    block_size = 0.03
    bx = np.floor(test_orig["lon"].values / block_size).astype(int)
    by = np.floor(test_orig["lat"].values / block_size).astype(int)
    block_ids = bx * 10000 + by
    unique_blocks = np.unique(block_ids)
    block_indices = [np.where(block_ids == bid)[0] for bid in unique_blocks]

    rng = np.random.default_rng(42)
    f1_boots, pr_boots = [], []
    for _ in range(1000):
        sampled = rng.integers(0, len(block_indices), size=len(block_indices))
        idx = np.concatenate([block_indices[i] for i in sampled])
        yt = y_test_orig[idx]
        yp = p_test_orig[idx]
        if yt.sum() == 0:
            continue
        f1_boots.append(f1_score(yt, (yp >= 0.55).astype(int), zero_division=0))
        pr_boots.append(average_precision_score(yt, yp))

    spatial_block_boot = {
        "block_size_deg": block_size,
        "num_blocks": int(len(unique_blocks)),
        "valid_resamples": int(len(f1_boots)),
        "rf_f1_mean": round(float(np.mean(f1_boots)), 4),
        "rf_f1_ci95": [round(float(np.percentile(f1_boots, 2.5)), 4), round(float(np.percentile(f1_boots, 97.5)), 4)],
        "rf_pr_auc_mean": round(float(np.mean(pr_boots)), 4),
        "rf_pr_auc_ci95": [round(float(np.percentile(pr_boots, 2.5)), 4), round(float(np.percentile(pr_boots, 97.5)), 4)],
    }

    return {
        "univariate_scores": univariate_scores,
        "loro_cv_folds": loro_folds,
        "spatial_block_bootstrap_south": spatial_block_boot,
    }


def summarize_1d_ml_report():
    path = os.path.join(ROOT_DIR, "ai_flood_forecast", "models", "all_stations_evaluation_report.json")
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    by_h = {}
    for st_id, st_obj in data.items():
        for row in st_obj.get("reports", []):
            h = row["horizon"]
            by_h.setdefault(h, {"nse": [], "rmse": [], "mae": []})
            by_h[h]["nse"].append(row["NSE"])
            by_h[h]["rmse"].append(row["RMSE_m"])
            by_h[h]["mae"].append(row["MAE_m"])
    summary = {}
    for h, vals in by_h.items():
        summary[h] = {
            "stations": len(vals["nse"]),
            "nse_mean": round(float(np.mean(vals["nse"])), 3),
            "nse_min": round(float(np.min(vals["nse"])), 3),
            "nse_max": round(float(np.max(vals["nse"])), 3),
            "rmse_mean_m": round(float(np.mean(vals["rmse"])), 3),
            "mae_mean_m": round(float(np.mean(vals["mae"])), 3),
        }
    return summary


def audit_station_outliers():
    with open(os.path.join(ROOT_DIR, "reports", "priority_validation_results.json"), "r", encoding="utf-8") as f:
        pv = json.load(f)
    outliers = pv["elevation_comparison"]["station_elev_outliers_gt_15m"]
    by_cat = {}
    for o in outliers:
        c = o["category"]
        by_cat.setdefault(c, []).append(o)
    return {
        "total_outliers_gt_15m": len(outliers),
        "counts_by_category": {k: len(v) for k, v in by_cat.items()},
        "outliers": outliers,
    }


def main():
    print("Running extended validation...")
    res = {
        "downsampling_and_grid": analyze_downsampling(),
        "spatial_baselines_92m": analyze_spatial_baselines(),
        "ml_fair_and_loro": analyze_ml_fair_and_loro(),
        "ml_1d_synthetic_summary": summarize_1d_ml_report(),
        "station_outlier_audit": audit_station_outliers(),
    }
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=2)
    print(f"Saved extended validation results -> {OUT_JSON}")

    print("\n--- GRID & DOWNSAMPLING ---")
    print(json.dumps(res["downsampling_and_grid"], indent=2, ensure_ascii=False))
    print("\n--- RP50 CLIPPED FAIR BASELINES ---")
    for k, v in res["spatial_baselines_92m"]["rp50_clipped_fair"].items():
        print(f"  {k:26s}: area={v['pred_area_km2']:6.2f} km2 | IoU={v['iou_pct']:5.2f}% | P={v['precision_pct']:5.2f}% | R={v['recall_pct']:5.2f}%")
    print("\n--- PER-POLYGON IoU ---")
    for p in res["spatial_baselines_92m"]["per_polygon"]:
        print(f"  {p['sar_id']}: RP50={p['rp50_unfiltered_vs_win_sar']['iou_pct']}% | RP50+HAND20={p['rp50_hand20_vs_win_sar']['iou_pct']}% | RP50+HAND5={p['rp50_hand5_vs_win_sar']['iou_pct']}% | Bathtub7={p['bathtub7_vs_win_sar']['iou_pct']}%")
    print("\n--- ML UNIVARIATE & LORO CV ---")
    print("Univariate:", json.dumps(res["ml_fair_and_loro"]["univariate_scores"], indent=2))
    print("Spatial Block Bootstrap:", json.dumps(res["ml_fair_and_loro"]["spatial_block_bootstrap_south"], indent=2))
    for f in res["ml_fair_and_loro"]["loro_cv_folds"]:
        print(f"  Fold {f['held_out_zone']}: ElevRule(th={f['elev_rule']['tuned_threshold_m']}m) F1={f['elev_rule']['f1']} PR-AUC={f['elev_rule']['pr_auc']} | HAND PR-AUC={f['hand_proxy']['pr_auc']} | RF F1={f['random_forest_tuned']['f1']} PR-AUC={f['random_forest_tuned']['pr_auc']}")
    print("\n--- 1D ML SUMMARY ---")
    print(json.dumps(res["ml_1d_synthetic_summary"], indent=2))


if __name__ == "__main__":
    main()
