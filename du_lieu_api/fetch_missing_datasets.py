#!/usr/bin/env python3
"""
Tải bổ sung toàn bộ các nguồn dữ liệu mở MIỄN PHÍ (không cần tài khoản / không cần AWS CLI)
còn thiếu theo Checklist KHKT Bản đồ 3D & Cảnh báo lũ Khánh Hòa vào thư mục du_lieu_api/.

Bao gồm:
  07. Open-Meteo Marine API         -> Mực nước biển (sea_level_height_msl), sóng, dòng chảy 4 vịnh Khánh Hòa (tính năng triều cường)
  08. NASA POWER API (1981–2026)    -> Mưa vệ tinh (PRECTOTCORR), độ ẩm đất (GWETTOP/GWETROOT), gió cho 4 lưu vực cốt lõi
  09. AWS Terrarium & NASA GIBS     -> Tile mẫu Terrarium 3D + cấu hình WMTS NASA GIBS (IMERG, MODIS, VIIRS)
  10. ESA WorldCover 10m (AWS S3)   -> 2 ô GeoTIFF 10m (N09E108 & N12E108) phủ trọn Khánh Hòa (mặc định tải về máy)
  11. Copernicus DEM GLO-30 (AWS)   -> Danh mục 4 ô 1°×1° + tải ô N12_00_E109_00 (Nha Trang–Ninh Hòa) để đối chứng DSM vs FABDEM
  12. JRC Global Surface Water      -> Danh mục link tải trực tiếp từ Google Cloud Storage (thêm --download-jrc để tải 96.6 MB)
  13. Sự kiện lũ (GDACS + Khánh Hòa)-> API GDACS + Bảng nhãn mạnh sự kiện lũ Khánh Hòa (JSON + CSV) cho ML-3 & đối chứng

Chỉ dùng thư viện chuẩn Python 3 (0 thư viện ngoài).
"""

from __future__ import annotations

import argparse
import csv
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

BASE_DIR = Path(__file__).resolve().parent
USER_AGENT = "FVM-KhanhHoa-Flood3D/1.0"

COASTAL_BAYS = [
    {"id": "vinh_nha_trang", "name": "Vịnh Nha Trang (Cửa Sông Cái)", "lat": 12.240, "lon": 109.220},
    {"id": "vinh_van_phong", "name": "Vịnh Vân Phong / Ninh Hòa", "lat": 12.500, "lon": 109.250},
    {"id": "vinh_cam_ranh", "name": "Vịnh Cam Ranh", "lat": 11.900, "lon": 109.200},
    {"id": "vinh_phan_rang", "name": "Vịnh Phan Rang (Cửa Sông Cái PR)", "lat": 11.550, "lon": 109.050},
]

NASA_POWER_BASINS = [
    {"id": "nha_trang", "name": "Nha Trang (Hạ lưu Sông Cái)", "lat": 12.2400, "lon": 109.1900},
    {"id": "dong_trang", "name": "Đồng Trăng (Thượng lưu Sông Cái)", "lat": 12.2533, "lon": 108.8167},
    {"id": "ninh_hoa", "name": "Ninh Hòa (Sông Dinh)", "lat": 12.4883, "lon": 109.1167},
    {"id": "phan_rang", "name": "Phan Rang (Sông Cái PR)", "lat": 11.5767, "lon": 108.9750},
]

ESA_WORLDCOVER_TILES = [
    (
        "ESA_WorldCover_10m_2021_v200_N09E108_Map.tif",
        "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N09E108_Map.tif",
        "Phủ Nam Khánh Hòa (Cam Ranh, Phan Rang, Ninh Phước, Cà Ná: 9°N–12°N, 108°E–111°E)",
    ),
    (
        "ESA_WorldCover_10m_2021_v200_N12E108_Map.tif",
        "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N12E108_Map.tif",
        "Phủ Bắc & Trung Khánh Hòa (Nha Trang, Diên Khánh, Khánh Vĩnh, Ninh Hòa, Vạn Ninh: 12°N–15°N, 108°E–111°E)",
    ),
]

