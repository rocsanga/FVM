#!/usr/bin/env python3
"""
Thu thập đồng bộ toàn bộ 6 nguồn API miễn phí cho dự án Bản đồ 3D & Cảnh báo lũ Khánh Hòa.
Không cần cài đặt thư viện ngoài (chỉ dùng thư viện chuẩn của Python 3).

Danh sách 6 API:
  1. Open-Meteo Forecast API            -> Dự báo mưa, độ ẩm đất, gió đa mô hình (tới 16 ngày)
  2. Open-Meteo Historical Weather API  -> Mưa / độ ẩm đất lịch sử ERA5 (từ 1940)
  3. Open-Meteo Historical Forecast API -> Kho dự báo cũ (từ 2021) cho hiệu chỉnh ML-1 & phát lại trận lũ
  4. Open-Meteo Flood API (GloFAS)      -> Lưu lượng sông mô phỏng 5 km (1984 -> dự báo 30 ngày + p25/p75)
  5. Open-Meteo Elevation API           -> Tra cao độ nhanh (tính năng "nhà tôi cao bao nhiêu?")
  6. OpenStreetMap (Overpass API)       -> Sông suối, đường, trường học, bệnh viện, nhà

Ghi nguồn bắt buộc:
  - Dữ liệu thời tiết/lũ/cao độ: Open-Meteo (https://open-meteo.com/), giấy phép CC BY 4.0
  - Dữ liệu bản đồ/công trình: © OpenStreetMap contributors, giấy phép ODbL
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

# Đảm bảo in tiếng Việt không lỗi và hiển thị tức thì trên Windows PowerShell
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", line_buffering=True)

BASE_DIR = Path(__file__).resolve().parent
USER_AGENT = "FVM-KhanhHoa-Flood3D/1.0"

# ---------------------------------------------------------------------------
# Cấu hình các điểm đại diện Khánh Hòa (đồng bộ với hệ thống FVM 3D)
# ---------------------------------------------------------------------------
WEATHER_POINTS = [
    {"id": "nha_trang", "name": "TP. Nha Trang (Hạ lưu Sông Cái)", "lat": 12.2400, "lon": 109.1900},
    {"id": "vinh_phuong", "name": "Vĩnh Phương (Hạ lưu Sông Cái)", "lat": 12.2824, "lon": 109.1522},
    {"id": "dien_khanh", "name": "Diên Khánh (Trung - hạ lưu Sông Cái)", "lat": 12.2611, "lon": 109.0944},
    {"id": "dong_trang", "name": "Đồng Trăng - Khánh Vĩnh (Thượng lưu Sông Cái)", "lat": 12.2533, "lon": 108.8167},
    {"id": "ninh_hoa", "name": "Ninh Hòa (Sông Dinh)", "lat": 12.4883, "lon": 109.1167},
    {"id": "cam_ranh", "name": "Cam Ranh", "lat": 11.9214, "lon": 109.1591},
    {"id": "van_ninh", "name": "Vạn Ninh", "lat": 12.7100, "lon": 109.2200},
    {"id": "phan_rang", "name": "Phan Rang (Hạ lưu Sông Cái PR)", "lat": 11.5767, "lon": 108.9750},
]

# Tọa độ 4 lưu vực cốt lõi cho chuỗi ERA5 daily 1940 -> nay
ERA5_LONG_TERM_POINTS = [
    {"id": "nha_trang", "name": "Nha Trang (Hạ lưu Sông Cái)", "lat": 12.2400, "lon": 109.1900},
    {"id": "dong_trang", "name": "Đồng Trăng (Thượng lưu Sông Cái)", "lat": 12.2533, "lon": 108.8167},
    {"id": "ninh_hoa", "name": "Ninh Hòa (Sông Dinh)", "lat": 12.4883, "lon": 109.1167},
    {"id": "phan_rang", "name": "Phan Rang (Sông Cái PR)", "lat": 11.5767, "lon": 108.9750},
]

# Tọa độ đã căn chỉnh đúng tâm ô lưới sông 5 km của GloFAS (không bị null ngoài biển)
GLOFAS_RIVER_POINTS = [
    {"id": "song_cai_ha_luu", "name": "Sông Cái Nha Trang (Hạ lưu - Vĩnh Phương/Diên Điền)", "lat": 12.275, "lon": 109.125},
    {"id": "song_cai_dien_khanh", "name": "Sông Cái Nha Trang (Trung lưu - Diên Khánh)", "lat": 12.275, "lon": 109.075},
    {"id": "song_cai_dong_trang", "name": "Sông Cái Nha Trang (Thượng lưu - Đồng Trăng)", "lat": 12.275, "lon": 108.825},
    {"id": "song_dinh_ninh_hoa", "name": "Sông Dinh (Ninh Hòa)", "lat": 12.475, "lon": 109.125},
    {"id": "song_cai_phan_rang", "name": "Sông Cái Phan Rang (Trung - hạ lưu)", "lat": 11.625, "lon": 108.875},
]

# Danh sách điểm tra cao độ (bao gồm trạm + trung tâm đô thị + điểm mẫu "nhà tôi cao bao nhiêu?")
ELEVATION_POINTS = WEATHER_POINTS + [
    {"id": "khanh_son", "name": "Khánh Sơn (Miền núi)", "lat": 12.0350, "lon": 108.9100},
    {"id": "tan_my", "name": "Trạm Tân Mỹ (Ninh Sơn)", "lat": 11.8633, "lon": 108.8400},
    {"id": "ba_thap", "name": "Trạm Ba Tháp (Sông Lu)", "lat": 11.5450, "lon": 109.0283},
    {"id": "hon_ba", "name": "Đỉnh Hòn Bà (Lưu vực nguồn)", "lat": 12.1167, "lon": 108.9500},
]

# Khung tọa độ Khánh Hòa (South, West, North, East) cho Overpass API
KHANH_HOA_BBOX = (11.80, 108.60, 12.90, 109.50)
# Khung vùng trũng hạ lưu Sông Cái Nha Trang cho lớp nhà/công trình (tránh quá tải Overpass)
NHATRANG_LOWER_BBOX = (12.23, 109.13, 12.29, 109.20)

OVERPASS_ENDPOINTS = [
    "https://overpass.openstreetmap.fr/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter",
    "https://z.overpass-api.de/api/interpreter",
]


# ---------------------------------------------------------------------------
# Tiện ích HTTP + lưu tệp + ghi manifest
# ---------------------------------------------------------------------------
def http_get_json(url: str, timeout: int = 90, retries: int = 4) -> Any:
    last_err: Exception | None = None
    for attempt in range(1, retries + 1):
        sleep_s = 3.0 * attempt
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw = resp.read().decode("utf-8")
                return json.loads(raw)
        except urllib.error.HTTPError as e:
            body = ""
            try:
                body = e.read().decode("utf-8", errors="replace")[:300]
            except Exception:
                pass
            last_err = RuntimeError(f"HTTP {e.code} {e.reason}: {body}")
            # Không retry các lỗi 400 (sai tham số) hoặc đã vượt hạn mức giờ/ngày của Open-Meteo
            if e.code < 500 and e.code != 429:
                raise last_err
            if e.code == 429:
                if "Daily API request limit" in body or "Hourly API request limit" in body:
                    raise last_err
                sleep_s = 12.0 * attempt
        except Exception as e:
            last_err = e
            sleep_s = 6.0 * attempt
        if attempt < retries:
            print(f"    ↻ Thử lại lần {attempt + 1}/{retries} sau {sleep_s:.0f}s ({last_err})...", flush=True)
            time.sleep(sleep_s)
    raise RuntimeError(f"Gọi API thất bại sau {retries} lần: {last_err}")


def http_post_overpass(query: str, timeout: int = 90, rounds: int = 2) -> tuple[str, dict[str, Any]]:
    encoded = urllib.parse.urlencode({"data": query}).encode("utf-8")
    errors: list[str] = []
    for round_idx in range(1, rounds + 1):
        for endpoint in OVERPASS_ENDPOINTS:
            try:
                req = urllib.request.Request(
                    endpoint,
                    data=encoded,
                    headers={
                        "User-Agent": USER_AGENT,
                        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
                        "Accept": "application/json",
                    },
                )
                with urllib.request.urlopen(req, timeout=timeout) as resp:
                    raw = resp.read().decode("utf-8", errors="replace").strip()
                    if not raw.startswith("{"):
                        raise ValueError(f"Phản hồi không phải JSON (preview: {raw[:100]!r})")
                    data = json.loads(raw)
                    if "elements" not in data:
                        raise ValueError("JSON trả về thiếu trường 'elements'")
                    return endpoint, data
            except Exception as e:
                errors.append(f"[vòng {round_idx}] {endpoint} -> {e}")
                time.sleep(3.0)
        if round_idx < rounds:
            print(f"    ↻ Overpass đang bận, chờ 12s trước vòng thử {round_idx + 1}/{rounds}...", flush=True)
            time.sleep(12.0)
    raise RuntimeError("Tất cả mirror Overpass đều thất bại:\n  - " + "\n  - ".join(errors))


def save_json(rel_path: str, payload: Any) -> tuple[Path, int]:
    out_path = BASE_DIR / rel_path
    out_path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    out_path.write_text(text, encoding="utf-8")
    return out_path, out_path.stat().st_size


def format_size(num_bytes: int) -> str:
    if num_bytes < 1024:
        return f"{num_bytes} B"
    if num_bytes < 1024 * 1024:
        return f"{num_bytes / 1024:.1f} KB"
    return f"{num_bytes / (1024 * 1024):.2f} MB"


def build_url(base: str, params: dict[str, Any]) -> str:
    return f"{base}?{urllib.parse.urlencode(params)}"


def iter_date_chunks(start_str: str, end_str: str, chunk_years: int = 20) -> list[tuple[str, str]]:
    start_d = dt.date.fromisoformat(start_str)
    end_d = dt.date.fromisoformat(end_str)
    chunks: list[tuple[str, str]] = []
    cur = start_d
    while cur <= end_d:
        try:
            nxt = cur.replace(year=cur.year + chunk_years) - dt.timedelta(days=1)
        except ValueError:
            nxt = dt.date(cur.year + chunk_years, 2, 28)
        if nxt > end_d:
            nxt = end_d
        chunks.append((cur.isoformat(), nxt.isoformat()))
        cur = nxt + dt.timedelta(days=1)
    return chunks


def fetch_chunked_daily(
    base_url: str,
    base_params: dict[str, Any],
    start_str: str,
    end_str: str,
    chunk_years: int = 20,
    timeout: int = 60,
) -> tuple[list[str], list[dict[str, Any]]]:
    """Tải chuỗi daily dài hạn theo từng đoạn chunk_years năm rồi ghép nối liền mạch theo từng điểm."""
    chunks = iter_date_chunks(start_str, end_str, chunk_years=chunk_years)
    urls: list[str] = []
    merged: list[dict[str, Any]] | None = None

    for idx, (c_start, c_end) in enumerate(chunks, 1):
        params = {**base_params, "start_date": c_start, "end_date": c_end}
        url = build_url(base_url, params)
        urls.append(url)
        print(f"    · Đoạn {idx}/{len(chunks)}: {c_start} -> {c_end}...", flush=True)
        raw = http_get_json(url, timeout=timeout)
        items = raw if isinstance(raw, list) else [raw]
        if merged is None:
            merged = items
        else:
            for acc, inc in zip(merged, items):
                acc_daily = acc.get("daily", {})
                inc_daily = inc.get("daily", {})
                for k, v in inc_daily.items():
                    if isinstance(v, list):
                        acc_daily.setdefault(k, []).extend(v)
        time.sleep(0.4)

    return urls, (merged or [])


def wrap_batch(api_id: int, api_name: str, url: str, points: list[dict[str, Any]], raw: Any, attribution: str, extra: dict[str, Any] | None = None) -> dict[str, Any]:
    items = raw if isinstance(raw, list) else [raw]
    records = []
    for pt, item in zip(points, items):
        records.append({"point": pt, "response": item})
    meta: dict[str, Any] = {
        "api_number": api_id,
        "api_name": api_name,
        "fetched_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
        "request_url": url,
        "point_count": len(records),
        "attribution": attribution,
    }
    if extra:
        meta.update(extra)
    return {"meta": meta, "records": records}


# ---------------------------------------------------------------------------
# 1. Open-Meteo Forecast API
# ---------------------------------------------------------------------------
def fetch_api_1_forecast() -> list[dict[str, Any]]:
    print("\n[1/6] Open-Meteo Forecast API (dự báo mưa, độ ẩm đất, gió đa mô hình tới 16 ngày)...")
    lats = ",".join(str(p["lat"]) for p in WEATHER_POINTS)
    lons = ",".join(str(p["lon"]) for p in WEATHER_POINTS)
    entries = []

    # 1a. Dự báo theo giờ đa mô hình (ECMWF IFS 0.25° + GFS Seamless, 16 ngày)
    url_hourly = build_url(
        "https://api.open-meteo.com/v1/forecast",
        {
            "latitude": lats,
            "longitude": lons,
            "hourly": "precipitation,rain,soil_moisture_0_to_1cm,soil_moisture_1_to_3cm,wind_speed_10m,wind_gusts_10m,temperature_2m",
            "models": "ecmwf_ifs025,gfs_seamless",
            "forecast_days": 16,
            "timezone": "Asia/Ho_Chi_Minh",
        },
    )
    raw_hourly = http_get_json(url_hourly)
    rel_hourly = "01_open_meteo_forecast/forecast_hourly_ecmwf_gfs_16d.json"
    _, size_h = save_json(
        rel_hourly,
        wrap_batch(
            1,
            "Open-Meteo Forecast API (Hourly Multi-Model 16d)",
            url_hourly,
            WEATHER_POINTS,
            raw_hourly,
            "Weather data by Open-Meteo.com (CC BY 4.0)",
            {"models": ["ecmwf_ifs025", "gfs_seamless"], "forecast_days": 16},
        ),
    )
    print(f"  ✓ {rel_hourly} ({format_size(size_h)})")
    entries.append({"api": 1, "file": rel_hourly, "bytes": size_h, "url": url_hourly, "status": "ok"})

    # 1b. Tổng hợp theo ngày 16 ngày (mưa ngày, gió giật cực đại, nhiệt độ)
    url_daily = build_url(
        "https://api.open-meteo.com/v1/forecast",
        {
            "latitude": lats,
            "longitude": lons,
            "daily": "precipitation_sum,rain_sum,precipitation_hours,wind_speed_10m_max,wind_gusts_10m_max,temperature_2m_max,temperature_2m_min",
            "models": "ecmwf_ifs025,gfs_seamless",
            "forecast_days": 16,
            "timezone": "Asia/Ho_Chi_Minh",
        },
    )
    raw_daily = http_get_json(url_daily)
    rel_daily = "01_open_meteo_forecast/forecast_daily_16d.json"
    _, size_d = save_json(
        rel_daily,
        wrap_batch(
            1,
            "Open-Meteo Forecast API (Daily 16d)",
            url_daily,
            WEATHER_POINTS,
            raw_daily,
            "Weather data by Open-Meteo.com (CC BY 4.0)",
            {"models": ["ecmwf_ifs025", "gfs_seamless"], "forecast_days": 16},
        ),
    )
    print(f"  ✓ {rel_daily} ({format_size(size_d)})")
    entries.append({"api": 1, "file": rel_daily, "bytes": size_d, "url": url_daily, "status": "ok"})
    return entries


# ---------------------------------------------------------------------------
# 2. Open-Meteo Historical Weather API (ERA5 từ 1940)
# ---------------------------------------------------------------------------
def fetch_api_2_historical_weather(era5_start: str) -> list[dict[str, Any]]:
    print(f"\n[2/6] Open-Meteo Historical Weather API (ERA5 từ {era5_start} đến gần hiện tại)...")
    # ERA5 archive thường trễ ~5 ngày so với hiện tại
    end_dt = dt.date.today() - dt.timedelta(days=5)
    end_str = end_dt.isoformat()
    recent_start_str = (end_dt - dt.timedelta(days=365)).isoformat()
    entries = []

    # 2a. Chuỗi ngày dài hạn ERA5 (mặc định từ 1940-01-01) cho 4 lưu vực chính
    # Gọi từng điểm theo đoạn 25 năm để phản hồi nhanh (~2-4s/lượt), không gây quá tải Open-Meteo Archive
    daily_records: list[dict[str, Any]] = []
    daily_urls: list[str] = []
    for pt in ERA5_LONG_TERM_POINTS:
        print(f"  → ERA5 daily ({pt['name']}):", flush=True)
        pt_urls, pt_merged = fetch_chunked_daily(
            "https://archive-api.open-meteo.com/v1/archive",
            {
                "latitude": pt["lat"],
                "longitude": pt["lon"],
                "daily": "precipitation_sum,rain_sum,wind_speed_10m_max,temperature_2m_mean",
                "timezone": "Asia/Ho_Chi_Minh",
            },
            start_str=era5_start,
            end_str=end_str,
            chunk_years=25,
            timeout=90,
        )
        daily_urls.extend(pt_urls)
        daily_records.append({"point": pt, "response": pt_merged[0]})
        time.sleep(1.0)

    rel_daily = f"02_open_meteo_historical_weather/era5_daily_{era5_start[:4]}_{end_str[:4]}.json"
    _, size_d = save_json(
        rel_daily,
        {
            "meta": {
                "api_number": 2,
                "api_name": "Open-Meteo Historical Weather API (ERA5 Daily Long-Term)",
                "fetched_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
                "request_url": daily_urls[0],
                "point_count": len(daily_records),
                "start_date": era5_start,
                "end_date": end_str,
                "chunk_urls": daily_urls,
                "attribution": "ERA5 reanalysis via Open-Meteo.com (CC BY 4.0)",
            },
            "records": daily_records,
        },
    )
    print(f"  ✓ {rel_daily} ({format_size(size_d)})")
    entries.append({"api": 2, "file": rel_daily, "bytes": size_d, "url": daily_urls[0], "status": "ok"})

    # 2b. Chuỗi theo giờ gần đây (1 năm gần nhất: mưa + độ ẩm đất + gió) cho 4 điểm cốt lõi
    lats_lt = ",".join(str(p["lat"]) for p in ERA5_LONG_TERM_POINTS)
    lons_lt = ",".join(str(p["lon"]) for p in ERA5_LONG_TERM_POINTS)
    url_recent = build_url(
        "https://archive-api.open-meteo.com/v1/archive",
        {
            "latitude": lats_lt,
            "longitude": lons_lt,
            "start_date": recent_start_str,
            "end_date": end_str,
            "hourly": "precipitation,rain,soil_moisture_0_to_7cm,soil_moisture_7_to_28cm,wind_speed_10m",
            "timezone": "Asia/Ho_Chi_Minh",
        },
    )
    raw_recent = http_get_json(url_recent, timeout=120)
    rel_recent = "02_open_meteo_historical_weather/era5_hourly_recent_1y.json"
    _, size_r = save_json(
        rel_recent,
        wrap_batch(
            2,
            "Open-Meteo Historical Weather API (ERA5 Hourly Recent 1Y)",
            url_recent,
            ERA5_LONG_TERM_POINTS,
            raw_recent,
            "ERA5 reanalysis via Open-Meteo.com (CC BY 4.0)",
            {"start_date": recent_start_str, "end_date": end_str},
        ),
    )
    print(f"  ✓ {rel_recent} ({format_size(size_r)})")
    entries.append({"api": 2, "file": rel_recent, "bytes": size_r, "url": url_recent, "status": "ok"})

    # 2c. Chuỗi theo giờ trận lũ lịch sử bão Damrey (11/2017) cho toàn bộ 8 điểm
    lats_all = ",".join(str(p["lat"]) for p in WEATHER_POINTS)
    lons_all = ",".join(str(p["lon"]) for p in WEATHER_POINTS)
    url_damrey = build_url(
        "https://archive-api.open-meteo.com/v1/archive",
        {
            "latitude": lats_all,
            "longitude": lons_all,
            "start_date": "2017-11-01",
            "end_date": "2017-11-15",
            "hourly": "precipitation,rain,soil_moisture_0_to_7cm,soil_moisture_7_to_28cm,wind_speed_10m",
            "timezone": "Asia/Ho_Chi_Minh",
        },
    )
    raw_damrey = http_get_json(url_damrey, timeout=90)
    rel_damrey = "02_open_meteo_historical_weather/era5_hourly_flood_damrey_2017.json"
    _, size_dm = save_json(
        rel_damrey,
        wrap_batch(
            2,
            "Open-Meteo Historical Weather API (ERA5 Hourly - Damrey 2017)",
            url_damrey,
            WEATHER_POINTS,
            raw_damrey,
            "ERA5 reanalysis via Open-Meteo.com (CC BY 4.0)",
            {"event": "Bão số 12 Damrey (11/2017)", "start_date": "2017-11-01", "end_date": "2017-11-15"},
        ),
    )
    print(f"  ✓ {rel_damrey} ({format_size(size_dm)})")
    entries.append({"api": 2, "file": rel_damrey, "bytes": size_dm, "url": url_damrey, "status": "ok"})
    return entries


# ---------------------------------------------------------------------------
# 3. Open-Meteo Historical Forecast API (kho dự báo cũ từ 2021)
# ---------------------------------------------------------------------------
def fetch_api_3_historical_forecast() -> list[dict[str, Any]]:
    print("\n[3/6] Open-Meteo Historical Forecast API (kho dự báo cũ từ 2021 để hiệu chỉnh ML-1 & phát lại trận lũ)...")
    # Chọn 4 điểm lưu vực cốt lõi để tối ưu hạn mức miễn phí Open-Meteo
    pts = ERA5_LONG_TERM_POINTS
    lats = ",".join(str(p["lat"]) for p in pts)
    lons = ",".join(str(p["lon"]) for p in pts)
    today_str = dt.date.today().isoformat()
    recent_30_str = (dt.date.today() - dt.timedelta(days=30)).isoformat()
    entries = []

    windows = [
        ("historical_forecast_flood_season_2024.json", "2024-11-01", "2024-12-31", "Mùa mưa lũ 2024 (hiệu chỉnh ML-1 & phát lại)"),
        ("historical_forecast_flood_season_2025.json", "2025-11-01", "2025-12-31", "Mùa mưa lũ 2025 (hiệu chỉnh ML-1 & phát lại)"),
        ("historical_forecast_recent_30d.json", recent_30_str, today_str, "30 ngày gần nhất"),
    ]

    for filename, start_d, end_d, note in windows:
        url = build_url(
            "https://historical-forecast-api.open-meteo.com/v1/forecast",
            {
                "latitude": lats,
                "longitude": lons,
                "start_date": start_d,
                "end_date": end_d,
                "hourly": "precipitation,rain,soil_moisture_0_to_1cm,wind_speed_10m",
                "models": "gfs_seamless",
                "timezone": "Asia/Ho_Chi_Minh",
            },
        )
        raw = http_get_json(url, timeout=90)
        rel = f"03_open_meteo_historical_forecast/{filename}"
        _, sz = save_json(
            rel,
            wrap_batch(
                3,
                "Open-Meteo Historical Forecast API",
                url,
                pts,
                raw,
                "Historical forecast archive by Open-Meteo.com (CC BY 4.0)",
                {"start_date": start_d, "end_date": end_d, "note": note},
            ),
        )
        print(f"  ✓ {rel} ({format_size(sz)})")
        entries.append({"api": 3, "file": rel, "bytes": sz, "url": url, "status": "ok"})
    return entries


# ---------------------------------------------------------------------------
# 4. Open-Meteo Flood API (GloFAS 5 km, từ 1984 -> dự báo)
# ---------------------------------------------------------------------------
def fetch_api_4_flood_glofas() -> list[dict[str, Any]]:
    print("\n[4/6] Open-Meteo Flood API - GloFAS (lưu lượng sông 5 km, từ 1984 & dự báo kèm p25/p75)...")
    lats = ",".join(str(p["lat"]) for p in GLOFAS_RIVER_POINTS)
    lons = ",".join(str(p["lon"]) for p in GLOFAS_RIVER_POINTS)
    today_str = dt.date.today().isoformat()
    entries = []

    # 4a. Dự báo + quá khứ gần đây kèm phân vị bất định (p25, p75, mean, median, min, max)
    url_fc = build_url(
        "https://flood-api.open-meteo.com/v1/flood",
        {
            "latitude": lats,
            "longitude": lons,
            "daily": "river_discharge,river_discharge_mean,river_discharge_median,river_discharge_max,river_discharge_min,river_discharge_p25,river_discharge_p75",
            "past_days": 30,
            "forecast_days": 30,
            "ensemble": "true",
        },
    )
    raw_fc = http_get_json(url_fc, timeout=60)
    rel_fc = "04_open_meteo_flood_glofas/glofas_forecast_ensemble_30d.json"
    _, sz_fc = save_json(
        rel_fc,
        wrap_batch(
            4,
            "Open-Meteo Flood API (GloFAS Ensemble 30d Past + 30d Forecast)",
            url_fc,
            GLOFAS_RIVER_POINTS,
            raw_fc,
            "GloFAS v4 river discharge via Open-Meteo.com (CC BY 4.0) - Lưu lượng mô phỏng, không phải đo thực",
            {"past_days": 30, "forecast_days": 30, "ensemble": True},
        ),
    )
    print(f"  ✓ {rel_fc} ({format_size(sz_fc)})")
    entries.append({"api": 4, "file": rel_fc, "bytes": sz_fc, "url": url_fc, "status": "ok"})

    # 4b. Chuỗi lịch sử GloFAS từ 1984 đến nay (chia đoạn 20 năm rồi ghép để tính ngưỡng chu kỳ lặp 2 / 5 / 20 năm)
    urls_hist, merged_hist = fetch_chunked_daily(
        "https://flood-api.open-meteo.com/v1/flood",
        {
            "latitude": lats,
            "longitude": lons,
            "daily": "river_discharge",
        },
        start_str="1984-01-01",
        end_str=today_str,
        chunk_years=20,
        timeout=60,
    )
    rel_hist = f"04_open_meteo_flood_glofas/glofas_historical_1984_{today_str[:4]}.json"
    _, sz_hist = save_json(
        rel_hist,
        wrap_batch(
            4,
            "Open-Meteo Flood API (GloFAS Historical 1984-Present)",
            urls_hist[0],
            GLOFAS_RIVER_POINTS,
            merged_hist,
            "GloFAS v4 historical reanalysis via Open-Meteo.com (CC BY 4.0) - Lưu lượng mô phỏng",
            {"start_date": "1984-01-01", "end_date": today_str, "chunk_urls": urls_hist},
        ),
    )
    print(f"  ✓ {rel_hist} ({format_size(sz_hist)})")
    entries.append({"api": 4, "file": rel_hist, "bytes": sz_hist, "url": urls_hist[0], "status": "ok"})
    return entries


# ---------------------------------------------------------------------------
# 5. Open-Meteo Elevation API (tra cao độ nhanh)
# ---------------------------------------------------------------------------
def fetch_api_5_elevation(custom_point: tuple[float, float] | None = None) -> list[dict[str, Any]]:
    print("\n[5/6] Open-Meteo Elevation API (tra cao độ nhanh - tính năng 'nhà tôi cao bao nhiêu?')...")
    points = list(ELEVATION_POINTS)
    if custom_point is not None:
        points.append({"id": "custom_point", "name": "Điểm người dùng tra cứu", "lat": custom_point[0], "lon": custom_point[1]})

    lats = ",".join(str(p["lat"]) for p in points)
    lons = ",".join(str(p["lon"]) for p in points)
    url = build_url("https://api.open-meteo.com/v1/elevation", {"latitude": lats, "longitude": lons})
    raw = http_get_json(url, timeout=30)
    elevations = raw.get("elevation", [])

    results = []
    for pt, elev in zip(points, elevations):
        results.append({**pt, "elevation_m": elev})

    rel = "05_open_meteo_elevation/elevation_khanhhoa_points.json"
    payload = {
        "meta": {
            "api_number": 5,
            "api_name": "Open-Meteo Elevation API (Copernicus DEM 90m)",
            "fetched_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "request_url": url,
            "point_count": len(results),
            "attribution": "Elevation data by Open-Meteo.com / Copernicus DEM (CC BY 4.0)",
        },
        "points": results,
    }
    _, sz = save_json(rel, payload)
    print(f"  ✓ {rel} ({format_size(sz)}, {len(results)} điểm)")
    return [{"api": 5, "file": rel, "bytes": sz, "url": url, "status": "ok"}]


# ---------------------------------------------------------------------------
# 6. OpenStreetMap (Overpass API)
# ---------------------------------------------------------------------------
def fetch_api_6_osm_overpass(skip_existing: bool = False) -> list[dict[str, Any]]:
    print("\n[6/6] OpenStreetMap - Overpass API (sông suối, đường, trường học, bệnh viện, nhà)...")
    s, w, n, e = KHANH_HOA_BBOX
    bs, bw, bn, be = NHATRANG_LOWER_BBOX
    bbox_str = f"{s},{w},{n},{e}"
    bldg_bbox_str = f"{bs},{bw},{bn},{be}"

    queries = [
        (
            "06_osm_overpass/osm_waterways_khanhhoa.json",
            "Sông, suối, kênh rạch Khánh Hòa",
            f'[out:json][timeout:60];(way["waterway"~"river|stream|canal"]({bbox_str}););out geom;',
        ),
        (
            "06_osm_overpass/osm_schools_hospitals_khanhhoa.json",
            "Trường học, bệnh viện, phòng khám, trạm y tế Khánh Hòa",
            f'[out:json][timeout:60];(node["amenity"~"school|hospital|clinic|doctors"]({bbox_str});way["amenity"~"school|hospital|clinic|doctors"]({bbox_str}););out center;',
        ),
        (
            "06_osm_overpass/osm_roads_khanhhoa.json",
            "Hệ thống đường giao thông chính Khánh Hòa",
            f'[out:json][timeout:60];(way["highway"~"motorway|trunk|primary|secondary|tertiary"]({bbox_str}););out geom;',
        ),
        (
            "06_osm_overpass/osm_buildings_nhatrang_lower.json",
            "Nhà & công trình vùng trũng hạ lưu Sông Cái Nha Trang",
            f'[out:json][timeout:60];(way["building"]({bldg_bbox_str}););out center;',
        ),
    ]

    entries = []
    for rel, desc, query in queries:
        existing_path = BASE_DIR / rel
        if skip_existing and existing_path.exists() and existing_path.stat().st_size > 100:
            sz = existing_path.stat().st_size
            print(f"  ↷ Bỏ qua (đã có): {rel} ({format_size(sz)})")
            entries.append({"api": 6, "file": rel, "bytes": sz, "url": "cached", "status": "ok"})
            continue
        endpoint_used, data = http_post_overpass(query, timeout=90)
        count = len(data.get("elements", []))
        wrapped = {
            "meta": {
                "api_number": 6,
                "api_name": f"OpenStreetMap Overpass API - {desc}",
                "fetched_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
                "endpoint_used": endpoint_used,
                "overpass_query": query,
                "element_count": count,
                "attribution": "© OpenStreetMap contributors (ODbL)",
            },
            "data": data,
        }
        _, sz = save_json(rel, wrapped)
        print(f"  ✓ {rel} ({format_size(sz)}, {count} đối tượng OSM via {urllib.parse.urlparse(endpoint_used).netloc})")
        entries.append({"api": 6, "file": rel, "bytes": sz, "url": endpoint_used, "elements": count, "status": "ok"})
        # Tôn trọng giới hạn tốc độ & slot cooldown của Overpass công cộng
        time.sleep(4.0)
    return entries


# ---------------------------------------------------------------------------
# Entrypoint
# ---------------------------------------------------------------------------
def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Gọi toàn bộ 6 API miễn phí cho dự án lũ lụt Khánh Hòa và lưu vào du_lieu_api/")
    parser.add_argument(
        "--only",
        type=str,
        default="1,2,3,4,5,6",
        help="Chỉ chạy các API theo số thứ tự, phân tách bằng dấu phẩy (mặc định: 1,2,3,4,5,6)",
    )
    parser.add_argument(
        "--era5-start",
        type=str,
        default="2015-01-01",
        help="Ngày bắt đầu chuỗi ERA5 ngày cho API #2 (mặc định: 2015-01-01 để tiết kiệm hạn mức; hỗ trợ từ 1940-01-01)",
    )
    parser.add_argument(
        "--elevation-point",
        type=str,
        default="",
        help="Tọa độ bổ sung 'LAT,LON' để tra nhanh cao độ ở API #5 (ví dụ: 12.245,109.185)",
    )
    parser.add_argument(
        "--skip-existing",
        action="store_true",
        help="Bỏ qua các tệp OSM đã tải sẵn trên đĩa",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    selected = {int(x.strip()) for x in args.only.split(",") if x.strip()}

    custom_pt: tuple[float, float] | None = None
    if args.elevation_point:
        lat_s, lon_s = args.elevation_point.split(",")
        custom_pt = (float(lat_s.strip()), float(lon_s.strip()))

    started = time.perf_counter()
    print("=" * 72)
    print("  THU THẬP DỮ LIỆU TỪ 6 API MIỄN PHÍ -> THƯ MỤC du_lieu_api/")
    print("=" * 72)
    print(f"  Thư mục đích : {BASE_DIR}")
    print(f"  Các API chạy : {sorted(selected)}")

    all_entries: list[dict[str, Any]] = []
    errors: list[dict[str, Any]] = []

    runners = [
        (1, lambda: fetch_api_1_forecast()),
        (2, lambda: fetch_api_2_historical_weather(args.era5_start)),
        (3, lambda: fetch_api_3_historical_forecast()),
        (4, lambda: fetch_api_4_flood_glofas()),
        (5, lambda: fetch_api_5_elevation(custom_pt)),
        (6, lambda: fetch_api_6_osm_overpass(skip_existing=args.skip_existing)),
    ]

    for api_num, fn in runners:
        if api_num not in selected:
            continue
        try:
            all_entries.extend(fn())
        except Exception as exc:
            print(f"  ✗ API #{api_num} gặp lỗi: {exc}", file=sys.stderr)
            errors.append({"api": api_num, "error": str(exc)})

    elapsed = time.perf_counter() - started
    manifest_path = BASE_DIR / "manifest.json"
    # Nếu chạy riêng lẻ (--only), giữ lại danh sách tệp của các API khác đã tải trước đó
    merged_files: dict[str, dict[str, Any]] = {}
    if manifest_path.exists():
        try:
            old_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            for old_item in old_manifest.get("files", []):
                if old_item.get("api") not in selected and (BASE_DIR / old_item["file"]).exists():
                    merged_files[old_item["file"]] = old_item
        except Exception:
            pass
    for item in all_entries:
        merged_files[item["file"]] = item

    final_files = sorted(merged_files.values(), key=lambda x: (x.get("api", 99), x.get("file", "")))
    total_bytes = sum(item.get("bytes", 0) for item in final_files)

    manifest = {
        "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
        "duration_seconds": round(elapsed, 2),
        "selected_apis": sorted(selected),
        "files_count": len(final_files),
        "total_bytes": total_bytes,
        "total_size_human": format_size(total_bytes),
        "errors": errors,
        "files": final_files,
        "attributions": [
            "Open-Meteo Weather, Historical, Historical Forecast, Flood (GloFAS) & Elevation APIs — CC BY 4.0 (https://open-meteo.com/)",
            "OpenStreetMap data via Overpass API — © OpenStreetMap contributors (ODbL)",
        ],
    }
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    print("\n" + "=" * 72)
    print(f"  HOÀN TẤT trong {elapsed:.1f}s | Đã lưu {len(all_entries)} tệp ({format_size(total_bytes)})")
    print(f"  Sổ dữ liệu (manifest): {manifest_path}")
    if errors:
        print(f"  ⚠ Có {len(errors)} API lỗi — xem chi tiết trong manifest.json")
        return 1
    print("  ✓ Tất cả API được chọn đều thành công 100%!")
    print("=" * 72)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
