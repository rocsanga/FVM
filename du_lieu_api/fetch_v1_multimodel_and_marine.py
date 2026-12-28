#!/usr/bin/env python3
"""
du_lieu_api/fetch_v1_multimodel_and_marine.py
=============================================================================
FVM-AI v1.0 — Giai đoạn 1: Thu thập dữ liệu Đa mô hình NWP, Marine Lịch sử & ERA5 Giờ thực
  1. Open-Meteo Historical Forecast Multi-Model Daily (2021-06-01 .. 2026-12-10):
     Tách riêng 3 mô hình vật lý độc lập: ecmwf_ifs025, gfs_seamless, icon_seamless
     cho 4 lưu vực chính + 2 điểm đón gió (Hòn Bà, Cam Ranh) -> loại bỏ Train-Serve Skew ở ML-1.
  2. Open-Meteo Marine Historical (2022-01-01 .. 2026-12-10):
     Mực nước triều biển cực đại ngày (sea_level_height_msl max/mean) & chiều cao sóng
     cho 4 vịnh Khánh Hòa -> bổ sung tín hiệu triều cường cho ML-3 & AI 1D.
  3. Open-Meteo ERA5 Hourly (2023-01-01 .. 2025-12-31, 3 năm thực) cho 4 lưu vực
     -> thay thế hoàn toàn dữ liệu mưa tổng hợp giả lập trong AI 1D 12 trạm.

Thuần thư viện chuẩn Python 3, tự động bỏ qua tệp đã tải (cache-friendly), retry/backoff đầy đủ.
=============================================================================
"""

from __future__ import annotations

import datetime as dt
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", line_buffering=True)

API_DIR = Path(__file__).resolve().parent
USER_AGENT = "FVM-KhanhHoa-AI-v1.0/1.0"

BASIN_POINTS = [
    {"id": "nha_trang", "name": "Nha Trang (Hạ lưu Sông Cái)", "lat": 12.2400, "lon": 109.1900},
    {"id": "dong_trang", "name": "Đồng Trăng (Thượng lưu Sông Cái)", "lat": 12.2533, "lon": 108.8167},
    {"id": "ninh_hoa", "name": "Ninh Hòa (Sông Dinh)", "lat": 12.4883, "lon": 109.1167},
    {"id": "phan_rang", "name": "Phan Rang (Sông Cái PR)", "lat": 11.5767, "lon": 108.9750},
    {"id": "hon_ba", "name": "Hòn Bà (Sườn đón gió thượng nguồn)", "lat": 12.1167, "lon": 108.9500},
    {"id": "cam_ranh", "name": "Cam Ranh (Ven biển Trung-Nam)", "lat": 11.9214, "lon": 109.1591},
]

MARINE_POINTS = [
    {"id": "nha_trang", "name": "Vịnh Nha Trang", "lat": 12.240, "lon": 109.220},
    {"id": "ninh_hoa", "name": "Vịnh Nha Phu / Vân Phong", "lat": 12.500, "lon": 109.250},
    {"id": "cam_ranh", "name": "Vịnh Cam Ranh", "lat": 11.900, "lon": 109.220},
    {"id": "phan_rang", "name": "Vịnh Phan Rang / Đầm Nại", "lat": 11.550, "lon": 109.050},
]

NWP_MODELS = ["ecmwf_ifs025", "gfs_seamless", "icon_seamless"]


def http_get_json(url: str, timeout: int = 65, retries: int = 4) -> Any:
    last_err: Exception | None = None
    for attempt in range(1, retries + 1):
        sleep_s = 3.0 * attempt
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            body = ""
            try:
                body = e.read().decode("utf-8", errors="replace")[:260]
            except Exception:
                pass
            last_err = RuntimeError(f"HTTP {e.code}: {body}")
            if e.code < 500 and e.code != 429:
                raise last_err
            if e.code == 429 and ("Daily API request limit" in body or "Hourly API request limit" in body):
                raise last_err
            sleep_s = 10.0 * attempt
        except Exception as e:
            last_err = e
            sleep_s = 5.0 * attempt
        if attempt < retries:
            print(f"    ↻ Retry {attempt+1}/{retries} sau {sleep_s:.0f}s ({last_err})")
            time.sleep(sleep_s)
    raise RuntimeError(f"API lỗi sau {retries} lần: {last_err}")


