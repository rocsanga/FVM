# Thu thập dữ liệu Mức độ Thoát nước Khu vực (`17_thoat_nuoc_khu_vuc`)

Module Python thu thập, tổng hợp và đánh giá **Mức độ thoát nước (Drainage Capacity Index – DCI)** cho toàn bộ **65 đơn vị hành chính** (16 phường, 48 xã, 1 đặc khu) và **6 lưu vực sông chính** tỉnh Khánh Hòa mở rộng.

## 1. Các nguồn dữ liệu thực được thu thập

| STT | Nguồn dữ liệu | Chỉ tiêu thu thập |
|---|---|---|
| 1 | **OpenStreetMap (Overpass API)** | Chiều dài kênh/mương/rãnh thoát nước (`drain`, `ditch`, `canal`), sông suối tự nhiên, số lượng cống (`culvert`), trạm bơm tiêu úng (`pumping_station`), cống ngăn triều/đập tràn, hồ điều hòa (`basin`, `pond`, `retention`). |
| 2 | **ISRIC SoilGrids v2.0 REST API** | Thành phần cơ giới đất tầng mặt 0–30 cm (`sand`, `silt`, `clay`, `bdod`, `soc`) → tính độ dẫn thủy lực bão hòa $K_{\text{sat}}$ (mm/h) theo **Saxton & Rawls (2006)** và nhóm đất thủy văn **USDA-NRCS (HSG A–D)**. |
| 3 | **Open-Meteo API (Forecast + ERA5)** | Độ ẩm đất nền thực tại & độ ẩm đất cao điểm mùa mưa (m³/m³), lượng mưa mùa lũ. |
| 4 | **Raster vật lý FVM (10m–90m)** | Độ dốc, `HAND`, `TWI`, tỷ lệ hố trũng đọng nước mưa (`pluvial ponding`), tỷ lệ bê tông hóa đô thị (ESA WorldCover 10 m), `SCS-CN`, mật độ sông suối (RiverATLAS), áp lực triều cường ven biển (Open-Meteo Marine). |
| 5 | **Google News RSS** | Tin tức báo chí địa phương phản ánh các điểm ngập úng, tắc cống, dự án tiêu thoát nước theo khu vực. |

## 2. Lệnh chạy

```powershell
# Chạy thu thập đầy đủ (tự động dùng cache ở raw/ nếu đã tải)
python -u du_lieu_api/17_thoat_nuoc_khu_vuc/collect_drainage_capacity.py

# Tải mới toàn bộ API (bỏ qua cache)
python -u du_lieu_api/17_thoat_nuoc_khu_vuc/collect_drainage_capacity.py --refresh-all

# Chỉ làm mới riêng OSM hoặc SoilGrids
python -u du_lieu_api/17_thoat_nuoc_khu_vuc/collect_drainage_capacity.py --refresh-osm
python -u du_lieu_api/17_thoat_nuoc_khu_vuc/collect_drainage_capacity.py --refresh-soil

# Phân tích động lực DÂNG LŨ – THOÁT NƯỚC cho toàn tỉnh & xuất CSV/JSON/GeoJSON
python -u du_lieu_api/17_thoat_nuoc_khu_vuc/analyze_flood_drainage_dynamics.py --summary

# Tra cứu khu vực chỉ định (hỗ trợ tên mới 2025, tên xã/phường cũ hoặc tọa độ GPS)
python -u du_lieu_api/17_thoat_nuoc_khu_vuc/analyze_flood_drainage_dynamics.py --area "Phường Nha Trang" --rain-mm-24h 200 --high-tide
python -u du_lieu_api/17_thoat_nuoc_khu_vuc/analyze_flood_drainage_dynamics.py --area "Vĩnh Phương" --rain-mm-24h 250 --reservoir-release
python -u du_lieu_api/17_thoat_nuoc_khu_vuc/analyze_flood_drainage_dynamics.py --lat 12.2824 --lon 109.1522 --rain-mm-24h 200 --high-tide
```

## 3. Tệp đầu ra

- `area_drainage_capacity.csv` / `.json` / `.geojson`: Chỉ số mức độ thoát nước DCI và 62 trường dữ liệu gốc cho 65 khu vực.
- `area_flood_drainage_dynamics.csv` / `.json` / `.geojson`: Phân loại 4 chế độ thủy văn (**Lên nhanh–Rút chậm**, **Lên nhanh–Rút nhanh**, **Lên chậm–Rút chậm**, **Lên chậm–Rút nhanh**), tốc độ dâng lũ, cơ chế chi phối và ước tính thời gian đạt đỉnh / rút nước.
- `drainage_news_evidence.csv`: Danh sách bài báo thực chứng về ngập úng/thoát nước đã khớp khu vực.
- `manifest.json`: Sổ nhật ký thu thập đồng bộ chuẩn `du_lieu_api/`.
