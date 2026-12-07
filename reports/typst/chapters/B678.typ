= KẾT QUẢ KIỂM ĐỊNH THỰC NGHIỆM VÀ THẢO LUẬN

== Sai số hạ mẫu địa hình và kiểm toán dữ liệu

*1. Sai số hạ mẫu ở đồng bằng và vùng ven dẫn nước:* Lấy mẫu ngẫu nhiên đồng đều 5.000 tọa độ trong khung địa lý (`seed = 2026`) tách thành `2.903` điểm đất liền (`FABDEM > 0 m`, trong đó `1.889` điểm nằm bên trong ranh giới hành chính tỉnh) và `2.097` điểm biển. So sánh lưới web nâng cấp `123,7 m` (`4×`, `Int16` bước `0,1 m` + bảo toàn rãnh sông `RiverATLAS`) với `FABDEM` 30 m (Bảng 5) cho thấy vùng đồng bằng thấp (`cao độ < 15 m`, `dốc < 2°` tính trên `FABDEM` 30 m, `n = 199`) đạt `MAE = 0,28 m` và `RMSE = 0,45 m` (nếu tính độ dốc trên lưới web thì `n = 203`, `MAE = 0,32 m`, `RMSE = 0,61 m`) — giảm 43% so với lưới bước nhảy `247,4 m` (`1 m`) trước đó (`MAE = 0,49 m`). Vùng ven dẫn nước (`HAND ≤ 5 m`, `n = 418`) đạt `MAE = 2,21 m` (`RMSE = 5,35 m`, giảm từ `3,13 m`) và toàn bộ 2.903 điểm đất liền đạt `MAE = 5,64 m` (`RMSE = 8,37 m`, giảm từ `8,87 m`; `1.889` điểm trong ranh giới tỉnh đạt `MAE = 5,17 m`). Các số liệu này đo độ lệch hạ mẫu so với `FABDEM` 30 m .

#figure(
  table(
    columns: (1.55fr, 0.50fr, 0.70fr, 0.75fr, 0.75fr),
    align: (left, center, center, center, center),
    table.header([Phân vùng kiểm tra (chồng lấn)], [Số điểm], [MAE (m)], [RMSE (m)], [Trung vị (m)]),
    [Đồng bằng (< 15 m, dốc 30 m < 2°)], [199], [0,28], [0,45], [0,17],
    [Vùng ven dẫn nước (`HAND ≤ 5 m`)], [418], [2,21], [5,35], [0,39],
    [Độ dốc trung bình 2° đến < 15°], [964], [4,88], [7,21], [3,12],
    [Núi dốc từ 25° trở lên], [538], [9,86], [12,01], [8,90],
    [*Toàn bộ điểm đất liền (> 0 m)*], [*2.903*], [*5,64*], [*8,37*], [*3,44*],
  ),
  caption: [Sai số hạ mẫu lưới web `123,7 m` (`4×`, `0,1 m`) so với `FABDEM` 30 m (giảm 30%–43% `MAE` so với lưới bước nhảy `247,4 m` trước đó).],
)

*2. Kiểm toán 32 điểm trạm/hồ và đo hàm lõi:* Đợt rà soát 07/12/2026 đã đồng bộ tọa độ trạm Vĩnh Phương, sửa cao trình đỉnh đập hồ Hoa Sơn (`42,5 m > MNDBT 38,5 m`) và nâng cấp lưới web từ `247,4 m` (`Int16` 1 m) lên `123,7 m` (`Int16` `0,1 m`, bảo toàn rãnh sông `RiverATLAS`, `2,34 MB`), đạt 21/21 phân hệ kiểm thử phần mềm (621 khẳng định, 0 lỗi TypeScript). Sau đồng bộ, vẫn còn *19/32 điểm* (`59,4%`) lệch trên 15 m giữa cao trình tĩnh ghi nhận và `FABDEM` 30 m, phân làm 3 nguyên nhân: (i) 6 trạm thủy văn đặt tọa độ lệch lên sườn dốc/bờ sông thay vì vị trí thước đo (ví dụ `NT-TV-01` Phan Rang ghi 5 m nhưng tọa độ nằm ở cao trình `387 m`); (ii) 6 trạm mưa vùng núi đặt gần tâm địa danh trên địa hình dốc (Phước Bình `1.842 m` so với `2.277 m`); (iii) 7 hồ chứa do DEM chụp trước khi đắp đập hoặc tọa độ đặt tại đỉnh núi đầu nguồn (`Ea Krông Rou` `606 m` so với `1.255 m`). Phép đo cục bộ trên `Node.js` xác nhận tốc độ tính toán CPU của hàm lõi (`0,42 µs` tra DEM `123,7 m`; `0,272 ms` duyệt 60 cây), không phản ánh tải trang, bộ nhớ hay FPS trình duyệt thực tế trên điện thoại và mạng 4G (vẫn cần đo thực nghiệm).

