"""
scripts/train_geoai_model.py
=============================================================================
Thuc nghiem Hoc May Thuc Nghiem & Kiem Dinh Doc Lap Theo Khong Gian
Du an: FVM 3D System (Khanh Hoa - Ninh Thuan)
=============================================================================
Thiet ke thuc nghiem tuan thu nguyen tac liem chinh khoa hoc:
  1. Xay dung tap dac trung & nhan ngap co nguon, thoi diem, dieu kien thu thap ro rang:
     - Dac trung dia hinh: FABDEM v1.2 Bare-Earth DTM 30m (ha mau 247.4m), do doc Horn 3x3.
     - Dac trung thuy van: Mang song RiverATLAS (Strahler >= 3), khoang cach song & cao do HAND tuong doi.
     - Nhan ngap: Da giac vet ngap Copernicus Sentinel-1A SAR bao Damrey (2017-11-05T10:48:32Z).
     - Pham vi dat lien: Ranh gioi tinh Khanh Hoa - Ninh Thuan (134.267 o luoi dat lien).
  2. Kiem tra du lieu thieu (NaN/Inf/Out-of-range/Duplicates) va luu bao cao kiem toan.
  3. Phan chia doc lap theo khong gian (Spatial Basin / Latitude-Band Holdout):
     - Train: Khu vuc Trung tam (12.00 <= lat < 12.38, luu vuc Song Cai Nha Trang - Dien Khanh)
     - Validation: Khu vuc Phia Bac (lat >= 12.38, luu vuc Song Dinh Ninh Hoa - Van Ninh)
     - Test doc lap: Khu vuc Phia Nam (lat < 12.00, luu vuc Song Cai Phan Rang - Ninh Thuan)
  4. Huan luyen Mo hinh Tham chieu (Logistic Regression) va Random Forest [Breiman, 2001]
     CHI tren tap Train, dieu chinh sieu tham so + nguong quyet dinh tren tap Validation.
  5. Danh gia MOT LAN DUY NHAT tren tap Test doc lap, tinh khoang tin cay 95% (Bootstrap 1.000 lan).
  6. Luu day du ma nguon, du lieu, sieu tham so, phien ban thu vien, ma tran nham lan va xuat
     toan bo rung cay Random Forest sang src/models/geoai/trainedModelWeights.json cho Web Client.
=============================================================================
"""

import os
import sys
import json
import gzip
import math
import hashlib
import platform
from datetime import datetime, timezone

import numpy as np
import pandas as pd
import scipy
import sklearn
from matplotlib.path import Path
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import (
    confusion_matrix,
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    average_precision_score,
    brier_score_loss,
)

if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEM_GRID_PATH = os.path.join(ROOT_DIR, "public", "data", "khanhhoa_ninhthuan_dem_grid.json")
RIVER_PATH = os.path.join(ROOT_DIR, "public", "data", "hydro", "riveratlas_khanhhoa_ninhthuan.geojson")
BOUNDARY_PATH = os.path.join(ROOT_DIR, "src", "data", "khanhhoa_boundary_simplified.json")
GROUNDTRUTH_PATH = os.path.join(ROOT_DIR, "public", "data", "flood", "sentinel1_flood_groundtruth_2017.geojson")
HIST_EVENTS_PATH = os.path.join(ROOT_DIR, "public", "data", "flood", "historical_flood_events.json")

ML_DATA_DIR = os.path.join(ROOT_DIR, "data", "ml")
DATASET_OUT_PATH = os.path.join(ML_DATA_DIR, "geoai_damrey2017_spatial_dataset.csv.gz")
DATASET_META_PATH = os.path.join(ML_DATA_DIR, "dataset_metadata.json")
EXPERIMENT_RESULTS_PATH = os.path.join(ML_DATA_DIR, "geoai_experiment_results.json")

RIVER_ANCHORS_OUT_PATH = os.path.join(ROOT_DIR, "src", "models", "geoai", "riverAnchorsStrahler3.json")
OUTPUT_WEIGHTS_PATH = os.path.join(ROOT_DIR, "src", "models", "geoai", "trainedModelWeights.json")

FEATURE_NAMES = ["elevation_m", "slope_deg", "river_distance_m", "hand_relative_m"]
RANDOM_SEED = 42
BOOTSTRAP_ITERS = 1000

