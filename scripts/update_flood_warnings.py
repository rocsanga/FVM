#!/usr/bin/env python3
"""
FVM 3D - GIAI ĐOẠN 4: Pipeline Tự động hóa Đánh giá & Cập nhật Trạng thái Lũ 24/7 (Miễn phí)
Chạy định kỳ mỗi 3 giờ trên GitHub Actions (hoặc chạy cục bộ bằng Python 3, 0 thư viện ngoài).

Quy trình:
  1. Gọi theo lô 3 API Open-Meteo (Forecast, Flood GloFAS p25–p75, Marine sea_level_height_msl)
  2. Tính 16 đặc trưng thủy văn – khí tượng & suy luận mô hình nhẹ ML-3 (Logistic + Isotonic)
  3. Chuẩn hóa 4 mức trạng thái (0 Bình thường -> 1 Theo dõi -> 2 Nguy cơ -> 3 Nguy hiểm)
     gắn trực tiếp với mực nước Dâng phẳng (Chính) + chỉ số đồng thuận HAND
  4. Áp dụng chống nhấp nháy (Hysteresis): chỉ hạ mức khi điều kiện tốt duy trì >= 2 chu kỳ (6 giờ)
  5. Ghi `public/data/warnings.json` và nối lịch sử vào `public/data/warnings_history.json`
  6. Nếu API lỗi/mất mạng -> giữ nguyên kết quả lần gần nhất và đánh dấu `is_stale: true`

Lưu ý: Không gửi thông báo Telegram / Push theo cấu hình tinh gọn của dự án.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", line_buffering=True)

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DATA = ROOT / "public" / "data"
PUBLIC_HYDRO = PUBLIC_DATA / "hydro"
PUBLIC_ML = PUBLIC_DATA / "ml"

WARNINGS_PATH = PUBLIC_DATA / "warnings.json"
HISTORY_PATH = PUBLIC_DATA / "warnings_history.json"
USER_AGENT = "FVM-KhanhHoa-Flood3D-AutoUpdater/1.0"

DISCLAIMER_VI = (
    "Đây là mô hình học tập / nghiên cứu thử nghiệm từ dữ liệu mở miễn phí, "
    "KHÔNG thay thế bản tin cảnh báo chính thức của Đài KTTV & Ban Chỉ huy PCTT-TKCN tỉnh Khánh Hòa."
)

BASINS = [
    {
        "id": "nha_trang",
        "name": "Hạ lưu Sông Cái Nha Trang (Nha Trang – Vĩnh Phương – Diên Khánh)",
        "lat": 12.2400,
        "lon": 109.1900,
        "glofas_id": "song_cai_ha_luu",
        "glofas_lat": 12.275,
        "glofas_lon": 109.125,
        "marine_lat": 12.240,
        "marine_lon": 109.220,
        "wc_basin_id": "basin_cai_nt",
    },
    {
        "id": "dong_trang",
        "name": "Thượng lưu Sông Cái (Đồng Trăng – Khánh Vĩnh)",
        "lat": 12.2533,
        "lon": 108.8167,
        "glofas_id": "song_cai_dong_trang",
        "glofas_lat": 12.275,
        "glofas_lon": 108.825,
        "marine_lat": 12.240,
        "marine_lon": 109.220,
        "wc_basin_id": "basin_cai_nt",
    },
    {
        "id": "ninh_hoa",
        "name": "Lưu vực Sông Dinh Ninh Hòa – Đầm Nha Phu",
        "lat": 12.4883,
        "lon": 109.1167,
        "glofas_id": "song_dinh_ninh_hoa",
        "glofas_lat": 12.475,
        "glofas_lon": 109.125,
        "marine_lat": 12.500,
        "marine_lon": 109.250,
        "wc_basin_id": "basin_dinh_nh",
    },
    {
        "id": "phan_rang",
        "name": "Lưu vực Sông Cái Phan Rang – Đầm Nại",
        "lat": 11.5767,
        "lon": 108.9750,
        "glofas_id": "song_cai_phan_rang",
        "glofas_lat": 11.625,
        "glofas_lon": 108.875,
        "marine_lat": 11.550,
        "marine_lon": 109.050,
        "wc_basin_id": "basin_cai_pr",
    },
]

LEVEL_META = {
    0: {
        "label": "Bình thường",
        "color": "#10b981",
        "planar_scenario_id": "NONE",
        "planar_wse_m": 0.0,
        "hand_agreement_pct": 100.0,
        "advice_vi": "Điều kiện thủy văn ổn định; tiếp tục theo dõi bản tin dự báo định kỳ.",
    },
    1: {
        "label": "Theo dõi",
        "color": "#eab308",
        "planar_scenario_id": "RP2",
        "planar_wse_m": 3.0,
        "hand_agreement_pct": 31.0,
        "advice_vi": "Mưa tăng hoặc đất đã ẩm; rà soát rãnh thoát nước, theo dõi vùng trũng thấp ven sông.",
    },
    2: {
        "label": "Nguy cơ",
        "color": "#f97316",
        "planar_scenario_id": "RP5",
        "planar_wse_m": 4.3,
        "hand_agreement_pct": 41.3,
        "advice_vi": "Nguy cơ ngập vùng trũng hạ lưu & chia cắt giao thông cục bộ; kê cao tài sản và cập nhật tin chính thống.",
    },
    3: {
        "label": "Nguy hiểm",
        "color": "#ef4444",
        "planar_scenario_id": "RP20",
        "planar_wse_m": 5.3,
        "hand_agreement_pct": 47.6,
        "advice_vi": "Nguy cơ lũ lớn diện rộng; tuân thủ tuyệt đối hướng dẫn sơ tán của chính quyền địa phương và BCH PCTT.",
    },
}


def http_get_json(url: str, timeout: int = 25) -> Any:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def piecewise_linear_isotonic(x: float, xs: list[float], ys: list[float]) -> float:
    if not xs or not ys:
        return max(0.0, min(1.0, x))
    if x <= xs[0]:
        return float(ys[0])
    if x >= xs[-1]:
        return float(ys[-1])
    for i in range(len(xs) - 1):
        if xs[i] <= x <= xs[i + 1]:
            span = xs[i + 1] - xs[i]
            if span <= 1e-12:
                return float(ys[i])
            t = (x - xs[i]) / span
            return float(ys[i] + t * (ys[i + 1] - ys[i]))
    return float(ys[-1])


def predict_ml3_probability(features: dict[str, float], model_cfg: dict[str, Any]) -> float:
    cols = model_cfg["meta"]["features"]
    means = model_cfg["scaler_mean"]
    scales = model_cfg["scaler_scale"]
    coefs = model_cfg["logistic_coef"]
    intercept = float(model_cfg["logistic_intercept"])

    z_dot = intercept
    for idx, col in enumerate(cols):
        val = float(features.get(col, 0.0))
        sc = scales[idx] if abs(scales[idx]) > 1e-9 else 1.0
        z_dot += ((val - means[idx]) / sc) * coefs[idx]

    z_dot = max(-35.0, min(35.0, z_dot))
    raw_prob = 1.0 / (1.0 + math.exp(-z_dot))
    cal_prob = piecewise_linear_isotonic(
        raw_prob,
        model_cfg.get("isotonic_x_thresholds", []),
        model_cfg.get("isotonic_y_thresholds", []),
    )
    return max(0.0, min(1.0, cal_prob))


def map_probability_to_raw_level(prob: float, q_ratio_rp5: float, rain_24h: float, thresholds: dict[str, float]) -> int:
    # Kết hợp xác suất hiệu chỉnh ML-3 với rào chắn vật lý GloFAS/mưa cực đoan để tránh bỏ sót
    if prob >= thresholds.get("level_3_danger", 0.65) or q_ratio_rp5 >= 1.0 or rain_24h >= 150.0:
        return 3
    if prob >= thresholds.get("level_2_risk", 0.40) or q_ratio_rp5 >= 0.75 or rain_24h >= 90.0:
        return 2
    if prob >= thresholds.get("level_1_watch", 0.20) or q_ratio_rp5 >= 0.45 or rain_24h >= 45.0:
        return 1
    return 0


def apply_hysteresis(
    prev_level: int,
    prev_lower_streak: int,
    raw_level: int,
    min_downgrade_cycles: int = 2,
) -> tuple[int, int, str]:
    """
    Chống nhấp nháy (Hysteresis):
      - Tăng mức: áp dụng NGAY LẬP TỨC (ưu tiên không chậm trễ an toàn).
      - Giữ nguyên: reset bộ đếm hạ mức về 0.
      - Hạ mức: chỉ hạ 1 bậc hoặc về raw_level khi điều kiện tốt duy trì liên tục >= 2 chu kỳ (6 giờ).
    """
    if raw_level > prev_level:
        return raw_level, 0, "upgraded_immediately"
    if raw_level == prev_level:
        return prev_level, 0, "steady"
    next_streak = prev_lower_streak + 1
    if next_streak >= min_downgrade_cycles:
        return raw_level, 0, f"downgraded_after_{next_streak}_cycles"
    return prev_level, next_streak, f"held_by_hysteresis_cycle_{next_streak}_of_{min_downgrade_cycles}"


def run_hysteresis_self_test() -> None:
    print("Đang chạy kiểm thử tự động logic Hysteresis & ML-3...")
    # 1. Tăng ngay lập tức từ 0 -> 2
    lvl, streak, note = apply_hysteresis(0, 0, 2)
    assert (lvl, streak) == (2, 0), f"Upgrade failed: {(lvl, streak, note)}"
    # 2. Tụt lần 1 (raw=0) -> GIỮ NGUYÊN mức 2, streak=1
    lvl, streak, note = apply_hysteresis(lvl, streak, 0)
    assert (lvl, streak) == (2, 1), f"Hold cycle 1 failed: {(lvl, streak, note)}"
    # 3. Tụt lần 2 liên tiếp (raw=0) -> HẠ về 0, streak=0
    lvl, streak, note = apply_hysteresis(lvl, streak, 0)
    assert (lvl, streak) == (0, 0), f"Downgrade cycle 2 failed: {(lvl, streak, note)}"
    # 4. Kiểm tra ML-3 suy luận hợp lệ trong [0, 1]
    model_cfg = json.loads((PUBLIC_ML / "ml3_lightweight_model.json").read_text(encoding="utf-8"))
    p_dry = predict_ml3_probability({"rain_next_24h": 0, "q_ratio_rp5": 0.02, "soil_wet_top": 0.35}, model_cfg)
    p_flood = predict_ml3_probability(
        {
            "rain_next_24h": 140,
            "rain_next_48h": 240,
            "rain_next_72h": 300,
            "rain_past_3d": 120,
            "rain_past_7d": 220,
            "soil_wet_top": 0.88,
            "soil_wet_root": 0.85,
            "q_ratio_rp2": 1.4,
            "q_ratio_rp5": 1.1,
        },
        model_cfg,
    )
    assert 0.0 <= p_dry <= 1.0 and 0.0 <= p_flood <= 1.0 and p_flood >= p_dry
    print(f"  ✓ Hysteresis PASSED | ML-3 dry={p_dry:.3f}, flood={p_flood:.3f}")


def mark_existing_stale(reason: str) -> int:
    """Fallback an toàn khi API lỗi/mất mạng: giữ nguyên kết quả lần trước kèm nhãn dữ liệu cũ."""
    now_utc = dt.datetime.now(dt.timezone.utc).isoformat()
    if WARNINGS_PATH.exists():
        data = json.loads(WARNINGS_PATH.read_text(encoding="utf-8"))
        data["is_stale"] = True
        data["stale_reason"] = reason
        data["last_attempt_utc"] = now_utc
        WARNINGS_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"⚠ API lỗi ({reason}) -> Đã kích hoạt fallback giữ dữ liệu cũ lúc {data.get('updated_at_vn')}.")
        return 0
    print(f"✗ Không có dữ liệu cũ để fallback: {reason}", file=sys.stderr)
    return 1


def main() -> int:
    parser = argparse.ArgumentParser(description="Cập nhật định kỳ 3 giờ trạng thái cảnh báo lũ ML-3 (không dùng Telegram)")
    parser.add_argument("--test-hysteresis", action="store_true", help="Chạy kiểm thử logic chống nhấp nháy & ML-3")
    parser.add_argument("--simulate-offline", action="store_true", help="Kiểm thử nhánh fallback giữ dữ liệu cũ")
    args = parser.parse_args()

    if args.test_hysteresis:
        run_hysteresis_self_test()
        return 0
    if args.simulate_offline:
        return mark_existing_stale("Simulated offline check")

    model_cfg = json.loads((PUBLIC_ML / "ml3_lightweight_model.json").read_text(encoding="utf-8"))
    glofas_rp_cfg = json.loads((PUBLIC_HYDRO / "glofas_return_periods.json").read_text(encoding="utf-8"))
    wc_cfg = json.loads((PUBLIC_HYDRO / "worldcover_basin_stats.json").read_text(encoding="utf-8"))
    cc_cfg = json.loads((PUBLIC_HYDRO / "planar_vs_hand_crosscheck.json").read_text(encoding="utf-8"))

    rp_by_river = {r["id"]: r["return_periods_gumbel_m3s"] for r in glofas_rp_cfg.get("rivers", [])}
    wc_by_basin = {b["id"]: b for b in wc_cfg.get("subbasins", [])}
    sc_by_id = {s["id"]: s for s in cc_cfg.get("standardized_scenarios", [])}

    prev_state_by_basin: dict[str, dict[str, Any]] = {}
    if WARNINGS_PATH.exists():
        try:
            old = json.loads(WARNINGS_PATH.read_text(encoding="utf-8"))
            for b in old.get("basins", []):
                prev_state_by_basin[b["id"]] = b
        except Exception:
            pass

    # Gọi theo lô 3 API Open-Meteo (tổng cộng chỉ 3 HTTP requests)
    try:
        lats_w = ",".join(str(b["lat"]) for b in BASINS)
        lons_w = ",".join(str(b["lon"]) for b in BASINS)
        url_fc = (
            "https://api.open-meteo.com/v1/forecast?"
            + urllib.parse.urlencode(
                {
                    "latitude": lats_w,
                    "longitude": lons_w,
                    "daily": "precipitation_sum",
                    "hourly": "soil_moisture_0_to_1cm,soil_moisture_3_to_9cm",
                    "past_days": 30,
                    "forecast_days": 4,
                    "timezone": "Asia/Ho_Chi_Minh",
                }
            )
        )
        fc_items = http_get_json(url_fc)
        if not isinstance(fc_items, list):
            fc_items = [fc_items]

        lats_g = ",".join(str(b["glofas_lat"]) for b in BASINS)
        lons_g = ",".join(str(b["glofas_lon"]) for b in BASINS)
        url_fl = (
            "https://flood-api.open-meteo.com/v1/flood?"
            + urllib.parse.urlencode(
                {
                    "latitude": lats_g,
                    "longitude": lons_g,
                    "daily": "river_discharge,river_discharge_median,river_discharge_p25,river_discharge_p75",
                    "past_days": 5,
                    "forecast_days": 7,
                    "ensemble": "true",
                }
            )
        )
        fl_items = http_get_json(url_fl)
        if not isinstance(fl_items, list):
            fl_items = [fl_items]

        lats_m = ",".join(str(b["marine_lat"]) for b in BASINS)
        lons_m = ",".join(str(b["marine_lon"]) for b in BASINS)
        url_mr = (
            "https://marine-api.open-meteo.com/v1/marine?"
            + urllib.parse.urlencode(
                {
                    "latitude": lats_m,
                    "longitude": lons_m,
                    "hourly": "sea_level_height_msl,wave_height",
                    "forecast_days": 3,
                    "timezone": "Asia/Ho_Chi_Minh",
                }
            )
        )
        mr_items = http_get_json(url_mr)
        if not isinstance(mr_items, list):
            mr_items = [mr_items]
    except Exception as exc:
        return mark_existing_stale(str(exc))

    now_utc = dt.datetime.now(dt.timezone.utc)
    now_vn = now_utc + dt.timedelta(hours=7)
    month_num = now_vn.month
    month_sin = math.sin(2.0 * math.pi * month_num / 12.0)
    month_cos = math.cos(2.0 * math.pi * month_num / 12.0)
    thresholds = model_cfg.get("warning_level_thresholds", {})

    basins_out = []
    for idx, b in enumerate(BASINS):
        fc_daily = fc_items[idx].get("daily", {})
        fc_hourly = fc_items[idx].get("hourly", {})
        rains = [float(v or 0.0) for v in fc_daily.get("precipitation_sum", [])]
        # 30 ngày quá khứ (index 0..29), hôm nay (30), 3 ngày tới (31, 32, 33)
        past = rains[:30] if len(rains) >= 31 else rains
        fut = rains[30:] if len(rains) >= 31 else [0.0, 0.0, 0.0]

        rain_next_24h = fut[0] if len(fut) > 0 else 0.0
        rain_next_48h = sum(fut[:2])
        rain_next_72h = sum(fut[:3])
        rain_past_3d = sum(past[-3:])
        rain_past_7d = sum(past[-7:])
        rain_past_14d = sum(past[-14:])
        rain_past_30d = sum(past[-30:])

        sm_top_vals = [v for v in fc_hourly.get("soil_moisture_0_to_1cm", []) if v is not None]
        sm_root_vals = [v for v in fc_hourly.get("soil_moisture_3_to_9cm", []) if v is not None]
        # Quy đổi độ ẩm thể tích (0..0.5 m³/m³) sang chỉ số độ ướt tương đối (0..1) khớp NASA POWER GWET
        soil_wet_top = min(1.0, (float(sm_top_vals[-1]) / 0.45) if sm_top_vals else 0.55)
        soil_wet_root = min(1.0, (float(sm_root_vals[-1]) / 0.45) if sm_root_vals else 0.55)

        fl_d = fl_items[idx].get("daily", {})
        q_med = [float(v) for v in fl_d.get("river_discharge_median", []) if v is not None]
        q_p25 = [float(v) for v in fl_d.get("river_discharge_p25", []) if v is not None]
        q_p75 = [float(v) for v in fl_d.get("river_discharge_p75", []) if v is not None]
        q_raw = [float(v) for v in fl_d.get("river_discharge", []) if v is not None]

        q_series = q_med if q_med else q_raw
        q_cur = q_series[min(5, len(q_series) - 1)] if q_series else 0.0
        q_prev3 = q_series[max(0, min(5, len(q_series) - 1) - 3)] if q_series else q_cur
        q_peak_72h = max(q_series[5:8]) if len(q_series) >= 8 else q_cur
        q_p25_peak = max(q_p25[5:8]) if len(q_p25) >= 8 else q_cur
        q_p75_peak = max(q_p75[5:8]) if len(q_p75) >= 8 else q_cur

        rp = rp_by_river.get(b["glofas_id"], {"RP2": 500.0, "RP5": 1000.0, "RP20": 1500.0})
        q_ratio_rp2 = q_peak_72h / max(1.0, float(rp["RP2"]))
        q_ratio_rp5 = q_peak_72h / max(1.0, float(rp["RP5"]))
        q_3d_change = (q_cur - q_prev3) / max(1.0, float(rp["RP5"]))

        mr_h = mr_items[idx].get("hourly", {})
        sl_vals = [float(v) for v in mr_h.get("sea_level_height_msl", []) if v is not None]
        wv_vals = [float(v) for v in mr_h.get("wave_height", []) if v is not None]
        tide_peak_m = round(max(0.0, max(sl_vals)) if sl_vals else 0.0, 2)
        wave_peak_m = round(max(wv_vals) if wv_vals else 0.0, 2)

        wc = wc_by_basin.get(b["wc_basin_id"], {"urban_pct": 3.5, "forest_pct": 68.0})
        feats = {
            "rain_next_24h": rain_next_24h,
            "rain_next_48h": rain_next_48h,
            "rain_next_72h": rain_next_72h,
            "rain_past_3d": rain_past_3d,
            "rain_past_7d": rain_past_7d,
            "rain_past_14d": rain_past_14d,
            "rain_past_30d": rain_past_30d,
            "soil_wet_top": soil_wet_top,
            "soil_wet_root": soil_wet_root,
            "q_ratio_rp2": q_ratio_rp2,
            "q_ratio_rp5": q_ratio_rp5,
            "q_3d_change": q_3d_change,
            "month_sin": month_sin,
            "month_cos": month_cos,
            "basin_urban_pct": float(wc.get("urban_pct", 3.5)),
            "basin_forest_pct": float(wc.get("forest_pct", 68.0)),
        }

        prob_72h = predict_ml3_probability(feats, model_cfg)
        raw_level = map_probability_to_raw_level(prob_72h, q_ratio_rp5, rain_next_24h, thresholds)

        prev_b = prev_state_by_basin.get(b["id"], {})
        prev_lvl = int(prev_b.get("warning_level", 0))
        prev_streak = int(prev_b.get("hysteresis_lower_streak", 0))
        final_level, next_streak, hyst_note = apply_hysteresis(prev_lvl, prev_streak, raw_level, min_downgrade_cycles=2)

        lmeta = LEVEL_META[final_level]
        sc_match = sc_by_id.get(lmeta["planar_scenario_id"])
        hand_agree_pct = (
            sc_match["three_state_breakdown"]["flood_iou_agreement_pct"]
            if sc_match
            else lmeta["hand_agreement_pct"]
        )

        basins_out.append({
            "id": b["id"],
            "name": b["name"],
            "coordinates": [b["lon"], b["lat"]],
            "warning_level": final_level,
            "raw_level": raw_level,
            "warning_label": lmeta["label"],
            "color": lmeta["color"],
            "hysteresis_lower_streak": next_streak,
            "hysteresis_status": hyst_note,
            "ml3_flood_prob_72h_pct": round(prob_72h * 100.0, 1),
            "planar_flood_scenario": {
                "scenario_id": lmeta["planar_scenario_id"],
                "planar_wse_m": lmeta["planar_wse_m"],
                "marine_tide_peak_m": tide_peak_m,
                "hand_crosscheck_agreement_pct": hand_agree_pct,
            },
            "metrics": {
                "rain_next_24h_mm": round(rain_next_24h, 1),
                "rain_next_72h_mm": round(rain_next_72h, 1),
                "rain_past_7d_mm": round(rain_past_7d, 1),
                "soil_wetness_pct": round(soil_wet_top * 100.0, 1),
                "glofas_peak_72h_m3s": round(q_peak_72h, 1),
                "glofas_p25_72h_m3s": round(q_p25_peak, 1),
                "glofas_p75_72h_m3s": round(q_p75_peak, 1),
                "glofas_ratio_rp5": round(q_ratio_rp5, 3),
                "wave_peak_m": wave_peak_m,
            },
            "advice_vi": lmeta["advice_vi"],
        })

    max_level = max((b["warning_level"] for b in basins_out), default=0)
    snapshot = {
        "schema_version": "1.0.0",
        "updated_at_utc": now_utc.isoformat(),
        "updated_at_vn": now_vn.strftime("%d/%m/%Y %H:%M (+07)"),
        "cadence_hours": 3,
        "is_stale": False,
        "stale_reason": None,
        "overall_level": max_level,
        "overall_label": LEVEL_META[max_level]["label"],
        "overall_color": LEVEL_META[max_level]["color"],
        "hysteresis_policy": "Tăng mức tức thời; chỉ hạ mức sau >= 2 chu kỳ liên tiếp (6 giờ) ổn định.",
        "notifications_enabled": False,
        "disclaimer_vi": DISCLAIMER_VI,
        "attribution": "Weather, Flood (GloFAS) & Marine data by Open-Meteo.com (CC BY 4.0) | ML-3 Isotonic Calibration",
        "basins": basins_out,
    }
    WARNINGS_PATH.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2), encoding="utf-8")

    # Cập nhật lịch sử vận hành (giữ tối đa 240 chu kỳ = 30 ngày chạy 3 giờ/lần)
    history: list[dict[str, Any]] = []
    if HISTORY_PATH.exists():
        try:
            old_hist = json.loads(HISTORY_PATH.read_text(encoding="utf-8"))
            history = old_hist.get("runs", []) if isinstance(old_hist, dict) else []
        except Exception:
            history = []

    slot_key = now_vn.strftime("%Y-%m-%d %H:00")
    run_entry = {
        "slot_vn": slot_key,
        "timestamp_utc": snapshot["updated_at_utc"],
        "timestamp_vn": snapshot["updated_at_vn"],
        "overall_level": max_level,
        "overall_label": snapshot["overall_label"],
        "max_prob_72h_pct": max((b["ml3_flood_prob_72h_pct"] for b in basins_out), default=0.0),
        "max_rain_24h_mm": max((b["metrics"]["rain_next_24h_mm"] for b in basins_out), default=0.0),
        "max_glofas_ratio_rp5": max((b["metrics"]["glofas_ratio_rp5"] for b in basins_out), default=0.0),
        "basins_summary": [
            {
                "id": b["id"],
                "level": b["warning_level"],
                "prob_pct": b["ml3_flood_prob_72h_pct"],
                "rain24h": b["metrics"]["rain_next_24h_mm"],
                "q_rp5": b["metrics"]["glofas_ratio_rp5"],
            }
            for b in basins_out
        ],
    }
    # Tránh trùng slot nếu chạy thủ công nhiều lần trong cùng 1 giờ
    history = [h for h in history if h.get("slot_vn") != slot_key]
    history.append(run_entry)
    history = history[-240:]

    HISTORY_PATH.write_text(
        json.dumps(
            {
                "meta": {
                    "title": "Lịch sử Vận hành Tự động Đánh giá Rủi ro Lũ Khánh Hòa (3 giờ / chu kỳ)",
                    "total_runs_recorded": len(history),
                    "latest_run_vn": snapshot["updated_at_vn"],
                    "disclaimer_vi": DISCLAIMER_VI,
                },
                "runs": history,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    print(f"✓ Đã cập nhật {WARNINGS_PATH.relative_to(ROOT)} | Mức toàn tỉnh: {max_level} ({snapshot['overall_label']})")
    for b in basins_out:
        print(
            f"  · {b['id']:10s} | Mức {b['warning_level']} ({b['warning_label']:11s}) | "
            f"ML-3={b['ml3_flood_prob_72h_pct']:4.1f}% | Mưa24h={b['metrics']['rain_next_24h_mm']:4.1f}mm | "
            f"GloFAS/RP5={b['metrics']['glofas_ratio_rp5']:.3f} | Triều=+{b['planar_flood_scenario']['marine_tide_peak_m']}m"
        )
    print(f"✓ Đã ghi lịch sử: {HISTORY_PATH.relative_to(ROOT)} ({len(history)} chu kỳ)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