== Đối chiếu công bằng trên ảnh radar Sentinel-1 và từng đa giác

Để đánh giá giả thuyết H2 một cách công bằng, Bảng 6 so sánh các phương pháp tự động trên toàn bộ đất liền tỉnh (`7.973,86 km²`) lẫn cắt theo đúng mặt nạ 7 vùng kịch bản vừa (`RP50`, `209,26 km²`) trên lưới thủy lực 92,8 m (đã loại mặt biển `seed_type = 3`, hình minh họa chồng lớp ở Hình 8).

#figure(
  image("../assets/sar_overlay_validation.png", width: 100%),
  caption: [Chồng lớp 7 vùng kịch bản vừa (`RP50`) lên 4 đa giác tham chiếu bão Damrey 2017 (`Sentinel-1`).],
)

#figure(
  table(
    columns: (2.32fr, 0.58fr, 0.52fr, 0.58fr, 0.50fr),
    align: (left, center, center, center, center),
    table.header([Phương án (lưới 92,8 m, loại biển)], [Diện tích], [IoU (%)], [Chuẩn (%)], [Phủ (%)]),
    [*Toàn tỉnh:* Dâng phẳng cực đại (`≤ 7,0 m`)], [561,07], [16,53], [17,60], [73,11],
    [*Toàn tỉnh:* Chỉ `HAND ≤ 3,0 m`], [1.080,22], [7,43], [7,78], [62,22],
    [*Toàn tỉnh:* Tràn liên thông (`+3,5 m`)], [1.018,93], [7,94], [8,33], [62,86],
    [*Toàn tỉnh:* Tràn liên thông (`+5 m`, `≤ 15 m`)], [681,53], [13,67], [14,41], [72,70],
    [Kịch bản nhỏ `RP10` (7 vùng)], [119,68], [26,34], [44,37], [39,32],
    [Kịch bản lớn `RP100` (7 vùng)], [320,88], [31,76], [34,25], [81,37],
    [Kịch bản vừa `RP50` (7 vùng, không lọc)], [209,26], [31,77], [39,67], [61,48],
    [*Cắt 7 vùng `RP50`:* + `HAND ≤ 20 m`], [179,64], [31,66], [42,12], [56,03],
    [*Cắt 7 vùng `RP50`:* + `HAND ≤ 5 m`], [144,60], [33,79], [48,84], [52,30],
    [*Cắt 7 vùng `RP50`:* + Tràn liên thông (`≤ 5 m`)], [137,98], [32,80], [48,88], [49,94],
    [*Cắt 7 vùng `RP50`:* + Dâng phẳng (`≤ 7,0 m`)], [104,20], [40,57], [66,27], [51,13],
  ),
  caption: [So sánh công bằng giữa các phương pháp tự động toàn tỉnh và khi cắt trong cùng mặt nạ 7 vùng `RP50` (Diện tích: km#super[2]; Chuẩn: độ chuẩn xác dương; Phủ: độ phủ).],
)

Bốn kết luận rút ra từ phép đối chiếu công bằng:
+ *Tác dụng thật sự của khoanh vùng rốn lũ so với thuật toán tự động:* Trên toàn tỉnh, cả dâng nước phẳng (`IoU ≤ 16,53%`), chỉ `HAND` (`≤ 7,43%`) và tràn bờ liên thông (`≤ 7,94%`, hoặc `13,67%` khi giới hạn `≤ 15 m`) đều cho `IoU` thấp vì phủ cả vùng thấp ven biển hoặc thung lũng núi không ngập. Khi khoanh đúng 7 rốn lũ (`RP50`), `IoU` tăng lên `31,77%` (`RP100` đạt `31,76%` với độ phủ `81,37%`). Tuy nhiên, khi cắt công bằng trong cùng mặt nạ 7 vùng, chính dâng phẳng cục bộ (`≤ 7,0 m`) đạt tới `IoU = 40,57%`, cao hơn cả lọc `HAND ≤ 5 m` (`33,79%`) và tràn liên thông (`32,80%`), vì ngưỡng cao độ cắt gọt mạnh các dải gò cao trong đa giác tổng hợp (lưu ý nếu không loại ô biển khỏi `HAND ≤ 20 m`, số liệu trước đây là `32,87%`; khi loại đúng mặt biển chỉ còn `31,66%`).
+ *Chênh lệch lớn giữa 4 đa giác `SAR` (bảng từng vùng):* Đánh giá cục bộ theo từng cửa sổ lưu vực cho thấy `RP50` khớp khá tốt tại Nha Trang – Vĩnh Phương (`IoU = 53,51%` so với dâng phẳng ≤7 m `38,26%`) và Diên Khánh (`46,85%`, thêm `HAND ≤ 20 m` lên `47,50%`), trung bình tại Ninh Hòa (`30,38%`), nhưng rất thấp tại Phan Rang – Đầm Nại (`22,35%`, lọc `HAND ≤ 5 m` lên `26,36%`) vì vùng tổng hợp Phước Sơn nằm lệch về phía Tây và khu đầm phá/ao tôm/ruộng muối dễ gây nhiễu `SAR`.
+ *Độ nhạy theo miền đánh giá:* Nếu thu hẹp miền tính từ toàn tỉnh (`7.973,86 km²`) về khung bao 4 đa giác (`2.885,50 km²`), độ chuẩn xác của `RP50` tăng từ `39,67%` lên `56,02%` (`IoU = 42,36%`) do loại bỏ các vùng ngoài 4 đa giác chưa kiểm chứng là không ngập.
+ *Giới hạn tham chiếu:* Vì chỉ có 4 đa giác khái quát hóa (chụp sau đỉnh bão 05/11/2017) và thiếu mặt nạ `SAR` 10 m thô, chênh lệch vài điểm `IoU` chưa thể kết luận ý nghĩa thống kê.

== Đánh giá học máy, kiểm định chéo 3 vùng và mô phỏng 1D

Bảng 7 trình bày kết quả đánh giá mô hình Rừng ngẫu nhiên và Hồi quy Logistic trên tập kiểm tra độc lập vùng Nam (`61.037` ô, `418` ô dương tính — `0,68%`). Bỏ chỉ số tỷ lệ đúng (Accuracy) khỏi bảng chính vì với `0,68%` mẫu dương, mô hình đoán toàn bộ không ngập đã đạt `99,32%` (cao hơn cả `Rừng ngẫu nhiên` `98,21%`). Điểm `PR-AUC` của riêng điểm số liên tục `-cao độ` (`0,097`) và `-HAND*` (`0,029`) được tính bổ sung trực tiếp trên tập kiểm tra.

#figure(
  table(
    columns: (1.98fr, 0.62fr, 0.58fr, 0.55fr, 0.68fr),
    align: (left, center, center, center, center),
    table.header([Phương pháp (tập Nam, 418+ / 61.037 ô)], [Chuẩn (%)], [Phủ (%)], [F1], [PR-AUC]),
    [Luật `HAND* ≤ 1,0 m` (tối ưu thẩm định)], [2,78], [48,33], [0,053], [0,029],
    [Luật `cao độ ≤ 4,0 m` (tối ưu thẩm định)], [11,88], [65,31], [0,201], [0,097],
    [Luật hậu nghiệm `cao độ ≤ 5,0 m` (oracle)], [12,72], [85,89], [0,222], [0,097],
    [Hồi quy Logistic (ngưỡng 0,20)], [13,52], [28,95], [0,184], [0,124],
    [Rừng ngẫu nhiên 60 cây (ngưỡng 0,55)], [15,92], [37,56], [0,224], [0,133],
  ),
  caption: [So sánh mô hình Rừng ngẫu nhiên (lưới 247,4 m) với luật ngưỡng đơn biến trên tập kiểm tra vùng Nam.],
)

