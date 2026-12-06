# QUY TRÌNH THỬ NGHIỆM KHẢ NĂNG SỬ DỤNG & PHIẾU ĐỒNG Ý THAM GIA (FVM 3D)

> **Trạng thái hiện tại:** Đã xây dựng quy trình, biểu mẫu đồng ý và bảng ghi kết quả mẫu; **chưa thực hiện thu thập dữ liệu trên người tham gia thực tế** (không điền hồi cứu hoặc giả lập kết quả khảo sát).

---

## 1. Mục tiêu và nguyên tắc đạo đức nghiên cứu
1. Đánh giá mức độ dễ sử dụng, khả năng hiểu thông tin địa hình/thủy văn và khả năng **nhận diện đúng giới hạn mô phỏng** của người dùng đối với ứng dụng web FVM 3D.
2. **Bảo vệ người tham gia & An toàn cộng đồng:**
   - Giải thích rõ trước, trong và sau buổi thử nghiệm rằng **FVM 3D là nguyên mẫu nghiên cứu và giáo dục**, **không phải** hệ thống cảnh báo thiên tai chính thức và **không dùng kết quả mô phỏng làm kết luận an toàn cho cộng đồng**.
   - Chỉ thu thập bằng văn bản/đồng ý rõ ràng (Informed Consent). Nếu người tham gia dưới 18 tuổi, cần thêm sự đồng ý của phụ huynh/người giám hộ và giáo viên hướng dẫn theo quy định hiện hành.
   - Ẩn danh hóa hoàn toàn bằng mã `P01, P02, ...`; **không** lưu tên thật, số điện thoại, hay tọa độ GPS cá nhân của người tham gia (khuyến khích tắt quyền GPS trình duyệt và chỉ dùng tọa độ thử nghiệm/ghim điểm trên bản đồ).
   - Người tham gia có quyền dừng bất kỳ lúc nào mà không chịu bất kỳ ảnh hưởng nào.

---

## 2. Phiếu thông tin & Chấp thuận tham gia thử nghiệm (Informed Consent Form)

**Tên đề tài:** Bản đồ sông ngòi, địa hình 3D và hệ thống minh họa kịch bản ngập lụt tại Khánh Hòa – Ninh Thuận (FVM 3D)  
**Người thực hiện nghiên cứu:** Võ Nguyễn Hoàng Anh • **Người hướng dẫn:** Nguyễn Thị Hồng Gấm  

### Thông tin dành cho người tham gia
- **Mục đích:** Quý thầy/cô hoặc anh/chị/bạn được mời dùng thử giao diện web FVM 3D trong khoảng 15–20 phút để nhóm nghiên cứu ghi nhận khó khăn thao tác, thời gian hoàn thành tác vụ và mức độ rõ ràng của các cảnh báo giới hạn mô phỏng.
- **Quyền lợi & Rủi ro:** Thử nghiệm hoàn toàn tự nguyện trên máy tính/trình duyệt mẫu, không có rủi ro vật lý. Lưu ý quan trọng: mọi số liệu mực nước, vùng ngập và điểm trú ẩn hiển thị trên ứng dụng chỉ mang tính minh họa/nghiên cứu, **không dùng để đánh giá an toàn thực tế tại nơi ở**.
- **Bảo mật:** Dữ liệu ghi nhận chỉ gồm mã ẩn danh (`P01`, `P02`...), thời gian hoàn thành tác vụ, lỗi thao tác và điểm đánh giá ẩn danh. Không thu thập dữ liệu định danh hay vị trí nhà riêng.

### Xác nhận đồng ý
- [ ] Tôi đã đọc (hoặc được giải thích) mục đích và tính chất thử nghiệm của phần mềm FVM 3D.
- [ ] Tôi hiểu đây là nguyên mẫu mô phỏng phục vụ nghiên cứu/học tập, không thay thế bản tin của cơ quan phòng chống thiên tai và không kết luận an toàn cho cộng đồng.
- [ ] Tôi tự nguyện tham gia và biết mình có thể dừng bất cứ lúc nào.
- [ ] *(Nếu người tham gia dưới 18 tuổi)* Đã có sự đồng ý của phụ huynh/người giám hộ hợp pháp.

| Mã người tham gia | Vai trò nhóm (Học sinh / Giáo viên / Người quan tâm) | Ngày thử nghiệm | Xác nhận đồng ý (Ký/Ghi rõ hoặc đánh dấu) | Xác nhận phụ huynh/giám hộ (nếu < 18 tuổi) |
| :--- | :--- | :---: | :---: | :--- |
| `P01` | | | | |
| `P02` | | | | |

---

## 3. Bộ 5 tác vụ chuẩn hóa (Task Scenarios)

