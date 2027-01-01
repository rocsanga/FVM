"""
scripts/build_urban_buildings_data.py
Pipeline xây dựng dữ liệu mô hình tòa nhà 3D mật độ cao phân mảnh theo từng khu vực đô thị
cho phân hệ độc lập: FVM Urban Flood 3D (Nhà 3D Ngập Lụt).

Hợp nhất đa nguồn mở thực tế (Multi-Source Fusion):
1. OpenStreetMap (Overpass API, ODbL): giữ đầy đủ tên trường học, bệnh viện, cơ quan, nhà phố & số tầng.
2. Microsoft Global ML Building Footprints (2026-02-03, ODbL): bổ sung hàng chục nghìn ngôi nhà dân sinh
   nhận diện thực tế từ ảnh vệ tinh độ phân giải cao, khử trùng lặp không gian bằng Shapely STRtree.
3. Cao độ nền đất Bare-Earth 30m: data/fabdem_30m_dtm.tif (fallback: khanhhoa_ninhthuan_dem_grid.json).
4. Cao độ tương đối so với sông (HAND ~92m): public/data/hydro/fvm_hydro_raster_90m.bin.gz.

Đầu ra:
- public/data/urban_buildings/zones_manifest.json
- public/data/urban_buildings/<zone_id>.buildings.geojson.gz
"""

import csv
import gzip
import hashlib
import io
import json
import math
import os
import struct
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Dict, List, Optional, Set, Tuple

import numpy as np
from shapely.geometry import Polygon
from shapely.strtree import STRtree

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
MS_CACHE_DIR = os.path.join(ROOT_DIR, "data", "ms_buildings_cache")
OUT_DIR = os.path.join(ROOT_DIR, "public", "data", "urban_buildings")
MANIFEST_PATH = os.path.join(OUT_DIR, "zones_manifest.json")

MS_DATASET_LINKS_URL = (
    "https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv"
)

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]

