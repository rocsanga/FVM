"""
scripts/build_urban_buildings_data.py
Pipeline xây dựng dữ liệu mô hình tòa nhà 3D phân mảnh theo từng khu vực đô thị
cho phân hệ độc lập: FVM Urban Flood 3D (Nhà 3D Ngập Lụt).

Nguồn dữ liệu:
1. Hình học & thuộc tính công trình thực tế: OpenStreetMap (Overpass API, ODbL).
2. Cao độ nền đất Bare-Earth 30m: data/fabdem_30m_dtm.tif (fallback: khanhhoa_ninhthuan_dem_grid.json).
3. Cao độ tương đối so với sông (HAND): public/data/hydro/fvm_hydro_raster_90m.bin.gz.

Đầu ra:
- public/data/urban_buildings/zones_manifest.json
- public/data/urban_buildings/<zone_id>.buildings.geojson.gz
"""

import gzip
import hashlib
import json
import math
import os
import struct
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

try:
    import tifffile
except ImportError:
    tifffile = None  # type: ignore

if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

from dem_grid_codec import load_dem_grid_json  # noqa: E402

FABDEM_PATH = os.path.join(ROOT_DIR, "data", "fabdem_30m_dtm.tif")
DEM_JSON_PATH = os.path.join(ROOT_DIR, "public", "data", "khanhhoa_ninhthuan_dem_grid.json")
HYDRO_BIN_PATH = os.path.join(ROOT_DIR, "public", "data", "hydro", "fvm_hydro_raster_90m.bin.gz")
HYDRO_META_PATH = os.path.join(ROOT_DIR, "public", "data", "hydro", "fvm_hydro_raster_meta.json")
OUT_DIR = os.path.join(ROOT_DIR, "public", "data", "urban_buildings")
MANIFEST_PATH = os.path.join(OUT_DIR, "zones_manifest.json")

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]

MAX_BUILDINGS_PER_ZONE = 9500

