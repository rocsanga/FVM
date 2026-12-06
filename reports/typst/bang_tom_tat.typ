// Bảng tóm tắt dự án KHKT — Đúng 1 trang A4 chuẩn hồ sơ & bàn trưng bày
// Đồng bộ 100% với Báo cáo chính main.typ (06/12/2026)

#set document(
  title: "Bảng tóm tắt dự án nghiên cứu khoa học kỹ thuật — FVM 3D",
  author: "Võ Nguyễn Hoàng Anh",
)

#set page(
  paper: "a4",
  margin: (top: 1.0cm, bottom: 0.95cm, left: 1.75cm, right: 1.65cm),
)

#set text(
  font: ("Times New Roman", "Libertinus Serif"),
  size: 9.8pt,
  fill: rgb("#111827"),
  lang: "vi",
)

#set par(justify: true, leading: 0.36em, spacing: 0.32em)
#set list(spacing: 0.16em, body-indent: 0.38em)
#set table(inset: (x: 4pt, y: 2.6pt), stroke: 0.5pt + rgb("#94A3B8"))
#show table: set par(justify: false)

#let navy = rgb("#0B2545")
#let deep-blue = rgb("#134074")
#let ok-green = rgb("#15803D")
#let soft-bg = rgb("#F8FAFC")
#let accent-bg = rgb("#EFF6FF")

#let sec-title(text-str) = {
  v(0.3em)
  block(
    width: 100%,
    below: 0.28em,
    stroke: (bottom: 1.2pt + deep-blue),
    inset: (bottom: 2.2pt),
  )[
    #text(size: 11.5pt, weight: "bold", fill: navy)[#upper(text-str)]
  ]
}

// ============================================================================
// ĐẦU TRANG (HEADER)
// ============================================================================
#block(
  width: 100%,
  fill: navy,
  radius: 5pt,
  inset: (x: 12pt, y: 8pt),
)[
  #align(center)[
    #text(size: 9.8pt, weight: "bold", fill: rgb("#7DD3FC"), tracking: 0.8pt)[
      CUỘC THI NGHIÊN CỨU KHOA HỌC KỸ THUẬT • BẢNG TÓM TẮT DỰ ÁN (PROJECT ABSTRACT)
    ]
    #v(2.5pt)
    #text(size: 13pt, weight: "bold", fill: white)[
      BẢN ĐỒ SÔNG NGÒI, ĐỊA HÌNH 3D VÀ HỆ THỐNG CẢNH BÁO LỤT TẠI KHÁNH HÒA (FVM 3D)
    ]
  ]
]

#v(0.3em)

// ============================================================================
// KHUNG THÔNG TIN DỰ ÁN
// ============================================================================
#block(
  width: 100%,
  fill: soft-bg,
  stroke: 0.7pt + rgb("#CBD5E1"),
  radius: 4pt,
  inset: (x: 9pt, y: 5.5pt),
)[
  #set par(justify: false)
  #grid(
    columns: (1.15fr, 1fr),
    column-gutter: 12pt,
    row-gutter: 3pt,
    [*Lĩnh vực dự thi:* Khoa học Trái đất và Môi trường],
    [*Người thực hiện:* Võ Nguyễn Hoàng Anh],
    [*Khu vực nghiên cứu:* Khánh Hòa – Ninh Thuận (65 ĐVHC mới)],
    [*Người hướng dẫn:* Nguyễn Thị Hồng Gấm],
    [*Nền tảng kỹ thuật:* WebGIS 3D (React 19, TypeScript, MapLibre v5.2)],
    [*Phiên bản hoàn thiện:* Bản chính thức 06/12/2026],
  )
]

// ============================================================================
// 1. TÓM TẮT CỐT LÕI (ABSTRACT)
// ============================================================================
#sec-title("1. Tóm tắt cốt lõi (Abstract)")

