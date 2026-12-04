"""
Module: export_onnx.py
Nhiệm vụ: Chuyển đổi mô hình PyTorch FloodLSTM hoặc Scikit-Learn sang định dạng ONNX (< 5 MB)
để nhúng trực tiếp vào runtime WebGL / Node.js của hệ thống FVM 3D.
Hỗ trợ đầu ra đa mốc dự báo 3 ngày tương lai (+72h) kết hợp đặc trưng 1 ngày quá khứ (-24h).
"""

import os
import sys

def export_to_onnx(station_id="KH-TV-01", output_onnx=None):
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    models_dir = os.path.join(base_dir, "models")
    os.makedirs(models_dir, exist_ok=True)
    
    if output_onnx is None:
        output_onnx = os.path.join(models_dir, f"lstm_flood_{station_id}.onnx")
        
    try:
        import torch
        from train_lstm import FloodLSTM, train_lstm_station
    except ImportError:
        print("[!] Lưu ý: Thư viện PyTorch ('torch') chưa được cài đặt trong môi trường này.")
        print("    Để xuất mô hình PyTorch LSTM sang ONNX, vui lòng chạy: pip install torch onnx onnxruntime")
        print(f"    Hiện tại bạn có thể sử dụng mô hình Gradient Boosting đã lưu tại: models/xgboost_flood_{station_id}.joblib")
        return False
        
    pt_file = os.path.join(models_dir, f"lstm_flood_{station_id}.pt")
    if not os.path.exists(pt_file):
        print(f"[*] Chưa tìm thấy checkpoint {pt_file}, bắt đầu huấn luyện nhanh...")
        train_lstm_station(station_id, epochs=5)
        
    checkpoint = torch.load(pt_file)
    input_dim = checkpoint["input_dim"]
    output_dim = checkpoint["output_dim"]
    
    model = FloodLSTM(input_dim=input_dim, output_dim=output_dim)
    model.load_state_dict(checkpoint["state_dict"])
    model.eval()
    
    # Tạo tensor đầu vào giả định (batch_size=1, input_dim)
    dummy_input = torch.randn(1, input_dim, dtype=torch.float32)
    
    torch.onnx.export(
        model,
        dummy_input,
        output_onnx,
        export_params=True,
        opset_version=14,
        do_constant_folding=True,
        input_names=["weather_lag_features"],
        output_names=["predicted_water_levels_multi_horizon"],
        dynamic_axes={
            "weather_lag_features": {0: "batch_size"},
            "predicted_water_levels_multi_horizon": {0: "batch_size"}
        }
    )
    
    file_size_kb = os.path.getsize(output_onnx) / 1024
    print(f"\n[✓] Xuất thành công mô hình ONNX: {output_onnx}")
    print(f"    Dung lượng file: {file_size_kb:.2f} KB (Dự báo {output_dim} mốc tương lai tới +72h, trễ -24h)")
    return True

if __name__ == "__main__":
    export_to_onnx("KH-TV-01")
