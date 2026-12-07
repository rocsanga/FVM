= KẾT QUẢ KIỂM ĐỊNH THỰC NGHIỆM VÀ THẢO LUẬN

== Sai số hạ mẫu địa hình và kiểm toán dữ liệu

*1. Sai số hạ mẫu ở đồng bằng ngập lụt và vùng dốc:* So sánh lưới web 247,4 m với FABDEM 30 m gốc trên 2.905 điểm đất liền (tách khỏi 2.095 điểm biển) cho thấy sai số hạ mẫu thay đổi mạnh theo địa hình (Bảng 5). Ở vùng đồng bằng thấp (`cao độ < 15 m` và độ dốc `< 2°`, mẫu $n = 202$ khá nhỏ), sai số hạ mẫu là MAE = 0,49 m (RMSE = 0,86 m, trung vị = 0,27 m). Cần nhấn mạnh rằng *đây chỉ là sai số mất chi tiết do hạ mẫu so với dữ liệu vệ tinh FABDEM 30 m, không phải sai số cao độ tuyệt đối ngoài thực địa* (bản thân FABDEM có sai số dọc vài mét [5]). So với độ sâu ngập thực tế 0,5–1,5 m, mức lệch 0,49–0,86 m cộng dồn sai số DEM gốc cho thấy lưới 247,4 m chỉ phù hợp cho quan sát cấp lưu vực, không đủ độ chính xác cao độ chi tiết cho từng tuyến phố.

#figure(
  table(
    columns: (1.5fr, 0.55fr, 0.75fr, 0.75fr, 0.8fr),
    align: (left, center, center, center, center),
    table.header([Phân vùng kiểm tra (chồng lấn)], [Số điểm], [MAE (m)], [RMSE (m)], [Trung vị (m)]),
    [Đồng bằng thấp (< 15 m, dốc < 2°)], [202], [0,49], [0,86], [0,27],
    [Vùng ven dẫn nước (HAND ≤ 5 m)], [415], [3,13], [7,31], [0,64],
    [Độ dốc 2° đến dưới 15°], [979], [8,44], [12,75], [5,20],
    [Núi dốc từ 25° trở lên], [535], [14,12], [18,05], [11,54],
    [*Toàn bộ điểm đất liền*], [*2.905*], [*8,87*], [*13,54*], [*5,27*],
  ),
  caption: [Sai số hạ mẫu lưới web 247,4 m so với FABDEM 30 m (lưu ý: các nhóm hàng có giao nhau, không phải phân hoạch rời rạc).],
)

*2. Kiểm toán và khắc phục sai lệch dữ liệu:* Quá trình rà soát ngày 06/12/2026 đã đồng bộ lại tọa độ trạm Vĩnh Phương giữa các tệp cấu hình, sửa cao trình đỉnh đập hồ Hoa Sơn (42,5 m, cao hơn MNDBT 38,5 m) và đồng bộ các bản sao dữ liệu trùng lặp; kết quả kiểm tra toàn vẹn hồ chứa và bộ kiểm thử phần mềm (21 nhóm chức năng, 0 lỗi TypeScript) đều đạt. Tuy vậy, 20/32 điểm trạm/hồ vẫn còn chênh lệch trên 15 m giữa trường cao độ ghi tĩnh và FABDEM 30 m tại tọa độ đặt điểm do thiếu mốc thủy chuẩn VN2000 đo đạc trực tiếp.

*3. Đo hiệu năng hàm lõi:* Phép đo trên máy tính cá nhân qua Node.js `v24.22.1` cho thấy các hàm tra cao độ (0,49 µs) và duyệt 60 cây Random Forest (3,94 µs) chạy ở mức micro-giây trên CPU. Tuy nhiên, do giới hạn môi trường thử nghiệm nên đề tài *chưa đo được thời gian tải trang, bộ nhớ và tốc độ khung hình (FPS) thực tế trên Chrome DevTools/Lighthouse hoặc điện thoại*.

== Đối chiếu không gian với Sentinel-1 SAR và độ nhạy HAND

Để đánh giá giả thuyết *H2*, đề tài quét dải dâng nước phẳng (`bathtub` theo cao độ 0,5–10,0 m) để tìm cả điểm cực đại lẫn mức đồng diện tích (~188 km#super[2]), quét dâng liên thông đồng đều từ lòng sông (`+0,5` đến `+5,0 m`), và đối chiếu với kịch bản phân vùng hạ lưu `RP50` kèm các ngưỡng lọc `HAND` từ 5 đến 30 m (Bảng 6 và Hình 5).

#figure(
  image("../assets/sar_overlay_validation.png", width: 76%),
  caption: [Chồng lớp vùng ngập kịch bản RP50 lên 4 đa giác tham chiếu bão Damrey 2017.],
)