Từ Bảng 7, giả thuyết H3 *không được ủng hộ* trên tập kiểm tra vùng Nam:
+ *Chưa vượt luật cao độ đơn giản:* `Rừng ngẫu nhiên` đạt `F1 = 0,224` (`PR-AUC = 0,133`), chỉ ngang ngưỡng `cao độ ≤ 5,0 m` (`0,222`) và giao phủ hoàn toàn khi tính khoảng tin cậy 95% trên 384 khối không gian (`F1 = 0,208 [0,058–0,353]`; `PR-AUC = 0,132 [0,035–0,269]`). Do tỷ lệ ngập ở tập huấn luyện (`2,48%`) lớn hơn tập Nam (`0,68%`), xác suất đầu ra chỉ dùng làm *chỉ số nguy cơ tương đối* trên giao diện.
+ *Lý do `HAND*` kém ở Bảng 7 (`F1 = 0,053`):* Khác với `HAND` theo hướng thoát nước trên lưới `92,8 m` (Bảng 6), `HAND*` trên lưới `247,4 m` chỉ trừ thẳng cao độ đỉnh sông gần nhất theo khoảng cách đường chim bay nên dễ sai lệch khi độ dốc vùng thay đổi.
+ *Khác biệt vùng Trung và Bắc (`LORO-CV`):* Khi kiểm tra chéo ở vùng Trung (Sông Cái Nha Trang) và vùng Bắc (Sông Dinh), `Rừng ngẫu nhiên` đạt `F1 = 0,399` và `0,494` (`PR-AUC` `0,405` và `0,466`), nhỉnh hơn luật cao độ (`0,325` và `0,261`). Điều này cho thấy kết quả thấp ở tập Nam chủ yếu do địa hình riêng và nhiễu đầm phá tại vùng này.