COPERNICUS_DEM_TILES = [
    ("N12_00_E109_00", "https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/Copernicus_DSM_COG_10_N12_00_E109_00_DEM/Copernicus_DSM_COG_10_N12_00_E109_00_DEM.tif", "Nha Trang – Diên Khánh – Ninh Hòa – Vạn Ninh (~13.9 MB)"),
    ("N12_00_E108_00", "https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/Copernicus_DSM_COG_10_N12_00_E108_00_DEM/Copernicus_DSM_COG_10_N12_00_E108_00_DEM.tif", "Thượng nguồn Khánh Vĩnh – Khánh Sơn – Đắk Lắk giáp ranh (~42.4 MB)"),
    ("N11_00_E109_00", "https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/Copernicus_DSM_COG_10_N11_00_E109_00_DEM/Copernicus_DSM_COG_10_N11_00_E109_00_DEM.tif", "Cam Ranh – Ven biển Đông Phan Rang (~4.3 MB)"),
    ("N11_00_E108_00", "https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/Copernicus_DSM_COG_10_N11_00_E108_00_DEM/Copernicus_DSM_COG_10_N11_00_E108_00_DEM.tif", "Tây Phan Rang – Ninh Sơn – Bác Ái – Cà Ná (~38.2 MB)"),
]

JRC_GSW_FILES = [
    ("occurrence_100E_20Nv1_4_2021.tif", "https://storage.googleapis.com/global-surface-water/downloads2021/occurrence/occurrence_100E_20Nv1_4_2021.tif", "Tần suất mặt nước 1984–2021 (0–100%), ô 100E–110E, 10N–20N (~96.6 MB)"),
    ("seasonality_100E_20Nv1_4_2021.tif", "https://storage.googleapis.com/global-surface-water/downloads2021/seasonality/seasonality_100E_20Nv1_4_2021.tif", "Tính mùa vụ mặt nước thường trực (số tháng có nước/năm)"),
]