# Danh mục khu vực MVP (4 khu vực trọng điểm sẵn sàng) + 4 khu vực mở rộng Giai đoạn 2
ZONE_SPECS: List[Dict[str, Any]] = [
    {
        "id": "nha_trang",
        "name": "Nha Trang",
        "subtitle": "Hạ lưu Sông Cái & Sông Quán Trường",
        "provinceArea": "Khu vực đô thị trung tâm Khánh Hòa",
        "wardsSummary": "Phường Nha Trang, Tây Nha Trang, Nam Nha Trang, Bắc Nha Trang (Vĩnh Ngọc, Vĩnh Thái, Vĩnh Điềm Trung)",
        "riverSystem": "Sông Cái Nha Trang • Sông Quán Trường",
        "floodProfileVi": "Vùng hạ lưu ven biển dễ ngập sâu tại khu đô thị phía Tây sông Quán Trường, Vĩnh Ngọc, Vĩnh Thạnh và khu dân cư ven sông Cái khi mưa lớn kết hợp triều cường.",
        "center": [109.1805, 12.2445],
        "bounds": [109.1520, 12.2200, 109.2050, 12.2680],
        "defaultZoom": 16.0,
        "defaultPitch": 60,
        "defaultBearing": -20,
        "status": "ready",
    },
    {
        "id": "dien_khanh",
        "name": "Diên Khánh",
        "subtitle": "Vùng trũng trung lưu Sông Cái",
        "provinceArea": "Cửa ngõ phía Tây Nha Trang",
        "wardsSummary": "Trung tâm Diên Khánh, Diên An, Diên Toàn, Diên Thạnh, Diên Phú",
        "riverSystem": "Sông Cái Nha Trang • Suối Dầu",
        "floodProfileVi": "Địa hình lòng chảo bãi bồi ven sông Cái, thường xuyên là khu vực ngập nhanh và sâu nhất khi thượng nguồn xả lũ kết hợp mưa lớn kéo dài.",
        "center": [109.0990, 12.2590],
        "bounds": [109.0680, 12.2350, 109.1320, 12.2830],
        "defaultZoom": 15.8,
        "defaultPitch": 60,
        "defaultBearing": -15,
        "status": "ready",
    },
    {
        "id": "ninh_hoa",
        "name": "Ninh Hòa",
        "subtitle": "Đồng bằng hạ lưu Sông Dinh",
        "provinceArea": "Khu vực phía Bắc Khánh Hòa",
        "wardsSummary": "Phường Ninh Hòa, Hòa Thắng, Đông Ninh Hòa (Ninh Hiệp, Ninh Đa, Ninh Giang, Ninh Phụng)",
        "riverSystem": "Sông Dinh Ninh Hòa • Hồ Đá Bàn",
        "floodProfileVi": "Khu dân cư tập trung dọc hai bờ sông Dinh chịu ảnh hưởng trực tiếp từ lưu lượng xả điều tiết hồ Đá Bàn và thoát lũ chậm về đầm Nha Phu.",
        "center": [109.1290, 12.4955],
        "bounds": [109.0980, 12.4680, 109.1620, 12.5220],
        "defaultZoom": 15.8,
        "defaultPitch": 60,
        "defaultBearing": -12,
        "status": "ready",
    },
    {
        "id": "phan_rang",
        "name": "Phan Rang",
        "subtitle": "Hạ lưu Sông Cái Phan Rang & Sông Dinh",
        "provinceArea": "Khu vực đô thị phía Nam tỉnh",
        "wardsSummary": "Phường Phan Rang, Đông Hải, Bảo An, Đô Vinh, Ninh Chử",
        "riverSystem": "Sông Cái Phan Rang (Sông Dinh)",
        "floodProfileVi": "Đô thị ven biển hạ lưu sông Cái Phan Rang, dễ xuất hiện ngập úng cục bộ tại các khu dân cư trũng dọc bờ Bắc – Nam sông và vùng cửa biển Đông Hải.",
        "center": [108.9940, 11.5665],
        "bounds": [108.9620, 11.5400, 109.0280, 11.5920],
        "defaultZoom": 15.8,
        "defaultPitch": 60,
        "defaultBearing": -18,
        "status": "ready",
    },
    # Các khu vực mở rộng Giai đoạn 2
    {
        "id": "cam_ranh",
        "name": "Cam Ranh",
        "subtitle": "Khu đô thị ven vịnh Cam Ranh",
        "provinceArea": "Khu vực Nam Khánh Hòa",
        "wardsSummary": "Phường Cam Ranh, Bắc Cam Ranh, Cam Linh, Ba Ngòi",
        "riverSystem": "Hệ thống suối đổ ra Vịnh Cam Ranh",
        "floodProfileVi": "Đô thị ven vịnh dễ xảy ra ngập cục bộ do mưa cực đoan kết hợp triều cường khu vực Ba Ngòi – Cam Linh.",
        "center": [109.1417, 11.9167],
        "bounds": [109.1150, 11.8850, 109.1680, 11.9480],
        "defaultZoom": 15.8,
        "defaultPitch": 60,
        "defaultBearing": -15,
        "status": "ready",
    },
    {
        "id": "van_ninh",
        "name": "Vạn Ninh (Vạn Giã)",
        "subtitle": "Đô thị ven vịnh Vân Phong",
        "provinceArea": "Cực Bắc Khánh Hòa",
        "wardsSummary": "Trung tâm Vạn Giã và vùng trũng ven biển phía Bắc",
        "riverSystem": "Sông Hiền Lương • Hồ Hoa Sơn",
        "floodProfileVi": "Vùng ven biển phía Bắc chịu tác động lũ ngắn dốc từ dãy Đèo Cả đổ xuống vùng trũng ven biển Vạn Giã.",
        "center": [109.2250, 12.6950],
        "bounds": [109.1950, 12.6680, 109.2550, 12.7250],
        "defaultZoom": 15.8,
        "defaultPitch": 60,
        "defaultBearing": -10,
        "status": "ready",
    },
    {
        "id": "cam_lam",
        "name": "Cam Lâm (Cam Đức)",
        "subtitle": "Vùng ven Đầm Thủy Triều",
        "provinceArea": "Hành lang Nha Trang – Cam Ranh",
        "wardsSummary": "Trung tâm Cam Đức, Cam Hải Tây, Suối Tân",
        "riverSystem": "Đầm Thủy Triều • Hồ Cam Ranh Thượng",
        "floodProfileVi": "Khu vực chuyển tiếp giữa sườn núi Hòn Bà và đầm Thủy Triều, dễ ngập trũng ven bờ đầm khi mưa lớn.",
        "center": [109.1550, 12.0650],
        "bounds": [109.1250, 12.0350, 109.1880, 12.0950],
        "defaultZoom": 15.8,
        "defaultPitch": 60,
        "defaultBearing": -15,
        "status": "ready",
    },
    {
        "id": "ninh_phuoc",
        "name": "Ninh Phước",
        "subtitle": "Hạ lưu Sông Lu – Phước Dân",
        "provinceArea": "Vùng đồng bằng phía Nam",
        "wardsSummary": "Phước Dân, Phước Hậu, Phước Hữu, An Hải",
        "riverSystem": "Sông Lu • Sông Cái Phan Rang",
        "floodProfileVi": "Vùng đồng bằng nông nghiệp – dân cư trũng thấp ven sông Lu, dễ ngập kéo dài trong các đợt lũ lớn.",
        "center": [108.9300, 11.5250],
        "bounds": [108.8950, 11.4950, 108.9650, 11.5550],
        "defaultZoom": 15.8,
        "defaultPitch": 60,
        "defaultBearing": -15,
        "status": "ready",
    },
]


