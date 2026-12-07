#set document(
  title: "Sổ nhật ký nghiên cứu dự án FVM 3D",
  author: "Võ Nguyễn Hoàng Anh",
)
#set page(
  paper: "a4",
  margin: (left: 3cm, right: 2cm, top: 2cm, bottom: 2cm),
  footer-descent: 35%,
  footer: context {
    if counter(page).get().first() > 1 {
      align(center, text(size: 12pt, counter(page).display()))
    }
  },
)
#set text(font: "Times New Roman", size: 13pt, lang: "vi", region: "vn")
#set par(justify: true, leading: 0.48em, spacing: 0.55em)
#set list(spacing: 0.35em, indent: 0.5em, body-indent: 0.35em)
#set heading(numbering: "1.1.")
#show heading: set text(size: 13.5pt, weight: "bold")
#show heading.where(level: 1): it => block(above: 0.9em, below: 0.45em, sticky: true, upper(it))
#show heading.where(level: 2): it => block(above: 0.7em, below: 0.3em, sticky: true, it)
#set table(inset: (x: 4pt, y: 3pt), stroke: 0.5pt + luma(140), fill: (_, y) => if y == 0 { rgb("#E5E7EB") })
#show table: set par(justify: false, leading: 0.4em)
#show table.cell.where(y: 0): set text(weight: "bold")
#show raw: set text(font: ("Consolas", "Courier New"), size: 11pt)

#let entry(date, task, result, issue) = block(
  width: 100%,
  stroke: 0.6pt + luma(150),
  radius: 3pt,
  inset: 7pt,
  above: 0.45em,
  below: 0.5em,
  breakable: false,
)[
  #set par(justify: true, leading: 0.45em, spacing: 0.32em)
  *Thời gian:* #date \
  *Việc đã làm:* #task \
  *Kết quả:* #result \
  *Khó khăn / Lỗi gặp phải & cách xử lý:* #issue
]

// ============================================================================
// TRANG BÌA
// ============================================================================
#page(
  footer: none,
  background: pad(top: 1.3cm, bottom: 1.3cm, left: 2cm, right: 1cm, image("assets/box.png", width: auto, height: 100%)),
)[
  #set par(justify: false)
  #align(center)[
    #v(1.2em)
    *CUỘC THI KHOA HỌC KỸ THUẬT* \
    *SỔ NHẬT KÝ NGHIÊN CỨU KHOA HỌC*
    #v(0.8em)
    Lĩnh vực: *Khoa học Trái đất và Môi trường*
    #v(1.2em)
    #text(size: 16pt, weight: "bold", fill: rgb("#0B2545"))[
      FVM 3D - BẢN ĐỒ SÔNG NGÒI,\
      ĐỊA HÌNH 3D VÀ HỆ THỐNG CẢNH BÁO LŨ LỤT\
      TẠI KHÁNH HÒA
    ]
    #v(1fr)
    #block(width: 86%)[
      #align(left)[
        Người thực hiện: Võ Nguyễn Hoàng Anh \
        Người hướng dẫn: Nguyễn Thị Hồng Gấm \
        Thời gian ghi chép: 01/10/2026 – 07/12/2026
      ]
    ]
    #v(1fr)

    #v(1em)
  ]
]

= QUY ƯỚC GHI CHÉP VÀ NGUỒN CHỨNG CỨ

Sổ nhật ký ghi lại quá trình thực hiện đề tài từ ngày 01/10/2026 đến ngày 07/12/2026 theo từng đợt công việc, khớp với tiến trình nêu trong Báo cáo kết quả nghiên cứu. Quy ước đối chiếu chứng cứ gồm bốn nguồn:
- *Nguồn 1 — Lịch sử mã nguồn (Git):* Ghi nhận mốc thời gian tạo tệp, sửa lỗi khung hình, xóa tính năng thử nghiệm không đạt và đồng bộ dữ liệu từ ngày 26/10/2026 trở đi.
- *Nguồn 2 — Sổ tay xử lý dữ liệu (`notebooks/`):* 25 sổ tay tính toán Jupyter kiểm kê, chuẩn hóa và vẽ biểu đồ kiểm tra các lớp địa hình, thủy hệ.
- *Nguồn 3 — Kịch bản kiểm định và tệp kết quả (`scripts/`, `reports/*.json`):* Lưu lại các phép đo thời gian thực thi trên môi trường Node.js, đối chiếu độ cao và kiểm định không gian với ảnh radar Sentinel-1.
- *Nguồn 4 — Đề xuất chưa thực nghiệm:* Các phần chưa có dữ liệu đo ngoài thực tế (đo tốc độ khung hình trên trình duyệt, khảo sát người dùng thật) được ghi rõ trạng thái chưa thực hiện.

