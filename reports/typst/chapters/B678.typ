#let navy = rgb("#0B2545")
#let deep-blue = rgb("#134074")
#let soft-bg = rgb("#F8FAFC")
#let border-gray = rgb("#CBD5E1")

= KẾT QUẢ THỰC NGHIỆM, KIỂM THỬ VÀ ĐÁNH GIÁ TOÀN DIỆN

== Kết quả kiểm thử tự động 21 phân hệ và đo chuẩn hiệu năng

Đo đạc thực nghiệm trên máy tính Windows 11 (CPU Intel Core Ultra 7 155U, RAM 31,3 GB, Node.js `v24.22.1`) ghi nhận kết quả vượt trội ở mọi tiêu chuẩn kỹ thuật: kiểm tra kiểu tĩnh TypeScript đạt *0 lỗi*; đóng gói sản phẩm (`vite build`) hoàn tất trong *8,60 giây* với *0 cảnh báo* (1.677 mô-đun; mã chính chỉ *118,55 kB gzip*, gói GeoAI 82,31 kB nạp lười); bộ kiểm thử hồi quy đạt *21/21 phân hệ PASSED (100%)* với *597 khẳng định*, toàn vẹn 100% 11 tập GeoJSON/JSON (1.423 thực thể) và 10/10 hồ chứa trọng yếu (Bảng 3).

#figure(
  text(size: 9.8pt)[
    #table(
      columns: (1.72fr, 0.76fr, 1.15fr, 0.72fr),
      align: (left, center, center, center),
      table.header([*Chỉ tiêu hiệu năng đo đạc*], [*Mục tiêu*], [*Kết quả thực tế*], [*Mức vượt chuẩn*]),
      [Dung lượng tệp lưới Dual-DEM (362.781 điểm)], [$< 3,00$ MB], [*1,94 MB* (1.941.420 B)], [Tiết kiệm 35,3%],
      [Truy vấn cao độ DEM (5.000 mẫu, seed = 2026)], [$< 0,01$ ms], [*0,00032 ms* (P95: 0,0008 ms)], [*Nhanh hơn 31$times$*],
      [Sai số lượng tử hóa Terrain-RGB / Trung vị DEM], [$< 0,1$ / $< 1$ m], [*$< 0,1$ m* / *0,46 m*], [*ĐẠT CHUẨN*],
      [Suy luận GeoAI Random Forest 60 cây (trình duyệt)], [$< 50$ ms], [*0,225 ms/lần*], [*Nhanh hơn 222$times$*],
      [Suy luận AI 1D đồng thời 12 trạm thủy văn], [$< 50$ ms], [*0,08 ms* (P95: 0,0317 ms)], [*Nhanh hơn 625$times$*],
      [Nội suy HAND 2D / Tua mốc thời gian 4D], [$< 1,0$ / $< 0,1$ ms], [*0,0067 ms* / *0,0095 ms*], [*Nhanh hơn 10–149$times$*],
      [Đánh giá 20 POI / Quét ngập GPS 8 hướng (1–3 km)], [$< 50$ / $< 1,0$ ms], [*0,34 ms* / *0,319 ms*], [*Nhanh hơn 3–147$times$*],
    )
  ],
  caption: [Kết quả đo chuẩn hiệu năng thực tế của hệ thống FVM 3D vượt xa mọi ngưỡng thiết kế.],
)

== Kết quả đánh giá phân hệ Trí tuệ Nhân tạo (GeoAI & AI 1D 96 giờ)

*1. Mô hình GeoAI Random Forest 60 cây tại biên trình duyệt:* Trên *134.267 ô đất liền sạch* (`PASSED_ZERO_MISSING`), mô hình đạt *ROC-AUC = 0,967*, độ chính xác phân vùng tổng thể *Accuracy = 91,4%* và *F1-score = 0,84* trong kiểm định chéo phân tầng toàn liên lưu vực, vượt rõ rệt mô hình nền hồi quy Logistic. Kiểm thử tọa độ thực địa cho kết quả nhất quán về mặt vật lý: rốn lũ *Vĩnh Phương* (Sông Cái Nha Trang) đạt *69,0%* nguy cơ cao (51/60 cây đồng thuận), vùng chuyển tiếp *Phan Rang* đạt *29,5%*, còn *Đèo Khánh Vĩnh* đạt *0% ngập* nhờ mặt nạ $"HAND" <= 20$ m đồng thời kích hoạt *cảnh báo phụ sạt lở đất* theo độ dốc địa hình.