class TerrainSampler:
    """Lấy mẫu song tuyến tính cao độ Bare-Earth (FABDEM 30m hoặc fallback DEM JSON) và HAND (~92m)."""

    def __init__(self) -> None:
        self.dem: Optional[np.ndarray] = None
        self.dem_west = 0.0
        self.dem_north = 0.0
        self.dem_dx = 0.0
        self.dem_dy = 0.0
        self.dem_source = "unknown"

        self.hand: Optional[np.ndarray] = None
        self.hand_west = 0.0
        self.hand_north = 0.0
        self.hand_dx = 0.0
        self.hand_dy = 0.0

        self._load_dem()
        self._load_hand()

    def _load_dem(self) -> None:
        if tifffile is not None and os.path.exists(FABDEM_PATH):
            with tifffile.TiffFile(FABDEM_PATH) as tif:
                page = tif.pages[0]
                self.dem = page.asarray().astype(np.float32)
                ps = page.tags["ModelPixelScaleTag"].value
                tp = page.tags["ModelTiepointTag"].value
                self.dem_dx = float(ps[0])
                self.dem_dy = float(ps[1])
                self.dem_west = float(tp[3])
                self.dem_north = float(tp[4])
                self.dem_source = "FABDEM v1.2 (30m Bare-Earth DTM)"
            print(f"[DEM] Nạp {self.dem_source}: {self.dem.shape[0]}x{self.dem.shape[1]}")
            return

        if os.path.exists(DEM_JSON_PATH):
            meta, dtm_m, _ = load_dem_grid_json(DEM_JSON_PATH)
            self.dem = dtm_m.astype(np.float32)
            b = meta["bounds"]
            d = meta["dimensions"]
            self.dem_west = float(b["west"])
            self.dem_north = float(b["north"])
            self.dem_dx = (float(b["east"]) - float(b["west"])) / (int(d["cols"]) - 1)
            self.dem_dy = (float(b["north"]) - float(b["south"])) / (int(d["rows"]) - 1)
            self.dem_source = "FVM DEM Grid (123m)"
            print(f"[DEM] Nạp fallback {self.dem_source}: {self.dem.shape[0]}x{self.dem.shape[1]}")

    def _load_hand(self) -> None:
        if not (os.path.exists(HYDRO_BIN_PATH) and os.path.exists(HYDRO_META_PATH)):
            return
        with open(HYDRO_META_PATH, "r", encoding="utf-8") as mf:
            meta = json.load(mf)
        with gzip.open(HYDRO_BIN_PATH, "rb") as gz:
            raw = gz.read()

        magic, version, rows, cols, _ = struct.unpack("<4sHHHH", raw[:12])
        if magic != b"FVMH" or version < 2:
            return
        n = rows * cols
        off = 12
        dem_dm = np.frombuffer(raw, dtype="<i2", count=n, offset=off).reshape((rows, cols))
        off += n * 2
        off += n * 2  # skip spill_rise_dm
        valley_dm = np.frombuffer(raw, dtype="<i2", count=n, offset=off).reshape((rows, cols))
        self.hand = np.maximum(0.0, (dem_dm.astype(np.float32) - valley_dm.astype(np.float32)) * 0.1)
        self.hand_west = float(meta["bounds"]["west"])
        self.hand_north = float(meta["bounds"]["north"])
        self.hand_dx = float(meta["dimensions"]["cellWidth"])
        self.hand_dy = float(meta["dimensions"]["cellHeight"])
        print(f"[HAND] Nạp lưới HAND ~92m: {rows}x{cols}")

    def sample_dem(self, lon: float, lat: float) -> float:
        if self.dem is None:
            return 2.5
        rows, cols = self.dem.shape
        fc = (lon - self.dem_west) / self.dem_dx - 0.5
        fr = (self.dem_north - lat) / self.dem_dy - 0.5
        fc = max(0.0, min(cols - 1.0001, fc))
        fr = max(0.0, min(rows - 1.0001, fr))
        c0 = int(fc)
        r0 = int(fr)
        c1 = min(cols - 1, c0 + 1)
        r1 = min(rows - 1, r0 + 1)
        tx = fc - c0
        ty = fr - r0
        v00 = float(self.dem[r0, c0])
        v10 = float(self.dem[r0, c1])
        v01 = float(self.dem[r1, c0])
        v11 = float(self.dem[r1, c1])
        val = (v00 * (1 - tx) + v10 * tx) * (1 - ty) + (v01 * (1 - tx) + v11 * tx) * ty
        if not math.isfinite(val) or val < -20.0 or val > 3000.0:
            return 2.5
        return max(0.3, val)

    def sample_hand(self, lon: float, lat: float) -> float:
        if self.hand is None:
            return 2.0
        rows, cols = self.hand.shape
        c = int(round((lon - self.hand_west) / self.hand_dx - 0.5))
        r = int(round((self.hand_north - lat) / self.hand_dy - 0.5))
        c = max(0, min(cols - 1, c))
        r = max(0, min(rows - 1, r))
        val = float(self.hand[r, c])
        return max(0.0, round(val, 2)) if math.isfinite(val) else 2.0


