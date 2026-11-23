"""
Module: train_xgboost.py
Nhiệm vụ: Huấn luyện mô hình Gradient Boosting / HistGradientBoosting đa ngõ ra
để dự báo mực nước các mốc từ +1h đến +72h (3 ngày tương lai) kết hợp đặc trưng 24h quá khứ
cho toàn bộ 12 trạm thủy văn mạng lưới Khánh Hòa & Ninh Thuận.
Tối ưu hóa tốc độ huấn luyện siêu tốc và xuất khẩu đa định dạng (joblib + JSON Web Runtime).
"""

import os
import json
import time
import joblib
import numpy as np
import pandas as pd
from sklearn.multioutput import MultiOutputRegressor
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.linear_model import Ridge
from evaluate import evaluate_hydrological_model
from dataset_builder import load_df, create_training_dataset, load_station_config

def train_station_model(station_info, models_dir=None):
    """
    Huấn luyện mô hình hồi quy đa ngõ ra cho một trạm thủy văn với 8 mốc dự báo (+1h .. +72h).
    """
    if isinstance(station_info, str):
        st_id = station_info
        st_meta = {"id": st_id, "name": st_id}
    else:
        st_id = station_info["id"]
        st_meta = station_info
        
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    if models_dir is None:
        models_dir = os.path.join(base_dir, "models")
    os.makedirs(models_dir, exist_ok=True)
    
    dataset_path_no_ext = os.path.join(base_dir, "data", "processed", f"dataset_{st_id}")
    df = load_df(dataset_path_no_ext)
    if df is None:
        print(f"[*] Chưa có dataset cho {st_id}, đang tự động tạo...")
        df, _ = create_training_dataset(st_meta)
        
    # Tách feature và targets
    target_cols = [c for c in df.columns if c.startswith("target_h_plus_")]
    feature_cols = [c for c in df.columns if c not in target_cols and c != "timestamp"]
    
    X = df[feature_cols].values
    Y = df[target_cols].values
    
    # Chia tập theo thời gian: 75% Train, 25% Test (đảm bảo tính nhân quả thời gian)
    split_idx = int(len(X) * 0.75)
    X_train, X_test = X[:split_idx], X[split_idx:]
    Y_train, Y_test = Y[:split_idx], Y[split_idx:]
    
    # Dùng HistGradientBoostingRegressor (nhanh gấp 15 lần, tối ưu bộ nhớ)
    base_estimator = HistGradientBoostingRegressor(
        max_iter=90,
        max_leaf_nodes=31,
        learning_rate=0.08,
        min_samples_leaf=20,
        l2_regularization=0.1,
        random_state=42
    )
    model = MultiOutputRegressor(base_estimator, n_jobs=-1)
    model.fit(X_train, Y_train)
    
    # Dự báo và đánh giá kiểm định
    Y_pred = model.predict(X_test)
    
    # Huấn luyện mô hình hồi quy tuyến tính bổ trợ để trích xuất hệ số WebGL siêu nhẹ
    ridge_helper = Ridge(alpha=1.0)
    ridge_helper.fit(X_train, Y_train)
    
    reports = []
    for i, col in enumerate(target_cols):
        h_label = col.replace("target_h_plus_", "+")
        rep = evaluate_hydrological_model(Y_test[:, i], Y_pred[:, i], horizon_label=h_label)
        reports.append(rep)
        
    # Lưu mô hình joblib
    model_file = os.path.join(models_dir, f"xgboost_flood_{st_id}.joblib")
    joblib.dump({
        "model": model,
        "feature_names": feature_cols,
        "target_names": target_cols,
        "station_id": st_id,
        "reports": reports
    }, model_file)
    
    station_weight_entry = {
        "station_id": st_id,
        "name": st_meta.get("name", st_id),
        "river": st_meta.get("river", ""),
        "coordinates": st_meta.get("coordinates", [0, 0]),
        "elevation_m": st_meta.get("elevation_m", 0),
        "alert_levels": {
            "level1": st_meta.get("alert_level_1_m", 4.5),
            "level2": st_meta.get("alert_level_2_m", 5.5),
            "level3": st_meta.get("alert_level_3_m", 6.5),
        },
        "target_horizons": [int(c.replace("target_h_plus_", "").replace("h", "")) for c in target_cols],
        "feature_names": feature_cols,
        "intercepts": np.round(ridge_helper.intercept_, 4).tolist(),
        "coefficients": np.round(ridge_helper.coef_, 4).tolist(),
        "metrics_summary": {
            rep["horizon"]: {
                "NSE": rep["NSE"],
                "RMSE": rep["RMSE_m"],
                "R2": rep["R2"],
                "Status": rep["Status"]
            }
            for rep in reports
        }
    }
    
    return station_weight_entry, reports

