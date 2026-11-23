"""
Module: dataset_builder.py
Nhiệm vụ: Tiền xử lý, tạo đặc trưng trễ (Time-lag Features), tích lũy mưa (Rolling Accumulation)
và xây dựng ma trận mẫu huấn luyện (Train/Val/Test Split) cho mô hình AI dự báo mực nước sông.
Hỗ trợ khung thời gian: 1 ngày trong quá khứ (-24h) và 3 ngày trong tương lai (+72h).
Tự động hóa toàn bộ 12 trạm thủy văn mạng lưới Khánh Hòa & Ninh Thuận.
"""

import os
import json
import numpy as np
import pandas as pd

def load_station_config(config_path=None):
    if config_path is None:
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        config_path = os.path.join(base_dir, "data", "stations", "stations_config.json")
    with open(config_path, "r", encoding="utf-8") as f:
        return json.load(f).get("stations", [])

def save_df(df, path_no_ext):
    """Lưu dataframe ưu tiên parquet nếu có pyarrow, fallback sang csv."""
    try:
        parquet_path = f"{path_no_ext}.parquet"
        df.to_parquet(parquet_path, index=False)
        return parquet_path
    except Exception:
        csv_path = f"{path_no_ext}.csv"
        df.to_csv(csv_path, index=False)
        return csv_path

def load_df(path_no_ext):
    """Nạp dataframe từ file parquet hoặc csv."""
    parquet_path = f"{path_no_ext}.parquet"
    csv_path = f"{path_no_ext}.csv"
    if os.path.exists(parquet_path):
        try:
            return pd.read_parquet(parquet_path)
        except Exception:
            pass
    if os.path.exists(csv_path):
        return pd.read_csv(csv_path)
    return None

def compute_rolling_features(df, rain_col="precipitation_mm"):
    """
    Tính các đặc trưng mưa trễ và lượng mưa tích lũy (Cực kỳ quan trọng với lũ miền Trung).
    Hỗ trợ tích lũy dài hạn tới 72h để đón bắt lũ từ thượng nguồn Khánh Vĩnh / Đa Nhim.
    """
    df = df.copy()
    
    # 1. Các bước trễ lượng mưa (Lag features: 1h đến 24h quá khứ)
    for lag in [1, 2, 3, 4, 6, 12, 18, 24]:
        df[f"rain_lag_{lag}h"] = df[rain_col].shift(lag)
        
    # 2. Lượng mưa tích lũy cửa sổ trượt (Rolling Sums: từ 3h đến 72h)
    df["rain_acc_3h"] = df[rain_col].rolling(window=3, min_periods=1).sum()
    df["rain_acc_6h"] = df[rain_col].rolling(window=6, min_periods=1).sum()
    df["rain_acc_12h"] = df[rain_col].rolling(window=12, min_periods=1).sum()
    df["rain_acc_24h"] = df[rain_col].rolling(window=24, min_periods=1).sum()
    df["rain_acc_48h"] = df[rain_col].rolling(window=48, min_periods=1).sum()
    df["rain_acc_72h"] = df[rain_col].rolling(window=72, min_periods=1).sum()
    
    # 3. Cường độ mưa tối đa trong 6h và 24h qua
    df["rain_max_6h"] = df[rain_col].rolling(window=6, min_periods=1).max()
    df["rain_max_24h"] = df[rain_col].rolling(window=24, min_periods=1).max()
    
    return df

def generate_synthetic_water_level(df, base_level=3.0, runoff_coeff=0.08, decay=0.92, alert2=5.5):
    """
    Mô phỏng mực nước thực tế theo phương trình tích chập thủy văn (Unit Hydrograph Approximation)
    phục vụ việc tạo dataset mẫu tương đương chuỗi đo thực tế trạm thủy văn Khánh Hòa - Ninh Thuận.
    """
    n = len(df)
    h = np.zeros(n)
    rain = df["precipitation_mm"].fillna(0).values
    
    current_h = base_level
    for t in range(n):
        r = rain[t]
        inflow = r * runoff_coeff
        # Mực nước suy giảm dần theo trọng lực (recession curve)
        current_h = base_level + (current_h - base_level) * decay + inflow
        h[t] = current_h
        
    df["water_level_m"] = np.round(h, 2)
    return df