# Bảng nhãn mạnh (Strong Labels) các trận lũ lịch sử lớn tại Khánh Hòa & Ninh Thuận (tổng hợp báo chí + KTTV + Sentinel-1)
KHANH_HOA_FLOOD_EVENTS = [
    {
        "event_id": "KH-2010-11",
        "start_date": "2010-10-30",
        "peak_date": "2010-11-02",
        "end_date": "2010-11-04",
        "name": "Lũ lịch sử cuối tháng 10 – đầu tháng 11/2010",
        "basins": ["Sông Cái Nha Trang", "Sông Dinh Ninh Hòa", "Sông Cái Phan Rang"],
        "severity": "extreme",
        "peak_notes": "Đồng Trăng 9.15m (vượt BĐ3), Phan Rang 8.65m, Tân Mỹ 11.2m; ngập diện rộng Diên Khánh, Nha Trang, Phan Rang",
        "sentinel1_available": False,
        "sources": ["Đài KTTV Nam Trung Bộ", "Báo Tuổi Trẻ / Nhân Dân 11/2010"],
    },
    {
        "event_id": "KH-2016-12",
        "start_date": "2016-12-12",
        "peak_date": "2016-12-15",
        "end_date": "2016-12-18",
        "name": "Mưa lũ lớn giữa tháng 12/2016 (Xả lũ hồ Đá Bàn & Suối Dầu)",
        "basins": ["Sông Dinh Ninh Hòa", "Sông Cái Nha Trang", "Sông Lu"],
        "severity": "major",
        "peak_notes": "Trạm Ninh Hòa đạt 6.88m (vượt BĐ3 0.38m); ngập sâu 1–2m tại Ninh Hòa, Vĩnh Phương, Diên Điền",
        "sentinel1_available": True,
        "sources": ["BCH PCTT&TKCN Khánh Hòa", "Báo Khánh Hòa 12/2016"],
    },
    {
        "event_id": "KH-2017-11-DAMREY",
        "start_date": "2017-11-03",
        "peak_date": "2017-11-05",
        "end_date": "2017-11-07",
        "name": "Bão số 12 Damrey & Lũ lịch sử tháng 11/2017",
        "basins": ["Sông Cái Nha Trang", "Sông Dinh Ninh Hòa", "Sông Cái Phan Rang"],
        "severity": "extreme",
        "peak_notes": "Mưa >350 mm, Đồng Trăng 12.18m (+1.18m trên BĐ3), Ninh Hòa 6.92m; vùng ngập Sentinel-1 SAR đo được 96.85 km²",
        "sentinel1_available": True,
        "sources": ["Sentinel-1A SAR Ground Truth (đã có trong public/data/flood/)", "Báo Chính phủ 11/2017"],
    },
    {
        "event_id": "KH-2018-11-TORAJI",
        "start_date": "2018-11-17",
        "peak_date": "2018-11-18",
        "end_date": "2018-11-20",
        "name": "Bão số 8 (Toraji) – Lũ quét & ngập đô thị cực đoan Nha Trang",
        "basins": ["Nội đô Nha Trang", "Sông Cái Nha Trang", "Cam Ranh"],
        "severity": "major",
        "peak_notes": "Mưa cường độ rất lớn trong vài giờ tại Nha Trang (~380 mm/24h), gây lũ quét, sạt lở Phước Đồng, Vĩnh Hòa và ngập sâu nội đô",
        "sentinel1_available": True,
        "sources": ["BCH PCTT&TKCN Khánh Hòa", "VnExpress / Tuổi Trẻ 11/2018"],
    },
    {
        "event_id": "KH-2020-11",
        "start_date": "2020-11-28",
        "peak_date": "2020-11-30",
        "end_date": "2020-12-02",
        "name": "Đợt mưa lũ lớn cuối tháng 11/2020 (Hạ lưu Vĩnh Phương – Diên Khánh)",
        "basins": ["Sông Cái Nha Trang", "Sông Dinh Ninh Hòa"],
        "severity": "major",
        "peak_notes": "Trạm Vĩnh Phương lập mốc 5.92m; ngập nhiều xã ven sông Cái (Vĩnh Trung, Vĩnh Thạnh, Vĩnh Ngọc, Diên An)",
        "sentinel1_available": True,
        "sources": ["Báo Khánh Hòa 11/2020", "Đài KTTV Nam Trung Bộ"],
    },
    {
        "event_id": "KH-2021-11",
        "start_date": "2021-11-27",
        "peak_date": "2021-11-30",
        "end_date": "2021-12-02",
        "name": "Mưa lũ cuối tháng 11/2021 (Đạt chuẩn phát lại Historical Forecast 2021+)",
        "basins": ["Sông Cái Nha Trang", "Sông Dinh Ninh Hòa", "Suối Quán Thẻ"],
        "severity": "major",
        "peak_notes": "Mưa 200–400 mm toàn tỉnh, ngập sâu Diên Khánh, Vĩnh Phương, Ninh Hòa và Quán Thẻ (4.35m)",
        "sentinel1_available": True,
        "sources": ["Báo Tuổi Trẻ 11/2021", "Open-Meteo Historical Forecast (có dữ liệu từ 2021)"],
    },
    {
        "event_id": "KH-2022-12",
        "start_date": "2022-12-01",
        "peak_date": "2022-12-03",
        "end_date": "2022-12-05",
        "name": "Mưa lũ đầu tháng 12/2022 (Sông Cái – Sông Lu Phước Hà)",
        "basins": ["Sông Cái Nha Trang", "Sông Lu"],
        "severity": "moderate",
        "peak_notes": "Phước Hà đạt 6.72m; ngập cục bộ các vùng trũng hạ lưu sông Cái và huyện Khánh Vĩnh",
        "sentinel1_available": True,
        "sources": ["Báo Khánh Hòa / Ninh Thuận 12/2022"],
    },
    {
        "event_id": "KH-2024-11",
        "start_date": "2024-11-23",
        "peak_date": "2024-11-25",
        "end_date": "2024-11-27",
        "name": "Đợt mưa lớn & xả điều tiết hồ chứa cuối tháng 11/2024",
        "basins": ["Sông Cái Nha Trang", "Sông Dinh Ninh Hòa"],
        "severity": "moderate",
        "peak_notes": "Mưa lớn kết hợp điều tiết hồ Suối Dầu, Đá Bàn gây ngập cục bộ vùng trũng Diên Khánh – Vĩnh Phương",
        "sentinel1_available": True,
        "sources": ["BCH PCTT&TKCN Khánh Hòa 11/2024", "Open-Meteo Historical Forecast 2024"],
    },
    {
        "event_id": "KH-2025-11",
        "start_date": "2025-11-16",
        "peak_date": "2025-11-18",
        "end_date": "2025-11-21",
        "name": "Đợt mưa lũ lịch sử giữa tháng 11/2025 tại Khánh Hòa",
        "basins": ["Sông Cái Nha Trang", "Sông Dinh Ninh Hòa", "Sông Cái Phan Rang"],
        "severity": "extreme",
        "peak_notes": "Mưa đặc biệt lớn kéo dài trên diện rộng Khánh Hòa – Ninh Thuận (tỉnh Khánh Hòa mới), ngập sâu vùng hạ lưu ven sông và đô thị",
        "sentinel1_available": True,
        "sources": ["Báo Chính phủ / Tuổi Trẻ / Báo Khánh Hòa 11/2025", "public/data/flood/historical_flood_events.json"],
    },
]


def format_size(num_bytes: int) -> str:
    if num_bytes < 1024:
        return f"{num_bytes} B"
    if num_bytes < 1024 * 1024:
        return f"{num_bytes / 1024:.1f} KB"
    return f"{num_bytes / (1024 * 1024):.2f} MB"