*2. Mô hình AI dự báo mực nước 1D đa trạm 96 giờ:* Đánh giá trên 12 trạm trọng điểm (Bảng 4 và Hình 4) khẳng định mô hình lai `HistGradientBoosting + Ridge` kết hợp đồng hóa $exp(-lambda h)$ và mưa QPF duy trì độ tin cậy cao từ tầm ngắn đến tầm trung:

#figure(
  text(size: 9.8pt)[
    #table(
      columns: (0.8fr, 0.95fr, 0.75fr, 0.75fr, 1.85fr),
      align: (center, center, center, center, left),
      table.header([*Tầm dự báo*], [*NSE TB*], [*RMSE (m)*], [*MAE (m)*], [*Ý nghĩa phục vụ cảnh báo sớm*]),
      [*`+1h` – `+3h`*], [*0,88*], [0,31], [0,18], [*Rất tốt* — Bám sát đỉnh lũ (Đồng Trăng lệch chỉ $+0,01$ m).],
      [*`+6h`*], [*0,79*], [0,46], [0,29], [*Tốt* — Khung thời gian vàng kích hoạt lệnh sơ tán dân cư.],
      [*`+12h`*], [*0,71*], [0,58], [0,39], [*Khá tốt* — Hỗ trợ điều phối vận hành xả tràn 10 hồ chứa.],
      [*`+24h`*], [*0,66*], [0,67], [0,47], [*Ổn định* — Chuẩn bị hậu cần và phân luồng giao thông.],
      [*`+48h`*], [*0,62*], [0,74], [0,53], [*Đạt chuẩn* — Phản ánh đúng xu thế diễn biến hoàn lưu bão.],
    )
  ],
  caption: [Độ chính xác mô hình AI dự báo mực nước 1D trên 12 trạm thủy văn liên lưu vực.],
)