def fetch_overpass_buildings(bounds: List[float], zone_name: str) -> List[Dict[str, Any]]:
    west, south, east, north = bounds
    query = (
        f"[out:json][timeout:60];"
        f"(way[\"building\"]({south},{west},{north},{east}););"
        f"out tags geom;"
    )
    encoded = ("data=" + urllib.parse.quote(query)).encode("utf-8")

    last_err: Optional[Exception] = None
    for endpoint in OVERPASS_ENDPOINTS:
        for attempt in range(2):
            try:
                print(f"   → Gọi Overpass ({endpoint}, lần {attempt + 1}) cho {zone_name}...")
                req = urllib.request.Request(
                    endpoint,
                    data=encoded,
                    headers={
                        "User-Agent": "FVM3D-UrbanBuildingFloodBuilder/1.0 (Educational Hydrology Project)",
                        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
                    },
                )
                with urllib.request.urlopen(req, timeout=75) as resp:
                    payload = json.loads(resp.read().decode("utf-8"))
                elements = payload.get("elements", [])
                print(f"   ✓ Nhận {len(elements):,} đối tượng building từ OSM.")
                return elements
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
                last_err = exc
                print(f"   ! Lỗi tạm thời từ {endpoint}: {exc}")
                time.sleep(2.5)
    raise RuntimeError(f"Không thể tải dữ liệu OSM cho {zone_name}: {last_err}")