= GIAI ĐOẠN CHUẨN BỊ: KHẢO SÁT VÀ CHỐT KIẾN TRÚC (01/10 – 25/10/2026)

#entry(
  "01/10 – 07/10/2026 (Đợt 1 — 7 ngày)",
  [Xác định phạm vi địa lý tỉnh Khánh Hòa mới (khung tọa độ 108,517°–109,669° Đ; 11,299°–12,850° B). Khảo sát các công cụ hiện có (VNDMS, Windy, QGIS, HEC-RAS) và tập hợp nguồn dữ liệu mở (FABDEM v1.2, NASADEM 30 m, GEBCO 2026, RiverATLAS, Open-Meteo).],
  [Xác định được hai khoảng trống chính: bản đồ 2D phổ thông thiếu cảm nhận độ dốc núi – đồng bằng và dễ gây ngập ảo vùng cao; công cụ chuyên ngành đòi hỏi đào tạo chuyên môn và xử lý dữ liệu đầu vào phức tạp.],
  [Dữ liệu mở nằm rải rác ở nhiều hệ quy chiếu và định dạng. Chốt phương án chuẩn hóa toàn bộ về hệ WGS84 bằng Python trước khi đưa lên web.],
)

#entry(
  "08/10 – 18/10/2026 (Đợt 2 — 11 ngày)",
  [Thử nghiệm nguyên mẫu bản đồ 2D bằng React và TypeScript hiển thị sông ngòi, trạm đo; đánh giá các thư viện bản đồ web (Leaflet, Cesium, MapLibre GL JS).],
  [Dựng được khung 2D ban đầu nhưng chưa thể hiện rõ sự chuyển tiếp dốc đứng từ dãy Trường Sơn Nam xuống đồng bằng Nha Trang, Ninh Hòa, Phan Rang.],
  [MapLibre GL JS v5.2 cho phép dựng địa hình 3D nhẹ hơn Cesium nhưng yêu cầu nguồn DEM dạng mảnh hoặc hàm giải mã nhanh trên trình duyệt.],
)

#entry(
  "19/10 – 25/10/2026 (Đợt 3 — 7 ngày)",
  [Trao đổi tiến độ với người hướng dẫn về hạn chế của bản đồ 2D; quyết định chuyển sang bản đồ 3D tương tác (FVM 3D) với kiến trúc 3 tầng (Dữ liệu – Tính toán – Hiển thị) và lộ trình 5 chặng.],
  [Chốt bộ công nghệ: React 19, TypeScript 5.7, Vite 6, MapLibre GL JS v5.2 và Python 3.11 cho xử lý dữ liệu và học máy.],
  [Cần cân đối giữa tính năng trực quan và dung lượng tải trình duyệt, tránh đưa quá nhiều lớp đồ họa nặng cùng lúc.],
)

= NĂM CHẶNG XÂY DỰNG VÀ KIỂM ĐỊNH (26/10 – 07/12/2026)

== Chặng 1: Lõi bản đồ 3D và hạ mẫu địa hình (26/10 – 03/11/2026)

#entry(
  "26/10 – 29/10/2026",
  [Khởi tạo kho mã Git (26/10), dựng bản đồ MapLibre 3D, thêm lớp trạm thủy văn ban đầu (28/10) và dịch vụ tra cứu cao độ.],
  [Hiển thị được địa hình 3D và các điểm trạm cơ bản trên trình duyệt.],
  [*Lỗi gặp phải:* Khi xoay/nghiêng bản đồ nhanh xảy ra giật khung hình nghiêm trọng (đã sửa liên tiếp 3 lượt trong ngày 29/10); tệp ảnh địa hình gốc (GeoTIFF) hơn 17 MB không thể nạp trực tiếp trên trình duyệt. Chuyển sang hạ mẫu dữ liệu và tách vòng lặp cập nhật.],
)