def fetch_multimodel_hfc() -> Path:
    out_path = API_DIR / "03_open_meteo_historical_forecast" / "multimodel_hfc_daily_2021_2026.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if out_path.exists() and out_path.stat().st_size > 100_000:
        print(f"[SKIP] Đã có {out_path.name} ({out_path.stat().st_size/1024:.1f} KB)")
        return out_path

    print("\n[1/3] Tải Open-Meteo Historical Forecast Đa mô hình (ECMWF + GFS + ICON, 2021–2026)...")
    chunks = [
        ("2021-06-01", "2022-12-31"),
        ("2023-01-01", "2024-12-31"),
        ("2025-01-01", "2026-12-10"),
    ]
    lats = ",".join(str(p["lat"]) for p in BASIN_POINTS)
    lons = ",".join(str(p["lon"]) for p in BASIN_POINTS)

    # Merged per point_id -> model -> daily field -> {date: val}
    merged: dict[str, dict[str, dict[str, dict[str, float | None]]]] = {
        p["id"]: {m: {"precipitation_sum": {}, "precipitation_hours": {}, "wind_speed_10m_max": {}} for m in NWP_MODELS}
        for p in BASIN_POINTS
    }

    for model in NWP_MODELS:
        for d0, d1 in chunks:
            params = {
                "latitude": lats,
                "longitude": lons,
                "start_date": d0,
                "end_date": d1,
                "daily": "precipitation_sum,precipitation_hours,wind_speed_10m_max",
                "models": model,
                "timezone": "Asia/Bangkok",
            }
            url = "https://historical-forecast-api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode(params)
            print(f"  -> {model} [{d0} .. {d1}] ...", end=" ", flush=True)
            try:
                data = http_get_json(url, timeout=75, retries=3)
                items = data if isinstance(data, list) else [data]
                non_null_cnt = 0
                for pt, item in zip(BASIN_POINTS, items):
                    daily = item.get("daily", {})
                    times = daily.get("time", [])
                    for field in ("precipitation_sum", "precipitation_hours", "wind_speed_10m_max"):
                        vals = daily.get(field, [])
                        for t, v in zip(times, vals):
                            merged[pt["id"]][model][field][t] = v
                            if field == "precipitation_sum" and v is not None:
                                non_null_cnt += 1
                print(f"OK ({non_null_cnt} non-null rain obs)")
            except Exception as e:
                print(f"WARN: {e}")
            time.sleep(1.0)

    payload = {
        "meta": {
            "source": "Open-Meteo Historical Forecast API (CC BY 4.0)",
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "models": NWP_MODELS,
            "points": BASIN_POINTS,
            "period": "2021-06-01 .. 2026-12-10",
        },
        "by_point": merged,
    }
    out_path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"  ✓ Lưu {out_path.name} ({out_path.stat().st_size/1024:.1f} KB)")
    return out_path


def fetch_marine_historical() -> Path:
    out_path = API_DIR / "07_open_meteo_marine" / "marine_historical_daily_2022_2026.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if out_path.exists() and out_path.stat().st_size > 20_000:
        print(f"[SKIP] Đã có {out_path.name} ({out_path.stat().st_size/1024:.1f} KB)")
        return out_path

    print("\n[2/3] Tải Open-Meteo Marine Historical (Triều biển sea_level_height_msl & Sóng, 2022–2026)...")
    lats = ",".join(str(p["lat"]) for p in MARINE_POINTS)
    lons = ",".join(str(p["lon"]) for p in MARINE_POINTS)
    chunks = [
        ("2022-01-01", "2023-12-31"),
        ("2024-01-01", "2025-12-31"),
        ("2026-01-01", "2026-12-10"),
    ]
    by_point: dict[str, dict[str, dict[str, float | None]]] = {
        p["id"]: {"sea_level_max_m": {}, "sea_level_mean_m": {}, "wave_height_max_m": {}}
        for p in MARINE_POINTS
    }

    for d0, d1 in chunks:
        params = {
            "latitude": lats,
            "longitude": lons,
            "start_date": d0,
            "end_date": d1,
            "daily": "wave_height_max",
            "hourly": "sea_level_height_msl",
            "timezone": "Asia/Bangkok",
        }
        url = "https://marine-api.open-meteo.com/v1/marine?" + urllib.parse.urlencode(params)
        print(f"  -> Marine [{d0} .. {d1}] ...", end=" ", flush=True)
        try:
            data = http_get_json(url, timeout=75, retries=3)
            items = data if isinstance(data, list) else [data]
            sl_ok = 0
            for pt, item in zip(MARINE_POINTS, items):
                pid = pt["id"]
                daily = item.get("daily", {})
                for t, w in zip(daily.get("time", []), daily.get("wave_height_max", [])):
                    by_point[pid]["wave_height_max_m"][t] = w
                hourly = item.get("hourly", {})
                h_times = hourly.get("time", [])
                h_sl = hourly.get("sea_level_height_msl", [])
                day_buckets: dict[str, list[float]] = {}
                for ht, val in zip(h_times, h_sl):
                    if val is not None:
                        day_buckets.setdefault(ht[:10], []).append(float(val))
                for day_s, vals in day_buckets.items():
                    by_point[pid]["sea_level_max_m"][day_s] = round(max(vals), 3)
                    by_point[pid]["sea_level_mean_m"][day_s] = round(sum(vals) / len(vals), 3)
                    sl_ok += 1
            print(f"OK ({sl_ok} basin-days with sea_level)")
        except Exception as e:
            print(f"WARN: {e}")
        time.sleep(1.0)

    payload = {
        "meta": {
            "source": "Open-Meteo Marine API (CC BY 4.0)",
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "points": MARINE_POINTS,
            "period": "2022-01-01 .. 2026-12-10",
        },
        "by_point": by_point,
    }
    out_path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"  ✓ Lưu {out_path.name} ({out_path.stat().st_size/1024:.1f} KB)")
    return out_path


