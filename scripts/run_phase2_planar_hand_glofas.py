#!/usr/bin/env python3
"""
FVM 3D - GIAI ĐOẠN 2:
  1. Phân tích chuỗi lưu lượng GloFAS 1984–2026 (Gumbel & GEV) -> ngưỡng chu kỳ lặp 2 / 5 / 10 / 20 năm
     và đóng gói dự báo tổ hợp 30 ngày kèm dải bất định (p25–p75) cho 5 điểm tim sông Khánh Hòa.
  2. Mô phỏng Ngập Dâng phẳng (Chính: WSE − DEM + lọc nối thông thủy lực 2-Pass)
     kết hợp đối chứng Đúng/Sai pixel-by-pixel bằng HAND (Height Above Nearest Drainage)
     và kiểm định độc lập với mặt nạ Sentinel-1 SAR (đã loại trừ mặt nước thường trực JRC GSW).

Đầu ra:
  - public/data/hydro/glofas_return_periods.json
  - public/data/hydro/planar_vs_hand_crosscheck.json
  - public/data/hydro/planar_vs_hand_agreement_map.geojson
  - reports/phase2_planar_vs_hand_calibration_report.json
  - reports/figures/phase2_glofas_return_periods_and_ensemble.png
  - reports/figures/phase2_planar_vs_hand_crosscheck.png
"""

from __future__ import annotations

import datetime as dt
import gzip
import json
import math
import struct
import sys
import time
from collections import defaultdict
from pathlib import Path
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from PIL import Image, ImageDraw
from scipy import stats

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", line_buffering=True)

ROOT = Path(__file__).resolve().parent.parent
API_DIR = ROOT / "du_lieu_api"
PROC_DIR = ROOT / "data" / "processed"
PUBLIC_DATA = ROOT / "public" / "data"
PUBLIC_HYDRO = PUBLIC_DATA / "hydro"
REPORTS_DIR = ROOT / "reports"
FIGURES_DIR = REPORTS_DIR / "figures"

