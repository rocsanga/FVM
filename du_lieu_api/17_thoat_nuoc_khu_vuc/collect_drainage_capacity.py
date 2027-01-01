#!/usr/bin/env python3
"""
collect_drainage_capacity.py
=============================================================================
Thu thập và tổng hợp dữ liệu thực về MỨC ĐỘ THOÁT NƯỚC (Drainage Capacity)
cho toàn bộ 65 đơn vị hành chính (phường/xã/đặc khu) và 6 lưu vực sông chính
thuộc tỉnh Khánh Hòa mở rộng (Khánh Hòa + Ninh Thuận theo địa giới 2025).

Kết hợp 5 nguồn dữ liệu mở / vật lý thực địa (không nội suy bịa số):
  1. OpenStreetMap (Overpass API)       -> Mạng kênh mương, rãnh thoát nước, cống hộp,
                                           trạm bơm tiêu úng, cống ngăn triều, hồ điều hòa
  2. ISRIC SoilGrids v2.0 REST API      -> Thành phần cơ giới đất (cát/thịt/sét, dung trọng, SOC)
                                           tính độ dẫn thủy lực bão hòa Ksat (mm/h) theo
                                           Saxton & Rawls (2006) và nhóm đất thủy văn NRCS (A–D)
  3. Open-Meteo API (Forecast & ERA5)   -> Độ ẩm đất nền thực tại & mùa mưa + áp lực triều cường
  4. Raster Vật lý FVM 10m–90m có sẵn   -> FABDEM (độ dốc, HAND, hố trũng đọng nước pluvial),
                                           TWI, SCS-CN, ESA WorldCover 10m (bê tông hóa đô thị),
                                           RiverATLAS (mật độ lưới sông Horton Dd), JRC GSW
  5. Google News RSS (báo chí thực chứng)-> Ghi nhận các bài báo phản ánh điểm ngập úng, tắc cống,
                                           dự án cải tạo thoát nước theo từng khu vực

Đầu ra mặc định tại: du_lieu_api/17_thoat_nuoc_khu_vuc/
  - area_drainage_capacity.csv          (bảng phẳng 65 khu vực cho Excel / Pandas / ML)
  - area_drainage_capacity.json         (JSON đầy đủ: metadata + toàn tỉnh + 6 lưu vực + 65 khu vực)
  - area_drainage_capacity.geojson      (GeoJSON điểm + thuộc tính sẵn sàng nạp lên bản đồ 3D/QGIS)
  - drainage_news_evidence.csv          (danh sách bài báo thực chứng về ngập úng / thoát nước)
  - manifest.json                       (sổ nhật ký thu thập đồng bộ chuẩn du_lieu_api)
  - raw/                                (cache dữ liệu gốc từng API để tái sử dụng không tốn quota)
=============================================================================
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import gzip
import html as html_lib
import json
import math
import re
import struct
import sys
import time
import unicodedata
import urllib.parse
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

import numpy as np
import requests
from shapely.geometry import Point, shape

# Đảm bảo hiển thị tiếng Việt UTF-8 tức thì trên Windows PowerShell
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", line_buffering=True)

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent
DU_LIEU_API_DIR = REPO_ROOT / "du_lieu_api"
PUBLIC_DATA = REPO_ROOT / "public" / "data"
PUBLIC_HYDRO = PUBLIC_DATA / "hydro"
PROC_DIR = REPO_ROOT / "data" / "processed"

USER_AGENT = "FVM-KhanhHoa-DrainageCollector/1.0 (https://github.com/fvm-khanhhoa; hydrology-research)"
TZ_VN = dt.timezone(dt.timedelta(hours=7))

# Khung tọa độ toàn tỉnh Khánh Hòa mở rộng (South, West, North, East)
FULL_PROVINCE_BBOX = (11.29, 108.50, 12.86, 109.68)

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.openstreetmap.fr/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter",
    "https://z.overpass-api.de/api/interpreter",
]

SOILGRIDS_ENDPOINT = "https://rest.isric.org/soilgrids/v2.0/properties/query"
OPEN_METEO_FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
OPEN_METEO_ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"

GOOGLE_NEWS_QUERIES = [
    '"thoát nước" "Khánh Hòa"',
    '"ngập úng" ("Nha Trang" OR "Diên Khánh" OR "Ninh Hòa" OR "Cam Ranh")',
    '("thoát nước" OR "ngập úng" OR "tiêu úng") ("Phan Rang" OR "Ninh Thuận" OR "Ninh Phước")',
    '("tắc cống" OR "nạo vét kênh mương" OR "điểm ngập") ("Khánh Hòa" OR "Nha Trang")',
]


# ---------------------------------------------------------------------------
# Tiện ích chung: chuẩn hóa chuỗi, khoảng cách địa lý, lưu file
# ---------------------------------------------------------------------------
def strip_accents(text: str) -> str:
    text = text.replace("đ", "d").replace("Đ", "D")
    nfkd = unicodedata.normalize("NFKD", text)
    return "".join(ch for ch in nfkd if not unicodedata.combining(ch)).lower().strip()


def haversine_km(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    r = 6371.0088
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2.0) ** 2
    return 2.0 * r * math.asin(min(1.0, math.sqrt(a)))


def polyline_length_km(coords: list[tuple[float, float]]) -> float:
    if len(coords) < 2:
        return 0.0
    total = 0.0
    for (lon1, lat1), (lon2, lat2) in zip(coords[:-1], coords[1:]):
        total += haversine_km(lon1, lat1, lon2, lat2)
    return total


def clamp(value: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return max(lo, min(hi, value))


def round_opt(value: float | None, digits: int = 2) -> float | None:
    if value is None or (isinstance(value, float) and (math.isnan(value) or math.isinf(value))):
        return None
    return round(float(value), digits)


def format_size(num_bytes: int) -> str:
    if num_bytes < 1024:
        return f"{num_bytes} B"
    if num_bytes < 1024 * 1024:
        return f"{num_bytes / 1024:.1f} KB"
    return f"{num_bytes / (1024 * 1024):.2f} MB"


def make_session() -> requests.Session:
    s = requests.Session()
    s.headers.update({"User-Agent": USER_AGENT, "Accept": "application/json"})
    return s


# ---------------------------------------------------------------------------
# Đọc danh sách 65 khu vực hành chính & 6 lưu vực
# ---------------------------------------------------------------------------
def load_admin_areas() -> list[dict[str, Any]]:
    path = PUBLIC_DATA / "khanhhoa_districts.geojson"
    gj = json.loads(path.read_text(encoding="utf-8"))
    areas: list[dict[str, Any]] = []
    for feat in gj.get("features", []):
        props = feat.get("properties", {}) or {}
        geom = feat.get("geometry") or {}
        coords = geom.get("coordinates", [props.get("center_lon"), props.get("center_lat")])
        lon = float(props.get("center_lon", coords[0]))
        lat = float(props.get("center_lat", coords[1]))
        unit_type = str(props.get("type", "commune"))
        # Bán kính vùng đại diện quanh tâm khu dân cư: 2.0 km cho phường đô thị, 3.5 km cho xã
        radius_km = 2.0 if unit_type == "ward" else (1.5 if unit_type == "special_zone" else 3.5)
        former_raw = str(props.get("former_units") or "")
        former_list = [u.strip() for u in former_raw.split(",") if u.strip()]
        areas.append(
            {
                "id": str(props.get("id", feat.get("id", ""))),
                "name": str(props.get("name", "")),
                "type": unit_type,
                "type_label": str(props.get("type_label", "")),
                "province": str(props.get("province", "Khánh Hòa")),
                "former_units": former_raw,
                "former_units_list": former_list,
                "center_lon": lon,
                "center_lat": lat,
                "analysis_radius_km": radius_km,
            }
        )
    return areas


def load_basins() -> list[dict[str, Any]]:
    path = PUBLIC_HYDRO / "hydrobasins_khanhhoa_ninhthuan.json"
    if not path.exists():
        return []
    gj = json.loads(path.read_text(encoding="utf-8"))
    basins = []
    for feat in gj.get("features", []):
        props = feat.get("properties", {}) or {}
        basins.append(
            {
                "id": str(props.get("id", "")),
                "name": str(props.get("name", "")),
                "main_river": str(props.get("main_river", "")),
                "area_km2_reported": props.get("area_km2"),
                "tc_hours": props.get("tc_hours"),
                "peak_flood_m3s": props.get("peak_flood_m3s"),
                "geometry": shape(feat["geometry"]),
            }
        )
    return basins


# ---------------------------------------------------------------------------
# NGUỒN 1: OpenStreetMap Overpass API — Hạ tầng thoát nước & kênh mương
# ---------------------------------------------------------------------------
def fetch_overpass_query(session: requests.Session, query: str, timeout: int = 120) -> tuple[str, dict[str, Any]]:
    errors: list[str] = []
    for round_idx in range(1, 3):
        for endpoint in OVERPASS_ENDPOINTS:
            try:
                resp = session.post(
                    endpoint,
                    data={"data": query},
                    timeout=timeout,
                    headers={"Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"},
                )
                if resp.status_code != 200:
                    raise RuntimeError(f"HTTP {resp.status_code}: {resp.text[:160]}")
                text = resp.text.strip()
                if not text.startswith("{"):
                    raise ValueError(f"Non-JSON response: {text[:120]!r}")
                payload = resp.json()
                if "elements" not in payload:
                    raise ValueError("Missing 'elements' field")
                return endpoint, payload
            except Exception as exc:
                errors.append(f"[round {round_idx}] {endpoint} -> {exc}")
                time.sleep(2.5)
        if round_idx < 2:
            print("    ↻ Overpass đang bận, chờ 8s trước lượt thử lại...", flush=True)
            time.sleep(8.0)
    raise RuntimeError("Không thể truy vấn Overpass API:\n  - " + "\n  - ".join(errors))


def collect_osm_drainage(
    session: requests.Session, raw_dir: Path, refresh: bool = False, skip: bool = False
) -> dict[str, Any]:
    cache_path = raw_dir / "osm_drainage_khanhhoa.json"
    if cache_path.exists() and not refresh:
        data = json.loads(cache_path.read_text(encoding="utf-8"))
        print(
            f"  [1/5 OSM] Dùng cache {cache_path.name} ({len(data.get('elements', []))} đối tượng hạ tầng thoát nước)",
            flush=True,
        )
        return data

    if skip:
        print("  [1/5 OSM] Bỏ qua theo cờ --skip-osm", flush=True)
        return {"source": "skipped", "elements": []}

    s, w, n, e = FULL_PROVINCE_BBOX
    bbox_str = f"{s},{w},{n},{e}"
    print(f"  [1/5 OSM] Đang truy vấn Overpass API hạ tầng thoát nước toàn tỉnh ({bbox_str})...", flush=True)

    # Chia 2 truy vấn nhẹ để tránh timeout Overpass trên vùng lớn
    q_infra = f"""
    [out:json][timeout:110];
    (
      way["waterway"~"^(drain|ditch|canal|tidal_channel)$"]({bbox_str});
      way["tunnel"="culvert"]({bbox_str});
      way["culvert"]({bbox_str});
      node["culvert"]({bbox_str});
      node["man_made"~"^(pumping_station|sluice|culvert|wastewater_plant|water_works)$"]({bbox_str});
      way["man_made"~"^(pumping_station|sluice|culvert|wastewater_plant|water_works|dyke|embankment)$"]({bbox_str});
      node["waterway"~"^(weir|dam|sluice_gate)$"]({bbox_str});
      way["waterway"~"^(weir|dam)$"]({bbox_str});
      way["water"~"^(basin|pond|retention|detention|reservoir|lagoon)$"]({bbox_str});
      way["landuse"~"^(basin|reservoir)$"]({bbox_str});
    );
    out tags geom qt;
    """

    q_streams = f"""
    [out:json][timeout:110];
    (
      way["waterway"~"^(river|stream)$"]({bbox_str});
    );
    out tags geom qt;
    """

    merged_elements: dict[str, dict[str, Any]] = {}
    endpoints_used: list[str] = []

    try:
        ep1, d1 = fetch_overpass_query(session, q_infra)
        endpoints_used.append(ep1)
        for el in d1.get("elements", []):
            key = f"{el.get('type')}/{el.get('id')}"
            merged_elements[key] = el
        print(f"    ✓ Lớp kênh mương/cống/trạm bơm/hồ điều hòa: {len(d1.get('elements', []))} đối tượng ({ep1})", flush=True)

        time.sleep(2.0)
        ep2, d2 = fetch_overpass_query(session, q_streams)
        endpoints_used.append(ep2)
        for el in d2.get("elements", []):
            key = f"{el.get('type')}/{el.get('id')}"
            merged_elements[key] = el
        print(f"    ✓ Lớp sông suối tự nhiên OSM: {len(d2.get('elements', []))} đối tượng ({ep2})", flush=True)

        payload = {
            "fetched_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "bbox_swne": list(FULL_PROVINCE_BBOX),
            "endpoints": endpoints_used,
            "attribution": "© OpenStreetMap contributors (ODbL)",
            "element_count": len(merged_elements),
            "elements": list(merged_elements.values()),
        }
        cache_path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(
            f"    ✓ Đã lưu {cache_path.name} ({format_size(cache_path.stat().st_size)}, tổng {len(merged_elements)} đối tượng)",
            flush=True,
        )
        return payload
    except Exception as exc:
        print(f"    ⚠ Overpass lỗi ({exc}). Kiểm tra fallback dữ liệu OSM sẵn có trong du_lieu_api/06_osm_overpass/...", flush=True)
        fallback_path = DU_LIEU_API_DIR / "06_osm_overpass" / "osm_waterways_khanhhoa.json"
        if fallback_path.exists():
            fb = json.loads(fallback_path.read_text(encoding="utf-8"))
            return {
                "fetched_at_utc": None,
                "source": "fallback_06_osm_overpass",
                "attribution": "© OpenStreetMap contributors (ODbL)",
                "elements": fb.get("elements", []),
            }
        return {"source": "error", "error": str(exc), "elements": []}


def index_osm_drainage_for_areas(
    osm_data: dict[str, Any], areas: list[dict[str, Any]]
) -> dict[str, dict[str, Any]]:
    """
    Tính chỉ số hạ tầng thoát nước OSM trong bán kính đại diện quanh từng khu vực:
      - Chiều dài kênh/mương/rãnh thoát nước nhân tạo (drain, ditch, canal) [km]
      - Chiều dài sông/suối tự nhiên OSM (river, stream, tidal_channel) [km]
      - Số lượng cống thoát nước (culvert)
      - Số lượng công trình điều tiết/bơm tiêu/ngăn triều (pumping_station, sluice, weir, dam, dyke)
      - Số lượng hồ điều hòa / ao hồ trữ nước (basin, pond, retention, detention, reservoir, lagoon)
    """
    elements = osm_data.get("elements", [])
    if not elements:
        return {a["id"]: {} for a in areas}

    # Chuẩn bị danh sách hình học gọn (centroid + độ dài + nhóm loại) để đối chiếu nhanh
    parsed_items: list[dict[str, Any]] = []
    for el in elements:
        tags = el.get("tags") or {}
        el_type = el.get("type")
        geom_pts: list[tuple[float, float]] = []

        if el_type == "node" and "lon" in el and "lat" in el:
            clon, clat = float(el["lon"]), float(el["lat"])
        elif "geometry" in el and el["geometry"]:
            geom_pts = [(float(p["lon"]), float(p["lat"])) for p in el["geometry"] if "lon" in p and "lat" in p]
            if not geom_pts:
                continue
            clon = sum(p[0] for p in geom_pts) / len(geom_pts)
            clat = sum(p[1] for p in geom_pts) / len(geom_pts)
        elif "center" in el and el["center"]:
            clon, clat = float(el["center"]["lon"]), float(el["center"]["lat"])
        else:
            continue

        waterway = str(tags.get("waterway", "")).lower()
        man_made = str(tags.get("man_made", "")).lower()
        water = str(tags.get("water", "")).lower()
        landuse = str(tags.get("landuse", "")).lower()
        tunnel = str(tags.get("tunnel", "")).lower()
        has_culvert = tunnel == "culvert" or man_made == "culvert" or ("culvert" in tags and tags.get("culvert") not in ("no", "false"))

        categories: set[str] = set()
        if waterway in ("drain", "ditch", "canal"):
            categories.add("artificial_drain")
        if waterway in ("river", "stream", "tidal_channel"):
            categories.add("natural_waterway")
        if has_culvert:
            categories.add("culvert")
        if man_made in ("pumping_station", "sluice", "wastewater_plant", "water_works", "dyke", "embankment") or waterway in ("weir", "dam", "sluice_gate"):
            categories.add("hydraulic_structure")
        if water in ("basin", "pond", "retention", "detention", "reservoir", "lagoon") or landuse in ("basin", "reservoir"):
            categories.add("retention_water")

        if not categories:
            continue

        parsed_items.append(
            {
                "clon": clon,
                "clat": clat,
                "pts": geom_pts,
                "cats": categories,
                "waterway": waterway,
                "man_made": man_made,
                "is_pump": man_made == "pumping_station",
            }
        )

    results: dict[str, dict[str, Any]] = {}
    for area in areas:
        alon, alat = area["center_lon"], area["center_lat"]
        rad_km = area["analysis_radius_km"]
        # Lọc sơ bộ bằng bbox độ (~0.01 deg ~ 1.1 km)
        deg_pad = (rad_km + 3.0) / 108.0
        area_circle_km2 = math.pi * (rad_km ** 2)

        drain_km = 0.0
        natural_km = 0.0
        drain_segments = 0
        culvert_count = 0
        structure_count = 0
        pump_count = 0
        retention_count = 0

        for item in parsed_items:
            if abs(item["clon"] - alon) > deg_pad and not item["pts"]:
                continue
            if abs(item["clat"] - alat) > deg_pad and not item["pts"]:
                continue

            pts = item["pts"]
            cats = item["cats"]

            if pts and ("artificial_drain" in cats or "natural_waterway" in cats):
                # Tính phần đoạn thẳng nằm trong bán kính khu vực
                seg_len = 0.0
                for (x1, y1), (x2, y2) in zip(pts[:-1], pts[1:]):
                    mx, my = (x1 + x2) * 0.5, (y1 + y2) * 0.5
                    if abs(mx - alon) <= deg_pad and abs(my - alat) <= deg_pad:
                        if haversine_km(alon, alat, mx, my) <= rad_km:
                            seg_len += haversine_km(x1, y1, x2, y2)
                if seg_len > 0:
                    if "artificial_drain" in cats:
                        drain_km += seg_len
                        drain_segments += 1
                    if "natural_waterway" in cats:
                        natural_km += seg_len
                if "culvert" in cats and haversine_km(alon, alat, item["clon"], item["clat"]) <= rad_km:
                    culvert_count += 1
                if "hydraulic_structure" in cats and haversine_km(alon, alat, item["clon"], item["clat"]) <= rad_km:
                    structure_count += 1
                    if item["is_pump"]:
                        pump_count += 1
            else:
                if haversine_km(alon, alat, item["clon"], item["clat"]) <= rad_km:
                    if "culvert" in cats:
                        culvert_count += 1
                    if "hydraulic_structure" in cats:
                        structure_count += 1
                        if item["is_pump"]:
                            pump_count += 1
                    if "retention_water" in cats:
                        retention_count += 1

        results[area["id"]] = {
            "osm_artificial_drain_km": round(drain_km, 3),
            "osm_artificial_drain_segments": drain_segments,
            "osm_natural_waterway_km": round(natural_km, 3),
            "osm_total_drainage_density_km_km2": round((drain_km + natural_km) / area_circle_km2, 3),
            "osm_culvert_count": culvert_count,
            "osm_hydraulic_structures_count": structure_count,
            "osm_pumping_station_count": pump_count,
            "osm_retention_water_count": retention_count,
        }
    return results


# ---------------------------------------------------------------------------
# NGUỒN 2: ISRIC SoilGrids v2.0 REST API — Độ thấm đất & Ksat Saxton-Rawls
# ---------------------------------------------------------------------------
def classify_usda_soil_texture(sand_pct: float, clay_pct: float) -> str:
    silt_pct = max(0.0, 100.0 - sand_pct - clay_pct)
    if clay_pct >= 40.0:
        if silt_pct >= 40.0:
            return "Silty Clay (Sét thịt)"
        if sand_pct >= 45.0:
            return "Sandy Clay (Sét pha cát)"
        return "Clay (Đất sét)"
    if clay_pct >= 27.0:
        if sand_pct >= 45.0:
            return "Sandy Clay Loam (Thịt pha sét cát)"
        if sand_pct < 20.0:
            return "Silty Clay Loam (Thịt pha sét mịn)"
        return "Clay Loam (Thịt pha sét)"
    if clay_pct >= 20.0 and sand_pct >= 45.0:
        return "Sandy Clay Loam (Thịt pha sét cát)"
    if silt_pct >= 80.0 and clay_pct < 12.0:
        return "Silt (Đất thịt mịn)"
    if silt_pct >= 50.0:
        return "Silt Loam (Thịt nhẹ pha bùn)"
    if sand_pct >= 85.0 and (silt_pct + 1.5 * clay_pct) < 15.0:
        return "Sand (Đất cát)"
    if sand_pct >= 70.0 and (silt_pct + 2.0 * clay_pct) < 30.0:
        return "Loamy Sand (Cát pha thịt)"
    if sand_pct >= 52.0 or (clay_pct < 7.0 and silt_pct < 50.0 and sand_pct >= 43.0):
        return "Sandy Loam (Thịt pha cát)"
    return "Loam (Đất thịt trung bình)"


def compute_saxton_rawls_ksat(sand_pct: float, clay_pct: float, soc_g_kg: float | None = None) -> tuple[float, str]:
    """
    Tính độ dẫn thủy lực bão hòa Ksat (mm/h) theo phương trình Saxton & Rawls (2006)
    (Soil Sci. Soc. Am. J. 70:1569-1578) và phân loại Nhóm đất thủy văn USDA-NRCS (HSG A–D).
    """
    s = clamp(sand_pct, 1.0, 98.0) / 100.0
    c = clamp(clay_pct, 1.0, 90.0) / 100.0
    # Organic matter fraction (%): OM = SOC (g/kg) * 0.1724, mặc định 1.8% nếu thiếu SOC
    om_pct = clamp((soc_g_kg * 0.1724) if soc_g_kg is not None else 1.8, 0.2, 8.0)

    # Điểm héo 1500 kPa (theta_1500)
    t1500_t = -0.024 * s + 0.487 * c + 0.006 * om_pct + 0.005 * (s * om_pct) - 0.013 * (c * om_pct) + 0.068 * (s * c) + 0.031
    t1500 = max(0.01, t1500_t + (0.14 * t1500_t - 0.02))

    # Độ ẩm đồng ruộng 33 kPa (theta_33)
    t33_t = -0.251 * s + 0.195 * c + 0.011 * om_pct + 0.006 * (s * om_pct) - 0.027 * (c * om_pct) + 0.452 * (s * c) + 0.299
    t33 = max(t1500 + 0.02, t33_t + (1.283 * (t33_t ** 2) - 0.374 * t33_t - 0.015))

    # Độ ẩm bão hòa gần điểm 0 kPa (theta_S33)
    ts33_t = 0.278 * s + 0.034 * c + 0.022 * om_pct - 0.018 * (s * om_pct) - 0.027 * (c * om_pct) - 0.584 * (s * c) + 0.078
    ts33 = max(0.02, ts33_t + (0.636 * ts33_t - 0.107))
    theta_s = clamp(t33 + ts33 - 0.097 * s + 0.043, t33 + 0.03, 0.75)

    # Hệ số dốc đường đặc trưng giữ nước B và lambda
    b_val = (math.log(1500.0) - math.log(33.0)) / max(0.02, math.log(t33) - math.log(t1500))
    lam = 1.0 / max(1.0, b_val)

    # Ksat (mm/h) = 1930 * (theta_s - theta_33)^(3 - lambda)
    ksat = 1930.0 * ((max(0.01, theta_s - t33)) ** (3.0 - lam))
    ksat = clamp(ksat, 0.2, 250.0)

    # Phân nhóm đất thủy văn USDA-NRCS (HSG) theo Ksat
    if ksat >= 25.0:
        hsg = "A"  # Thấm rất nhanh (cát, cát pha)
    elif ksat >= 10.0:
        hsg = "B"  # Thấm khá (thịt pha cát, thịt nhẹ)
    elif ksat >= 2.5:
        hsg = "C"  # Thấm chậm (thịt pha sét)
    else:
        hsg = "D"  # Thấm rất chậm / cản thấm (đất sét nặng)

    return round(ksat, 2), hsg


def query_soilgrids_point(session: requests.Session, lon: float, lat: float) -> dict[str, float | None] | None:
    params = [
        ("lon", f"{lon:.5f}"),
        ("lat", f"{lat:.5f}"),
        ("property", "sand"),
        ("property", "silt"),
        ("property", "clay"),
        ("property", "bdod"),
        ("property", "soc"),
        ("depth", "0-5cm"),
        ("depth", "5-15cm"),
        ("depth", "15-30cm"),
        ("value", "mean"),
    ]
    for attempt in range(1, 5):
        try:
            resp = session.get(SOILGRIDS_ENDPOINT, params=params, timeout=25)
            if resp.status_code == 200:
                payload = resp.json()
                layers = payload.get("properties", {}).get("layers", [])
                depth_weights = {"0-5cm": 5.0, "5-15cm": 10.0, "15-30cm": 15.0}
                parsed: dict[str, float | None] = {}
                for layer in layers:
                    name = layer.get("name")
                    d_factor = float((layer.get("unit_measure") or {}).get("d_factor", 10.0))
                    w_sum = 0.0
                    v_sum = 0.0
                    for d_item in layer.get("depths", []):
                        label = d_item.get("label")
                        val = (d_item.get("values") or {}).get("mean")
                        if val is not None and label in depth_weights:
                            w = depth_weights[label]
                            v_sum += (float(val) / d_factor) * w
                            w_sum += w
                    parsed[name] = (v_sum / w_sum) if w_sum > 0 else None
                return parsed
            if resp.status_code in (429, 500, 502, 503, 504):
                wait_s = 3.0 * attempt if resp.status_code != 429 else 10.0 * attempt
                time.sleep(wait_s)
                continue
            return None
        except Exception:
            time.sleep(2.5 * attempt)
    return None


def collect_soilgrids(
    session: requests.Session,
    areas: list[dict[str, Any]],
    raw_dir: Path,
    refresh: bool = False,
    skip: bool = False,
    max_areas: int = 0,
) -> dict[str, dict[str, Any]]:
    cache_path = raw_dir / "soilgrids_by_area.json"
    cache: dict[str, dict[str, Any]] = {}
    if cache_path.exists() and not refresh:
        cache = json.loads(cache_path.read_text(encoding="utf-8"))

    if skip:
        print(f"  [2/5 SoilGrids] Bỏ qua gọi API (--skip-soil), dùng {len(cache)} bản ghi cache.", flush=True)
        return cache

    targets = [a for a in areas if a["id"] not in cache or cache[a["id"]].get("sand_pct") is None]
    if max_areas > 0:
        targets = targets[:max_areas]

    if not targets:
        print(f"  [2/5 SoilGrids] Đã có đủ cache {len(cache)}/{len(areas)} khu vực tại {cache_path.name}", flush=True)
        return cache

    print(f"  [2/5 SoilGrids] Truy vấn ISRIC SoilGrids v2.0 cho {len(targets)} khu vực (độ sâu 0–30 cm)...", flush=True)
    # Các độ lệch dự phòng (~900m, ~1.8km, ~2.8km về phía đất liền Tây/Bắc/Nam) khi tâm nằm trong lõi đô thị/mặt nước
    offsets = [
        (0.0, 0.0),
        (-0.008, 0.0),
        (0.008, 0.0),
        (0.0, 0.008),
        (0.0, -0.008),
        (-0.016, 0.008),
        (-0.016, -0.008),
        (-0.026, 0.0),
        (-0.030, 0.010),
    ]

    fetched = 0
    for idx, area in enumerate(targets, start=1):
        aid = area["id"]
        lon0, lat0 = area["center_lon"], area["center_lat"]
        if area["type"] == "special_zone":
            # Đặc khu Trường Sa là đảo san hô ngoài khơi không nằm trong lưới đất liền SoilGrids
            cache[aid] = {
                "status": "offshore_unmapped",
                "sand_pct": None,
                "silt_pct": None,
                "clay_pct": None,
                "bulk_density_gcm3": None,
                "soc_g_kg": None,
                "ksat_mm_h": None,
                "hsg": None,
                "texture_class": None,
                "soil_sample_offset_m": None,
            }
            continue

        found_rec: dict[str, Any] | None = None
        for dlon, dlat in offsets:
            res = query_soilgrids_point(session, lon0 + dlon, lat0 + dlat)
            time.sleep(0.35)
            if res and res.get("sand") is not None and res.get("clay") is not None:
                # Chú ý: d_factor của sand/silt/clay trong SoilGrids = 10 -> ra % (g/100g)
                sand_pct = float(res["sand"])
                clay_pct = float(res["clay"])
                silt_pct = float(res["silt"]) if res.get("silt") is not None else max(0.0, 100.0 - sand_pct - clay_pct)
                # Chuẩn hóa nhẹ tổng = 100% nếu sai số làm tròn nhỏ
                tot = sand_pct + silt_pct + clay_pct
                if tot > 0:
                    sand_pct = sand_pct * 100.0 / tot
                    silt_pct = silt_pct * 100.0 / tot
                    clay_pct = clay_pct * 100.0 / tot
                bdod = res.get("bdod")  # d_factor=100 -> kg/dm3 = g/cm3
                soc = res.get("soc")  # d_factor=10 -> g/kg
                ksat, hsg = compute_saxton_rawls_ksat(sand_pct, clay_pct, soc)
                offset_m = round(haversine_km(lon0, lat0, lon0 + dlon, lat0 + dlat) * 1000.0, 0)
                found_rec = {
                    "status": "ok" if offset_m == 0 else "ok_nearest_soil_offset",
                    "sand_pct": round(sand_pct, 1),
                    "silt_pct": round(silt_pct, 1),
                    "clay_pct": round(clay_pct, 1),
                    "bulk_density_gcm3": round(bdod, 2) if bdod is not None else None,
                    "soc_g_kg": round(soc, 2) if soc is not None else None,
                    "ksat_mm_h": ksat,
                    "hsg": hsg,
                    "texture_class": classify_usda_soil_texture(sand_pct, clay_pct),
                    "soil_sample_offset_m": offset_m,
                    "sample_lon": round(lon0 + dlon, 5),
                    "sample_lat": round(lat0 + dlat, 5),
                    "fetched_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
                }
                break

        if found_rec is None:
            cache[aid] = {
                "status": "unavailable",
                "sand_pct": None,
                "silt_pct": None,
                "clay_pct": None,
                "bulk_density_gcm3": None,
                "soc_g_kg": None,
                "ksat_mm_h": None,
                "hsg": None,
                "texture_class": None,
                "soil_sample_offset_m": None,
            }
        else:
            cache[aid] = found_rec
            fetched += 1

        if idx % 10 == 0 or idx == len(targets):
            cache_path.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"    • Tiến độ SoilGrids: {idx}/{len(targets)} (thành công: {fetched})", flush=True)

    # Luôn lưu cache cuối cùng (kể cả khi phần tử cuối bị continue như đặc khu hải đảo)
    cache_path.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
    return cache


# ---------------------------------------------------------------------------
# NGUỒN 3: Open-Meteo Soil Moisture (Thực tại + Mùa mưa ERA5) & Marine Tide
# ---------------------------------------------------------------------------
def collect_open_meteo_soil(
    session: requests.Session,
    areas: list[dict[str, Any]],
    raw_dir: Path,
    refresh: bool = False,
    skip: bool = False,
) -> dict[str, dict[str, Any]]:
    cache_path = raw_dir / "open_meteo_soil_moisture.json"
    if cache_path.exists() and not refresh:
        data = json.loads(cache_path.read_text(encoding="utf-8"))
        print(f"  [3/5 Open-Meteo] Dùng cache {cache_path.name} ({len(data)} khu vực)", flush=True)
        return data

    if skip:
        print("  [3/5 Open-Meteo] Bỏ qua theo cờ --skip-meteo", flush=True)
        return {}

    print(f"  [3/5 Open-Meteo] Gọi batch API độ ẩm đất (Forecast 14 ngày gần nhất + ERA5 mùa mưa) cho {len(areas)} khu vực...", flush=True)
    results: dict[str, dict[str, Any]] = {}
    batch_size = 15

    for start in range(0, len(areas), batch_size):
        chunk = areas[start : start + batch_size]
        lats = ",".join(f"{a['center_lat']:.4f}" for a in chunk)
        lons = ",".join(f"{a['center_lon']:.4f}" for a in chunk)

        # 3A. Độ ẩm đất hiện tại & 14 ngày gần đây (Forecast API)
        fc_map: list[dict[str, Any]] = []
        try:
            r_fc = session.get(
                OPEN_METEO_FORECAST_URL,
                params={
                    "latitude": lats,
                    "longitude": lons,
                    "hourly": "soil_moisture_0_to_1cm,soil_moisture_3_to_9cm,soil_moisture_9_to_27cm,soil_moisture_27_to_81cm",
                    "past_days": 7,
                    "forecast_days": 1,
                    "timezone": "Asia/Bangkok",
                },
                timeout=45,
            )
            if r_fc.status_code == 200:
                body = r_fc.json()
                fc_map = body if isinstance(body, list) else [body]
        except Exception as exc:
            print(f"    ⚠ Open-Meteo Forecast batch {start} lỗi: {exc}", flush=True)

        time.sleep(1.0)

        # 3B. Độ ẩm đất cao điểm mùa mưa (ERA5 tháng 10–12 năm 2024 để đánh giá độ bão hòa đất mùa lũ)
        era_map: list[dict[str, Any]] = []
        try:
            r_era = session.get(
                OPEN_METEO_ARCHIVE_URL,
                params={
                    "latitude": lats,
                    "longitude": lons,
                    "start_date": "2024-10-15",
                    "end_date": "2024-12-15",
                    "daily": "precipitation_sum",
                    "hourly": "soil_moisture_0_to_7cm,soil_moisture_7_to_28cm,soil_moisture_28_to_100cm",
                    "timezone": "Asia/Bangkok",
                },
                timeout=60,
            )
            if r_era.status_code == 200:
                body = r_era.json()
                era_map = body if isinstance(body, list) else [body]
        except Exception as exc:
            print(f"    ⚠ Open-Meteo ERA5 batch {start} lỗi: {exc}", flush=True)

        for i, area in enumerate(chunk):
            aid = area["id"]
            rec: dict[str, Any] = {
                "soil_moisture_recent_top_m3m3": None,
                "soil_moisture_recent_root_m3m3": None,
                "soil_moisture_wet_season_mean_m3m3": None,
                "soil_moisture_wet_season_p95_m3m3": None,
                "wet_season_precip_total_mm": None,
            }
            if i < len(fc_map):
                hr = fc_map[i].get("hourly") or {}
                top_vals = [v for k in ("soil_moisture_0_to_1cm", "soil_moisture_3_to_9cm") for v in (hr.get(k) or []) if v is not None]
                root_vals = [v for k in ("soil_moisture_9_to_27cm", "soil_moisture_27_to_81cm") for v in (hr.get(k) or []) if v is not None]
                if top_vals:
                    rec["soil_moisture_recent_top_m3m3"] = round(float(np.mean(top_vals)), 3)
                if root_vals:
                    rec["soil_moisture_recent_root_m3m3"] = round(float(np.mean(root_vals)), 3)

            if i < len(era_map):
                hr = era_map[i].get("hourly") or {}
                dy = era_map[i].get("daily") or {}
                sm_vals = [v for k in ("soil_moisture_0_to_7cm", "soil_moisture_7_to_28cm") for v in (hr.get(k) or []) if v is not None]
                if sm_vals:
                    arr = np.array(sm_vals, dtype=np.float32)
                    rec["soil_moisture_wet_season_mean_m3m3"] = round(float(np.mean(arr)), 3)
                    rec["soil_moisture_wet_season_p95_m3m3"] = round(float(np.percentile(arr, 95)), 3)
                pr_vals = [v for v in (dy.get("precipitation_sum") or []) if v is not None]
                if pr_vals:
                    rec["wet_season_precip_total_mm"] = round(float(np.sum(pr_vals)), 1)

            results[aid] = rec
        time.sleep(1.0)

    cache_path.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"    ✓ Đã lưu {cache_path.name} ({len(results)} khu vực)", flush=True)
    return results


def load_coastal_tide_peaks() -> list[dict[str, Any]]:
    path = DU_LIEU_API_DIR / "07_open_meteo_marine" / "marine_tide_wave_khanhhoa.json"
    if not path.exists():
        return []
    raw = json.loads(path.read_text(encoding="utf-8"))
    bays = []
    for rec in raw.get("records", []):
        bay = rec.get("bay") or {}
        sl = [v for v in ((rec.get("response") or {}).get("hourly") or {}).get("sea_level_height_msl", []) if v is not None]
        if sl:
            bays.append(
                {
                    "id": bay.get("id"),
                    "name": bay.get("name"),
                    "lat": float(bay["lat"]),
                    "lon": float(bay["lon"]),
                    "max_tide_msl_m": round(max(sl), 2),
                    "p95_tide_msl_m": round(float(np.percentile(sl, 95)), 2),
                }
            )
    return bays


# ---------------------------------------------------------------------------
# NGUỒN 4: Phân tích Địa mạo, Thủy văn, Lớp phủ đất từ Raster 10m–90m có sẵn
# ---------------------------------------------------------------------------
def extract_physical_raster_metrics(
    areas: list[dict[str, Any]], basins: list[dict[str, Any]]
) -> tuple[dict[str, dict[str, Any]], list[dict[str, Any]]]:
    print("  [4/5 Raster 10m–90m] Trích xuất đặc trưng địa mạo, hố trũng pluvial, WorldCover 10m & RiverATLAS...", flush=True)

    meta = json.loads((PUBLIC_HYDRO / "fvm_hydro_raster_meta.json").read_text(encoding="utf-8"))
    raw = gzip.decompress((PUBLIC_HYDRO / "fvm_hydro_raster_90m.bin.gz").read_bytes())
    _, rows, cols = struct.unpack_from("<HHH", raw, 4)
    n = rows * cols
    off = 12
    dem_m = np.frombuffer(raw, dtype="<i2", count=n, offset=off).reshape(rows, cols).astype(np.float32) * 0.1
    off += n * 2
    spill_m = np.frombuffer(raw, dtype="<i2", count=n, offset=off).reshape(rows, cols).astype(np.float32) * 0.1
    off += n * 2
    base_wse_m = np.frombuffer(raw, dtype="<i2", count=n, offset=off).reshape(rows, cols).astype(np.float32) * 0.1
    off += n * 2
    flags = np.frombuffer(raw, dtype=np.uint8, count=n, offset=off).reshape(rows, cols)

    bounds = meta["bounds"]
    cell_m = float(meta["dimensions"]["cellMeters"])
    cell_area_km2 = (cell_m * cell_m) / 1e6
    dx = (bounds["east"] - bounds["west"]) / cols
    dy = (bounds["north"] - bounds["south"]) / rows
    lons_1d = bounds["west"] + (np.arange(cols, dtype=np.float32) + 0.5) * dx
    lats_1d = bounds["north"] - (np.arange(rows, dtype=np.float32) + 0.5) * dy

    seed_type = (flags >> 4) & 0x03  # 0=land, 1=river, 2=lake, 3=ocean
    ocean_mask = seed_type == 3
    valid_land = ~ocean_mask
    # Cờ hố trũng đọng nước cục bộ (pluvial ponding) trong FVM hydro raster: bit 3 (0x08) hoặc kiểm tra theo flags
    # Kiểm tra cấu trúc bit cờ: bit 0..3 mã hóa kết nối / pluvial. Nếu bit 2 (0x04) hoặc bit 1 (0x02):
    # Ta đồng thời kiểm tra chính xác bằng HAND và địa hình lõm (tpi_5x5 < -0.5 & slope < 1.5)
    hand_m = np.maximum(0.0, dem_m - base_wse_m).astype(np.float32)

    ml2 = np.load(PROC_DIR / "ml2_geomorphology_features_90m.npz")
    slope_deg = ml2["slope_mean_7x7"].astype(np.float32)
    twi = ml2["twi_true"].astype(np.float32)
    tpi_5 = ml2["tpi_5x5"].astype(np.float32)
    plan_curv = ml2["plan_curv"].astype(np.float32)
    dist_river_s3 = ml2["dist_river_s3_m"].astype(np.float32)
    dist_river_all = ml2["dist_river_all_m"].astype(np.float32)
    dist_coast = ml2["dist_coast_m"].astype(np.float32)
    scs_cn = ml2["scs_cn_cell"].astype(np.float32)

    wc = np.load(PROC_DIR / "worldcover_90m_grid.npz")
    urban_pct = wc["urban_pct"].astype(np.float32)
    forest_pct = wc["forest_pct"].astype(np.float32)
    cropland_pct = wc["cropland_pct"].astype(np.float32)
    shrub_pct = wc["shrub_grass_pct"].astype(np.float32)
    water_pct = wc["water_pct"].astype(np.float32)

    # Xác định ô đọng nước mưa cục bộ (pluvial ponding) từ cờ raster + lòng chảo dốc thấp
    pluvial_flag_mask = ((flags & 0x04) != 0) & valid_land
    if int(np.sum(pluvial_flag_mask)) < 5000:
        # Dự phòng vật lý trực tiếp nếu cấu trúc bit cờ khác: vùng trũng lõm (tpi_5 <= -0.3m), dốc < 1.5° và HAND < 3m
        pluvial_flag_mask = valid_land & (tpi_5 <= -0.3) & (slope_deg < 1.5) & (hand_m < 3.0)

    # Đọc RiverATLAS để tính mật độ mạng lưới sông tự nhiên Horton Dd (km/km2)
    river_segments: list[tuple[float, float, float]] = []  # (mid_lon, mid_lat, len_km)
    riv_path = PUBLIC_HYDRO / "riveratlas_khanhhoa_ninhthuan.geojson"
    if riv_path.exists():
        riv_gj = json.loads(riv_path.read_text(encoding="utf-8"))
        for feat in riv_gj.get("features", []):
            geom = feat.get("geometry") or {}
            gt = geom.get("type")
            lines = [geom["coordinates"]] if gt == "LineString" else (geom["coordinates"] if gt == "MultiLineString" else [])
            for line in lines:
                for p1, p2 in zip(line[:-1], line[1:]):
                    mx, my = (p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5
                    lkm = haversine_km(p1[0], p1[1], p2[0], p2[1])
                    river_segments.append((mx, my, lkm))
    riv_arr = np.array(river_segments, dtype=np.float32) if river_segments else np.zeros((0, 3), dtype=np.float32)

    tide_bays = load_coastal_tide_peaks()

    area_metrics: dict[str, dict[str, Any]] = {}
    for area in areas:
        aid = area["id"]
        alon, alat = area["center_lon"], area["center_lat"]
        rad_km = area["analysis_radius_km"]

        if not (bounds["west"] <= alon <= bounds["east"] and bounds["south"] <= alat <= bounds["north"]):
            area_metrics[aid] = {"in_mainland_raster": False}
            continue

        # Cắt cửa sổ chỉ số hàng/cột chứa hình tròn bán kính rad_km (nhanh gấp 50 lần quét toàn lưới)
        dlat_deg = rad_km / 111.0
        dlon_deg = rad_km / (111.0 * math.cos(math.radians(alat)))
        r_min = max(0, int((bounds["north"] - (alat + dlat_deg)) / dy))
        r_max = min(rows - 1, int((bounds["north"] - (alat - dlat_deg)) / dy))
        c_min = max(0, int(((alon - dlon_deg) - bounds["west"]) / dx))
        c_max = min(cols - 1, int(((alon + dlon_deg) - bounds["west"]) / dx))

        sub_lons = lons_1d[c_min : c_max + 1][None, :]
        sub_lats = lats_1d[r_min : r_max + 1][:, None]
        dist_km = np.hypot((sub_lons - alon) * 111.0 * math.cos(math.radians(alat)), (sub_lats - alat) * 111.0)
        mask = (dist_km <= rad_km) & valid_land[r_min : r_max + 1, c_min : c_max + 1]
        n_cells = int(np.sum(mask))

        if n_cells == 0:
            area_metrics[aid] = {"in_mainland_raster": False}
            continue

        sl_r = slice(r_min, r_max + 1)
        sl_c = slice(c_min, c_max + 1)

        d_vals = dem_m[sl_r, sl_c][mask]
        h_vals = hand_m[sl_r, sl_c][mask]
        s_vals = slope_deg[sl_r, sl_c][mask]
        twi_vals = twi[sl_r, sl_c][mask]
        tpi_vals = tpi_5[sl_r, sl_c][mask]
        curv_vals = plan_curv[sl_r, sl_c][mask]
        dr_s3 = dist_river_s3[sl_r, sl_c][mask]
        dr_all = dist_river_all[sl_r, sl_c][mask]
        dc_vals = dist_coast[sl_r, sl_c][mask]
        cn_vals = scs_cn[sl_r, sl_c][mask]
        pluv_vals = pluvial_flag_mask[sl_r, sl_c][mask]

        urb_vals = urban_pct[sl_r, sl_c][mask]
        for_vals = forest_pct[sl_r, sl_c][mask]
        crp_vals = cropland_pct[sl_r, sl_c][mask]
        shr_vals = shrub_pct[sl_r, sl_c][mask]
        wat_vals = water_pct[sl_r, sl_c][mask]

        land_area_km2 = n_cells * cell_area_km2

        # Tính mật độ sông suối RiverATLAS (Horton Drainage Density)
        riv_len_km = 0.0
        if len(riv_arr) > 0:
            d_riv = np.hypot((riv_arr[:, 0] - alon) * 111.0 * math.cos(math.radians(alat)), (riv_arr[:, 1] - alat) * 111.0)
            riv_len_km = float(np.sum(riv_arr[d_riv <= rad_km, 2]))

        # Vịnh biển gần nhất để đánh giá áp lực triều cường cản tiêu
        nearest_bay = None
        nearest_tide_peak_m = 1.83
        if tide_bays:
            nearest_bay = min(tide_bays, key=lambda b: haversine_km(alon, alat, b["lon"], b["lat"]))
            nearest_tide_peak_m = float(nearest_bay["max_tide_msl_m"])

        p10_elev = float(np.percentile(d_vals, 10))
        min_dist_coast = float(np.percentile(dc_vals, 10))
        # Chỉ số nguy cơ triều cường cản tiêu (0 = không ảnh hưởng, 1 = ảnh hưởng rất nặng)
        if min_dist_coast > 8000.0 or p10_elev > 6.0:
            tidal_backwater_risk = 0.0
        else:
            coast_factor = clamp(1.0 - min_dist_coast / 8000.0, 0.0, 1.0)
            elev_factor = clamp((nearest_tide_peak_m + 2.5 - p10_elev) / 4.0, 0.0, 1.0)
            tidal_backwater_risk = round(coast_factor * elev_factor, 3)

        # Ánh xạ tên lưu vực chính chứa tâm khu vực
        basin_name = "Ven biển / Tiểu lưu vực độc lập"
        pt = Point(alon, alat)
        for b in basins:
            if b["geometry"].contains(pt):
                basin_name = b["name"]
                break

        area_metrics[aid] = {
            "in_mainland_raster": True,
            "basin_name": basin_name,
            "sampled_land_area_km2": round(land_area_km2, 2),
            "mean_elevation_m": round(float(np.mean(d_vals)), 2),
            "p10_elevation_m": round(p10_elev, 2),
            "mean_slope_deg": round(float(np.mean(s_vals)), 2),
            "flat_terrain_pct": round(float(np.mean(s_vals < 1.5) * 100.0), 1),
            "mean_hand_m": round(float(np.mean(h_vals)), 2),
            "low_hand_lt2m_pct": round(float(np.mean(h_vals < 2.0) * 100.0), 1),
            "mean_twi": round(float(np.mean(twi_vals)), 2),
            "mean_tpi_5x5_m": round(float(np.mean(tpi_vals)), 2),
            "convergent_basin_pct": round(float(np.mean(curv_vals < -0.05) * 100.0), 1),
            "pluvial_ponding_pct": round(float(np.mean(pluv_vals) * 100.0), 1),
            "dist_to_major_river_m": round(float(np.mean(dr_s3)), 0),
            "dist_to_any_river_m": round(float(np.mean(dr_all)), 0),
            "dist_to_coast_m": round(float(np.mean(dc_vals)), 0),
            "riveratlas_length_km": round(riv_len_km, 2),
            "riveratlas_density_km_km2": round(riv_len_km / max(0.5, land_area_km2), 3),
            "impervious_urban_pct": round(float(np.mean(urb_vals)), 1),
            "forest_cover_pct": round(float(np.mean(for_vals)), 1),
            "cropland_pct": round(float(np.mean(crp_vals)), 1),
            "shrub_grass_pct": round(float(np.mean(shr_vals)), 1),
            "surface_water_pct": round(float(np.mean(wat_vals)), 1),
            "mean_scs_cn": round(float(np.mean(cn_vals)), 1),
            "nearest_tide_bay": nearest_bay["name"] if nearest_bay else None,
            "nearest_tide_peak_msl_m": nearest_tide_peak_m,
            "tidal_backwater_risk": tidal_backwater_risk,
        }

    # Thống kê tổng hợp cấp 6 lưu vực sông chính
    basin_summaries: list[dict[str, Any]] = []
    for b in basins:
        b_areas = [a["id"] for a in areas if area_metrics.get(a["id"], {}).get("basin_name") == b["name"]]
        basin_summaries.append(
            {
                "id": b["id"],
                "name": b["name"],
                "main_river": b["main_river"],
                "area_km2": b["area_km2_reported"],
                "tc_hours": b["tc_hours"],
                "peak_flood_m3s": b["peak_flood_m3s"],
                "admin_unit_ids": b_areas,
            }
        )

    return area_metrics, basin_summaries


# ---------------------------------------------------------------------------
# NGUỒN 5: Google News RSS — Thực chứng ngập úng / điểm nghẽn thoát nước
# ---------------------------------------------------------------------------
def collect_drainage_news(
    session: requests.Session,
    areas: list[dict[str, Any]],
    raw_dir: Path,
    refresh: bool = False,
    skip: bool = False,
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    cache_path = raw_dir / "drainage_news_raw.json"
    if skip:
        print("  [5/5 News RSS] Bỏ qua theo cờ --skip-news", flush=True)
        return [], {a["id"]: 0 for a in areas}

    items: list[dict[str, Any]] = []
    if cache_path.exists() and not refresh:
        items = json.loads(cache_path.read_text(encoding="utf-8"))
        print(f"  [5/5 News RSS] Dùng cache {cache_path.name} ({len(items)} bài báo)", flush=True)
    else:
        print("  [5/5 News RSS] Thu thập bài báo thực chứng về thoát nước / ngập úng Khánh Hòa – Ninh Thuận...", flush=True)
        seen_links: set[str] = set()
        for q in GOOGLE_NEWS_QUERIES:
            url = (
                "https://news.google.com/rss/search?"
                + urllib.parse.urlencode({"q": q, "hl": "vi", "gl": "VN", "ceid": "VN:vi"})
            )
            try:
                resp = session.get(url, timeout=25)
                if resp.status_code != 200:
                    continue
                root = ET.fromstring(resp.content)
                for item in root.findall("./channel/item"):
                    title = html_lib.unescape(item.findtext("title") or "").strip()
                    link = (item.findtext("link") or "").strip()
                    pub = (item.findtext("pubDate") or "").strip()
                    source = (item.findtext("source") or "").strip()
                    if not title or link in seen_links:
                        continue
                    seen_links.add(link)
                    items.append(
                        {
                            "title": title,
                            "source": source,
                            "pub_date": pub,
                            "link": link,
                            "query": q,
                        }
                    )
            except Exception as exc:
                print(f"    ⚠ Google News RSS ({q[:30]}...) lỗi: {exc}", flush=True)
            time.sleep(0.8)
        cache_path.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"    ✓ Thu được {len(items)} bài báo thực chứng", flush=True)

    # Xây dựng từ khóa khớp từng khu vực (tên mới + các đơn vị sáp nhập cũ)
    area_keywords: dict[str, list[str]] = {}
    for area in areas:
        kws: list[str] = []
        clean_name = re.sub(r"^(Phường|Xã|Đặc khu)\s+", "", area["name"], flags=re.IGNORECASE).strip()
        if len(clean_name) >= 4:
            kws.append(strip_accents(clean_name))
        for fu in area["former_units_list"]:
            fu_clean = strip_accents(fu)
            if len(fu_clean) >= 4:
                kws.append(fu_clean)
        area_keywords[area["id"]] = sorted(set(kws), key=len, reverse=True)

    mentions_count: dict[str, int] = {a["id"]: 0 for a in areas}
    enriched_news: list[dict[str, Any]] = []
    for item in items:
        norm_title = strip_accents(item["title"])
        matched_ids: list[str] = []
        matched_names: list[str] = []
        for area in areas:
            aid = area["id"]
            if any(re.search(rf"\b{re.escape(kw)}\b", norm_title) for kw in area_keywords[aid]):
                matched_ids.append(aid)
                matched_names.append(area["name"])
                mentions_count[aid] += 1
        enriched_news.append(
            {
                **item,
                "matched_area_ids": ";".join(matched_ids),
                "matched_area_names": "; ".join(matched_names),
            }
        )
    return enriched_news, mentions_count


# ---------------------------------------------------------------------------
# TÍNH CHỈ SỐ TỔNG HỢP MỨC ĐỘ THOÁT NƯỚC (DCI: Drainage Capacity Index 0–100)
# ---------------------------------------------------------------------------
def classify_drainage_grade(score: float | None) -> tuple[str | None, str | None, str | None]:
    if score is None:
        return None, "Chưa đủ dữ liệu đất liền", "#94a3b8"
    if score >= 80.0:
        return "A", "Rất tốt (Thoát nước nhanh)", "#16a34a"
    if score >= 65.0:
        return "B", "Tốt (Tiêu thoát ổn định)", "#65a30d"
    if score >= 50.0:
        return "C", "Trung bình (Có nguy cơ úng cục bộ khi mưa lớn)", "#eab308"
    if score >= 35.0:
        return "D", "Kém (Thoát chậm, dễ ngập úng)", "#f97316"
    return "E", "Rất kém (Điểm nghẽn tiêu thoát, ngập sâu kéo dài)", "#dc2626"


def score_area_drainage(
    area: dict[str, Any],
    phys: dict[str, Any],
    soil: dict[str, Any],
    osm: dict[str, Any],
    meteo: dict[str, Any],
    news_mentions: int,
) -> dict[str, Any]:
    """
    Tính 5 chỉ số thành phần (0–100, càng cao = thoát nước càng tốt) và DCI tổng hợp:
      1. topo_drainage_score      (30%): Tự chảy địa hình (Slope, HAND, TWI, Pluvial Ponding)
      2. soil_infiltration_score  (20%): Độ thấm đất tự nhiên (SoilGrids Ksat + SCS-CN)
      3. surface_permeability_score (20%): Khả năng thấm bề mặt (WorldCover urban/forest)
      4. network_infra_score      (20%): Mạng lưới tiêu thoát (RiverATLAS + OSM kênh mương/cống/hồ)
      5. outlet_backwater_score   (10%): Thông thoáng cửa xả & triều cường + bão hòa đất mùa mưa
    """
    in_raster = bool(phys.get("in_mainland_raster"))
    bottlenecks: list[str] = []
    sources_used: list[str] = []

    # 1. Địa hình tự chảy (30%)
    topo_score: float | None = None
    if in_raster:
        sources_used.append("FABDEM_90m_HydroRaster")
        slope = float(phys["mean_slope_deg"])
        hand = float(phys["mean_hand_m"])
        twi = float(phys["mean_twi"])
        pluv = float(phys["pluvial_ponding_pct"])
        low_hand = float(phys["low_hand_lt2m_pct"])

        # Độ dốc: 0° -> 15đ (rất bằng phẳng, chảy chậm), >=8° -> 95đ
        s_slope = clamp(15.0 + min(slope, 10.0) * 8.0, 10.0, 95.0)
        # HAND: cao hơn sông càng lớn càng dễ thoát tự chảy (0m -> 10đ, >=12m -> 95đ)
        s_hand = clamp(10.0 + min(hand, 12.0) * 7.08, 10.0, 95.0)
        # TWI: TWI thấp (6-8) thoát tốt, TWI cao (>=14) tụ nước đọng
        s_twi = clamp(100.0 - max(0.0, twi - 6.0) * 9.0, 10.0, 95.0)
        # Phạt hố trũng pluvial & diện tích HAND < 2m
        s_pluv = clamp(100.0 - pluv * 3.0 - low_hand * 0.45, 5.0, 100.0)

        topo_score = round(0.32 * s_slope + 0.28 * s_hand + 0.20 * s_twi + 0.20 * s_pluv, 1)

        if slope < 1.8:
            bottlenecks.append(f"Địa hình bằng phẳng, độ dốc thấp ({slope:.1f}°)")
        if low_hand >= 25.0:
            bottlenecks.append(f"Tỷ lệ vùng trũng ven sông HAND < 2m cao ({low_hand:.0f}%)")
        if pluv >= 8.0:
            bottlenecks.append(f"Nhiều hố trũng đọng nước mưa cục bộ ({pluv:.1f}%)")

    # 2. Độ thấm của đất (20%)
    soil_score: float | None = None
    ksat = soil.get("ksat_mm_h")
    cn = phys.get("mean_scs_cn") if in_raster else None
    if ksat is not None:
        sources_used.append("ISRIC_SoilGrids_v2")
        # Log scale Ksat: 1 mm/h -> 15đ, 5 mm/h -> 45đ, 15 mm/h -> 68đ, 40 mm/h -> 88đ, >=80 -> 98đ
        s_ksat = clamp(15.0 + 44.0 * math.log10(max(1.0, float(ksat))), 10.0, 98.0)
        if cn is not None:
            # SCS-CN: 60 (thấm rất tốt) -> 95đ, 92 (không thấm) -> 15đ
            s_cn = clamp(95.0 - max(0.0, float(cn) - 60.0) * 2.5, 10.0, 98.0)
            soil_score = round(0.65 * s_ksat + 0.35 * s_cn, 1)
        else:
            soil_score = round(s_ksat, 1)
        if float(ksat) < 8.0:
            bottlenecks.append(f"Đất thấm chậm (Ksat={ksat:.1f} mm/h, nhóm {soil.get('hsg')})")
    elif cn is not None:
        soil_score = round(clamp(95.0 - max(0.0, float(cn) - 60.0) * 2.5, 10.0, 98.0), 1)

    # 3. Độ thấm bề mặt sử dụng đất (20%)
    surface_score: float | None = None
    if in_raster:
        sources_used.append("ESA_WorldCover_10m")
        urb = float(phys["impervious_urban_pct"])
        for_p = float(phys["forest_cover_pct"])
        shr_p = float(phys["shrub_grass_pct"])
        wat_p = float(phys["surface_water_pct"])
        # Bê tông hóa đô thị làm giảm mạnh khả năng thấm tại chỗ; rừng & mặt nước điều hòa hỗ trợ giữ/tiêu nước
        s_imperv = clamp(95.0 - urb * 1.45, 5.0, 95.0)
        s_veg = clamp(35.0 + 0.65 * for_p + 0.35 * shr_p + 0.8 * min(wat_p, 15.0), 25.0, 98.0)
        surface_score = round(0.65 * s_imperv + 0.35 * s_veg, 1)
        if urb >= 25.0:
            bottlenecks.append(f"Bê tông hóa đô thị cao ({urb:.1f}% bề mặt không thấm)")

    # 4. Năng lực mạng lưới & hạ tầng tiêu thoát (20%)
    network_score: float | None = None
    has_osm = bool(osm)
    if has_osm:
        sources_used.append("OSM_Overpass_Drainage")
    if in_raster or has_osm:
        riv_dd = float(phys.get("riveratlas_density_km_km2", 0.0)) if in_raster else 0.0
        osm_dd = float(osm.get("osm_total_drainage_density_km_km2", 0.0)) if has_osm else 0.0
        # Tổng hợp mật độ thoát nước hiệu dụng (không cộng trùng hoàn toàn, lấy max + 0.35 * phần bổ sung kênh mương nhân tạo)
        art_km = float(osm.get("osm_artificial_drain_km", 0.0)) if has_osm else 0.0
        area_km2 = math.pi * (area["analysis_radius_km"] ** 2)
        art_dd = art_km / area_km2
        eff_dd = max(riv_dd, osm_dd) + 0.5 * art_dd

        # Mật độ lưới tiêu chuẩn: 0 km/km2 -> 25đ, 1.5 km/km2 -> 70đ, >=3.0 km/km2 -> 95đ
        s_dd = clamp(25.0 + eff_dd * 26.0, 20.0, 95.0)

        # Thưởng hạ tầng nhân tạo: cống, trạm bơm, đập/cống điều tiết, hồ điều hòa
        culverts = int(osm.get("osm_culvert_count", 0)) if has_osm else 0
        structs = int(osm.get("osm_hydraulic_structures_count", 0)) if has_osm else 0
        retentions = int(osm.get("osm_retention_water_count", 0)) if has_osm else 0
        infra_bonus = min(20.0, culverts * 1.5 + structs * 2.5 + retentions * 1.2)

        # Khoảng cách tới trục tiêu thoát chính (sông suối gần nhất)
        if in_raster:
            sources_used.append("RiverATLAS")
            d_riv = float(phys["dist_to_any_river_m"])
            s_dist = clamp(95.0 - d_riv / 45.0, 20.0, 95.0)
            network_score = round(clamp(0.50 * s_dd + 0.35 * s_dist + 0.15 * (40.0 + infra_bonus * 3.0), 10.0, 98.0), 1)
        else:
            network_score = round(clamp(0.75 * s_dd + 0.25 * (40.0 + infra_bonus * 3.0), 10.0, 98.0), 1)

        if eff_dd < 0.45 and art_km < 1.0:
            bottlenecks.append(f"Mật độ kênh mương & trục tiêu thoát thưa ({eff_dd:.2f} km/km²)")

    # 5. Thông thoáng cửa xả, áp lực triều cường & độ bão hòa đất mùa mưa (10%)
    outlet_score: float | None = None
    sm_wet = meteo.get("soil_moisture_wet_season_p95_m3m3")
    if sm_wet is not None:
        sources_used.append("OpenMeteo_ERA5_SoilMoisture")
    if in_raster:
        tidal_risk = float(phys["tidal_backwater_risk"])
        s_tide = clamp(98.0 - tidal_risk * 80.0, 15.0, 98.0)
        if sm_wet is not None:
            # Độ ẩm đất mùa mưa p95: 0.25 -> 85đ (còn dư địa thấm), >=0.45 -> 20đ (bão hòa nước)
            s_sat = clamp(95.0 - max(0.0, float(sm_wet) - 0.22) * 300.0, 15.0, 95.0)
            outlet_score = round(0.65 * s_tide + 0.35 * s_sat, 1)
        else:
            outlet_score = round(s_tide, 1)
        if tidal_risk >= 0.45:
            bottlenecks.append(
                f"Chịu ảnh hưởng triều cường ven biển cản tiêu (rủi ro {tidal_risk:.2f}, đỉnh triều ~{phys['nearest_tide_peak_msl_m']} m)"
            )
    elif sm_wet is not None:
        outlet_score = round(clamp(95.0 - max(0.0, float(sm_wet) - 0.22) * 300.0, 15.0, 95.0), 1)

    if news_mentions >= 2:
        sources_used.append("GoogleNews_RSS")
        bottlenecks.append(f"Có {news_mentions} tin báo chí phản ánh tình trạng ngập úng / thoát nước")

    # Tổng hợp có trọng số (chuẩn hóa lại nếu thiếu thành phần, tuyệt đối không bịa số)
    weighted_parts = [
        (topo_score, 0.30),
        (soil_score, 0.20),
        (surface_score, 0.20),
        (network_score, 0.20),
        (outlet_score, 0.10),
    ]
    avail_w = sum(w for val, w in weighted_parts if val is not None)
    if avail_w >= 0.50:
        dci = round(sum(val * w for val, w in weighted_parts if val is not None) / avail_w, 1)
    else:
        dci = None

    grade, label, color = classify_drainage_grade(dci)
    completeness = round(avail_w * 100.0, 0)

    if not bottlenecks and dci is not None:
        bottlenecks.append("Không ghi nhận điểm nghẽn tiêu thoát nghiêm trọng trên dữ liệu nền")

    return {
        "area_id": area["id"],
        "area_name": area["name"],
        "area_type": area["type"],
        "type_label": area["type_label"],
        "province": area["province"],
        "basin_name": phys.get("basin_name"),
        "former_units": area["former_units"],
        "center_lon": area["center_lon"],
        "center_lat": area["center_lat"],
        "analysis_radius_km": area["analysis_radius_km"],
        # Kết quả tổng hợp mức độ thoát nước
        "drainage_capacity_index": dci,
        "drainage_grade": grade,
        "drainage_level_vi": label,
        "drainage_color": color,
        "topo_drainage_score": topo_score,
        "soil_infiltration_score": soil_score,
        "surface_permeability_score": surface_score,
        "network_infra_score": network_score,
        "outlet_backwater_score": outlet_score,
        "bottleneck_factors": "; ".join(bottlenecks),
        # Chi tiết địa mạo – thủy văn (FABDEM / HydroRaster / WorldCover / RiverATLAS)
        "mean_elevation_m": phys.get("mean_elevation_m"),
        "p10_elevation_m": phys.get("p10_elevation_m"),
        "mean_slope_deg": phys.get("mean_slope_deg"),
        "flat_terrain_pct": phys.get("flat_terrain_pct"),
        "mean_hand_m": phys.get("mean_hand_m"),
        "low_hand_lt2m_pct": phys.get("low_hand_lt2m_pct"),
        "mean_twi": phys.get("mean_twi"),
        "pluvial_ponding_pct": phys.get("pluvial_ponding_pct"),
        "impervious_urban_pct": phys.get("impervious_urban_pct"),
        "forest_cover_pct": phys.get("forest_cover_pct"),
        "cropland_pct": phys.get("cropland_pct"),
        "surface_water_pct": phys.get("surface_water_pct"),
        "mean_scs_cn": phys.get("mean_scs_cn"),
        "dist_to_major_river_m": phys.get("dist_to_major_river_m"),
        "dist_to_any_river_m": phys.get("dist_to_any_river_m"),
        "dist_to_coast_m": phys.get("dist_to_coast_m"),
        "riveratlas_density_km_km2": phys.get("riveratlas_density_km_km2"),
        "tidal_backwater_risk": phys.get("tidal_backwater_risk"),
        "nearest_tide_peak_msl_m": phys.get("nearest_tide_peak_msl_m"),
        # Chi tiết đất & độ thấm (ISRIC SoilGrids v2.0)
        "soil_sand_pct": soil.get("sand_pct"),
        "soil_silt_pct": soil.get("silt_pct"),
        "soil_clay_pct": soil.get("clay_pct"),
        "soil_bulk_density_gcm3": soil.get("bulk_density_gcm3"),
        "soil_soc_g_kg": soil.get("soc_g_kg"),
        "soil_ksat_mm_h": soil.get("ksat_mm_h"),
        "soil_hsg": soil.get("hsg"),
        "soil_texture_class": soil.get("texture_class"),
        "soil_sample_offset_m": soil.get("soil_sample_offset_m"),
        # Chi tiết hạ tầng thoát nước (OSM Overpass)
        "osm_artificial_drain_km": osm.get("osm_artificial_drain_km"),
        "osm_natural_waterway_km": osm.get("osm_natural_waterway_km"),
        "osm_total_drainage_density_km_km2": osm.get("osm_total_drainage_density_km_km2"),
        "osm_culvert_count": osm.get("osm_culvert_count"),
        "osm_hydraulic_structures_count": osm.get("osm_hydraulic_structures_count"),
        "osm_pumping_station_count": osm.get("osm_pumping_station_count"),
        "osm_retention_water_count": osm.get("osm_retention_water_count"),
        # Độ ẩm đất (Open-Meteo) & Thực chứng báo chí
        "soil_moisture_recent_top_m3m3": meteo.get("soil_moisture_recent_top_m3m3"),
        "soil_moisture_wet_season_mean_m3m3": meteo.get("soil_moisture_wet_season_mean_m3m3"),
        "soil_moisture_wet_season_p95_m3m3": meteo.get("soil_moisture_wet_season_p95_m3m3"),
        "wet_season_precip_total_mm": meteo.get("wet_season_precip_total_mm"),
        "news_waterlogging_mentions": news_mentions,
        # Độ đầy đủ & nguồn dữ liệu
        "data_completeness_pct": completeness,
        "sources_used": ";".join(sorted(set(sources_used))),
    }


# ---------------------------------------------------------------------------
# Xuất CSV, JSON, GeoJSON & Manifest
# ---------------------------------------------------------------------------
def export_outputs(
    out_dir: Path,
    records: list[dict[str, Any]],
    basin_summaries: list[dict[str, Any]],
    news_rows: list[dict[str, Any]],
    duration_s: float,
) -> None:
    # 1. CSV bảng tổng hợp 65 khu vực (UTF-8-SIG để mở trực tiếp tiếng Việt trên Excel)
    csv_path = out_dir / "area_drainage_capacity.csv"
    fieldnames = list(records[0].keys())
    with csv_path.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(records)

    # 2. CSV thực chứng báo chí
    news_csv_path = out_dir / "drainage_news_evidence.csv"
    news_fields = ["title", "source", "pub_date", "matched_area_ids", "matched_area_names", "query", "link"]
    with news_csv_path.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=news_fields)
        writer.writeheader()
        for row in news_rows:
            writer.writerow({k: row.get(k, "") for k in news_fields})

    # 3. Tính thống kê theo lưu vực và phân bố hạng thoát nước toàn tỉnh
    rec_by_id = {r["area_id"]: r for r in records}
    for b in basin_summaries:
        b_scores = [rec_by_id[aid]["drainage_capacity_index"] for aid in b["admin_unit_ids"] if rec_by_id[aid]["drainage_capacity_index"] is not None]
        b["admin_unit_count"] = len(b["admin_unit_ids"])
        b["mean_drainage_index"] = round(float(np.mean(b_scores)), 1) if b_scores else None
        b["min_drainage_index"] = round(float(np.min(b_scores)), 1) if b_scores else None
        _, b["drainage_level_vi"], _ = classify_drainage_grade(b["mean_drainage_index"])

    valid_scores = [r["drainage_capacity_index"] for r in records if r["drainage_capacity_index"] is not None]
    grade_dist: dict[str, int] = {"A": 0, "B": 0, "C": 0, "D": 0, "E": 0, "unmapped": 0}
    for r in records:
        g = r["drainage_grade"]
        if g in grade_dist:
            grade_dist[g] += 1
        else:
            grade_dist["unmapped"] += 1

    ranked_lowest = sorted(
        [r for r in records if r["drainage_capacity_index"] is not None],
        key=lambda r: r["drainage_capacity_index"],
    )[:10]

    # 4. JSON tổng hợp chuẩn
    json_path = out_dir / "area_drainage_capacity.json"
    summary_payload = {
        "metadata": {
            "title": "Dữ liệu Mức độ Thoát nước Khu vực (Drainage Capacity Index) – Tỉnh Khánh Hòa mở rộng",
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "generated_at_vn": dt.datetime.now(TZ_VN).isoformat(),
            "total_areas": len(records),
            "scored_areas": len(valid_scores),
            "mean_dci": round(float(np.mean(valid_scores)), 1) if valid_scores else None,
            "grade_distribution": grade_dist,
            "methodology": {
                "formula": "DCI = 0.30*Topo + 0.20*SoilInfiltration(Ksat+CN) + 0.20*SurfacePermeability + 0.20*NetworkInfra + 0.10*OutletBackwater",
                "ksat_model": "Saxton & Rawls (2006) Pedotransfer Functions on ISRIC SoilGrids v2.0 (0-30 cm)",
                "grades": {
                    "A": "80-100: Rất tốt (Thoát nước nhanh)",
                    "B": "65-79.9: Tốt (Tiêu thoát ổn định)",
                    "C": "50-64.9: Trung bình (Nguy cơ úng cục bộ khi mưa lớn)",
                    "D": "35-49.9: Kém (Thoát chậm, dễ ngập úng)",
                    "E": "0-34.9: Rất kém (Điểm nghẽn tiêu thoát, ngập sâu kéo dài)",
                },
            },
            "attributions": [
                "© OpenStreetMap contributors (ODbL) via Overpass API",
                "ISRIC SoilGrids v2.0 (CC BY 4.0) — https://soilgrids.org/",
                "Open-Meteo Forecast & ERA5 Archive (CC BY 4.0) — https://open-meteo.com/",
                "ESA WorldCover 10m v200 (CC BY 4.0) & FABDEM 30m & RiverATLAS",
            ],
        },
        "top_10_lowest_drainage_areas": [
            {
                "area_id": r["area_id"],
                "area_name": r["area_name"],
                "drainage_capacity_index": r["drainage_capacity_index"],
                "drainage_grade": r["drainage_grade"],
                "drainage_level_vi": r["drainage_level_vi"],
                "bottleneck_factors": r["bottleneck_factors"],
            }
            for r in ranked_lowest
        ],
        "basins": basin_summaries,
        "areas": records,
    }
    json_path.write_text(json.dumps(summary_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # 5. GeoJSON sẵn sàng nạp lên bản đồ 3D WebGIS / QGIS
    geojson_path = out_dir / "area_drainage_capacity.geojson"
    gj_payload = {
        "type": "FeatureCollection",
        "metadata": summary_payload["metadata"],
        "features": [
            {
                "type": "Feature",
                "id": r["area_id"],
                "properties": {k: v for k, v in r.items() if k not in ("center_lon", "center_lat")},
                "geometry": {
                    "type": "Point",
                    "coordinates": [r["center_lon"], r["center_lat"]],
                },
            }
            for r in records
        ],
    }
    geojson_path.write_text(json.dumps(gj_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # 6. Manifest chuẩn du_lieu_api
    out_files = [csv_path, json_path, geojson_path, news_csv_path]
    manifest = {
        "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
        "duration_seconds": round(duration_s, 2),
        "total_areas": len(records),
        "scored_areas": len(valid_scores),
        "grade_distribution": grade_dist,
        "files": [
            {
                "name": p.name,
                "bytes": p.stat().st_size,
                "size_human": format_size(p.stat().st_size),
            }
            for p in out_files
            if p.exists()
        ],
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")


# ---------------------------------------------------------------------------
# Entrypoint CLI
# ---------------------------------------------------------------------------
def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Thu thập dữ liệu mức độ thoát nước (Drainage Capacity) cho 65 khu vực Khánh Hòa mở rộng."
    )
    parser.add_argument("--out-dir", type=Path, default=SCRIPT_DIR, help="Thư mục lưu đầu ra")
    parser.add_argument("--refresh-all", action="store_true", help="Tải mới toàn bộ API, bỏ qua cache")
    parser.add_argument("--refresh-osm", action="store_true", help="Tải mới dữ liệu OSM Overpass")
    parser.add_argument("--refresh-soil", action="store_true", help="Tải mới dữ liệu ISRIC SoilGrids v2.0")
    parser.add_argument("--refresh-meteo", action="store_true", help="Tải mới dữ liệu Open-Meteo Soil Moisture")
    parser.add_argument("--refresh-news", action="store_true", help="Tải mới tin tức ngập úng Google News RSS")
    parser.add_argument("--skip-osm", action="store_true", help="Bỏ qua truy vấn OSM Overpass")
    parser.add_argument("--skip-soil", action="store_true", help="Bỏ qua truy vấn ISRIC SoilGrids")
    parser.add_argument("--skip-meteo", action="store_true", help="Bỏ qua truy vấn Open-Meteo")
    parser.add_argument("--skip-news", action="store_true", help="Bỏ qua truy vấn Google News RSS")
    parser.add_argument("--max-soil-areas", type=int, default=0, help="Giới hạn số khu vực gọi SoilGrids (0 = tất cả)")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    t0 = time.perf_counter()

    out_dir: Path = args.out_dir.resolve()
    raw_dir = out_dir / "raw"
    raw_dir.mkdir(parents=True, exist_ok=True)

    print("=" * 82)
    print("  FVM 3D — THU THẬP DỮ LIỆU MỨC ĐỘ THOÁT NƯỚC KHU VỰC (65 PHƯỜNG/XÃ & 6 LƯU VỰC)")
    print("=" * 82)

    areas = load_admin_areas()
    basins = load_basins()
    print(f"  • Đã nạp {len(areas)} đơn vị hành chính & {len(basins)} lưu vực chính.", flush=True)

    session = make_session()

    # 1. OSM Overpass
    osm_raw = collect_osm_drainage(
        session, raw_dir, refresh=(args.refresh_all or args.refresh_osm), skip=args.skip_osm
    )
    osm_by_area = index_osm_drainage_for_areas(osm_raw, areas)

    # 2. ISRIC SoilGrids v2.0
    soil_by_area = collect_soilgrids(
        session,
        areas,
        raw_dir,
        refresh=(args.refresh_all or args.refresh_soil),
        skip=args.skip_soil,
        max_areas=args.max_soil_areas,
    )

    # 3. Open-Meteo Soil Moisture
    meteo_by_area = collect_open_meteo_soil(
        session, areas, raw_dir, refresh=(args.refresh_all or args.refresh_meteo), skip=args.skip_meteo
    )

    # 4. Local 10m-90m Physical Rasters
    phys_by_area, basin_summaries = extract_physical_raster_metrics(areas, basins)

    # 5. Google News RSS Evidence
    news_rows, news_mentions = collect_drainage_news(
        session, areas, raw_dir, refresh=(args.refresh_all or args.refresh_news), skip=args.skip_news
    )

    # Tổng hợp & chấm điểm DCI cho 65 khu vực
    records: list[dict[str, Any]] = []
    for area in areas:
        aid = area["id"]
        rec = score_area_drainage(
            area=area,
            phys=phys_by_area.get(aid, {}),
            soil=soil_by_area.get(aid, {}),
            osm=osm_by_area.get(aid, {}),
            meteo=meteo_by_area.get(aid, {}),
            news_mentions=news_mentions.get(aid, 0),
        )
        records.append(rec)

    duration_s = time.perf_counter() - t0
    export_outputs(out_dir, records, basin_summaries, news_rows, duration_s)

    # In tóm tắt Top 10 khu vực thoát nước kém nhất & tốt nhất
    scored = sorted([r for r in records if r["drainage_capacity_index"] is not None], key=lambda r: r["drainage_capacity_index"])
    print("\n" + "-" * 82)
    print("  TOP 10 KHU VỰC CÓ MỨC ĐỘ THOÁT NƯỚC KÉM NHẤT (CẦN ƯU TIÊN CẢNH BÁO / TIÊU ÚNG):")
    print("-" * 82)
    for r in scored[:10]:
        print(
            f"  • {r['area_name']:<24} | DCI={r['drainage_capacity_index']:5.1f} (Hạng {r['drainage_grade']}) "
            f"| Urban={str(r['impervious_urban_pct']):>4}% | Ksat={str(r['soil_ksat_mm_h']):>5} mm/h "
            f"| HAND={str(r['mean_hand_m']):>4}m | OSM_drain={str(r['osm_artificial_drain_km']):>5}km"
        )

    print("\n" + "-" * 82)
    print("  TOP 5 KHU VỰC CÓ MỨC ĐỘ THOÁT NƯỚC TỐT NHẤT:")
    print("-" * 82)
    for r in scored[-5:][::-1]:
        print(
            f"  • {r['area_name']:<24} | DCI={r['drainage_capacity_index']:5.1f} (Hạng {r['drainage_grade']}) "
            f"| Slope={str(r['mean_slope_deg']):>4}° | Ksat={str(r['soil_ksat_mm_h']):>5} mm/h "
            f"| Forest={str(r['forest_cover_pct']):>4}%"
        )

    print("\n" + "=" * 82)
    print(f"  ✓ HOÀN TẤT TRONG {duration_s:.1f}s! Dữ liệu đã lưu tại: {out_dir}")
    print("=" * 82)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
