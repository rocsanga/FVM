# 🛠️ KẾ HOẠCH CHI TIẾT TINH GIẢN & LOẠI BỎ TÍNH NĂNG DƯ THỪA
## HỆ THỐNG BẢN ĐỒ 3D THỦY VĂN & ĐỊA HÌNH KHÁNH HÒA - NINH THUẬN (FVM 3D)
### CĂN CỨ VÀO: `docs/KE_HOACH_TRIEN_KHAI.md`

---

> **Mục tiêu chiến lược:** Đưa hệ thống trở về đúng trọng tâm tác chiến phòng chống thiên tai, cứu hộ cứu nạn và giám sát thủy văn liên tỉnh; triệt tiêu các tính năng thừa, trùng lặp giao diện, xung đột render đồ họa WebGL và mã nguồn chết (dead code).  
> **Thời gian thực hiện dự kiến:** 4 giai đoạn kỹ thuật liền mạch.  
> **Cam kết an toàn:** Không làm gián đoạn các luồng nghiệp vụ cốt lõi (Bản đồ 3D địa hình, Biểu tượng nổi & thân neo 3D, Giám sát 32 trạm thủy văn - mưa, 10 hồ đập, GeoAI 500 cây, Phân vùng rủi ro lũ & tuyến sơ tán).

---

```mermaid
flowchart TD
    subgraph P1["GIAI ĐOẠN 1: TINH GIẢN NAVIGATION & GIAO DIỆN CẤP 1 (App.tsx)"]
        A1["Lược bỏ Tab Reservoirs (trùng lặp với Hydrology)"]
        A2["Lược bỏ Tab DEM Coverage (tuân thủ việc bỏ GĐ 7)"]
        A3["Gỡ bỏ nút Microsecond Benchmark khỏi UI người dùng"]
        A4["Chuyển giao 15 ĐVHC hoàn toàn sang SmartSearchBar"]
    end

    subgraph P2["GIAI ĐOẠN 2: KHẮC PHỤC XUNG ĐỘT RENDER WEBGL LỚP NGẬP LỤT"]
        B1["Tắt Layer 6 trong Hydro3DEngineLayers"]
        B2["Chuẩn hóa phân vùng ngập duy nhất tại FloodHazardLayer"]
        B3["Triệt tiêu hiện tượng nhấp nháy đa giác z-fighting"]
        B4["Đồng nhất bộ lọc kịch bản ngập RP10/RP50/RP100"]
    end

    subgraph P3["GIAI ĐOẠN 3: HỢP NHẤT MẶT CẮT & DỌN DẸP MÃ NGUỒN CHẾT"]
        C1["Hợp nhất RiverCrossSectionModal vào InteractiveCrossSectionModal"]
        C2["Xóa bỏ component mồ côi StrahlerRiverNetworkLayer.tsx"]
        C3["Dọn dẹp các import thừa và file GeoJSON trùng lặp"]
    end

    subgraph P4["GIAI ĐOẠN 4: KIỂM ĐỊNH ĐÓNG GÓI & CẬP NHẬT TÀI LIỆU"]
        D1["Kiểm tra Static Type Checking (npm run lint)"]
        D2["Kiểm tra Production Bundle (npm run build)"]
        D3["Cập nhật lại docs/THONG_KE_TOAN_BO_TINH_NANG_DU_AN.md"]
    end

    P1 --> P2 --> P3 --> P4
```

---

## 📌 GIAI ĐOẠN 1: TINH GIẢN THANH ĐIỀU HƯỚNG CẤP ỨNG DỤNG & LOẠI BỎ CÔNG CỤ DEV KHỎI UI

### 1.1. Các hạng mục xử lý cụ thể
1. **Lược bỏ Tab `reservoirs` ("10 Hồ Chứa & Đập Thủy Điện")**:
   - *Nguyên nhân:* Tab này trong `App.tsx` render trùng lặp $100\%$ component `<HydrologyDashboard />` với Tab 2 (`hydrology`). Bản thân `HydrologyDashboard` đã có sẵn tab con "Hồ Chứa & Thủy Điện" với đầy đủ 10 công trình, biểu đồ xả lũ và mặt cắt đập.
   - *Hành động:* Xóa tab `reservoirs` khỏi thanh `<nav>`, chuyển hướng người dùng khi cần xem hồ chứa trực tiếp vào Tab Giám sát thủy văn hoặc nhấp chọn hồ ngay trên Bản đồ 3D.