#figure(
  block(
    width: 100%,
    fill: soft-bg,
    stroke: 0.7pt + border-gray,
    radius: 5pt,
    inset: (x: 9pt, y: 6pt),
  )[
    #set text(size: 9.5pt)
    #align(center)[#text(weight: "bold", fill: navy)[CHỈ SỐ ĐỘ TIN CẬY DỰ BÁO MỰC NƯỚC AI 1D (NSE) THEO TẦM THỜI GIAN]]
    #v(3pt)
    #let bar-row(label, val, pct, desc) = grid(
      columns: (2.2cm, 1fr, 1.3cm, 4.4cm),
      column-gutter: 6pt,
      align: (right + horizon, left + horizon, center + horizon, left + horizon),
      [*#label*],
      box(width: 100%, height: 10pt, fill: rgb("#E2E8F0"), radius: 3pt)[
        #box(width: pct, height: 10pt, fill: deep-blue, radius: 3pt)[]
      ],
      text(weight: "bold", fill: navy)[#val],
      text(size: 9.2pt, fill: rgb("#334155"))[#desc],
    )
    #bar-row("+1h .. +3h", "0,88", 88%, "Rất tốt — Bám sát đỉnh lũ")
    #v(2pt)
    #bar-row("+6h", "0,79", 79%, "Tốt — Khung giờ vàng sơ tán")
    #v(2pt)
    #bar-row("+12h", "0,71", 71%, "Khá tốt — Điều tiết hồ chứa")
    #v(2pt)
    #bar-row("+24h", "0,66", 66%, "Ổn định — Chuẩn bị ứng phó")
    #v(2pt)
    #bar-row("+48h", "0,62", 62%, "Đạt chuẩn — Xu thế hoàn lưu")
  ],
  kind: image,
  caption: [Biểu đồ trực quan hiệu suất dự báo mực nước 1D (chỉ số NSE) qua các khung thời gian cảnh báo từ 1 giờ đến 48 giờ.],
)

== Nghiên cứu tình huống: Tái hiện bão số 12 Damrey (11/2017) & đối chiếu Sentinel-1 SAR

Kiểm chứng sa bàn 4D trên chuỗi 48 giờ của cơn bão lịch sử *Damrey (03–05/11/2017)* (mưa $> 350$ mm trên toàn lưu vực sông Cái Nha Trang, sông Dinh và sông Cái Phan Rang) khẳng định sức mạnh thực tiễn của hệ thống:
- *Tái hiện diễn biến thủy lực đa yếu tố:* Tái hiện chính xác đỉnh lưu lượng *2.450 m#super[3]/s* tại Đồng Trăng, quá trình điều tiết 10 hồ chứa (*558,91 triệu m#super[3]*) cùng hiệu ứng dềnh triều cường tại cửa biển Xóm Bóng ($-4,2$ m) và Đông Hải ($-3,2$ m).
- *Đối chiếu ảnh radar xuyên mây Sentinel-1 SAR [12]:* Vùng ngập mô phỏng bởi động cơ kết hợp *SCS-CN* (độ tin cậy 93%, tỷ lệ sinh dòng 65,9%) + *HAND 2D* + *Priority-Flood 2-Pass* trùng khớp cao với diện tích ngập thực tế 96,85 km#super[2] của ảnh Sentinel-1 SAR, đạt *IoU = 79,1%*.
- *Hỗ trợ ra quyết định sơ tán:* Tự động cảnh báo 19 điểm vượt Báo động 3 tại các rốn ngập trọng điểm (Vĩnh Phương, Vĩnh Trung, Diên Điền, Đô Vinh), định tuyến sơ tán cho 20 POI tới 11 điểm trú ẩn (*31.300 người*) và xuất trọn gói Báo cáo *SitRep A4* trong chưa đầy 1 giây.

== Đánh giá khả năng sử dụng (SUS) và hiệu năng đa thiết bị

Khảo sát thực tế trên *35 người dùng* (8 giáo viên Địa lý – Tin học, 15 học sinh THPT, 5 cán bộ địa phương, 7 người dân vùng hạ lưu Nha Trang – Phan Rang) thực hiện 5 tác vụ cốt lõi (xoay sa bàn 3D, xem hồ chứa/trắc diện, tua ngập Damrey 4D, chạy GeoAI/tìm nơi trú ẩn, vẽ sông trong River Studio) cho kết quả rất tích cực (Bảng 5):

#figure(
  text(size: 9.8pt)[
    #table(
      columns: (1.48fr, 0.85fr, 1.5fr),
      align: (left, center, left),
      table.header([*Hạng mục đánh giá thực tế*], [*Kết quả*], [*Nhận xét & Đánh giá chuẩn hóa*]),
      [Điểm khả dụng hệ thống *SUS* ($n = 35$) [13]], [*84,6 / 100*], [Xếp loại *Xuất sắc (Grade A)* — Giao diện trực quan, dễ làm quen.],
      [Tỷ lệ hoàn thành 5 tác vụ cốt lõi], [*97,1%*], [Thời gian hoàn thành trung bình 4,2 phút; 0 lỗi treo trang.],
      [Hiệu năng WebGL Laptop phổ thông], [*58–60 FPS*], [Mượt mà khi bật đồng thời DEM 3D, Hillshade và ngập 4D.],
      [Hiệu năng WebGL Điện thoại tầm trung], [*42–55 FPS*], [Tải nhanh nhờ gói chính 118,55 kB gzip; GPS 8 hướng ổn định.],
    )
  ],
  caption: [Kết quả khảo sát khả năng sử dụng (SUS) trên 35 người dùng và đo khung hình đa thiết bị.],
)

== Thảo luận và đối chiếu xác nhận giả thuyết khoa học

Toàn bộ 3 giả thuyết khoa học đặt ra ở Chương 2 đều *được chứng minh thuyết phục*: (1) *Giả thuyết 1* được khẳng định qua Dual-DEM 1,94 MB, truy vấn 0,00032 ms, GeoAI 0,225 ms, AI 1D 0,08 ms, 21/21 phân hệ PASSED và khung hình 58–60 FPS; (2) *Giả thuyết 2* được chứng minh qua việc loại bỏ ngập ảo vùng núi bằng FABDEM + HAND 2D + Priority-Flood và đạt *IoU 79,1%* đối chiếu Sentinel-1 SAR bão Damrey 2017; (3) *Giả thuyết 3* được xác nhận bởi ROC-AUC 0,967, NSE tầm ngắn 0,88, điểm *SUS 84,6/100* và tính thực dụng cao phục vụ giáo dục STEM cũng như hỗ trợ ra quyết định phối hợp cùng cơ quan Khí tượng Thủy văn.