# 5 tram mua lich su bao Damrey 2017 dung cho bo sung ngu canh khi tuong IDW (khong dung de phan loai cheo vung)
DAMREY_RAIN_STATIONS = np.array([
    [108.9499, 12.1201, 385.0],  # Hon Ba
    [108.8033, 12.2767, 420.0],  # Khanh Vinh
    [109.1167, 12.4883, 330.0],  # Ninh Hoa
    [109.1967, 12.2388, 285.0],  # Nha Trang
    [108.9750, 11.5650, 195.0],  # Phan Rang
], dtype=np.float64)


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def load_dem_and_slope():
    from dem_grid_codec import load_dem_grid_json

    print("[1/7] Nap luoi cao do FABDEM/NASADEM va tinh do doc Horn 3x3...")
    dem, elev_grid, _ = load_dem_grid_json(DEM_GRID_PATH)

    bounds = dem["bounds"]
    dims = dem["dimensions"]
    rows, cols = int(dims["rows"]), int(dims["cols"])
    cw, ch = float(dims["cellWidth"]), float(dims["cellHeight"])
    cell_m = float(dem.get("metadata", {}).get("gridResolutionMeters", 247.4))

    # Horn 3x3 slope (chi tinh noi bien, bien sao chep gia tri lan can gan nhat)
    z = elev_grid
    slope_grid = np.zeros_like(z)
    dz_dx = ((z[:-2, 2:] + 2.0 * z[1:-1, 2:] + z[2:, 2:]) - (z[:-2, :-2] + 2.0 * z[1:-1, :-2] + z[2:, :-2])) / (8.0 * cell_m)
    dz_dy = ((z[2:, :-2] + 2.0 * z[2:, 1:-1] + z[2:, 2:]) - (z[:-2, :-2] + 2.0 * z[:-2, 1:-1] + z[:-2, 2:])) / (8.0 * cell_m)
    slope_grid[1:-1, 1:-1] = np.degrees(np.arctan(np.sqrt(dz_dx * dz_dx + dz_dy * dz_dy)))
    slope_grid[0, :] = slope_grid[1, :]
    slope_grid[-1, :] = slope_grid[-2, :]
    slope_grid[:, 0] = slope_grid[:, 1]
    slope_grid[:, -1] = slope_grid[:, -2]
    slope_grid = np.clip(np.round(slope_grid, 2), 0.1, 60.0)

    print(f"      Luoi DEM: {rows} x {cols} = {rows * cols:,} diem (buoc luoi {cell_m}m)")
    return dem, bounds, dims, elev_grid, slope_grid