#entry(
  "30/10 – 03/11/2026",
  [Viết chương trình Python hạ mẫu 8× mỗi chiều (giảm 64 lần số điểm lưới) từ FABDEM v1.2 và NASADEM 30 m thành lưới 699 × 519 = 362.781 điểm (bước khoảng 247,4 m), mã hóa số nguyên 16-bit dạng văn bản cho cả hai lớp. Lập trình giao thức cắt biên làm phẳng ngoài ranh giới tỉnh và nội suy song tuyến tính cao độ trên bộ nhớ trình duyệt.],
  [Dung lượng tệp địa hình kép giảm xuống 1,94 MB (khoảng 0,97 MB mỗi lớp); vùng ngoài ranh giới tỉnh được làm phẳng và tắt hiệu ứng sương mù.],
  [Hạ mẫu 8× làm mất chi tiết ở các hẻm núi và bờ kè nhỏ; ghi chú cần đo định lượng sai số theo từng nhóm địa hình ở giai đoạn kiểm định.],
)

== Chặng 2: Thủy hệ, hồ chứa, GEBCO và chuẩn hóa dữ liệu (04/11 – 11/11/2026)

#entry(
  "04/11 – 08/11/2026",
  [Tích hợp mạng sông RiverATLAS (cấp phân nhánh Strahler 1–5), 944 điểm đo sâu GEBCO 2026, danh mục 32 điểm giám sát (9 trạm thủy văn, 13 trạm mưa, 10 hồ chứa), tích hợp dữ liệu thời tiết trực tuyến Open-Meteo và các lớp hiển thị thủy văn.],
  [Hiển thị được hệ thống sông, hồ, độ sâu ven bờ tới −51 m và bảng trắc diện địa hình 3D.],
  [*Thử nghiệm thất bại:* Lớp khối đai cao độ 3D gây tụt khung hình rõ rệt nên ngày 08/11 phải gỡ bỏ hoàn toàn, chuyển sang bật/tắt thuộc tính hiển thị để đổi 3 nền bản đồ không tải lại cấu hình.],
)

#entry(
  "09/11 – 11/11/2026",
  [Xây dựng bộ sổ tay Jupyter kiểm tra tính đồng bộ của các tệp dữ liệu, tạo khung kiểm thử tự động và dọn dữ liệu trùng lặp.],
  [Hoàn thành 25 sổ tay tính toán kiểm kê dữ liệu, 5 mặt cắt ước lượng Manning 1D (hai điểm hạ lưu có đáy âm −1,5 đến −4,2 m) và công thức dòng chảy SCS-CN.],
  [Một số tệp nguồn thiếu thông tin nguồn gốc từng trạm và có sai khác mã trạm giữa các bộ dữ liệu; lập kế hoạch rà soát chéo trước khi báo cáo.],
)

== Chặng 3: Mô phỏng ngập liên thông và học máy bước đầu (12/11 – 19/11/2026)

#entry(
  "12/11 – 18/11/2026",
  [Chỉnh sửa lớp ngập và tích hợp dữ liệu độ sâu đáy biển GEBCO, 20 điểm xung yếu, 11 điểm trú ẩn, ranh giới 65 đơn vị hành chính mới và kịch bản bão Damrey 2017.],
  [Hoàn thiện dữ liệu sơ tán, mẫu in báo cáo tình huống khổ A4 và 4 đa giác bão Damrey 2017.],
  [*Lỗi gặp phải:* Ngày 12/11 ghi nhận phân hệ thủy văn chưa ổn định do dâng nước phẳng gây ngập giả ở thung lũng kín trên núi; cần chuyển sang thuật toán kiểm tra tính liên thông với lòng dẫn.],
)