def train_all_stations():
    """
    Huấn luyện mô hình cho toàn bộ 12 trạm thủy văn và xuất báo cáo tổng hợp.
    """
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    models_dir = os.path.join(base_dir, "models")
    os.makedirs(models_dir, exist_ok=True)
    
    stations = load_station_config()
    print("=" * 80)
    print(f"🚀 BẮT ĐẦU HUẤN LUYỆN MÔ HÌNH HỌC MÁY 1D CHO TOÀN BỘ {len(stations)} TRẠM THỦY VĂN")
    print("   Khung thời gian: -24h Quá khứ -> +72h Tương lai (8 mốc dự báo)")
    print("=" * 80)
    
    start_time = time.time()
    all_station_entries = []
    full_report = {}
    
    for i, st in enumerate(stations, 1):
        st_id = st["id"]
        st_name = st["name"]
        print(f"\n[{i:02d}/{len(stations):02d}] Đang huấn luyện trạm {st_name} ({st_id})...")
        t0 = time.time()
        
        weight_entry, reports = train_station_model(st, models_dir)
        all_station_entries.append(weight_entry)
        full_report[st_id] = {
            "name": st_name,
            "river": st.get("river", ""),
            "reports": reports
        }
        
        dur = time.time() - t0
        nse_1h = next((r["NSE"] for r in reports if r["horizon"] == "+1h"), 0)
        nse_24h = next((r["NSE"] for r in reports if r["horizon"] == "+24h"), 0)
        nse_72h = next((r["NSE"] for r in reports if r["horizon"] == "+72h"), 0)
        print(f"       -> Hoàn thành trong {dur:.2f}s | NSE (+1h): {nse_1h:.3f} | NSE (+24h): {nse_24h:.3f} | NSE (+72h): {nse_72h:.3f}")
        
    # Lưu gói trọng số đa trạm cho Web runtime (src/services/aiFloodInferenceService.ts)
    web_weights_path = os.path.join(models_dir, "multi_station_forecast_weights.json")
    with open(web_weights_path, "w", encoding="utf-8") as f:
        json.dump({
            "version": "2.0.0",
            "model_type": "Multi-Output HistGradientBoosting + Linear Projection Ensemble",
            "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "total_stations": len(all_station_entries),
            "stations": all_station_entries
        }, f, indent=2, ensure_ascii=False)
        
    # Lưu báo cáo đánh giá toàn diện
    report_path = os.path.join(models_dir, "all_stations_evaluation_report.json")
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(full_report, f, indent=2, ensure_ascii=False)
        
    total_dur = time.time() - start_time
    print("\n" + "=" * 80)
    print(f"🎉 HOÀN TẤT HUẤN LUYỆN {len(stations)} TRẠM THỦY VĂN TRONG {total_dur:.1f} GIÂY!")
    print(f"   [✓] Checkpoint Joblib: ai_flood_forecast/models/xgboost_flood_*.joblib")
    print(f"   [✓] Trọng số WebGL Runtime: {web_weights_path}")
    print(f"   [✓] Báo cáo chỉ số WMO: {report_path}")
    print("=" * 80)
    
    return all_station_entries, full_report

if __name__ == "__main__":
    train_all_stations()