def http_get_json(url: str, timeout: int = 60, retries: int = 3) -> Any:
    last_err: Exception | None = None
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as e:
            last_err = e
            if attempt < retries:
                time.sleep(2.5 * attempt)
    raise RuntimeError(f"GET JSON thất bại ({url}): {last_err}")


def download_binary(url: str, dest: Path, skip_existing: bool = True, timeout: int = 180) -> int:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if skip_existing and dest.exists() and dest.stat().st_size > 1024:
        print(f"  ↷ Đã có sẵn: {dest.relative_to(BASE_DIR)} ({format_size(dest.stat().st_size)})")
        return dest.stat().st_size
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    tmp = dest.with_suffix(dest.suffix + ".part")
    with urllib.request.urlopen(req, timeout=timeout) as resp, tmp.open("wb") as out:
        total = int(resp.headers.get("Content-Length", "0") or "0")
        downloaded = 0
        while True:
            chunk = resp.read(1024 * 256)
            if not chunk:
                break
            out.write(chunk)
            downloaded += len(chunk)
        if total and downloaded < total:
            raise RuntimeError(f"Tải chưa đủ byte ({downloaded}/{total})")
    tmp.replace(dest)
    return dest.stat().st_size


def save_json(rel_path: str, payload: Any, pretty: bool = False) -> int:
    out = BASE_DIR / rel_path
    out.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, ensure_ascii=False, indent=2 if pretty else None, separators=None if pretty else (",", ":"))
    out.write_text(text, encoding="utf-8")
    return out.stat().st_size


# ---------------------------------------------------------------------------
# 07. Open-Meteo Marine API (Triều cường / Mực nước biển / Sóng ven bờ)
# ---------------------------------------------------------------------------
def fetch_07_marine() -> list[dict[str, Any]]:
    print("\n[07] Open-Meteo Marine API (mực nước biển, triều & sóng ven bờ 4 vịnh Khánh Hòa)...")
    lats = ",".join(str(b["lat"]) for b in COASTAL_BAYS)
    lons = ",".join(str(b["lon"]) for b in COASTAL_BAYS)
    params = urllib.parse.urlencode(
        {
            "latitude": lats,
            "longitude": lons,
            "hourly": "wave_height,wave_period,wave_direction,sea_level_height_msl,ocean_current_velocity",
            "daily": "wave_height_max,wave_period_max",
            "past_days": 3,
            "forecast_days": 10,
            "timezone": "Asia/Ho_Chi_Minh",
        }
    )
    url = f"https://marine-api.open-meteo.com/v1/marine?{params}"
    raw = http_get_json(url, timeout=45)
    items = raw if isinstance(raw, list) else [raw]
    records = [{"bay": b, "response": r} for b, r in zip(COASTAL_BAYS, items)]
    rel = "07_open_meteo_marine/marine_tide_wave_khanhhoa.json"
    sz = save_json(
        rel,
        {
            "meta": {
                "dataset": "Open-Meteo Marine API (Triều cường & Sóng ven biển)",
                "fetched_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
                "request_url": url,
                "bay_count": len(records),
                "attribution": "Marine & Sea Level data by Open-Meteo.com (CC BY 4.0)",
            },
            "records": records,
        },
    )
    print(f"  ✓ {rel} ({format_size(sz)}, {len(records)} vịnh)")
    return [{"group": "07_marine", "file": rel, "bytes": sz, "url": url, "status": "ok"}]


