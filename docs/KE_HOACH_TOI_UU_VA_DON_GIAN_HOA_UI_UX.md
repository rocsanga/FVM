# 🧭 KẾ HOẠCH CHI TIẾT TỐI ƯU HÓA & ĐƠN GIẢN HÓA GIAO DIỆN NGƯỜI DÙNG (UI/UX)
## HỆ THỐNG BẢN ĐỒ 3D THỦY VĂN, ĐỊA HÌNH & MÔ PHỎNG NGẬP LỤT LIÊN TỈNH KHÁNH HÒA - NINH THUẬN (FVM 3D)

> **Mục tiêu tối thượng:** Chuyển đổi toàn diện FVM 3D từ giao diện dạng trang cuộn truyền thống sang **Trung tâm Chỉ huy Tác chiến Không gian Tràn Viền (Immersive Full-Screen Command Center)**; loại bỏ hoàn toàn hiện tượng kẹt cuộn (Scroll Trap), thanh lọc các phím điều hướng trùng lặp, giải quyết xung đột vị trí hiển thị các thẻ thông tin và tối ưu hóa luồng tương tác tác chiến PCTT & TKCN.  
> **Tiêu chuẩn chất lượng:** Duy trì 100% độ tin cậy của 14 phân hệ kiểm thử tự động (`npm run test:all`) và 0 lỗi cảnh báo TypeScript (`npm run lint`).

---

```mermaid
flowchart TD
    subgraph G1["GIAI ĐOẠN 1: BỐ CỤC TRÀN VIỀN (FULL-SCREEN IMMERSIVE)"]
        A1["Layout 100vh / h-screen không thanh cuộn dọc"]
        A2["Thu gọn Header (48px) & Ticker Bar tinh gọn"]
        A3["Giải phóng 100% diện tích cho 3D Map Viewport"]
        A4["Triệt tiêu hiện tượng kẹt cuộn (Scroll Trap)"]
    end

    subgraph G2["GIAI ĐOẠN 2: HỢP NHẤT CỤM ĐIỀU HƯỚNG BẢN ĐỒ"]
        B1["Xóa bỏ nút 2D/3D & La bàn trùng lặp ở góc dưới"]
        B2["Chuẩn hóa cụm Camera Cluster duy nhất bên phải"]
        B3["Tích hợp Zoom In/Out, Tilt Stepper & Fullscreen"]
        B4["Bổ sung phím tắt trực tiếp (N: Bắc, 3: 3D/2D)"]
    end

    subgraph G3["GIAI ĐOẠN 3: TỐI GIẢN THANH CÔNG CỤ TRÊN (TOP BAR)"]
        C1["Đưa API Key & FPS Counter vào Settings Popover"]
        C2["Mở rộng SmartSearchBar làm tâm điểm tra cứu"]
        C3["Thêm Quick-Filter Chips (Nha Trang, Phan Rang, Đá Bàn...)"]
        C4["Hỗ trợ phím tắt tìm kiếm nhanh Ctrl+K"]
    end

    subgraph G4["GIAI ĐOẠN 4: CHUẨN HÓA DRAWER & TRỊ XUNG ĐỘT THẺ"]
        D1["Chuẩn hóa Right Slide-over Panels (w-88)"]
        D2["Di chuyển thẻ Shelter sang góc trái dưới đồng bộ SmartBadge3D"]
        D3["Tách biệt vùng hiển thị: Trái (Đối tượng) - Phải (Công cụ)"]
        D4["Chống đè lấp lên thanh dock RightToolstripDock"]
    end

    subgraph G5["GIAI ĐOẠN 5: TỐI ƯU CHUYỂN TAB & GIỮ CANVAS WEBGL"]
        E1["Duy trì Canvas WebGL trong DOM (Không Unmount)"]
        E2["Chuyển tab tức thời 0ms không tải lại dữ liệu"]
        E3["Hỗ trợ Bottom Sheet mở nhanh bảng 32 trạm/10 hồ"]
        E4["FlyTo mượt mà từ bảng giám sát sang mô hình 3D"]
    end

    subgraph G6["GIAI ĐOẠN 6: CHUẨN HÓA THẨM MỸ & KIỂM THỬ HỒI QUY"]
        F1["Chuẩn hóa Dark Glassmorphism & Phân cấp màu cảnh báo"]
        F2["Tối ưu GPU fill-rate và hiệu năng đồ họa"]
        F3["Chạy bộ kiểm thử tự động 14 phân hệ (test:all)"]
        F4["Xác thực đóng gói sản xuất (npm run build)"]
    end

    G1 --> G2 --> G3 --> G4 --> G5 --> G6
```

