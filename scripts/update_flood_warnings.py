#!/usr/bin/env python3
"""
FVM 3D - GIAI ĐOẠN 4 (v0_2): Pipeline Tự động hóa Đánh giá & Cập nhật Trạng thái Lũ 24/7 (Miễn phí)
Chạy định kỳ mỗi 3 giờ trên GitHub Actions (hoặc chạy cục bộ bằng Python 3, 0 thư viện ngoài).

Quy trình:
  1. Gọi theo lô 3 API Open-Meteo (Forecast, Flood GloFAS p25–p75, Marine sea_level_height_msl)
     có Retry + Exponential Backoff (tối đa 3 lần) và fallback mềm cho Marine API.
  2. Tính 20 đặc trưng thủy văn – khí tượng khớp 100% lúc huấn luyện (độ ẩm đất đúng giờ hiện tại
     theo độ rỗng từng lưu vực; GloFAS tra theo ngày YYYY-MM-DD tránh lệch chỉ số khi có None).
  3. Suy luận mô hình ML-3 Live v0_2 (LightGBM 160 cây thuần Python + hiệu chuẩn Platt Sigmoid mượt,
     loại bỏ bậc thang 21% -> 83% của Isotonic).
  4. Chuẩn hóa 4 mức trạng thái (0 Bình thường -> 1 Theo dõi -> 2 Nguy cơ -> 3 Nguy hiểm)
     gắn trực tiếp với mực nước Dâng phẳng (Chính) + chỉ số đồng thuận HAND.
  5. Áp dụng chống nhấp nháy (Hysteresis): chỉ hạ mức khi điều kiện tốt duy trì >= 2 chu kỳ (6 giờ).
  6. Ghi `public/data/warnings.json` và nối lịch sử vào `public/data/warnings_history.json`.
  7. Nếu API lỗi/mất mạng -> giữ nguyên kết quả lần gần nhất và đánh dấu `is_stale: true`.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import math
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

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DATA = ROOT / "public" / "data"
PUBLIC_HYDRO = PUBLIC_DATA / "hydro"
PUBLIC_ML = PUBLIC_DATA / "ml"

WARNINGS_PATH = PUBLIC_DATA / "warnings.json"
HISTORY_PATH = PUBLIC_DATA / "warnings_history.json"
USER_AGENT = "FVM-KhanhHoa-Flood3D-AutoUpdater/1.2"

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
        # Độ rỗng bão hòa đất (m3/m3) theo loại đất cục bộ để quy đổi về thang NASA POWER GWET (0..1)
        "soil_porosity_m3m3": 0.45,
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
        # Đất rừng giàu mùn/sét thượng nguồn có độ rỗng bão hòa cao (~0.54 m3/m3), tránh kẹt 100% ngày nắng
        "soil_porosity_m3m3": 0.54,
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
        "soil_porosity_m3m3": 0.45,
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
        "soil_porosity_m3m3": 0.42,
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


def http_get_json(url: str, timeout: int = 35, retries: int = 3, backoff_s: float = 4.0) -> Any:
    """Gọi HTTP JSON kèm Retry & Exponential Backoff chống lỗi timeout thoáng qua."""
    last_err: Exception | None = None
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            last_err = exc
            # Không retry lỗi 4xx cố định (trừ 429 rate-limit)
            if 400 <= exc.code < 500 and exc.code != 429:
                raise
        except Exception as exc:
            last_err = exc
        if attempt < retries:
            sleep_s = backoff_s * (2 ** (attempt - 1))
            print(f"  ↻ API tạm lỗi ({last_err}) -> thử lại lần {attempt + 1}/{retries} sau {sleep_s:.0f}s...")
            time.sleep(sleep_s)
    raise RuntimeError(f"Gọi API thất bại sau {retries} lần: {last_err}")


def _sigmoid(z: float) -> float:
    zc = max(-35.0, min(35.0, float(z)))
    return 1.0 / (1.0 + math.exp(-zc))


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


def enrich_ml3_features(features: dict[str, float]) -> dict[str, float]:
    """Bổ sung đầy đủ đặc trưng tương tác vật lý, hồ chứa ảo, truyền sóng & triều biển khớp ML-3 v1_0 (28 đặc trưng)."""
    enriched = dict(features)
    r24 = float(enriched.get("rain_next_24h", 0.0))
    r72 = float(enriched.get("rain_next_72h", r24))
    rp3 = float(enriched.get("rain_past_3d", 0.0))
    rp7 = float(enriched.get("rain_past_7d", 0.0))
    rp30 = float(enriched.get("rain_past_30d", rp7 * 2.5))
    sw_root = float(enriched.get("soil_wet_root", enriched.get("soil_wet_top", 0.55)))

    if "q_1d_change" not in enriched:
        enriched["q_1d_change"] = float(enriched.get("q_3d_change", 0.0)) / 3.0
    if "rain_intensity_ratio" not in enriched:
        enriched["rain_intensity_ratio"] = r24 / (r72 + 1.0)
    if "antecedent_wetness_idx" not in enriched:
        enriched["antecedent_wetness_idx"] = sw_root * math.log1p(max(0.0, rp7))
    if "runoff_potential_72h" not in enriched:
        enriched["runoff_potential_72h"] = r72 * sw_root

    # Ước lượng vật lý nhanh trạng thái hồ chứa ảo từ mưa 30 ngày & độ ẩm đất (nếu chưa truyền tường minh)
    if "res_fill_ratio" not in enriched:
        fill_est = max(0.28, min(1.02, 0.35 + 0.42 * sw_root + 0.00065 * rp30))
        enriched["res_fill_ratio"] = fill_est
    fill_r = float(enriched["res_fill_ratio"])
    if "res_inflow_ratio" not in enriched:
        enriched["res_inflow_ratio"] = max(0.0, (rp3 / 3.0) * sw_root * 0.0025)
    if "res_spill_risk_idx" not in enriched:
        enriched["res_spill_risk_idx"] = max(0.0, fill_r - 0.72) * (1.0 + math.log1p(max(0.0, rp3)))
    if "res_fill_anomaly" not in enriched:
        enriched["res_fill_anomaly"] = fill_r - 0.62

    # Truyền sóng thượng lưu & synop toàn tỉnh (mặc định dùng giá trị lưu vực nếu gọi độc lập)
    if "upstream_rain_past_3d" not in enriched:
        enriched["upstream_rain_past_3d"] = rp3
    if "upstream_rain_next_72h" not in enriched:
        enriched["upstream_rain_next_72h"] = r72
    if "prov_max_rain_next_72h" not in enriched:
        enriched["prov_max_rain_next_72h"] = r72
    if "marine_sea_level_max_m" not in enriched:
        enriched["marine_sea_level_max_m"] = 0.55
    return enriched


def predict_ml3_probability(features: dict[str, float], model_cfg: dict[str, Any]) -> float:
    """
    Suy luận xác suất lũ 72h hiệu chuẩn mượt:
      - Ưu tiên động cơ chính v0_2: LightGBM 160 cây thuần Python + Platt Sigmoid (0 thư viện ngoài).
      - Dự phòng tương thích ngược: Logistic Regression + Platt Sigmoid (hoặc Isotonic).
    """
    meta = model_cfg.get("meta", {})
    trees = model_cfg.get("lgbm_trees")
    lgbm_platt = model_cfg.get("lgbm_platt")
    lgbm_cols = meta.get("lgbm_features")

    if meta.get("active_engine") == "lgbm_platt" and trees and lgbm_platt and lgbm_cols:
        enriched = enrich_ml3_features(features)
        vec = [float(enriched.get(col, 0.0)) for col in lgbm_cols]
        raw_margin = 0.0
        for tree in trees:
            node = tree
            while isinstance(node, dict):
                node = node["l"] if vec[node["f"]] <= node["t"] else node["r"]
            raw_margin += float(node)
        cal_z = float(lgbm_platt["coef"]) * raw_margin + float(lgbm_platt["intercept"])
        return max(0.0, min(1.0, _sigmoid(cal_z)))

    # Fallback: Logistic Regression
    cols = meta["features"]
    means = model_cfg["scaler_mean"]
    scales = model_cfg["scaler_scale"]
    coefs = model_cfg["logistic_coef"]
    intercept = float(model_cfg["logistic_intercept"])

    z_dot = intercept
    for idx, col in enumerate(cols):
        val = float(features.get(col, 0.0))
        sc = scales[idx] if abs(scales[idx]) > 1e-9 else 1.0
        z_dot += ((val - means[idx]) / sc) * coefs[idx]

    lr_platt = model_cfg.get("logistic_platt")
    if lr_platt:
        cal_z = float(lr_platt["coef"]) * z_dot + float(lr_platt["intercept"])
        return max(0.0, min(1.0, _sigmoid(cal_z)))

    raw_prob = _sigmoid(z_dot)
    cal_prob = piecewise_linear_isotonic(
        raw_prob,
        model_cfg.get("isotonic_x_thresholds", []),
        model_cfg.get("isotonic_y_thresholds", []),
    )
    return max(0.0, min(1.0, cal_prob))


def extract_current_hourly_value(times: list[str], values: list[Any], now_vn: dt.datetime) -> float | None:
    """Lấy giá trị đúng tại giờ hiện tại (<= now_vn), TUYỆT ĐỐI không lấy cuối mảng (+4 ngày tương lai)."""
    if not times or not values:
        return None
    target_iso = now_vn.strftime("%Y-%m-%dT%H:00")
    best_val: float | None = None
    for t_str, val in zip(times, values):
        if val is None:
            continue
        if t_str <= target_iso:
            best_val = float(val)
        else:
            break
    if best_val is not None:
        return best_val
    # Dự phòng nếu múi giờ lệch nhẹ: lấy giá trị hợp lệ đầu tiên gần hiện tại nhất
    for val in values:
        if val is not None:
            return float(val)
    return None


def extract_glofas_by_date(fl_d: dict[str, Any], today_vn: dt.date) -> dict[str, float]:
    """
    Trích xuất lưu lượng GloFAS theo ngày YYYY-MM-DD (KHÔNG lọc None trước khi cắt lát mảng),
    tránh trượt chỉ số ngày khi dữ liệu thiếu và tách rõ q_cur (khớp train) với q_peak_72h (cảnh báo).
    """
    times = fl_d.get("time", []) or []
    med_arr = fl_d.get("river_discharge_median") or fl_d.get("river_discharge") or []
    raw_arr = fl_d.get("river_discharge") or []
    p25_arr = fl_d.get("river_discharge_p25") or []
    p75_arr = fl_d.get("river_discharge_p75") or []

    def _to_map(arr: list[Any]) -> dict[str, float]:
        out: dict[str, float] = {}
        for t_s, v in zip(times, arr):
            if v is not None:
                out[str(t_s)[:10]] = float(v)
        return out

    med_map = _to_map(med_arr)
    raw_map = _to_map(raw_arr)
    p25_map = _to_map(p25_arr)
    p75_map = _to_map(p75_arr)
    primary = med_map if med_map else raw_map

    def _lookup_nearest(d_map: dict[str, float], target_d: dt.date, fallback: float = 0.0) -> float:
        for delta in (0, -1, 1, -2, 2):
            k = (target_d + dt.timedelta(days=delta)).isoformat()
            if k in d_map:
                return d_map[k]
        return fallback

    q_cur = _lookup_nearest(primary, today_vn, 0.0)
    q_prev1 = _lookup_nearest(primary, today_vn - dt.timedelta(days=1), q_cur)
    q_prev3 = _lookup_nearest(primary, today_vn - dt.timedelta(days=3), q_cur)

    win_keys = [(today_vn + dt.timedelta(days=off)).isoformat() for off in (0, 1, 2)]
    q_win = [primary[k] for k in win_keys if k in primary]
    p25_win = [p25_map[k] for k in win_keys if k in p25_map]
    p75_win = [p75_map[k] for k in win_keys if k in p75_map]

    return {
        "q_cur": q_cur,
        "q_prev1": q_prev1,
        "q_prev3": q_prev3,
        "q_peak_72h": max(q_win) if q_win else q_cur,
        "q_p25_peak": max(p25_win) if p25_win else q_cur,
        "q_p75_peak": max(p75_win) if p75_win else q_cur,
    }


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
      - Hạ mức: chỉ hạ về raw_level khi điều kiện tốt duy trì liên tục >= 2 chu kỳ (6 giờ).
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
    print("Đang chạy kiểm thử tự động logic Hysteresis, GloFAS theo ngày & ML-3 LightGBM+Platt...")
    # 1. Tăng ngay lập tức từ 0 -> 2
    lvl, streak, note = apply_hysteresis(0, 0, 2)
    assert (lvl, streak) == (2, 0), f"Upgrade failed: {(lvl, streak, note)}"
    # 2. Tụt lần 1 (raw=0) -> GIỮ NGUYÊN mức 2, streak=1
    lvl, streak, note = apply_hysteresis(lvl, streak, 0)
    assert (lvl, streak) == (2, 1), f"Hold cycle 1 failed: {(lvl, streak, note)}"
    # 3. Tụt lần 2 liên tiếp (raw=0) -> HẠ về 0, streak=0
    lvl, streak, note = apply_hysteresis(lvl, streak, 0)
    assert (lvl, streak) == (0, 0), f"Downgrade cycle 2 failed: {(lvl, streak, note)}"

    # 4. Kiểm tra trích xuất độ ẩm đất đúng giờ hiện tại (không rò rỉ tương lai +4 ngày)
    now_sample = dt.datetime(2026, 12, 21, 14, 30)
    sm_val = extract_current_hourly_value(
        ["2026-12-21T13:00", "2026-12-21T14:00", "2026-12-21T15:00", "2026-12-25T23:00"],
        [0.31, 0.35, 0.40, 0.12],
        now_sample,
    )
    assert sm_val == 0.35, f"Soil moisture current-hour extraction failed: got {sm_val}"

    # 5. Kiểm tra trích xuất GloFAS theo ngày khi có giá trị None trong quá khứ (không trượt chỉ số)
    gl_res = extract_glofas_by_date(
        {
            "time": ["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23"],
            "river_discharge_median": [10.0, None, 20.0, 30.0, 80.0, 50.0],
            "river_discharge_p25": [8.0, None, 15.0, 25.0, 60.0, 40.0],
            "river_discharge_p75": [12.0, None, 25.0, 35.0, 110.0, 65.0],
        },
        dt.date(2026, 12, 21),
    )
    assert gl_res["q_cur"] == 30.0 and gl_res["q_prev1"] == 20.0 and gl_res["q_prev3"] == 10.0 and gl_res["q_peak_72h"] == 80.0, (
        f"GloFAS date-safe extraction failed: {gl_res}"
    )

    # 6. Kiểm tra ML-3 LightGBM + Platt mượt & đơn điệu trên [0, 1]
    model_cfg = json.loads((PUBLIC_ML / "ml3_lightweight_model.json").read_text(encoding="utf-8"))
    assert model_cfg.get("meta", {}).get("active_engine") == "lgbm_platt", "Expected active_engine=lgbm_platt"
    p_dry = predict_ml3_probability(
        {
            "rain_next_24h": 0,
            "rain_next_48h": 0,
            "rain_next_72h": 2,
            "rain_past_3d": 0,
            "rain_past_7d": 5,
            "rain_past_14d": 15,
            "rain_past_30d": 40,
            "q_ratio_rp2": 0.05,
            "q_ratio_rp5": 0.02,
            "q_1d_change": 0.0,
            "q_3d_change": 0.0,
            "soil_wet_top": 0.35,
            "soil_wet_root": 0.40,
            "month_sin": math.sin(2 * math.pi * 4 / 12),
            "month_cos": math.cos(2 * math.pi * 4 / 12),
            "basin_urban_pct": 4.5,
            "basin_forest_pct": 65.0,
        },
        model_cfg,
    )
    p_moderate = predict_ml3_probability(
        {
            "rain_next_24h": 35,
            "rain_next_48h": 75,
            "rain_next_72h": 110,
            "rain_past_3d": 40,
            "rain_past_7d": 90,
            "rain_past_14d": 140,
            "rain_past_30d": 220,
            "soil_wet_top": 0.78,
            "soil_wet_root": 0.76,
            "q_ratio_rp2": 0.35,
            "q_ratio_rp5": 0.18,
            "q_1d_change": 0.05,
            "q_3d_change": 0.10,
            "month_sin": math.sin(2 * math.pi * 11 / 12),
            "month_cos": math.cos(2 * math.pi * 11 / 12),
            "basin_urban_pct": 4.5,
            "basin_forest_pct": 65.0,
        },
        model_cfg,
    )
    p_extreme = predict_ml3_probability(
        {
            "rain_next_24h": 220,
            "rain_next_48h": 360,
            "rain_next_72h": 450,
            "rain_past_3d": 180,
            "rain_past_7d": 320,
            "rain_past_14d": 480,
            "rain_past_30d": 650,
            "soil_wet_top": 0.96,
            "soil_wet_root": 0.94,
            "q_ratio_rp2": 2.4,
            "q_ratio_rp5": 1.7,
            "q_1d_change": 0.6,
            "q_3d_change": 1.1,
            "month_sin": math.sin(2 * math.pi * 11 / 12),
            "month_cos": math.cos(2 * math.pi * 11 / 12),
            "basin_urban_pct": 4.5,
            "basin_forest_pct": 65.0,
        },
        model_cfg,
    )
    assert 0.0 <= p_dry <= 0.15 and p_dry < p_moderate < p_extreme <= 1.0 and p_extreme >= 0.65, (
        f"ML-3 sanity check failed: p_dry={p_dry:.4f}, p_moderate={p_moderate:.4f}, p_extreme={p_extreme:.4f}"
    )
    print(
        f"  ✓ Hysteresis, Date-Safe GloFAS, Current-Hour Soil & ML-3 (LightGBM+Platt) PASSED | "
        f"dry={p_dry:.4f}, moderate={p_moderate:.4f}, extreme={p_extreme:.4f}"
    )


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
    parser = argparse.ArgumentParser(description="Cập nhật định kỳ 3 giờ trạng thái cảnh báo lũ ML-3 (LightGBM + Platt)")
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

    # Gọi theo lô 3 API Open-Meteo (kèm Retry/Backoff; Marine API suy thoái mềm nếu timeout)
    marine_degraded = False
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
                    "hourly": "soil_moisture_0_to_1cm,soil_moisture_9_to_27cm,soil_moisture_27_to_81cm",
                    "past_days": 30,
                    "forecast_days": 4,
                    "timezone": "Asia/Ho_Chi_Minh",
                }
            )
        )
        fc_items = http_get_json(url_fc, timeout=35, retries=3, backoff_s=4.0)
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
        fl_items = http_get_json(url_fl, timeout=35, retries=3, backoff_s=4.0)
        if not isinstance(fl_items, list):
            fl_items = [fl_items]
    except Exception as exc:
        return mark_existing_stale(str(exc))

    mr_items: list[dict[str, Any]] | None = None
    try:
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
        mr_raw = http_get_json(url_mr, timeout=30, retries=2, backoff_s=3.0)
        mr_items = mr_raw if isinstance(mr_raw, list) else [mr_raw]
    except Exception as exc:
        marine_degraded = True
        print(f"  ⚠ Marine API tạm gián đoạn ({exc}) -> dùng triều/sóng gần nhất (không làm gián đoạn ML-3).")

    now_utc = dt.datetime.now(dt.timezone.utc)
    now_vn = now_utc + dt.timedelta(hours=7)
    today_vn = now_vn.date()
    today_str = today_vn.isoformat()
    month_num = now_vn.month
    month_sin = math.sin(2.0 * math.pi * month_num / 12.0)
    month_cos = math.cos(2.0 * math.pi * month_num / 12.0)
    thresholds = model_cfg.get("warning_level_thresholds", {})

    basins_out = []
    for idx, b in enumerate(BASINS):
        prev_b = prev_state_by_basin.get(b["id"], {})

        # 1. Tách mưa quá khứ & dự báo 24/48/72h theo ngày YYYY-MM-DD (không phụ thuộc vị trí mảng cố định)
        fc_daily = fc_items[idx].get("daily", {})
        fc_hourly = fc_items[idx].get("hourly", {})
        d_times = fc_daily.get("time", []) or []
        d_rains = fc_daily.get("precipitation_sum", []) or []
        past = [float(v or 0.0) for t_s, v in zip(d_times, d_rains) if str(t_s)[:10] < today_str]
        fut = [float(v or 0.0) for t_s, v in zip(d_times, d_rains) if str(t_s)[:10] >= today_str]

        rain_next_24h = fut[0] if len(fut) > 0 else 0.0
        rain_next_48h = sum(fut[:2])
        rain_next_72h = sum(fut[:3])
        rain_past_3d = sum(past[-3:])
        rain_past_7d = sum(past[-7:])
        rain_past_14d = sum(past[-14:])
        rain_past_30d = sum(past[-30:])

        # 2. Độ ẩm đất đúng tại GIỜ HIỆN TẠI (now_vn), chuẩn hóa theo độ rỗng đất cục bộ
        h_times = fc_hourly.get("time", []) or []
        sm_top_raw = extract_current_hourly_value(h_times, fc_hourly.get("soil_moisture_0_to_1cm", []), now_vn)
        sm_r1_raw = extract_current_hourly_value(h_times, fc_hourly.get("soil_moisture_9_to_27cm", []), now_vn)
        sm_r2_raw = extract_current_hourly_value(h_times, fc_hourly.get("soil_moisture_27_to_81cm", []), now_vn)
        root_parts = [v for v in (sm_r1_raw, sm_r2_raw) if v is not None]
        sm_root_raw = (sum(root_parts) / len(root_parts)) if root_parts else sm_top_raw

        porosity = float(b.get("soil_porosity_m3m3", 0.45))
        soil_wet_top = max(0.05, min(1.0, (sm_top_raw / porosity) if sm_top_raw is not None else 0.55))
        soil_wet_root = max(0.05, min(1.0, (sm_root_raw / porosity) if sm_root_raw is not None else 0.55))

        # 3. Lưu lượng GloFAS tra theo ngày YYYY-MM-DD (khớp hoàn toàn q_cur lúc huấn luyện)
        fl_d = fl_items[idx].get("daily", {})
        gl = extract_glofas_by_date(fl_d, today_vn)
        q_cur = gl["q_cur"]
        q_prev1 = gl["q_prev1"]
        q_prev3 = gl["q_prev3"]
        q_peak_72h = gl["q_peak_72h"]
        q_p25_peak = gl["q_p25_peak"]
        q_p75_peak = gl["q_p75_peak"]

        rp = rp_by_river.get(b["glofas_id"], {"RP2": 500.0, "RP5": 1000.0, "RP20": 1500.0})
        rp2 = max(1.0, float(rp["RP2"]))
        rp5 = max(1.0, float(rp["RP5"]))

        # Đặc trưng ML-3 dùng q_cur (đồng nhất 100% lúc train); chỉ số cảnh báo & guardrail dùng max(q_cur, q_peak_72h)
        q_ratio_rp2_cur = q_cur / rp2
        q_ratio_rp5_cur = q_cur / rp5
        q_ratio_rp5_peak72 = q_peak_72h / rp5
        q_1d_change = (q_cur - q_prev1) / rp5
        q_3d_change = (q_cur - q_prev3) / rp5

        # 4. Mực nước biển & sóng Marine API (fallback mềm nếu Marine API gián đoạn)
        if mr_items and idx < len(mr_items):
            mr_h = mr_items[idx].get("hourly", {})
            sl_vals = [float(v) for v in mr_h.get("sea_level_height_msl", []) if v is not None]
            wv_vals = [float(v) for v in mr_h.get("wave_height", []) if v is not None]
            tide_peak_m = round(max(0.0, max(sl_vals)) if sl_vals else 0.0, 2)
            wave_peak_m = round(max(wv_vals) if wv_vals else 0.0, 2)
        else:
            tide_peak_m = float(prev_b.get("planar_flood_scenario", {}).get("marine_tide_peak_m", 0.0))
            wave_peak_m = float(prev_b.get("metrics", {}).get("wave_peak_m", 0.0))

        wc = wc_by_basin.get(b["wc_basin_id"], {"urban_pct": 3.5, "forest_pct": 68.0})
        # Truyền sóng Đồng Trăng -> Nha Trang & mưa tối đa toàn tỉnh trực tiếp từ mảng API đã gọi
        all_fut_72 = []
        dt_rp3 = rain_past_3d
        dt_rn72 = rain_next_72h
        for j, bj in enumerate(BASINS):
            fdj = fc_items[j].get("daily", {})
            tj, rj = fdj.get("time", []) or [], fdj.get("precipitation_sum", []) or []
            pj = [float(v or 0.0) for ts, v in zip(tj, rj) if str(ts)[:10] < today_str]
            fj = [float(v or 0.0) for ts, v in zip(tj, rj) if str(ts)[:10] >= today_str]
            rn72_j = sum(fj[:3])
            all_fut_72.append(rn72_j)
            if bj["id"] == "dong_trang":
                dt_rp3 = sum(pj[-3:])
                dt_rn72 = rn72_j

        feats = enrich_ml3_features({
            "rain_next_24h": rain_next_24h,
            "rain_next_48h": rain_next_48h,
            "rain_next_72h": rain_next_72h,
            "rain_past_3d": rain_past_3d,
            "rain_past_7d": rain_past_7d,
            "rain_past_14d": rain_past_14d,
            "rain_past_30d": rain_past_30d,
            "soil_wet_top": soil_wet_top,
            "soil_wet_root": soil_wet_root,
            "q_ratio_rp2": q_ratio_rp2_cur,
            "q_ratio_rp5": q_ratio_rp5_cur,
            "q_1d_change": q_1d_change,
            "q_3d_change": q_3d_change,
            "month_sin": month_sin,
            "month_cos": month_cos,
            "basin_urban_pct": float(wc.get("urban_pct", 3.5)),
            "basin_forest_pct": float(wc.get("forest_pct", 68.0)),
            "upstream_rain_past_3d": dt_rp3 if b["id"] == "nha_trang" else rain_past_3d,
            "upstream_rain_next_72h": dt_rn72 if b["id"] == "nha_trang" else rain_next_72h,
            "prov_max_rain_next_72h": max(all_fut_72) if all_fut_72 else rain_next_72h,
            "marine_sea_level_max_m": tide_peak_m if tide_peak_m > 0 else 0.55,
        })

        prob_72h = predict_ml3_probability(feats, model_cfg)
        q_ratio_rp5_guard = max(q_ratio_rp5_cur, q_ratio_rp5_peak72)
        raw_level = map_probability_to_raw_level(prob_72h, q_ratio_rp5_guard, rain_next_24h, thresholds)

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
                "soil_root_wetness_pct": round(soil_wet_root * 100.0, 1),
                "glofas_current_m3s": round(q_cur, 1),
                "glofas_peak_72h_m3s": round(q_peak_72h, 1),
                "glofas_p25_72h_m3s": round(q_p25_peak, 1),
                "glofas_p75_72h_m3s": round(q_p75_peak, 1),
                "glofas_ratio_rp5": round(q_ratio_rp5_guard, 3),
                "wave_peak_m": wave_peak_m,
            },
            "advice_vi": lmeta["advice_vi"],
        })

    max_level = max((b["warning_level"] for b in basins_out), default=0)
    active_engine = model_cfg.get("meta", {}).get("active_engine", "logistic_isotonic")
    snapshot = {
        "schema_version": "1.1.0",
        "updated_at_utc": now_utc.isoformat(),
        "updated_at_vn": now_vn.strftime("%d/%m/%Y %H:%M (+07)"),
        "last_attempt_utc": now_utc.isoformat(),
        "cadence_hours": 3,
        "is_stale": False,
        "stale_reason": None,
        "marine_degraded": marine_degraded,
        "ml3_engine": active_engine,
        "overall_level": max_level,
        "overall_label": LEVEL_META[max_level]["label"],
        "overall_color": LEVEL_META[max_level]["color"],
        "hysteresis_policy": "Tăng mức tức thời; chỉ hạ mức sau >= 2 chu kỳ liên tiếp (6 giờ) ổn định.",
        "notifications_enabled": False,
        "disclaimer_vi": DISCLAIMER_VI,
        "attribution": "Weather, Flood (GloFAS) & Marine data by Open-Meteo.com (CC BY 4.0) | ML-3 v0_2 LightGBM + Platt Sigmoid",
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

    print(f"✓ Đã cập nhật {WARNINGS_PATH.relative_to(ROOT)} (Engine={active_engine}) | Mức toàn tỉnh: {max_level} ({snapshot['overall_label']})")
    for b in basins_out:
        print(
            f"  · {b['id']:10s} | Mức {b['warning_level']} ({b['warning_label']:11s}) | "
            f"ML-3={b['ml3_flood_prob_72h_pct']:4.1f}% | Mưa24h={b['metrics']['rain_next_24h_mm']:4.1f}mm | "
            f"Đất={b['metrics']['soil_wetness_pct']:4.1f}% | GloFAS/RP5={b['metrics']['glofas_ratio_rp5']:.3f} | "
            f"Triều=+{b['planar_flood_scenario']['marine_tide_peak_m']}m"
        )
    print(f"✓ Đã ghi lịch sử: {HISTORY_PATH.relative_to(ROOT)} ({len(history)} chu kỳ)")

    # Tự động làm mới chuỗi dự báo GloFAS 37 ngày (7 ngày quá khứ + 30 ngày dự báo, p25-p75) cho 5 sông
    try:
        rivers = glofas_rp_cfg.get("rivers", [])
        if rivers:
            r_lats = ",".join(str(r["coordinates"][1]) for r in rivers)
            r_lons = ",".join(str(r["coordinates"][0]) for r in rivers)
            url_gl37 = (
                "https://flood-api.open-meteo.com/v1/flood?"
                + urllib.parse.urlencode(
                    {
                        "latitude": r_lats,
                        "longitude": r_lons,
                        "daily": "river_discharge_mean,river_discharge_median,river_discharge_p25,river_discharge_p75",
                        "past_days": 7,
                        "forecast_days": 30,
                        "ensemble": "true",
                    }
                )
            )
            gl37_raw = http_get_json(url_gl37, timeout=35, retries=2, backoff_s=3.0)
            gl37_items = gl37_raw if isinstance(gl37_raw, list) else [gl37_raw]
            for r_idx, rv in enumerate(rivers):
                if r_idx >= len(gl37_items):
                    continue
                d_37 = gl37_items[r_idx].get("daily", {})
                t_37 = d_37.get("time", []) or []
                if not t_37:
                    continue
                med_37 = d_37.get("river_discharge_median", []) or []
                p25_37 = d_37.get("river_discharge_p25", []) or []
                p75_37 = d_37.get("river_discharge_p75", []) or []
                mean_37 = d_37.get("river_discharge_mean", []) or []
                rv["ensemble_37d"] = {
                    "time": t_37,
                    "median": med_37,
                    "mean": mean_37,
                    "p25": p25_37,
                    "p75": p75_37,
                }
                fut_med = [float(v) for ts, v in zip(t_37, med_37) if str(ts)[:10] >= today_str and v is not None]
                fut_p75 = [float(v) for ts, v in zip(t_37, p75_37) if str(ts)[:10] >= today_str and v is not None]
                peak_med = round(max(fut_med), 2) if fut_med else 0.0
                peak_p75 = round(max(fut_p75), 2) if fut_p75 else 0.0
                rp5_v = max(1.0, float(rv.get("return_periods_gumbel_m3s", {}).get("RP5", 1000.0)))
                rv["forecast_summary"] = {
                    "peak_median_30d_m3s": peak_med,
                    "peak_p75_30d_m3s": peak_p75,
                    "peak_ratio_to_rp5": round(peak_med / rp5_v, 3),
                    "uncertainty_spread_at_peak_m3s": round(max(0.0, peak_p75 - peak_med), 2),
                }
            glofas_rp_cfg.setdefault("meta", {})["ensemble_updated_at_utc"] = now_utc.isoformat()
            glofas_rp_cfg["meta"]["ensemble_updated_at_vn"] = snapshot["updated_at_vn"]
            (PUBLIC_HYDRO / "glofas_return_periods.json").write_text(
                json.dumps(glofas_rp_cfg, ensure_ascii=False, indent=2), encoding="utf-8"
            )
            print(f"✓ Đã làm mới chuỗi GloFAS 37 ngày (p25–p75) cho {len(rivers)} sông trong public/data/hydro/glofas_return_periods.json")
    except Exception as exc:
        print(f"  ⚠ Tạm bỏ qua làm mới GloFAS 37 ngày ({exc}) — dữ liệu cảnh báo chính vẫn hợp lệ.")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