#figure(
  table(
    columns: (1.72fr, 0.7fr, 0.65fr, 0.75fr, 0.72fr),
    align: (left, center, center, center, center),
    table.header([Phương án đối chiếu (lưới 92,8 m)], [Dự báo (km#super[2])], [IoU (%)], [Precision (%)], [Recall (%)]),
    [Dâng phẳng đồng diện tích (≤ 0,7 m)], [188,22], [2,09], [3,51], [4,89],
    [Dâng phẳng cực đại (cao độ ≤ 7,0 m)], [720,64], [13,33], [13,96], [74,50],
    [Tràn liên thông đồng đều tối ưu (+2,5 m)], [601,68], [9,40], [10,52], [46,89],
    [Diễn biến trọng điểm 6 vùng (`T+24h`)], [192,66], [23,94], [32,85], [46,87],
    [Kịch bản `RP10` (7 vùng rốn lũ)], [119,68], [26,34], [44,37], [39,32],
    [Kịch bản `RP50` (không lọc HAND)], [209,26], [31,77], [39,67], [61,48],
    [Kịch bản `RP50` + lọc `HAND ≤ 30 m`], [195,29], [32,34], [41,34], [59,78],
    [Kịch bản `RP50` + lọc `HAND ≤ 20 m`], [188,43], [32,87], [42,47], [59,26],
    [Kịch bản `RP50` + lọc `HAND ≤ 10 m`], [175,75], [34,07], [44,94], [58,49],
    [Kịch bản `RP50` + lọc `HAND ≤ 5 m`], [153,39], [35,13], [48,89], [55,53],
  ),
  caption: [So sánh IoU với dâng phẳng đồng diện tích, dâng phẳng cực đại và độ nhạy ngưỡng HAND.],
)

Kết quả cho thấy rõ bốn điểm cần tách bạch:
+ *Vì sao tràn liên thông đồng đều (+2,5 m) chỉ đạt 9,40% (kém hơn dâng phẳng 13,33%):* Vì ngưỡng tràn được tính *tương đối so với mực nước từng nhánh sông*, nên dâng +2,5 m trên toàn mạng lưới đã phủ ngập tới 199,58 km#super[2] thung lũng miền núi (`cao độ > 15 m`), nơi ảnh SAR không ghi nhận ngập; nếu chỉ xét vùng thấp `≤ 15 m`, IoU của cách này tăng lên 13,37%, ngang bằng dâng phẳng cực đại.
+ *Nguồn gốc phần tăng IoU (31,8%–35,1%):* Ở cùng diện tích ngập (~188 km#super[2]), dâng phẳng `≤ 0,7 m` chỉ đạt IoU 2,09% (do nước bám sát mép biển), còn `RP50 + HAND ≤ 20 m` đạt 32,87% (gấp khoảng 2,5 lần cực đại dâng phẳng 13,33%). Tuy nhiên, phần lớn mức tăng này đến từ *cách phân vùng kịch bản tập trung vào 7 rốn lũ hạ lưu*, còn bộ lọc HAND đóng góp thêm 0,6–3,4 điểm IoU so với `RP50` không lọc (31,77%).
+ *Tính thăm dò của ngưỡng HAND:* Vì bộ dữ liệu chỉ có 4 đa giác của một trận bão và ngưỡng HAND được thử nghiệm trên chính 4 đa giác đó, chênh lệch 1–3 điểm IoU giữa các mức `HAND` (5–30 m) chưa đủ coi là có ý nghĩa thống kê.
+ *Giới hạn của tham chiếu SAR:* Ảnh Sentinel-1A chụp ngày 05/11/2017 lúc nước đã rút một phần (lệch pha với đỉnh thiết kế `RP50`), và radar băng C dễ bỏ sót ngập dưới tán rừng rậm hoặc vùng bóng che đô thị; do đó Precision/Recall ở trên chỉ phản ánh mức trùng khớp với 4 đa giác khái quát này chứ không phải sự thật tuyệt đối ngoài thực địa.

== Đánh giá học máy (GeoAI) so với luật ngưỡng tối ưu trên tập thẩm định

Bảng 7 đối chiếu Random Forest với Logistic Regression và các luật ngưỡng đơn biến (`HAND ≤ ngưỡng`, `cao độ ≤ ngưỡng`) khi *cùng tối ưu ngưỡng F1 trên tập thẩm định vùng Bắc* (`HAND ≤ 1,0 m`; `cao độ ≤ 4,0 m`) rồi đánh giá một lần trên 61.037 ô tập kiểm tra vùng Nam (418 ô dương tính, tỷ lệ dương chỉ 0,68%).

#figure(
  table(
    columns: (1.55fr, 0.68fr, 0.72fr, 0.68fr, 0.62fr, 0.72fr),
    align: (left, center, center, center, center, center),
    table.header([Phương pháp (tập Nam)], [Accuracy], [Precision], [Recall], [F1], [PR-AUC]),
    [Luật `HAND ≤ 1,0 m` (tối ưu Val)], [88,08%], [2,78%], [48,33%], [0,053], [—],
    [Luật `cao độ ≤ 4,0 m` (tối ưu Val)], [96,44%], [11,88%], [65,31%], [0,201], [—],
    [Luật tham khảo `cao độ ≤ 5,0 m`], [95,87%], [12,72%], [85,89%], [0,222], [—],
    [Logistic Regression (ngưỡng 0,20)], [98,25%], [13,52%], [28,95%], [0,184], [0,124],
    [Random Forest 60 cây (ngưỡng 0,55)], [98,21%], [15,92%], [37,56%], [0,224], [0,133],
  ),
  caption: [So sánh Random Forest (trên lưới 247,4 m) với mô hình nền và luật ngưỡng tối ưu trên tập thẩm định.],
)

Kết quả cho thấy *giả thuyết H3 không được ủng hộ*: ngay cả khi tối ưu ngưỡng trên tập thẩm định, Random Forest đạt `F1 = 0,224` so với `0,201` của luật `cao độ ≤ 4,0 m` (và chỉ hơn 0,002 so với `cao độ ≤ 5,0 m` trên một đa giác duy nhất). Random Forest giảm được số ô báo động giả khoảng 2,4–3 lần (829 ô so với 2.025–2.463 ô) nhưng *đổi lại bỏ sót hơn một nửa số ô ngập tham chiếu* (`Recall` tụt từ 65,3%–85,9% xuống 37,6%), đồng thời `ROC-AUC` (0,967) thấp hơn Logistic Regression (0,972). Về mức `Precision` thấp (15,9%), nguyên nhân lớn đến từ sự mất cân bằng lớp rất mạnh (tỷ lệ dương 0,68%), thể hiện qua chỉ số `PR-AUC = 0,133` — vẫn cao gấp gần 20 lần mức phân loại ngẫu nhiên (`0,0068`), chứ không chỉ do nhãn khái quát.

Thử nghiệm dự báo mực nước 1D thuần học máy chưa vượt mô hình giữ nguyên giá trị hiện tại (`+1h` đạt NSE = 0,831, âm từ `+24h`), nên hệ thống thay bằng *chuỗi mô phỏng vật lý minh bạch* (`SCS-CN` → `Muskingum` → `Manning 1D Q–H` → `HAND 92,8 m`) dùng mưa đa mô hình `ECMWF / GFS / ICON` để xuất dải bất định và đối chiếu ngưỡng `BĐ1–3` / `RP100`. Do chưa đủ 3/3 tiêu chí (chưa có chuỗi thực đo tại trạm, chưa chứng minh vượt Persistence trên lũ độc lập và chưa có sai số theo cm), giao diện gắn nhãn nguồn cho từng chỉ số (`Dữ liệu đo` / `Dự báo mô hình` / `Mô phỏng giả lập`), chỉ mở tham khảo định lượng trong cửa sổ `+1h..+6h` (khóa hạn `> +6h`) và tách sẵn khung mở rộng đồng hóa `T0` cho giai đoạn sau.

== Hạn chế và rủi ro sử dụng

+ *Giới hạn độ phân giải và vật lý:* Lưới 247,4 m (sai số đồng bằng MAE = 0,49 m) và lưới 92,8 m chưa phân giải được cống thoát nước hay từng tuyến phố; chưa giải phương trình Saint-Venant 2D đầy đủ và Đặc khu Trường Sa nằm ngoài khung dữ liệu.
+ *Giới hạn kiểm định và dữ liệu:* Mới đối chiếu một trận bão qua 4 đa giác đơn giản hóa (không trùng thời điểm đỉnh lũ); chưa có mốc thủy chuẩn VN2000 cho 20/32 điểm trạm/hồ; chưa đo FPS thực tế trên trình duyệt và chưa thực hiện khảo sát khả năng sử dụng (SUS) trên người dùng thật (dù đã soạn quy trình và phiếu đồng ý).
+ *Giấy phép dữ liệu và phạm vi ứng dụng:* Dữ liệu FABDEM v1.2 mang giấy phép phi thương mại chia sẻ tương tự (`CC BY-NC-SA 4.0`) [5], giới hạn việc thương mại hóa ứng dụng. Đây là công cụ trực quan hóa học tập, không thay thế bản tin chính thức của cơ quan Khí tượng Thủy văn.
