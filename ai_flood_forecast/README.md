# 🌊 FVM 3D - BỘ CÔNG CỤ HUẤN LUYỆN AI DỰ BÁO NGẬP LỤT (PHƯƠNG ÁN 1 V2.0)

> **Mô hình**: Decoupled 1D Multi-Station AI + 2D HAND Water Surface Elevation Interpolation  
> **Khung thời gian trượt 96 giờ**: **1 ngày trong quá khứ (-24h)** $\to$ **Hiện tại (0h)** $\to$ **3 ngày trong tương lai (+72h)**  
> **Phạm vi mạng lưới trạm**: **12 trạm thủy văn trọng yếu** phủ kín 4 lưu vực sông lớn liên tỉnh Khánh Hòa & Ninh Thuận:
> - Lưu vực Sông Cái Nha Trang (Đồng Trăng, Diên Khánh, Vĩnh Phương, Suối Dầu)
> - Lưu vực Sông Dinh Ninh Hòa (Đá Bàn, Ninh Hòa)
> - Lưu vực Sông Cái Phan Rang (Sông Pha, Tân Mỹ, Phan Rang)
> - Lưu vực Sông Lu & Ven biển Cực Nam (Phước Hà, Ba Tháp, Quán Thẻ / Cà Ná)
> - Lưu vực Vạn Ninh - Cực Bắc (Vạn Giã)
> 
> **Ưu điểm vượt trội**:
> - **Cửa sổ thời gian 96h toàn diện**: Tái hiện thực đo 24h quá khứ (Hindcast & Model Warm-up/Error Feedback) kết hợp dự báo 72h tới (3 ngày).
> - **Dữ liệu cực kỳ nhỏ gọn**: Toàn bộ dataset $< 45\text{ MB}$, mô hình ONNX $< 2\text{ MB}$, thời gian suy luận $< 50\text{ ms}$ trên trình duyệt WebGL.
> - **Độ chính xác vật lý cao**: Đảm bảo tính nhất quán 100% nhờ giải thuật trừ địa hình HAND $\le 20\text{m}$ trên DEM $50\text{m}$.

---

## 📁 Cấu trúc thư mục

```text
ai_flood_forecast/
├── README.md                          # Tài liệu hướng dẫn sử dụng phiên bản v2.0
├── requirements.txt                   # Thư viện Python cần cài đặt
├── data/
│   ├── stations/
│   │   └── stations_config.json       # Tọa độ, cấp báo động, lưu vực 12 trạm thủy văn & khung 96h
│   ├── raw/                           # Chứa file mưa lịch sử & cửa sổ trượt tải từ Open-Meteo
│   └── processed/                     # Chứa dataset đã tạo features time-lag (-24h) và horizons (+72h)
├── models/                            # Nơi lưu trữ checkpoint (.pt, .joblib, .onnx)
└── src/
    ├── data_collector.py              # Tải dữ liệu mưa lịch sử & cửa sổ trượt (past_days=1, forecast_days=3)
    ├── dataset_builder.py             # Tạo đặc trưng trễ quá khứ 24h, tích lũy mưa 72h và 8 mốc dự báo
    ├── evaluate.py                    # Đánh giá chỉ số thủy văn quốc tế (NSE, RMSE, MAE, R2, Peak Error)
    ├── train_xgboost.py               # Huấn luyện mô hình Gradient Boosting / XGBoost đa ngõ ra (+1h..+72h)
    ├── train_lstm.py                  # Huấn luyện mạng nơ-ron hồi quy chuỗi thời gian PyTorch LSTM
    └── export_onnx.py                 # Xuất sang định dạng ONNX (< 2 MB) để chạy trực tiếp trên WebGL
```

---

## ⏱️ Khung Thời Gian Trượt 96 Giờ (Temporal Sliding Window)

```mermaid
timeline
    title Khung Mô Phỏng & Dự Báo Lũ 96 Giờ (FVM 3D)
    section Quá khứ 1 ngày (-24h)
        T-24h .. T-12h : Mưa tích lũy diện rộng, đất bão hòa (Antecedent Soil Moisture)
        T-6h .. T-1h   : Nước suối nhánh dâng, dòng chảy tập trung, đối chiếu số liệu quan trắc thực đo
    section Thời điểm hiện tại (T0)
        T0 : Nowcast thời gian thực, đồng bộ trạm cảm biến, hiệu chỉnh sai số (Error Feedback)
    section Tương lai Ngày 1 (+1h..+24h)
        T+1h .. T+6h   : Ứ đọng đô thị, dâng đầy lòng dẫn, đạt Báo động 1
        T+12h .. T+24h : Nước tràn đê bãi bồi, đạt Báo động 2 & đỉnh lũ lưu vực Báo động 3
    section Tương lai Ngày 2 & 3 (+36h..+72h)
        T+36h .. T+48h : Đỉnh lũ hồ chứa xả tràn kết hợp triều cường vùng cửa biển
        T+60h .. T+72h : Lũ rút dần, thông thoáng lòng dẫn, hạ mức rủi ro an toàn
```

---

## 🚀 Hướng dẫn chạy từng bước (Quickstart)

### 1. Cài đặt môi trường Python
Khuyến nghị sử dụng Python 3.10 hoặc 3.11:
```bash
cd d:\projects\FVM\ai_flood_forecast
pip install -r requirements.txt
```

---

### 2. Thu thập dữ liệu khí tượng Open-Meteo
Lệnh này sẽ tự động đọc tọa độ 12 trạm trong `stations_config.json`:
- Tải chuỗi lịch sử ERA5-Land (huấn luyện).
- Hoặc lấy cửa sổ trượt thời gian thực 96 giờ (`past_days=1`, `forecast_days=3`):
```bash
python src/data_collector.py
```

---

### 3. Tạo ma trận đặc trưng & nhãn dự báo
Tạo các đặc trưng trễ quá khứ $-1\text{h} \dots -24\text{h}$, lượng mưa tích lũy $3\text{h}, 6\text{h}, 12\text{h}, 24\text{h}, 48\text{h}, 72\text{h}$ và 8 nhãn dự báo $+1\text{h}, +3\text{h}, +6\text{h}, +12\text{h}, +24\text{h}, +36\text{h}, +48\text{h}, +72\text{h}$:
```bash
python src/dataset_builder.py
```

---

### 4. Huấn luyện mô hình
* **Huấn luyện mô hình Gradient Boosting / XGBoost**:
  ```bash
  python src/train_xgboost.py
  ```
* **Huấn luyện mạng nơ-ron PyTorch LSTM**:
  ```bash
  python src/train_lstm.py
  ```

---

### 5. Xuất mô hình ONNX để nhúng vào FVM WebGL
```bash
python src/export_onnx.py
```
File `models/lstm_flood_KH-TV-01.onnx` sẽ được tạo ra với kích thước $\approx 400 - 800\text{ KB}$, sẵn sàng để Web runtime (`src/services/`) nạp và suy luận ngay trên trình duyệt máy khách với độ trễ $< 50\text{ ms}$.
