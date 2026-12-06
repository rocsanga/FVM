# BÁO CÁO BỔ SUNG CÁC KẾT QUẢ KIỂM ĐỊNH ƯU TIÊN (FVM 3D)

> **Ngày thực hiện đo & đối chiếu:** 06/12/2026  
> **Script tái lập:** `python scripts/run_priority_validation.py` và `.\node_modules\.bin\tsx.cmd scripts/benchmark_device_latency.ts`  
> **Tệp kết quả gốc:** [priority_validation_results.json](file:///d:/projects/FVM/reports/priority_validation_results.json), [device_latency_benchmark.json](file:///d:/projects/FVM/reports/device_latency_benchmark.json)  
> **Nguyên tắc an toàn:** **Không đưa kết quả mô phỏng thành kết luận an toàn cho cộng đồng.**

---

## 1. Đối chiếu cao độ với dữ liệu tham chiếu hiện có và khoảng trống trắc địa

### 1.1. Đối chiếu lưới web (~247,4 m) và raster thủy văn (~92,8 m) với DEM 30 m nguồn
- Tệp lưới web hiện hành [khanhhoa_ninhthuan_dem_grid.json](file:///d:/projects/FVM/public/data/khanhhoa_ninhthuan_dem_grid.json) có kích thước **1.941.420 byte** (699 × 519 = 362.781 điểm, chứa cả FABDEM DTM và NASADEM DSM).
- Kết quả lấy mẫu trên **5.000 tọa độ ngẫu nhiên hợp lệ** (`seed = 2026`):

| Cặp đối chiếu | N | Mean Bias (m) | MAE (m) | RMSE (m) | Median Abs (m) | P95 Abs (m) | Max Abs (m) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Lưới web (~247,4 m) vs FABDEM 30 m DTM | 5.000 | $-0,123$ | $5,165$ | $10,324$ | $0,464$ | $24,667$ | $83,711$ |
| Lưới web (~247,4 m) vs NASADEM 30 m DSM | 5.000 | $-2,858$ | $5,812$ | $11,118$ | $1,189$ | $26,276$ | $81,711$ |
| Raster thủy văn (~92,8 m) vs FABDEM 30 m DTM | 5.000 | $-1,352$ | $4,391$ | $21,967$ | $0,300$ | $16,300$ | $564,000$ |
| Cao độ ghi nhận tại 32 trạm/hồ vs FABDEM 30 m | 32 | $-67,375$ | $102,938$ | $195,874$ | $38,500$ | $492,600$ | $649,000$ |

### 1.2. Các sai lệch đáng chú ý và giới hạn
- Tại đồng bằng/ven biển (Nha Trang, Cam Ranh, Ninh Hòa, Phan Rang), sai lệch giữa lưới web 247 m và FABDEM 30 m nằm trong khoảng $0,0 - 1,9\text{ m}$; tại địa hình dốc/đỉnh núi (Thuận Bắc $-28,39\text{ m}$, Bác Ái $-34,56\text{ m}$, VQG Phước Bình $-61,08\text{ m}$), hạ mẫu $8\times$ làm san phẳng cục bộ rõ rệt.
- **20/32 trạm và hồ** có trường `elevation_m` ghi trong JSON lệch trên $15\text{ m}$ so với FABDEM 30 m tại tọa độ ghi nhận (ví dụ `KH-TV-04` ghi $3\text{ m}$ nhưng tọa độ trong JSON nằm ở cao trình $566\text{ m}$; `KH-TD-01` ghi $606\text{ m}$ so với $1.255\text{ m}$ trên DEM).
- **Khoảng trống chưa thể khép kín nội bộ:** Kho mã chưa có điểm đo trắc địa/GNSS/thủy chuẩn độc lập (mốc Hòn Dấu / VN2000). Do đó đối chiếu trên chỉ đo **sai số hạ mẫu so với DEM vệ tinh**, chưa xác nhận sai số tuyệt đối ngoài thực địa.

---

## 2. Xác thực nguồn trạm và hồ

Kết quả kiểm tra [hydrology_stations_unified.json](file:///d:/projects/FVM/public/data/stations/hydrology_stations_unified.json), [rain_stations_unified.json](file:///d:/projects/FVM/public/data/stations/rain_stations_unified.json) và [reservoirs_unified.json](file:///d:/projects/FVM/public/data/stations/reservoirs_unified.json):
- **Thiếu siêu dữ liệu nguồn từng thực thể:** 9/9 trạm thủy văn, 13/13 trạm đo mưa và 10/10 hồ chứa hiện **chưa có trường `source` / cơ quan ban hành / mốc cao độ chuẩn** ở mức từng bản ghi; các giá trị `water_level_m`, `inflow_m3s`, `outflow_m3s` trong tệp tĩnh là mốc nền minh họa (chỉ mưa/thời tiết của trạm mưa có đồng bộ API `Open-Meteo` trực tiếp, còn `HydrologyRepository` có cơ chế biến động mô phỏng nội bộ).
- **Sai lệch tọa độ giữa các tệp trong kho mã:**
  - `KH-TV-04` (Trạm Vĩnh Phương) nằm tại `[109.14, 12.1783]` trong `stations/hydrology_stations_unified.json` nhưng nằm tại `[109.1522, 12.2824]` trong `aiFloodInferenceService.ts` và `fvm_hydro_raster_meta.json` (lệch $\approx 11,59\text{ km}$).
  - Bản sao tệp tại `public/data/` và `public/data/stations/` **chưa đồng bộ byte** đối với `hydrology_stations_unified.json` và `rain_stations_unified.json`.
- **Kiểm tra ràng buộc kỹ thuật hồ chứa:** 9/10 hồ thỏa mãn thứ tự cao trình `MN chết < MNDBT <= MN lũ thiết kế < Cao trình đỉnh đập`, riêng **Hồ Hoa Sơn (`KH-HO-03`)** đang ghi `dam_crest_elevation_m = 36.2 m` thấp hơn `water_level_normal_m = 38.5 m` và `water_level_flood_design_m = 40.2 m` (cần rà soát lại hồ sơ thiết kế gốc).

---

## 3. Kiểm định kịch bản bằng mưa, mực nước và vết ngập thực tế

### 3.1. Tính lại IoU không gian thực tế (giao & hợp hình học trên lưới ~92,8 m)
- Tệp [sentinel1_flood_groundtruth_2017.geojson](file:///d:/projects/FVM/public/data/flood/sentinel1_flood_groundtruth_2017.geojson) gồm 4 đa giác đơn giản hóa (9–14 đỉnh/đa giác); siêu dữ liệu ghi $96,85\text{ km}^2$ nhưng diện tích hình học thực tế của 4 đa giác là **$134,03\text{ km}^2$** (raster hóa trên lưới 92,8 m là $135,05\text{ km}^2$).
- Khi tính **giao chia hợp không gian thực tế** thay cho tỷ số hai diện tích riêng lẻ:

| Kịch bản đối chiếu với đa giác Sentinel-1 (2017) | Diện tích dự báo ($\text{km}^2$) | Giao ($\text{km}^2$) | Hợp ($\text{km}^2$) | IoU không gian (%) | Precision (%) | Recall (%) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `flood_forecast_stages.json` (`T+1h`) | $166,07$ | $57,47$ | $243,65$ | **23,59%** | $34,60$ | $42,55$ |
| `flood_forecast_stages.json` (`T+24h`) | $192,66$ | $63,29$ | $264,42$ | **23,94%** | $32,85$ | $46,87$ |
| `khanhhoa_ninhthuan_flood_depth_hecras.geojson` (`RP50`) | $209,26$ | $83,02$ | $261,28$ | **31,77%** | $39,67$ | $61,48$ |
| `khanhhoa_ninhthuan_flood_depth_hecras.geojson` (`RP100`) | $320,88$ | $109,89$ | $346,04$ | **31,76%** | $34,25$ | $81,37$ |
| Priority-Flood 92 m (nước dâng đồng đều $+2,5\text{ m}$) | $601,68$ | $63,33$ | $673,40$ | **9,40%** | $10,52$ | $46,89$ |

### 3.2. Kiểm tra chéo dữ liệu sự kiện Damrey 2017
- Trong [historical_flood_events.json](file:///d:/projects/FVM/public/data/flood/historical_flood_events.json), chuỗi đỉnh lũ Damrey 2017 có sai lệch mã trạm với `hydrology_stations_unified.json` (ví dụ `NT-TV-01` ghi $39,2\text{ m}$ trong khi trạm Phan Rang có BĐ3 $8,0\text{ m}$; `NT-TV-02` ghi $4,75\text{ m}$ khớp với chú thích trạm Phan Rang trong tệp Sentinel-1; `KH-TV-05` và `KH-TV-06` có mặt trong sự kiện nhưng thiếu trong `hydrology_stations_unified.json`).
- **Kết luận kiểm định:** Hiện chưa có bộ số liệu mưa–mực nước–vết ngập độc lập đã đồng nhất mã trạm để khẳng định độ chính xác dự báo; các chỉ số tỷ lệ diện tích trước đây không được dùng như IoU đã kiểm định.

---

## 4. Đo độ trễ trên thiết bị cụ thể

- **Thiết bị đo:** Windows 11 Home Single Language (`10.0.26200`, x64) • CPU `Intel(R) Core(TM) Ultra 7 155U` (12 nhân, 14 luồng) • RAM `31,32 GB` • `Node.js v24.22.1`.
- **Điều kiện đo:** Chạy qua `performance.now()` trên CLI headless (không đo FPS/GPU render WebGL trên trình duyệt).

| Tác vụ đo | Số mẫu | Mean (ms) | Median P50 (ms) | P95 (ms) | P99 (ms) | Max (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Truy vấn cao độ DEM (`getElevationAt` thuần vòng lặp) | 5.000 | $0,000251$ | — | — | — | — |
| Truy vấn cao độ DEM (đo từng lần) | 5.000 | $0,000486$ | $0,000400$ | $0,000800$ | $0,002500$ | $0,128100$ |
| GeoAI `DecisionTreeEvaluator.evaluate` | 5.000 | $0,000597$ | $0,000300$ | $0,001100$ | $0,003600$ | $0,476800$ |
| Suy luận AI 1D 12 trạm (`inferCustomScenario`) | 1.000 | $0,021226$ | $0,018800$ | $0,031700$ | $0,054800$ | $0,364000$ |
| Nội suy điểm HAND (`computeFloodDepthAtPoint`) | 1.000 | $0,002393$ | $0,001500$ | $0,007300$ | $0,014200$ | $0,048300$ |
| Cập nhật trường lũ Priority-Flood 92 m | 10 | $10,6223$ | $9,6833$ | $13,2530$ | $13,2530$ | $16,1611$ |
| Đánh giá điểm 92 m (`evaluatePoint`) | 2.000 | $0,022588$ | $0,019200$ | $0,027200$ | $0,117700$ | $0,378000$ |
| Quét ngập lân cận 1 km (`scanFloodAroundPoint`) | 200 | $0,107922$ | $0,076300$ | $0,229100$ | $0,658200$ | $0,872600$ |
| Tổng hợp thẻ vị trí (`buildSynchronousSnapshot`) | 500 | $0,197175$ | $0,129400$ | $0,458000$ | $0,916600$ | $12,5076$ |

- **Thời gian nạp lạnh (cold load trên ổ đĩa cục bộ):** Đọc & parse JSON DEM = $4,44\text{ ms}$; giải mã Base64 Int16 = $0,43\text{ ms}$; giải nén & nạp raster thủy văn 92 m = $82,35\text{ ms}$.

---

## 5. Thử nghiệm khả năng sử dụng & Quy tắc an toàn cộng đồng

- **Khả năng sử dụng:** Đã biên soạn hoàn chỉnh quy trình 5 tác vụ, Phiếu thông tin & Chấp thuận tham gia (Informed Consent), bộ câu hỏi SUS 10 mục và 3 câu kiểm tra nhận thức an toàn tại [HUONG_DAN_THU_NGHIEM_KHA_NANG_SU_DUNG_VA_DONG_Y.md](file:///d:/projects/FVM/docs/HUONG_DAN_THU_NGHIEM_KHA_NANG_SU_DUNG_VA_DONG_Y.md). **Chưa có phiên thử nghiệm trên người thật** nên không báo cáo điểm SUS hoặc tỷ lệ hoàn thành tác vụ.
- **Bảo đảm không kết luận an toàn cộng đồng từ mô phỏng:** Đã bổ sung component cảnh báo dùng chung [SimulationSafetyDisclaimer.tsx](file:///d:/projects/FVM/src/components/SimulationSafetyDisclaimer.tsx) vào các thẻ vị trí, bảng dự báo, SitRep, bảng giám sát và điểm trú ẩn; đồng thời sửa nhãn `"An toàn • ..."` trong `PointLocationInspectorService` sang diễn đạt trung tính `"Không ngập (theo mô phỏng)"`.