# Mật độ cao nhưng vẫn bảo đảm tải nhanh (< 1.5 MB gzip) và vẽ 60 FPS trên WebGL2
MAX_BUILDINGS_PER_ZONE = 22000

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
        "bounds": [109.1500, 12.2180, 109.2050, 12.2700],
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
        "bounds": [109.0650, 12.2320, 109.1350, 12.2850],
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
        "bounds": [109.0950, 12.4660, 109.1650, 12.5240],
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
        "bounds": [108.9600, 11.5380, 109.0300, 11.5940],
        "defaultZoom": 15.8,
        "defaultPitch": 60,
        "defaultBearing": -18,
        "status": "ready",
    },
    {
        "id": "cam_ranh",
        "name": "Cam Ranh",
        "subtitle": "Khu đô thị ven vịnh Cam Ranh",
        "provinceArea": "Khu vực Nam Khánh Hòa",
        "wardsSummary": "Phường Cam Ranh, Bắc Cam Ranh, Cam Linh, Ba Ngòi",
        "riverSystem": "Hệ thống suối đổ ra Vịnh Cam Ranh",
        "floodProfileVi": "Đô thị ven vịnh dễ xảy ra ngập cục bộ do mưa cực đoan kết hợp triều cường khu vực Ba Ngòi – Cam Linh.",
        "center": [109.1417, 11.9167],
        "bounds": [109.1120, 11.8820, 109.1700, 11.9500],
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


def latlon_to_quadkey(lat: float, lon: float, zoom: int = 9) -> str:
    sin_lat = math.sin(math.radians(lat))
    x = int((lon + 180.0) / 360.0 * (1 << zoom))
    y = int((0.5 - math.log((1.0 + sin_lat) / (1.0 - sin_lat)) / (4.0 * math.pi)) * (1 << zoom))
    digits = []
    for i in range(zoom, 0, -1):
        d = 0
        mask = 1 << (i - 1)
        if (x & mask) != 0:
            d += 1
        if (y & mask) != 0:
            d += 2
        digits.append(str(d))
    return "".join(digits)


def quadkeys_for_bounds(bounds: List[float], zoom: int = 9) -> Set[str]:
    west, south, east, north = bounds
    qks: Set[str] = set()
    for lat in (south, (south + north) * 0.5, north):
        for lon in (west, (west + east) * 0.5, east):
            qks.add(latlon_to_quadkey(lat, lon, zoom))
    return qks


class MicrosoftBuildingsCache:
    """Tải và lưu đệm các ô QuadKey Microsoft Global ML Building Footprints (Vietnam) phủ Khánh Hòa."""

    def __init__(self) -> None:
        os.makedirs(MS_CACHE_DIR, exist_ok=True)
        self.tile_paths: Dict[str, List[str]] = {}

    def prepare_tiles(self, needed_quadkeys: Set[str]) -> None:
        index_cache = os.path.join(MS_CACHE_DIR, "dataset-links-vietnam.json")
        links_by_qk: Dict[str, List[str]] = {}

        if os.path.exists(index_cache):
            with open(index_cache, "r", encoding="utf-8") as f:
                links_by_qk = json.load(f)
        else:
            print("[MS-Buildings] Đang tải danh mục QuadKey Microsoft Global ML Buildings...")
            req = urllib.request.Request(
                MS_DATASET_LINKS_URL,
                headers={"User-Agent": "FVM3D-UrbanBuildingFloodBuilder/2.0"},
            )
            with urllib.request.urlopen(req, timeout=30) as resp:
                csv_text = resp.read().decode("utf-8")
            for row in csv.DictReader(io.StringIO(csv_text)):
                loc = row.get("Location", "")
                qk = row.get("QuadKey", "")
                if loc in ("Vietnam", "Asia") and qk:
                    links_by_qk.setdefault(qk, []).append(row["Url"])
            with open(index_cache, "w", encoding="utf-8") as f:
                json.dump(links_by_qk, f)

        for qk in sorted(needed_quadkeys):
            urls = links_by_qk.get(qk, [])
            local_files: List[str] = []
            for idx, url in enumerate(urls):
                fname = f"ms_qk_{qk}_{idx}.geojsonl.gz"
                fpath = os.path.join(MS_CACHE_DIR, fname)
                if not os.path.exists(fpath) or os.path.getsize(fpath) < 100:
                    print(f"   → Tải QuadKey {qk} ({idx + 1}/{len(urls)})...")
                    req = urllib.request.Request(
                        url, headers={"User-Agent": "FVM3D-UrbanBuildingFloodBuilder/2.0"}
                    )
                    with urllib.request.urlopen(req, timeout=90) as resp, open(fpath, "wb") as out:
                        while True:
                            chunk = resp.read(1024 * 256)
                            if not chunk:
                                break
                            out.write(chunk)
                    mb = os.path.getsize(fpath) / (1024 * 1024)
                    print(f"   ✓ Đã lưu đệm {fname} ({mb:.2f} MB)")
                local_files.append(fpath)
            self.tile_paths[qk] = local_files

    def extract_for_all_zones(
        self, zones: List[Dict[str, Any]]
    ) -> Dict[str, List[Tuple[List[List[float]], float, float, float, Optional[float]]]]:
        """
        Đọc MỘT LƯỢT duy nhất qua mỗi file QuadKey để trích xuất toàn bộ tòa nhà Microsoft
        cho cả 8 khu vực (nhanh gấp 5 lần so với đọc lặp lại).
        Trả về dict[zone_id] -> list of (ring, cx, cy, area_m2, ms_height_or_None).
        """
        zone_buckets: Dict[str, List[Tuple[List[List[float]], float, float, float, Optional[float]]]] = {
            z["id"]: [] for z in zones
        }
        zone_bounds = [(z["id"], z["bounds"], quadkeys_for_bounds(z["bounds"])) for z in zones]

        # Duyệt từng file QuadKey duy nhất
        for qk, files in sorted(self.tile_paths.items()):
            active_zones = [(zid, b) for zid, b, qks in zone_bounds if qk in qks]
            if not active_zones:
                continue
            # Khung bao gộp nhanh để bỏ qua ngay các dòng ngoài phạm vi
            g_w = min(b[0] for _, b in active_zones)
            g_s = min(b[1] for _, b in active_zones)
            g_e = max(b[2] for _, b in active_zones)
            g_n = max(b[3] for _, b in active_zones)

            for fpath in files:
                count_scanned = 0
                count_matched = 0
                with gzip.open(fpath, "rt", encoding="utf-8", errors="ignore") as gz:
                    for line in gz:
                        if not line or line[0] != "{":
                            continue
                        count_scanned += 1
                        try:
                            feat = json.loads(line)
                        except json.JSONDecodeError:
                            continue
                        geom = feat.get("geometry")
                        if not geom or geom.get("type") != "Polygon":
                            continue
                        coords = geom.get("coordinates")
                        if not coords or not coords[0] or len(coords[0]) < 4:
                            continue
                        raw_ring = coords[0]
                        p0 = raw_ring[0]
                        lon0, lat0 = p0[0], p0[1]
                        # Lọc cực nhanh theo điểm đầu trước khi tính toán
                        if lon0 < g_w - 0.002 or lon0 > g_e + 0.002 or lat0 < g_s - 0.002 or lat0 > g_n + 0.002:
                            continue

                        matched_zids = [
                            zid
                            for zid, (w, s, e, n) in active_zones
                            if w <= lon0 <= e and s <= lat0 <= n
                        ]
                        if not matched_zids:
                            continue

                        ring = simplify_coord_ring(raw_ring)
                        if ring is None:
                            continue
                        cx, cy, area_m2 = compute_polygon_metrics(ring)
                        if area_m2 < 14.0 or area_m2 > 90000.0:
                            continue

                        props = feat.get("properties") or {}
                        h_raw = props.get("height")
                        ms_h = (
                            float(h_raw)
                            if isinstance(h_raw, (int, float)) and h_raw > 2.5 and h_raw < 180.0
                            else None
                        )
                        for zid in matched_zids:
                            zone_buckets[zid].append((ring, cx, cy, area_m2, ms_h))
                            count_matched += 1
                print(
                    f"   [MS-QK {qk}] Quét {count_scanned:,} tòa nhà -> khớp {count_matched:,} công trình trong vùng đô thị."
                )

        return zone_buckets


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
                self.dem_source = "FABDEM v1.2 (30m)"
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
        off += n * 2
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

    for endpoint in OVERPASS_ENDPOINTS:
        for attempt in range(2):
            try:
                req = urllib.request.Request(
                    endpoint,
                    data=encoded,
                    headers={
                        "User-Agent": "FVM3D-UrbanBuildingFloodBuilder/2.0",
                        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
                    },
                )
                with urllib.request.urlopen(req, timeout=65) as resp:
                    payload = json.loads(resp.read().decode("utf-8"))
                return payload.get("elements", [])
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
                print(f"   ! Overpass tạm lỗi ({zone_name}, {endpoint}, lần {attempt + 1}): {exc}")
                time.sleep(2.0)
    print(f"   ! Không tải được OSM cho {zone_name}, sẽ dùng 100% Microsoft Global ML Buildings.")
    return []


def compute_polygon_metrics(ring: List[List[float]]) -> Tuple[float, float, float]:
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


def infer_ms_category(area_m2: float, dist_center_deg: float, h_bucket: int) -> str:
    if area_m2 >= 1800:
        return "industrial" if dist_center_deg > 0.018 else "commercial"
    if area_m2 >= 850:
        return "apartments" if (dist_center_deg < 0.015 and h_bucket < 55) else "commercial"
    if area_m2 >= 420:
        return "commercial" if h_bucket < 45 else "public"
    return "house"


def infer_levels_and_height(
    seed_key: str,
    category: str,
    area_m2: float,
    tags: Dict[str, str],
    explicit_height_m: Optional[float] = None,
) -> Tuple[int, float]:
    h_bucket = int(hashlib.md5(seed_key.encode("ascii")).hexdigest()[:4], 16) % 100

    parsed_levels = parse_float_tag(tags.get("building:levels"))
    parsed_height = parse_float_tag(tags.get("height")) or explicit_height_m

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
            levels = (4 + (h_bucket % 6)) if area_m2 > 600 else (2 + (h_bucket % 3))
        elif category == "industrial":
            levels = 1 if h_bucket < 78 else 2
        else:
            if area_m2 < 65:
                levels = 1 if h_bucket < 62 else 2
            elif area_m2 < 155:
                levels = 1 if h_bucket < 36 else (2 if h_bucket < 82 else 3)
            elif area_m2 < 420:
                levels = 2 if h_bucket < 48 else (3 if h_bucket < 84 else 4)
            else:
                levels = 3 + (h_bucket % 3)

    if parsed_height is not None:
        height_m = max(3.2, min(160.0, parsed_height))
    else:
        if category == "industrial":
            height_m = levels * (5.5 if levels == 1 else 4.2)
        elif levels == 1:
            height_m = 4.0 + (h_bucket % 10) * 0.12
        else:
            height_m = levels * 3.35 + 0.8

    return levels, round(height_m, 1)


def simplify_osm_ring(geom_pts: List[Dict[str, float]]) -> Optional[List[List[float]]]:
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
    return ring if len(ring) >= 4 else None


def simplify_coord_ring(coords: List[List[float]]) -> Optional[List[List[float]]]:
    if len(coords) < 3:
        return None
    ring: List[List[float]] = []
    for pt in coords:
        lon = round(float(pt[0]), 5)
        lat = round(float(pt[1]), 5)
        if not ring or ring[-1][0] != lon or ring[-1][1] != lat:
            ring.append([lon, lat])
    if len(ring) < 3:
        return None
    if ring[0] != ring[-1]:
        ring.append([ring[0][0], ring[0][1]])
    return ring if len(ring) >= 4 else None


def build_scenarios_for_zone(elevations: np.ndarray, zone_name: str) -> Tuple[float, float, List[Dict[str, Any]]]:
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


def process_zone(
    spec: Dict[str, Any],
    sampler: TerrainSampler,
    ms_candidates: List[Tuple[List[List[float]], float, float, float, Optional[float]]],
) -> Dict[str, Any]:
    zone_id = spec["id"]
    zone_name = spec["name"]
    center_lon, center_lat = spec["center"]

    print(f"\n🏙️  Đang hợp nhất dữ liệu cho: {zone_name} ({zone_id})...")
    osm_elements = fetch_overpass_buildings(spec["bounds"], zone_name)

    osm_features: List[Tuple[float, Dict[str, Any]]] = []
    osm_polygons: List[Polygon] = []

    for el in osm_elements:
        if el.get("type") != "way" or "geometry" not in el:
            continue
        ring = simplify_osm_ring(el["geometry"])
        if ring is None:
            continue
        cx, cy, area_m2 = compute_polygon_metrics(ring)
        if area_m2 < 14.0 or area_m2 > 120000.0:
            continue
        poly = Polygon(ring)
        if not poly.is_valid:
            poly = poly.buffer(0)
        if poly.is_empty:
            continue

        tags = el.get("tags") or {}
        osm_id = int(el["id"])
        category = classify_category(tags)
        levels, height_m = infer_levels_and_height(f"osm_{osm_id}", category, area_m2, tags)
        ground_elev_m = round(sampler.sample_dem(cx, cy), 2)
        hand_m = sampler.sample_hand(cx, cy)

        name = tags.get("name") or tags.get("name:vi") or tags.get("addr:housename")
        street = tags.get("addr:street")
        housenumber = tags.get("addr:housenumber")
        if not name and street:
            name = f"{housenumber} {street}".strip() if housenumber else street

        dist_deg = math.hypot(cx - center_lon, cy - center_lat)
        # OSM luôn được ưu tiên giữ trước (sort_key âm nhẹ)
        sort_key = dist_deg - (0.08 if (name or category in ("school", "hospital", "public")) else 0.04)

        props: Dict[str, Any] = {
            "id": f"{zone_id}_o{osm_id}",
            "category": category,
            "levels": levels,
            "height_m": height_m,
            "ground_elev_m": ground_elev_m,
            "hand_m": hand_m,
            "area_m2": round(area_m2, 1),
        }
        if name:
            props["name"] = name[:80]

        osm_features.append(
            (
                sort_key,
                {
                    "type": "Feature",
                    "properties": props,
                    "geometry": {"type": "Polygon", "coordinates": [ring]},
                },
            )
        )
        osm_polygons.append(poly)

    # Khử trùng lặp bằng STRtree giữa Microsoft Buildings và OSM
    osm_tree = STRtree(osm_polygons) if osm_polygons else None
    ms_added = 0
    ms_skipped_overlap = 0
    ms_features: List[Tuple[float, Dict[str, Any]]] = []

    for idx, (ring, cx, cy, area_m2, ms_h) in enumerate(ms_candidates):
        if osm_tree is not None:
            poly = Polygon(ring)
            if not poly.is_valid:
                poly = poly.buffer(0)
            if poly.is_empty:
                continue
            hit_indices = osm_tree.query(poly, predicate="intersects")
            overlapped = False
            if len(hit_indices) > 0:
                p_area = max(poly.area, 1e-12)
                for h_idx in hit_indices:
                    other = osm_polygons[int(h_idx)]
                    inter_area = poly.intersection(other).area
                    if inter_area / min(p_area, max(other.area, 1e-12)) > 0.22:
                        overlapped = True
                        break
            if overlapped:
                ms_skipped_overlap += 1
                continue

        dist_deg = math.hypot(cx - center_lon, cy - center_lat)
        seed_key = f"ms_{zone_id}_{cx:.5f}_{cy:.5f}"
        h_bucket = int(hashlib.md5(seed_key.encode("ascii")).hexdigest()[:4], 16) % 100
        category = infer_ms_category(area_m2, dist_deg, h_bucket)
        levels, height_m = infer_levels_and_height(seed_key, category, area_m2, {}, ms_h)
        ground_elev_m = round(sampler.sample_dem(cx, cy), 2)
        hand_m = sampler.sample_hand(cx, cy)

        props = {
            "id": f"{zone_id}_m{idx}",
            "category": category,
            "levels": levels,
            "height_m": height_m,
            "ground_elev_m": ground_elev_m,
            "hand_m": hand_m,
            "area_m2": round(area_m2, 1),
        }
        ms_features.append(
            (
                dist_deg,
                {
                    "type": "Feature",
                    "properties": props,
                    "geometry": {"type": "Polygon", "coordinates": [ring]},
                },
            )
        )
        ms_added += 1

    combined = osm_features + ms_features
    combined.sort(key=lambda item: item[0])
    selected = [f for _, f in combined[:MAX_BUILDINGS_PER_ZONE]]

    if not selected:
        raise RuntimeError(f"Không có công trình hợp lệ nào cho {zone_name}!")

    elevs = np.array([f["properties"]["ground_elev_m"] for f in selected], dtype=np.float32)
    base_elev, max_slider, scenarios = build_scenarios_for_zone(elevs, zone_name)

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
        f"   💾 {zone_name:18s}: {len(selected):6,} nhà (OSM: {len(osm_features):,}, MS bổ sung: {ms_added:,}, trùng bỏ: {ms_skipped_overlap:,}) | "
        f"{size_kb:6.1f} KB (gzip) | DEM {min_elev}m..{max_elev}m"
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
        "dataSource": f"OSM + Microsoft Global ML Buildings (2026) + {sampler.dem_source}",
        "scenarios": scenarios,
    }


