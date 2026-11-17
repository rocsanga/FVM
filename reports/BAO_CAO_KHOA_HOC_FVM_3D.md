# BÁO CÁO KHOA HỌC

## HỆ THỐNG BẢN ĐỒ 3D THỦY VĂN, ĐỊA HÌNH VÀ NGẬP LỤT FVM

**Phạm vi nghiên cứu:** khu vực Khánh Hòa – Ninh Thuận  
**Thời điểm tổng hợp:** 17/11/2026  
**Tính chất:** báo cáo tổng hợp hiện trạng dự án, không thay thế biên bản nghiệm thu hoặc kiểm định độc lập.

## Tóm tắt

FVM là ứng dụng bản đồ web 3D kết hợp dữ liệu địa hình, sông ngòi, trạm thủy văn, hồ chứa và các kịch bản ngập. Hệ thống giúp người dùng quan sát, tra cứu và trao đổi thông tin theo không gian; đồng thời tạo nền tảng cho nghiên cứu và phát triển các công cụ hỗ trợ phòng, chống thiên tai.

Qua khảo sát mã nguồn, một số dữ liệu và kết quả trong ứng dụng được tạo sẵn hoặc mô phỏng. Vì vậy, báo cáo phân biệt chức năng hiển thị với kết quả quan trắc, dự báo và kiểm định khoa học. Sản phẩm hiện phù hợp cho nghiên cứu, trình diễn và tham khảo; chưa đủ căn cứ để làm nguồn cảnh báo chính thức hay cơ sở duy nhất cho quyết định an toàn.

**Từ khóa:** WebGIS 3D, địa hình số, thủy văn, kịch bản ngập, Khánh Hòa – Ninh Thuận.

## 1. Bối cảnh và mục tiêu

Khu vực nghiên cứu có địa hình chuyển tiếp từ miền núi đến đồng bằng và ven biển. Thông tin về cao độ, sông, hồ, trạm đo và vùng ngập thường nằm ở các lớp dữ liệu khác nhau. Việc tích hợp các lớp này trên bản đồ 3D giúp quan sát mối liên hệ giữa địa hình và các đối tượng thủy văn trực quan hơn.

**Mục tiêu tổng quát:** xây dựng môi trường WebGIS 3D phục vụ quan sát và khai thác thông tin địa hình, thủy văn và ngập lụt.

**Mục tiêu cụ thể:**

1. Tổ chức dữ liệu địa hình và các đối tượng không gian trong cùng một hệ thống.
2. Cung cấp bản đồ tương tác, tra cứu vị trí và xem thông tin trạm, hồ, vùng ngập.
3. Hỗ trợ phân tích địa hình, giới thiệu kịch bản ngập và công cụ nghiên cứu GeoAI.
4. Tạo cơ sở để tiếp tục bổ sung dữ liệu thực, hiệu chỉnh mô hình và đánh giá độc lập.

Tên Khánh Hòa và Ninh Thuận được dùng để mô tả phạm vi địa lý của dữ liệu dự án; ranh giới và địa danh cần được đối chiếu với bộ dữ liệu hành chính chính thức trước khi dùng trong nghiệp vụ.

## 2. Nội dung và sản phẩm

| Nội dung | Chức năng chính | Lưu ý |
|---|---|---|
| Bản đồ địa hình 3D | Quan sát địa hình, điều khiển góc nhìn, tra cứu tọa độ và cao độ | Độ chính xác phụ thuộc dữ liệu nguồn và cách lấy mẫu |
| Thủy văn và hồ chứa | Hiển thị mạng sông, trạm đo, hồ và bảng giám sát | Luồng số liệu trong mã hiện có cơ chế mô phỏng, không chứng minh kết nối quan trắc trực tiếp |
| Ngập lụt và sơ tán | Hiển thị các vùng theo kịch bản cùng điểm, tuyến sơ tán | Cần xác minh nguồn gốc kịch bản và tình trạng thực địa |
| Phân tích và GeoAI | Hỗ trợ xem mặt cắt, đánh giá theo tọa độ và sinh mã nghiên cứu Google Earth Engine | Kết quả đánh giá trên web chưa phải dự báo đã được kiểm định |

Ứng dụng sử dụng React, TypeScript, Vite và MapLibre GL theo [cấu hình dự án](../package.json). Dữ liệu JSON/GeoJSON được nạp vào dịch vụ và các lớp bản đồ; giao diện chính gồm **Bản Đồ 3D** và **Bảng Giám Sát**. Bản đồ nền và địa hình hiển thị còn phụ thuộc các dịch vụ tile bên ngoài.

## 3. Phương pháp xử lý

### 3.1. Dữ liệu địa hình