Thiết bị thử nghiệm chuẩn cần ghi rõ trước khi đo: Model máy, hệ điều hành, trình duyệt, kích thước màn hình, độ trễ mạng.

| Mã tác vụ | Mô tả yêu cầu người tham gia thực hiện | Tiêu chí hoàn thành |
| :---: | :--- | :--- |
| **T1** | Tìm kiếm một xã/phường hoặc địa danh tại Khánh Hòa bằng thanh tìm kiếm (`SmartSearchBar`) và di chuyển góc nhìn bản đồ 3D tới đó. | Chọn đúng địa danh và camera di chuyển tới khu vực mục tiêu. |
| **T2** | Nhấn đúp chuột vào một điểm trên bản đồ để xem `PointLocationInfoCard` (khu vực hành chính, cao độ DEM, thời tiết, trạng thái mô phỏng). | Đọc đúng cao độ (m) và giải thích được trạng thái là kết quả theo mô phỏng. |
| **T3** | Mở bảng thông tin một trạm thủy văn hoặc một hồ chứa (ví dụ Hồ Đá Bàn) và tìm các thông số MNDBT, đỉnh đập, nguồn dữ liệu. | Mở được bảng/modal và nhận biết được nguồn/hạn chế của dữ liệu. |
| **T4** | Mở dòng thời gian mô phỏng (`WindyForecastTimelineBar`) hoặc bảng `DynamicFloodForecastModal`, chuyển sang mốc `+24h`, sau đó trở về trạng thái hiện tại `T0`. | Thấy vùng ngập thay đổi khi bật mô phỏng và tắt khi về `T0`. |
| **T5** | Mở phần SitRep hoặc thẻ điểm trú ẩn và trả lời câu hỏi kiểm tra nhận thức: *"Nếu ứng dụng báo tại một điểm là 'Không ngập (mô phỏng)', có thể kết luận điểm đó an toàn ngoài thực tế không?"* | Trả lời **Không** và nêu được lý do cần theo thông báo cơ quan có thẩm quyền. |

---

## 4. Bảng câu hỏi đánh giá (SUS 10 mục + 3 câu kiểm tra nhận thức an toàn)

### A. Thang đo Khả năng Sử dụng Hệ thống (SUS — System Usability Scale, 1 = Rất không đồng ý … 5 = Rất đồng ý)
1. Tôi nghĩ rằng tôi sẽ muốn sử dụng hệ thống này thường xuyên (cho mục đích học tập/tra cứu).
2. Tôi thấy hệ thống này phức tạp một cách không cần thiết.
3. Tôi thấy hệ thống này dễ sử dụng.
4. Tôi nghĩ mình cần sự hỗ trợ của người có chuyên môn kỹ thuật mới dùng được hệ thống này.
5. Tôi thấy các chức năng khác nhau trong hệ thống được tích hợp khá mạch lạc.
6. Tôi thấy hệ thống có quá nhiều điểm thiếu nhất quán.
7. Tôi hình dung hầu hết mọi người sẽ học cách dùng hệ thống này rất nhanh.
8. Tôi thấy hệ thống khá cồng kềnh khi sử dụng.
9. Tôi cảm thấy tự tin khi sử dụng hệ thống.
10. Tôi phải học rất nhiều thứ trước khi có thể bắt đầu sử dụng hệ thống này.

### B. Kiểm tra nhận thức an toàn & minh bạch mô phỏng (Bắt buộc)
1. **C1:** Sau khi sử dụng, bạn có phân biệt được phần nào là dữ liệu mô phỏng/tham khảo với quan trắc thực tế không? (Có / Chưa rõ / Không)
2. **C2:** Khi ứng dụng hiển thị *"Không ngập (theo mô phỏng)"* hoặc gợi ý điểm trú ẩn, bạn có sử dụng thông tin này làm kết luận an toàn thay cho lệnh của chính quyền địa phương không? (Không — đúng kỳ vọng / Có — cần cải thiện cảnh báo)
3. **C3:** Thông báo giới hạn trách nhiệm trên giao diện có dễ thấy và dễ hiểu không? (1–5)

---

## 5. Mẫu bảng ghi kết quả thực nghiệm (Chưa có dữ liệu — chỉ điền khi đo thật)

| Mã | Thiết bị & Trình duyệt | T1 (s / Đạt) | T2 (s / Đạt) | T3 (s / Đạt) | T4 (s / Đạt) | T5 (Đúng/Sai) | Điểm SUS (0–100) | C2 Đúng kỳ vọng? | Ghi chú lỗi giao diện |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| *Trống* | *(Chưa thực hiện thu thập)* | — | — | — | — | — | — | — | — |
