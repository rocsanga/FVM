"""
Module: evaluate.py
Nhiệm vụ: Tính toán các chỉ số kiểm định chất lượng mô hình thủy văn theo tiêu chuẩn quốc tế:
- Nash-Sutcliffe Efficiency (NSE)
- Root Mean Square Error (RMSE)
- Mean Absolute Error (MAE)
- Peak Water Level Error (Sai số đỉnh lũ)
"""

import numpy as np

def compute_nse(y_true, y_pred):
    """
    Hệ số hiệu quả Nash-Sutcliffe (NSE):
    NSE = 1 - (sum((y_true - y_pred)^2) / sum((y_true - mean(y_true))^2))
    - NSE >= 0.85: Xuất sắc (Very Good)
    - 0.70 <= NSE < 0.85: Tốt (Good)
    - 0.50 <= NSE < 0.70: Chấp nhận được (Satisfactory)
    - NSE < 0.50: Kém (Unsatisfactory)
    """
    numerator = np.sum((y_true - y_pred) ** 2)
    denominator = np.sum((y_true - np.mean(y_true)) ** 2)
    if denominator == 0:
        return 1.0 if numerator == 0 else -np.inf
    return 1.0 - (numerator / denominator)

def compute_rmse(y_true, y_pred):
    return np.sqrt(np.mean((y_true - y_pred) ** 2))

def compute_mae(y_true, y_pred):
    return np.mean(np.abs(y_true - y_pred))

def compute_r2(y_true, y_pred):
    correlation_matrix = np.corrcoef(y_true, y_pred)
    correlation = correlation_matrix[0, 1]
    return correlation ** 2

def evaluate_hydrological_model(y_true, y_pred, horizon_label="+1h"):
    """
    Xuất báo cáo đánh giá toàn diện cho một mốc dự báo.
    """
    nse = compute_nse(y_true, y_pred)
    rmse = compute_rmse(y_true, y_pred)
    mae = compute_mae(y_true, y_pred)
    r2 = compute_r2(y_true, y_pred)
    
    # Đánh giá đỉnh lũ
    peak_true = np.max(y_true)
    peak_pred = np.max(y_pred)
    peak_error = peak_pred - peak_true
    
    status = "XUẤT SẮC" if nse >= 0.85 else ("TỐT" if nse >= 0.70 else "CẦN CẢI THIỆN")
    
    report = {
        "horizon": horizon_label,
        "NSE": round(float(nse), 4),
        "RMSE_m": round(float(rmse), 4),
        "MAE_m": round(float(mae), 4),
        "R2": round(float(r2), 4),
        "Peak_True_m": round(float(peak_true), 2),
        "Peak_Pred_m": round(float(peak_pred), 2),
        "Peak_Error_m": round(float(peak_error), 2),
        "Status": status
    }
    return report

if __name__ == "__main__":
    # Test mẫu
    y_t = np.array([3.2, 3.5, 4.8, 6.5, 8.2, 7.4, 5.1, 4.0, 3.5])
    y_p = np.array([3.1, 3.6, 4.7, 6.3, 8.0, 7.3, 5.0, 4.1, 3.4])
    print("Mẫu đánh giá chỉ số thủy văn:")
    print(evaluate_hydrological_model(y_t, y_p, "+3h"))
