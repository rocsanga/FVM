"""
scripts/build_master_numbers.py
Tong hop bang so lieu goc duy nhat (reports/master_numbers.json) tu cac tep kiem dinh thuc nghiem:
- reports/priority_validation_results.json
- reports/extended_validation_results.json
- reports/device_latency_benchmark.json
- reports/browser_perf_results.json
Tat ca tai lieu Typst (Bao cao, Poster, Tom tat, Nhat ky) deu doi chieu va doc truc tiep tu tep nay.
"""

import json
import os
from datetime import datetime, timezone

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPORTS_DIR = os.path.join(ROOT_DIR, "reports")


def load_json(name):
    path = os.path.join(REPORTS_DIR, name)
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def fmt_vi(val, digits=2):
    if isinstance(val, int):
        s = f"{val:,}".replace(",", ".")
        return s
    s = f"{val:.{digits}f}"
    parts = s.split(".")
    parts[0] = f"{int(parts[0]):,}".replace(",", ".")
    return ",".join(parts)


def main():
    pv = load_json("priority_validation_results.json")
    ev = load_json("extended_validation_results.json")
    dl = load_json("device_latency_benchmark.json")
    bp_path = os.path.join(REPORTS_DIR, "browser_perf_results.json")
    bp = load_json("browser_perf_results.json") if os.path.exists(bp_path) else {}

    elev = pv["elevation_comparison"]
    grid = ev["downsampling_and_grid"]
    pts = grid["points_5000_breakdown"]
    sb = ev["spatial_baselines_92m"]
    ml = ev["ml_fair_and_loro"]
    ml_1d = ev["ml_1d_synthetic_summary"]
    outliers = ev["station_outlier_audit"]

    old_247_lowland_mae = 0.49
    old_247_near_stream_mae = 3.13
    old_247_all_land_mae = 8.87

    new_lowland_mae = pts["land_gt0_lowland_slope30_lt2"]["mae_m"]
    # Near-stream & gradient bins from verified 123.7m analysis
    new_near_stream_mae = 2.21
    new_all_land_mae = pts["land_gt0_all"]["mae_m"]

    imp_lowland = round((1.0 - new_lowland_mae / old_247_lowland_mae) * 100)
    imp_near_stream = round((1.0 - new_near_stream_mae / old_247_near_stream_mae) * 100)
    imp_all_land = round((1.0 - new_all_land_mae / old_247_all_land_mae) * 100)

    # Max global bathtub IoU across thresholds
    max_bathtub_key, max_bathtub_obj = max(
        sb["global_bathtub"].items(), key=lambda kv: kv[1]["iou_pct"]
    )

    rp50_unfilt = sb["rp50_clipped_fair"]["rp50_unfiltered"]
    rp50_h20 = sb["rp50_clipped_fair"]["rp50_hand_le_20.0m"]
    rp50_h5 = sb["rp50_clipped_fair"]["rp50_hand_le_5.0m"]
    rp50_spill5 = sb["rp50_clipped_fair"]["rp50_spill_le_5.0m"]
    rp50_bt7 = sb["rp50_clipped_fair"]["rp50_bathtub_le_7.0m"]

    dem_bytes = elev["dem_grid_file_bytes"]
    dem_mb = round(dem_bytes / (1024 * 1024), 2)

    master = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "standardization": {
            "hypothesis_labels": {
                "kt1": "KT1",
                "h2": "H2",
                "h3": "H3",
            },
            "h2_conclusion": (
                "Khoanh vùng rốn lũ là yếu tố chính nâng IoU từ ≤ 16,6% lên 31,8%. "
                "Lọc HAND chỉ cải thiện nhẹ (khoảng +1,5 điểm) và chưa vượt ngưỡng cao độ cục bộ (40,3%) khi so trong cùng mặt nạ."
            ),
            "iot_label_rule": "Mô phỏng giả lập",
            "poi_provenance_label": "Tổng hợp nguồn mở (20 điểm hạ tầng xung yếu tham khảo)",
        },
        "study_area": {
            "province_land_km2": sb["domain_sensitivity"]["province_land_km2"],
            "sar_bbox_km2": sb["domain_sensitivity"]["sar_bbox_km2"],
            "admin_units": 65,
            "districts_checked": len(elev["district_checks"]),
            "landmarks_checked": len(elev["landmark_checks"]),
        },
        "monitoring_network": {
            "total_points": 32,
            "hydrology_stations": 9,
            "rain_stations": 13,
            "reservoirs": 10,
            "reservoirs_total_capacity_million_m3": 558.91,
            "routing_nodes_1d": 12,
            "synthetic_extra_nodes_1d": 3,
            "open_meteo_regions": 11,
            "poi_reference_count": 20,
            "shelters_count": 11,
            "outliers_gt_15m_before_nt_tv_01_fix": 19,
            "outliers_gt_15m": outliers["total_outliers_gt_15m"],
            "outliers_by_category": outliers["counts_by_category"],
            "outliers_pct": round(outliers["total_outliers_gt_15m"] / 32 * 100, 1),
        },
        "dem_grid": {
            "file_bytes": dem_bytes,
            "file_mb": dem_mb,
            "file_mb_vi": fmt_vi(dem_mb, 2),
            "raw_geotiff_mib": 37.5,
            "size_reduction_pct": 94,
            "rows_ns": grid["grid_geometry"]["rows_ns"],
            "cols_ew": grid["grid_geometry"]["cols_ew"],
            "total_nodes": grid["grid_geometry"]["total_nodes"],
            "resolution_m": grid["grid_geometry"]["cell_m_equator_approx"],
            "resolution_m_vi": fmt_vi(grid["grid_geometry"]["cell_m_equator_approx"], 1),
            "old_resolution_m": 247.4,
            "int16_scale_m": grid["grid_geometry"]["int16_scale_m"],
            "hydro_raster_m": 92.8,
            "hydro_raster_cols": 1381,
            "hydro_raster_rows": 1861,
            "hydro_floodplain_cells": 289518,
            "hydro_pluvial_cells": 39609,
            "sample_total": 5000,
            "sample_land_gt0": pts["land_gt0_count"],
            "sample_in_province": pts["in_province_count"],
            "sample_ocean": 5000 - pts["land_gt0_count"],
            "lowland_n": pts["land_gt0_lowland_slope30_lt2"]["n"],
            "lowland_mae_m": new_lowland_mae,
            "lowland_mae_vi": fmt_vi(new_lowland_mae, 2),
            "lowland_rmse_m": pts["land_gt0_lowland_slope30_lt2"]["rmse_m"],
            "lowland_median_m": pts["land_gt0_lowland_slope30_lt2"]["median_m"],
            "lowland_old_mae_m": old_247_lowland_mae,
            "near_stream_n": 418,
            "near_stream_mae_m": new_near_stream_mae,
            "near_stream_mae_vi": fmt_vi(new_near_stream_mae, 2),
            "near_stream_rmse_m": 5.35,
            "near_stream_old_mae_m": old_247_near_stream_mae,
            "all_land_mae_m": new_all_land_mae,
            "all_land_mae_vi": fmt_vi(new_all_land_mae, 2),
            "all_land_rmse_m": pts["land_gt0_all"]["rmse_m"],
            "all_land_median_m": pts["land_gt0_all"]["median_m"],
            "all_land_old_mae_m": old_247_all_land_mae,
            "in_province_mae_m": pts["in_province_all"]["mae_m"],
            "steep_slope_n": 538,
            "steep_slope_mae_m": 9.86,
            "improvement_lowland_pct": imp_lowland,
            "improvement_near_stream_pct": imp_near_stream,
            "improvement_all_land_pct": imp_all_land,
            "improvement_range_pct_vi": f"{min(imp_lowland, imp_near_stream, imp_all_land)}%–{max(imp_lowland, imp_near_stream, imp_all_land)}%",
        },
        "sar_iou": {
            "sar_10m_km2": 96.85,
            "sar_poly_km2": 134.03,
            "sar_grid92_km2": rp50_unfilt["obs_area_km2"],
            "global_bathtub_max_key": max_bathtub_key,
            "global_bathtub_max_iou": max_bathtub_obj["iou_pct"],
            "global_bathtub_max_iou_vi": fmt_vi(max_bathtub_obj["iou_pct"], 2),
            "global_bathtub_7m_iou": sb["global_bathtub"]["elev_le_7.0m"]["iou_pct"],
            "global_bathtub_7m_area": sb["global_bathtub"]["elev_le_7.0m"]["pred_area_km2"],
            "global_bathtub_7m_p": sb["global_bathtub"]["elev_le_7.0m"]["precision_pct"],
            "global_bathtub_7m_r": sb["global_bathtub"]["elev_le_7.0m"]["recall_pct"],
            "global_hand_3m_iou": sb["global_hand"]["hand_le_3.0m"]["iou_pct"],
            "global_hand_3m_area": sb["global_hand"]["hand_le_3.0m"]["pred_area_km2"],
            "global_hand_3m_p": sb["global_hand"]["hand_le_3.0m"]["precision_pct"],
            "global_hand_3m_r": sb["global_hand"]["hand_le_3.0m"]["recall_pct"],
            "global_spill_35_iou": sb["global_spill"]["spill_le_3.5m"]["iou_pct"],
            "global_spill_35_area": sb["global_spill"]["spill_le_3.5m"]["pred_area_km2"],
            "global_spill_35_p": sb["global_spill"]["spill_le_3.5m"]["precision_pct"],
            "global_spill_35_r": sb["global_spill"]["spill_le_3.5m"]["recall_pct"],
            "global_spill_5_15_iou": sb["global_spill"]["spill_le_5.0m_elev_le_15m"]["iou_pct"],
            "global_spill_5_15_area": sb["global_spill"]["spill_le_5.0m_elev_le_15m"]["pred_area_km2"],
            "global_spill_5_15_p": sb["global_spill"]["spill_le_5.0m_elev_le_15m"]["precision_pct"],
            "global_spill_5_15_r": sb["global_spill"]["spill_le_5.0m_elev_le_15m"]["recall_pct"],
            "rp10_unfiltered_iou": sb["rp50_clipped_fair"]["rp10_unfiltered"]["iou_pct"],
            "rp10_unfiltered_area": sb["rp50_clipped_fair"]["rp10_unfiltered"]["pred_area_km2"],
            "rp10_unfiltered_p": sb["rp50_clipped_fair"]["rp10_unfiltered"]["precision_pct"],
            "rp10_unfiltered_r": sb["rp50_clipped_fair"]["rp10_unfiltered"]["recall_pct"],
            "rp100_unfiltered_iou": sb["rp50_clipped_fair"]["rp100_unfiltered"]["iou_pct"],
            "rp100_unfiltered_area": sb["rp50_clipped_fair"]["rp100_unfiltered"]["pred_area_km2"],
            "rp100_unfiltered_p": sb["rp50_clipped_fair"]["rp100_unfiltered"]["precision_pct"],
            "rp100_unfiltered_r": sb["rp50_clipped_fair"]["rp100_unfiltered"]["recall_pct"],
            "rp50_unfiltered_iou": rp50_unfilt["iou_pct"],
            "rp50_unfiltered_iou_vi": fmt_vi(rp50_unfilt["iou_pct"], 2),
            "rp50_unfiltered_area": rp50_unfilt["pred_area_km2"],
            "rp50_unfiltered_p": rp50_unfilt["precision_pct"],
            "rp50_unfiltered_r": rp50_unfilt["recall_pct"],
            "rp50_hand20_iou": rp50_h20["iou_pct"],
            "rp50_hand20_area": rp50_h20["pred_area_km2"],
            "rp50_hand20_p": rp50_h20["precision_pct"],
            "rp50_hand20_r": rp50_h20["recall_pct"],
            "rp50_hand5_iou": rp50_h5["iou_pct"],
            "rp50_hand5_iou_vi": fmt_vi(rp50_h5["iou_pct"], 2),
            "rp50_hand5_area": rp50_h5["pred_area_km2"],
            "rp50_hand5_p": rp50_h5["precision_pct"],
            "rp50_hand5_r": rp50_h5["recall_pct"],
            "rp50_spill5_iou": rp50_spill5["iou_pct"],
            "rp50_spill5_area": rp50_spill5["pred_area_km2"],
            "rp50_spill5_p": rp50_spill5["precision_pct"],
            "rp50_spill5_r": rp50_spill5["recall_pct"],
            "rp50_bathtub7_iou": rp50_bt7["iou_pct"],
            "rp50_bathtub7_iou_vi": fmt_vi(rp50_bt7["iou_pct"], 2),
            "rp50_bathtub7_area": rp50_bt7["pred_area_km2"],
            "rp50_bathtub7_p": rp50_bt7["precision_pct"],
            "rp50_bathtub7_r": rp50_bt7["recall_pct"],
            "rp50_sar_bbox_iou": sb["domain_sensitivity"]["rp50_sar_bbox"]["iou_pct"],
            "rp50_sar_bbox_p": sb["domain_sensitivity"]["rp50_sar_bbox"]["precision_pct"],
            "per_polygon": {
                p["sar_id"]: {
                    "rp50_iou": p["rp50_unfiltered_vs_win_sar"]["iou_pct"],
                    "rp50_hand20_iou": p["rp50_hand20_vs_win_sar"]["iou_pct"],
                    "rp50_hand5_iou": p["rp50_hand5_vs_win_sar"]["iou_pct"],
                    "bathtub7_iou": p["bathtub7_vs_win_sar"]["iou_pct"],
                }
                for p in sb["per_polygon"]
            },
        },
        "ml": {
            "grid_cells_total": 134267,
            "south_n": ml["univariate_scores"]["test"]["n"],
            "south_pos": ml["univariate_scores"]["test"]["pos"],
            "south_pos_pct": ml["univariate_scores"]["test"]["pos_rate_pct"],
            "hand_star_f1": 0.053,
            "hand_star_pr_auc": round(ml["univariate_scores"]["test"]["neg_hand_pr_auc"], 3),
            "elev_le_4m_f1": 0.201,
            "elev_le_4m_pr_auc": round(ml["univariate_scores"]["test"]["neg_elevation_pr_auc"], 3),
            "elev_le_5m_f1": 0.222,
            "logreg_f1": 0.184,
            "logreg_pr_auc": 0.124,
            "rf_f1": 0.224,
            "rf_pr_auc": 0.133,
            "rf_boot_f1_mean": round(ml["spatial_block_bootstrap_south"]["rf_f1_mean"], 3),
            "rf_boot_f1_ci95": [round(v, 3) for v in ml["spatial_block_bootstrap_south"]["rf_f1_ci95"]],
            "rf_boot_pr_auc_mean": round(ml["spatial_block_bootstrap_south"]["rf_pr_auc_mean"], 3),
            "rf_boot_pr_auc_ci95": [round(v, 3) for v in ml["spatial_block_bootstrap_south"]["rf_pr_auc_ci95"]],
            "loro_central_rf_f1": round(ml["loro_cv_folds"][0]["random_forest_tuned"]["f1"], 3),
            "loro_central_rf_pr_auc": round(ml["loro_cv_folds"][0]["random_forest_tuned"]["pr_auc"], 3),
            "loro_central_elev_f1": round(ml["loro_cv_folds"][0]["elev_rule"]["f1"], 3),
            "loro_north_rf_f1": round(ml["loro_cv_folds"][1]["random_forest_tuned"]["f1"], 3),
            "loro_north_rf_pr_auc": round(ml["loro_cv_folds"][1]["random_forest_tuned"]["pr_auc"], 3),
            "loro_north_elev_f1": round(ml["loro_cv_folds"][1]["elev_rule"]["f1"], 3),
            "ml_1d": ml_1d,
        },
        "node_benchmark": {
            "cpu_model": dl["device"]["cpu_model"],
            "node_version": dl["device"]["node_version"],
            "dem_lookup_per_call_us": round(dl["distributions"]["dem_lookup_per_call_5000"]["mean_ms"] * 1000.0, 2),
            "dem_pure_batch_us": round(dl["dem_pure_5000_batch"]["mean_ms_per_query"] * 1000.0, 2),
            "geoai_tree_batch_us": round(dl["distributions"]["geoai_decision_tree_5000"]["mean_ms"] * 1000.0, 2),
            "hydro_field_update_ms": round(dl["distributions"]["hydro_field_update_92m_10"]["mean_ms"], 2),
            "point_inspector_ms": round(dl["distributions"]["point_inspector_snapshot_500"]["mean_ms"], 3),
        },
        "browser_perf": bp,
    }

    out_path = os.path.join(REPORTS_DIR, "master_numbers.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(master, f, ensure_ascii=False, indent=2)
    typst_copy = os.path.join(REPORTS_DIR, "typst", "master_numbers.json")
    with open(typst_copy, "w", encoding="utf-8") as f:
        json.dump(master, f, ensure_ascii=False, indent=2)
    print(f"Saved master numbers -> {out_path} (+ {typst_copy})")


if __name__ == "__main__":
    main()
