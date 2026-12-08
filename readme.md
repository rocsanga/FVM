# FVM 3D – Mô Hình Địa Hình Số, Thủy Văn & Mô Phỏng Kịch Bản Ngập Lụt Liên Tỉnh Khánh Hòa (trên WebGL)

Ứng dụng web 3D mã nguồn mở (React + TypeScript + MapLibre GL JS + WebGL2 + Web Workers) tích hợp dữ liệu địa hình **FABDEM Bare-Earth 30 m** (chuẩn hóa thành lưới web **123,7 m** `1396×1036`, `2,34 MB`), mạng lưới thủy văn **RiverATLAS / GEBCO**, lưới thủy lực **HAND + Priority-Flood 92,8 m** (`1381×1861`), thời tiết số **Open-Meteo** (không khóa API) và phân hệ thực nghiệm học máy GeoAI.

> **Giới hạn sử dụng**: Mọi kết quả vùng ngập, mực nước/lưu lượng tại **9 trạm thủy văn và 10 hồ chứa**, cũng như đầu ra **AI 1D / Random Forest**, chỉ phục vụ nghiên cứu, giáo dục và minh họa kịch bản tham khảo (*Mô phỏng giả lập*); **không thay thế** bản tin thiên tai của cơ quan chức năng và **không dùng** để ra quyết định sơ tán thực tế.

- Bản triển khai trực tuyến: https://fvm-nu.vercel.app/

---

## 1. Cấu trúc thư mục chính

```text
FVM/
├── src/
│   ├── components/         # Giao diện 3D Map Engine, Bảng Giám Sát, Tái hiện lũ, River Studio, Modals
│   ├── config/             # Cấu hình preset chất lượng đồ họa (Cao / Vừa / Thấp)
│   ├── data/               # Nạp DEM, GeoJSON, cache IndexedDB, gọi API Open-Meteo
│   ├── map/
│   │   ├── controllers/    # Điều khiển MapLibre (nền bản đồ, sông Strahler, biểu tượng nổi 3D, ranh giới 65 ĐVHC)
│   │   ├── hooks/          # Hook HUD cao độ con trỏ & điều hướng camera
│   │   └── layers/         # WebGL2 Custom Shader WaterSurface3DLayer (8x8 subgrid/block + fast-path LOD)
│   ├── models/             # Thuật toán thủy văn (SCS-CN, Muskingum, HAND), GeoAI, tái hiện lũ, River Editor
│   ├── services/           # Bộ máy lan truyền lũ 92,8 m, nội suy HAND, mô phỏng vật lý & thời gian
│   ├── store/              # Trạng thái toàn cục ứng dụng
│   ├── types/              # Định nghĩa TypeScript cho DEM, thủy văn, ngập lụt
│   └── workers/            # Web Workers giải mã DEM 123,7 m, raster thủy lực 92,8 m và tính toán GeoAI/vật lý
├── public/data/
│   ├── khanhhoa_ninhthuan_dem_grid.json   # Lưới DEM web 123,7 m nén RLE-Delta (2,34 MB)
│   ├── hydro/              # Raster thủy lực fvm_hydro_raster_90m.bin.gz (92,8 m), sông Strahler tách theo cấp, mặt nước
│   ├── stations/           # 9 trạm thủy văn, 13 trạm mưa, 10 hồ chứa (gồm cờ coordinate_status), trọng số AI 1D
│   └── ...                 # Ranh giới 65 ĐVHC, 20 điểm hạ tầng xung yếu tham khảo, điểm trú ẩn/kịch bản
├── scripts/                # Bộ kiểm thử 21 phân hệ, kiểm định khoa học, đo hiệu năng & xử lý dữ liệu
├── notebooks/              # 25 sổ tay Jupyter ghi nhận quá trình xử lý & đánh giá dữ liệu
├── reports/
│   ├── master_numbers.json # Bảng số liệu gốc duy nhất cho toàn bộ hồ sơ dự thi
│   ├── *.json              # Kết quả thô từ các kịch bản kiểm định & đo hiệu năng trình duyệt
│   └── typst/              # Mã nguồn Typst & PDF hoàn chỉnh (main, bang_tom_tat, poster, so_nhat_ky)
└── docs/                   # Tài liệu kỹ thuật nội bộ & kế hoạch phân hệ
```

---

## 2. Yêu cầu môi trường & Khởi chạy ứng dụng web