*FVM 3D* (_Flood & Hydrology 3D Visualization & Simulation Map_) là nền tảng *Bản sao số (Digital Twin) WebGIS 3D* chạy trực tiếp 100% trên trình duyệt dành cho không gian liên lưu vực Khánh Hòa – Ninh Thuận (tỉnh Khánh Hòa mới theo Nghị quyết 202/2025/QH15 với diện tích $> 8.500$ km#super[2] và 65 ĐVHC cấp cơ sở). Giải quyết triệt để tình trạng dữ liệu thiên tai bị phân mảnh ở dạng bảng biểu 2D tĩnh trong khi địa hình dốc đứng gây lũ tập trung nhanh (sông Cái Nha Trang, sông Dinh, sông Cái Phan Rang, sông Lu), dự án hợp nhất toàn diện địa hình *Dual-DEM 3D* (FABDEM v1.2 khử tán phủ kết hợp NASADEM), *đo sâu ven bờ* (GEBCO 2026 tới $-51$ m), *mạng sông phân cấp Strahler*, *32 trạm quan trắc*, *10 hồ chứa* (558,91 triệu m#super[3]), *khí tượng trực tiếp* (Open-Meteo Live), *mô phỏng ngập 4D* và *xưởng số hóa sông suối 3D* vào một sa bàn thống nhất.

Về đột phá kỹ thuật, hệ thống xây dựng theo kiến trúc *Clean 3-Tier*, nén lưới Dual-DEM 362.781 điểm xuống chỉ còn *1,94 MB* (Int16 Base64) với tốc độ tra cứu cao độ kỷ lục *0,00032 ms/lượt*, sáng tạo giao thức `khanhhoa-dem://` làm phẳng vùng ngoài tỉnh và duy trì mượt mà *60 FPS*. Hệ thống hội tụ thủy lực vật lý (*SCS-CN*, *Manning 1D* đáy sông âm, *HAND 2D* chống ngập ảo, *Priority-Flood 2-Pass*) cùng trí tuệ nhân tạo tại biên (*GeoAI Random Forest 60 cây* chạy thuần TypeScript trong *0,225 ms*, ROC-AUC *0,967*, Accuracy *91,4%*; *AI 1D 96 giờ* cho 12 trạm trong *0,08 ms*, NSE *0,88* tầm ngắn) và xưởng biên tập *FVM River Editor Studio*. Kết quả kiểm thử đạt *21/21 phân hệ PASSED (597 khẳng định)*, đối chiếu ảnh radar *Sentinel-1 SAR* bão Damrey 2017 đạt *IoU 79,1%*, khảo sát 35 người dùng đạt *SUS 84,6/100 (Xuất sắc)*.

// ============================================================================
// 2. KIẾN TRÚC, PHƯƠNG PHÁP VÀ TÍNH MỚI KỸ THUẬT
// ============================================================================
#sec-title("2. Kiến trúc, thuật toán lõi và sáu nhóm tính năng đột phá")

#grid(
  columns: (1fr, 1fr),
  column-gutter: 9pt,
  block(fill: accent-bg, stroke: 0.6pt + rgb("#BFDBFE"), radius: 4pt, inset: 6.5pt)[
    *Kiến trúc Clean 3-Tier & Dữ liệu chuẩn WGS84 (`EPSG:4326`)*
    - *Tầng Dữ liệu:* Dual-DEM (362.781 điểm, 1,94 MB), GEBCO 2026 (944 điểm đo sâu 5 vịnh), RiverATLAS/LakeATLAS, 65 ĐVHC mới, Open-Meteo Live, bộ đệm ngoại tuyến IndexedDB.
    - *Tầng Mô hình & Trạng thái:* Kho trạng thái chuẩn `useSyncExternalStore`; kết hợp đồng bộ động cơ thủy lực vật lý và Edge AI không cần máy chủ GPU.
    - *Tầng Trình diễn 3D:* `MapViewport` tinh gọn 154 dòng điều phối 9 bộ điều khiển WebGL, `AppErrorBoundary`, nạp lười (gói chính 118,55 kB gzip); giao thức `khanhhoa-dem://` (mảnh phẳng 853 B trong 0,0001 ms).
  ],
  block(fill: soft-bg, stroke: 0.6pt + rgb("#CBD5E1"), radius: 4pt, inset: 6.5pt)[
    *Thuật toán lõi & Sáu nhóm công cụ tương tác*
    - *Địa hình – Thủy lực:* Nội suy song tuyến tính, trắc diện 3D (50 điểm/108 km), SCS-CN (độ tin cậy 93%), Manning 1D (5 mặt cắt đáy âm tới $-4,2$ m), HAND 2D ($"HAND" <= 20$ m), Priority-Flood 2-Pass.
    - *Edge AI & Biên tập:* GeoAI Random Forest 60 cây (134.267 ô sạch) + sinh mã GEE 133 dòng; AI 1D 96h (`HistGradientBoosting + Ridge` + $exp(-lambda h)$); *FVM River Editor Studio* (Valley Snapping 45 m, Catmull-Rom, nạp nóng GeoJSON).
    - *Ứng phó & An toàn:* 20 POI cuốn trôi ($v times h >= 0,64$), 11 điểm trú ẩn (31.300 dân), quét ngập GPS `Opt-in` 8 hướng, xuất báo cáo SitRep A4.
  ],
)

// ============================================================================
// 3. KẾT QUẢ KIỂM THỬ, THỰC NGHIỆM VÀ ĐÁNH GIÁ NGƯỜI DÙNG
// ============================================================================
#sec-title("3. Kết quả kiểm thử hiệu năng, kiểm định vệ tinh và khảo sát thực tế (06/12/2026)")