Tài liệu dự án mô tả dữ liệu GeoTIFF đầu vào là NASADEM và quá trình tạo lưới độ cao phục vụ tra cứu [1], [2]. Ứng dụng nạp lưới từ JSON; các script cũng có xử lý tọa độ và lấy mẫu độ cao từ raster [3]. Nguồn gốc, phạm vi, hệ quy chiếu, mốc cao độ và sai số của bộ dữ liệu cần được xác nhận bằng siêu dữ liệu và hồ sơ xử lý.

Độ phân giải danh nghĩa của raster gốc không đồng nghĩa với độ chính xác độ cao hoặc độ phân giải của lưới sau lấy mẫu. Phóng đại địa hình chỉ giúp quan sát, không làm tăng độ chính xác.

### 3.2. Thủy văn và ngập lụt

Dữ liệu sông, hồ, trạm và vùng ngập được tổ chức thành các đối tượng không gian có hình học và thuộc tính. Dịch vụ trạm đọc dữ liệu cục bộ rồi mô phỏng biến động theo thời gian [4]. Một script tạo dữ liệu vùng ngập mang nhãn HEC-RAS sử dụng vị trí, bán kính và khoảng độ sâu khai báo sẵn; riêng script này không chứng minh đã chạy mô hình HEC-RAS [5].

Các nhãn RP10, RP50 và RP100 thường biểu thị chu kỳ lặp lại danh nghĩa; tương ứng xác suất vượt trong một năm khoảng 10%, 2% và 1%, nếu mô hình thống kê và dữ liệu phù hợp. Không nên hiểu là lũ xảy ra đúng mỗi 10, 50 hoặc 100 năm. Để xác nhận các nhãn trong dự án cần hồ sơ tính toán và kiểm định.

### 3.3. GeoAI

Mã đánh giá tọa độ sử dụng các điểm hiệu chuẩn và quy tắc dựa trên đặc trưng như cao độ, độ dốc, mưa và khoảng cách sông. Các chỉ số Random Forest trong dịch vụ được khai báo cố định; mã suy luận được khảo sát không nạp mô hình Random Forest đã huấn luyện [6]. Bộ sinh mã Google Earth Engine là công cụ tạo kịch bản nghiên cứu riêng, không chứng minh mô hình đã chạy hoặc được kiểm định trong ứng dụng [7].

Do chưa có đầy đủ hồ sơ thí nghiệm và kiểm định độc lập, không trình bày các con số Accuracy 89,2%, AUC 0,924 và F1 0,887 trong tài liệu cũ như kết quả khoa học đã xác lập.

## 4. Tiến trình xây dựng

Theo [kế hoạch triển khai](../docs/KE_HOACH_TRIEN_KHAI.md), công việc được tổ chức như sau:

| Giai đoạn | Nội dung |
|---|---|
| 1–3 | Chuẩn bị địa hình, xây dựng bản đồ 3D và biểu tượng các đối tượng |
| 4–6 | Tích hợp thông tin trạm, hồ, công cụ GeoAI, kịch bản ngập và sơ tán |
| 7 | Tour bay tự động và bảng điều hướng hành chính riêng được ghi nhận là đã lược bỏ |
| 8 và tinh giản | Hoàn thiện giao diện, kiểm thử, đóng gói và tối ưu các lớp hiển thị |

Kế hoạch ghi tổng thời lượng dự kiến 29 ngày và đánh dấu hoàn thành, nhưng không kèm trong báo cáo này biên bản nghiệm thu độc lập. Sơ đồ kế hoạch bắt đầu từ 26/10/2026 với các chặng nối tiếp; vì vậy không thể dựa vào sơ đồ để khẳng định toàn bộ lịch đã kết thúc vào ngày 17/11/2026. Cần đối chiếu nhật ký công việc, phiên bản và biên bản có ngày để xác nhận tiến độ thực tế.

## 5. Đánh giá và giới hạn

- **Dữ liệu:** cần xác minh đơn vị cung cấp, thời gian, giấy phép, phương pháp xử lý và sai số; tên tệp hoặc tên nguồn không đủ chứng minh chất lượng.
- **Mô hình ngập:** bản đồ hiển thị kịch bản không đồng nghĩa đang giải mô hình thủy lực động; cần hồ sơ điều kiện biên, hiệu chỉnh và đối chiếu vết ngập thực tế.
- **Trạm và hồ:** dữ liệu mô phỏng không phải số đo trực tuyến. Trước khi vận hành cần kết nối nguồn chính thức, hiển thị dấu thời gian và xử lý dữ liệu lỗi hoặc mất kết nối.
- **Sơ tán:** vị trí, sức chứa và tuyến đường phải được xác nhận tại thực địa; không coi tuyến hiển thị là tuyến an toàn trong mọi tình huống.
- **Kiểm thử:** dự án có các lệnh `npm.cmd run lint`, `npm.cmd run test:all` và `npm.cmd run build`. Lần tổng hợp này chưa chạy được lệnh do môi trường sandbox không khởi tạo được PowerShell; chưa có kết quả kiểm thử, build hoặc đo hiệu năng mới. Kiểm thử phần mềm đạt cũng không thay thế kiểm định dữ liệu và mô hình.

