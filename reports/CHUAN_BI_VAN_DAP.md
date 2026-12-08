# TÀI LIỆU CHUẨN BỊ VẤN ĐÁP KHKT – DỰ ÁN FVM 3D

Tổng hợp câu trả lời súc tích, trung thực dựa đúng trên số liệu kiểm định thực nghiệm (`reports/master_numbers.json`) và các giới hạn đã ghi nhận trong Báo cáo khoa học.

---

### Câu 1: Vì sao bộ lọc `HAND` không thắng dâng phẳng cục bộ khi so trong cùng mặt nạ 7 vùng `RP50`?
- **Trả lời:** Khi đánh giá **trên toàn tỉnh** (`7.970,93 km²`), dâng nước phẳng toàn cục chỉ đạt `IoU ≤ 16,64%` (`≤ 7 m`) vì tô ngập cả vùng trũng thấp ven biển và thung lũng núi không nối sông. Ngược lại, **mặt nạ 7 vùng `RP50`** đã khoanh gọn đúng 7 đồng bằng hạ lưu sát biển (tức đã tự loại bỏ phần lớn vùng núi cao), nâng `IoU` từ `≤ 16,64%` lên **`31,77%`**.
- Bên trong cùng mặt nạ 7 vùng đó, lọc `HAND ≤ 5 m` chỉ nhích nhẹ từ **`31,77%`** lên **`33,25%`** (chủ yếu cắt bớt rìa đất cao như Phước Sơn), trong khi ngưỡng dâng phẳng cục bộ **`≤ 7,0 m`** đạt **`40,33%`** vì cắt mạnh các gò đất thấp lọt trong đa giác tổng hợp.
- Đây là **phát hiện thật của đề tài**: vai trò chính của `HAND` + tràn liên thông (`Priority-Flood`) là cắt ngập ảo trên địa hình dốc toàn tỉnh, chứ không thể thay thế bản đồ rốn lũ ở đồng bằng sát biển nếu thiếu mô hình thủy động lực 2D.

---

### Câu 2: 7 vùng kịch bản `RP10 / RP50 / RP100` vẽ dựa trên đâu, có nguy cơ vòng lặp (circularity) không?
- **Trả lời:** 7 vùng kịch bản (Vĩnh Phương, Vĩnh Ngọc, Diên Điền, Ninh Hòa, Phước Sơn, An Hải, Sông Pha) được xây dựng thủ công dựa trên tổng hợp rốn lũ hạ lưu quen thuộc từ báo cáo thiệt hại lịch sử, bản đồ địa hình trũng thấp và các điểm hạ tầng xung yếu tham khảo, sau đó phóng theo hệ số `0,85 / 1,15 / 1,45`.
- **Thừa nhận nguy cơ vòng lặp:** Vì 7 vùng được chọn quanh những đồng bằng hạ lưu từng ngập (khớp bối cảnh bão Damrey), nên phần tăng `IoU` từ `≤ 16,64%` lên `31,77%` chịu ảnh hưởng một phần từ chính cách khoanh vùng (selection bias). Đề tài đã tách rõ phạm vi toàn tỉnh và phạm vi trong mặt nạ 7 vùng trong Bảng 6 để giám khảo đánh giá công bằng.

---

### Câu 3: Mặt nạ `Sentinel-1 SAR` 10 m thô hiện ở đâu?
- **Trả lời:** Trong quá trình làm việc trước đây, ảnh `Sentinel-1A` (`05/11/2017` so với nền `12/10/2017`) được tách nước sơ bộ (`96,85 km²`) rồi khái quát hóa thành 4 đa giác vector (`134,03 km²`, raster hóa `92,8 m` là `135,05 km²`) để đưa lên trình duyệt, nhưng tệp raster mặt nạ `10 m` thô chưa được lưu lại trong kho mã.
- Đề tài đã ghi nhận đây là **hạn chế kiểm chứng** và nêu rõ phương hướng chạy lại trích xuất mặt nạ `10 m` thô trên Google Earth Engine kèm đối chứng một trận lũ độc lập khác (trận `11/2025`).