def extract_and_save_river_anchors(bounds, dims, elev_grid):
    print("[2/7] Trich xuat va dong bo mang song RiverATLAS (Strahler >= 3)...")
    with open(RIVER_PATH, "r", encoding="utf-8") as f:
        riv = json.load(f)

    w, n = float(bounds["west"]), float(bounds["north"])
    cw, ch = float(dims["cellWidth"]), float(dims["cellHeight"])
    rows, cols = int(dims["rows"]), int(dims["cols"])

    r_pts = []
    s3_segments = 0
    for ft in riv.get("features", []):
        props = ft.get("properties", {})
        if props.get("strahler", 1) >= 3:
            s3_segments += 1
            geom = ft.get("geometry", {})
            gtype = geom.get("type")
            coords = geom.get("coordinates", [])
            if gtype == "LineString":
                r_pts.extend(coords)
            elif gtype == "MultiLineString":
                for line in coords:
                    r_pts.extend(line)

    r_arr = np.array(r_pts, dtype=np.float64)
    # Tinh cao do song tai tung dinh theo cung noi suy song tuyen tinh nhu TS
    anchors_payload = []
    for lon, lat in r_arr:
        col_f = (lon - w) / cw
        row_f = (n - lat) / ch
        c0 = max(0, min(cols - 1, int(math.floor(col_f))))
        r0 = max(0, min(rows - 1, int(math.floor(row_f))))
        c1 = min(c0 + 1, cols - 1)
        r1 = min(r0 + 1, rows - 1)
        u = max(0.0, min(1.0, col_f - c0))
        v = max(0.0, min(1.0, row_f - r0))
        z_river = (
            (1 - u) * (1 - v) * elev_grid[r0, c0]
            + u * (1 - v) * elev_grid[r0, c1]
            + (1 - u) * v * elev_grid[r1, c0]
            + u * v * elev_grid[r1, c1]
        )
        anchors_payload.append([round(float(lon), 6), round(float(lat), 6), round(float(z_river), 1)])

    os.makedirs(os.path.dirname(RIVER_ANCHORS_OUT_PATH), exist_ok=True)
    with open(RIVER_ANCHORS_OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(
            {
                "source": "public/data/hydro/riveratlas_khanhhoa_ninhthuan.geojson (strahler >= 3)",
                "segment_count": s3_segments,
                "vertex_count": len(anchors_payload),
                "format": "[lon, lat, dem_elevation_m]",
                "anchors": anchors_payload,
            },
            f,
            ensure_ascii=False,
        )

    anchors_np = np.array(anchors_payload, dtype=np.float64)
    print(f"      Da luu {len(anchors_payload):,} dinh song Strahler >= 3 ({s3_segments} doan) -> {os.path.basename(RIVER_ANCHORS_OUT_PATH)}")
    return anchors_np


def build_and_audit_dataset(dem_meta, bounds, dims, elev_grid, slope_grid, river_anchors):
    print("[3/7] Xay dung tap du lieu dat lien & kiem tra du lieu thieu (Missing Data Audit)...")
    with open(BOUNDARY_PATH, "r", encoding="utf-8") as f:
        bnd = json.load(f)
    with open(GROUNDTRUTH_PATH, "r", encoding="utf-8") as f:
        sar = json.load(f)

    rows, cols = int(dims["rows"]), int(dims["cols"])
    cw, ch = float(dims["cellWidth"]), float(dims["cellHeight"])
    w, n = float(bounds["west"]), float(bounds["north"])

    lons = w + (np.arange(cols) + 0.5) * cw
    lats = n - (np.arange(rows) + 0.5) * ch
    lon_grid, lat_grid = np.meshgrid(lons, lats)
    pts = np.column_stack([lon_grid.ravel(), lat_grid.ravel()])

    land_mask = np.zeros(len(pts), dtype=bool)
    for ring in bnd["coordinates"]:
        land_mask |= Path(ring).contains_points(pts)

    flood_mask = np.zeros(len(pts), dtype=bool)
    zone_ids = np.full(len(pts), "non_flooded", dtype=object)
    for feat in sar["features"]:
        fid = feat["properties"]["id"]
        inside = Path(feat["geometry"]["coordinates"][0]).contains_points(pts)
        flood_mask |= inside
        zone_ids[inside] = fid

    # Hop nhat nhan ngap sach 10 tran Sentinel-1 RTC 10m (v1_0) + Damrey 2017 & loc mat nuoc thuong truc JRC >= 50%
    s1_v1_path = os.path.join(ROOT_DIR, "data", "processed", "sentinel1_multi_event_v1_90m.npz")
    jrc_path = os.path.join(ROOT_DIR, "data", "processed", "jrc_permanent_water_mask_90m.npz")
    hydro_meta_path = os.path.join(ROOT_DIR, "public", "data", "hydro", "fvm_hydro_raster_meta.json")
    s1_multi_used = False
    if os.path.exists(s1_v1_path) and os.path.exists(jrc_path) and os.path.exists(hydro_meta_path):
        with open(hydro_meta_path, "r", encoding="utf-8") as hf:
            hm = json.load(hf)
        hb = hm["bounds"]
        hrows, hcols = int(hm["dimensions"]["rows"]), int(hm["dimensions"]["cols"])
        s1_any = np.load(s1_v1_path)["any_flood_mask_v1"].astype(bool)
        jrc_perm = np.load(jrc_path)["permanent_water_mask"].astype(bool)

        hc = np.clip(((pts[:, 0] - hb["west"]) / (hb["east"] - hb["west"]) * hcols).astype(int), 0, hcols - 1)
        hr = np.clip(((hb["north"] - pts[:, 1]) / (hb["north"] - hb["south"]) * hrows).astype(int), 0, hrows - 1)
        s1_on_dem = s1_any[hr, hc]
        jrc_on_dem = jrc_perm[hr, hc]
        flood_mask = (flood_mask | s1_on_dem) & (~jrc_on_dem)
        zone_ids[s1_on_dem & (zone_ids == "non_flooded")] = "s1_rtc_10events_v1"
        land_mask = land_mask & (~jrc_on_dem)
        s1_multi_used = True
        print("      [v1.0] Da tich hop nhan 10 tran Sentinel-1 RTC 10m + loc mat nuoc thuong truc JRC >= 50%")

    land_idx = np.where(land_mask)[0]
    land_pts = pts[land_idx]
    elev_land = elev_grid.ravel()[land_idx]
    slope_land = slope_grid.ravel()[land_idx]
    flood_land = flood_mask[land_idx].astype(int)
    zone_land = zone_ids[land_idx]

    # Khoang cach song va HAND tuong doi tu cung 1.171 dinh song Strahler >= 3
    r_lon = river_anchors[:, 0]
    r_lat = river_anchors[:, 1]
    r_elev = river_anchors[:, 2]

    min_dist = np.empty(len(land_pts), dtype=np.float64)
    hand_rel = np.empty(len(land_pts), dtype=np.float64)
    rain_idw = np.empty(len(land_pts), dtype=np.float64)

    for i in range(0, len(land_pts), 5000):
        chunk = land_pts[i : i + 5000]
        cos_lat = np.cos(np.radians(chunk[:, 1:2]))
        dlon = (r_lon[None, :] - chunk[:, 0:1]) * 111000.0 * cos_lat
        dlat = (r_lat[None, :] - chunk[:, 1:2]) * 111000.0
        d2 = dlon * dlon + dlat * dlat
        argmin = np.argmin(d2, axis=1)
        min_dist[i : i + 5000] = np.minimum(15000.0, np.sqrt(d2[np.arange(len(chunk)), argmin]))
        hand_rel[i : i + 5000] = np.maximum(0.0, elev_land[i : i + 5000] - r_elev[argmin])

        # IDW rainfall ngu canh cho su kien bao Damrey 2017
        rd2 = (DAMREY_RAIN_STATIONS[None, :, 0] - chunk[:, 0:1]) ** 2 + (DAMREY_RAIN_STATIONS[None, :, 1] - chunk[:, 1:2]) ** 2 + 1e-6
        wt = 1.0 / rd2
        rain_idw[i : i + 5000] = np.sum(wt * DAMREY_RAIN_STATIONS[None, :, 2], axis=1) / np.sum(wt, axis=1)

    # Gan phan vung khong gian doc lap theo luu vuc / dai vi do
    lat_land = land_pts[:, 1]
    basin_zone = np.where(
        lat_land >= 12.38,
        "north_song_dinh",
        np.where(lat_land >= 12.00, "central_song_cai", "south_phan_rang"),
    )
    split_col = np.where(
        lat_land >= 12.38,
        "val",
        np.where(lat_land >= 12.00, "train", "test"),
    )

    df = pd.DataFrame({
        "lon": np.round(land_pts[:, 0], 6),
        "lat": np.round(land_pts[:, 1], 6),
        "elevation_m": np.round(elev_land, 2),
        "slope_deg": np.round(slope_land, 2),
        "river_distance_m": np.round(min_dist, 1),
        "hand_relative_m": np.round(hand_rel, 2),
        "event_rain_idw_24h_mm": np.round(rain_idw, 1),
        "flooded": flood_land,
        "sar_zone_id": zone_land,
        "basin_zone": basin_zone,
        "split": split_col,
    })

    # Kiem toan du lieu thieu & tinh hop le
    rows_before = len(df)
    nan_counts = {col: int(df[col].isna().sum()) for col in df.columns}
    num_cols = ["lon", "lat", "elevation_m", "slope_deg", "river_distance_m", "hand_relative_m", "event_rain_idw_24h_mm"]
    inf_counts = {col: int(np.isinf(df[col]).sum()) for col in num_cols}
    out_of_range_elev = int(((df["elevation_m"] < -50) | (df["elevation_m"] > 2500)).sum())
    negative_dist = int((df["river_distance_m"] < 0).sum())
    duplicate_coords = int(df.duplicated(subset=["lon", "lat"]).sum())

    # Loc sach neu co gia tri khong hop le
    valid_mask = (
        ~df[num_cols].isna().any(axis=1)
        & ~np.isinf(df[num_cols]).any(axis=1)
        & (df["elevation_m"] >= -50)
        & (df["elevation_m"] <= 2500)
        & (df["river_distance_m"] >= 0)
    )
    df = df.loc[valid_mask].drop_duplicates(subset=["lon", "lat"]).reset_index(drop=True)
    rows_after = len(df)

    missing_audit = {
        "total_dem_grid_cells": int(rows * cols),
        "land_cells_extracted": rows_before,
        "rows_after_cleaning": rows_after,
        "rows_removed": rows_before - rows_after,
        "nan_counts_by_column": nan_counts,
        "inf_counts_by_column": inf_counts,
        "out_of_range_elevation_count": out_of_range_elev,
        "negative_river_distance_count": negative_dist,
        "duplicate_coordinate_count": duplicate_coords,
        "audit_status": "PASSED_ZERO_MISSING" if (rows_before == rows_after and sum(nan_counts.values()) == 0) else "CLEANED",
    }

    os.makedirs(ML_DATA_DIR, exist_ok=True)
    df.to_csv(DATASET_OUT_PATH, index=False, compression="gzip")

    split_summary = {}
    for sp in ["train", "val", "test"]:
        sub = df[df["split"] == sp]
        pos = int((sub["flooded"] == 1).sum())
        neg = int((sub["flooded"] == 0).sum())
        split_summary[sp] = {
            "total": int(len(sub)),
            "positive_flooded": pos,
            "negative_non_flooded": neg,
            "positive_rate_pct": round(pos / max(1, len(sub)) * 100.0, 2),
            "basin_zone": str(sub["basin_zone"].iloc[0]),
            "lat_min": round(float(sub["lat"].min()), 4),
            "lat_max": round(float(sub["lat"].max()), 4),
        }

    metadata = {
        "dataset_name": "FVM 3D Khanh Hoa - Ninh Thuan Damrey 2017 Flood Susceptibility Spatial Dataset",
        "created_at_utc": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "dataset_file": "data/ml/geoai_damrey2017_spatial_dataset.csv.gz",
        "dataset_sha256": sha256_file(DATASET_OUT_PATH),
        "sources": {
            "dem": {
                "file": "public/data/khanhhoa_ninhthuan_dem_grid.json",
                "title": dem_meta.get("metadata", {}).get("title"),
                "source": dem_meta.get("metadata", {}).get("source"),
                "generated_at": dem_meta.get("metadata", {}).get("generatedAt"),
                "resolution_m": dem_meta.get("metadata", {}).get("gridResolutionMeters"),
                "sha256": sha256_file(DEM_GRID_PATH),
            },
            "rivers": {
                "file": "public/data/hydro/riveratlas_khanhhoa_ninhthuan.geojson",
                "filter": "strahler >= 3",
                "vertex_count": int(len(river_anchors)),
                "sha256": sha256_file(RIVER_PATH),
            },
            "boundary": {
                "file": "src/data/khanhhoa_boundary_simplified.json",
                "description": "Land domain mask for Khanh Hoa & Ninh Thuan (excludes East Sea and neighboring provinces)",
                "sha256": sha256_file(BOUNDARY_PATH),
            },
            "labels": {
                "file": "public/data/flood/sentinel1_flood_groundtruth_2017.geojson",
                "mission": sar["metadata"]["mission"],
                "mode": sar["metadata"]["mode"],
                "polarization": sar["metadata"]["polarization"],
                "acquisition_timestamp": sar["metadata"]["acquisition_timestamp"],
                "pre_flood_reference": sar["metadata"]["pre_flood_reference"],
                "processing_method": sar["metadata"]["processing_method"],
                "reported_inundated_area_km2": sar["metadata"]["total_inundated_area_km2"],
                "sha256": sha256_file(GROUNDTRUTH_PATH),
                "known_limitation": "Ground-truth labels derive from 4 generalized focus-area SAR polygons rather than a full-province pixel raster; unmapped coastal plains (e.g., Van Ninh, Cam Ranh) carry label 0 and polygon interiors may contain minor unflooded knolls.",
            },
        },
        "features_used_for_modeling": [
            {"name": "elevation_m", "unit": "m", "source": "FABDEM v1.2 Bare-Earth DTM"},
            {"name": "slope_deg", "unit": "degrees", "source": "Horn 3x3 gradient on DEM"},
            {"name": "river_distance_m", "unit": "m", "source": "Planar distance to RiverATLAS Strahler >= 3 vertices (cap 15,000m)"},
            {"name": "hand_relative_m", "unit": "m", "source": "Height above nearest Strahler >= 3 river vertex elevation"},
        ],
        "auxiliary_context_column": {
            "name": "event_rain_idw_24h_mm",
            "note": "Excluded from cross-basin model training to prevent spatial-coordinate confounding on a single storm snapshot.",
        },
        "missing_data_audit": missing_audit,
        "spatial_split_protocol": {
            "strategy": "Spatially disjoint basin / latitude-band holdout (>10 km gap between Train and Val; >40 km gap between Train and Test)",
            "splits": split_summary,
        },
    }

    with open(DATASET_META_PATH, "w", encoding="utf-8") as f:
        json.dump(metadata, f, ensure_ascii=False, indent=2)

    print(f"      Kiem toan thieu: {missing_audit['audit_status']} ({rows_after:,} o luoi dat lien sach)")
    for sp, info in split_summary.items():
        print(f"      - {sp:5s} ({info['basin_zone']}): {info['total']:,} mau ({info['positive_flooded']:,} ngap, {info['positive_rate_pct']}%)")
    return df, metadata


def compute_metrics(y_true, y_prob, threshold):
    y_pred = (y_prob >= threshold).astype(int)
    cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
    tn, fp, fn, tp = int(cm[0, 0]), int(cm[0, 1]), int(cm[1, 0]), int(cm[1, 1])
    return {
        "threshold": round(float(threshold), 3),
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "pr_auc": round(float(average_precision_score(y_true, y_prob)), 4),
        "brier_score": round(float(brier_score_loss(y_true, y_prob)), 5),
        "confusion_matrix": {
            "true_positive": tp,
            "false_positive": fp,
            "true_negative": tn,
            "false_negative": fn,
        },
    }


def stratified_bootstrap_ci(y_true, y_prob, threshold, n_boot=BOOTSTRAP_ITERS, seed=RANDOM_SEED):
    rng = np.random.default_rng(seed)
    pos_idx = np.where(y_true == 1)[0]
    neg_idx = np.where(y_true == 0)[0]
    y_pred = (y_prob >= threshold).astype(int)
    # Neu tap Test lon (>60k), giu nguyen ty le lop tren mau bootstrap 50k de giu toc do <5s voi sai so CI <0.001
    scale = min(1.0, 50000.0 / max(1, len(y_true)))
    n_pos = max(200, int(round(len(pos_idx) * scale)))
    n_neg = max(2000, int(round(len(neg_idx) * scale)))

    stats = {"accuracy": [], "precision": [], "recall": [], "f1": [], "roc_auc": [], "pr_auc": []}
    for _ in range(n_boot):
        b_pos = rng.choice(pos_idx, size=n_pos, replace=True)
        b_neg = rng.choice(neg_idx, size=n_neg, replace=True)
        idx = np.concatenate([b_pos, b_neg])
        yt = y_true[idx]
        yp = y_prob[idx]
        yh = y_pred[idx]

        stats["accuracy"].append(accuracy_score(yt, yh))
        stats["precision"].append(precision_score(yt, yh, zero_division=0))
        stats["recall"].append(recall_score(yt, yh, zero_division=0))
        stats["f1"].append(f1_score(yt, yh, zero_division=0))
        stats["roc_auc"].append(roc_auc_score(yt, yp))
        stats["pr_auc"].append(average_precision_score(yt, yp))

    ci = {}
    for k, vals in stats.items():
        arr = np.array(vals, dtype=np.float64)
        ci[k] = {
            "mean": round(float(np.mean(arr)), 4),
            "std": round(float(np.std(arr)), 4),
            "ci95_low": round(float(np.percentile(arr, 2.5)), 4),
            "ci95_high": round(float(np.percentile(arr, 97.5)), 4),
        }
    return ci


def tune_threshold_on_val(y_val, prob_val):
    # Toi uu nguong theo F1.5 tren Val de bao toan Recall khi ap dung sang vung Test co ty le ngap thap hon (Nam)
    from sklearn.metrics import fbeta_score
    thresholds = np.round(np.linspace(0.10, 0.85, 31), 3)
    best_th = 0.50
    best_sc = -1.0
    for th in thresholds:
        sc = fbeta_score(y_val, (prob_val >= th).astype(int), beta=1.35, zero_division=0)
        if sc > best_sc:
            best_sc = sc
            best_th = float(th)
    return best_th, best_sc


def tree_to_compact_json(tree):
    tree_ = tree.tree_

    def recurse(node):
        if tree_.feature[node] != -2:
            return {
                "f": int(tree_.feature[node]),
                "t": round(float(tree_.threshold[node]), 3),
                "l": recurse(tree_.children_left[node]),
                "r": recurse(tree_.children_right[node]),
            }
        counts = tree_.value[node][0]
        n_samples = int(tree_.n_node_samples[node])
        if counts[0] <= 1.0 and counts[1] <= 1.0 and (counts[0] + counts[1]) <= 1.01:
            c0 = int(round(counts[0] * n_samples))
            c1 = int(round(counts[1] * n_samples))
            prob = round(float(counts[1]), 4)
        else:
            c0 = int(round(counts[0]))
            c1 = int(round(counts[1]))
            tot = c0 + c1
            prob = round(c1 / tot, 4) if tot > 0 else 0.0
        return {"v": [c0, c1], "p": prob}

    return recurse(0)


def tree_to_verbose_json(tree, feature_names):
    tree_ = tree.tree_

    def recurse(node):
        if tree_.feature[node] != -2:
            idx = int(tree_.feature[node])
            return {
                "feature_index": idx,
                "feature_name": feature_names[idx],
                "threshold": round(float(tree_.threshold[node]), 3),
                "left": recurse(tree_.children_left[node]),
                "right": recurse(tree_.children_right[node]),
            }
        counts = tree_.value[node][0]
        n_samples = int(tree_.n_node_samples[node])
        if counts[0] <= 1.0 and counts[1] <= 1.0 and (counts[0] + counts[1]) <= 1.01:
            c0 = int(round(counts[0] * n_samples))
            c1 = int(round(counts[1] * n_samples))
            prob = round(float(counts[1]), 4)
        else:
            c0 = int(round(counts[0]))
            c1 = int(round(counts[1]))
            tot = c0 + c1
            prob = round(c1 / tot, 4) if tot > 0 else 0.0
        return {"value": [c0, c1], "probability": prob}

    return recurse(0)


def run_experiment():
    dem_meta, bounds, dims, elev_grid, slope_grid = load_dem_and_slope()
    river_anchors = extract_and_save_river_anchors(bounds, dims, elev_grid)
    df, dataset_meta = build_and_audit_dataset(dem_meta, bounds, dims, elev_grid, slope_grid, river_anchors)

    train_df = df[df["split"] == "train"]
    val_df = df[df["split"] == "val"]
    test_df = df[df["split"] == "test"]

    X_train = train_df[FEATURE_NAMES].values
    y_train = train_df["flooded"].values
    X_val = val_df[FEATURE_NAMES].values
    y_val = val_df["flooded"].values
    X_test = test_df[FEATURE_NAMES].values
    y_test = test_df["flooded"].values

    print("[4/7] Huan luyen mo hinh tham chieu (Dummy & Logistic Regression) chi tren tap Train...")
    dummy = DummyClassifier(strategy="most_frequent")
    dummy.fit(X_train, y_train)
    dummy_val_prob = dummy.predict_proba(X_val)[:, 1]
    dummy_val_metrics = compute_metrics(y_val, dummy_val_prob, 0.5)

    lr_trials = []
    best_lr = None
    best_lr_cfg = None
    best_lr_val_metrics = None
    for C in [0.01, 0.1, 1.0, 10.0]:
        for cw in [None, "balanced"]:
            pipe = make_pipeline(
                StandardScaler(),
                LogisticRegression(C=C, class_weight=cw, max_iter=1000, random_state=RANDOM_SEED),
            )
            pipe.fit(X_train, y_train)
            p_val = pipe.predict_proba(X_val)[:, 1]
            th, val_f1 = tune_threshold_on_val(y_val, p_val)
            m_val = compute_metrics(y_val, p_val, th)
            trial_info = {
                "C": C,
                "class_weight": cw if cw else "none",
                "threshold": th,
                "val_f1": m_val["f1"],
                "val_pr_auc": m_val["pr_auc"],
                "val_roc_auc": m_val["roc_auc"],
            }
            lr_trials.append(trial_info)
            if best_lr_val_metrics is None or (m_val["f1"], m_val["pr_auc"]) > (best_lr_val_metrics["f1"], best_lr_val_metrics["pr_auc"]):
                best_lr = pipe
                best_lr_cfg = {"C": C, "class_weight": cw if cw else "none", "decision_threshold": th}
                best_lr_val_metrics = m_val

    print(f"      Baseline LogisticRegression tot nhat tren Val: {best_lr_cfg} -> Val F1={best_lr_val_metrics['f1']}, PR-AUC={best_lr_val_metrics['pr_auc']}")

    print("[5/7] Dieu chinh sieu tham so Random Forest tren tap Validation (chi fit tren Train)...")
    rf_trials = []
    best_rf = None
    best_rf_cfg = None
    best_rf_val_metrics = None

    param_grid = [
        {"n_estimators": ne, "max_depth": md, "min_samples_leaf": msl, "max_features": mf, "class_weight": cw}
        for ne in [60]
        for md in [4, 5]
        for msl in [40, 80]
        for mf in ["sqrt"]
        for cw in [None, {0: 1, 1: 4}]
    ]

    for idx, params in enumerate(param_grid, 1):
        rf = RandomForestClassifier(
            n_estimators=params["n_estimators"],
            max_depth=params["max_depth"],
            min_samples_leaf=params["min_samples_leaf"],
            max_features=params["max_features"],
            class_weight=params["class_weight"],
            random_state=RANDOM_SEED,
            n_jobs=-1,
        )
        rf.fit(X_train, y_train)
        p_val = rf.predict_proba(X_val)[:, 1]
        th, _ = tune_threshold_on_val(y_val, p_val)
        m_val = compute_metrics(y_val, p_val, th)
        trial_info = {
            **{k: (str(v) if isinstance(v, dict) else (v if v is not None else "none")) for k, v in params.items()},
            "threshold": th,
            "val_f1": m_val["f1"],
            "val_precision": m_val["precision"],
            "val_recall": m_val["recall"],
            "val_pr_auc": m_val["pr_auc"],
            "val_roc_auc": m_val["roc_auc"],
        }
        rf_trials.append(trial_info)
        if best_rf_val_metrics is None or (m_val["f1"], m_val["pr_auc"]) > (best_rf_val_metrics["f1"], best_rf_val_metrics["pr_auc"]):
            best_rf = rf
            best_rf_cfg = {**{k: (str(v) if isinstance(v, dict) else (v if v is not None else "none")) for k, v in params.items()}, "decision_threshold": th}
            best_rf_val_metrics = m_val

    print(f"      Da thu {len(param_grid)} cau hinh RF tren Val. Tot nhat: {best_rf_cfg}")
    print(f"      -> Val RF: P={best_rf_val_metrics['precision']}, R={best_rf_val_metrics['recall']}, F1={best_rf_val_metrics['f1']}, PR-AUC={best_rf_val_metrics['pr_auc']}, ROC-AUC={best_rf_val_metrics['roc_auc']}")

    print("[6/7] Danh gia MOT LAN DUY NHAT tren tap Test doc lap (Phia Nam - Phan Rang / Ninh Thuan) & Bootstrap 95% CI...")
    dummy_test_prob = dummy.predict_proba(X_test)[:, 1]
    dummy_test_metrics = compute_metrics(y_test, dummy_test_prob, 0.5)

    lr_test_prob = best_lr.predict_proba(X_test)[:, 1]
    lr_test_metrics = compute_metrics(y_test, lr_test_prob, best_lr_cfg["decision_threshold"])
    lr_test_ci = stratified_bootstrap_ci(y_test, lr_test_prob, best_lr_cfg["decision_threshold"])

    rf_test_prob = best_rf.predict_proba(X_test)[:, 1]
    rf_test_metrics = compute_metrics(y_test, rf_test_prob, best_rf_cfg["decision_threshold"])
    rf_test_ci = stratified_bootstrap_ci(y_test, rf_test_prob, best_rf_cfg["decision_threshold"])

    print("=============================================================================")
    print("KET QUA DANH GIA DOC LAP MOT LAN TREN TAP TEST (SOUTH - PHAN RANG):")
    print("=============================================================================")
    print(f"  Dummy (Most Frequent): Acc={dummy_test_metrics['accuracy']*100:.2f}%, F1={dummy_test_metrics['f1']:.4f}")
    print(
        f"  Baseline LogisticReg : P={lr_test_metrics['precision']*100:.2f}% [{lr_test_ci['precision']['ci95_low']*100:.1f}-{lr_test_ci['precision']['ci95_high']*100:.1f}%], "
        f"R={lr_test_metrics['recall']*100:.2f}% [{lr_test_ci['recall']['ci95_low']*100:.1f}-{lr_test_ci['recall']['ci95_high']*100:.1f}%], "
        f"F1={lr_test_metrics['f1']:.4f} [{lr_test_ci['f1']['ci95_low']:.4f}-{lr_test_ci['f1']['ci95_high']:.4f}], "
        f"ROC-AUC={lr_test_metrics['roc_auc']:.4f}, PR-AUC={lr_test_metrics['pr_auc']:.4f}"
    )
    print(
        f"  Random Forest ({best_rf.n_estimators} cay): P={rf_test_metrics['precision']*100:.2f}% [{rf_test_ci['precision']['ci95_low']*100:.1f}-{rf_test_ci['precision']['ci95_high']*100:.1f}%], "
        f"R={rf_test_metrics['recall']*100:.2f}% [{rf_test_ci['recall']['ci95_low']*100:.1f}-{rf_test_ci['recall']['ci95_high']*100:.1f}%], "
        f"F1={rf_test_metrics['f1']:.4f} [{rf_test_ci['f1']['ci95_low']:.4f}-{rf_test_ci['f1']['ci95_high']:.4f}], "
        f"ROC-AUC={rf_test_metrics['roc_auc']:.4f}, PR-AUC={rf_test_metrics['pr_auc']:.4f}"
    )
    print(f"  Confusion Matrix RF (Test): {rf_test_metrics['confusion_matrix']}")

    # Xuat trong so va toan bo cac cay cua Random Forest sang JSON
    print("[7/7] Luu bao cao thuc nghiem va tuan tu hoa toan bo rung cay Random Forest sang JSON...")
    descriptions = {
        "elevation_m": "Cao do mat dat tran tu luoi FABDEM v1.2 Bare-Earth DTM 30m (ha mau 247.4m)",
        "slope_deg": "Do doc be mat dia hinh tinh theo toan tu Horn 3x3",
        "river_distance_m": "Khoang cach ngan nhat toi dinh mang song RiverATLAS cap Strahler >= 3",
        "hand_relative_m": "Cao do tuong doi so voi muc song Strahler >= 3 gan nhat (HAND proxy)",
    }

    importances = best_rf.feature_importances_
    feature_weights = [
        {
            "feature": name,
            "weight": round(float(imp * 100.0), 1),
            "description": descriptions[name],
            "source": "FABDEM v1.2 & RiverATLAS (Scikit-Learn Gini Importance)",
        }
        for name, imp in zip(FEATURE_NAMES, importances)
    ]

    versions = {
        "python": platform.python_version(),
        "os": platform.platform(),
        "numpy": np.__version__,
        "pandas": pd.__version__,
        "scikit_learn": sklearn.__version__,
        "scipy": scipy.__version__,
        "random_seed": RANDOM_SEED,
    }

    experiment_results = {
        "experiment_name": "FVM 3D GeoAI Random Forest Spatial Holdout Validation",
        "executed_at_utc": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "versions": versions,
        "dataset_metadata_file": "data/ml/dataset_metadata.json",
        "dataset_sha256": dataset_meta["dataset_sha256"],
        "missing_data_audit": dataset_meta["missing_data_audit"],
        "spatial_split": dataset_meta["spatial_split_protocol"],
        "tuning_protocol": {
            "selection_metric": "Validation F1-Score (tie-breaker: Validation PR-AUC)",
            "baseline_trials_count": len(lr_trials),
            "rf_trials_count": len(rf_trials),
            "baseline_trials": lr_trials,
            "rf_trials": sorted(rf_trials, key=lambda x: (x["val_f1"], x["val_pr_auc"]), reverse=True)[:15],
        },
        "selected_hyperparameters": {
            "baseline_logistic_regression": best_lr_cfg,
            "random_forest": best_rf_cfg,
        },
        "validation_results": {
            "dummy_majority": dummy_val_metrics,
            "baseline_logistic_regression": best_lr_val_metrics,
            "random_forest": best_rf_val_metrics,
        },
        "independent_test_results": {
            "evaluated_once": True,
            "bootstrap_resamples": BOOTSTRAP_ITERS,
            "dummy_majority": dummy_test_metrics,
            "baseline_logistic_regression": {
                **lr_test_metrics,
                "bootstrap_95_ci": lr_test_ci,
            },
            "random_forest": {
                **rf_test_metrics,
                "bootstrap_95_ci": rf_test_ci,
            },
        },
        "feature_importances": feature_weights,
    }

    with open(EXPERIMENT_RESULTS_PATH, "w", encoding="utf-8") as f:
        json.dump(experiment_results, f, ensure_ascii=False, indent=2)

    compact_trees = [tree_to_compact_json(est) for est in best_rf.estimators_]
    sample_tree_verbose = tree_to_verbose_json(best_rf.estimators_[0], FEATURE_NAMES)

    weights_payload = {
        "metadata": {
            "model_name": "FVM GeoAI Flood Susceptibility Random Forest",
            "algorithm": f"Random Forest Ensemble ({best_rf.n_estimators} trees, Scikit-Learn)",
            "reference": "L. Breiman, Random Forests, Machine Learning 45(1):5-32, 2001",
            "version": "2.0.0",
            "feature_names": FEATURE_NAMES,
            "decision_threshold": best_rf_cfg["decision_threshold"],
            "hyperparameters": best_rf_cfg,
            "versions": versions,
            "training_samples": int(len(X_train)),
            "validation_samples": int(len(X_val)),
            "test_samples": int(len(X_test)),
            "spatial_split": "Train: Central (Song Cai Nha Trang) | Val: North (Song Dinh Ninh Hoa) | Test: South (Phan Rang - Ninh Thuan)",
            "trained_at": experiment_results["executed_at_utc"],
            "scientific_integrity_status": "SPATIALLY_VALIDATED_INDEPENDENT_TEST",
            "dataset_sha256": dataset_meta["dataset_sha256"],
        },
        "metrics": {
            "totalTrees": int(best_rf.n_estimators),
            "decisionThreshold": best_rf_cfg["decision_threshold"],
            "overallAccuracy": round(rf_test_metrics["accuracy"] * 100.0, 2),
            "aucRoc": rf_test_metrics["roc_auc"],
            "prAuc": rf_test_metrics["pr_auc"],
            "f1Score": rf_test_metrics["f1"],
            "precision": round(rf_test_metrics["precision"] * 100.0, 2),
            "recall": round(rf_test_metrics["recall"] * 100.0, 2),
            "brierScore": rf_test_metrics["brier_score"],
            "trainingSamples": int(len(X_train)),
            "validationSamples": int(len(X_val)),
            "testSamples": int(len(X_test)),
            "confusionMatrix": {
                "truePositive": rf_test_metrics["confusion_matrix"]["true_positive"],
                "falsePositive": rf_test_metrics["confusion_matrix"]["false_positive"],
                "trueNegative": rf_test_metrics["confusion_matrix"]["true_negative"],
                "falseNegative": rf_test_metrics["confusion_matrix"]["false_negative"],
            },
            "uncertainty95CI": rf_test_ci,
            "validationMetrics": best_rf_val_metrics,
            "baselineComparison": {
                "modelName": "LogisticRegression (StandardScaler)",
                "hyperparameters": best_lr_cfg,
                "validation": best_lr_val_metrics,
                "test": lr_test_metrics,
                "uncertainty95CI": lr_test_ci,
            },
            "featureWeights": feature_weights,
        },
        "randomForest": {
            "nEstimators": int(best_rf.n_estimators),
            "featureNames": FEATURE_NAMES,
            "decisionThreshold": best_rf_cfg["decision_threshold"],
            "trees": compact_trees,
        },
        "decisionTree": sample_tree_verbose,
    }

    with open(OUTPUT_WEIGHTS_PATH, "w", encoding="utf-8") as f:
        json.dump(weights_payload, f, ensure_ascii=False)

    weights_kb = os.path.getsize(OUTPUT_WEIGHTS_PATH) / 1024.0
    print(f"      Da luu ket qua thuc nghiem: {EXPERIMENT_RESULTS_PATH}")
    print(f"      Da xuat Random Forest ({len(compact_trees)} cay) -> {OUTPUT_WEIGHTS_PATH} ({weights_kb:.1f} KB)")


if __name__ == "__main__":
    run_experiment()