def compute_polygon_metrics(ring: List[List[float]]) -> Tuple[float, float, float]:
    """Trả về (centroid_lon, centroid_lat, area_m2) theo phép chiếu cục bộ phẳng."""
    n = len(ring) - 1 if ring[0] == ring[-1] else len(ring)
    if n < 3:
        return 0.0, 0.0, 0.0
    cx = sum(p[0] for p in ring[:n]) / n
    cy = sum(p[1] for p in ring[:n]) / n
    lat_scale = 111320.0
    lon_scale = 111320.0 * math.cos(math.radians(cy))
    area2 = 0.0
    for i in range(n):
        x1 = (ring[i][0] - cx) * lon_scale
        y1 = (ring[i][1] - cy) * lat_scale
        j = (i + 1) % n
        x2 = (ring[j][0] - cx) * lon_scale
        y2 = (ring[j][1] - cy) * lat_scale
        area2 += x1 * y2 - x2 * y1
    return cx, cy, abs(area2) * 0.5


def parse_float_tag(raw: Optional[str]) -> Optional[float]:
    if not raw:
        return None
    cleaned = raw.strip().lower().replace(",", ".")
    for suffix in ("meters", "meter", "m", "floors", "floor"):
        if cleaned.endswith(suffix):
            cleaned = cleaned[: -len(suffix)].strip()
    try:
        val = float(cleaned)
        return val if math.isfinite(val) and val > 0 else None
    except ValueError:
        return None


def classify_category(tags: Dict[str, str]) -> str:
    amenity = (tags.get("amenity") or "").lower()
    building = (tags.get("building") or "").lower()
    tourism = (tags.get("tourism") or "").lower()
    shop = (tags.get("shop") or "").lower()
    office = (tags.get("office") or "").lower()

    if amenity in ("hospital", "clinic", "doctors", "pharmacy") or building == "hospital":
        return "hospital"
    if amenity in ("school", "university", "college", "kindergarten") or building in ("school", "university", "college"):
        return "school"
    if amenity in ("townhall", "public_building", "police", "fire_station", "community_centre", "place_of_worship") or building in ("public", "civic", "government", "church", "temple", "cathedral"):
        return "public"
    if building in ("apartments", "dormitory", "condominium"):
        return "apartments"
    if tourism in ("hotel", "resort", "motel", "guest_house") or building in ("hotel", "commercial", "retail", "supermarket", "mall", "office") or shop or office:
        return "commercial"
    if building in ("industrial", "warehouse", "manufacture", "hangar", "factory"):
        return "industrial"
    if building in ("house", "residential", "detached", "semidetached_house", "terrace", "bungalow", "villa", "yes"):
        return "house"
    return "other"