2. **Lược bỏ Tab `dem_coverage` ("Địa Hình 15 ĐVHC & Đo Đạc")**:
   - *Nguyên nhân:* Tuân thủ đúng cam kết trong `KE_HOACH_TRIEN_KHAI.md` (mục Giai đoạn 7 đã được lược bỏ để tinh gọn hệ thống). Bảng tra cứu 15 ĐVHC bị thừa vì đã có thanh tìm kiếm `SmartSearchBar` và HUD cao độ tức thời dưới chân bản đồ.
   - *Hành động:* Gỡ bỏ tab `dem_coverage` và toàn bộ khối bảng tĩnh 15 huyện thị khỏi `App.tsx`.
3. **Gỡ bỏ nút và bộ đo "Microsecond Benchmark Engine" (10.000 lượt đo) trên UI**:
   - *Nguyên nhân:* Đây là công cụ profiling nội bộ của developer, không phục vụ chỉ huy cứu nạn và tiềm ẩn nguy cơ làm nghẽn giao diện người dùng nếu bị bấm liên tục.
   - *Hành động:* Xóa các state `benchmarkResult`, `isBenchmarking` và hàm `runLiveBenchmark` khỏi giao diện `App.tsx`. Thuật toán đo đạc vẫn được lưu giữ trong script `scripts/test_elevation.ts`.

### 1.2. Kết quả sau Giai đoạn 1:
- Menu chính tinh gọn từ **4 tab xuống còn đúng 2 tab trọng tâm**:
  1. 🏔️ **Bản Đồ 3D Thủy Văn & Địa Hình** (`map3d`)
  2. 📊 **Bảng Giám Sát Thủy Văn Liên Tỉnh** (`hydrology`)
- Tải trang ban đầu nhanh hơn, loại bỏ hoàn toàn các thành phần thừa trên giao diện chính.

---

## 📌 GIAI ĐOẠN 2: KHẮC PHỤC XUNG ĐỘT RENDER WEBGL & CHUẨN HÓA LỚP BẢN ĐỒ NGẬP LỤT

### 2.1. Các hạng mục xử lý cụ thể
1. **Giải quyết xung đột chồng lấn đa giác ngập (Z-Fighting)**:
   - *Nguyên nhân:* Cả `Hydro3DEngineLayers.tsx` (Layer 6: `khanhhoa_ninhthuan_flood_depth_hecras.geojson`) và `FloodHazardLayer.tsx` (`flood_zones_unified.json`) đều đang được kích hoạt và render các vùng ngập RP10, RP50, RP100 đè lên nhau.
   - *Hành động:* Tắt nguồn và layer ngập lụt (Layer 6) trong `Hydro3DEngineLayers.tsx`. Giao toàn quyền quản lý, hiển thị và phân cấp màu sắc độ sâu ngập lũ cho một đầu mối duy nhất là `FloodHazardLayer.tsx` (theo đúng thiết kế GĐ 6 trong `KE_HOACH_TRIEN_KHAI.md`).
2. **Đồng nhất bộ điều khiển kịch bản ngập**:
   - *Hành động:* Sử dụng `FloodRiskControls.tsx` làm trung tâm điều khiển bộ lọc kịch bản (RP10, RP50, RP100) và cấp độ sâu ngập; loại bỏ checkbox ngập lụt thừa trong `StrahlerRiverControls.tsx` để `StrahlerRiverControls` chỉ tập trung vào phân cấp bậc mạng sông (Cấp 1 đến Cấp 6+).

### 2.2. Kết quả sau Giai đoạn 2:
- Triệt tiêu $100\%$ hiện tượng nhấp nháy đa giác (z-fighting) và sai lệch màu sắc do độ mờ (opacity) bị chồng lấp.
- Tiết kiệm bộ nhớ GPU WebGL, duy trì ổn định tốc độ khung hình $\ge 55\text{ FPS}$ ngay cả khi bật toàn bộ các lớp thủy văn.

---

## 📌 GIAI ĐOẠN 3: HỢP NHẤT PHÂN HỆ TRẮC DIỆN MẶT CẮT & LOẠI BỎ MÃ NGUỒN CHẾT

### 3.1. Các hạng mục xử lý cụ thể
1. **Hợp nhất trải nghiệm trắc diện mặt cắt**:
   - *Nguyên nhân:* Đang có 2 modal mặt cắt riêng biệt (`RiverCrossSectionModal.tsx` mở từ sông/trạm và `InteractiveCrossSectionModal.tsx` mở từ dock phải).
   - *Hành động:* Tích hợp chức năng hiển thị trắc diện lòng sông trạm đo thủy văn và công thức Manning vào chung phân hệ `InteractiveCrossSectionModal.tsx`. Thống nhất một lối vào duy nhất từ nút công cụ trên Dock phải và từ thao tác nhấp trạm đo.