def fetch_era5_hourly_for_ai1d() -> Path:
    out_path = API_DIR / "02_open_meteo_historical_weather" / "era5_hourly_4basins_2023_2025.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if out_path.exists() and out_path.stat().st_size > 200_000:
        print(f"[SKIP] Đã có {out_path.name} ({out_path.stat().st_size/1024:.1f} KB)")
        return out_path

    print("\n[3/3] Tải Open-Meteo ERA5 Hourly (2023–2025, 3 năm thực) cho AI 1D 12 trạm...")
    core4 = BASIN_POINTS[:4]
    lats = ",".join(str(p["lat"]) for p in core4)
    lons = ",".join(str(p["lon"]) for p in core4)
    years = [("2023-01-01", "2023-12-31"), ("2024-01-01", "2024-12-31"), ("2025-01-01", "2025-12-31")]

    by_point: dict[str, dict[str, list[Any]]] = {
        p["id"]: {"time": [], "precipitation": [], "soil_moisture_0_to_7cm": []}
        for p in core4
    }
    for d0, d1 in years:
        params = {
            "latitude": lats,
            "longitude": lons,
            "start_date": d0,
            "end_date": d1,
            "hourly": "precipitation,soil_moisture_0_to_7cm",
            "timezone": "Asia/Bangkok",
        }
        url = "https://archive-api.open-meteo.com/v1/archive?" + urllib.parse.urlencode(params)
        print(f"  -> ERA5 Hourly [{d0} .. {d1}] ...", end=" ", flush=True)
        try:
            data = http_get_json(url, timeout=80, retries=3)
            items = data if isinstance(data, list) else [data]
            n_h = 0
            for pt, item in zip(core4, items):
                h = item.get("hourly", {})
                by_point[pt["id"]]["time"].extend(h.get("time", []))
                by_point[pt["id"]]["precipitation"].extend(h.get("precipitation", []))
                by_point[pt["id"]]["soil_moisture_0_to_7cm"].extend(h.get("soil_moisture_0_to_7cm", []))
                n_h = len(h.get("time", []))
            print(f"OK (+{n_h} giờ × 4 lưu vực)")
        except Exception as e:
            print(f"WARN: {e}")
        time.sleep(1.2)

    payload = {
        "meta": {
            "source": "Open-Meteo Historical Weather API / ERA5-Land (CC BY 4.0)",
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "points": core4,
            "period": "2023-01-01 .. 2025-12-31",
        },
        "by_point": by_point,
    }
    out_path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"  ✓ Lưu {out_path.name} ({out_path.stat().st_size/1024:.1f} KB)")
    return out_path


def main() -> int:
    t0 = time.perf_counter()
    fetch_multimodel_hfc()
    fetch_marine_historical()
    fetch_era5_hourly_for_ai1d()
    print(f"\n[✓] Hoàn tất thu thập Giai đoạn 1 trong {time.perf_counter() - t0:.1f}s!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