---

## 📌 GIAI ĐOẠN 1: TỐI ƯU KIẾN TRÚC LAYOUT TOÀN MÀN HÌNH (FULL-SCREEN IMMERSIVE COMMAND CENTER)

### 1.1. Hiện trạng & Phân tích nguyên nhân
- Giao diện hiện tại trong `App.tsx` sử dụng bố cục dọc thông thường (`min-h-screen flex flex-col`) với `<main className="flex-1 p-6 space-y-6 max-w-7xl">`.
- Phía trên bản đồ có Header (~75px), Subnav (~45px), 4 thẻ KPI lớn (~120px) và tiêu đề phân khu (~40px), tổng cộng chiếm gần 300px chiều cao.
- Bản đồ bị gán cứng `h-[840px]`. Tổng chiều cao vượt quá 1100px khiến trên các màn hình chuẩn Full HD (1080p) hoặc máy tính bảng, thanh HUD đo cao độ dưới chân (`bottom-4`) bị đẩy tụt xuống đáy (below the fold).
- Khi người dùng muốn xem số liệu cao độ hoặc thanh công cụ đáy, họ phải cuộn trang. Nhưng khi đặt con trỏ chuột trên vùng bản đồ thì MapLibre bắt sự kiện lăn chuột để phóng to/thu nhỏ (Zoom), dẫn đến hiện tượng "Scroll Trap" rất khó chịu.

### 1.2. Giải pháp kỹ thuật chi tiết
1. **Chuyển `App.tsx` sang chế độ `h-screen w-screen overflow-hidden flex flex-col`**:
   - Header cố định mỏng nhẹ (`h-12` ~ 48px), kính mờ siêu nhẹ `glass-panel`.
   - Loại bỏ khoảng đệm lãng phí `p-6 space-y-6 max-w-7xl`, cho phép bản đồ chiếm trọn `100%` bề ngang và chiều cao còn lại.
2. **Gom 4 thẻ KPI lớn thành một thanh Ticker Bar tinh gọn (Compact Operational Status Bar)**:
   - Chiều cao chỉ ~28px - 32px đặt ngay dưới Header hoặc tích hợp trực tiếp vào thanh tiêu đề.
   - Hiển thị 4 chỉ số tác chiến dạng thẻ chip mini:
     + 📍 *Phạm vi*: 8.500+ km² (15/15 ĐVHC)
     + 📡 *Quan trắc*: 32 Trạm (19 BĐ3, 3 BĐ2)
     + 🏞 *Hồ chứa*: 10 Hồ (568M m³)
     + 🛰 *Dữ liệu*: Sentinel-1 SAR & GloFAS 10 ngày
3. **TerrainMapEngine chiếm trọn không gian `flex-1 w-full h-full relative`**:
   - Thay thế `h-[840px]` bằng `w-full h-full`.
   - Thanh HUD đo cao độ luôn hiển thị cố định ở vị trí `bottom-4` cách đáy màn hình chuẩn xác, không bao giờ bị che khuất.

### 1.3. Check-list nghiệm thu Giai đoạn 1
- [x] Chuyển đổi khung chứa `App.tsx` thành `100vh / h-screen` triệt tiêu hoàn toàn thanh cuộn dọc trang ngoài.
- [x] Tinh gọn Header xuống chiều cao 48px.
- [x] Chuyển đổi 4 thẻ KPI lớn thành thanh Mini Status Ticker Bar tiết kiệm diện tích.
- [x] Cập nhật `TerrainMapEngine` thành `w-full h-full flex-1`.
- [x] Kiểm tra thanh HUD cao độ luôn nổi rõ ràng tại đáy màn hình trên mọi kích thước cửa sổ.
- [x] Chạy `npm run lint` và `npm run test:all` xác nhận 100% ĐẠT.

---

## 📌 GIAI ĐOẠN 2: HỢP NHẤT VÀ TINH GIẢN CỤM ĐIỀU HƯỚNG BẢN ĐỒ (UNIFIED CAMERA CLUSTER)

### 2.1. Hiện trạng & Phân tích nguyên nhân
- Góc phải màn hình hiện đang tồn tại **2 cụm nút điều khiển bị trùng lặp**:
  + Trong `RightToolstripDock.tsx`: Đã có nút chuyển 2D/3D (dòng 252) và nút la bàn Reset North (dòng 270).
  + Trong `TerrainMapEngine.tsx` (dòng 838-903): Lại có thêm một khối nút 2D/3D to, một la bàn hiển thị góc xoay, cụm phím Pitch (+Tilt, -Tilt) và phím Zoom In/Out.