#entry(
  "19/11/2026 (Thay đổi kiến trúc hiển thị thủy văn)",
  [Thử nghiệm dữ liệu FABDEM mới, xây dựng lưới thủy lực khoảng 92,8 m theo hai lượt hàng đợi ưu tiên (chỉ số độ cao tương đối so với lòng dẫn HAND và tràn bờ liên thông) để chặn ngập ảo; huấn luyện bước đầu mô hình học máy không gian Rừng ngẫu nhiên trên 134.267 ô đất liền.],
  [Giảm được các vùng ngập cô lập trên núi cao khi xem bản đồ 3D; mô hình Rừng ngẫu nhiên chạy trực tiếp bằng TypeScript.],
  [*Thử nghiệm phải hủy bỏ:* Kiến trúc hiển thị `"thủy văn 6 tầng"` (đùn khối 3D nhiều tầng kết hợp hiệu ứng mặt nước phức tạp) gây tụt khung hình và lỗi mất lớp sông. Trong ngày 19/11 đã xóa bỏ hoàn toàn kiến trúc 6 tầng và sửa lỗi hiển thị sông.],
)

== Chặng 4: Công cụ biên tập sông 3D và thử nghiệm dự báo 1D (20/11 – 26/11/2026)

#entry(
  "20/11 – 22/11/2026",
  [Phát triển công cụ biên tập tuyến sông 3D cho phép vẽ nhánh sông mới, sửa tuyến RiverATLAS, cắt đoạn, đảo chiều dòng, xóa và hoàn tác, xuất/nhập tệp không gian GeoJSON.],
  [Người dùng có thể hiệu chỉnh tuyến sông và nạp trực tiếp lên bản đồ 3D trên trình duyệt (WebGL).],
  [*Lỗi gặp phải:* Khi vẽ ở góc nghiêng lớn, con trỏ dễ trượt lên sườn đồi và xung đột với thao tác nhấp chuột tra cứu điểm (lỗi ngày 21–22/11). Khắc phục bằng thuật toán kéo đỉnh về điểm thấp nhất trên địa hình DEM trong bán kính 45 m, làm mượt đường cong Catmull-Rom và khóa tra cứu điểm khi bật công cụ vẽ.],
)

#entry(
  "23/11 – 26/11/2026",
  [Xây dựng phân hệ thử nghiệm dự báo mực nước 1D cho 12 trạm thủy văn (cửa sổ từ −24 giờ đến +72 giờ, 8 mốc dự báo) và giao diện thử nghiệm kịch bản giả định.],
  [Xuất được bộ trọng số hồi quy tuyến tính Ridge sang tệp JSON chạy trên trình duyệt kèm hiệu chỉnh bù sai số tại thời điểm xuất phát $T_0$.],
  [Do thiếu chuỗi mực nước thực đo nhiều năm của các trạm, phải dùng hàm tích chập thủy văn sinh chuỗi mực nước mẫu từ dữ liệu mưa (2022–2023); kết quả đánh giá cho thấy chỉ số hiệu quả dự báo (NSE) giảm nhanh sau mốc `+6 giờ` (âm từ `+24 giờ`), nên chuyển phần này sang thử nghiệm phụ trợ.],
)

== Chặng 5: Chuẩn hóa, kiểm định độc lập và hoàn thiện hồ sơ (27/11 – 07/12/2026)

#entry(
  "27/11 – 03/12/2026",
  [Hoàn thiện chuẩn hóa 65 đơn vị hành chính (ĐVHC) tỉnh Khánh Hòa mới, tra cứu nhấp đúp vị trí, định vị GPS bật thủ công cục bộ quét 8 hướng và tái cấu trúc tách thành 9 bộ điều khiển lớp độc lập.],
  [Kiến trúc sạch hơn, dễ kiểm tra từng lớp và bảo vệ quyền riêng tư khi tắt GPS mặc định.],
  [Tệp ranh giới hành chính ban đầu nặng và một số chuỗi HTML có nguy cơ chèn mã độc (XSS); đã đơn giản hóa hình học ranh giới, loại bỏ cách chèn chuỗi HTML trực tiếp và tách nhỏ phần tải theo nhu cầu.],
)

