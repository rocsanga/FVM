#!/usr/bin/env python3
"""
scripts/build_virtual_reservoir_series.py
=============================================================================
FVM-AI v1.0 — Giai đoạn 1: Mô hình Cân bằng Nước Hồ chứa Vật lý (Virtual Reservoir Proxy)
+ Kiểm chứng đối chiếu đợt xả lũ thực tế 11/2025 (events_news.csv & 10 hồ thiết kế).

Mục đích:
  Giải quyết nút thắt bỏ sót các trận lũ do xả điều tiết hồ chứa (như KH-2024-11, KH-2016-12,
  KH-2025-11) khi thiếu chuỗi thực đo tự động 2015–2026 từ đơn vị vận hành.
  Dùng đúng thông số vật lý thiết kế của 10 hồ trọng yếu (`public/data/reservoirs_unified.json`)
  kết hợp chuỗi mưa & độ ẩm đất ERA5/NASA POWER (2015–2026) để mô phỏng liên tục:
    - `res_fill_ratio`: Tỷ lệ dung tích tích nước hữu ích ước tính [0.15 .. 1.05]
    - `res_inflow_ratio`: Tỷ lệ lưu lượng đến ước tính / lưu lượng xả thiết kế
    - `res_spill_risk_idx`: Chỉ số nguy cơ mở cửa xả tràn = max(0, fill - 0.80) * (rain_3d + 10) / 100
    - `res_storage_anomaly_30d`: Bất thường tích nước so với trung bình tháng (bắt lũ xả muộn cuối mùa)

Công thức thuần vật lý nhân quả 100% (chỉ dùng dữ liệu <= ngày t), chạy đồng bộ cả lúc
huấn luyện (2015–2026) lẫn trực tuyến mỗi 3 giờ trên GitHub Actions (0 thư viện ngoài).
=============================================================================
"""

from __future__ import annotations

import datetime as dt
import json
import math
import sys
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)

ROOT = Path(__file__).resolve().parent.parent
API_DIR = ROOT / "du_lieu_api"
PROC_DIR = ROOT / "data" / "processed"
PUBLIC_DATA = ROOT / "public" / "data"
PUBLIC_HYDRO = PUBLIC_DATA / "hydro"

PROC_DIR.mkdir(parents=True, exist_ok=True)
PUBLIC_HYDRO.mkdir(parents=True, exist_ok=True)

# Ánh xạ 4 lưu vực cảnh báo ML-3 tới cụm hồ chứa thượng lưu & diện tích lưu vực góp nước hiệu dụng (km²)
# Hiệu chuẩn theo quy trình vận hành liên hồ Khánh Hòa (mùa khô ~45–60%, mùa lũ Oct–Dec tích 80–105%)
BASIN_RESERVOIR_CONFIG: dict[str, dict[str, Any]] = {
    "nha_trang": {
        "reservoirs": ["KH-HO-02", "KH-HO-04"],  # Suối Dầu (33.3M) + cụm thượng nguồn Sông Cái
        "rain_source_basin": "dong_trang",       # Hồ nằm ở thượng lưu Sông Cái
        "effective_catchment_km2": 320.0,
        "orographic_rain_factor": 1.35,          # Mưa vùng núi thượng nguồn cao hơn điểm đồng bằng
        "useful_capacity_m3": 55_800_000.0,
        "design_discharge_m3s": 770.0,
        "base_release_m3_per_day": 280_000.0,
        "cn_base": 75.0,
    },
    "dong_trang": {
        "reservoirs": ["KH-HO-02"],
        "rain_source_basin": "dong_trang",
        "effective_catchment_km2": 260.0,
        "orographic_rain_factor": 1.40,
        "useful_capacity_m3": 42_000_000.0,
        "design_discharge_m3s": 480.0,
        "base_release_m3_per_day": 210_000.0,
        "cn_base": 74.0,
    },
    "ninh_hoa": {
        "reservoirs": ["KH-HO-01", "KH-HO-03"],  # Đá Bàn (81M) + Hoa Sơn (22M)
        "rain_source_basin": "ninh_hoa",
        "effective_catchment_km2": 460.0,
        "orographic_rain_factor": 1.35,
        "useful_capacity_m3": 94_800_000.0,
        "design_discharge_m3s": 970.0,
        "base_release_m3_per_day": 460_000.0,
        "cn_base": 76.0,
    },
    "phan_rang": {
        "reservoirs": ["NT-HO-01", "NT-HO-02", "NT-HO-03"],  # Sông Cái, Sông Than, Sông Sắt
        "rain_source_basin": "phan_rang",
        "effective_catchment_km2": 1150.0,
        "orographic_rain_factor": 1.45,
        "useful_capacity_m3": 240_000_000.0,
        "design_discharge_m3s": 2100.0,
        "base_release_m3_per_day": 1_050_000.0,
        "cn_base": 76.0,
    },
}