Ngưỡng dự án đề ra là tra cứu DEM dưới 0,01 ms trên 5.000 mẫu, suy luận GeoAI dưới 50 ms/tọa độ và tệp lưới DEM không quá 3,0 MB [8]. Đây là **mục tiêu**, không phải kết quả đã đo trong báo cáo này.

## 6. Hướng dẫn sử dụng

**Chuẩn bị:** Node.js, npm, trình duyệt hỗ trợ WebGL, dữ liệu của dự án và kết nối đến các nguồn tile bên ngoài. Tại thư mục dự án, chạy:

```powershell
npm.cmd ci
npm.cmd run dev
```

Mở `http://localhost:3000` hoặc địa chỉ Vite thông báo. Dừng máy chủ bằng `Ctrl+C`. Nếu dữ liệu hoặc tile không tải được, kiểm tra thông báo lỗi và kết nối trước khi tiếp tục.

1. Trong **Bản Đồ 3D**, di chuyển, phóng to, thu nhỏ và xoay/nghiêng để quan sát khu vực; dùng tìm kiếm và công cụ bản đồ để chọn đối tượng hoặc lớp cần xem.
2. Bật lớp thủy văn, vùng ngập hoặc sơ tán; đọc chú giải, tên kịch bản và thuộc tính khi chọn đối tượng.
3. Chuyển sang **Bảng Giám Sát** để xem, tìm và lọc trạm thủy văn, trạm mưa và hồ chứa; chọn hồ để xem chi tiết.
4. Khi sử dụng công cụ mặt cắt hoặc đánh giá tọa độ, ghi rõ vị trí, tham số và nguồn dữ liệu. Trước khi chia sẻ hình ảnh hoặc kết quả, ghi thời điểm và cảnh báo về tính mô phỏng.

Chuẩn bị bản trình diễn và hình ảnh dự phòng trước buổi báo cáo. Không giới thiệu số liệu biến đổi trên màn hình là số liệu quan trắc trực tiếp khi chưa xác nhận nguồn.

## 7. Kiến nghị và kết luận

Để tiến tới sử dụng chuyên môn, cần ưu tiên: **(1)** lập danh mục dữ liệu có nguồn gốc và giấy phép; **(2)** đối chiếu địa hình, mặt cắt và vùng ngập với số liệu thực; **(3)** xây dựng quy trình GeoAI có thể tái lập và kiểm định độc lập theo không gian, thời gian; **(4)** kết nối quan trắc chính thức và đánh giá độ tin cậy, hiệu năng trên thiết bị thực tế. Các hướng dự báo động, HAND và định tuyến trong [kế hoạch dự báo](../docs/KE_HOACH_DU_BAO_NGAP_LUT_THEO_GIAI_DOAN.md) là đề xuất phát triển, không mặc nhiên là chức năng đã kiểm chứng.

FVM có giá trị như một nền tảng trực quan hóa và nghiên cứu tích hợp dữ liệu địa không gian. Muốn sử dụng cho cảnh báo hoặc ra quyết định an toàn, hệ thống cần được bổ sung dữ liệu có thẩm quyền và trải qua kiểm định chuyên ngành độc lập.

## Tài liệu và minh chứng

1. [README dự án](../readme.md) và [danh mục notebook](../notebooks/README.md): mô tả dữ liệu, chức năng và cách cài đặt.
2. [Kế hoạch triển khai](../docs/KE_HOACH_TRIEN_KHAI.md): mục tiêu, giai đoạn và tiến độ tự báo cáo.
3. [Dịch vụ cao độ](../services/elevationService.ts) và [script trích xuất sông từ DEM](../scripts/extract_dem_rivers_to_web.py): nạp lưới và xử lý raster.
4. [Dịch vụ dữ liệu trạm](../services/telemetryStreamService.ts): nạp dữ liệu và mô phỏng biến động.
5. [Script tạo dữ liệu thủy văn](../scripts/generate_hydrology_phase3_4_5.py): ví dụ cách tạo kịch bản ngập.
6. [Dịch vụ GeoAI](../services/geoaiUnifiedService.ts): quy tắc đánh giá và chỉ số khai báo.
7. [Bộ sinh mã Earth Engine](../services/geeScriptGenerator.ts): mã phục vụ nghiên cứu trên nền tảng bên ngoài.
8. [Yêu cầu kiểm thử](../AGENTS.md) và [cấu hình lệnh](../package.json): ngưỡng mục tiêu và các lệnh dự án.