# ---------------------------------------------------------------------------
# 08. NASA POWER API (Mưa vệ tinh IMERG/MERRA-2 & Độ ẩm đất 1981–2026)
# ---------------------------------------------------------------------------
def fetch_08_nasa_power() -> list[dict[str, Any]]:
    print("\n[08] NASA POWER API (mưa vệ tinh PRECTOTCORR, độ ẩm đất GWETTOP/GWETROOT, gió 1981–2026)...")
    end_str = (dt.date.today() - dt.timedelta(days=5)).strftime("%Y%m%d")
    records = []
    urls = []
    for pt in NASA_POWER_BASINS:
        params = urllib.parse.urlencode(
            {
                "parameters": "PRECTOTCORR,GWETTOP,GWETROOT,WS10M,T2M",
                "community": "AG",
                "longitude": pt["lon"],
                "latitude": pt["lat"],
                "start": "19810101",
                "end": end_str,
                "format": "JSON",
            }
        )
        url = f"https://power.larc.nasa.gov/api/temporal/daily/point?{params}"
        urls.append(url)
        print(f"  → Đang tải NASA POWER 1981–{end_str[:4]} ({pt['name']})...")
        raw = http_get_json(url, timeout=90)
        records.append({"point": pt, "response": raw})
        time.sleep(0.5)

    rel = f"08_nasa_power_imerg_era/nasa_power_daily_1981_{end_str[:4]}.json"
    sz = save_json(
        rel,
        {
            "meta": {
                "dataset": "NASA POWER Daily Meteorology & Hydrology (IMERG/MERRA-2)",
                "fetched_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
                "start_date": "1981-01-01",
                "end_date": f"{end_str[:4]}-{end_str[4:6]}-{end_str[6:8]}",
                "parameters": {
                    "PRECTOTCORR": "Precipitation Corrected (mm/day - vệ tinh NASA IMERG/MERRA-2)",
                    "GWETTOP": "Surface Soil Wetness 0–5 cm (0..1)",
                    "GWETROOT": "Root Zone Soil Wetness 0–100 cm (0..1)",
                    "WS10M": "Wind Speed at 10 m (m/s)",
                    "T2M": "Temperature at 2 m (°C)",
                },
                "request_urls": urls,
                "attribution": "NASA Langley Research Center (LaRC) POWER Project (Public Domain, miễn phí không cần API key)",
            },
            "records": records,
        },
    )
    print(f"  ✓ {rel} ({format_size(sz)}, {len(records)} lưu vực × 45+ năm)")
    return [{"group": "08_nasa_power", "file": rel, "bytes": sz, "url": urls[0], "status": "ok"}]


# ---------------------------------------------------------------------------
# 09. AWS Terrarium Terrain Tile + NASA GIBS WMTS Config
# ---------------------------------------------------------------------------
def fetch_09_tiles_terrarium_gibs(skip_existing: bool) -> list[dict[str, Any]]:
    print("\n[09] AWS Terrarium Terrain Tile (mẫu Nha Trang) & Cấu hình NASA GIBS WMTS...")
    entries = []

    terrarium_url = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/10/822/476.png"
    tile_rel = "09_tiles_terrarium_gibs/terrarium_sample_nhatrang_z10_822_476.png"
    sz_tile = download_binary(terrarium_url, BASE_DIR / tile_rel, skip_existing=skip_existing, timeout=30)
    print(f"  ✓ {tile_rel} ({format_size(sz_tile)})")
    entries.append({"group": "09_tiles", "file": tile_rel, "bytes": sz_tile, "url": terrarium_url, "status": "ok"})

    # Lưu cấu hình chuẩn URL Tile công khai (Terrarium + NASA GIBS IMERG/MODIS/VIIRS)
    cfg_rel = "09_tiles_terrarium_gibs/public_tile_layers_config.json"
    sz_cfg = save_json(
        cfg_rel,
        {
            "meta": {
                "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
                "note": "Các nguồn Tile công khai không cần API key để tích hợp trực tiếp vào MapLibre GL JS",
            },
            "terrarium_aws": {
                "tile_url": "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
                "encoding": "terrarium",
                "elevation_formula_m": "(R * 256 + G + B / 256) - 32768",
                "sample_tile_nhatrang": {"z": 10, "x": 822, "y": 476, "local_file": tile_rel},
                "attribution": "Mapzen / AWS Open Data Elevation Tiles",
            },
            "nasa_gibs_wmts": {
                "capabilities_url": "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml",
                "recommended_layers": [
                    {
                        "id": "IMERG_Precipitation_Rate",
                        "title": "NASA GPM IMERG Mưa vệ tinh tức thời (30 phút)",
                        "tile_url_template": "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/IMERG_Precipitation_Rate/default/{YYYY-MM-DD}/GoogleMapsCompatible_Level6/{z}/{y}/{x}.png",
                    },
                    {
                        "id": "MODIS_Terra_CorrectedReflectance_TrueColor",
                        "title": "Ảnh vệ tinh quang học MODIS Terra True Color (hàng ngày)",
                        "tile_url_template": "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/{YYYY-MM-DD}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg",
                    },
                    {
                        "id": "VIIRS_NOAA20_CorrectedReflectance_BandsM11-I2-I1",
                        "title": "VIIRS M11-I2-I1 (Tô nổi bật vùng nước ngập màu xanh đậm)",
                        "tile_url_template": "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_BandsM11-I2-I1/default/{YYYY-MM-DD}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg",
                    },
                ],
                "attribution": "NASA Global Imagery Browse Services (GIBS) / EOSDIS Worldview",
            },
        },
        pretty=True,
    )
    print(f"  ✓ {cfg_rel} ({format_size(sz_cfg)})")
    entries.append({"group": "09_tiles", "file": cfg_rel, "bytes": sz_cfg, "url": "https://gibs.earthdata.nasa.gov/", "status": "ok"})
    return entries