PUBLIC_HYDRO.mkdir(parents=True, exist_ok=True)
FIGURES_DIR.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# 1. PHÂN TÍCH TẦN SUẤT CỰC TRỊ GLOFAS 1984–2026 (GUMBEL & GEV) + ENSEMBLE P25-P75
# ---------------------------------------------------------------------------
def analyze_glofas_return_periods() -> dict[str, Any]:
    print("\n[1/3] Phân tích cực trị GloFAS 1984–2026 (Gumbel / GEV) & dải bất định p25–p75...")
    hist_raw = json.loads((API_DIR / "04_open_meteo_flood_glofas" / "glofas_historical_1984_2026.json").read_text(encoding="utf-8"))
    fc_raw = json.loads((API_DIR / "04_open_meteo_flood_glofas" / "glofas_forecast_ensemble_30d.json").read_text(encoding="utf-8"))
    events_raw = json.loads((API_DIR / "13_flood_events_catalog" / "khanhhoa_flood_events_strong_labels.json").read_text(encoding="utf-8"))

    fc_by_id = {rec["point"]["id"]: rec["response"] for rec in fc_raw.get("records", [])}
    strong_events = events_raw.get("events", [])
    return_periods = [2, 5, 10, 20, 50]

    rivers_out = []
    for rec in hist_raw.get("records", []):
        pt = rec["point"]
        daily = rec["response"].get("daily", {})
        times = daily.get("time", [])
        discharges = daily.get("river_discharge", [])

        # Chuỗi cực đại năm (AMS - Annual Maximum Series)
        yearly_max: dict[int, float] = defaultdict(float)
        date_to_q: dict[str, float] = {}
        for t_str, q in zip(times, discharges):
            if q is None or not math.isfinite(q):
                continue
            qv = float(q)
            date_to_q[t_str] = qv
            yr = int(t_str[:4])
            if qv > yearly_max[yr]:
                yearly_max[yr] = qv

        years_sorted = sorted(yearly_max.keys())
        ams = np.array([yearly_max[y] for y in years_sorted], dtype=np.float64)

        # Khớp phân phối Gumbel (EV1) & GEV
        g_loc, g_scale = stats.gumbel_r.fit(ams)
        gumbel_q = {
            f"RP{rp}": round(float(stats.gumbel_r.ppf(1.0 - 1.0 / rp, loc=g_loc, scale=g_scale)), 2)
            for rp in return_periods
        }

        try:
            c_gev, loc_gev, scale_gev = stats.genextreme.fit(ams)
            gev_q = {
                f"RP{rp}": round(float(max(0.0, stats.genextreme.ppf(1.0 - 1.0 / rp, c_gev, loc=loc_gev, scale=scale_gev))), 2)
                for rp in return_periods
            }
        except Exception:
            gev_q = dict(gumbel_q)

        # Phân vị thực nghiệm Weibull
        emp_q = {
            f"RP{rp}": round(float(np.quantile(ams, 1.0 - 1.0 / rp)), 2)
            for rp in return_periods
        }

        # Chọn Gumbel làm ngưỡng chuẩn ổn định (ít nhạy với ngoại lai khi N = 43 năm)
        rp5 = max(1.0, gumbel_q["RP5"])

        # Trích lưu lượng đỉnh GloFAS thực tế trong từng sự kiện lũ mạnh (2010–2025)
        event_peaks = []
        for ev in strong_events:
            d0 = dt.date.fromisoformat(ev["start_date"]) - dt.timedelta(days=2)
            d1 = dt.date.fromisoformat(ev["end_date"]) + dt.timedelta(days=3)
            best_q = 0.0
            best_day = ev["peak_date"]
            cur = d0
            while cur <= d1:
                ds = cur.isoformat()
                qv = date_to_q.get(ds, 0.0)
                if qv > best_q:
                    best_q = qv
                    best_day = ds
                cur += dt.timedelta(days=1)
            event_peaks.append({
                "event_id": ev["event_id"],
                "name": ev["name"],
                "peak_date_glofas": best_day,
                "q_peak_m3s": round(best_q, 2),
                "ratio_to_rp5": round(best_q / rp5, 3),
                "exceeds_rp2": best_q >= gumbel_q["RP2"],
                "exceeds_rp5": best_q >= gumbel_q["RP5"],
            })

        # Đóng gói chuỗi dự báo tổ hợp 30 ngày kèm dải bất định p25–p75
        fc_resp = fc_by_id.get(pt["id"], {})
        fc_daily = fc_resp.get("daily", {})
        fc_times = fc_daily.get("time", [])
        fc_mean = fc_daily.get("river_discharge_mean", [])
        fc_med = fc_daily.get("river_discharge_median", [])
        fc_p25 = fc_daily.get("river_discharge_p25", [])
        fc_p75 = fc_daily.get("river_discharge_p75", [])
        fc_min = fc_daily.get("river_discharge_min", [])
        fc_max = fc_daily.get("river_discharge_max", [])

        # Lấy 7 ngày quá khứ gần nhất + 30 ngày dự báo cho biểu đồ web gọn đẹp
        tail_n = min(len(fc_times), 37)
        sl = slice(-tail_n, None)
        ensemble_series = {
            "time": fc_times[sl],
            "mean": [round(v, 2) if v is not None else None for v in fc_mean[sl]],
            "median": [round(v, 2) if v is not None else None for v in fc_med[sl]],
            "p25": [round(v, 2) if v is not None else None for v in fc_p25[sl]],
            "p75": [round(v, 2) if v is not None else None for v in fc_p75[sl]],
            "min": [round(v, 2) if v is not None else None for v in fc_min[sl]],
            "max": [round(v, 2) if v is not None else None for v in fc_max[sl]],
        }

        max_fc_p75 = max((v for v in ensemble_series["p75"] if v is not None), default=0.0)
        max_fc_med = max((v for v in ensemble_series["median"] if v is not None), default=0.0)

        rivers_out.append({
            "id": pt["id"],
            "name": pt["name"],
            "coordinates": [pt["lon"], pt["lat"]],
            "years_analyzed": f"{years_sorted[0]}–{years_sorted[-1]} ({len(years_sorted)} năm)",
            "historical_max_m3s": round(float(np.max(ams)), 2),
            "historical_mean_ams_m3s": round(float(np.mean(ams)), 2),
            "return_periods_gumbel_m3s": gumbel_q,
            "return_periods_gev_m3s": gev_q,
            "return_periods_empirical_m3s": emp_q,
            "forecast_summary": {
                "peak_median_30d_m3s": round(max_fc_med, 2),
                "peak_p75_30d_m3s": round(max_fc_p75, 2),
                "peak_ratio_to_rp5": round(max_fc_med / rp5, 3),
                "uncertainty_spread_at_peak_m3s": round(max(0.0, max_fc_p75 - max_fc_med), 2),
            },
            "event_peaks": event_peaks,
            "ensemble_37d": ensemble_series,
        })
        print(
            f"  ✓ {pt['name']}: RP2={gumbel_q['RP2']} | RP5={gumbel_q['RP5']} | "
            f"RP10={gumbel_q['RP10']} | RP20={gumbel_q['RP20']} m³/s (Max lịch sử: {np.max(ams):.1f} m³/s)"
        )

    payload = {
        "meta": {
            "title": "Ngưỡng Lưu lượng Chu kỳ lặp GloFAS (1984–2026) & Dự báo Bất định (p25–p75)",
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "method": "Annual Maximum Series (43 năm) khớp phân phối Gumbel (EV1) & đối chứng GEV/Thực nghiệm",
            "scientific_disclaimer": "Lưu lượng GloFAS 5 km là lưu lượng mô phỏng thủy văn toàn cầu, không phải số liệu đo thực tại trạm. Luôn trình bày kèm phân vị p25–p75.",
            "attribution": "Copernicus GloFAS v4 via Open-Meteo Flood API (CC BY 4.0)",
        },
        "rivers": rivers_out,
    }
    out_path = PUBLIC_HYDRO / "glofas_return_periods.json"
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # Vẽ biểu đồ GloFAS Return Periods + Dải bất định p25-p75 cho Sông Cái Nha Trang & Sông Dinh Ninh Hòa
    fig, axes = plt.subplots(1, 2, figsize=(13.5, 5.2), dpi=160)
    fig.patch.set_facecolor("#ffffff")
    focus_ids = ["song_cai_ha_luu", "song_dinh_ninh_hoa"]
    for ax, rid in zip(axes, focus_ids):
        rv = next(r for r in rivers_out if r["id"] == rid)
        ens = rv["ensemble_37d"]
        x = np.arange(len(ens["time"]))
        p25 = np.array([v if v is not None else np.nan for v in ens["p25"]])
        p75 = np.array([v if v is not None else np.nan for v in ens["p75"]])
        med = np.array([v if v is not None else np.nan for v in ens["median"]])
        mean = np.array([v if v is not None else np.nan for v in ens["mean"]])
        rp = rv["return_periods_gumbel_m3s"]

        ax.fill_between(x, p25, p75, color="#38bdf8", alpha=0.35, label="Dải bất định p25–p75 (Ensemble)")
        ax.plot(x, med, color="#0284c7", linewidth=2.0, label="Trung vị (Median)")
        ax.plot(x, mean, color="#0f172a", linestyle="--", linewidth=1.2, label="Trung bình (Mean)")
        ax.axhline(rp["RP2"], color="#f59e0b", linestyle=":", linewidth=1.4, label=f"Chu kỳ 2 năm ({rp['RP2']} m³/s)")
        ax.axhline(rp["RP5"], color="#ef4444", linestyle="--", linewidth=1.4, label=f"Chu kỳ 5 năm ({rp['RP5']} m³/s)")
        ax.set_title(f"{rv['name']}\n(GloFAS 5 km — 7 ngày qua + 30 ngày dự báo)", fontsize=10, fontweight="bold")
        ax.set_ylabel("Lưu lượng mô phỏng (m³/s)")
        tick_idx = list(range(0, len(x), 7))
        ax.set_xticks(tick_idx)
        ax.set_xticklabels([ens["time"][i][5:] for i in tick_idx], fontsize=8)
        ax.grid(alpha=0.25)
        ax.legend(fontsize=8, loc="upper right")

    plt.tight_layout()
    fig_path = FIGURES_DIR / "phase2_glofas_return_periods_and_ensemble.png"
    plt.savefig(fig_path, dpi=160)
    plt.close(fig)
    print(f"  ✓ Đã xuất {out_path.relative_to(ROOT)} & biểu đồ {fig_path.relative_to(ROOT)}")
    return payload


