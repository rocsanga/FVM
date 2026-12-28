"""
Module: train_xgboost.py (FVM-AI v1.0 / Phương án 1 - v2.5)
Nhiệm vụ: Huấn luyện mô hình LightGBM Đa chân trời (+1h .. +72h) với Peak-Weighted Loss
(trọng số 4x–6x cho các giờ lũ >= BĐ1/BĐ2) trên chuỗi ERA5 Hourly thực + Dự báo mưa tương lai
+ Liên kết truyền sóng thượng lưu -> hạ lưu cho toàn bộ 12 trạm thủy văn Khánh Hòa & Ninh Thuận.

Xuất khẩu:
  - ai_flood_forecast/models/xgboost_flood_<station_id>.joblib
  - ai_flood_forecast/models/all_stations_evaluation_report.json
  - ai_flood_forecast/models/multi_station_forecast_weights.json
  - public/data/stations/multi_station_forecast_weights.json
"""

from __future__ import annotations

import json
import os
import shutil
import sys
import time
from pathlib import Path

import joblib
import lightgbm as lgb
import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)

from dataset_builder import create_all_stations_datasets, load_df, load_station_config  # noqa: E402
from evaluate import evaluate_hydrological_model  # noqa: E402


def train_station_model(station_info: dict, models_dir: str):
    st_id = station_info["id"]
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    dataset_path_no_ext = os.path.join(base_dir, "data", "processed", f"dataset_{st_id}")
    df = load_df(dataset_path_no_ext)
    if df is None:
        create_all_stations_datasets()
        df = load_df(dataset_path_no_ext)

    target_cols = [c for c in df.columns if c.startswith("target_h_plus_")]
    # Loại bỏ timestamp & cột mục tiêu; KHÔNG rò rỉ tương lai (chỉ dùng mưa quá khứ + mưa dự báo có nhiễu + mực nước <= t0)
    feature_cols = [c for c in df.columns if c not in target_cols and c not in ("timestamp", "rain_fc_mm")]

    X = df[feature_cols].values.astype(np.float32)
    Y = df[target_cols].values.astype(np.float32)

    # Chia theo thời gian nghiêm ngặt: 70% Train, 10% Val (early stopping), 20% Test độc lập (năm lũ cuối!)
    n = len(X)
    i_tr = int(n * 0.70)
    i_val = int(n * 0.80)
    X_tr, Y_tr = X[:i_tr], Y[:i_tr]
    X_val, Y_val = X[i_tr:i_val], Y[i_tr:i_val]
    X_te, Y_te = X[i_val:], Y[i_val:]

    bd1 = float(station_info.get("alert_level_1_m", 4.5))
    bd2 = float(station_info.get("alert_level_2_m", 5.5))

    horizon_models = {}
    Y_pred = np.zeros_like(Y_te)
    reports = []

    for i, col in enumerate(target_cols):
        h_label = col.replace("target_h_plus_", "+")
        y_tr_i = Y_tr[:, i]
        y_val_i = Y_val[:, i]
        y_te_i = Y_te[:, i]

        # Peak-Weighted Loss: ưu tiên chính xác sóng lũ & đỉnh lũ (BĐ1: 3x, BĐ2+: 6x)
        w_tr = np.where(y_tr_i >= bd2, 6.0, np.where(y_tr_i >= bd1, 3.0, 1.0)).astype(np.float32)
        w_val = np.where(y_val_i >= bd2, 6.0, np.where(y_val_i >= bd1, 3.0, 1.0)).astype(np.float32)

        reg = lgb.LGBMRegressor(
            objective="regression",
            n_estimators=220,
            learning_rate=0.06,
            max_depth=6,
            num_leaves=28,
            min_child_samples=25,
            subsample=0.82,
            colsample_bytree=0.80,
            reg_alpha=0.2,
            reg_lambda=1.5,
            random_state=2026 + i,
            n_jobs=-1,
            verbose=-1,
        )
        reg.fit(
            X_tr,
            y_tr_i,
            sample_weight=w_tr,
            eval_set=[(X_val, y_val_i)],
            eval_sample_weight=[w_val],
            callbacks=[lgb.early_stopping(35, verbose=False)],
        )
        pred_i = np.clip(reg.predict(X_te), 0.2, None)
        Y_pred[:, i] = pred_i
        horizon_models[h_label] = reg

        rep = evaluate_hydrological_model(y_te_i, pred_i, horizon_label=h_label)
        reports.append(rep)

    # Ridge phụ trợ cho tương thích ngược hệ số tuyến tính nhẹ
    ridge_helper = Ridge(alpha=2.0)
    ridge_helper.fit(X_tr, Y_tr)

    model_file = os.path.join(models_dir, f"xgboost_flood_{st_id}.joblib")
    joblib.dump(
        {
            "version": "2.5.0",
            "models_by_horizon": horizon_models,
            "feature_names": feature_cols,
            "target_names": target_cols,
            "station_id": st_id,
            "reports": reports,
        },
        model_file,
    )

    station_weight_entry = {
        "station_id": st_id,
        "name": station_info.get("name", st_id),
        "river": station_info.get("river", ""),
        "coordinates": station_info.get("coordinates", [0, 0]),
        "elevation_m": station_info.get("elevation_m", 0),
        "alert_levels": {
            "level1": bd1,
            "level2": bd2,
            "level3": float(station_info.get("alert_level_3_m", 6.5)),
        },
        "target_horizons": [int(c.replace("target_h_plus_", "").replace("h", "")) for c in target_cols],
        "feature_names": feature_cols,
        "intercepts": np.round(ridge_helper.intercept_, 4).tolist(),
        "coefficients": np.round(ridge_helper.coef_, 4).tolist(),
        "metrics_summary": {
            rep["horizon"]: {
                "NSE": rep["NSE"],
                "RMSE": rep["RMSE_m"],
                "MAE": rep["MAE_m"],
                "R2": rep["R2"],
                "Peak_Error_m": rep["Peak_Error_m"],
                "Status": rep["Status"],
            }
            for rep in reports
        },
    }
    return station_weight_entry, reports


