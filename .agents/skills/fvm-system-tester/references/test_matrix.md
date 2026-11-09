# 📊 BẢNG MA TRẬN KIỂM THỬ CHI TIẾT DỰ ÁN FVM 3D

Tài liệu tham chiếu chi tiết cho kỹ năng `fvm-system-tester`.

---

## 1. Phân Hệ Độ Cao DEM & WebGL Terrain-RGB
- **Tập dữ liệu**: `public/data/khanhhoa_ninhthuan_dem_grid.json` (0.93 MB, Base64 Int16).
- **Mã hóa màu**: $R, G, B \in [0, 255]$:
  $$\text{Elevation (m)} = -10000 + \left[\left(R \times 256^2 + G \times 256 + B\right) \times 0.1\right]$$
- **Bounding Box**:
  - West: $108.517^\circ\text{E}$
  - East: $109.668^\circ\text{E}$
  - South: $11.299^\circ\text{N}$
  - North: $12.850^\circ\text{N}$
- **Yêu cầu Benchmark**: Tra cứu 5.000 điểm ngẫu nhiên phải đạt $< 0.01\text{ ms/truy vấn}$.

---

## 2. Phân Hệ Viễn Trắc Thủy Văn (Telemetry Stream Service)
- **Mạng trạm 32 điểm đo**:
  - 9 trạm thủy văn cấp 1: Đồng Trăng, Ninh Hòa, Diên Khánh, Vĩnh Phương, Dục Mỹ, Tân Mỹ, Phan Rang, Phước Cát, Sông Than.
  - 10 hồ chứa nước lớn.
  - 13 trạm đo mưa tự động liên tỉnh.
- **Tiêu chuẩn cảnh báo lũ Việt Nam**:
  - `normal`: Mực nước $< \text{Báo Động 1}$.
  - `alert1`: Mực nước $\ge \text{Báo Động 1}$.
  - `alert2`: Mực nước $\ge \text{Báo Động 2}$.
  - `alert3`: Mực nước $\ge \text{Báo Động 3}$.
- **Trình mô phỏng lũ (Flood Simulator)**:
  - Nâng các trạm Đồng Trăng, Tân Mỹ, Ninh Hòa lên cấp Báo Động 3 ($+0.35\text{m}$ đến $+0.75\text{m}$ trên BĐ3).
  - Mở các cửa xả tràn khẩn cấp.

---

## 3. Phân Hệ 10 Hồ Đập Thủy Lợi & Thủy Điện Trọng Yếu
- **Tổng dung tích thiết kế**: $> 398.000.000\text{ m}^3$ (Thực tế bộ dữ liệu đạt $568\text{ triệu m}^3$).
- **Danh sách hồ bắt buộc kiểm tra**:
  1. Hồ Đá Bàn ($81.0\text{ triệu m}^3$, MNDBT $+62.0\text{m}$)
  2. Hồ Suối Dầu ($33.2\text{ triệu m}^3$, MNDBT $+55.0\text{m}$)
  3. Hồ Hoa Sơn ($22.0\text{ triệu m}^3$, MNDBT $+45.0\text{m}$)
  4. Hồ Cam Ranh ($22.5\text{ triệu m}^3$, MNDBT $+38.0\text{m}$)
  5. Hồ Sông Than ($85.0\text{ triệu m}^3$, MNDBT $+140.0\text{m}$)
  6. Hồ Sông Sắt ($69.3\text{ triệu m}^3$, MNDBT $+140.0\text{m}$)
  7. Hồ Sông Trâu ($31.5\text{ triệu m}^3$, MNDBT $+48.0\text{m}$)
  8. Hồ Tân Giang ($51.4\text{ triệu m}^3$, MNDBT $+105.0\text{m}$)
  9. Thủy Điện Ea Krông Rou ($48.0\text{ triệu m}^3$, MNDBT $+590.0\text{m}$)
  10. Thủy Điện Đa Nhim ($165.0\text{ triệu m}^3$, MNDBT $+1042.0\text{m}$)

---

## 4. Phân Hệ Trắc Diện Lòng Sông & Công Thức Manning 1D
- **Công thức thủy lực**:
  $$Q = \frac{1}{n} \cdot A \cdot R^{2/3} \cdot S_0^{1/2}$$
  - $n$: Hệ số nhám Manning ($0.025 - 0.045$).
  - $A$: Diện tích mặt cắt ướt ($\text{m}^2$).
  - $P$: Chu vi ướt ($\text{m}$).
  - $R = A / P$: Bán kính thủy lực ($\text{m}$).
  - $S_0$: Độ dốc đáy kênh/sông.
- **Dữ liệu trắc diện**: 5 trạm trọng yếu trong `public/data/hydrology/khanhhoa_ninhthuan_river_bathymetry.json`.

---

## 5. Phân Hệ Trí Tuệ Nhân Tạo GeoAI Workbench
- **Mô hình**: Random Forest Ensemble (500 cây quyết định).
- **Chỉ số kiểm định khoa học**:
  - Accuracy: $89.2\%$
  - AUC-ROC: $0.924$
  - F1-Score: $0.887$
  - Precision: $87.9\%$
  - Recall: $89.5\%$
- **Cảnh báo sạt lở taluy**: Tự động kích hoạt khi $\text{Elevation} > 350\text{m}$, $\text{Slope} > 22^\circ$ và $\text{Rainfall 24h} > 140\text{mm}$.