---

### Câu 4: Số liệu `FPS` và hiệu năng được đo ở đâu, trên thiết bị nào?
- **Trả lời:** Em tách bạch rõ **2 tầng đo**:
  1. **Tầng thuật toán lõi trên Node.js (`v24.22.1`, CPU Intel Core Ultra 7 155U, RAM 31,32 GB):** truy vấn `DEM 123,7 m` mất khoảng **`0,53 µs/lượt`** (`5.000` mẫu), cập nhật lưới thủy lực `92,8 m` mất **`11,65 ms`**.
  2. **Tầng kết xuất trình duyệt thật (`Chrome` 1280×800 Desktop & giả lập di động 390×844 tiết lưu CPU `4×` + mạng `4G`, bản preview cục bộ):**
     - Trước tối ưu: Toàn cảnh **`23,1 FPS`**, Nha Trang xoay nghiêng **`18,4 FPS`**, Tái hiện lũ **`16,7 FPS`**, di động `4× CPU` chạm **`4,6 FPS`**.
     - Sau tối ưu (giải mã DEM/thủy lực trong Web Worker, LOD tắt gợn sóng & B-Spline khi kéo camera, tách sông `Strahler >= 3`, xóa cấp phát biến tạm trong vòng lặp tế bào nước, chia 3 chế độ chất lượng tự hạ khi `< 30 FPS`): Toàn cảnh tăng lên **`42,9 FPS`**, Nha Trang **`30,9 FPS`**, Tái hiện lũ **`36,0 FPS`**, di động `4× CPU` lên **`11,5 FPS`**; tải lần đầu qua mạng `4G` mất khoảng `1,5–1,6 giây` tới khi tương tác (`545 KB` tài nguyên cục bộ).
  - **Chưa đo ngoài phòng lab:** Chưa đo trên phần cứng điện thoại vật lý riêng lẻ và chưa khảo sát điểm `SUS` trên nhóm học sinh thật.

---

### Câu 5: Em tự làm phần nào? Giải thích `Priority-Flood`, `HAND`, `SCS-CN`, `Muskingum` bằng lời của mình
- **Sơ đồ tóm tắt 4 thuật toán:**
  - **`HAND` (Height Above Nearest Drainage):** Từ mỗi ô đất, đi theo hướng dốc xuống tới điểm sông/hồ gần nhất; `HAND` là **chênh lệch độ cao giữa ô đất và mặt sông nơi nước thoát tới**, thay vì lấy cao độ so với mực nước biển.
  - **`Priority-Flood` (2 lượt):** Thay vì kiểm tra từng hố trũng riêng lẻ, dùng hàng đợi ưu tiên quét từ các ô bờ thấp nhất (sông/hồ hoặc biển) lan dần 8 hướng theo ngưỡng cao độ tăng dần: lượt 1 tính bề mặt `HAND`, lượt 2 lan nước tràn bờ có trừ tổn thất cột nước theo cự ly; vùng trũng bị đồi cao bao kín không nối ra sông sẽ không bị ngập giả do tràn sông.
  - **`SCS-CN` (Curve Number):** Quy đổi lượng mưa `P` thành dòng chảy mặt hiệu quả `Q_mặt` dựa vào khả năng thấm giữ tối đa `S` của đất/đô thị (`CN` càng cao như bê tông đô thị `88` thì tỷ lệ sinh dòng chảy mặt càng lớn so với đất rừng `78`).
  - **`Muskingum` + `Manning` 1D:** Diễn toán sóng lũ truyền từ thượng lưu xuống hạ lưu có **độ trễ thời gian (`K`)** và **độ làm dẹt đỉnh sóng (`X`)**, sau đó giải ngược công thức `Manning` trên mặt cắt hình thang để quy đổi lưu lượng `Q` thành mực nước `h`.