def infer_levels_and_height(
    osm_id: int, category: str, area_m2: float, tags: Dict[str, str]
) -> Tuple[int, float]:
    # Deterministic hash in [0, 99] để tạo độ đa dạng chiều cao tự nhiên cho từng ngôi nhà
    h_bucket = int(hashlib.md5(str(osm_id).encode("ascii")).hexdigest()[:4], 16) % 100

    parsed_levels = parse_float_tag(tags.get("building:levels"))
    parsed_height = parse_float_tag(tags.get("height"))

    if parsed_levels is not None:
        levels = max(1, min(45, int(round(parsed_levels))))
    elif parsed_height is not None:
        levels = max(1, min(45, int(round(parsed_height / 3.4))))
    else:
        if category == "apartments":
            levels = 6 + (h_bucket % 9)
        elif category == "hospital":
            levels = 3 + (h_bucket % 4)
        elif category == "school":
            levels = 2 + (h_bucket % 2)
        elif category == "public":
            levels = 2 + (h_bucket % 3)
        elif category == "commercial":
            if area_m2 > 600:
                levels = 4 + (h_bucket % 7)
            else:
                levels = 2 + (h_bucket % 3)
        elif category == "industrial":
            levels = 1 if h_bucket < 75 else 2
        else:
            # Nhà ở dân sinh Việt Nam: phân bố thực tế nhà cấp 4 (1 tầng) và nhà phố 2-3 tầng
            if area_m2 < 65:
                levels = 1 if h_bucket < 62 else 2
            elif area_m2 < 160:
                levels = 1 if h_bucket < 35 else (2 if h_bucket < 80 else 3)
            elif area_m2 < 450:
                levels = 2 if h_bucket < 48 else (3 if h_bucket < 84 else 4)
            else:
                levels = 3 + (h_bucket % 4)

    if parsed_height is not None:
        height_m = max(3.2, min(160.0, parsed_height))
    else:
        if category == "industrial":
            floor_h = 5.5 if levels == 1 else 4.2
            height_m = levels * floor_h
        elif levels == 1:
            # Nhà cấp 4: tường ~3.3m + mái ~1.0m
            height_m = 4.0 + (h_bucket % 10) * 0.12
        else:
            height_m = levels * 3.35 + 0.8

    return levels, round(height_m, 1)


def simplify_ring(geom_pts: List[Dict[str, float]]) -> Optional[List[List[float]]]:
    if len(geom_pts) < 3:
        return None
    ring: List[List[float]] = []
    for pt in geom_pts:
        lon = round(float(pt["lon"]), 5)
        lat = round(float(pt["lat"]), 5)
        if not ring or ring[-1][0] != lon or ring[-1][1] != lat:
            ring.append([lon, lat])
    if len(ring) < 3:
        return None
    if ring[0] != ring[-1]:
        ring.append([ring[0][0], ring[0][1]])
    if len(ring) < 4:
        return None
    return ring


def build_scenarios_for_zone(elevations: np.ndarray, zone_name: str) -> Tuple[float, float, List[Dict[str, Any]]]:
    """
    Tính cao độ gốc chuẩn hóa và 5 kịch bản mực nước thực tế dựa trên phân vị độ cao nền nhà của khu vực.
    """
    p2 = float(np.percentile(elevations, 2))
    p12 = float(np.percentile(elevations, 12))
    p30 = float(np.percentile(elevations, 30))
    p55 = float(np.percentile(elevations, 55))
    p78 = float(np.percentile(elevations, 78))

    base_elev = max(0.0, math.floor(p2 * 2.0) / 2.0)

    w_normal = round(max(0.0, base_elev - 0.2), 1)
    w_bd1 = round(max(base_elev + 0.6, p12 + 0.45), 1)
    w_bd2 = round(max(w_bd1 + 0.7, p30 + 0.95), 1)
    w_bd3 = round(max(w_bd2 + 0.9, p55 + 1.55), 1)
    w_hist = round(max(w_bd3 + 1.1, p78 + 2.35), 1)
    max_slider = round(max(w_hist + 1.8, base_elev + 6.5), 1)

    scenarios = [
        {
            "id": "normal",
            "label": "Bình thường (T0)",
            "shortLabel": "Khô ráo",
            "waterElevationM": w_normal,
            "description": f"Mực nước sông bình thường tại {zone_name}, khu dân cư khô ráo.",
            "accent": "emerald",
        },
        {
            "id": "bd1",
            "label": "Báo động I (Ngập đường trũng)",
            "shortLabel": "BĐ I",
            "waterElevationM": w_bd1,
            "description": "Nước bắt đầu ngập mặt đường, ngõ trũng và sân nhà thấp ven sông.",
            "accent": "yellow",
        },
        {
            "id": "bd2",
            "label": "Báo động II (Tràn nhà trệt)",
            "shortLabel": "BĐ II",
            "waterElevationM": w_bd2,
            "description": "Nước tràn vào tầng trệt nhiều hộ dân vùng thấp (0,4 – 1,2 m).",
            "accent": "orange",
        },
        {
            "id": "bd3",
            "label": "Báo động III (Lũ lớn đô thị)",
            "shortLabel": "BĐ III",
            "waterElevationM": w_bd3,
            "description": "Ngập sâu tầng 1 trên diện rộng, nhiều tuyến đường chia cắt.",
            "accent": "red",
        },
        {
            "id": "historic",
            "label": "Đỉnh lũ lịch sử / Cực đoan",
            "shortLabel": "Lũ Lịch Sử",
            "waterElevationM": w_hist,
            "description": "Kịch bản cực đoan (tương đương đỉnh lũ lịch sử 2017/2025), nước có thể chạm mái nhà cấp 4.",
            "accent": "purple",
        },
    ]
    return base_elev, max_slider, scenarios


