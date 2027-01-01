#!/usr/bin/env python3
"""
analyze_flood_drainage_dynamics.py
=============================================================================
Phân tích ĐỘNG LỰC DÂNG LŨ & THOÁT NƯỚC (Flood Rise vs. Drainage Speed)
từ bộ dữ liệu vừa thu thập tại du_lieu_api/17_thoat_nuoc_khu_vuc/ và
các ma trận địa mạo – thủy văn 90 m của hệ thống FVM 3D.

Trả lời trực tiếp 2 câu hỏi trọng tâm cho bất kỳ khu vực chỉ định nào
(theo tên phường/xã mới, tên đơn vị cũ trước sáp nhập, hoặc tọa độ GPS):
  1. Khi mưa lũ xảy ra, nước tại khu vực này THOÁT NHANH hay THOÁT CHẬM?
     (kèm ước tính thời gian rút nước theo kịch bản mưa & triều cường)
  2. Khu vực có nguy cơ DÂNG LŨ NHANH (lũ quét / ngập đô thị đột ngột / xả hồ)
     hay DÂNG CHẬM RÃI theo nhịp truyền lũ đồng bằng?

Cách dùng nhanh:
  # 1. Tính và xuất bộ dữ liệu động lực đầy đủ cho toàn bộ 65 khu vực (CSV/JSON/GeoJSON)
  python -u du_lieu_api/17_thoat_nuoc_khu_vuc/analyze_flood_drainage_dynamics.py

  # 2. Xem bảng tổng hợp 4 chế độ thủy văn toàn tỉnh
  python -u du_lieu_api/17_thoat_nuoc_khu_vuc/analyze_flood_drainage_dynamics.py --summary

  # 3. Tra cứu một khu vực chỉ định (tên mới hoặc tên xã/phường cũ trước sáp nhập)
  python -u du_lieu_api/17_thoat_nuoc_khu_vuc/analyze_flood_drainage_dynamics.py --area "Phường Nha Trang" --rain-mm-24h 200 --high-tide
  python -u du_lieu_api/17_thoat_nuoc_khu_vuc/analyze_flood_drainage_dynamics.py --area "Vĩnh Phương" --rain-mm-24h 250 --reservoir-release
  python -u du_lieu_api/17_thoat_nuoc_khu_vuc/analyze_flood_drainage_dynamics.py --area "Khánh Sơn" --rain-mm-24h 180

  # 4. Tra cứu theo tọa độ GPS chính xác (kết hợp pixel địa mạo 90m tại điểm đó)
  python -u du_lieu_api/17_thoat_nuoc_khu_vuc/analyze_flood_drainage_dynamics.py --lat 12.2824 --lon 109.1522 --rain-mm-24h 200 --high-tide
=============================================================================
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import gzip
import json
import math
import re
import struct
import sys
import unicodedata
from pathlib import Path
from typing import Any

import numpy as np

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", line_buffering=True)

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent
PUBLIC_HYDRO = REPO_ROOT / "public" / "data" / "hydro"
PROC_DIR = REPO_ROOT / "data" / "processed"
TZ_VN = dt.timezone(dt.timedelta(hours=7))


def strip_accents(text: str) -> str:
    text = text.replace("đ", "d").replace("Đ", "D")
    nfkd = unicodedata.normalize("NFKD", text)
    return "".join(ch for ch in nfkd if not unicodedata.combining(ch)).lower().strip()


def clamp(value: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return max(lo, min(hi, value))


def haversine_km(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    r = 6371.0088
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2.0) ** 2
    return 2.0 * r * math.asin(min(1.0, math.sqrt(a)))


# ---------------------------------------------------------------------------
# Nạp dữ liệu nền 90m (SPI, Flow Accumulation, Reservoir Exposure, DEM, HAND)
# ---------------------------------------------------------------------------
class LocalHydroGrid:
    def __init__(self) -> None:
        self.meta = json.loads((PUBLIC_HYDRO / "fvm_hydro_raster_meta.json").read_text(encoding="utf-8"))
        self.bounds = self.meta["bounds"]
        self.rows = int(self.meta["dimensions"]["rows"])
        self.cols = int(self.meta["dimensions"]["cols"])
        self.dx = (self.bounds["east"] - self.bounds["west"]) / self.cols
        self.dy = (self.bounds["north"] - self.bounds["south"]) / self.rows
        self.lons_1d = self.bounds["west"] + (np.arange(self.cols, dtype=np.float32) + 0.5) * self.dx
        self.lats_1d = self.bounds["north"] - (np.arange(self.rows, dtype=np.float32) + 0.5) * self.dy

        raw = gzip.decompress((PUBLIC_HYDRO / "fvm_hydro_raster_90m.bin.gz").read_bytes())
        _, r, c = struct.unpack_from("<HHH", raw, 4)
        n = r * c
        off = 12
        self.dem_m = np.frombuffer(raw, dtype="<i2", count=n, offset=off).reshape(r, c).astype(np.float32) * 0.1
        off += n * 4  # bỏ qua spill_m
        self.base_wse_m = np.frombuffer(raw, dtype="<i2", count=n, offset=off).reshape(r, c).astype(np.float32) * 0.1
        off += n * 2
        flags = np.frombuffer(raw, dtype=np.uint8, count=n, offset=off).reshape(r, c)
        self.valid_land = ((flags >> 4) & 0x03) != 3
        self.hand_m = np.maximum(0.0, self.dem_m - self.base_wse_m).astype(np.float32)

        ml2 = np.load(PROC_DIR / "ml2_geomorphology_features_90m.npz")
        self.spi_log1p = ml2["spi_log1p"].astype(np.float32)
        self.flow_acc_log1p = ml2["flow_acc_log1p"].astype(np.float32)
        self.res_exposure = ml2["res_exposure"].astype(np.float32)
        self.slope_deg = ml2["slope_mean_7x7"].astype(np.float32)
        self.twi = ml2["twi_true"].astype(np.float32)
        self.scs_cn = ml2["scs_cn_cell"].astype(np.float32)
        self.dist_river_all = ml2["dist_river_all_m"].astype(np.float32)
        self.dist_coast = ml2["dist_coast_m"].astype(np.float32)

        wc = np.load(PROC_DIR / "worldcover_90m_grid.npz")
        self.urban_pct = wc["urban_pct"].astype(np.float32)

    def in_bounds(self, lon: float, lat: float) -> bool:
        return self.bounds["west"] <= lon <= self.bounds["east"] and self.bounds["south"] <= lat <= self.bounds["north"]

    def extract_buffer_dynamics(self, lon: float, lat: float, radius_km: float) -> dict[str, float | None]:
        if not self.in_bounds(lon, lat):
            return {
                "mean_spi_log1p": None,
                "p90_spi_log1p": None,
                "mean_flow_acc_log1p": None,
                "p90_flow_acc_log1p": None,
                "mean_res_exposure": None,
                "max_res_exposure": None,
                "steep_slope_gt10_pct": None,
            }
        dlat = radius_km / 111.0
        dlon = radius_km / (111.0 * math.cos(math.radians(lat)))
        r0 = max(0, int((self.bounds["north"] - (lat + dlat)) / self.dy))
        r1 = min(self.rows - 1, int((self.bounds["north"] - (lat - dlat)) / self.dy))
        c0 = max(0, int(((lon - dlon) - self.bounds["west"]) / self.dx))
        c1 = min(self.cols - 1, int(((lon + dlon) - self.bounds["west"]) / self.dx))

        sub_lons = self.lons_1d[c0 : c1 + 1][None, :]
        sub_lats = self.lats_1d[r0 : r1 + 1][:, None]
        dist_km = np.hypot((sub_lons - lon) * 111.0 * math.cos(math.radians(lat)), (sub_lats - lat) * 111.0)
        mask = (dist_km <= radius_km) & self.valid_land[r0 : r1 + 1, c0 : c1 + 1]
        if not np.any(mask):
            return {
                "mean_spi_log1p": None,
                "p90_spi_log1p": None,
                "mean_flow_acc_log1p": None,
                "p90_flow_acc_log1p": None,
                "mean_res_exposure": None,
                "max_res_exposure": None,
                "steep_slope_gt10_pct": None,
            }

        sl_r, sl_c = slice(r0, r1 + 1), slice(c0, c1 + 1)
        s_vals = self.spi_log1p[sl_r, sl_c][mask]
        f_vals = self.flow_acc_log1p[sl_r, sl_c][mask]
        re_vals = self.res_exposure[sl_r, sl_c][mask]
        slp_vals = self.slope_deg[sl_r, sl_c][mask]

        return {
            "mean_spi_log1p": round(float(np.mean(s_vals)), 2),
            "p90_spi_log1p": round(float(np.percentile(s_vals, 90)), 2),
            "mean_flow_acc_log1p": round(float(np.mean(f_vals)), 2),
            "p90_flow_acc_log1p": round(float(np.percentile(f_vals, 90)), 2),
            "mean_res_exposure": round(float(np.mean(re_vals)), 2),
            "max_res_exposure": round(float(np.max(re_vals)), 2),
            "steep_slope_gt10_pct": round(float(np.mean(slp_vals >= 10.0) * 100.0), 1),
        }

    def sample_point_pixel(self, lon: float, lat: float) -> dict[str, Any] | None:
        if not self.in_bounds(lon, lat):
            return None
        c = int(clamp((lon - self.bounds["west"]) / self.dx, 0, self.cols - 1))
        r = int(clamp((self.bounds["north"] - lat) / self.dy, 0, self.rows - 1))
        return {
            "is_land": bool(self.valid_land[r, c]),
            "pixel_elevation_m": round(float(self.dem_m[r, c]), 2),
            "pixel_hand_m": round(float(self.hand_m[r, c]), 2),
            "pixel_slope_deg": round(float(self.slope_deg[r, c]), 2),
            "pixel_spi_log1p": round(float(self.spi_log1p[r, c]), 2),
            "pixel_twi": round(float(self.twi[r, c]), 2),
            "pixel_urban_pct": round(float(self.urban_pct[r, c]), 1),
            "pixel_scs_cn": round(float(self.scs_cn[r, c]), 1),
            "pixel_res_exposure": round(float(self.res_exposure[r, c]), 2),
            "pixel_dist_river_m": round(float(self.dist_river_all[r, c]), 0),
            "pixel_dist_coast_m": round(float(self.dist_coast[r, c]), 0),
        }


# ---------------------------------------------------------------------------
# Tính Toán Vật Lý: Tốc Độ Dâng Lũ & Tốc Độ Thoát Nước
# ---------------------------------------------------------------------------
def compute_scs_runoff_mm(rain_mm: float, cn: float) -> tuple[float, float]:
    """Tính lượng dòng chảy mặt sinh ra Q (mm) và tổn thất thấm ban đầu Ia (mm) theo chuẩn USDA-SCS CN."""
    cn_c = clamp(cn, 35.0, 98.0)
    s_mm = (25400.0 / cn_c) - 254.0
    ia_mm = 0.2 * s_mm
    if rain_mm <= ia_mm:
        return 0.0, round(ia_mm, 1)
    q_mm = ((rain_mm - ia_mm) ** 2) / (rain_mm - ia_mm + s_mm)
    return round(q_mm, 1), round(ia_mm, 1)


def analyze_area_dynamics(
    area_rec: dict[str, Any],
    extra_geom: dict[str, float | None],
    basin_tc_map: dict[str, float],
    rain_mm_24h: float = 150.0,
    rain_peak_mm_h: float | None = None,
    high_tide: bool = False,
    reservoir_release: bool = False,
) -> dict[str, Any]:
    """
    Phân tích 2 trục độc lập cho một khu vực:
      - Trục 1: Tốc độ DÂNG LŨ (flood_rise_speed_score: 0–100, càng cao = dâng càng nhanh)
      - Trục 2: Tốc độ THOÁT NƯỚC (drainage_speed_score: 0–100, càng cao = thoát càng nhanh)
    Và phân loại chế độ thủy văn kết hợp (Lên nhanh / Lên chậm × Rút nhanh / Rút chậm).
    """
    dci = area_rec.get("drainage_capacity_index")
    if dci is None:
        return {
            "area_id": area_rec["area_id"],
            "area_name": area_rec["area_name"],
            "area_type": area_rec["area_type"],
            "basin_name": area_rec.get("basin_name"),
            "former_units": area_rec.get("former_units"),
            "center_lon": area_rec["center_lon"],
            "center_lat": area_rec["center_lat"],
            "hydrograph_regime_code": "UNMAPPED",
            "hydrograph_regime_vi": "Chưa đủ dữ liệu đất liền",
            "flood_rise_speed_score": None,
            "flood_rise_level": "Chưa đủ dữ liệu đất liền",
            "flash_flood_risk_level": "Chưa đánh giá (hải đảo)",
            "dominant_rise_mechanism": "Khu vực hải đảo ngoài lưới DEM đất liền",
            "flash_slope_surge_score": None,
            "urban_pluvial_surge_score": None,
            "river_reservoir_surge_score": None,
            "drainage_capacity_index": None,
            "drainage_speed_score": None,
            "drainage_speed_level": "Chưa đủ dữ liệu đất liền",
            "scenario_rain_mm_24h": rain_mm_24h,
            "scenario_peak_mm_h": rain_peak_mm_h,
            "scenario_high_tide": high_tide,
            "scenario_reservoir_release": reservoir_release,
            "scenario_initial_abstraction_mm": None,
            "scenario_runoff_mm": None,
            "effective_infiltration_mm_h": None,
            "estimated_time_to_peak_h": None,
            "estimated_clearing_time_h": None,
            "mean_elevation_m": None,
            "mean_slope_deg": None,
            "steep_slope_gt10_pct": None,
            "mean_hand_m": None,
            "low_hand_lt2m_pct": None,
            "p90_spi_log1p": None,
            "p90_flow_acc_log1p": None,
            "max_res_exposure": None,
            "impervious_urban_pct": None,
            "mean_scs_cn": None,
            "soil_ksat_mm_h": None,
            "soil_hsg": None,
            "tidal_backwater_risk": None,
            "osm_artificial_drain_km": area_rec.get("osm_artificial_drain_km"),
            "news_waterlogging_mentions": area_rec.get("news_waterlogging_mentions"),
            "bottleneck_factors": area_rec.get("bottleneck_factors"),
            "executive_conclusion_vi": "Đặc khu hải đảo nằm ngoài lưới thủy văn đất liền Khánh Hòa.",
            "action_recommendation_vi": "Theo dõi trực tiếp cảnh báo bão, gió mạnh và nước dâng biển từ KTTV.",
        }

    slope = float(area_rec.get("mean_slope_deg") or 0.0)
    hand = float(area_rec.get("mean_hand_m") or 0.0)
    low_hand_pct = float(area_rec.get("low_hand_lt2m_pct") or 0.0)
    pluv_pct = float(area_rec.get("pluvial_ponding_pct") or 0.0)
    urban_pct = float(area_rec.get("impervious_urban_pct") or 0.0)
    cn = float(area_rec.get("mean_scs_cn") or 75.0)
    ksat = float(area_rec["soil_ksat_mm_h"]) if area_rec.get("soil_ksat_mm_h") is not None else 8.0
    tidal_risk = float(area_rec.get("tidal_backwater_risk") or 0.0)
    sm_wet = float(area_rec.get("soil_moisture_wet_season_p95_m3m3") or 0.35)
    spi90 = float(extra_geom.get("p90_spi_log1p") or 2.0)
    facc90 = float(extra_geom.get("p90_flow_acc_log1p") or 2.0)
    res_max = float(extra_geom.get("max_res_exposure") or 0.0)
    steep_pct = float(extra_geom.get("steep_slope_gt10_pct") or 0.0)
    basin_name = str(area_rec.get("basin_name") or "")
    tc_hours = basin_tc_map.get(basin_name, 8.0)

    # ------------------------------------------------------------------
    # TRỤC 1: TỐC ĐỘ DÂNG LŨ (0–100, càng cao = nước dâng càng nhanh)
    # ------------------------------------------------------------------
    # Cơ chế 1A: Lũ quét / Lũ ống sườn dốc (SPI cao + độ dốc lớn + tụ nước khe suối)
    s_spi = clamp((spi90 - 2.2) * 21.0, 0.0, 100.0)
    s_steep = clamp(slope * 5.2 + steep_pct * 0.45, 0.0, 100.0)
    s_facc = clamp((facc90 - 1.5) * 32.0, 0.0, 100.0)
    # Chỉ bùng phát lũ quét khi thực sự có độ dốc đủ lớn (tránh nhầm đồng bằng phẳng có facc cao)
    slope_gate = clamp((slope - 2.0) / 4.0, 0.0, 1.0)
    flash_slope_surge = round(slope_gate * (0.48 * s_spi + 0.37 * s_steep + 0.15 * s_facc), 1)

    # Cơ chế 1B: Ngập đô thị dâng nhanh do bề mặt không thấm & bão hòa
    s_urb = clamp(urban_pct * 1.35, 0.0, 100.0)
    s_cn = clamp((cn - 62.0) * 3.8, 0.0, 100.0)
    s_low_ksat = clamp(85.0 - 38.0 * math.log10(max(1.0, ksat)), 10.0, 95.0)
    s_sat = clamp((sm_wet - 0.25) * 320.0, 0.0, 95.0)
    urban_pluvial_surge = round(0.45 * s_urb + 0.30 * s_cn + 0.15 * s_low_ksat + 0.10 * s_sat, 1)

    # Cơ chế 1C: Lũ hội tụ hạ lưu sông + xả hồ chứa + triều cường cản xả
    s_low_hand = clamp(low_hand_pct * 1.35, 0.0, 95.0)
    s_res = clamp(res_max * 48.0, 0.0, 95.0)
    s_tc = clamp(90.0 - tc_hours * 3.8, 20.0, 88.0)  # tc ngắn (6h) -> dâng nhanh hơn tc dài (18h)
    s_tide_surge = clamp(tidal_risk * 85.0, 0.0, 90.0)
    # Nếu có kịch bản xả hồ hoặc triều cường đỉnh, đẩy trọng số thực tế lên
    res_boost = 12.0 if (reservoir_release and res_max >= 0.6) else 0.0
    tide_boost = 10.0 if (high_tide and tidal_risk >= 0.35) else 0.0
    river_reservoir_surge = round(
        clamp(0.40 * s_low_hand + 0.28 * s_res + 0.17 * s_tc + 0.15 * s_tide_surge + res_boost + tide_boost, 0.0, 98.0),
        1,
    )

    # Tổng hợp tốc độ dâng lũ: ưu tiên cơ chế chi phối mạnh nhất (0.62*max + 0.38*mean_top2)
    mech_scores = [
        ("flash_slope", flash_slope_surge, "Lũ quét / Lũ ống sườn dốc (nước đổ dồn nhanh xuống khe suối)"),
        ("urban_pluvial", urban_pluvial_surge, "Ngập úng đô thị dâng nhanh do bê tông hóa & bề mặt ít thấm"),
        ("river_reservoir", river_reservoir_surge, "Lũ hội tụ hạ lưu sông, phơi nhiễm xả hồ chứa & triều cường"),
    ]
    mech_sorted = sorted(mech_scores, key=lambda x: x[1], reverse=True)
    top1_key, top1_val, top1_desc = mech_sorted[0]
    top2_val = mech_sorted[1][1]

    # Điều chỉnh nhẹ theo cường độ mưa kịch bản (tham chiếu 150 mm/24h = 0 điểm cộng)
    rain_delta = clamp((rain_mm_24h - 150.0) * 0.06, -12.0, 15.0)
    flood_rise_score = round(clamp(0.65 * top1_val + 0.35 * top2_val + rain_delta, 5.0, 98.0), 1)

    if flood_rise_score >= 72.0:
        rise_level = "Dâng rất nhanh (Nguy cơ lũ quét / ngập đột ngột)"
        flash_risk = "Rất cao"
    elif flood_rise_score >= 58.0:
        rise_level = "Dâng nhanh (Lũ lên nhanh khi mưa lớn)"
        flash_risk = "Cao"
    elif flood_rise_score >= 44.0:
        rise_level = "Dâng trung bình (Lên theo nhịp mưa – truyền lũ)"
        flash_risk = "Trung bình"
    else:
        rise_level = "Dâng chậm rãi (Lan tỏa từ từ)"
        flash_risk = "Thấp"

    # Nếu cả 3 cơ chế đều thấp (<44), mô tả cơ chế nhẹ nhàng tương ứng
    if top1_val < 44.0:
        dominant_mechanism = "Tích nước tự nhiên dâng từ từ (không có cơ chế dâng đột ngột nổi trội)"
    else:
        dominant_mechanism = top1_desc

    # ------------------------------------------------------------------
    # TRỤC 2: TỐC ĐỘ THOÁT / RÚT NƯỚC (0–100, càng cao = thoát càng nhanh)
    # ------------------------------------------------------------------
    # Kế thừa DCI mới thu thập, cộng phạt bổ sung nếu trùng đỉnh triều cường hoặc xả hồ giữ mực sông cao
    tide_drain_penalty = (tidal_risk * 14.0) if high_tide else (tidal_risk * 4.0)
    res_drain_penalty = (min(1.5, res_max) * 5.0) if reservoir_release else 0.0
    ponding_penalty = min(8.0, pluv_pct * 0.35) + (3.0 if low_hand_pct >= 50.0 else 0.0)
    drainage_speed_score = round(clamp(float(dci) - tide_drain_penalty - res_drain_penalty - ponding_penalty * 0.5, 5.0, 98.0), 1)

    if drainage_speed_score >= 70.0:
        drain_level = "Thoát nhanh (Tự chảy tốt sau mưa)"
    elif drainage_speed_score >= 58.0:
        drain_level = "Thoát khá nhanh / Ổn định"
    elif drainage_speed_score >= 46.0:
        drain_level = "Thoát trung bình – chậm (Dễ úng cục bộ)"
    else:
        drain_level = "Thoát chậm / Ứ đọng kéo dài"

    # ------------------------------------------------------------------
    # PHÂN LOẠI 4 CHẾ ĐỘ THỦY VĂN KẾT HỢP (LÊN × RÚT)
    # Đồng nhất hoàn toàn với ngưỡng nhãn: Dâng nhanh >= 58, Thoát ổn định >= 58
    # ------------------------------------------------------------------
    is_fast_rise = flood_rise_score >= 58.0
    is_slow_drain = drainage_speed_score < 58.0

    if is_fast_rise and is_slow_drain:
        regime_code = "FAST_RISE_SLOW_DRAIN"
        regime_vi = "LÊN NHANH – RÚT CHẬM (Nguy hiểm kép: ngập đột ngột & kéo dài)"
    elif is_fast_rise and not is_slow_drain:
        regime_code = "FAST_RISE_FAST_DRAIN"
        regime_vi = "LÊN NHANH – RÚT NHANH (Chế độ lũ quét / lũ ống sườn dốc)"
    elif (not is_fast_rise) and is_slow_drain:
        regime_code = "GRADUAL_RISE_SLOW_DRAIN"
        regime_vi = "LÊN CHẬM/TRUNG BÌNH – RÚT CHẬM (Ngập đồng bằng lan tỏa kéo dài)"
    else:
        regime_code = "GRADUAL_RISE_FAST_DRAIN"
        regime_vi = "LÊN CHẬM RÃI – RÚT NHANH (An toàn thủy văn cao)"

    # ------------------------------------------------------------------
    # ƯỚC TÍNH THỜI GIAN ĐẠT ĐỈNH & THỜI GIAN TIÊU THOÁT THEO KỊCH BẢN MƯA
    # ------------------------------------------------------------------
    runoff_mm, ia_mm = compute_scs_runoff_mm(rain_mm_24h, cn)
    # Cường độ mưa đỉnh giả định (~25% tổng mưa 24h rơi tập trung trong 1 giờ cao điểm nếu không chỉ định)
    peak_mm_h = rain_peak_mm_h if rain_peak_mm_h is not None else round(max(15.0, rain_mm_24h * 0.24), 1)
    # Khả năng thấm hiệu dụng tại mặt đất sau khi trừ phần bê tông hóa
    eff_infil_mm_h = round(ksat * max(0.05, 1.0 - urban_pct / 100.0), 2)
    excess_peak_mm_h = max(0.0, peak_mm_h - eff_infil_mm_h)

    # Thời gian đạt đỉnh lũ dự kiến (giờ kể từ khi mưa lớn tập trung)
    if top1_key == "flash_slope" and flash_slope_surge >= 52.0:
        t_peak_h = clamp(5.5 - (flash_slope_surge - 50.0) * 0.085, 0.8, 5.5)
    elif top1_key == "urban_pluvial" and urban_pluvial_surge >= 55.0:
        t_peak_h = clamp(5.5 - (urban_pluvial_surge - 52.0) * 0.085 - (excess_peak_mm_h * 0.018), 0.7, 5.8)
    else:
        # Chế độ truyền lũ sông / đồng bằng: tỷ lệ với tc_hours của lưu vực
        t_peak_h = clamp(tc_hours * (1.15 - flood_rise_score / 120.0), 2.5, 18.0)
    t_peak_h = round(t_peak_h, 1)

    # Thời gian rút / tiêu thoát nước ước tính sau mưa lớn (giờ)
    # Tỷ lệ thuận với lượng dòng chảy mặt runoff_mm và nghịch với drainage_speed_score
    rain_scale = max(0.35, runoff_mm / 85.0)
    base_clear_h = 38.0 * math.exp(-0.036 * drainage_speed_score) * rain_scale
    if high_tide and tidal_risk >= 0.30:
        # Khi trùng đỉnh triều cường, phải đợi thêm 1–2 chu kỳ triều rút (6–12h)
        base_clear_h += 6.0 + 10.0 * tidal_risk
    if reservoir_release and res_max >= 0.60:
        base_clear_h += 4.0 + 4.0 * min(1.5, res_max)
    t_clear_h = round(clamp(base_clear_h, 0.8, 72.0), 1)

    # Kết luận trực diện tiếng Việt cho người dùng
    if regime_code == "FAST_RISE_SLOW_DRAIN":
        conclusion = (
            f"Với mưa {rain_mm_24h:.0f} mm/24h (dòng chảy mặt ~{runoff_mm:.0f} mm), {area_rec['area_name']} "
            f"có NGUY CƠ DÂNG LŨ NHANH (~{t_peak_h} giờ đạt đỉnh) VÀ NƯỚC THOÁT CHẬM (~{t_clear_h} giờ mới rút hết). "
            f"Nguyên nhân chính: {dominant_mechanism.lower()} kết hợp khả năng thấm hiệu dụng thấp ({eff_infil_mm_h} mm/h)."
        )
        recommendation = (
            "Kích hoạt cảnh báo sớm trước khi mưa cường độ lớn xảy ra; chủ động khơi thông miệng thu/cống thoát nước, "
            "di dời tài sản tầng trệt và theo dõi sát lịch đỉnh triều / thông báo xả hồ."
        )
    elif regime_code == "FAST_RISE_FAST_DRAIN":
        conclusion = (
            f"Với mưa {rain_mm_24h:.0f} mm/24h, {area_rec['area_name']} có NGUY CƠ DÂNG LŨ RẤT NHANH theo kiểu lũ quét/lũ ống "
            f"(~{t_peak_h} giờ đạt đỉnh tại các khe suối, độ dốc {slope:.1f}°), nhưng NƯỚC THOÁT NHANH (~{t_clear_h} giờ sau khi tạnh mưa)."
        )
        recommendation = (
            "Tuyệt đối không qua ngầm tràn, khe suối khi mưa lớn; cảnh giác sạt lở đất và lũ ống bất ngờ ở ven suối/chân dốc "
            "dù nước có thể rút nhanh sau mưa."
        )
    elif regime_code == "GRADUAL_RISE_SLOW_DRAIN":
        conclusion = (
            f"Với mưa {rain_mm_24h:.0f} mm/24h (dòng chảy mặt ~{runoff_mm:.0f} mm), nước tại {area_rec['area_name']} "
            f"có xu hướng DÂNG TỪ TỪ / THEO NHỊP TRUYỀN LŨ (~{t_peak_h} giờ đạt đỉnh), NHƯNG THOÁT RẤT CHẬM (~{t_clear_h} giờ) "
            f"do địa hình trũng thấp (HAND < 2m chiếm {low_hand_pct:.0f}%)."
        )
        recommendation = (
            "Tận dụng khoảng thời gian đệm trước khi đỉnh lũ từ thượng lưu về để sơ tán người già/trẻ nhỏ, kê cao đồ đạc "
            "và dự trữ lương thực – nước sạch cho kịch bản ngập kéo dài 1–2 ngày."
        )
    else:
        conclusion = (
            f"Với mưa {rain_mm_24h:.0f} mm/24h, {area_rec['area_name']} có xu hướng DÂNG CHẬM RÃI (~{t_peak_h} giờ) "
            f"và NƯỚC THOÁT NHANH / ỔN ĐỊNH (~{t_clear_h} giờ), ít nguy cơ ngập sâu kéo dài trên diện rộng."
        )
        recommendation = (
            "Duy trì theo dõi các điểm trũng cục bộ nhỏ ven đường/suối; khu vực phù hợp làm vùng an toàn hoặc điểm sơ tán tiếp nhận."
        )

    return {
        # Thông tin định danh
        "area_id": area_rec["area_id"],
        "area_name": area_rec["area_name"],
        "area_type": area_rec["area_type"],
        "basin_name": area_rec.get("basin_name"),
        "former_units": area_rec.get("former_units"),
        "center_lon": area_rec["center_lon"],
        "center_lat": area_rec["center_lat"],
        # Kết luận động lực Dâng lũ – Thoát nước
        "hydrograph_regime_code": regime_code,
        "hydrograph_regime_vi": regime_vi,
        "flood_rise_speed_score": flood_rise_score,
        "flood_rise_level": rise_level,
        "flash_flood_risk_level": flash_risk,
        "dominant_rise_mechanism": dominant_mechanism,
        "flash_slope_surge_score": flash_slope_surge,
        "urban_pluvial_surge_score": urban_pluvial_surge,
        "river_reservoir_surge_score": river_reservoir_surge,
        "drainage_capacity_index": dci,
        "drainage_speed_score": drainage_speed_score,
        "drainage_speed_level": drain_level,
        # Thời gian & thông số kịch bản mưa
        "scenario_rain_mm_24h": rain_mm_24h,
        "scenario_peak_mm_h": peak_mm_h,
        "scenario_high_tide": high_tide,
        "scenario_reservoir_release": reservoir_release,
        "scenario_initial_abstraction_mm": ia_mm,
        "scenario_runoff_mm": runoff_mm,
        "effective_infiltration_mm_h": eff_infil_mm_h,
        "estimated_time_to_peak_h": t_peak_h,
        "estimated_clearing_time_h": t_clear_h,
        # Các thông số vật lý nền then chốt
        "mean_elevation_m": area_rec.get("mean_elevation_m"),
        "mean_slope_deg": area_rec.get("mean_slope_deg"),
        "steep_slope_gt10_pct": extra_geom.get("steep_slope_gt10_pct"),
        "mean_hand_m": area_rec.get("mean_hand_m"),
        "low_hand_lt2m_pct": area_rec.get("low_hand_lt2m_pct"),
        "p90_spi_log1p": extra_geom.get("p90_spi_log1p"),
        "p90_flow_acc_log1p": extra_geom.get("p90_flow_acc_log1p"),
        "max_res_exposure": extra_geom.get("max_res_exposure"),
        "impervious_urban_pct": area_rec.get("impervious_urban_pct"),
        "mean_scs_cn": area_rec.get("mean_scs_cn"),
        "soil_ksat_mm_h": area_rec.get("soil_ksat_mm_h"),
        "soil_hsg": area_rec.get("soil_hsg"),
        "tidal_backwater_risk": area_rec.get("tidal_backwater_risk"),
        "osm_artificial_drain_km": area_rec.get("osm_artificial_drain_km"),
        "news_waterlogging_mentions": area_rec.get("news_waterlogging_mentions"),
        "bottleneck_factors": area_rec.get("bottleneck_factors"),
        "executive_conclusion_vi": conclusion,
        "action_recommendation_vi": recommendation,
    }


# ---------------------------------------------------------------------------
# Tìm kiếm khu vực chỉ định (theo tên mới, tên cũ trước sáp nhập hoặc tọa độ)
# ---------------------------------------------------------------------------
def find_matching_areas(records: list[dict[str, Any]], query: str) -> list[dict[str, Any]]:
    q_norm = strip_accents(query)
    if not q_norm:
        return []
    exact: list[dict[str, Any]] = []
    partial_name: list[dict[str, Any]] = []
    former_match: list[dict[str, Any]] = []

    for r in records:
        name_norm = strip_accents(r["area_name"])
        short_name = re.sub(r"^(phuong|xa|dac khu)\s+", "", name_norm).strip()
        former_norm = strip_accents(str(r.get("former_units") or ""))

        if q_norm == name_norm or q_norm == short_name or q_norm == r["area_id"].lower():
            exact.append(r)
        elif q_norm in name_norm:
            partial_name.append(r)
        elif q_norm in former_norm:
            former_match.append(r)

    return exact or (partial_name + former_match)


def find_nearest_area(records: list[dict[str, Any]], lon: float, lat: float) -> tuple[dict[str, Any], float]:
    best = min(records, key=lambda r: haversine_km(lon, lat, r["center_lon"], r["center_lat"]))
    dist_km = haversine_km(lon, lat, best["center_lon"], best["center_lat"])
    return best, round(dist_km, 2)


def print_area_report(rec: dict[str, Any], pixel_info: dict[str, Any] | None = None, dist_to_center_km: float | None = None) -> None:
    print("\n" + "=" * 84)
    print(f"  PHÂN TÍCH ĐỘNG LỰC DÂNG LŨ & THOÁT NƯỚC: {rec['area_name'].upper()} ({rec['area_id']})")
    print("=" * 84)
    print(f"  • Lưu vực            : {rec.get('basin_name') or 'N/A'}")
    if rec.get("former_units"):
        print(f"  • Gồm các ĐVHC cũ    : {rec['former_units']}")
    if dist_to_center_km is not None:
        print(f"  • Khoảng cách tới tâm: {dist_to_center_km:.2f} km")
    print(
        f"  • Kịch bản kiểm tra  : Mưa {rec.get('scenario_rain_mm_24h')} mm/24h "
        f"(đỉnh {rec.get('scenario_peak_mm_h')} mm/h) | Triều cường: {'CÓ' if rec.get('scenario_high_tide') else 'Không'} "
        f"| Xả hồ: {'CÓ' if rec.get('scenario_reservoir_release') else 'Không'}"
    )
    print("-" * 84)
    print(f"  ▶ CHẾ ĐỘ THỦY VĂN    : {rec['hydrograph_regime_vi']}")
    print(f"  ▶ TỐC ĐỘ DÂNG LŨ     : {rec['flood_rise_speed_score']}/100  —  {rec['flood_rise_level']}")
    print(f"      ├─ Lũ quét sườn dốc (SPI/Slope)  : {rec.get('flash_slope_surge_score')}/100")
    print(f"      ├─ Ngập đô thị / bê tông hóa     : {rec.get('urban_pluvial_surge_score')}/100")
    print(f"      └─ Hội tụ sông + xả hồ + triều   : {rec.get('river_reservoir_surge_score')}/100")
    print(f"      → Cơ chế chi phối: {rec['dominant_rise_mechanism']}")
    print(f"  ▶ TỐC ĐỘ THOÁT NƯỚC  : {rec['drainage_speed_score']}/100  —  {rec['drainage_speed_level']} (DCI gốc: {rec.get('drainage_capacity_index')})")
    print(f"  ▶ THỜI GIAN DỰ KIẾN  : Đạt đỉnh lũ ~{rec.get('estimated_time_to_peak_h')} giờ | Tiêu thoát ~{rec.get('estimated_clearing_time_h')} giờ")
    print(
        f"  ▶ CÂN BẰNG MƯA–THẤM  : Ngưỡng thấm ban đầu Ia={rec.get('scenario_initial_abstraction_mm')} mm | "
        f"Dòng chảy mặt Q={rec.get('scenario_runoff_mm')} mm | Thấm hiệu dụng={rec.get('effective_infiltration_mm_h')} mm/h"
    )
    print("-" * 84)
    print(
        f"  • Chỉ số nền khu vực : Cao độ TB={rec.get('mean_elevation_m')}m | Dốc={rec.get('mean_slope_deg')}° | "
        f"HAND={rec.get('mean_hand_m')}m (vùng trũng <2m: {rec.get('low_hand_lt2m_pct')}%) | "
        f"Đô thị={rec.get('impervious_urban_pct')}% | Ksat={rec.get('soil_ksat_mm_h')} mm/h (HSG {rec.get('soil_hsg')}) | "
        f"Triều cản={rec.get('tidal_backwater_risk')}"
    )
    if pixel_info:
        print("-" * 84)
        print("  • VI ĐỊA HÌNH TẠI CHÍNH XÁC TỌA ĐỘ CHỈ ĐỊNH (PIXEL 90m):")
        print(
            f"      Cao độ={pixel_info['pixel_elevation_m']}m | HAND={pixel_info['pixel_hand_m']}m | "
            f"Dốc={pixel_info['pixel_slope_deg']}° | SPI={pixel_info['pixel_spi_log1p']} | "
            f"TWI={pixel_info['pixel_twi']} | Đô thị={pixel_info['pixel_urban_pct']}% | "
            f"Cách sông={pixel_info['pixel_dist_river_m']}m | Phơi nhiễm hồ={pixel_info['pixel_res_exposure']}"
        )
        if pixel_info["pixel_hand_m"] <= 2.0 and pixel_info["pixel_slope_deg"] < 2.0:
            print("      ⚠ Cảnh báo vi mô: Điểm tọa độ nằm ngay VÙNG TRŨNG THẤP ven sông/kênh (HAND ≤ 2m), ngập sâu và rút chậm hơn trung bình khu vực.")
        elif pixel_info["pixel_slope_deg"] >= 10.0 or pixel_info["pixel_spi_log1p"] >= 5.0:
            print("      ⚠ Cảnh báo vi mô: Điểm tọa độ nằm trên SƯỜN DỐC / KHE TỤ NƯỚC MẠNH (dốc ≥ 10° hoặc SPI ≥ 5), nguy cơ dòng chảy xiết/lũ quét cục bộ.")
        elif pixel_info["pixel_hand_m"] >= 15.0 and pixel_info["pixel_urban_pct"] < 30.0:
            print("      ✓ Ghi nhận vi mô: Điểm tọa độ nằm ở vị trí cao ráo hơn hẳn mực sông lân cận (HAND ≥ 15m), ít nguy cơ ngập sông.")
    print("-" * 84)
    print(f"  📌 KẾT LUẬN   : {rec['executive_conclusion_vi']}")
    print(f"  🛡 KHUYẾN NGHỊ: {rec['action_recommendation_vi']}")
    print("=" * 84)


# ---------------------------------------------------------------------------
# Xuất bộ dữ liệu động lực toàn tỉnh (CSV, JSON, GeoJSON)
# ---------------------------------------------------------------------------
def export_dynamics_dataset(out_dir: Path, results: list[dict[str, Any]], rain_mm_24h: float) -> None:
    csv_path = out_dir / "area_flood_drainage_dynamics.csv"
    fieldnames = list(results[0].keys())
    with csv_path.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(results)

    regime_counts: dict[str, int] = {}
    for r in results:
        code = r["hydrograph_regime_code"]
        regime_counts[code] = regime_counts.get(code, 0) + 1

    payload = {
        "metadata": {
            "title": "Phân loại Động lực Dâng lũ & Tốc độ Thoát nước – 65 Khu vực Khánh Hòa mở rộng",
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "generated_at_vn": dt.datetime.now(TZ_VN).isoformat(),
            "reference_scenario": {
                "rain_mm_24h": rain_mm_24h,
                "high_tide": False,
                "reservoir_release": False,
            },
            "total_areas": len(results),
            "regime_distribution": regime_counts,
        },
        "areas": results,
    }
    (out_dir / "area_flood_drainage_dynamics.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    gj = {
        "type": "FeatureCollection",
        "metadata": payload["metadata"],
        "features": [
            {
                "type": "Feature",
                "id": r["area_id"],
                "properties": {k: v for k, v in r.items() if k not in ("center_lon", "center_lat")},
                "geometry": {"type": "Point", "coordinates": [r["center_lon"], r["center_lat"]]},
            }
            for r in results
        ],
    }
    (out_dir / "area_flood_drainage_dynamics.geojson").write_text(
        json.dumps(gj, ensure_ascii=False, indent=2), encoding="utf-8"
    )


def print_province_summary(results: list[dict[str, Any]]) -> None:
    groups = [
        ("FAST_RISE_SLOW_DRAIN", "🔴 NHÓM 1: LÊN NHANH – RÚT CHẬM (NGUY HIỂM KÉP: ĐÔ THỊ / VEN BIỂN / TRŨNG)"),
        ("FAST_RISE_FAST_DRAIN", "🟠 NHÓM 2: LÊN NHANH – RÚT NHANH (LŨ QUÉT / LŨ ỐNG SƯỜN DỐC MIỀN NÚI)"),
        ("GRADUAL_RISE_SLOW_DRAIN", "🟡 NHÓM 3: LÊN CHẬM/TRUNG BÌNH – RÚT CHẬM (NGẬP KÉO DÀI ĐỒNG BẰNG TRŨNG)"),
        ("GRADUAL_RISE_FAST_DRAIN", "🟢 NHÓM 4: LÊN CHẬM RÃI – RÚT NHANH (AN TOÀN THỦY VĂN)"),
    ]
    print("\n" + "=" * 96)
    print("  PHÂN LOẠI 4 CHẾ ĐỘ DÂNG LŨ – THOÁT NƯỚC TOÀN TỈNH KHÁNH HÒA MỞ RỘNG (KỊCH BẢN MƯA 150 MM/24H)")
    print("=" * 96)
    for code, title in groups:
        sub = [r for r in results if r["hydrograph_regime_code"] == code]
        sub.sort(key=lambda r: (-(r["flood_rise_speed_score"] or 0), r["drainage_speed_score"] or 100))
        print(f"\n{title} [{len(sub)} khu vực]")
        print("-" * 96)
        for r in sub:
            print(
                f"  • {r['area_name']:<24} | Dâng={r['flood_rise_speed_score']:4.1f} (~{r['estimated_time_to_peak_h']:4.1f}h) "
                f"| Thoát={r['drainage_speed_score']:4.1f} (~{r['estimated_clearing_time_h']:4.1f}h) "
                f"| Dốc={r['mean_slope_deg']:5.2f}° | Đô thị={r['impervious_urban_pct']:4.1f}% | HAND<2m={r['low_hand_lt2m_pct']:4.1f}%"
            )


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Xác định khu vực chỉ định khi mưa lũ sẽ thoát nhanh hay chậm và dâng lũ nhanh hay chậm rãi."
    )
    parser.add_argument("--data-dir", type=Path, default=SCRIPT_DIR, help="Thư mục chứa area_drainage_capacity.json")
    parser.add_argument("--area", type=str, default=None, help='Tên khu vực cần tra cứu (VD: "Nha Trang", "Vĩnh Phương", "Diên Khánh")')
    parser.add_argument("--lat", type=float, default=None, help="Vĩ độ điểm cần tra cứu (VD: 12.2824)")
    parser.add_argument("--lon", type=float, default=None, help="Kinh độ điểm cần tra cứu (VD: 109.1522)")
    parser.add_argument("--rain-mm-24h", type=float, default=150.0, help="Tổng lượng mưa 24h kịch bản (mm, mặc định 150)")
    parser.add_argument("--rain-peak-mm-h", type=float, default=None, help="Cường độ mưa giờ đỉnh điểm (mm/h)")
    parser.add_argument("--high-tide", action="store_true", help="Bật kịch bản trùng đỉnh triều cường (~1.85m MSL)")
    parser.add_argument("--reservoir-release", action="store_true", help="Bật kịch bản hồ chứa thượng lưu xả điều tiết")
    parser.add_argument("--summary", action="store_true", help="In bảng phân loại 4 chế độ thủy văn toàn tỉnh")
    parser.add_argument("--no-export", action="store_true", help="Chỉ tra cứu nhanh, không ghi đè tệp CSV/JSON/GeoJSON")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    data_dir = args.data_dir.resolve()
    src_json = data_dir / "area_drainage_capacity.json"
    if not src_json.exists():
        print(f"Lỗi: Không tìm thấy {src_json}. Hãy chạy collect_drainage_capacity.py trước.", file=sys.stderr)
        return 1

    base_data = json.loads(src_json.read_text(encoding="utf-8"))
    areas_raw = base_data["areas"]
    basin_tc_map = {b["name"]: float(b["tc_hours"]) for b in base_data.get("basins", []) if b.get("tc_hours")}

    grid = LocalHydroGrid()
    results: list[dict[str, Any]] = []
    for a in areas_raw:
        extra = grid.extract_buffer_dynamics(a["center_lon"], a["center_lat"], a["analysis_radius_km"])
        dyn = analyze_area_dynamics(
            area_rec=a,
            extra_geom=extra,
            basin_tc_map=basin_tc_map,
            rain_mm_24h=args.rain_mm_24h,
            rain_peak_mm_h=args.rain_peak_mm_h,
            high_tide=args.high_tide,
            reservoir_release=args.reservoir_release,
        )
        results.append(dyn)

    is_default_scenario = (args.rain_mm_24h == 150.0 and args.rain_peak_mm_h is None and not args.high_tide and not args.reservoir_release)
    if not args.no_export and (is_default_scenario or (args.area is None and args.lat is None)):
        export_dynamics_dataset(data_dir, results, args.rain_mm_24h)
        print(f"✓ Đã xuất bộ dữ liệu động lực dâng lũ – thoát nước cho {len(results)} khu vực tại {data_dir}", flush=True)

    # Chế độ tra cứu theo tọa độ GPS
    if args.lat is not None and args.lon is not None:
        nearest, dist_km = find_nearest_area(results, args.lon, args.lat)
        pixel = grid.sample_point_pixel(args.lon, args.lat)
        print_area_report(nearest, pixel_info=pixel, dist_to_center_km=dist_km)
        return 0

    # Chế độ tra cứu theo tên khu vực chỉ định
    if args.area:
        matches = find_matching_areas(results, args.area)
        if not matches:
            print(f"Không tìm thấy khu vực khớp với '{args.area}'. Thử tên phường/xã không dấu hoặc có dấu (VD: 'Nha Trang', 'Diên Khánh', 'Phan Rang').")
            return 1
        print(f"Tìm thấy {len(matches)} khu vực khớp với '{args.area}':")
        for m in matches[:5]:
            print_area_report(m)
        return 0

    # Mặc định hoặc khi có --summary: in bảng phân loại 4 chế độ toàn tỉnh
    print_province_summary(results)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