- Sự trùng lặp này gây rối mắt, làm phân mảnh không gian thao tác và chiếm dụng diện tích mặt nước/núi non 3D phía đông.

### 2.2. Giải pháp kỹ thuật chi tiết
1. **Loại bỏ khối nút trùng lặp ở `bottom-20 right-4` trong `TerrainMapEngine.tsx`**.
2. **Xây dựng Cụm điều hướng tác chiến thống nhất (Unified Camera & Navigation Cluster)**:
   - Xếp gọn ở góc dưới bên phải hoặc tích hợp mượt mà ở phần chân của `RightToolstripDock`:
     + **La bàn xoay 360° (Interactive Compass)**: Kim la bàn xoay đồng bộ góc Bearing thực tế của camera; nhấp chuột để đưa ngay về hướng chính Bắc (`bearing: 0`).
     + **Nút chuyển đổi 2D / 3D**: Chuyển đổi một chạm giữa góc nhìn thẳng 0° (bản đồ quy hoạch 2D) và góc nghiêng 65° (sa bàn địa hình 3D).
     + **Cụm điều khiển góc nghiêng (Tilt Stepper)**: Tăng/giảm độ nghiêng camera nhìn ngang sườn núi hoặc nhìn từ đỉnh mây.
     + **Cụm phóng to / thu nhỏ (Zoom Control)**: Phím `+` và `-` mượt mà.
     + **Nút Toàn màn hình (Fullscreen Toggle)**: Phóng to toàn màn hình không viền trình duyệt khi tác chiến.
3. **Bổ sung phím tắt trực tiếp từ bàn phím**:
   - Phím `N`: Khôi phục hướng Bắc (`Reset North`).
   - Phím `3`: Chuyển đổi nhanh 2D ↔ 3D.
   - Phím `+` / `-`: Phóng to / Thu nhỏ bản đồ.

### 2.3. Check-list nghiệm thu Giai đoạn 2
- [ ] Xóa bỏ hoàn toàn mã nguồn các nút điều khiển dư thừa tại dòng 838-903 của `TerrainMapEngine.tsx`.
- [ ] Hoàn thiện Cụm điều khiển điều hướng Camera thống nhất, đạt tính thẩm mỹ Dark Glassmorphism cao cấp.
- [ ] Đảm bảo kim la bàn xoay mượt theo góc quay bản đồ và click reset hướng Bắc hoạt động chính xác.
- [ ] Thêm nút Toggle Fullscreen và phím tắt bàn phím tiện ích.
- [ ] Chạy `npm run lint` và `npm run test:all` xác nhận 100% ĐẠT.

---

## 📌 GIAI ĐOẠN 3: TỐI GIẢN THANH CÔNG CỤ TRÊN (TOP FLOATING BAR) & QUẢN TRỊ SETTINGS

### 3.1. Hiện trạng & Phân tích nguyên nhân
- Trên thanh nổi phía trên bản đồ (`TerrainMapEngine.tsx`), hiện đang hiển thị cùng lúc:
  + Thẻ "3D Terrain Mesh Engine - Sẵn Sàng"
  + Thẻ "API Key: pk.eyJ1... Kích hoạt" (lộ chuỗi API token dài)
  + Thẻ "FPS: 60 - Mượt mà"
  + Hộp tìm kiếm `SmartSearchBar`
- Chuỗi API Key và chỉ số FPS là các thông số dành cho lập trình viên (Developer/Debugging tools). Việc hiển thị công khai trên giao diện chính khiến thanh tìm kiếm bị chèn ép, co cụm và gây mất tập trung.

### 3.2. Giải pháp kỹ thuật chi tiết
1. **Đưa API Key và FPS Counter vào Hộp thoại Cài đặt Tinh gọn (Settings & System Info Popover)**:
   - Thay thế bằng một icon bánh răng nhỏ (`Settings` / `Sliders`) trên Header hoặc góc trên bên phải.
   - Khi nhấp vào mới mở popover hiển thị: API Key cấu hình, FPS thời gian thực, độ trễ DEM benchmark và tình trạng kết nối.