#entry(
  "04/12 – 05/12/2026",
  [Soạn thảo báo cáo bằng Typst, rà soát tính trung thực của các tính năng hiển thị trên giao diện và kiểm tra dữ liệu học máy.],
  [Phát hiện màn hình giả lập dự báo trước đó dễ bị hiểu nhầm là số liệu thật nên ngày 05/12 đã *ẩn tính năng giả lập dự báo*, bổ sung nhãn cảnh báo giới hạn mô phỏng và chuẩn bị quy trình khảo sát mức độ khả dụng (SUS) cùng phiếu đồng ý tham gia.],
  [Chưa đủ thời gian tổ chức thử nghiệm trên người thật với đầy đủ phiếu đồng ý; quyết định ghi nhận rõ là chưa có điểm khả dụng thực nghiệm thay vì điền số ước đoán.],
)

#entry(
  "06/12 – 07/12/2026 (Kiểm định tổng thể & hoàn thiện báo cáo)",
  [Chạy huấn luyện mô hình học máy không gian Rừng ngẫu nhiên chia khối theo ba dải vĩ độ trên 134.267 ô của lưới web 247,4 m, so sánh với Hồi quy Logistic và các luật ngưỡng đơn biến tối ưu trên tập thẩm định phía Bắc (`HAND ≤ 1,0 m`, `cao độ ≤ 4,0 m`). Quét nhóm đối chứng dâng nước phẳng (`0,5–10,0 m`, cả cực đại lẫn đồng diện tích ~188 km#super[2]), phân tích độ nhạy chỉ số `HAND` (`5–30 m`) trên kịch bản lũ 50 năm (`RP50`) với 4 đa giác radar Sentinel-1, đo sai số hạ mẫu địa hình riêng cho đồng bằng thấp và đo độ trễ thực thi trên môi trường Node.js `v24.22.1`. Đồng bộ lại cao trình đỉnh đập hồ Hoa Sơn (42,5 m) và tọa độ trạm Vĩnh Phương; gỡ bỏ công thức độ tin cậy quy ước và đồng bộ thông số SCS-CN tại lượng mưa $P$ = 190 mm (tỷ lệ sinh dòng chảy 65,7%).],
  [Ghi nhận kết quả trung thực: sai số hạ mẫu đồng bằng thấp đạt sai số tuyệt đối trung bình MAE = 0,49 m so với FABDEM 30 m; kịch bản `RP50` kết hợp lọc HAND đạt chỉ số giao trên hợp (IoU) 31,8%–35,1%, cao gấp khoảng 2,5 lần cực đại dâng nước phẳng (13,3%) và vượt xa mức đồng diện tích (2,1%), trong đó lọc HAND cộng thêm 0,6–3,4 điểm IoU; mô hình Rừng ngẫu nhiên đạt ROC-AUC = 0,967 và PR-AUC = 0,133 nhưng điểm `F1 = 0,224` chưa vượt rõ luật cao độ đơn giản (giả thuyết `H3` không được ủng hộ); trên Node.js, tra cao độ mất 0,49 micro-giây và duyệt 60 cây quyết định mất 3,94 micro-giây; vượt 21/21 nhóm kiểm thử và 0 lỗi TypeScript.],
  [Ghi nhận thẳng các hạn chế còn tồn tại: 20/32 điểm trạm/hồ còn lệch cao độ trên 15 m do thiếu mốc thủy chuẩn VN2000; chưa đo được tốc độ khung hình (FPS) hay thời gian tải trang trên trình duyệt hay khảo sát người dùng thật. Các điểm này được nêu đầy đủ trong mục Hạn chế của Báo cáo chính.],
)

#entry(
  "07/12/2026 (Triển khai chuỗi mô phỏng vật lý Giai đoạn 1–3)",
  [Xây dựng chuỗi mô phỏng vật lý thay thế vai trò lõi của học máy 1D: tải mưa đa mô hình Open-Meteo (`ECMWF`, `GFS`, `ICON`), tính dòng chảy vượt ngưỡng `SCS-CN`, diễn toán dòng chảy `Muskingum` chia bước nhỏ ổn định, giải ngược quan hệ lưu lượng – mực nước (`Manning 1D`) cho 12 trạm (Báo động 1–3 / kịch bản 100 năm) và nối thẳng sang lưới `HAND 92,8 m`. Bổ sung nhãn nguồn dữ liệu (`Dữ liệu đo` / `Dự báo mô hình` / `Mô phỏng giả lập`) lên thẻ trạm, hồ chứa và tra cứu điểm; khóa số liệu định lượng sau mốc `+6 giờ`; giữ kiểm tra ngưỡng cuốn trôi `v × h ≥ 0,64 m²/s` ở mức minh họa kịch bản; tích hợp sẵn bộ đọc tệp bảng số liệu thực đo (CSV), hiệu chỉnh sai số tại thời điểm gốc $T_0$ (suy giảm hàm mũ theo chu kỳ 4 giờ) và tạm khóa cổng học máy hiệu chỉnh phần dư cho Giai đoạn 2–3.],
  [Khống chế rõ giới hạn đạt 0/3 tiêu chí để định danh hệ thống là "Mô phỏng kịch bản ngập", chạy kiểm thử toàn hệ thống đạt `21/21` phân hệ (605 phép kiểm tra, 0 lỗi kiểm tra kiểu TypeScript), đóng gói ứng dụng web sạch trong `7,89 giây` và đồng bộ lộ trình 4 bước vào báo cáo.],
  [Tiếp tục giữ nguyên tắc trung thực: không tự tạo số liệu mực nước thực đo hay quy trình xả tràn hồ chứa khi chưa có nguồn quan trắc chính thức từ cơ quan chuyên môn.],
)