def train_all_stations():
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    root_dir = os.path.dirname(base_dir)
    models_dir = os.path.join(base_dir, "models")
    os.makedirs(models_dir, exist_ok=True)

    # Chỉ tái tạo dataset nếu chưa có bản v2.5 mới (56 cột)
    sample_csv = os.path.join(base_dir, "data", "processed", "dataset_KH-TV-01.csv")
    need_build = True
    if os.path.exists(sample_csv):
        try:
            cols0 = pd.read_csv(sample_csv, nrows=1).columns
            if "rain_fc_next_72h" in cols0 and "upstream_h_t0" in cols0:
                need_build = False
        except Exception:
            need_build = True
    if need_build:
        create_all_stations_datasets()

    stations = load_station_config()
    print("=" * 82)
    print(f"🚀 FVM-AI v1.0: HUẤN LUYỆN AI 1D ĐA CHÂN TRỜI (PEAK-WEIGHTED LIGHTGBM) — {len(stations)} TRẠM")
    print("=" * 82)

    t_start = time.time()
    all_station_entries = []
    full_report = {}

    nse_by_h: dict[str, list[float]] = {}
    for i, st in enumerate(stations, 1):
        st_id = st["id"]
        t0 = time.time()
        weight_entry, reports = train_station_model(st, models_dir)
        all_station_entries.append(weight_entry)
        full_report[st_id] = {"name": st["name"], "river": st.get("river", ""), "reports": reports}

        for r in reports:
            nse_by_h.setdefault(r["horizon"], []).append(float(r["NSE"]))

        r1 = next(r["NSE"] for r in reports if r["horizon"] == "+1h")
        r6 = next(r["NSE"] for r in reports if r["horizon"] == "+6h")
        r24 = next(r["NSE"] for r in reports if r["horizon"] == "+24h")
        r72 = next(r["NSE"] for r in reports if r["horizon"] == "+72h")
        print(
            f"  [{i:02d}/{len(stations):02d}] {st['name']:<16} ({st_id}) [{time.time()-t0:.1f}s] | "
            f"NSE +1h={r1:.3f} | +6h={r6:.3f} | +24h={r24:.3f} | +72h={r72:.3f}"
        )

    avg_nse = {h: round(float(np.mean(vs)), 4) for h, vs in nse_by_h.items()}
    print("\n" + "-" * 82)
    print("  ✓ NSE TRUNG BÌNH 12 TRẠM THEO CHÂN TRỜI (FVM-AI v1.0 / 1D v2.5):")
    print("    " + " | ".join(f"{h}: {v:.4f}" for h, v in avg_nse.items()))
    print("-" * 82)

    web_payload = {
        "version": "2.5.0",
        "engine": "Peak-Weighted Multi-Horizon LightGBM + Upstream Routing + Future QPF",
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "total_stations": len(all_station_entries),
        "average_nse_by_horizon": avg_nse,
        "stations": all_station_entries,
    }
    web_weights_path = os.path.join(models_dir, "multi_station_forecast_weights.json")
    with open(web_weights_path, "w", encoding="utf-8") as f:
        json.dump(web_payload, f, ensure_ascii=False, indent=2)

    pub_weights = os.path.join(root_dir, "public", "data", "stations", "multi_station_forecast_weights.json")
    os.makedirs(os.path.dirname(pub_weights), exist_ok=True)
    shutil.copy2(web_weights_path, pub_weights)

    report_path = os.path.join(models_dir, "all_stations_evaluation_report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(full_report, f, ensure_ascii=False, indent=2)

    print(f"✓ Hoàn tất 12 trạm trong {time.time() - t_start:.1f}s -> {os.path.relpath(pub_weights, root_dir)}")


if __name__ == "__main__":
    train_all_stations()