# ---------------------------------------------------------------------------
# 10. ESA WorldCover 10m (AWS S3 Open Data - tải trực tiếp 2 ô GeoTIFF)
# ---------------------------------------------------------------------------
def fetch_10_esa_worldcover(download_rasters: bool, skip_existing: bool) -> list[dict[str, Any]]:
    print("\n[10] ESA WorldCover 10 m (lớp phủ đất 2021 v200 từ AWS Open Data - không cần tài khoản)...")
    entries = []
    catalog_items = []
    for fname, url, desc in ESA_WORLDCOVER_TILES:
        rel = f"10_esa_worldcover_10m/{fname}"
        item = {"file": rel, "url": url, "coverage": desc, "downloaded": False}
        if download_rasters:
            print(f"  → Đang tải {fname}...")
            sz = download_binary(url, BASE_DIR / rel, skip_existing=skip_existing, timeout=300)
            print(f"  ✓ {rel} ({format_size(sz)})")
            item["downloaded"] = True
            item["bytes"] = sz
            entries.append({"group": "10_worldcover", "file": rel, "bytes": sz, "url": url, "status": "ok"})
        catalog_items.append(item)

    cat_rel = "10_esa_worldcover_10m/worldcover_catalog.json"
    sz_cat = save_json(
        cat_rel,
        {
            "meta": {
                "dataset": "ESA WorldCover 10m v200 (2021)",
                "fetched_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
                "class_legend": {
                    "10": "Rừng cây (Tree cover)",
                    "20": "Cây bụi (Shrubland)",
                    "30": "Đồng cỏ (Grassland)",
                    "40": "Đất nông nghiệp (Cropland)",
                    "50": "Đô thị / Xây dựng (Built-up)",
                    "60": "Đất trống (Bare / sparse vegetation)",
                    "80": "Mặt nước thường trực (Permanent water bodies)",
                    "90": "Đất ngập nước thân thảo (Herbaceous wetland)",
                    "95": "Rừng ngập mặn (Mangroves)",
                },
                "attribution": "© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (CC BY 4.0)",
            },
            "tiles": catalog_items,
        },
        pretty=True,
    )
    entries.append({"group": "10_worldcover", "file": cat_rel, "bytes": sz_cat, "url": "https://esa-worldcover.s3.eu-central-1.amazonaws.com/", "status": "ok"})
    return entries


# ---------------------------------------------------------------------------
# 11. Copernicus DEM GLO-30 (AWS S3 Open Data - đối chứng DSM vs FABDEM)
# ---------------------------------------------------------------------------
def fetch_11_copernicus_dem(download_all: bool, download_nhatrang: bool, skip_existing: bool) -> list[dict[str, Any]]:
    print("\n[11] Copernicus DEM GLO-30 (AWS Open Data - đối chứng DSM với FABDEM 30 m sẵn có)...")
    entries = []
    catalog_items = []
    for tile_id, url, desc in COPERNICUS_DEM_TILES:
        fname = f"Copernicus_DSM_COG_10_{tile_id}_DEM.tif"
        rel = f"11_copernicus_dem_glo30/{fname}"
        should_dl = download_all or (download_nhatrang and tile_id == "N12_00_E109_00")
        item = {"tile_id": tile_id, "file": rel, "url": url, "coverage": desc, "downloaded": False}
        if should_dl:
            print(f"  → Đang tải {fname} ({desc})...")
            sz = download_binary(url, BASE_DIR / rel, skip_existing=skip_existing, timeout=300)
            print(f"  ✓ {rel} ({format_size(sz)})")
            item["downloaded"] = True
            item["bytes"] = sz
            entries.append({"group": "11_copernicus_dem", "file": rel, "bytes": sz, "url": url, "status": "ok"})
        catalog_items.append(item)

    cat_rel = "11_copernicus_dem_glo30/copernicus_dem_catalog.json"
    sz_cat = save_json(
        cat_rel,
        {
            "meta": {
                "dataset": "Copernicus DEM GLO-30 (30 m COG trên AWS Open Data)",
                "fetched_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
                "note_fvm_project": "Dự án FVM 3D đã có sẵn data/fabdem_30m_dtm.tif (Copernicus DEM đã loại tán cây & nhà cửa). Ô N12_00_E109_00 được tải để đối chứng sai số DSM vs DTM; thêm cờ --download-all-dem để tải đủ 4 ô.",
                "attribution": "© DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA",
            },
            "tiles": catalog_items,
        },
        pretty=True,
    )
    entries.append({"group": "11_copernicus_dem", "file": cat_rel, "bytes": sz_cat, "url": "https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/", "status": "ok"})
    return entries