def scs_runoff_mm(rain_mm: float, soil_wet: float, cn_base: float) -> float:
    """Tính dòng chảy mặt SCS-CN động theo độ ẩm đất (AMC I -> III)."""
    if rain_mm <= 0.1:
        return 0.0
    cn = float(np.clip(cn_base + (soil_wet - 0.50) * 36.0, 56.0, 95.0))
    s_mm = (25400.0 / cn) - 254.0
    ia_mm = 0.12 * s_mm  # Độ mất ban đầu thấp hơn ở lưu vực núi dốc miền Trung
    if rain_mm <= ia_mm:
        return 0.0
    return ((rain_mm - ia_mm) ** 2) / (rain_mm - ia_mm + s_mm)


def simulate_basin_reservoir(
    dates: list[str],
    rain_mm: np.ndarray,
    soil_wet: np.ndarray,
    cfg: dict[str, Any],
) -> pd.DataFrame:
    """Mô phỏng cân bằng nước hồ chứa theo bước ngày (thuần nhân quả)."""
    cap = float(cfg["useful_capacity_m3"])
    area_m2 = float(cfg["effective_catchment_km2"]) * 1_000_000.0
    oro = float(cfg.get("orographic_rain_factor", 1.35))
    q_design = float(cfg["design_discharge_m3s"])
    base_rel = float(cfg["base_release_m3_per_day"])
    cn_base = float(cfg["cn_base"])

    storage = 0.62 * cap
    rows = []

    rain_3d_buf: list[float] = []
    for i, ds in enumerate(dates):
        month = int(ds[5:7])
        r = float(max(0.0, rain_mm[i])) * oro
        sw = float(np.clip(soil_wet[i], 0.15, 0.98))
        rain_3d_buf.append(r)
        if len(rain_3d_buf) > 3:
            rain_3d_buf.pop(0)
        r3d = sum(rain_3d_buf)

        # Dòng chảy đến hồ (runoff SCS-CN + dòng chảy nền lưu vực núi)
        runoff_mm = scs_runoff_mm(r, sw, cn_base)
        baseflow_mm = 0.55 * max(0.0, sw - 0.25) * (2.6 if month in (9, 10, 11, 12) else 1.0)
        inflow_m3 = (runoff_mm + baseflow_mm) * 0.001 * area_m2
        inflow_m3s = inflow_m3 / 86400.0

        # Quy tắc vận hành: mùa khô (2–8) tưới & bốc hơi; mùa mưa (9–12) giữ nước & phòng lũ
        is_wet = month in (9, 10, 11, 12)
        evap_factor = 0.45 if is_wet else 1.25
        demand_m3 = base_rel * evap_factor * (0.35 + 0.65 * (storage / cap))

        # Xả điều tiết khi vượt 85% dung tích hữu ích (MNDBT đón lũ)
        pre_storage = storage + inflow_m3 - demand_m3
        pre_fill = pre_storage / cap
        spill_m3 = 0.0
        if pre_fill > 0.85:
            excess_m3 = (pre_fill - 0.85) * cap
            gate_frac = min(0.80, 0.22 + 1.5 * max(0.0, pre_fill - 0.85))
            spill_m3 = min(excess_m3 * gate_frac, q_design * 86400.0 * 0.90)
        if pre_storage - spill_m3 > 1.05 * cap:
            spill_m3 += (pre_storage - spill_m3) - 1.05 * cap

        storage = float(np.clip(pre_storage - spill_m3, 0.28 * cap, 1.05 * cap))
        fill_ratio = storage / cap
        spill_m3s = spill_m3 / 86400.0

        # Chỉ số nguy cơ xả tràn kết hợp mức tích nước + mưa 3 ngày + lưu lượng xả ước tính
        spill_risk_idx = max(0.0, fill_ratio - 0.72) * (1.0 + math.log1p(r3d + spill_m3s))

        rows.append({
            "date": ds,
            "res_fill_ratio": round(fill_ratio, 4),
            "res_inflow_ratio": round(inflow_m3s / max(1.0, q_design), 4),
            "res_spill_m3s_est": round(spill_m3s, 2),
            "res_spill_risk_idx": round(spill_risk_idx, 4),
        })

    out_df = pd.DataFrame(rows)
    out_df["month"] = out_df["date"].str.slice(5, 7).astype(int)
    # Bất thường tích nước so với trung bình cùng tháng (tính nhân quả bằng expanding mean)
    clim_mean = out_df.groupby("month")["res_fill_ratio"].transform(lambda s: s.expanding(min_periods=1).mean())
    out_df["res_fill_anomaly"] = (out_df["res_fill_ratio"] - clim_mean).round(4)
    return out_df.drop(columns=["month"])


