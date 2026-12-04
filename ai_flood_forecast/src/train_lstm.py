"""
Module: train_lstm.py
Nhiệm vụ: Huấn luyện mạng nơ-ron hồi quy LSTM (PyTorch) cho chuỗi thời gian mực nước sông
có khả năng bắt được tương quan phi tuyến và hiệu ứng tích tụ lũ của lưu vực.
Hỗ trợ đa mốc dự báo tương lai tới 72h và đặc trưng trễ quá khứ 24h.
"""

import os
import json
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader
from evaluate import evaluate_hydrological_model
from dataset_builder import load_df, create_training_dataset

class FloodTimeSeriesDataset(Dataset):
    def __init__(self, X, Y):
        self.X = torch.tensor(X, dtype=torch.float32)
        self.Y = torch.tensor(Y, dtype=torch.float32)

    def __len__(self):
        return len(self.X)

    def __getitem__(self, idx):
        return self.X[idx], self.Y[idx]

class FloodLSTM(nn.Module):
    def __init__(self, input_dim, hidden_dim=64, num_layers=2, output_dim=8):
        super(FloodLSTM, self).__init__()
        self.lstm = nn.LSTM(
            input_size=input_dim,
            hidden_size=hidden_dim,
            num_layers=num_layers,
            batch_first=True,
            dropout=0.2 if num_layers > 1 else 0.0
        )
        self.fc = nn.Sequential(
            nn.Linear(hidden_dim, 32),
            nn.ReLU(),
            nn.Linear(32, output_dim)
        )

    def forward(self, x):
        # x shape: (batch_size, seq_len, input_dim) hoặc (batch_size, input_dim)
        if len(x.shape) == 2:
            x = x.unsqueeze(1)
        out, _ = self.lstm(x)
        out = out[:, -1, :] # Lấy bước thời gian cuối
        out = self.fc(out)
        return out

def train_lstm_station(station_id="KH-TV-01", epochs=20, batch_size=64, lr=0.003):
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    dataset_path_no_ext = os.path.join(base_dir, "data", "processed", f"dataset_{station_id}")
    
    df = load_df(dataset_path_no_ext)
    if df is None:
        df = create_training_dataset(station_id)
        
    target_cols = [c for c in df.columns if c.startswith("target_h_plus_")]
    feature_cols = [c for c in df.columns if c not in target_cols and c != "timestamp"]
    
    X = df[feature_cols].values
    Y = df[target_cols].values
    
    # Chuẩn hóa Z-score
    mean_X, std_X = np.mean(X, axis=0), np.std(X, axis=0) + 1e-6
    X_norm = (X - mean_X) / std_X
    
    split_idx = int(len(X) * 0.75)
    train_loader = DataLoader(FloodTimeSeriesDataset(X_norm[:split_idx], Y[:split_idx]), batch_size=batch_size, shuffle=True)
    test_X = torch.tensor(X_norm[split_idx:], dtype=torch.float32)
    test_Y = Y[split_idx:]
    
    model = FloodLSTM(input_dim=len(feature_cols), hidden_dim=64, num_layers=2, output_dim=len(target_cols))
    optimizer = torch.optim.Adam(model.parameters(), lr=lr)
    criterion = nn.MSELoss()
    
    print(f"[*] Bắt đầu huấn luyện mạng LSTM cho trạm {station_id} (Dự báo 3 ngày tương lai, trễ 1 ngày quá khứ)...")
    model.train()
    for ep in range(epochs):
        total_loss = 0.0
        for b_x, b_y in train_loader:
            optimizer.zero_grad()
            preds = model(b_x)
            loss = criterion(preds, b_y)
            loss.backward()
            optimizer.step()
            total_loss += loss.item() * len(b_x)
            
        epoch_loss = total_loss / split_idx
        if (ep + 1) % 5 == 0 or ep == 0:
            print(f"  Epoch [{ep+1}/{epochs}] - Loss MSE: {epoch_loss:.4f}")
            
    # Đánh giá trên tập kiểm tra
    model.eval()
    with torch.no_grad():
        preds = model(test_X).numpy()
        
    print("\n" + "=" * 75)
    print(f"📊 KẾT QUẢ ĐÁNH GIÁ MẠNG LSTM ({station_id}) - KHUNG 3 NGÀY (+72H)")
    print("=" * 75)
    for i, col in enumerate(target_cols):
        h_label = col.replace("target_h_plus_", "+")
        rep = evaluate_hydrological_model(test_Y[:, i], preds[:, i], horizon_label=h_label)
        print(f"Mốc {rep['horizon']:<5}: NSE = {rep['NSE']:<6} | RMSE = {rep['RMSE_m']}m | R2 = {rep['R2']}")
        
    # Lưu trọng số
    models_dir = os.path.join(base_dir, "models")
    os.makedirs(models_dir, exist_ok=True)
    pt_file = os.path.join(models_dir, f"lstm_flood_{station_id}.pt")
    torch.save({
        "state_dict": model.state_dict(),
        "input_dim": len(feature_cols),
        "output_dim": len(target_cols),
        "mean_X": mean_X,
        "std_X": std_X,
        "feature_names": feature_cols,
        "target_names": target_cols
    }, pt_file)
    print(f"[✓] Đã lưu mô hình PyTorch tại: {pt_file}")
    return model

if __name__ == "__main__":
    train_lstm_station("KH-TV-01", epochs=15)