#entry(
  "07/12/2026 (Tái hiện lũ lịch sử 3D & tối ưu giao diện điện thoại)",
  [Bổ sung phân hệ *Tái hiện lũ lịch sử 3D* (`HistoricalFloodReplayPanel`, `historicalReplayEngine.ts`) cho 3 trận lũ `Damrey 2017`, `Toraji 2018` và `Lũ kỷ lục 11/2025` trên lưới thủy lực `92,8 m` v2 (`39.616` ô tụ mưa trũng kín kết hợp `289.546` ô tràn sông liên thông, hỗ trợ tua `0h→72h` tốc độ `0,5×/1×/2×`, tách màu tràn sông – trũng kín mưa đọng và bay camera tới từng vùng ngập). Đồng thời tối ưu giao diện điện thoại (`< 640 px`) trong `TerrainMapEngine.tsx`, `OpenMeteoLiveHUD.tsx`, `RightToolstripDock.tsx`, `MapLiveTelemetryHUD.tsx` và `SmartSearchBar.tsx`.],
  [Trên màn hình hẹp `< 640 px`, thanh điều hướng rút gọn còn *Bản Đồ / Giám Sát / Studio*, bảng `Open-Meteo` mặc định thu gọn thành nút chỉ số nhanh và cơ chế đơn nhiệm (`clearOtherMobileFeatures`) tự ẩn các bảng/HUD khác khi chọn một công cụ để giữ bản đồ 3D thông thoáng; bộ kiểm thử tự động đạt `21/21` phân hệ (`621` khẳng định, `0` lỗi TypeScript).],
  [Chưa đo đạc tốc độ khung hình (`FPS`) và tải mạng `4G` thực tế bằng `Chrome Performance / Lighthouse` trên điện thoại phần cứng thật; giữ nguyên ghi nhận là hạng mục cần đo ở bước tiếp theo.],
)

= XÁC NHẬN HOÀN THÀNH SỔ NHẬT KÝ

#v(0.5em)
#block(breakable: false)[
  #set par(justify: false, leading: 0.45em)
  Tôi xin cam đoan những ghi chép trong sổ nhật ký này phản ánh đúng trình tự công việc đã thực hiện, có thể đối chiếu qua lịch sử mã nguồn Git, 25 sổ tay Jupyter và các kịch bản kiểm định trong kho dự án. Các nội dung chưa đo đạc ngoài thực tế đã được giữ nguyên trạng thái chưa thực hiện.

  #v(1.2em)
  #grid(
    columns: (1fr, 1fr),
    align(center)[
      *GIÁO VIÊN HƯỚNG DẪN*\
      _(Ký và ghi rõ họ tên)_
      #v(3.5em)
      Nguyễn Thị Hồng Gấm
    ],
    align(center)[
      \
      *HỌC SINH THỰC HIỆN*\
      _(Ký và ghi rõ họ tên)_
      #v(3.5em)
      Võ Nguyễn Hoàng Anh
    ],
  )
]