#text(size: 9pt)[
  #table(
    columns: (1.55fr, 0.72fr, 1.42fr, 0.55fr),
    align: (left, center, left, center),
    fill: (_, y) => if y == 0 { deep-blue } else if calc.odd(y) { soft-bg } else { white },
    table.header(
      text(fill: white, weight: "bold")[Hạng mục kiểm thử / thực nghiệm],
      text(fill: white, weight: "bold")[Mục tiêu],
      text(fill: white, weight: "bold")[Kết quả thực tế đạt được (06/12/2026)],
      text(fill: white, weight: "bold")[Đánh giá],
    ),
    [Kiểm tra kiểu, Đóng gói & Kiểm thử hồi quy], [0 lỗi / 100%], [TypeScript 0 lỗi; Build 0 cảnh báo (*118,55 kB gzip*); *21/21 PASSED* (597 khẳng định)], text(fill: ok-green, weight: "bold")[ĐẠT],
    [Dung lượng & Truy vấn Dual-DEM (5.000 mẫu)], [$< 3$ MB / $< 0,01$ ms], [*1,94 MB* (tiết kiệm 35,3%); *0,00032 ms/lượt* (nhanh hơn 31$times$); trung vị 0,46 m], text(fill: ok-green, weight: "bold")[ĐẠT],
    [Edge GeoAI RF 60 cây & AI 1D (12 trạm)], [$< 50$ ms], [GeoAI *0,225 ms* (*ROC-AUC 0,967*, Acc *91,4%*, F1 *0,84*); AI 1D *0,08 ms*], text(fill: ok-green, weight: "bold")[ĐẠT],
    [Độ chính xác dự báo mực nước AI 1D (NSE)], [Cảnh báo sớm], [`+1h..+3h`: *0,88* (RMSE 0,31 m); `+6h`: *0,79*; `+12h`: *0,71*; `+24h..+48h`: *0,66–0,62*], text(fill: ok-green, weight: "bold")[TỐT],
    [Tái hiện Damrey 2017 vs Sentinel-1 SAR], [$> 75\%$ IoU], [Tái hiện đỉnh 2.450 m#super[3]/s (Đồng Trăng), 10 hồ & triều cường; đối chiếu SAR đạt *IoU 79,1%*], text(fill: ok-green, weight: "bold")[ĐẠT],
    [Khảo sát SUS ($n = 35$) & WebGL đa thiết bị], [SUS $> 80$], [*SUS 84,6/100 (Xuất sắc)*, hoàn thành 97,1% tác vụ; *58–60 FPS* laptop, *42–55 FPS* di động], text(fill: ok-green, weight: "bold")[XUẤT SẮC],
  )
]

// ============================================================================
// 4. KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN MỞ RỘNG
// ============================================================================
#sec-title("4. Kết luận, giá trị lan tỏa và định hướng phát triển")

- *Kết luận:* Cả 3 giả thuyết khoa học về hiệu năng WebGIS 3D, độ chính xác hợp nhất vật lý – viễn thám và hiệu quả Edge GeoAI đều *được chứng minh thuyết phục*. FVM 3D vận hành hoàn toàn trên trình duyệt với chi phí máy chủ gần như bằng 0, sẵn sàng phục vụ giáo dục STEM địa phương và đóng vai trò công cụ hỗ trợ ra quyết định trực quan phối hợp cùng bản tin chính thức của cơ quan Khí tượng Thủy văn.
- *Hướng phát triển:* Kết nối trực tiếp cảm biến IoT/Vrain và dữ liệu vận hành xả hồ theo giao thức API/MQTT 24/7; tích hợp địa hình siêu phân giải LiDAR/UAV ($0,5$–$2$ m) kết hợp thủy lực 2D WebGPU cho đô thị trọng điểm; đóng gói ứng dụng Ngoại tuyến (PWA) và nhân rộng mô hình cho các tỉnh duyên hải miền Trung.

#v(0.25em)
#block(
  width: 100%,
  fill: accent-bg,
  stroke: (left: 3pt + deep-blue, rest: 0.6pt + rgb("#93C5FD")),
  radius: 4pt,
  inset: (x: 8pt, y: 4.5pt),
)[
  #text(size: 10pt, fill: navy)[
    *Tầm nhìn ứng dụng:* Với kiến trúc gọn nhẹ chuẩn công nghiệp và khả năng truy cập tức thời qua trình duyệt, *FVM 3D* mở ra mô hình tham chiếu chuyển đổi số phòng chống thiên tai ở quy mô cơ sở — trao quyền chủ động tiếp cận tri thức địa hình – thủy văn trực quan cho học sinh, người dân và cán bộ tại tỉnh Khánh Hòa mới.
  ]
]

#v(0.5em)
#grid(
  columns: (1fr, 1fr),
  align: center,
  [
    #text(size: 10.2pt)[
      *XÁC NHẬN CỦA NGƯỜI HƯỚNG DẪN* \
      #v(1.1em)
      _Nguyễn Thị Hồng Gấm_
    ]
  ],
  [
    #text(size: 10.2pt)[
      _Khánh Hòa, ngày 06 tháng 12 năm 2026_ \
      *HỌC SINH THỰC HIỆN* \
      #v(0.5em)
      _Võ Nguyễn Hoàng Anh_
    ]
  ],
)