def main() -> None:
    print("=" * 80)
    print("🏢 FVM URBAN FLOOD 3D — PIPELINE HỢP NHẤT MẬT ĐỘ CAO (OSM + MICROSOFT BUILDINGS 2026)")
    print("=" * 80)
    sampler = TerrainSampler()

    needed_qks: Set[str] = set()
    for spec in ZONE_SPECS:
        needed_qks.update(quadkeys_for_bounds(spec["bounds"], 9))
    print(f"[MS-Buildings] Cần {len(needed_qks)} QuadKey phủ 8 khu vực: {sorted(needed_qks)}")

    ms_cache = MicrosoftBuildingsCache()
    ms_cache.prepare_tiles(needed_qks)
    ms_buckets = ms_cache.extract_for_all_zones(ZONE_SPECS)

    manifest_zones: List[Dict[str, Any]] = []
    total_buildings = 0
    for idx, spec in enumerate(ZONE_SPECS):
        zone_meta = process_zone(spec, sampler, ms_buckets.get(spec["id"], []))
        manifest_zones.append(zone_meta)
        total_buildings += int(zone_meta["buildingCount"])
        if idx < len(ZONE_SPECS) - 1:
            time.sleep(1.2)

    manifest = {
        "version": 2,
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "description": "Danh mục 8 khu vực mô hình tòa nhà 3D mật độ cao (OSM + Microsoft Global ML Buildings 2026 + FABDEM 30m)",
        "zones": manifest_zones,
    }

    os.makedirs(OUT_DIR, exist_ok=True)
    with open(MANIFEST_PATH, "w", encoding="utf-8") as mf:
        json.dump(manifest, mf, ensure_ascii=False, indent=2)

    print("\n" + "=" * 80)
    print(f"✅ HOÀN TẤT HỢP NHẤT 8 KHU VỰC ĐÔ THỊ — TỔNG CỘNG: {total_buildings:,} CÔNG TRÌNH 3D")
    print("=" * 80)
    for z in manifest_zones:
        print(f"   • {z['name']:20s}: {z['buildingCount']:6,} công trình | {z['fileSizeKb']:7.1f} KB (gzip)")


if __name__ == "__main__":
    main()