- **Node.js** `>= 20 LTS` (kèm `npm`)
- **Python** `>= 3.10` (cài `numpy`, `pillow`, `tifffile`, `scikit-learn`, `scipy`, `typst` nếu muốn chạy lại kịch bản kiểm định hoặc biên dịch PDF Typst)

```bash
git clone https://github.com/rocsanga/FVM.git
cd FVM
npm ci
npm run dev        # Khởi chạy dev server (Vite)
```

Kiểm tra chất lượng mã nguồn, đóng gói và chạy bộ kiểm thử tự động **21 phân hệ**:

```bash
npm run lint       # Kiểm tra kiểu TypeScript (0 lỗi)
npm run build      # Đóng gói bản production vào dist/
npm run preview    # Xem trước bản production tại http://localhost:4173/
npm run test:all   # Chạy đầy đủ 21 bài kiểm thử tích hợp & hiệu năng
```

---

## 3. Tái lập toàn bộ số liệu và tài liệu trong báo cáo

Mọi con số định lượng trong Báo cáo khoa học, Poster, Bản tóm tắt và Nhật ký đều được trích xuất từ mã nguồn và dữ liệu kiểm định bằng các lệnh sau:

| Nội dung cần tái lập | Lệnh thực thi | Tệp kết quả sinh ra |
| :--- | :--- | :--- |
| **Kiểm định ưu tiên**: đối chiếu DEM 123,7 m/92,8 m với FABDEM 30 m & NASADEM 30 m, kiểm toán 32 điểm trạm/hồ, thống kê sự kiện Damrey 2017 | `python scripts/run_priority_validation.py` | `reports/priority_validation_results.json` |
| **Kiểm định mở rộng**: so sánh lưới `247,4 m` vs `123,7 m` theo vùng đồng bằng/gần sông, đối chiếu `IoU` với Sentinel-1 SAR trong mặt nạ 7 vùng `RP50` & toàn tỉnh (đã loại mặt biển), benchmark học máy LORO-CV & bảng kiểm toán sai lệch trạm/hồ | `python scripts/run_extended_validation.py` | `reports/extended_validation_results.json` |
| **Đo độ trễ truy vấn DEM (5.000 mẫu) & suy luận GeoAI/Vật lý trên Node.js** | `npx tsx scripts/benchmark_device_latency.ts` | `reports/device_latency_benchmark.json` |
| **Tổng hợp bảng số liệu gốc duy nhất** | `python scripts/build_master_numbers.py` | `reports/master_numbers.json` |
| **Xây lại raster thủy lực 92,8 m (tùy chọn, cần `data/fabdem_30m_dtm.tif`)** | `python scripts/build_hydro_connectivity_raster.py` | `public/data/hydro/fvm_hydro_raster_90m.bin.gz` |
| **Biên dịch bộ hồ sơ Typst sang PDF** | `python -c "import typst; [typst.compile(f'reports/typst/{n}.typ', output=f'reports/typst/{n}.pdf') for n in ['main','bang_tom_tat','poster','so_nhat_ky']]"` | `reports/typst/*.pdf` |

---

## 4. Công nghệ cốt lõi & Nguồn dữ liệu

- **Ngăn xếp phần mềm**: `React ^19.0.0`, `TypeScript ~5.7.3`, `Vite ^6.2.0`, `Tailwind CSS ^4.0.0`, `MapLibre GL JS ^5.2.0`, `Lucide React ^0.475.0` (kiểm chứng trực tiếp từ `package.json`).
- **Dữ liệu địa hình & thủy văn**:
  - **FABDEM 30 m Bare-Earth DTM** (Hawker et al., 2022) & **NASADEM 30 m DSM** (NASA JPL, 2020) cho kiểm định nội bộ; lưới web **123,7 m** (`1396×1036`, `2,34 MB`).
  - **WWF RiverATLAS / HydroATLAS** (Linke et al., 2019) tách riêng nhánh chính (`Strahler >= 3`) và nhánh phụ (`Strahler < 3`) để nạp lười theo zoom.
  - **GEBCO** cho địa hình đáy biển tham khảo và **Open-Meteo** (ECMWF/GFS/ICON) cho dữ liệu khí tượng đầu vào.
  - **Bản đồ nền**: Esri World Imagery, Google Satellite Hybrid, EOX Sentinel-2 Cloudless và OpenStreetMap / CARTO vector/raster tiles (ghi nhận bản quyền theo nhà cung cấp).