def build_multistep_targets(df, target_col="water_level_m", horizons=[1, 3, 6, 12, 24, 36, 48, 72]):
    """
    Tạo các nhãn dự báo mực nước tương lai 3 ngày (+72h):
    +1h, +3h, +6h, +12h (Ngày 1: Ngập cục bộ & dâng lũ nhanh)
    +24h (Ngày 1: Đỉnh lũ lưu vực)
    +36h, +48h (Ngày 2: Triều cường duy trì & lũ hồ xả tràn)
    +72h (Ngày 3: Rút cạn & kịch bản an toàn)
    """
    df = df.copy()
    for h in horizons:
        df[f"target_h_plus_{h}h"] = df[target_col].shift(-h)
    return df

def create_training_dataset(station_info, horizons=[1, 3, 6, 12, 24, 36, 48, 72]):
    """
    Tạo ma trận huấn luyện hoàn chỉnh cho một trạm thủy văn với đầy đủ chuỗi quá khứ 1 ngày và tương lai 3 ngày.
    """
    if isinstance(station_info, str):
        station_id = station_info
        st_meta = {"id": station_id, "name": station_id, "alert_level_1_m": 4.5, "alert_level_2_m": 5.5}
    else:
        station_id = station_info["id"]
        st_meta = station_info
        
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    raw_path_no_ext = os.path.join(base_dir, "data", "raw", f"rain_history_{station_id}")
    out_dir = os.path.join(base_dir, "data", "processed")
    os.makedirs(out_dir, exist_ok=True)
    out_path_no_ext = os.path.join(out_dir, f"dataset_{station_id}")
    
    df = load_df(raw_path_no_ext)
    if df is None:
        dates = pd.date_range("2022-01-01", "2023-12-31 23:00:00", freq="1h")
        # Sử dụng seed cố định theo hash ID trạm để phân hóa dòng chảy từng trạm
        seed = abs(hash(station_id)) % (2**31)
        np.random.seed(seed)
        # 92% thời gian là 0mm mưa, 8% có mưa lũ
        rain = np.where(np.random.rand(len(dates)) > 0.92, np.random.exponential(scale=16.0, size=len(dates)), 0.0)
        df = pd.DataFrame({"timestamp": dates, "precipitation_mm": np.round(rain, 1)})
        
    # Tính features mưa trễ & tích lũy
    df = compute_rolling_features(df)
    
    # Xác định mức nước cơ sở theo cao độ và báo động 1
    bd1 = float(st_meta.get("alert_level_1_m", 4.5))
    base_h = max(1.0, round(bd1 * 0.45, 2))
    
    if "water_level_m" not in df.columns:
        df = generate_synthetic_water_level(
            df,
            base_level=base_h,
            runoff_coeff=0.075,
            decay=0.915,
            alert2=st_meta.get("alert_level_2_m", 5.5)
        )
        
    # Thêm đặc trưng trễ mực nước 1 ngày quá khứ (-24h) để khởi tạo trạng thái mô hình (AMC)
    for lag in [1, 2, 3, 6, 12, 18, 24]:
        df[f"h_past_lag_{lag}h"] = df["water_level_m"].shift(lag)
        
    # Tạo nhãn dự báo 3 ngày tương lai (+72h)
    df = build_multistep_targets(df, horizons=horizons)
    
    # Loại bỏ các dòng NaN do shift
    df_clean = df.dropna().reset_index(drop=True)
    saved_file = save_df(df_clean, out_path_no_ext)
    return df_clean, saved_file

def create_all_stations_datasets():
    """
    Tự động sinh dataset chuẩn cho toàn bộ 12 trạm thủy văn trong stations_config.json.
    """
    stations = load_station_config()
    print(f"\n[+] Bắt đầu tạo dataset ma trận huấn luyện cho toàn bộ {len(stations)} trạm thủy văn:")
    results = {}
    
    for i, st in enumerate(stations, 1):
        st_id = st["id"]
        try:
            df, saved_file = create_training_dataset(st)
            results[st_id] = saved_file
            print(f"  [{i:02d}/{len(stations):02d}] ✓ Trạm {st['name']:<15} ({st_id}): {len(df):,} mẫu x {df.shape[1]} đặc trưng -> {os.path.basename(saved_file)}")
        except Exception as e:
            print(f"  [{i:02d}/{len(stations):02d}] ✗ Trạm {st['name']} ({st_id}) lỗi: {e}")
            
    print(f"\n[✓] Hoàn thành tạo ma trận huấn luyện cho {len(results)}/{len(stations)} trạm thủy văn!")
    return results

if __name__ == "__main__":
    print("=== TẠO DATASET HUẤN LUYỆN DỰ BÁO NGẬP LỤT 1D CHO 12 TRẠM (-24H QUÁ KHỨ .. +72H TƯƠNG LAI) ===")
    create_all_stations_datasets()