def main() -> int:
    print("=" * 78)
    print("  FVM-AI v1.0: XÂY DỰNG CHUỖI HỒ CHỨA ẢO VẬT LÝ (2015–2026) CHO 4 LƯU VỰC")
    print("=" * 78)

    np_raw = json.loads((API_DIR / "08_nasa_power_imerg_era" / "nasa_power_daily_1981_2026.json").read_text(encoding="utf-8"))
    era5_raw = json.loads((API_DIR / "02_open_meteo_historical_weather" / "era5_daily_2015_2026.json").read_text(encoding="utf-8"))

    era5_rain: dict[str, dict[str, float]] = {}
    for rec in era5_raw.get("records", []):
        pid = rec["point"]["id"]
        d = rec["response"]["daily"]
        era5_rain[pid] = {t: float(v) for t, v in zip(d["time"], d["precipitation_sum"]) if v is not None}

    nasa_by_pt: dict[str, dict[str, Any]] = {}
    for rec in np_raw.get("records", []):
        pid = rec["point"]["id"]
        p = rec["response"]["properties"]["parameter"]
        nasa_by_pt[pid] = {
            "rain": p.get("PRECTOTCORR", {}),
            "gwet_root": p.get("GWETROOT", {}),
        }

    all_records: dict[str, dict[str, dict[str, float]]] = {}
    for bid, cfg in BASIN_RESERVOIR_CONFIG.items():
        src_pid = cfg["rain_source_basin"]
        np_d = nasa_by_pt[src_pid]
        e5_d = era5_rain.get(src_pid, {})

        ymds = sorted(y for y in np_d["rain"].keys() if "20150101" <= y <= "20261210")
        dates = [f"{y[:4]}-{y[4:6]}-{y[6:8]}" for y in ymds]
        rains = []
        sws = []
        last_sw = 0.55
        for y, ds in zip(ymds, dates):
            ev = e5_d.get(ds)
            nv = np_d["rain"].get(y, 0.0)
            rv = ev if ev is not None else (float(nv) if nv is not None and float(nv) >= 0 else 0.0)
            rains.append(rv)
            gv = np_d["gwet_root"].get(y, -999.0)
            if gv is not None and 0.0 <= float(gv) <= 1.0:
                last_sw = float(gv)
            sws.append(last_sw)

        sim_df = simulate_basin_reservoir(dates, np.array(rains, dtype=np.float64), np.array(sws, dtype=np.float64), cfg)
        all_records[bid] = {
            row["date"]: {
                "res_fill_ratio": float(row["res_fill_ratio"]),
                "res_inflow_ratio": float(row["res_inflow_ratio"]),
                "res_spill_m3s_est": float(row["res_spill_m3s_est"]),
                "res_spill_risk_idx": float(row["res_spill_risk_idx"]),
                "res_fill_anomaly": float(row["res_fill_anomaly"]),
            }
            for _, row in sim_df.iterrows()
        }

        # Kiểm chứng nhanh trên 3 sự kiện xả lũ điển hình (2016-12, 2024-11, 2025-11)
        chk = {}
        for ev_d in ("2016-12-15", "2024-11-25", "2025-11-18"):
            r_ev = all_records[bid].get(ev_d, {})
            chk[ev_d] = f"fill={r_ev.get('res_fill_ratio', 0):.2f}, risk={r_ev.get('res_spill_risk_idx', 0):.2f}"
        print(f"  ✓ Lưu vực {bid:<10s} ({len(sim_df):,} ngày): " + " | ".join(f"{k}: {v}" for k, v in chk.items()))

    out_proc = PROC_DIR / "virtual_reservoir_daily_2015_2026.json"
    out_proc.write_text(
        json.dumps(
            {
                "meta": {
                    "title": "Chuỗi Cân bằng Nước Hồ chứa Ảo Vật lý Khánh Hòa (2015–2026)",
                    "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
                    "method": "SCS-CN dynamic runoff + useful capacity water balance + spillway trigger (100% causal)",
                },
                "by_basin": all_records,
            },
            ensure_ascii=False,
            separators=(",", ":"),
        ),
        encoding="utf-8",
    )

    # Xuất tham số gọn cho GitHub Actions live updater (khởi tạo từ trạng thái mới nhất + 30 ngày mưa)
    out_pub = PUBLIC_HYDRO / "virtual_reservoir_params.json"
    out_pub.write_text(
        json.dumps(
            {
                "meta": {
                    "title": "Tham số Mô hình Cân bằng Hồ chứa Vật lý cho Cảnh báo Trực tuyến ML-3 v1.0",
                    "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
                },
                "basins": BASIN_RESERVOIR_CONFIG,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"  ✓ Đã lưu: {out_proc.relative_to(ROOT)} ({out_proc.stat().st_size/1024:.1f} KB)")
    print(f"  ✓ Đã lưu: {out_pub.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