2. **Nâng cấp `SmartSearchBar` thành trung tâm điều hướng không gian**:
   - Đặt tại góc trên bên trái với chiều rộng tối ưu (`w-80` đến `w-96`), có biểu tượng kính lúp và dòng gợi ý `Tìm huyện, hồ chứa hoặc tọa độ... (Ctrl+K)`.
   - Hỗ trợ phím tắt toàn cục `Ctrl + K` hoặc dấu `/` để focus ngay vào ô tìm kiếm.
3. **Bổ sung các nút bấm nhanh (Quick-Filter Action Chips)**:
   - Dưới hoặc cạnh ô tìm kiếm, bổ sung 4-5 chip nhỏ để bay nhanh tới các điểm trọng yếu:
     + `[TP. Nha Trang]` • `[TP. Phan Rang]` • `[Rốn lũ Diên Khánh]` • `[Hồ Đá Bàn]` • `[Hồ Sông Than]`

### 3.3. Check-list nghiệm thu Giai đoạn 3
- [ ] Ẩn các badge kỹ thuật (API Key string, FPS) khỏi thanh nổi chính; gom vào menu Settings/Info.
- [ ] Mở rộng không gian hiển thị cho `SmartSearchBar`, gán phím tắt `Ctrl + K`.
- [ ] Thêm dải phím tắt nhanh (Quick Chips) bay tới các địa bàn nóng nhất.
- [ ] Giữ nguyên 100% giải thuật phân tích cú pháp GPS và 25 địa danh tra cứu cố định (đảm bảo Phân hệ 12 test:all luôn passed).
- [ ] Chạy `npm run lint` và `npm run test:all` xác nhận 100% ĐẠT.

---

## 📌 GIAI ĐOẠN 4: CHUẨN HÓA NGĂN KÉO TRƯỢT (SLIDE-OVER DRAWER) & GIẢI QUYẾT XUNG ĐỘT VỊ TRÍ THẺ

### 4.1. Hiện trạng & Phân tích nguyên nhân
- Khi kích hoạt công cụ "Phân vùng rủi ro ngập & Tuyến sơ tán" từ `RightToolstripDock`, panel mở ra ở `top-20 right-16`.
- Nếu người dùng nhấp vào một Điểm trú ẩn (`EmergencyShelter`), thẻ chi tiết (`selectedShelter`) lại hiển thị tại `top-20 right-4` (`FloodRiskControls.tsx#L74`). Vị trí này đè trực tiếp lên thanh công cụ `RightToolstripDock`.
- Các panel của Strahler Rivers, Hillshade, Exaggeration có kích thước và khoảng cách khác nhau, thiếu sự đồng bộ trong trải nghiệm người dùng.

### 4.2. Giải pháp kỹ thuật chi tiết
1. **Chuẩn hóa nguyên tắc phân bổ không gian hiển thị trên màn hình (Zonal Spatial Architecture)**:
   - **Khu vực Cạnh Phải (Tools & Layers Drawer)**:
     + Dành riêng cho `RightToolstripDock` và các Panel điều khiển lớp dữ liệu (`w-88`).
     + Khi kích hoạt một công cụ (Strahler, Ngập lụt, Đổ bóng...), panel trượt ra trơn tru từ cạnh phải, có khoảng đệm an toàn không đè lên các icon khác.
   - **Khu vực Cạnh Trái Dưới (Entity Detail Zone)**:
     + Dành riêng cho **Thẻ chi tiết đối tượng được người dùng nhấp chọn** (`bottom-16 left-4`).
     + Đồng bộ hóa: Cả `SmartBadge3D` (khi click trạm thủy văn / hồ chứa) và `EmergencyShelterDetailCard` (khi click điểm sơ tán trú ẩn) đều xuất hiện cố định tại góc này.
     + Bố cục cân xứng: Cạnh trái đọc thông tin đối tượng - Cạnh phải chỉnh sửa lớp bản đồ.
   - **Khu vực Cạnh Đáy Giữa (Telemetry HUD Zone)**:
     + Dành riêng cho thanh Dynamic Elevation & Coordinates HUD (`bottom-4 left-1/2`).
2. **Khắc phục triệt để lỗi thẻ Shelter đè lên Toolstrip**:
   - Sửa tọa độ của `selectedShelter` trong `FloodRiskControls.tsx` từ `top-20 right-4` sang `bottom-16 left-4`.
   - Bổ sung hiệu ứng xuất hiện mượt mà (`animate-in fade-in slide-in-from-left-4`).