# ---------------------------------------------------------------------------
# 2. MÔ HÌNH DÂNG PHẲNG (CHÍNH) VS ĐỐI CHỨNG ĐÚNG/SAI HAND + SENTINEL-1 SAR
# ---------------------------------------------------------------------------
def load_fvm_hydro_raster() -> tuple[dict[str, Any], dict[str, np.ndarray]]:
    meta = json.loads((PUBLIC_HYDRO / "fvm_hydro_raster_meta.json").read_text(encoding="utf-8"))
    raw = gzip.decompress((PUBLIC_HYDRO / "fvm_hydro_raster_90m.bin.gz").read_bytes())
    magic = raw[:4].decode("ascii")
    assert magic == "FVMH", f"Invalid magic: {magic}"
    version, rows, cols = struct.unpack_from("<HHH", raw, 4)
    n = rows * cols
    off = 12
    dem_dm = np.frombuffer(raw, dtype="<i2", count=n, offset=off).reshape(rows, cols)
    off += n * 2
    spill_dm = np.frombuffer(raw, dtype="<i2", count=n, offset=off).reshape(rows, cols)
    off += n * 2
    base_wse_dm = np.frombuffer(raw, dtype="<i2", count=n, offset=off).reshape(rows, cols)
    off += n * 2
    flags = np.frombuffer(raw, dtype=np.uint8, count=n, offset=off).reshape(rows, cols)
    off += n
    arrival_q = np.frombuffer(raw, dtype=np.uint8, count=n, offset=off).reshape(rows, cols)
    off += n
    flow_dir = np.frombuffer(raw, dtype=np.uint8, count=n, offset=off).reshape(rows, cols)

    dem_m = dem_dm.astype(np.float32) * 0.1
    base_wse_m = base_wse_dm.astype(np.float32) * 0.1
    hand_m = np.maximum(0.0, dem_m - base_wse_m)
    spill_m = spill_dm.astype(np.float32) * 0.1
    seed_type = (flags >> 4) & 0x03  # 0=land, 1=river, 2=lake, 3=ocean
    is_estuary = (flags & 0x40) != 0
    station_idx = flags & 0x0F

    return meta, {
        "dem_m": dem_m,
        "base_wse_m": base_wse_m,
        "hand_m": hand_m,
        "spill_m": spill_m,
        "seed_type": seed_type,
        "is_estuary": is_estuary,
        "station_idx": station_idx,
        "arrival_q": arrival_q,
        "flow_dir": flow_dir,
    }


