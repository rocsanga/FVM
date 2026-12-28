#!/usr/bin/env python3
"""
du_lieu_api/fetch_sentinel1_v1_extra_events.py
=============================================================================
FVM-AI v1.0 — Giai đoạn 2: Mở rộng bộ nhãn Sentinel-1 RTC 10 m lên 10 sự kiện
& Bổ sung ảnh ĐỈNH LŨ KH-2025-11 (2025-11-20 & 2025-11-28 ghép cùng 2025-11-16).

Đầu ra:
  - data/processed/sentinel1_multi_event_v1_90m.npz (10 sự kiện + đỉnh 2025 đầy đủ)
  - du_lieu_api/15_sentinel1_rtc_10m/sentinel1_rtc_v1_catalog.json
=============================================================================
"""

from __future__ import annotations

import datetime as dt
import json
import sys
import time
from pathlib import Path
from typing import Any

import numpy as np

# Tái sử dụng đúng hàm tải & phát hiện ngập chuẩn đã kiểm chứng từ fetch_sentinel1_rtc_10m.py
sys.path.insert(0, str(Path(__file__).resolve().parent))
import fetch_sentinel1_rtc_10m as s1  # noqa: E402

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)

ROOT = Path(__file__).resolve().parent.parent
PROC_DIR = ROOT / "data" / "processed"
S1_DIR = ROOT / "du_lieu_api" / "15_sentinel1_rtc_10m"

EXTRA_SCENES: list[dict[str, Any]] = [
    # Bổ sung ảnh đúng đỉnh & hậu đỉnh đợt lũ lịch sử 11/2025 (bổ sung cho 2025-11-16)
    {
        "scene_key": "KH_2025_11_PEAK20",
        "event_id": "KH-2025-11",
        "flood_date": "2025-11-20",
        "rel_orbit": 120,
        "dry_window": ("2025-07-15", "2025-10-15"),
    },
    {
        "scene_key": "KH_2025_11_POST28",
        "event_id": "KH-2025-11",
        "flood_date": "2025-11-28",
        "rel_orbit": 55,
        "dry_window": ("2025-07-15", "2025-10-15"),
    },
    # Mở rộng thêm 2 trận lũ lịch sử mới (2019 Bão Nakri & 2023 Mưa lũ giữa tháng 11)
    {
        "scene_key": "KH_2019_11_NAKRI",
        "event_id": "KH-2019-11-NAKRI",
        "flood_date": "2019-11-12",
        "rel_orbit": 55,
        "dry_window": ("2019-08-01", "2019-10-15"),
    },
    {
        "scene_key": "KH_2023_11",
        "event_id": "KH-2023-11",
        "flood_date": "2023-11-15",
        "rel_orbit": 55,
        "dry_window": ("2023-08-01", "2023-10-15"),
    },
]


def process_scene(ref: dict[str, Any], cfg: dict[str, Any]) -> tuple[np.ndarray, dict[str, Any]]:
    bounds = ref["bounds"]
    bbox = [bounds["west"], bounds["south"], bounds["east"], bounds["north"]]
    dst_bounds = (bounds["west"], bounds["south"], bounds["east"], bounds["north"])
    shape = (ref["rows"], ref["cols"])
    tf = ref["transform"]
    land_valid = ref["kh_mask"] & (ref["seed_type"] == 0) & (~ref["jrc_perm"])

    f_date = cfg["flood_date"]
    orb = cfg["rel_orbit"]
    print(f"  -> Đang tải {cfg['scene_key']} ({f_date}, orbit={orb})...", flush=True)

    f_items = s1.stac_search(bbox, f_date, f_date, rel_orbit=orb, limit=25)
    if not f_items:
        print(f"     [WARN] Không tìm thấy scene STAC cho {f_date} orbit={orb}")
        return np.zeros(shape, dtype=bool), {"scene_key": cfg["scene_key"], "found": False}

    dry_all = s1.stac_search(bbox, cfg["dry_window"][0], cfg["dry_window"][1], rel_orbit=orb, limit=50)
    dry_picked = s1.pick_best_dry_dates(dry_all, max_dates=2)
    if not dry_picked:
        print(f"     [WARN] Không tìm thấy nền khô cho {cfg['scene_key']}")
        return np.zeros(shape, dtype=bool), {"scene_key": cfg["scene_key"], "found": False}

    vv_f = s1.linear_to_db_filtered(s1.mosaic_date_items(f_items, "vv", shape, tf, dst_bounds, use_overview_level=2), 3)
    vh_f = s1.linear_to_db_filtered(s1.mosaic_date_items(f_items, "vh", shape, tf, dst_bounds, use_overview_level=2), 3)

    vv_dry_list, vh_dry_list = [], []
    dry_dates = []
    for dd, d_items in dry_picked:
        dry_dates.append(dd)
        vv_dry_list.append(s1.linear_to_db_filtered(s1.mosaic_date_items(d_items, "vv", shape, tf, dst_bounds, use_overview_level=2), 3))
        vh_dry_list.append(s1.linear_to_db_filtered(s1.mosaic_date_items(d_items, "vh", shape, tf, dst_bounds, use_overview_level=2), 3))

    vv_d = np.nanmedian(np.stack(vv_dry_list, axis=0), axis=0).astype(np.float32)
    vh_d = np.nanmedian(np.stack(vh_dry_list, axis=0), axis=0).astype(np.float32)

    mask, _, _ = s1.detect_flood_mask(
        vv_f, vv_d, vh_f, vh_d,
        land_valid=land_valid,
        slope_deg=ref["slope_deg"],
        dem_m=ref["dem_m"],
        hand_m=ref["hand_m"],
    )
    cells = int(np.sum(mask))
    area_km2 = round(cells * (ref["cell_m"] ** 2) / 1e6, 2)
    cov_pct = round(float(np.sum(np.isfinite(vv_f) & land_valid)) / max(1, int(np.sum(land_valid))) * 100.0, 2)
    print(f"     ✓ {cfg['scene_key']}: phủ {cov_pct}% | {cells:,} ô 90m = {area_km2} km²")
    return mask, {
        "scene_key": cfg["scene_key"],
        "event_id": cfg["event_id"],
        "flood_date": f_date,
        "relative_orbit": orb,
        "dry_dates": dry_dates,
        "province_coverage_pct": cov_pct,
        "flooded_cells_90m": cells,
        "flooded_area_km2": area_km2,
        "found": True,
    }