2. **Xóa bỏ component mồ côi `StrahlerRiverNetworkLayer.tsx`**:
   - *Nguyên nhân:* File này dài hơn 200 dòng code nhưng không được sử dụng ở bất kỳ đâu trong toàn bộ dự án (toàn bộ logic vẽ sông đã chuyển sang `Hydro3DEngineLayers.tsx`).
   - *Hành động:* Di chuyển các interface kiểu dữ liệu dùng chung (`StrahlerRiverProperties`, `StrahlerFilterType`) vào file định nghĩa kiểu chuẩn, sau đó xóa bỏ tệp `StrahlerRiverNetworkLayer.tsx`.
3. **Dọn dẹp tùy chọn chiếu sáng thiên văn trang trí**:
   - *Hành động:* Giữ chế độ Hillshade tiêu chuẩn (đổ bóng sườn đồi tương phản cao phục vụ tác chiến ban đêm), ẩn nút kích hoạt `realtimeSolar` trên Dock phải để tối giản các công tắc không thiết thực.

### 3.2. Kết quả sau Giai đoạn 3:
- Giảm số lượng component trùng lặp, mã nguồn sạch sẽ, không còn file thừa.
- Trải nghiệm người dùng đồng nhất khi phân tích mặt cắt hình học lòng sông và địa hình.

---

## 📌 GIAI ĐOẠN 4: KIỂM THỬ ĐÓNG GÓI TOÀN BỘ & CẬP NHẬT TÀI LIỆU THỐNG KÊ

### 4.1. Các hạng mục xử lý cụ thể
1. **Kiểm tra kiểu dữ liệu tĩnh (Type Checking)**:
   - Chạy lệnh `npm run lint` (`tsc --noEmit`) đảm bảo toàn bộ dự án không có bất kỳ lỗi cú pháp, kiểu dữ liệu hay biến không sử dụng.
2. **Kiểm thử đóng gói sản phẩm (Production Build)**:
   - Chạy lệnh `npm run build` để kiểm tra quá trình biên dịch Vite và kiểm tra dung lượng gói bundle cuối cùng sau khi tinh giản.
3. **Cập nhật lại tài liệu thống kê tính năng**:
   - Chỉnh sửa tài liệu `docs/THONG_KE_TOAN_BO_TINH_NANG_DU_AN.md`:
     + Cập nhật lại kiến trúc giao diện (Menu 2 tab chuẩn).
     + Cập nhật lại hệ thống lớp thủy văn & ngập lụt thống nhất (loại bỏ mô tả về lớp ngập kép).
     + Cập nhật lại phân hệ mặt cắt hợp nhất.
     + Thêm mục **"Lịch sử Tinh giản & Tối ưu hóa (Refactoring Changelog)"** ghi lại các thành phần đã được dọn dẹp để phục vụ theo dõi dự án lâu dài.

---

## 📊 BẢNG THEO DÕI CÁC TÁC VỤ TINH GIẢN

| Giai Đoạn | Tác Vụ Cụ Thể | Tệp Tin Tác Động | Tiêu Chí Hoàn Thành (DoD) |
| :---: | :--- | :--- | :--- |
| **GĐ 1** | Lược bỏ tab `reservoirs`, tab `dem_coverage` & nút Benchmark | `src/App.tsx` | Menu chỉ còn 2 tab; không còn bảng 15 ĐVHC tĩnh; không còn nút benchmark |
| **GĐ 2** | Tắt lớp ngập trùng lặp trong `Hydro3DEngineLayers` | `src/components/Hydro3DEngineLayers.tsx`, `src/components/TerrainMapEngine.tsx` | Chỉ có `FloodHazardLayer` vẽ ngập; hết z-fighting; GPU mượt mà |
| **GĐ 3** | Xóa bỏ file mồ côi `StrahlerRiverNetworkLayer.tsx` & hợp nhất trắc diện | `src/components/StrahlerRiverNetworkLayer.tsx`, `src/components/InteractiveCrossSectionModal.tsx` | Xóa sạch file mồ côi; giao diện trắc diện đồng nhất |
| **GĐ 4** | Kiểm tra build & cập nhật tài liệu thống kê tính năng | `package.json`, `docs/THONG_KE_TOAN_BO_TINH_NANG_DU_AN.md` | `npm run build` thành công $100\%$; tài liệu phản ánh chính xác trạng thái mới |

