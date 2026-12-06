= XÂY DỰNG VÀ TRIỂN KHAI CÁC PHÂN HỆ CHỨC NĂNG CỦA TRANG WEB

== Tiến trình phát triển và quản lý phiên bản

Dựa trên lịch sử quản lý phiên bản Git của kho mã nguồn (đến bản ghi `59f1828` ngày 06/12/2026), quá trình hình thành và hoàn thiện trang web FVM 3D trải qua năm chặng chính:

+ *Giai đoạn 1 – Khởi tạo nền tảng và dữ liệu địa hình (26/10–06/11/2026):* Xây dựng khung ứng dụng React/Vite/MapLibre, xử lý dữ liệu raster DEM sang cấu trúc lưới nén Base64, bổ sung dịch vụ tra cứu cao độ, hệ thống trạm thủy văn và biểu tượng hiển thị.
+ *Giai đoạn 2 – Chuẩn hóa kiểm thử, thủy văn và kịch bản ngập (09/11–18/11/2026):* Phát triển bộ kiểm thử tự động các phân hệ, xây dựng chuỗi 25 Jupyter Notebooks kiểm kê dữ liệu (từ NASADEM, FABDEM, GEBCO, RiverATLAS, LakeATLAS đến Sentinel-1 SAR và Damrey 2017), bổ sung các mô-đun kịch bản ngập đa mốc thời gian.
+ *Giai đoạn 3 – Xưởng biên tập sông suối và mô hình AI (21/11–26/11/2026):* Triển khai và gỡ lỗi hoàn thiện phân hệ _FVM River Editor Studio_ (vẽ, bắt dính DEM, làm mượt spline, tẩy xóa/khôi phục sông hồ), xây dựng phân hệ huấn luyện AI dự báo mực nước 1D (`ai_flood_forecast/`), mô phỏng giả lập kịch bản "What-If" và thuật toán lan truyền ngập kết nối thủy lực.
+ *Giai đoạn 4 – Trải nghiệm vị trí người dùng và tái cấu trúc sạch (28/11–04/12/2026):* Bổ sung tính năng tra cứu vị trí nhấp đúp và định vị GPS theo cơ chế xin phép tường minh (`Opt-in`), chuẩn hóa ranh giới 65 ĐVHC tỉnh Khánh Hòa mới kèm giao thức `khanhhoa-dem://`, tinh gọn `MapViewport.tsx` xuống dưới 200 dòng.
+ *Giai đoạn 5 – Rà soát liêm chính khoa học và hoàn thiện hồ sơ (04/12–06/12/2026):* Đối chiếu dữ liệu AI (`BAO_CAO_DU_LIEU_THU_THAP.md`), ẩn/chú thích rõ các thành phần mang tính giả lập, đồng bộ nhật ký nghiên cứu và hoàn thiện báo cáo khoa học kỹ thuật.

== Chi tiết sáu nhóm chức năng giao diện trên trang web

Trang web được tổ chức theo nguyên tắc *ưu tiên không gian sa bàn 3D toàn màn hình*, xung quanh bố trí các bảng nổi gọn gàng có thể đóng/mở linh hoạt:

*1. Sa bàn địa hình 3D WebGIS và cụm điều khiển góc nhìn:*
Người dùng có thể xoay 360°, nghiêng góc nhìn 2D/3D, điều chỉnh hệ số phóng đại địa hình ($times 1,0$ đến $times 3,0$), chuyển đổi tức thời giữa 3 chế độ bản đồ nền (Ảnh vệ tinh, Phân tầng cao độ Hypsometric, Nền tối) mà không phải tải lại toàn bộ style bản đồ. Lớp `HillshadeTerrainLayer` mô phỏng hướng chiếu sáng mặt trời theo 6 pha thời gian (bình minh, trưa, hoàng hôn, đêm) dựa trên tọa độ thiên văn vùng $12°$ Bắc, $109°$ Đông. Cụm hiển thị nổi gồm: `ElevationHUD` cập nhật liên tục kinh độ, vĩ độ, cao độ AMSL, độ dốc và đơn vị hành chính dưới con trỏ chuột; `OpenMeteoLiveHUD` hiển thị thời tiết và lượng mưa trực tiếp; `SmartSearchBar` hỗ trợ tìm nhanh ĐVHC, hồ chứa hoặc nhập tọa độ GPS (kể cả khi đảo thứ tự Lat/Lon).