def main() -> int:
    t0 = time.perf_counter()
    out_npz = PROC_DIR / "sentinel1_multi_event_v1_90m.npz"
    if out_npz.exists() and out_npz.stat().st_size > 5_000_000:
        print(f"[SKIP] Đã có {out_npz.name} ({out_npz.stat().st_size/1e6:.2f} MB)")
        return 0

    print("=" * 80)
    print("  FVM-AI v1.0: MỞ RỘNG BỘ NHÃN SENTINEL-1 RTC 10M (10 TRẬN + ĐỈNH 2025-11-20)")
    print("=" * 80)
    ref = s1.load_reference_grid()
    base_npz = np.load(PROC_DIR / "sentinel1_multi_event_90m.npz")

    arrays: dict[str, np.ndarray] = {k: base_npz[k] for k in base_npz.files}
    meta_records: list[dict[str, Any]] = []

    mask_2025_full = arrays["mask_KH_2025_11"].astype(bool).copy()
    for cfg in EXTRA_SCENES:
        m, info = process_scene(ref, cfg)
        meta_records.append(info)
        if not info.get("found"):
            continue
        if cfg["event_id"] == "KH-2025-11":
            arrays[f"mask_{cfg['scene_key']}"] = m.astype(np.uint8)
            mask_2025_full |= m
        else:
            arrays[f"mask_{cfg['scene_key']}"] = m.astype(np.uint8)

    # Cập nhật mask tổng hợp đầy đủ cho KH-2025-11 (16/11 + 20/11 + 28/11)
    arrays["mask_KH_2025_11_full"] = mask_2025_full.astype(np.uint8)

    # Tính lại union (10 trận) & recurrent (>= 2 trận)
    event_keys = [
        "mask_KH_2016_12",
        "mask_KH_2017_11_DAMREY",
        "mask_KH_2018_11_TORAJI",
        "mask_KH_2019_11_NAKRI",
        "mask_KH_2020_11",
        "mask_KH_2021_11",
        "mask_KH_2022_12",
        "mask_KH_2023_11",
        "mask_KH_2024_11",
        "mask_KH_2025_11_full",
    ]
    count_grid = np.zeros((ref["rows"], ref["cols"]), dtype=np.uint8)
    for ek in event_keys:
        if ek in arrays:
            count_grid += (arrays[ek] > 0).astype(np.uint8)

    arrays["flood_frequency_v1"] = count_grid
    arrays["any_flood_mask_v1"] = (count_grid >= 1).astype(np.uint8)
    arrays["recurrent_flood_mask_v1"] = (count_grid >= 2).astype(np.uint8)

    # Hợp nhất 9 trận trước 2025 (2016–2024) cho Cross-Event test độc lập lên KH-2025-11 đầy đủ!
    pre25 = np.zeros((ref["rows"], ref["cols"]), dtype=bool)
    for ek in event_keys:
        if ek != "mask_KH_2025_11_full" and ek in arrays:
            pre25 |= arrays[ek] > 0
    arrays["pre2025_union_v1"] = pre25.astype(np.uint8)

    np.savez_compressed(out_npz, **arrays)

    cell_km2 = (ref["cell_m"] ** 2) / 1e6
    summary = {
        "generated_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
        "total_events": sum(1 for ek in event_keys if ek in arrays),
        "any_flood_cells_v1": int(np.sum(count_grid >= 1)),
        "any_flood_km2_v1": round(int(np.sum(count_grid >= 1)) * cell_km2, 2),
        "recurrent_ge2_km2_v1": round(int(np.sum(count_grid >= 2)) * cell_km2, 2),
        "kh_2025_11_full_cells": int(np.sum(mask_2025_full)),
        "kh_2025_11_full_km2": round(int(np.sum(mask_2025_full)) * cell_km2, 2),
        "extra_scenes": meta_records,
    }
    (S1_DIR / "sentinel1_rtc_v1_catalog.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n  ✓ Lưu {out_npz.name} ({out_npz.stat().st_size/1e6:.2f} MB) trong {time.perf_counter()-t0:.1f}s")
    print(f"  ✓ Tổng 10 trận S1 RTC: {summary['any_flood_km2_v1']} km² | KH-2025-11 đầy đủ: {summary['kh_2025_11_full_km2']} km² ({summary['kh_2025_11_full_cells']:,} ô)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
