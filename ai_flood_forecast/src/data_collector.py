"""
Module: data_collector.py
Nhiệm vụ: Tải chuỗi dữ liệu mưa lịch sử theo giờ (ERA5-Land) và dữ liệu cửa sổ trượt thời gian thực
từ Open-Meteo API cho 12 trạm thủy văn trọng yếu tại Khánh Hòa và Ninh Thuận.
Hỗ trợ khung thời gian trượt 96 giờ: 1 ngày trong quá khứ (-24h) + 3 ngày trong tương lai (+72h).
Tương thích 100% không yêu cầu thư viện bên ngoài (dùng urllib chuẩn + pandas).
"""

import os
import json
import time
import urllib.request
import urllib.parse
from datetime import datetime
import pandas as pd

def load_station_config(config_path=None):
    if config_path is None:
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        config_path = os.path.join(base_dir, "data", "stations", "stations_config.json")
    
    with open(config_path, "r", encoding="utf-8") as f:
        data = json.load(f)
        return data.get("stations", [])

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

def _http_get_json(url, params=None, timeout=30):
    if params:
        url = f"{url}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "FVM-3D-Hydrology/2.0 (KhanhHoa-NinhThuan-FloodSimulation)"}
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))

def fetch_historical_weather(lat, lon, start_date="2022-01-01", end_date="2023-12-31"):
    """
    Gọi Open-Meteo Archive API để lấy lượng mưa và nhiệt độ theo giờ (dữ liệu train dài hạn).
    """
    url = "https://archive-api.open-meteo.com/v1/archive"
    params = {
        "latitude": lat,
        "longitude": lon,
        "start_date": start_date,
        "end_date": end_date,
        "hourly": "precipitation,temperature_2m,relative_humidity_2m",
        "timezone": "Asia/Bangkok"
    }
    
    print(f"[*] Đang tải dữ liệu lịch sử ({lat}, {lon}) từ {start_date} đến {end_date}...")
    data = _http_get_json(url, params=params, timeout=60)
    hourly = data["hourly"]
    df = pd.DataFrame({
        "timestamp": pd.to_datetime(hourly["time"]),
        "precipitation_mm": hourly["precipitation"],
        "temperature_c": hourly.get("temperature_2m"),
        "humidity_pct": hourly.get("relative_humidity_2m")
    })
    return df

def fetch_sliding_window_weather(lat, lon, past_days=1, forecast_days=3):
    """
    Gọi Open-Meteo Forecast API với past_days=1 và forecast_days=3
    để thu thập chuỗi thời gian liên tục 96 giờ (-24h quá khứ đến +72h tương lai)
    phục vụ cả việc tái hiện thực đo (hindcast 1 ngày) và dự báo ngập lụt (forecast 3 ngày).
    """
    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": lat,
        "longitude": lon,
        "hourly": "precipitation,temperature_2m,relative_humidity_2m",
        "past_days": past_days,
        "forecast_days": forecast_days,
        "timezone": "Asia/Bangkok"
    }
    data = _http_get_json(url, params=params, timeout=30)
    hourly = data["hourly"]
    return pd.DataFrame({
        "timestamp": pd.to_datetime(hourly["time"]),
        "precipitation_mm": hourly["precipitation"],
        "temperature_c": hourly.get("temperature_2m"),
        "humidity_pct": hourly.get("relative_humidity_2m")
    })

def collect_sliding_window_all_stations(past_days=1, forecast_days=3, output_dir=None):
    """
    Thu thập chuỗi thời gian thực cửa sổ trượt 96h cho toàn bộ 12 trạm thủy văn.
    """
    if output_dir is None:
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        output_dir = os.path.join(base_dir, "data", "raw")
    os.makedirs(output_dir, exist_ok=True)
    
    stations = load_station_config()
    print(f"\n[+] Bắt đầu thu thập cửa sổ trượt 96h (-{past_days}d quá khứ .. +{forecast_days}d tương lai) cho {len(stations)} trạm:")
    results = {}
    
    for i, st in enumerate(stations, 1):
        st_id = st["id"]
        lon, lat = st["coordinates"]
        out_base = os.path.join(output_dir, f"sliding_window_96h_{st_id}")
        
        try:
            df = fetch_sliding_window_weather(lat, lon, past_days=past_days, forecast_days=forecast_days)
            saved_file = save_df(df, out_base)
            results[st_id] = saved_file
            print(f"  [{i:02d}/{len(stations):02d}] ✓ Trạm {st['name']:<15} ({st_id}): {len(df)} giờ khí tượng -> {os.path.basename(saved_file)}")
            time.sleep(0.3)
        except Exception as e:
            print(f"  [{i:02d}/{len(stations):02d}] ✗ Trạm {st['name']} ({st_id}) lỗi: {e}")
            
    print(f"\n[✓] Hoàn thành thu thập cửa sổ trượt 96h cho {len(results)}/{len(stations)} trạm!")
    return results

def collect_all_stations(start_date="2022-01-01", end_date="2023-12-31", output_dir=None):
    """
    Tải dữ liệu huấn luyện lịch sử cho toàn bộ 12 trạm và lưu vào thư mục raw.
    """
    if output_dir is None:
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        output_dir = os.path.join(base_dir, "data", "raw")
    os.makedirs(output_dir, exist_ok=True)
    
    stations = load_station_config()
    print(f"\n[+] Bắt đầu tải chuỗi mưa lịch sử ({start_date} .. {end_date}) cho {len(stations)} trạm:")
    results = {}
    
    for i, st in enumerate(stations, 1):
        st_id = st["id"]
        lon, lat = st["coordinates"]
        out_base = os.path.join(output_dir, f"rain_history_{st_id}")
        
        try:
            df = fetch_historical_weather(lat, lon, start_date, end_date)
            saved_file = save_df(df, out_base)
            results[st_id] = saved_file
            print(f"  [{i:02d}/{len(stations):02d}] ✓ Trạm {st['name']:<15} ({st_id}): {len(df):,} bản ghi -> {os.path.basename(saved_file)}")
            time.sleep(0.8)
        except Exception as e:
            print(f"  [{i:02d}/{len(stations):02d}] ✗ Trạm {st['name']} ({st_id}) lỗi: {e}")
            
    print(f"\n[✓] Hoàn thành tải chuỗi lịch sử cho {len(results)}/{len(stations)} trạm!")
    return results

if __name__ == "__main__":
    print("=== TOOL THU THẬP DỮ LIỆU KHÍ TƯỢNG OPEN-METEO FVM (12 TRẠM - 96H SLIDING WINDOW) ===")
    collect_sliding_window_all_stations(past_days=1, forecast_days=3)