# ---------------------------------------------------------------------------
# 12. JRC Global Surface Water (Google Cloud Storage công khai)
# ---------------------------------------------------------------------------
def fetch_12_jrc_gsw(download_jrc: bool, skip_existing: bool) -> list[dict[str, Any]]:
    print("\n[12] JRC Global Surface Water (danh mục + tải tùy chọn --download-jrc)...")
    entries = []
    items = []
    for fname, url, desc in JRC_GSW_FILES:
        rel = f"12_jrc_surface_water/{fname}"
        item = {"file": rel, "url": url, "description": desc, "downloaded": False}
        if download_jrc:
            print(f"  → Đang tải {fname}...")
            sz = download_binary(url, BASE_DIR / rel, skip_existing=skip_existing, timeout=300)
            print(f"  ✓ {rel} ({format_size(sz)})")
            item["downloaded"] = True
            item["bytes"] = sz
            entries.append({"group": "12_jrc_gsw", "file": rel, "bytes": sz, "url": url, "status": "ok"})
        items.append(item)

    cat_rel = "12_jrc_surface_water/jrc_gsw_catalog.json"
    sz_cat = save_json(
        cat_rel,
        {
            "meta": {
                "dataset": "EC JRC / Google Global Surface Water (1984–2021, 30 m)",
                "fetched_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
                "usage": "Loại trừ mặt nước thường trực (occurrence > 50%) khỏi nhãn vùng ngập trong ML-2 & Sentinel-1. Chạy `python du_lieu_api/fetch_missing_datasets.py --only 12 --download-jrc` để tải GeoTIFF gốc (~96.6 MB).",
                "attribution": "EC JRC/Google (Jean-Francois Pekel et al., Nature 2016)",
            },
            "files": items,
        },
        pretty=True,
    )
    print(f"  ✓ {cat_rel} ({format_size(sz_cat)})")
    entries.append({"group": "12_jrc_gsw", "file": cat_rel, "bytes": sz_cat, "url": "https://global-surface-water.appspot.com/", "status": "ok"})
    return entries


# ---------------------------------------------------------------------------
# 13. Danh mục sự kiện lũ (GDACS API + Bảng nhãn mạnh Khánh Hòa JSON & CSV)
# ---------------------------------------------------------------------------
def fetch_13_flood_events() -> list[dict[str, Any]]:
    print("\n[13] Danh mục sự kiện lũ (GDACS API Việt Nam + Bảng nhãn mạnh lũ Khánh Hòa 2010–2025)...")
    entries = []

    gdacs_url = "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=FL&country=Vietnam&fromDate=2015-01-01&toDate=2026-12-15"
    gdacs_data: Any = {"features": []}
    try:
        gdacs_data = http_get_json(gdacs_url, timeout=30)
    except Exception as e:
        print(f"  ⚠ Không lấy được GDACS ({e}), vẫn xuất bảng sự kiện lũ Khánh Hòa.")

    rel_gdacs = "13_flood_events_catalog/gdacs_vietnam_floods_2015_2026.json"
    sz_g = save_json(
        rel_gdacs,
        {
            "meta": {
                "dataset": "GDACS Global Disaster Alert and Coordination System - Flood Events (Vietnam)",
                "fetched_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
                "request_url": gdacs_url,
                "feature_count": len(gdacs_data.get("features", [])) if isinstance(gdacs_data, dict) else 0,
                "dfo_reference_url": "https://floodobservatory.colorado.edu/wiki/FloodRecords",
                "attribution": "GDACS (UN OCHA & European Commission JRC)",
            },
            "data": gdacs_data,
        },
        pretty=True,
    )
    print(f"  ✓ {rel_gdacs} ({format_size(sz_g)})")
    entries.append({"group": "13_flood_events", "file": rel_gdacs, "bytes": sz_g, "url": gdacs_url, "status": "ok"})

    # Lưu bảng nhãn mạnh sự kiện lũ Khánh Hòa dạng JSON và CSV
    rel_json = "13_flood_events_catalog/khanhhoa_flood_events_strong_labels.json"
    sz_j = save_json(
        rel_json,
        {
            "meta": {
                "dataset": "Bảng Nhãn Mạnh (Strong Labels) Các Trận Lũ Lớn Khánh Hòa (2010–2025)",
                "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
                "event_count": len(KHANH_HOA_FLOOD_EVENTS),
                "usage": "Dùng làm nhãn mạnh kiểm chứng ML-3 (leave-one-event-out) và chọn ngày tải ảnh Sentinel-1 / phát lại Historical Forecast (từ 2021+)",
                "dfo_portal": "https://floodobservatory.colorado.edu/wiki/FloodRecords",
            },
            "events": KHANH_HOA_FLOOD_EVENTS,
        },
        pretty=True,
    )
    print(f"  ✓ {rel_json} ({format_size(sz_j)}, {len(KHANH_HOA_FLOOD_EVENTS)} sự kiện)")
    entries.append({"group": "13_flood_events", "file": rel_json, "bytes": sz_j, "url": "local-curated", "status": "ok"})

    rel_csv = "13_flood_events_catalog/khanhhoa_flood_events_strong_labels.csv"
    csv_path = BASE_DIR / rel_csv
    with csv_path.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["event_id", "start_date", "peak_date", "end_date", "name", "basins", "severity", "sentinel1_available", "peak_notes", "sources"])
        for ev in KHANH_HOA_FLOOD_EVENTS:
            writer.writerow([
                ev["event_id"],
                ev["start_date"],
                ev["peak_date"],
                ev["end_date"],
                ev["name"],
                " | ".join(ev["basins"]),
                ev["severity"],
                ev["sentinel1_available"],
                ev["peak_notes"],
                " | ".join(ev["sources"]),
            ])
    sz_c = csv_path.stat().st_size
    print(f"  ✓ {rel_csv} ({format_size(sz_c)})")
    entries.append({"group": "13_flood_events", "file": rel_csv, "bytes": sz_c, "url": "local-curated", "status": "ok"})
    return entries