*2. Giám sát thủy văn, hồ chứa và mặt cắt địa hình:*
Bảng `HydrologyDashboard` tổng hợp trạng thái 32 điểm quan trắc liên tỉnh; hộp thoại `ReservoirDetailModal` trình bày chi tiết 10 hồ chứa trọng yếu (Đá Bàn, Suối Dầu, Hoa Sơn, Sông Sắt, Sông Than...) gồm dung tích thiết kế, mực nước dâng bình thường (MNDBT), cao trình đỉnh đập và lưu lượng xả. Hai công cụ mặt cắt hỗ trợ phân tích sâu: `RiverCrossSectionModal` mô phỏng mực nước trong mặt cắt lòng sông theo Manning 1D, còn `InteractiveCrossSectionModal` cho phép khảo sát 4 hành lang thoát lũ tổng chiều dài 108 km hoặc vẽ tuyến bất kỳ trên sa bàn để phát hiện túi trũng ngập và xuất tệp CSV/JSON.

*3. Mô phỏng ngập theo dòng thời gian và tái hiện lũ lịch sử:*
Thanh thời gian tương tác (`WindyForecastTimelineBar` / `FutureTimelineBar`) cho phép kéo trượt mượt mà qua 13 mốc trong khung 96 giờ ($-24$ giờ đến $+72$ giờ) hoặc 5 mốc kịch bản ($T+1, T+3, T+6, T+12, T+24$ giờ) để quan sát sự mở rộng và rút cạn của vùng ngập 3D. Hộp thoại `DynamicFloodForecastModal` hiển thị diễn biến dòng chảy SCS-CN và đối chiếu vùng ngập tham chiếu Sentinel-1 SAR; phân hệ `HistoricalReplayEngine` tái hiện chuỗi 48 giờ của trận bão lịch sử Damrey (tháng 11/2017) giúp đối chiếu trực quan tiến trình lũ tại các trạm từ thượng lưu Đồng Trăng xuống hạ lưu Nha Trang.

*4. Tra cứu rủi ro tại điểm bất kỳ và bàn làm việc GeoAI:*
Khi người dùng nhấp đúp vào bất kỳ vị trí nào trên bản đồ, `PointLocationInfoCard` (được điều khiển bởi `pointLocationInspectorService.ts`) tự động xác định đúng 1 trong 65 xã/phường/đặc khu của tỉnh Khánh Hòa mới, trích xuất cao độ DEM, điều kiện thời tiết hiện tại và độ sâu ngập theo mốc thời gian đang chọn. Hộp thoại `GeoAIWorkbenchModal` cho phép chạy suy luận cây quyết định CART tại tọa độ bất kỳ, xem phân rã trọng số đặc trưng và sinh mã JavaScript tham khảo cho Google Earth Engine. Với người dùng cấp quyền GPS (`UserLocationConsentPrompt`), `UserLocationInspectorCard` quét nguy cơ ngập trong bán kính 1–3 km theo 8 hướng xung quanh vị trí đứng.

*5. Cảnh báo điểm xung yếu, mạng lưới sơ tán và báo cáo tác chiến SitRep:*
Lớp `HazardHotspotBeaconLayer` và `EvacuationNetworkLayer` hiển thị trực quan 20 điểm xung yếu (rốn ngập đô thị, cầu tràn, hạ tầng thiết yếu), 11 điểm trú ẩn an toàn có cao độ nền cao (như Khu Đồi Đại học Nha Trang, Nhà Thi đấu Thể thao Tỉnh Khánh Hòa) cùng 7 hành lang thoát hiểm. Khi cần tổng hợp nhanh thông tin hiện trạng, `EmergencySitRepModal` tự động biên soạn báo cáo tình huống theo định dạng in chuẩn khổ A4 (`@media print`).

*6. Xưởng số hóa và biên tập sông suối (FVM River Editor Studio):*
Phân hệ `RiverEditorStudioPage` / `RiverEditorStudioModal` cho phép người dùng vẽ thêm suối nhánh hoặc kênh dẫn mới ngay trên sa bàn 3D với tính năng tự động bắt dính đáy thung lũng DEM 30 m, chọn nắn lại các khúc cua của sông sẵn có từ RiverATLAS, sử dụng công cụ tẩy xóa (`Eraser Tool`) để loại bỏ đối tượng sông/hồ hiển thị sai lệch, khôi phục nguyên trạng từ danh mục quản lý và xuất/nhập tệp GeoJSON nạp nóng tức thời vào bản đồ đang chạy.
