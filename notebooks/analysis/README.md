# 🔬 BỘ NOTEBOOK CHUYÊN ĐỀ PHÂN TÍCH & MÔ HÌNH HỌC MÁY (GEOAI & THỦY VĂN)
> **Dự án Bản đồ 3D Thủy văn, Địa hình & Mô phỏng ngập lụt tỉnh Khánh Hòa - Ninh Thuận (FVM 3D)**

Thư mục này tập hợp các Notebook nghiên cứu độc lập chuyên sâu, phục vụ phân tích thuật toán, huấn luyện mô hình trí tuệ nhân tạo và đối sánh khoa học (không trực tiếp gắn với 1 tệp dữ liệu đơn lẻ trong danh mục runtime):

| STT | Tệp Notebook Phân Tích | Phân Loại Chuyên Đề | Nội Dung Nghiên Cứu Khoa Học |
| :---: | :--- | :---: | :--- |
| **01** | [`[GEOAI_ML] train_evaluate_random_forest.ipynb`](./%5BGEOAI_ML%5D%20train_evaluate_random_forest.ipynb) | Trí Tuệ Nhân Tạo GeoAI | Huấn luyện và đánh giá mô hình Random Forest trên 2.000 mẫu thực tế nhãn Sentinel-1 SAR (Accuracy 98.5%, ROC-AUC 0.99, F1 0.977) |
| **02** | [`[SYNTHESIS] hydrology_synthesis_and_bathymetry.ipynb`](./%5BSYNTHESIS%5D%20hydrology_synthesis_and_bathymetry.ipynb) | Nghiên Cứu Tổng Hợp | Tích hợp đa nguồn: Mạng sông suối, Vực nước, Copernicus DEM 30m, Trắc diện đo sâu & Tương quan thủy lực |
| **03** | [`[GAP_FILLING] free_hydrology_data_sources.ipynb`](./%5BGAP_FILLING%5D%20free_hydrology_data_sources.ipynb) | Bù Đắp Lỗ Hổng Dữ Liệu | Đánh giá 6 nguồn mở toàn cầu (FABDEM, MERIT Hydro, GEBCO, GeoDAR, SoilGrids, SWOT) & Giải thuật hình thái Leopold-Maddock |
| **04** | [`[ALGORITHM] high_precision_river_network.ipynb`](./%5BALGORITHM%5D%20high_precision_river_network.ipynb) | Thuật Toán Hình Học | Ứng dụng Catmull-Rom Spline qua raster DEM 30m nâng cấp mạng sông suối lên 34 nhánh uốn lượn tự nhiên (1.736 điểm) |
| **05** | [`[SATELLITE_EVAL] satellite_flood_data_evaluation.ipynb`](./%5BSATELLITE_EVAL%5D%20satellite_flood_data_evaluation.ipynb) | Viễn Thám Vệ Tinh | Đánh giá tính toàn diện dữ liệu Sentinel-1 SAR, Sentinel-2 MSI & Ứng dụng tích hợp mô phỏng ngập lụt kích thước thực |

---
*FVM 3D Research & GeoAI Analytics Team*