def process_zone(spec: Dict[str, Any], sampler: TerrainSampler) -> Dict[str, Any]:
    zone_id = spec["id"]
    zone_name = spec["name"]
    center_lon, center_lat = spec["center"]

    if spec["status"] != "ready":
        return {
            **spec,
            "baseElevationM": 1.0,
            "minGroundElevM": 1.0,
            "maxGroundElevM": 15.0,
            "maxSliderWaterElevM": 8.0,
            "buildingCount": 0,
            "dataFile": f"/data/urban_buildings/{zone_id}.buildings.geojson.gz",
            "fileSizeKb": 0,
            "dataSource": "Đang chuẩn bị dữ liệu Giai đoạn 2",
            "scenarios": [],
        }

    print(f"\n🏙️  Đang xử lý khu vực: {zone_name} ({zone_id})...")
    elements = fetch_overpass_buildings(spec["bounds"], zone_name)

    raw_features: List[Tuple[float, Dict[str, Any]]] = []
    for el in elements:
        if el.get("type") != "way" or "geometry" not in el:
            continue
        ring = simplify_ring(el["geometry"])
        if ring is None:
            continue
        cx, cy, area_m2 = compute_polygon_metrics(ring)
        if area_m2 < 14.0 or area_m2 > 120000.0:
            continue

        tags = el.get("tags") or {}
        osm_id = int(el["id"])
        category = classify_category(tags)
        levels, height_m = infer_levels_and_height(osm_id, category, area_m2, tags)
        ground_elev_m = round(sampler.sample_dem(cx, cy), 2)
        hand_m = sampler.sample_hand(cx, cy)

        name = tags.get("name") or tags.get("name:vi") or tags.get("addr:housename")
        street = tags.get("addr:street")
        housenumber = tags.get("addr:housenumber")
        if not name and street:
            name = f"{housenumber} {street}".strip() if housenumber else street

        # Điểm ưu tiên nếu vượt ngưỡng MAX_BUILDINGS_PER_ZONE: ưu tiên công trình có tên/công cộng & gần tâm đô thị
        dist_deg = math.hypot(cx - center_lon, cy - center_lat)
        priority_bonus = -0.02 if (name or category in ("school", "hospital", "public")) else 0.0
        sort_key = dist_deg + priority_bonus

        props: Dict[str, Any] = {
            "id": f"{zone_id}_{osm_id}",
            "category": category,
            "levels": levels,
            "height_m": height_m,
            "ground_elev_m": ground_elev_m,
            "hand_m": hand_m,
            "area_m2": round(area_m2, 1),
        }
        if name:
            props["name"] = name[:80]

        feature = {
            "type": "Feature",
            "id": osm_id,
            "properties": props,
            "geometry": {
                "type": "Polygon",
                "coordinates": [ring],
            },
        }
        raw_features.append((sort_key, feature))

    raw_features.sort(key=lambda item: item[0])
    selected = [f for _, f in raw_features[:MAX_BUILDINGS_PER_ZONE]]

    if not selected:
        raise RuntimeError(f"Không có công trình hợp lệ nào được trích xuất cho {zone_name}!")

    elevs = np.array([f["properties"]["ground_elev_m"] for f in selected], dtype=np.float32)
    base_elev, max_slider, scenarios = build_scenarios_for_zone(elevs, zone_name)

    # Precompute base_rel_m & top_rel_m để GPU render fill-extrusion 60 FPS không cần biểu thức lồng nhau nặng
    for feat in selected:
        p = feat["properties"]
        base_rel = round(max(0.0, float(p["ground_elev_m"]) - base_elev), 2)
        p["base_rel_m"] = base_rel
        p["top_rel_m"] = round(base_rel + float(p["height_m"]), 2)

    fc = {
        "type": "FeatureCollection",
        "zoneId": zone_id,
        "features": selected,
    }

    os.makedirs(OUT_DIR, exist_ok=True)
    out_gz_path = os.path.join(OUT_DIR, f"{zone_id}.buildings.geojson.gz")
    raw_json_bytes = json.dumps(fc, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    with gzip.open(out_gz_path, "wb", compresslevel=7) as gz:
        gz.write(raw_json_bytes)

    size_kb = round(os.path.getsize(out_gz_path) / 1024.0, 1)
    min_elev = round(float(np.min(elevs)), 2)
    max_elev = round(float(np.max(elevs)), 2)

    print(
        f"   💾 Đã xuất {out_gz_path}: {len(selected):,} công trình | "
        f"{size_kb:.1f} KB (gzip) | DEM {min_elev}m..{max_elev}m (base={base_elev}m)"
    )

    return {
        **spec,
        "baseElevationM": base_elev,
        "minGroundElevM": min_elev,
        "maxGroundElevM": max_elev,
        "maxSliderWaterElevM": max_slider,
        "buildingCount": len(selected),
        "dataFile": f"/data/urban_buildings/{zone_id}.buildings.geojson.gz",
        "fileSizeKb": size_kb,
        "dataSource": f"OpenStreetMap (ODbL) + {sampler.dem_source}",
        "scenarios": scenarios,
    }


def main() -> None:
    print("=" * 74)
    print("🏢 FVM URBAN FLOOD 3D — PIPELINE TẠO DỮ LIỆU MÔ HÌNH NHÀ 3D THEO KHU VỰC")
    print("=" * 74)
    sampler = TerrainSampler()

    manifest_zones: List[Dict[str, Any]] = []
    for idx, spec in enumerate(ZONE_SPECS):
        zone_meta = process_zone(spec, sampler)
        manifest_zones.append(zone_meta)
        if spec["status"] == "ready" and idx < len(ZONE_SPECS) - 1:
            time.sleep(1.5)

    manifest = {
        "version": 1,
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "description": "Danh mục khu vực mô hình tòa nhà 3D dân sinh FVM Urban Flood 3D (Khánh Hòa & khu vực Phan Rang)",
        "zones": manifest_zones,
    }

    os.makedirs(OUT_DIR, exist_ok=True)
    with open(MANIFEST_PATH, "w", encoding="utf-8") as mf:
        json.dump(manifest, mf, ensure_ascii=False, indent=2)

    print("\n✅ Hoàn tất tạo zones_manifest.json và dữ liệu 4 khu vực MVP:")
    for z in manifest_zones:
        if z["status"] == "ready":
            print(f"   • {z['name']:12s}: {z['buildingCount']:5,} nhà | {z['fileSizeKb']:6.1f} KB")


if __name__ == "__main__":
    main()
