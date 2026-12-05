# BÁO CÁO MÔ TẢ DỮ LIỆU THU THẬP & XỬ LÝ — PHÂN HỆ `ai_flood_forecast`

> **Hệ thống**: FVM 3D — Dự báo ngập lụt đa trạm thủy văn khu vực Khánh Hòa & Ninh Thuận (Phiên bản 2.0)  
> **Thư mục đối tượng**: [`ai_flood_forecast/`](file:///D:/projects/FVM/ai_flood_forecast)  
> **Phạm vi báo cáo**: Mô tả cấu hình mạng lưới trạm, dữ liệu khí tượng thu thập thực tế từ Open-Meteo (`data/raw/`), dữ liệu đặc trưng huấn luyện (`data/processed/`), mức độ liên thông tới mô hình (`models/`) và các giới hạn hiện tại.

---

## 1. Tổng Quan Quy Mô & Cấu Trúc Dữ Liệu

Phân hệ `ai_flood_forecast` cung cấp chuỗi dữ liệu khí tượng – thủy văn theo giờ cho **12 trạm thủy văn trọng yếu** thuộc **2 tỉnh Khánh Hòa (7 trạm) và Ninh Thuận (5 trạm)**, áp dụng khung thời gian trượt **96 giờ** (`-24h` quá khứ $\rightarrow$ `0h` hiện tại $\rightarrow$ `+72h` tương lai).

| Thành phần dữ liệu | Đường dẫn | Số tệp | Tổng dung lượng | Trạng thái dữ liệu |
| :--- | :--- | :---: | :---: | :--- |
| Cấu hình mạng lưới trạm | [`data/stations/stations_config.json`](file:///D:/projects/FVM/ai_flood_forecast/data/stations/stations_config.json) | 1 | 8.690 bytes (~8,49 KB) | Khai báo đầy đủ 12 trạm, khung 96h |
| Dữ liệu thô (cửa sổ trượt 96h) | [`data/raw/`](file:///D:/projects/FVM/ai_flood_forecast/data/raw) | 12 CSV | 38.692 bytes (~37,79 KB) | Dữ liệu thực tế từ Open-Meteo Forecast API |
| Dữ liệu đã xử lý (huấn luyện) | [`data/processed/`](file:///D:/projects/FVM/ai_flood_forecast/data/processed) | 12 CSV | 43.811.922 bytes (~41,78 MB) | Chuỗi 2022–2023 tổng hợp + 34 cột đặc trưng/nhãn |
| Trọng số & kết quả mô hình | [`models/`](file:///D:/projects/FVM/ai_flood_forecast/models) | 14 (12 `.joblib`, 2 `.json`) | 37.247.165 bytes (~35,52 MB) | Đã huấn luyện HistGradientBoosting + Ridge |

### Luồng thu thập và xử lý dữ liệu hiện tại

```mermaid
flowchart TD
    A["stations_config.json<br/>(12 trạm, tọa độ & báo động)"] --> B["src/data_collector.py"]
    A --> D["src/dataset_builder.py"]

    B -->|"fetch_sliding_window_weather()<br/>Open-Meteo Forecast API"| C["data/raw/sliding_window_96h_*.csv<br/>(96 giờ: 22–25/11/2026)"]
    B -.->|"collect_all_stations() - chưa chạy<br/>Open-Meteo Archive API (ERA5-Land)"| E["rain_history_*.csv<br/>(Chưa tồn tại trong data/raw/)"]

    E -.->|"Không tìm thấy file → Fallback"| D
    D -->|"Sinh mưa giả lập (seed theo ID trạm)<br/>+ Unit Hydrograph + 25 features + 8 targets"| F["data/processed/dataset_*.csv<br/>(17.424 dòng × 34 cột / trạm)"]

    F --> G["src/train_xgboost.py<br/>(75% Train / 25% Test)"]
    G --> H["models/xgboost_flood_*.joblib<br/>multi_station_forecast_weights.json<br/>all_stations_evaluation_report.json"]
    H --> I["src/services/aiFloodInferenceService.ts<br/>(Suy luận Web Runtime)"]
```

---

## 2. Cấu Hình Mạng Lưới 12 Trạm Thủy Văn (`data/stations/`)

Tệp [`stations_config.json`](file:///D:/projects/FVM/ai_flood_forecast/data/stations/stations_config.json) (phiên bản `2.0.0`) định nghĩa cấu trúc khung thời gian và danh mục 12 trạm chuẩn:

- **Khung thời gian (`temporal_window`)**:
  - Quá khứ (`past_days: 1`, `past_hours: 24`): các mốc hindcast `-24, -18, -12, -6, -3, -1` giờ.
  - Tương lai (`forecast_days: 3`, `forecast_hours: 72`): 8 mốc dự báo `+1, +3, +6, +12, +24, +36, +48, +72` giờ.
  - Tổng cửa sổ trượt: `96` giờ.

### Bảng danh mục 12 trạm thủy văn

| Mã trạm | Tên trạm | Tỉnh | Lưu vực / Sông | Tọa độ `[Lon, Lat]` | Cao độ (`m`) | BĐ1 / BĐ2 / BĐ3 (`m`) | Đỉnh lũ LS (`m` / năm) | Lưu lượng TK ($\text{m}^3/\text{s}$) |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `KH-TV-01` | Trạm Đồng Trăng | Khánh Hòa | Sông Cái Nha Trang (thượng lưu) | `[108.8167, 12.2533]` | 112,0 | 5,5 / 7,0 / 8,5 | 12,18 (2017) | 650 |
| `KH-TV-02` | Trạm Ninh Hòa | Khánh Hòa | Sông Dinh Ninh Hòa | `[109.1167, 12.4883]` | 14,0 | 4,5 / 5,5 / 6,5 | 6,88 (2016) | 480 |
| `KH-TV-03` | Trạm Diên Khánh | Khánh Hòa | Sông Cái Nha Trang (trung lưu) | `[109.0317, 12.2133]` | 8,0 | 4,8 / 5,8 / 6,8 | 7,45 (2017) | 850 |
| `KH-TV-04` | Trạm Vĩnh Phương | Khánh Hòa | Sông Cái Nha Trang (hạ lưu) | `[109.1400, 12.1783]` | 3,0 | 3,5 / 4,5 / 5,5 | 5,92 (2020) | 1.200 |
| `KH-TV-05` | Trạm Suối Dầu | Khánh Hòa | Sông Suối Dầu (nhánh Sông Cái) | `[109.0874, 12.1850]` | 18,0 | 4,0 / 5,2 / 6,5 | 7,10 (2017) | 420 |
| `KH-TV-06` | Trạm Đá Bàn | Khánh Hòa | Sông Lốt (thượng lưu Sông Dinh) | `[109.1006, 12.6517]` | 42,0 | 44,0 / 46,5 / 48,5 | 49,20 (2016) | 650 |
| `KH-TV-07` | Trạm Vạn Giã | Khánh Hòa | Sông Vạn Lương | `[109.2150, 12.6950]` | 6,0 | 3,0 / 4,2 / 5,5 | 6,15 (2017) | 280 |
| `NT-TV-01` | Trạm Phan Rang | Ninh Thuận | Sông Cái Phan Rang (hạ lưu) | `[108.9750, 11.9767]` | 5,0 | 5,0 / 6,5 / 8,0 | 8,65 (2010) | 1.500 |
| `NT-TV-02` | Trạm Tân Mỹ | Ninh Thuận | Sông Cái Phan Rang (trung lưu) | `[108.8400, 11.8633]` | 71,0 | 6,0 / 8,0 / 10,0 | 11,20 (2010) | 1.100 |
| `NT-TV-03` | Trạm Phước Hà | Ninh Thuận | Sông Lu | `[108.7067, 11.6317]` | 48,0 | 3,5 / 4,8 / 6,0 | 6,72 (2022) | 420 |
| `NT-TV-04` | Trạm Ba Tháp | Ninh Thuận | Sông Lu (hạ lưu) | `[109.0283, 11.5450]` | 7,0 | 2,5 / 3,5 / 4,5 | 5,10 (2016) | 350 |
| `NT-TV-05` | Trạm Quán Thẻ | Ninh Thuận | Suối Quán Thẻ (ven biển Thuận Nam) | `[108.9167, 11.4500]` | 12,0 | 2,0 / 3,0 / 4,0 | 4,35 (2021) | 180 |

---

## 3. Dữ Liệu Khí Tượng Thu Thập Từ Open-Meteo (`data/raw/`)

### 3.1. Cơ chế thu thập (`src/data_collector.py`)

Module [`data_collector.py`](file:///D:/projects/FVM/ai_flood_forecast/src/data_collector.py) sử dụng thư viện chuẩn Python (`urllib.request`) kết hợp `pandas` để gọi trực tiếp Open-Meteo API với múi giờ `Asia/Bangkok`:

1. **Hàm thực thi mặc định (`collect_sliding_window_all_stations`)**:
   - Endpoint: `https://api.open-meteo.com/v1/forecast`
   - Tham số: `hourly=precipitation,temperature_2m,relative_humidity_2m`, `past_days=1`, `forecast_days=3`, `timezone=Asia/Bangkok`.
   - Độ trễ giữa các request: `0,3` giây (`time.sleep(0.3)`).
   - Định dạng lưu: ưu tiên `.parquet`, fallback sang `.csv` nếu không có `pyarrow` (`save_df()`). Trên thực tế toàn bộ 12 tệp đã lưu ở dạng `.csv`.
2. **Hàm thu thập lịch sử dài hạn (`collect_all_stations` / `fetch_historical_weather`)**:
   - Endpoint: `https://archive-api.open-meteo.com/v1/archive` (dữ liệu ERA5-Land theo giờ, mặc định `2022-01-01` đến `2023-12-31`).
   - **Hiện trạng**: Hàm này chưa được chạy để xuất các tệp `rain_history_<station_id>.csv` vào `data/raw/`.

### 3.2. Cấu trúc dữ liệu thô (`sliding_window_96h_<station_id>.csv`)

Mỗi tệp gồm **96 bản ghi theo giờ** từ `2026-11-22 00:00:00` đến `2026-11-25 23:00:00` (thu thập lúc `2026-11-23 20:57`) với **4 cột**:

| Tên cột | Kiểu dữ liệu | Đơn vị | Mô tả |
| :--- | :--- | :---: | :--- |
| `timestamp` | `str` (YYYY-MM-DD HH:MM:SS) | Giờ địa phương (`Asia/Bangkok`) | Mốc thời gian theo giờ liên tục trong cửa sổ 96h |
| `precipitation_mm` | `float64` | $\text{mm/h}$ | Lượng mưa theo giờ |
| `temperature_c` | `float64` | $^\circ\text{C}$ | Nhiệt độ không khí ở độ cao $2\text{m}$ (`temperature_2m`) |
| `humidity_pct` | `int64` | $\%$ | Độ ẩm tương đối ở độ cao $2\text{m}$ (`relative_humidity_2m`) |

### 3.3. Thống kê chi tiết 12 tệp dữ liệu thô hiện có

Toàn bộ 12 tệp đều hoàn chỉnh, **0 giá trị bị thiếu (`nulls = 0`)**:

| Tệp dữ liệu | Dung lượng (bytes) | Số dòng × cột | Tổng mưa 96h (`mm`) | Mưa max (`mm/h`) | Nhiệt độ Min–Max ($^\circ\text{C}$) | Độ ẩm Min–Max ($\%$) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| [`sliding_window_96h_KH-TV-01.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/raw/sliding_window_96h_KH-TV-01.csv) | 3.223 | 96 × 4 | 15,4 | 1,1 | 22,1 – 31,0 | 56 – 94 |
| [`sliding_window_96h_KH-TV-02.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/raw/sliding_window_96h_KH-TV-02.csv) | 3.225 | 96 × 4 | 3,0 | 0,4 | 22,6 – 30,2 | 67 – 100 |
| [`sliding_window_96h_KH-TV-03.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/raw/sliding_window_96h_KH-TV-03.csv) | 3.223 | 96 × 4 | 12,3 | 0,7 | 22,4 – 30,8 | 60 – 99 |
| [`sliding_window_96h_KH-TV-04.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/raw/sliding_window_96h_KH-TV-04.csv) | 3.237 | 96 × 4 | 14,7 | 1,0 | 19,1 – 27,2 | 62 – 100 |
| [`sliding_window_96h_KH-TV-05.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/raw/sliding_window_96h_KH-TV-05.csv) | 3.223 | 96 × 4 | 10,0 | 0,9 | 21,4 – 29,1 | 63 – 98 |
| [`sliding_window_96h_KH-TV-06.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/raw/sliding_window_96h_KH-TV-06.csv) | 3.223 | 96 × 4 | 1,1 | 0,2 | 22,9 – 30,1 | 65 – 96 |
| [`sliding_window_96h_KH-TV-07.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/raw/sliding_window_96h_KH-TV-07.csv) | 3.223 | 96 × 4 | 1,1 | 0,2 | 23,2 – 30,5 | 65 – 96 |
| [`sliding_window_96h_NT-TV-01.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/raw/sliding_window_96h_NT-TV-01.csv) | 3.223 | 96 × 4 | 5,7 | 0,4 | 20,5 – 28,5 | 62 – 99 |
| [`sliding_window_96h_NT-TV-02.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/raw/sliding_window_96h_NT-TV-02.csv) | 3.223 | 96 × 4 | 1,2 | 0,5 | 20,8 – 32,3 | 49 – 85 |
| [`sliding_window_96h_NT-TV-03.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/raw/sliding_window_96h_NT-TV-03.csv) | 3.223 | 96 × 4 | 1,2 | 0,2 | 22,0 – 30,6 | 54 – 93 |
| [`sliding_window_96h_NT-TV-04.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/raw/sliding_window_96h_NT-TV-04.csv) | 3.223 | 96 × 4 | 0,6 | 0,2 | 23,5 – 32,1 | 50 – 94 |
| [`sliding_window_96h_NT-TV-05.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/raw/sliding_window_96h_NT-TV-05.csv) | 3.223 | 96 × 4 | 0,7 | 0,2 | 23,4 – 31,2 | 52 – 93 |

---

## 4. Dữ Liệu Huấn Luyện Đã Xử Lý (`data/processed/`)

### 4.1. Nguồn gốc và quy trình sinh dữ liệu (`src/dataset_builder.py`)

Tập dữ liệu `dataset_<station_id>.csv` được tạo bởi [`dataset_builder.py`](file:///D:/projects/FVM/ai_flood_forecast/src/dataset_builder.py) (thời điểm ghi nhận `2026-11-23 20:57`). **Điểm kỹ thuật quan trọng cần lưu ý**:

1. **Nhánh fallback tạo mưa giả lập**: Do chưa có tệp `data/raw/rain_history_<station_id>.csv` (từ Open-Meteo Archive API), hàm `create_training_dataset()` đã tự động sinh chuỗi mưa giờ trong giai đoạn `2022-01-01 00:00:00` đến `2023-12-31 23:00:00` (`17.520` giờ), dùng `seed = abs(hash(station_id)) % (2**31)`:
   - $92\%$ số giờ có lượng mưa $0\text{ mm}$.
   - $8\%$ số giờ có mưa theo phân phối mũ với tham số `scale = 16.0` (làm tròn 1 chữ số thập phân). Vì thế tổng lượng mưa tích lũy 2 năm trong tập processed dao động rất cao (`20.357,9` – `22.957,0 mm`) và mang tính nhiễu trắng độc lập từng giờ.
2. **Mô phỏng mực nước tổng hợp (`generate_synthetic_water_level`)**: Do không có cột `water_level_m` quan trắc thực đo, mực nước được tính bằng phương trình xấp xỉ tích chập thủy văn:
   $$H_t = H_{\text{base}} + (H_{t-1} - H_{\text{base}}) \cdot 0{,}915 + R_t \cdot 0{,}075$$
   trong đó $H_{\text{base}} = \max(1{,}0,\ \text{round}(\text{BĐ1} \times 0{,}45,\ 2))$ và $R_t$ là lượng mưa giờ.
3. **Cắt biên sau dịch trễ (`dropna`)**:
   - Tạo biến trễ tối đa $-24\text{h}$ (`shift(24)`) $\rightarrow$ mất 24 dòng đầu (`2022-01-01`).
   - Tạo nhãn dự báo tối đa $+72\text{h}$ (`shift(-72)`) $\rightarrow$ mất 72 dòng cuối (`2023-12-29` – `2023-12-31`).
   - Số mẫu sạch còn lại: $17.520 - 96 = \mathbf{17.424\text{ mẫu/trạm}}$, từ `2022-01-02 00:00:00` đến `2023-12-28 23:00:00`, **0 giá trị null**.

### 4.2. Schema 34 cột của `dataset_<station_id>.csv`

Khác với dữ liệu thô (có `temperature_c` và `humidity_pct`), dữ liệu huấn luyện hiện chỉ trích xuất biến mưa và mực nước (gồm **1 cột thời gian + 25 đặc trưng đầu vào + 8 nhãn đầu ra**):

| Nhóm cột | Số lượng | Danh sách tên cột | Mô tả |
| :--- | :---: | :--- | :--- |
| Thời gian | 1 | `timestamp` | Dấu thời gian theo giờ (`2022-01-02 00:00:00` $\rightarrow$ `2023-12-28 23:00:00`) |
| Mưa hiện tại & trễ quá khứ | 9 | `precipitation_mm`, `rain_lag_1h`, `2h`, `3h`, `4h`, `6h`, `12h`, `18h`, `24h` | Lượng mưa tại $t$ và độ trễ 1h–24h trước đó ($\text{mm/h}$) |
| Mưa tích lũy & cực đại | 8 | `rain_acc_3h`, `6h`, `12h`, `24h`, `48h`, `72h`; `rain_max_6h`, `rain_max_24h` | Tổng trượt (rolling sum) 3h–72h và cực đại trượt 6h/24h ($\text{mm}$) |
| Mực nước hiện tại & trễ quá khứ | 8 | `water_level_m`, `h_past_lag_1h`, `2h`, `3h`, `6h`, `12h`, `18h`, `24h` | Mực nước tại $t$ và trạng thái quá khứ 1h–24h ($\text{m}$) |
| Nhãn dự báo đa mốc | 8 | `target_h_plus_1h`, `3h`, `6h`, `12h`, `24h`, `36h`, `48h`, `72h` | Mực nước mục tiêu tại $t + 1\text{h} \dots t + 72\text{h}$ ($\text{m}$) |

### 4.3. Thống kê 12 tệp dữ liệu đã xử lý

Mỗi tệp có kích thước **17.424 dòng × 34 cột**, **0 giá trị null**:

| Tệp dữ liệu | Dung lượng (`MB`) | Tổng mưa 2 năm tổng hợp (`mm`) | Mưa giờ max (`mm/h`) | Mực nước Min (`m`) | Mực nước Max (`m`) | Mực nước TB (`m`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| [`dataset_KH-TV-01.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/processed/dataset_KH-TV-01.csv) | 3,48 | 22.561,6 | 154,8 | 2,48 | 16,23 | 3,62 |
| [`dataset_KH-TV-02.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/processed/dataset_KH-TV-02.csv) | 3,39 | 21.264,8 | 116,3 | 2,02 | 12,83 | 3,10 |
| [`dataset_KH-TV-03.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/processed/dataset_KH-TV-03.csv) | 3,48 | 21.509,1 | 92,8 | 2,16 | 12,94 | 3,25 |
| [`dataset_KH-TV-04.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/processed/dataset_KH-TV-04.csv) | 3,45 | 22.957,0 | 104,7 | 1,57 | 17,63 | 2,73 |
| [`dataset_KH-TV-05.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/processed/dataset_KH-TV-05.csv) | 3,41 | 22.599,4 | 182,9 | 1,80 | 16,00 | 2,95 |
| [`dataset_KH-TV-06.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/processed/dataset_KH-TV-06.csv) | 3,80 | 21.864,8 | 115,5 | 19,80 | 32,20 | 20,91 |
| [`dataset_KH-TV-07.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/processed/dataset_KH-TV-07.csv) | 3,46 | 22.724,4 | 87,9 | 1,35 | 10,43 | 2,50 |
| [`dataset_NT-TV-01.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/processed/dataset_NT-TV-01.csv) | 3,50 | 22.887,5 | 155,5 | 2,25 | 14,88 | 3,41 |
| [`dataset_NT-TV-02.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/processed/dataset_NT-TV-02.csv) | 3,43 | 22.538,1 | 130,0 | 2,70 | 14,53 | 3,84 |
| [`dataset_NT-TV-03.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/processed/dataset_NT-TV-03.csv) | 3,51 | 22.407,2 | 135,3 | 1,57 | 12,10 | 2,70 |
| [`dataset_NT-TV-04.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/processed/dataset_NT-TV-04.csv) | 3,48 | 20.357,9 | 117,0 | 1,12 | 12,32 | 2,15 |
| [`dataset_NT-TV-05.csv`](file:///D:/projects/FVM/ai_flood_forecast/data/processed/dataset_NT-TV-05.csv) | 3,38 | 22.057,2 | 127,1 | 1,00 | 11,38 | 2,12 |

> [!NOTE]
> Trạm `KH-TV-06` (Đá Bàn) có mực nước nền cao hơn hẳn các trạm khác (`19,80` – `32,20 m`) do ngưỡng `alert_level_1_m = 44,0 m` gắn với cao trình đập/hồ Đá Bàn (`elevation_m = 42,0 m`), dẫn đến `base_level = 44,0 × 0,45 = 19,80 m`.

---

## 5. Mức Độ Sử Dụng Trong Huấn Luyện & Đánh Giá Hiện Tại (`models/`)

Trong [`train_xgboost.py`](file:///D:/projects/FVM/ai_flood_forecast/src/train_xgboost.py), mỗi bộ `dataset_<station_id>.csv` được chia theo trình tự thời gian (không xáo trộn):
- **Tập huấn luyện (75%)**: `13.068` mẫu (`2022-01-02 00:00:00` $\rightarrow$ `2023-06-30 11:00:00`).
- **Tập kiểm định (25%)**: `4.356` mẫu (`2023-06-30 12:00:00` $\rightarrow$ `2023-12-28 23:00:00`).

Kết quả đánh giá trong [`all_stations_evaluation_report.json`](file:///D:/projects/FVM/ai_flood_forecast/models/all_stations_evaluation_report.json) (sinh lúc `2026-11-23T21:00:11Z`) phản ánh trực tiếp đặc tính của bộ dữ liệu hiện tại:
- **Mốc `+1h`**: Đạt chất lượng `TỐT` trên cả 12 trạm (`NSE` từ `0,8183` tại `KH-TV-05` đến `0,8475` tại `NT-TV-02`; `RMSE` từ `0,4334 m` đến `0,5308 m`).
- **Mốc `+3h`**: `NSE` giảm xuống `0,5239` – `0,5876` (`CẦN CẢI THIỆN`).
- **Mốc `+24h` đến `+72h`**: `NSE` âm (`-0,0397` đến `-0,1732`).

### Nguyên nhân gắn với dữ liệu thu thập & tiền xử lý
1. **Thiếu dữ liệu lịch sử thực tế trong `data/raw/`**: Vì `rain_history_*.csv` chưa được tải từ Open-Meteo Archive API, tập huấn luyện đang sử dụng chuỗi mưa ngẫu nhiên độc lập theo giờ (nhiễu trắng không có tính liên tục của hoàn lưu bão/mùa mưa). Do đó không thể dự báo xu thế mưa dài hạn ở `+24h..+72h`.
2. **Thiếu đặc trưng mưa dự báo tương lai trong ma trận `X`**: Cửa sổ 96h của `data_collector.py` thu thập cả 72h mưa dự báo tương lai (`+1h..+72h`), nhưng ma trận đặc trưng 25 cột của `dataset_builder.py` mới chỉ chứa mưa và mực nước từ `t-24h` đến `t`. Với mưa ngẫu nhiên xuất hiện sau thời điểm `t`, mô hình không có tín hiệu đầu vào để dự đoán mực nước `+24h..+72h`.
3. **Thiếu chuỗi quan trắc mực nước thực đo & biến khí tượng phụ trợ**: `temperature_c` và `humidity_pct` (đã có trong `sliding_window_96h_*.csv` và API lịch sử) chưa được đưa vào `dataset_*.csv`; mực nước vẫn là giá trị mô phỏng tuyến tính đơn giản từ mưa tại trạm, chưa phản ánh lưu lượng xả hồ chứa hoặc truyền lũ thượng – hạ lưu giữa các trạm.
4. **Chưa có mô hình LSTM / ONNX**: Mới tạo `xgboost_flood_*.joblib` và `multi_station_forecast_weights.json`; chưa sinh tệp `.pt` hay `.onnx` từ [`train_lstm.py`](file:///D:/projects/FVM/ai_flood_forecast/src/train_lstm.py) và [`export_onnx.py`](file:///D:/projects/FVM/ai_flood_forecast/src/export_onnx.py).

---

## 6. Đề Xuất Hoàn Thiện Quy Trình Dữ Liệu

1. **Tải dữ liệu mưa lịch sử ERA5-Land thực tế**: Thực thi `collect_all_stations(start_date="2020-01-01", end_date="2025-12-31")` trong [`data_collector.py`](file:///D:/projects/FVM/ai_flood_forecast/src/data_collector.py) để tạo đầy đủ 12 tệp `rain_history_<station_id>.csv` trong `data/raw/` thay thế nguồn mưa ngẫu nhiên.
2. **Bổ sung đặc trưng dự báo mưa tương lai & biến trạm liên thông**: Mở rộng `dataset_builder.py` để đưa lượng mưa dự báo (`+1h..+72h`), `temperature_c`, `humidity_pct` và độ trễ mực nước/mưa từ trạm thượng nguồn cùng lưu vực (ví dụ `KH-TV-01` $\rightarrow$ `KH-TV-03` $\rightarrow$ `KH-TV-04`) vào ma trận đặc trưng `X`.
3. **Tích hợp số liệu thực đo KTTV**: Khi có chuỗi mực nước quan trắc thực tế (`water_level_m`) tại các trạm Khánh Hòa – Ninh Thuận, ghép theo `timestamp` trước khi chạy `dataset_builder.py` để thay thế `generate_synthetic_water_level()`.
4. **Tối ưu lưu trữ bằng Parquet**: Cài đặt `pyarrow` trong môi trường chạy để `save_df()` lưu `.parquet` thay vì `.csv`, giúp giảm dung lượng `data/processed/` (hiện tại ~41,78 MB).