---

### Câu 6: Vì sao học máy (`Random Forest`) không thắng luật ngưỡng đơn giản trên tập kiểm tra vùng Nam?
- **Trả lời:** Ba nguyên nhân chính:
  1. **Mất cân bằng lớp rất mạnh:** Trên tập kiểm tra vùng Nam (`61.037` ô `247,4 m`), ô ngập chỉ chiếm **`0,68%`** (`418` ô). Khi mẫu dương quá ít, `F1 = 0,224` (`PR-AUC = 0,133`) của Rừng ngẫu nhiên 60 cây chỉ ngang luật hậu nghiệm `cao độ ≤ 5,0 m` (`F1 = 0,222`) và dải tin cậy bootstrap `95%` giao phủ hoàn toàn.
  2. **Chỉ có 1 đa giác kiểm tra ở vùng Nam (Phan Rang – Đầm Nại)** mang nhiều ao tôm, ruộng muối và đầm phá dễ gây nhiễu phản xạ radar `SAR`, khác với phân bố lũ sông ở miền Trung và miền Bắc.
  3. **`HAND*` trong học máy yếu hơn `HAND` thủy lực:** Trên lưới `247,4 m`, `HAND*` chỉ trừ thẳng cao độ đỉnh sông gần nhất theo đường chim bay nên đạt `F1 = 0,053` (`PR-AUC = 0,029`), kém xa `HAND` theo hướng thoát nước trên lưới `92,8 m`. Vì vậy em **công bố thẳng kết quả âm tính (`H3` chưa được ủng hộ)** và ưu tiên chuỗi thủy văn vật lý minh bạch thay cho dự báo học máy 1D.

---

### Câu 7: Công cụ này có thể dùng để quyết định sơ tán thực tế không?
- **Trả lời:** **Không.** Công cụ mới ở mức **nguyên mẫu giáo dục – nghiên cứu và minh họa kịch bản tham khảo** vì độ phân giải `123,7 m / 92,8 m` chưa mô phỏng cống thoát nước đô thị hay thủy động lực 2D, chưa quy đổi geoid về mốc `Hòn Dấu/VN2000`, và `18/32` điểm trạm/hồ còn thiếu tọa độ GNSS thực địa (cùng `NT-TV-01` vừa hiệu chỉnh lỗi vĩ độ). Giao diện đã bỏ hoàn toàn nhãn `"An toàn"`, gắn nhãn **`"Mô phỏng giả lập"`** cho mực nước/lưu lượng của 9 trạm và hiển thị khung cảnh báo giới hạn trên mọi thẻ kết quả.

---

### Câu 8: Dữ liệu nào là thật, dữ liệu nào là mô phỏng/ước lượng?
- **Trả lời (theo Bảng 3 trong Báo cáo):**
  - **Dữ liệu vệ tinh/đo đạc gốc (đã hạ mẫu hoặc khái quát):** `FABDEM v1.2` (`30 m` → lưới `123,7 m`), `NASADEM` (`30 m`), đo sâu `GEBCO 2026`, mạng sông `RiverATLAS`, thời tiết số **`Open-Meteo` trực tuyến** (`11` khu vực / `13` trạm mưa), và 4 đa giác khái quát hóa từ `Sentinel-1A` (`05/11/2017`).
  - **Dữ liệu tham khảo & mô phỏng:** Ranh giới `65` ĐVHC & `20` điểm xung yếu (tổng hợp nguồn mở); mực nước/lưu lượng tĩnh của `9` trạm sông & `10` hồ chứa (giá trị khởi tạo mô phỏng, gắn nhãn `Mô phỏng giả lập`); `5` mặt cắt `Manning` 1D, thông số `SCS-CN / Muskingum`, kịch bản `RP10/50/100` (`7` rốn lũ), nội suy `72h` giữa các mốc đỉnh lũ lịch sử và mức nguy cơ tương đối `Random Forest`.