### 4.3. Check-list nghiệm thu Giai đoạn 4
- [ ] Sửa tọa độ hiển thị thẻ điểm sơ tán `selectedShelter` sang góc trái dưới (`bottom-16 left-4`).
- [ ] Chuẩn hóa chiều rộng (`w-88`), khoảng đệm và hiệu ứng trượt của các panel trong `RightToolstripDock`.
- [ ] Kiểm tra khả năng mở đồng thời: Bật lớp ngập lụt + click xem điểm trú ẩn + click xem trạm thủy văn không bị chồng lấn hay đè nút.
- [ ] Hỗ trợ phím tắt `Esc` để đóng nhanh panel đang mở.
- [ ] Chạy `npm run lint` và `npm run test:all` xác nhận 100% ĐẠT.

---

## 📌 GIAI ĐOẠN 5: TỐI ƯU HÓA CHUYỂN ĐỔI TAB & DUY TRÌ BẢN ĐỒ TRONG DOM (ZERO UNMOUNT)

### 5.1. Hiện trạng & Phân tích nguyên nhân
- Trong `App.tsx`, việc chuyển giữa Tab 1 (`map3d`) và Tab 2 (`hydrology`) được thực hiện bằng điều kiện `{currentAppTab === 'map3d' && <TerrainMapEngine />}`.
- Khi người dùng chuyển sang Tab Giám sát thủy văn, component `TerrainMapEngine` bị unmount hoàn toàn.
- Khi quay lại Tab Bản đồ 3D, WebGL Context, các tile vệ tinh và 6 lớp thủy văn phải khởi tạo lại từ đầu, gây hiện tượng chớp nháy (flash) và lag giật trong 1-2 giây.
- Luồng thao tác: Người dùng đang xem danh sách hồ ở Tab 2, bấm "Bay tới điểm" thì hệ thống phải mount lại bản đồ rồi mới flyTo, làm mất tính liên tục của trải nghiệm.

### 5.2. Giải pháp kỹ thuật chi tiết
1. **Duy trì `TerrainMapEngine` luôn được mounted trong DOM**:
   - Sử dụng CSS class ẩn hiện thông minh (`hidden` / `visible` hoặc `absolute inset-0 pointer-events-none opacity-0`) thay vì hủy bỏ node DOM.
   - Nhờ đó, WebGL context của MapLibre được giữ nguyên vẹn trong bộ nhớ GPU, chuyển tab diễn ra tức thì với độ trễ $0\text{ ms}$.
2. **Cung cấp chế độ xem Bảng Thủy Văn dạng Ngăn Kéo Nổi (Bottom Drawer / Sliding Sheet)**:
   - Bên cạnh việc xem toàn màn hình Tab 2, bổ sung thêm một nút "Bảng nhanh 32 trạm & 10 hồ" ngay trên bản đồ 3D.
   - Khi bấm, một ngăn kéo trượt nhẹ từ dưới lên chiếm 40% chiều cao màn hình, cho phép vừa lọc bảng số liệu vừa nhìn thấy vị trí camera 3D tương ứng.
3. **Tối ưu hóa thao tác "Bay tới điểm" (Smooth Camera FlyTo)**:
   - Khi nhấp chọn bất kỳ trạm quan trắc hoặc hồ đập nào trong bảng, bản đồ tự động chuyển góc nhìn, hạ độ cao và phóng to mượt mà mà không có bất kỳ độ trễ nào.

### 5.3. Check-list nghiệm thu Giai đoạn 5
- [ ] Thay thế cơ chế conditional unmount trong `App.tsx` bằng kỹ thuật giữ Canvas WebGL trong DOM.
- [ ] Kiểm tra tốc độ chuyển đổi giữa 2 tab: Đạt tức thời $0\text{ ms}$, không bị mất cache bản đồ nền.
- [ ] Kiểm tra tính năng "Bay tới điểm" từ danh sách trạm sang bản đồ 3D hoạt động hoàn hảo.
- [ ] Đo lường tài nguyên GPU/RAM đảm bảo duy trì ổn định không rò rỉ bộ nhớ.
- [ ] Chạy `npm run lint` và `npm run test:all` xác nhận 100% ĐẠT.

---

## 📌 GIAI ĐOẠN 6: CHUẨN HÓA THẨM MỸ, DARK GLASSMORPHISM & KIỂM THỬ HỒI QUY TOÀN HỆ THỐNG