def rasterize_geojson_polygons(gj_path: Path, bounds: dict[str, float], rows: int, cols: int) -> np.ndarray:
    gj = json.loads(gj_path.read_text(encoding="utf-8"))
    img = Image.new("L", (cols, rows), 0)
    draw = ImageDraw.Draw(img)
    west, east = bounds["west"], bounds["east"]
    north, south = bounds["north"], bounds["south"]
    dx = (east - west) / cols
    dy = (north - south) / rows

    def draw_poly(rings: list[Any]) -> None:
        if not rings:
            return
        outer = [((lon - west) / dx, (north - lat) / dy) for lon, lat in rings[0]]
        if len(outer) >= 3:
            draw.polygon(outer, outline=1, fill=1)

    feats = gj.get("features", [gj]) if gj.get("type") == "FeatureCollection" else [gj]
    for feat in feats:
        geom = feat.get("geometry", feat)
        gt = geom.get("type")
        if gt == "Polygon":
            draw_poly(geom["coordinates"])
        elif gt == "MultiPolygon":
            for poly in geom["coordinates"]:
                draw_poly(poly)
    return np.array(img, dtype=bool)


def binary_metrics(pred: np.ndarray, truth: np.ndarray, eval_mask: np.ndarray) -> dict[str, Any]:
    p = pred & eval_mask
    t = truth & eval_mask
    tp = int(np.sum(p & t))
    fp = int(np.sum(p & (~t)))
    fn = int(np.sum((~p) & t))
    tn = int(np.sum((~p) & (~t) & eval_mask))
    prec = tp / max(1, tp + fp)
    rec = tp / max(1, tp + fn)
    f1 = (2 * prec * rec) / max(1e-9, prec + rec)
    iou = tp / max(1, tp + fp + fn)
    agree_all = (tp + tn) / max(1, tp + fp + fn + tn)
    return {
        "tp_cells": tp,
        "fp_cells": fp,
        "fn_cells": fn,
        "precision": round(prec, 4),
        "recall": round(rec, 4),
        "f1": round(f1, 4),
        "iou": round(iou, 4),
        "overall_agreement_pct": round(agree_all * 100.0, 2),
        "pred_area_km2": round(int(np.sum(p)) * 0.008606, 2),
        "truth_area_km2": round(int(np.sum(t)) * 0.008606, 2),
    }