def main() -> int:
    parser = argparse.ArgumentParser(description="Tải các nguồn dữ liệu mở miễn phí bổ sung vào du_lieu_api/")
    parser.add_argument("--only", type=str, default="7,8,9,10,11,12,13", help="Các mục cần chạy (mặc định: 7,8,9,10,11,12,13)")
    parser.add_argument("--skip-worldcover-rasters", action="store_true", help="Chỉ tạo danh mục, bỏ qua tải 2 ô ESA WorldCover 10m (~56.7 MB)")
    parser.add_argument("--download-all-dem", action="store_true", help="Tải đủ cả 4 ô Copernicus DEM GLO-30 (~99 MB) thay vì chỉ ô Nha Trang (~13.9 MB)")
    parser.add_argument("--download-jrc", action="store_true", help="Tải trực tiếp file GeoTIFF JRC Global Surface Water (~96.6 MB)")
    parser.add_argument("--force", action="store_true", help="Tải lại kể cả khi tệp đã tồn tại")
    args = parser.parse_args()

    selected = {int(x.strip()) for x in args.only.split(",") if x.strip()}
    skip_existing = not args.force

    started = time.perf_counter()
    print("=" * 72)
    print("  TẢI BỔ SUNG DỮ LIỆU MỞ MIỄN PHÍ -> du_lieu_api/")
    print("=" * 72)

    all_entries: list[dict[str, Any]] = []
    errors: list[dict[str, Any]] = []

    runners = [
        (7, lambda: fetch_07_marine()),
        (8, lambda: fetch_08_nasa_power()),
        (9, lambda: fetch_09_tiles_terrarium_gibs(skip_existing=skip_existing)),
        (10, lambda: fetch_10_esa_worldcover(download_rasters=not args.skip_worldcover_rasters, skip_existing=skip_existing)),
        (11, lambda: fetch_11_copernicus_dem(download_all=args.download_all_dem, download_nhatrang=True, skip_existing=skip_existing)),
        (12, lambda: fetch_12_jrc_gsw(download_jrc=args.download_jrc, skip_existing=skip_existing)),
        (13, lambda: fetch_13_flood_events()),
    ]

    for num, fn in runners:
        if num not in selected:
            continue
        try:
            all_entries.extend(fn())
        except Exception as exc:
            print(f"  ✗ Mục [{num:02d}] lỗi: {exc}", file=sys.stderr)
            errors.append({"group": num, "error": str(exc)})

    elapsed = time.perf_counter() - started
    total_bytes = sum(x.get("bytes", 0) for x in all_entries)
    out_manifest = BASE_DIR / "manifest_bo_sung.json"
    out_manifest.write_text(
        json.dumps(
            {
                "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
                "duration_seconds": round(elapsed, 2),
                "selected": sorted(selected),
                "files_count": len(all_entries),
                "total_bytes": total_bytes,
                "total_size_human": format_size(total_bytes),
                "errors": errors,
                "files": all_entries,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    print("\n" + "=" * 72)
    print(f"  HOÀN TẤT trong {elapsed:.1f}s | {len(all_entries)} tệp ({format_size(total_bytes)})")
    print(f"  Sổ dữ liệu bổ sung: {out_manifest}")
    print("=" * 72)
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