Về dự báo mực nước 1D (Bảng 8), mô hình học máy thử nghiệm trên 12 trạm có độ chính xác giảm nhanh theo thời gian (`NSE` từ `0,831` ở `+1h` xuống `0,281` ở `+6h` và âm từ `+24h`), lại đánh giá trên chính chuỗi dữ liệu tổng hợp từ mưa nên thiếu khách quan. Vì vậy, ứng dụng đã tắt dự báo học máy 1D, thay bằng chuỗi thủy văn vật lý minh bạch (`SCS-CN → Muskingum → Manning 1D → HAND 92,8 m`), gắn nhãn nguồn dữ liệu và khóa hạn dự báo sau `+6 giờ`.

#figure(
  table(
    columns: (1.4fr, 0.7fr, 0.7fr, 0.7fr, 0.7fr, 0.75fr),
    align: (left, center, center, center, center, center),
    table.header([Chỉ số trung bình (12 trạm)], [`+1h`], [`+3h`], [`+6h`], [`+12h`], [`+24h`]),
    [`NSE` trung bình], [0,831], [0,558], [0,281], [0,016], [−0,110],
    [`RMSE` trung bình (m)], [0,48], [0,78], [1,00], [1,16], [1,24],
  ),
  caption: [Hiệu năng suy giảm theo hạn dự báo của thử nghiệm học máy 1D trên chuỗi tổng hợp (đã tắt trên giao diện).],
)

== Hạn chế và rủi ro sử dụng

+ *Giới hạn độ phân giải và thủy lực:* Lưới web đã nâng cấp lên `123,7 m` (`4×`, `0,1 m`) giảm `MAE` vùng ven dẫn nước từ `3,13 m` xuống `2,21 m` (toàn đất liền từ `8,87 m` xuống `5,64 m`), nhưng cả lưới `123,7 m` lẫn lưới thủy lực `92,8 m` chưa giải phương trình nước nông 2D hay hệ thống cống đô thị; chưa quy đổi geoid `EGM2008` về mốc `Hòn Dấu` (`VN2000`) và Đặc khu Trường Sa nằm ngoài khung dữ liệu.
+ *Giới hạn dữ liệu kiểm chứng:* Thiếu mặt nạ `Sentinel-1` 10 m thô (chỉ có 4 đa giác khái quát chụp lúc nước đã rút một phần), thiếu ảnh quang học đối chứng vùng Đầm Nại và 19/32 điểm trạm/hồ còn lệch >15 m so với `FABDEM`.
+ *Hiệu năng người dùng và giấy phép:* Đã hoàn thiện bố cục đáp ứng cho điện thoại (`< 640 px`), nhưng chưa đo `FPS` thực tế, `Lighthouse` hay tải mạng 4G trên thiết bị thật; chưa thực hiện khảo sát người dùng thật (`20–30` học sinh so sánh `2D` và `3D` kèm `SUS` và phiếu đồng ý phụ huynh). `FABDEM` dùng giấy phép `CC BY-NC-SA 4.0` [5] giới hạn thương mại hóa và yêu cầu chia sẻ tương tự; sản phẩm không thay thế bản tin KTTV chính thức.