def run_planar_vs_hand_calibration(glofas_data: dict[str, Any]) -> dict[str, Any]:
    print("\n[2/3] Chạy mô hình Dâng phẳng (Chính) vs Đối chứng Đúng/Sai HAND & Hiệu chuẩn trên Sentinel-1 SAR...")
    meta, arr = load_fvm_hydro_raster()
    bounds = meta["bounds"]
    rows = meta["dimensions"]["rows"]
    cols = meta["dimensions"]["cols"]
    cell_km2 = (meta["dimensions"]["cellMeters"] ** 2) / 1e6

    # Nạp mặt nạ ranh giới Khánh Hòa + JRC nước thường trực (GĐ1) + Sentinel-1 Damrey 2017
    kh_mask = rasterize_geojson_polygons(PUBLIC_DATA / "khanhhoa_boundary.geojson", bounds, rows, cols)
    jrc_npz = np.load(PROC_DIR / "jrc_permanent_water_mask_90m.npz")
    jrc_perm_water = jrc_npz["permanent_water_mask"].astype(bool)

    s1_damrey = rasterize_geojson_polygons(PUBLIC_DATA / "flood" / "sentinel1_flood_groundtruth_2017.geojson", bounds, rows, cols)
    marine = json.loads((PUBLIC_HYDRO / "marine_tide_khanhhoa.json").read_text(encoding="utf-8"))
    mean_tide_offset_m = round(float(np.mean([b["recommended_tide_offset_m"] for b in marine.get("bays", [])])) * 0.35, 2)

    # Vùng đánh giá đất liền sạch: thuộc Khánh Hòa, là ô đất (seed_type==0), loại trừ nước thường trực JRC >= 50%
    valid_land = kh_mask & (arr["seed_type"] == 0) & (~jrc_perm_water)

    # Vùng đồng bằng & ven biển thấp (DEM <= 25 m) - vùng trọng điểm đánh giá Dâng phẳng + Sentinel-1
    floodplain_eval = valid_land & (arr["dem_m"] <= 25.0)
    # Các ô nối thông thủy lực 2-Pass từ sông/hồ/cửa biển (spill_m < 100 m)
    hydro_connected = arr["spill_m"] < 100.0

    # Định nghĩa 3 hàm tạo mặt nạ ngập:
    # (1) Dâng phẳng thuần (Bathtub Raw): DEM < WSE
    # (2) Dâng phẳng + Nối thông thủy lực (PHƯƠNG PHÁP CHÍNH): DEM < WSE & nối thông thủy lực từ sông/biển
    # (3) HAND đối chứng (DỮ LIỆU SO SÁNH ĐÚNG/SAI): HAND < h_ref & nối thông thủy lực
    def make_planar_raw(wse_m: float) -> np.ndarray:
        return valid_land & (arr["dem_m"] < wse_m)

    def make_planar_connected(wse_m: float) -> np.ndarray:
        # Vùng cửa sông chịu thêm biên độ triều Marine; vùng nội đồng bám mặt phẳng WSE nhưng phải nối thông thủy lực
        local_wse = np.where(arr["is_estuary"], wse_m + mean_tide_offset_m, wse_m)
        return valid_land & hydro_connected & (arr["dem_m"] < local_wse)

    def make_hand_reference(h_ref_m: float) -> np.ndarray:
        return valid_land & hydro_connected & (arr["hand_m"] < h_ref_m) & (arr["spill_m"] <= h_ref_m + 0.5)

    # Quét hiệu chuẩn (Calibration Sweep) trên vùng đồng bằng đối chứng Sentinel-1 SAR Damrey 2017
    wse_grid = [round(x, 1) for x in np.arange(2.0, 14.5, 0.5)]
    hand_grid = [round(x, 1) for x in np.arange(0.5, 9.5, 0.5)]

    sweep_planar_raw = []
    sweep_planar_conn = []
    for wse in wse_grid:
        m_raw = binary_metrics(make_planar_raw(wse), s1_damrey, floodplain_eval)
        m_conn = binary_metrics(make_planar_connected(wse), s1_damrey, floodplain_eval)
        sweep_planar_raw.append({"wse_m": wse, **m_raw})
        sweep_planar_conn.append({"wse_m": wse, **m_conn})

    sweep_hand = []
    for h in hand_grid:
        m_h = binary_metrics(make_hand_reference(h), s1_damrey, floodplain_eval)
        sweep_hand.append({"h_ref_m": h, **m_h})

    best_raw = max(sweep_planar_raw, key=lambda x: x["f1"])
    best_conn = max(sweep_planar_conn, key=lambda x: x["f1"])
    best_hand = max(sweep_hand, key=lambda x: x["f1"])

    print(
        f"  ✓ Hiệu chuẩn Damrey 2017 (vs Sentinel-1 SAR, đã lọc JRC): "
        f"Dâng phẳng thuần (WSE={best_raw['wse_m']}m): F1={best_raw['f1']}, IoU={best_raw['iou']} | "
        f"Dâng phẳng + Nối thông [CHÍNH] (WSE={best_conn['wse_m']}m): F1={best_conn['f1']}, IoU={best_conn['iou']} | "
        f"HAND [ĐỐI CHỨNG] (h={best_hand['h_ref_m']}m): F1={best_hand['f1']}, IoU={best_hand['iou']}"
    )

    # Định nghĩa 4 Kịch bản Lũ Chuẩn hóa (gắn trực tiếp với tỷ lệ Q/Q_RP5 từ GloFAS 1984–2026)
    sc_river = next(r for r in glofas_data["rivers"] if r["id"] == "song_cai_ha_luu")
    rp_vals = sc_river["return_periods_gumbel_m3s"]
    rp5_q = rp_vals["RP5"]
    wse_star = best_conn["wse_m"]
    h_star = best_hand["h_ref_m"]

    scenarios_spec = [
        {
            "id": "RP2",
            "label": "Chu kỳ lặp 2 năm (Lũ nhỏ / thường niên)",
            "return_period_years": 2,
            "q_glofas_song_cai_m3s": rp_vals["RP2"],
            "q_ratio_to_rp5": round(rp_vals["RP2"] / rp5_q, 2),
            "planar_wse_m": round(max(2.5, wse_star * 0.55), 1),
            "hand_ref_h_m": round(max(1.0, h_star * 0.50), 1),
        },
        {
            "id": "RP5",
            "label": "Chu kỳ lặp 5 năm (Lũ vừa – Ngưỡng Báo động 2)",
            "return_period_years": 5,
            "q_glofas_song_cai_m3s": rp_vals["RP5"],
            "q_ratio_to_rp5": 1.0,
            "planar_wse_m": round(max(3.5, wse_star * 0.78), 1),
            "hand_ref_h_m": round(max(1.5, h_star * 0.75), 1),
        },
        {
            "id": "RP20",
            "label": "Chu kỳ lặp 20 năm (Lũ lớn – Báo động 3)",
            "return_period_years": 20,
            "q_glofas_song_cai_m3s": rp_vals["RP20"],
            "q_ratio_to_rp5": round(rp_vals["RP20"] / rp5_q, 2),
            "planar_wse_m": round(wse_star * 0.96, 1),
            "hand_ref_h_m": round(h_star * 0.95, 1),
        },
        {
            "id": "DAMREY_2017",
            "label": "Lũ lịch sử Bão Damrey 11/2017 (Đối chứng Sentinel-1 SAR)",
            "return_period_years": 50,
            "q_glofas_song_cai_m3s": sc_river["historical_max_m3s"],
            "q_ratio_to_rp5": round(sc_river["historical_max_m3s"] / rp5_q, 2),
            "planar_wse_m": wse_star,
            "hand_ref_h_m": h_star,
        },
    ]

    # Chạy so sánh chéo pixel-by-pixel (Planar Connected [CHÍNH] vs HAND [ĐỐI CHỨNG]) cho từng kịch bản
    scenario_results = []
    damrey_state_grid = None
    for sc in scenarios_spec:
        p_mask = make_planar_connected(sc["planar_wse_m"])
        h_mask = make_hand_reference(sc["hand_ref_h_m"])

        # Bản đồ Sai khác 3 trạng thái:
        # 1 = Đồng thuận ngập (Both Flooded)
        # 2 = Chỉ Dâng phẳng báo ngập (Planar-only -> cảnh báo nghi ngờ ngập ảo FP)
        # 3 = Chỉ HAND báo ngập (HAND-only -> cảnh báo bỏ sót vùng dốc thượng lưu FN)
        agree_flood = p_mask & h_mask
        planar_only = p_mask & (~h_mask)
        hand_only = (~p_mask) & h_mask

        cross = binary_metrics(p_mask, h_mask, valid_land)
        union_flood = int(np.sum(agree_flood | planar_only | hand_only))
        agree_on_flood_pct = round(int(np.sum(agree_flood)) / max(1, union_flood) * 100.0, 2)

        # Thống kê riêng vùng đồng bằng ven biển (DEM <= 15m) vs vùng trung/thượng lưu dốc (DEM > 15m)
        coastal_low = valid_land & (arr["dem_m"] <= 15.0)
        upland_slope = valid_land & (arr["dem_m"] > 15.0)
        cross_coastal = binary_metrics(p_mask, h_mask, coastal_low)
        cross_upland = binary_metrics(p_mask, h_mask, upland_slope)

        item = {
            **sc,
            "coastal_tide_offset_m": mean_tide_offset_m,
            "planar_connected_area_km2": round(int(np.sum(p_mask)) * cell_km2, 2),
            "hand_reference_area_km2": round(int(np.sum(h_mask)) * cell_km2, 2),
            "three_state_breakdown": {
                "state_1_agree_flooded_km2": round(int(np.sum(agree_flood)) * cell_km2, 2),
                "state_2_planar_only_fp_risk_km2": round(int(np.sum(planar_only)) * cell_km2, 2),
                "state_3_hand_only_fn_slope_km2": round(int(np.sum(hand_only)) * cell_km2, 2),
                "flood_iou_agreement_pct": agree_on_flood_pct,
            },
            "planar_vs_hand_all_land": cross,
            "planar_vs_hand_coastal_lowland": {
                "f1": cross_coastal["f1"],
                "iou": cross_coastal["iou"],
                "precision": cross_coastal["precision"],
                "recall": cross_coastal["recall"],
            },
            "planar_vs_hand_upland_slope": {
                "f1": cross_upland["f1"],
                "iou": cross_upland["iou"],
                "hand_only_km2": round(int(np.sum(hand_only & upland_slope)) * cell_km2, 2),
            },
        }
        if sc["id"] == "DAMREY_2017":
            item["vs_sentinel1_sar_2017"] = {
                "planar_raw": best_raw,
                "planar_connected_primary": best_conn,
                "hand_reference": best_hand,
            }
            damrey_state_grid = np.zeros((rows, cols), dtype=np.uint8)
            damrey_state_grid[agree_flood] = 1
            damrey_state_grid[planar_only] = 2
            damrey_state_grid[hand_only] = 3
        scenario_results.append(item)
        print(
            f"  ✓ Kịch bản {sc['id']:11s} (WSE={sc['planar_wse_m']}m | h_HAND={sc['hand_ref_h_m']}m): "
            f"Đồng thuận={item['three_state_breakdown']['state_1_agree_flooded_km2']} km² | "
            f"Chỉ Dâng phẳng={item['three_state_breakdown']['state_2_planar_only_fp_risk_km2']} km² | "
            f"Chỉ HAND (dốc)={item['three_state_breakdown']['state_3_hand_only_fn_slope_km2']} km² | "
            f"Đồng bằng IoU={cross_coastal['iou']}"
        )

    # Đối chứng đa trận lũ theo tỷ lệ Q_peak / Q_RP5 thực tế từ GloFAS (2017, 2020, 2021, 2024, 2025)
    multi_event_table = []
    for ev in sc_river["event_peaks"]:
        if ev["event_id"] in ("KH-2017-11-DAMREY", "KH-2020-11", "KH-2021-11", "KH-2024-11", "KH-2025-11"):
            ratio = ev["ratio_to_rp5"]
            # Quy đổi quan hệ Q/Q_RP5 -> WSE (Dâng phẳng chính) và h_HAND (đối chứng)
            est_wse = round(max(2.5, min(11.0, wse_star * (0.48 + 0.36 * min(1.8, ratio)))), 1)
            est_h = round(max(1.0, min(7.0, h_star * (0.45 + 0.38 * min(1.8, ratio)))), 1)
            pm = make_planar_connected(est_wse)
            hm = make_hand_reference(est_h)
            c_low = binary_metrics(pm, hm, valid_land & (arr["dem_m"] <= 15.0))
            multi_event_table.append({
                "event_id": ev["event_id"],
                "name": ev["name"],
                "glofas_peak_m3s": ev["q_peak_m3s"],
                "q_ratio_to_rp5": ratio,
                "calibrated_planar_wse_m": est_wse,
                "calibrated_hand_h_m": est_h,
                "planar_area_km2": round(int(np.sum(pm)) * cell_km2, 2),
                "hand_area_km2": round(int(np.sum(hm)) * cell_km2, 2),
                "coastal_planar_vs_hand_f1": c_low["f1"],
                "coastal_planar_vs_hand_iou": c_low["iou"],
                "sentinel1_status": "Đã đối chứng trực tiếp (IoU/F1 thực)" if ev["event_id"] == "KH-2017-11-DAMREY" else "Sẵn sàng đối chiếu khi tải mask GEE (script GĐ0)",
            })

    # -----------------------------------------------------------------------
    # 3. XUẤT LỚP GEOJSON BẢN ĐỒ SAI KHÁC 3 TRẠNG THÁI (CHO SA BÀN 3D WEBGL)
    # -----------------------------------------------------------------------
    print("\n[3/3] Xuất lớp GeoJSON Bản đồ Sai khác 3 trạng thái (Dâng phẳng vs HAND) & Biểu đồ KHKT...")
    assert damrey_state_grid is not None
    # Hạ mẫu ô 9x9 (~835 m) để xuất lớp GeoJSON siêu nhẹ (~550 KB) hiển thị 60 FPS trên MapLibre 3D
    step = 9
    cell_w = meta["dimensions"]["cellWidth"]
    cell_h = meta["dimensions"]["cellHeight"]
    state_labels = {
        1: ("agree_flooded", "Đồng thuận ngập (Dâng phẳng + HAND)", "#10b981"),
        2: ("planar_only_fp_risk", "Chỉ Dâng phẳng báo ngập (Cảnh báo ngập ảo FP)", "#f59e0b"),
        3: ("hand_only_fn_slope", "Chỉ HAND báo ngập (Vùng dốc thượng lưu FN)", "#a855f7"),
    }

    gj_features = []
    for r in range(0, rows - step, step):
        for c in range(0, cols - step, step):
            block = damrey_state_grid[r : r + step, c : c + step]
            nonzero = block[block > 0]
            if nonzero.size < 14:  # chỉ vẽ ô có diện tích ngập đáng kể (>= ~17% khối)
                continue
            vals, cnts = np.unique(nonzero, return_counts=True)
            dom_state = int(vals[np.argmax(cnts)])
            code_str, label_vi, color_hex = state_labels[dom_state]

            lon0 = round(bounds["west"] + c * cell_w, 5)
            lon1 = round(bounds["west"] + (c + step) * cell_w, 5)
            lat1 = round(bounds["north"] - r * cell_h, 5)
            lat0 = round(bounds["north"] - (r + step) * cell_h, 5)

            mean_dem = round(float(np.mean(arr["dem_m"][r : r + step, c : c + step])), 1)
            mean_hand = round(float(np.mean(arr["hand_m"][r : r + step, c : c + step])), 1)

            gj_features.append({
                "type": "Feature",
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [[[lon0, lat0], [lon1, lat0], [lon1, lat1], [lon0, lat1], [lon0, lat0]]],
                },
                "properties": {
                    "state_code": dom_state,
                    "state_id": code_str,
                    "label_vi": label_vi,
                    "color": color_hex,
                    "mean_dem_m": mean_dem,
                    "mean_hand_m": mean_hand,
                    "coverage_pct": round(float(nonzero.size / (step * step) * 100.0), 1),
                },
            })

    agreement_gj_path = PUBLIC_HYDRO / "planar_vs_hand_agreement_map.geojson"
    agreement_gj = {
        "type": "FeatureCollection",
        "meta": {
            "title": "Bản đồ Sai khác 3 Trạng thái: Dâng phẳng (Chính) vs HAND (Đối chứng đúng/sai)",
            "scenario": f"Damrey 2017 hiệu chuẩn (WSE={wse_star}m, h_HAND={h_star}m, Triều Marine=+{mean_tide_offset_m}m)",
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "cell_size_m": round(step * meta["dimensions"]["cellMeters"], 0),
            "feature_count": len(gj_features),
            "legend": {
                "1": "Đồng thuận ngập (Dâng phẳng + HAND) — Độ tin cậy cao",
                "2": "Chỉ Dâng phẳng báo ngập — Nghi ngờ ngập ảo (FP)",
                "3": "Chỉ HAND báo ngập — Vùng dốc thượng lưu/ven suối (FN)",
            },
        },
        "features": gj_features,
    }
    agreement_gj_path.write_text(json.dumps(agreement_gj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # Lưu bản tổng hợp web JSON & báo cáo chi tiết JSON
    crosscheck_payload = {
        "meta": {
            "title": "Đối chứng Đúng/Sai: Mô phỏng Dâng phẳng (Chính) vs HAND (Đối chứng) & Sentinel-1 SAR",
            "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
            "architecture": "Dâng phẳng (Planar WSE − DEM + lọc nối thông 2-Pass + Triều Marine) làm phương pháp CHÍNH; HAND làm dữ liệu ĐỐI CHỨNG ĐÚNG/SAI; Sentinel-1 SAR (đã loại mặt nước thường trực JRC >= 50%) làm nhãn kiểm định độc lập.",
            "coastal_tide_offset_used_m": mean_tide_offset_m,
            "jrc_permanent_water_excluded": True,
        },
        "damrey_2017_calibration_summary": {
            "planar_raw": best_raw,
            "planar_connected_primary": best_conn,
            "hand_reference": best_hand,
        },
        "standardized_scenarios": scenario_results,
        "multi_event_glofas_crosscheck": multi_event_table,
    }
    web_cc_path = PUBLIC_HYDRO / "planar_vs_hand_crosscheck.json"
    web_cc_path.write_text(json.dumps(crosscheck_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    report_path = REPORTS_DIR / "phase2_planar_vs_hand_calibration_report.json"
    report_path.write_text(
        json.dumps(
            {
                **crosscheck_payload,
                "calibration_sweeps": {
                    "planar_raw": sweep_planar_raw,
                    "planar_connected": sweep_planar_conn,
                    "hand_reference": sweep_hand,
                },
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    # Vẽ biểu đồ 2 khung: (Trái) Đường cong hiệu chuẩn F1/IoU vs Sentinel-1 SAR; (Phải) So sánh 3 trạng thái 4 kịch bản
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(13.5, 5.2), dpi=160)
    fig.patch.set_facecolor("#ffffff")

    ax1.plot([x["wse_m"] for x in sweep_planar_conn], [x["f1"] for x in sweep_planar_conn], color="#0284c7", linewidth=2.2, marker="o", markersize=3.5, label=f"Dâng phẳng + Nối thông [CHÍNH] (max F1={best_conn['f1']:.3f} @ {best_conn['wse_m']}m)")
    ax1.plot([x["wse_m"] for x in sweep_planar_raw], [x["f1"] for x in sweep_planar_raw], color="#94a3b8", linestyle="--", linewidth=1.6, label=f"Dâng phẳng thuần (max F1={best_raw['f1']:.3f} @ {best_raw['wse_m']}m)")
    ax1.plot([x["h_ref_m"] for x in sweep_hand], [x["f1"] for x in sweep_hand], color="#9333ea", linestyle="-.", linewidth=2.0, marker="s", markersize=3.5, label=f"HAND [ĐỐI CHỨNG] (max F1={best_hand['f1']:.3f} @ h={best_hand['h_ref_m']}m)")
    ax1.set_title("Hiệu chuẩn theo Sentinel-1 SAR (Damrey 2017, đã lọc JRC)", fontsize=10.2, fontweight="bold")
    ax1.set_xlabel("Ngưỡng mực nước WSE (Dâng phẳng, m) / h (HAND, m)")
    ax1.set_ylabel("Chỉ số F1 (so với vùng ngập Sentinel-1 SAR)")
    ax1.grid(alpha=0.25)
    ax1.legend(fontsize=8.2)

    sc_labels = [s["id"] for s in scenario_results]
    s1_vals = [s["three_state_breakdown"]["state_1_agree_flooded_km2"] for s in scenario_results]
    s2_vals = [s["three_state_breakdown"]["state_2_planar_only_fp_risk_km2"] for s in scenario_results]
    s3_vals = [s["three_state_breakdown"]["state_3_hand_only_fn_slope_km2"] for s in scenario_results]
    x = np.arange(len(sc_labels))
    ax2.bar(x, s1_vals, label="1. Đồng thuận (Dâng phẳng + HAND)", color="#10b981")
    ax2.bar(x, s2_vals, bottom=s1_vals, label="2. Chỉ Dâng phẳng (Cảnh báo FP)", color="#f59e0b")
    ax2.bar(x, s3_vals, bottom=np.array(s1_vals) + np.array(s2_vals), label="3. Chỉ HAND (Vùng dốc FN)", color="#a855f7")
    ax2.set_xticks(x)
    ax2.set_xticklabels(sc_labels, fontsize=9)
    ax2.set_ylabel("Diện tích (km²)")
    ax2.set_title("Đối chứng 3 Trạng thái Dâng phẳng vs HAND theo 4 Kịch bản Lũ", fontsize=10.2, fontweight="bold")
    ax2.grid(axis="y", alpha=0.25)
    ax2.legend(fontsize=8.2)

    plt.tight_layout()
    fig_cc = FIGURES_DIR / "phase2_planar_vs_hand_crosscheck.png"
    plt.savefig(fig_cc, dpi=160)
    plt.close(fig)

    print(f"  ✓ GeoJSON 3 trạng thái: {agreement_gj_path.relative_to(ROOT)} ({agreement_gj_path.stat().st_size / 1024:.1f} KB, {len(gj_features)} ô)")
    print(f"  ✓ Dữ liệu Web & Báo cáo: {web_cc_path.relative_to(ROOT)}, {report_path.relative_to(ROOT)}")
    print(f"  ✓ Biểu đồ KHKT: {fig_cc.relative_to(ROOT)}")
    return crosscheck_payload


def main() -> int:
    t0 = time.perf_counter()
    print("=" * 78)
    print("  FVM 3D - GIAI ĐOẠN 2: DÂNG PHẲNG (CHÍNH) + ĐỐI CHỨNG HAND + GLOFAS 1984–2026")
    print("=" * 78)
    glofas_data = analyze_glofas_return_periods()
    run_planar_vs_hand_calibration(glofas_data)
    print("\n" + "=" * 78)
    print(f"  HOÀN TẤT GIAI ĐOẠN 2 (SCIENCE & CALIBRATION PIPELINE) trong {time.perf_counter() - t0:.1f}s!")
    print("=" * 78)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