### 6.1. Hiện trạng & Phân tích nguyên nhân
- Một số thành phần giao diện sử dụng quá nhiều màu sắc viền dạ quang cạnh tranh nhau (Cyan, Emerald, Amber, Purple, Rose), gây quá tải thị giác khi tác chiến trong điều kiện thiếu sáng.
- Cần chuẩn hóa lại bảng mã màu phân cấp rủi ro quốc tế và tối ưu hóa CSS blur để tăng tốc độ dựng hình (GPU frame rate) trên các máy tính cấu hình văn phòng.

### 6.2. Giải pháp kỹ thuật chi tiết
1. **Chuẩn hóa bảng màu tác chiến chuyên nghiệp (Disaster Response Color Hierarchy)**:
   - **Nền & Cấu trúc**: Dark Slate (`#020814` đến `#0f172a`), kính mờ đồng nhất `backdrop-blur-md`.
   - **Thủy văn & Dòng chảy**: Cyan (`#06b6d4` / `#22d3ee`).
   - **Bình thường / An toàn**: Emerald (`#10b981`).
   - **Cảnh báo Báo động 1**: Yellow (`#eab308`).
   - **Nguy cơ Báo động 2**: Orange (`#f97316`).
   - **Báo động khẩn cấp Báo động 3 / Ngập sâu > 2m**: Red Pulse (`#ef4444`).
2. **Tối ưu hóa hiệu năng render GPU (CSS GPU Fill-Rate Optimization)**:
   - Giảm bán kính blur từ 16px xuống 8px đối với các panel phụ để tiết kiệm tài nguyên GPU.
   - Thêm thuộc tính `contain: layout style paint` cho các container nổi.
3. **Bộ kiểm thử hồi quy bắt buộc (Mandatory Regression Testing)**:
   - Thực thi toàn bộ 14 phân hệ kiểm thử:
     ```powershell
     npm.cmd run test:all
     ```
   - Kiểm tra kiểu dữ liệu TypeScript:
     ```powershell
     npm.cmd run lint
     ```
   - Kiểm tra đóng gói sản phẩm hoàn chỉnh:
     ```powershell
     npm.cmd run build
     ```

### 6.3. Check-list nghiệm thu Giai đoạn 6
- [ ] Chuẩn hóa bảng màu cảnh báo đồng nhất trên toàn bộ các modal, popover và HUD.
- [ ] Áp dụng các tối ưu hóa GPU fill-rate và hardware-acceleration cho giao diện.
- [ ] Kiểm tra kiểu dữ liệu tĩnh `npm run lint` đạt 0 lỗi cảnh báo.
- [ ] Chạy bộ kiểm thử tự động `npm run test:all` đạt 100% (14/14 phân hệ, 249 assertions).
- [ ] Chạy lệnh đóng gói `npm run build` tạo thành công thư mục `dist/` không có cảnh báo nghiêm trọng.
- [ ] Nghiệm thu toàn diện giao diện thực tế trên trình duyệt tại `http://localhost:3002/`.

---

## 📊 BẢNG TỔNG KẾT TIẾN ĐỘ & CHECKLIST CỦA 6 GIAI ĐOẠN

| Giai đoạn | Nội dung trọng tâm | Trạng thái | Số tiêu chí kiểm thử |
| :---: | :--- | :---: | :---: |
| **Giai đoạn 1** | Tối ưu bố cục tràn viền Fullscreen `100vh` & Ticker Bar tinh gọn | ⏳ Sẵn sàng | 6 mục |
| **Giai đoạn 2** | Hợp nhất cụm điều khiển Camera và La bàn góc phải duy nhất | ⏳ Sẵn sàng | 5 mục |
| **Giai đoạn 3** | Tối giản thanh công cụ trên, ẩn thông tin Dev, mở rộng Search Bar | ⏳ Sẵn sàng | 5 mục |
| **Giai đoạn 4** | Chuẩn hóa ngăn kéo trượt Slide-over Drawer & Trị xung đột thẻ | ⏳ Sẵn sàng | 5 mục |
| **Giai đoạn 5** | Tối ưu chuyển tab, giữ nguyên Canvas WebGL không unmount | ⏳ Sẵn sàng | 5 mục |
| **Giai đoạn 6** | Chuẩn hóa thẩm mỹ Dark Glassmorphism & Kiểm thử hồi quy 100% | ⏳ Sẵn sàng | 6 mục |
| **TỔNG CỘNG** | **Kế hoạch Tối ưu hóa Toàn diện UI/UX Hệ Thống FVM 3D** | ⏳ **6 Giai đoạn** | **32 tiêu chí** |

