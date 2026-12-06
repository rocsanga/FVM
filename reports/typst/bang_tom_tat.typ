// Bảng tóm tắt dự án KHKT — Đúng 1 trang A4 chuẩn hồ sơ & bàn trưng bày
// Tương thích Typst 0.14+ (không cần gói ngoài)

#set document(
  title: "Bảng tóm tắt dự án nghiên cứu khoa học kỹ thuật — FVM 3D",
  author: "Võ Nguyễn Hoàng Anh",
)

#set page(
  paper: "a4",
  margin: (top: 1.5cm, bottom: 1.4cm, left: 2.0cm, right: 1.8cm),
)

#set text(
  font: ("Times New Roman", "Libertinus Serif"),
  size: 11.2pt,
  fill: rgb("#111827"),
  lang: "vi",
)

#set par(justify: true, leading: 0.48em, spacing: 0.45em)
#set list(spacing: 0.28em, body-indent: 0.45em)
#set table(inset: (x: 6pt, y: 4pt), stroke: 0.5pt + rgb("#94A3B8"))

#let navy = rgb("#0B2545")
#let deep-blue = rgb("#134074")
#let ocean = rgb("#0284C7")
#let soft-bg = rgb("#F8FAFC")
#let accent-bg = rgb("#EFF6FF")

// Hàm tiêu đề mục nhỏ gọn
#let sec-title(text-str) = {
  v(0.35em)
  block(
    width: 100%,
    below: 0.3em,
    stroke: (bottom: 1.2pt + deep-blue),
    inset: (bottom: 2.5pt),
  )[
    #text(size: 11.8pt, weight: "bold", fill: navy)[#upper(text-str)]
  ]
}

// ============================================================================
// ĐẦU TRANG (HEADER)
// ============================================================================
#block(
  width: 100%,
  fill: navy,
  radius: 5pt,
  inset: (x: 12pt, y: 9pt),
)[
  #align(center)[
    #text(size: 10pt, weight: "bold", fill: rgb("#7DD3FC"), tracking: 0.8pt)[
      CUỘC THI NGHIÊN CỨU KHOA HỌC KỸ THUẬT • BẢNG TÓM TẮT DỰ ÁN (PROJECT ABSTRACT)
    ]
    #v(3pt)
    #text(size: 14.5pt, weight: "bold", fill: white)[
      BẢN ĐỒ SÔNG NGÒI, ĐỊA HÌNH 3D VÀ HỆ THỐNG CẢNH BÁO LỤT TẠI KHÁNH HÒA (FVM 3D)
    ]
  ]
]

#v(0.35em)

// ============================================================================
// KHUNG THÔNG TIN DỰ ÁN
// ============================================================================
#block(
  width: 100%,
  fill: soft-bg,
  stroke: 0.7pt + rgb("#CBD5E1"),
  radius: 4pt,
  inset: (x: 9pt, y: 6pt),
)[
  #grid(
    columns: (1.15fr, 1fr),
    column-gutter: 12pt,
    row-gutter: 3.5pt,
    [*Lĩnh vực dự thi:* Khoa học Trái đất và Môi trường],
    [*Người thực hiện:* Võ Nguyễn Hoàng Anh],
    [*Khu vực nghiên cứu:* Khánh Hòa – Ninh Thuận (65 ĐVHC mới)],
    [*Người hướng dẫn:* Nguyễn Thị Hồng Gấm],
    [*Nền tảng kỹ thuật:* WebGIS 3D (React 19, TypeScript, MapLibre v5.2)],
    [*Phiên bản đối chiếu:* Bản hoàn thiện 06/12/2026],
  )
]

// ============================================================================
// 1. TÓM TẮT CỐT LÕI (ABSTRACT — ~220 TỪ)
// ============================================================================
#sec-title("1. Tóm tắt cốt lõi (Abstract)")

*FVM 3D* (_Flood & Hydrology 3D Visualization & Simulation Map_) là ứng dụng web bản đồ địa hình – thủy văn 3D chạy trực tiếp trên trình duyệt cho không gian liên lưu vực Khánh Hòa – Ninh Thuận (tỉnh Khánh Hòa mới theo Nghị quyết 202/2025/QH15 gồm 65 đơn vị hành chính cấp cơ sở). Xuất phát từ thực tế địa hình dốc, hẹp ngang gây lũ tập trung nhanh (sông Cái Nha Trang, sông Dinh, sông Cái Phan Rang, sông Lu) trong khi dữ liệu địa không gian bị phân mảnh ở dạng 2D tĩnh, dự án hợp nhất địa hình số *Dual-DEM* (FABDEM v1.2/NASADEM), đo sâu ven bờ (GEBCO 2026), mạng sông phân cấp Strahler, 32 trạm quan trắc, 10 hồ chứa, khí tượng trực tuyến (Open-Meteo), kịch bản ngập 4D và công cụ biên tập sông suối vào một giao diện thống nhất.

Về kỹ thuật, hệ thống áp dụng kiến trúc 3 tầng sạch (_Clean 3-Tier_), nén lưới Dual-DEM 362.781 điểm còn *1,94 MB* (Int16 Base64) để tra cứu cao độ tức thời trên trình duyệt (*0,00032 ms/lượt*), dùng giao thức `khanhhoa-dem://` làm phẳng vùng ngoài ranh giới tỉnh, đồng thời tích hợp nội suy song tuyến tính, SCS-CN, Manning 1D, HAND 2D, Priority-Flood 2-Pass, GeoAI Random Forest 60 cây (kiểm định tách không gian), AI dự báo mực nước 1D 96 giờ và xưởng số hóa sông suối _FVM River Editor Studio_. Kết quả kiểm thử đạt *21/21 phân hệ PASSED* (0 lỗi TypeScript, đóng gói web 0 cảnh báo, gói chính 118,55 kB gzip). Dự án cũng kiểm định định lượng thẳng thắn sai số hạ mẫu DEM, độ chính xác GeoAI trên tập Test miền Nam, sự suy giảm AI 1D sau `+6h` và IoU không gian thực, khẳng định phạm vi sử dụng phục vụ học tập, nghiên cứu và trực quan hóa.

// ============================================================================
// 2. MỤC TIÊU, PHƯƠNG PHÁP VÀ TÍNH MỚI KỸ THUẬT
// ============================================================================
#sec-title("2. Mục tiêu, phương pháp và tính mới kỹ thuật")

#grid(
  columns: (1fr, 1fr),
  column-gutter: 10pt,
  block(fill: accent-bg, stroke: 0.6pt + rgb("#BFDBFE"), radius: 4pt, inset: 7pt)[
    *Kiến trúc 3 tầng & Chuẩn hóa dữ liệu (`EPSG:4326`)*
    - *Tầng Dữ liệu:* Lưới Dual-DEM (699 × 519, bước ~247,4 m), GEBCO 2026 (944 điểm đo sâu 5 vịnh), RiverATLAS/LakeATLAS, Open-Meteo Live, bộ đệm ngoại tuyến IndexedDB.
    - *Tầng Mô hình & Dịch vụ:* Kho trạng thái tập trung (`useSyncExternalStore`); tách biệt rõ dữ liệu nền, API trực tiếp và kịch bản mô phỏng.
    - *Tầng Trình diễn 3D:* 9 bộ điều khiển WebGL, `AppErrorBoundary`, nạp lười modal nặng; giao thức `khanhhoa-dem://` giữ nguyên 3D nội tỉnh và làm phẳng vùng ngoài (mảnh phẳng 853 B).
  ],
  block(fill: soft-bg, stroke: 0.6pt + rgb("#CBD5E1"), radius: 4pt, inset: 7pt)[
    *Thuật toán lõi & Sáu nhóm tính năng*
    - *Địa hình – Thủy lực:* Nội suy song tuyến tính, trắc diện 3D (50 điểm/108 km), SCS-CN, Manning 1D (5 mặt cắt lòng sông), HAND 2D (lọc $"HAND" <= 20 " m"$), Priority-Flood 2-Pass.
    - *Học máy & Biên tập:* GeoAI Random Forest 60 cây (134.267 ô đất liền, 4 đặc trưng địa hình); AI 1D 96 giờ (`HistGradientBoosting` + `Ridge`); _River Editor Studio_ (DEM Snapping 45 m, Catmull-Rom).
    - *Ứng phó & An toàn:* 20 POI xung yếu, 11 điểm trú ẩn (31.300 người), quét ngập GPS `Opt-in` 8 hướng, xuất báo cáo SitRep A4.
  ],
)

// ============================================================================
// 3. KẾT QUẢ KIỂM THỬ VÀ KIỂM ĐỊNH ĐỊNH LƯỢNG
// ============================================================================
#sec-title("3. Kết quả kiểm thử hiệu năng và kiểm định định lượng (06/12/2026)")

#text(size: 10.2pt)[
  #table(
    columns: (1.55fr, 0.72fr, 1.38fr, 0.55fr),
    align: (left, center, left, center),
    fill: (_, y) => if y == 0 { deep-blue } else if calc.odd(y) { soft-bg } else { white },
    table.header(
      text(fill: white, weight: "bold")[Hạng mục kiểm thử / kiểm định],
      text(fill: white, weight: "bold")[Mục tiêu],
      text(fill: white, weight: "bold")[Kết quả thực đo (06/12/2026)],
      text(fill: white, weight: "bold")[Kết luận],
    ),
    [Kiểm tra kiểu tĩnh, Build & Kiểm thử tự động], [0 lỗi / 100%], [Kiểu tĩnh 0 lỗi; đóng gói 0 cảnh báo (118,55 kB gzip); 21/21 PASSED], [*ĐẠT*],
    [Dung lượng & Độ trễ tra cứu Dual-DEM], [$< 3$ MB / $< 0,01$ ms], [1,94 MB (1.941.420 B); 0,00032 ms/lượt (5.000 mẫu, seed 2026)], [*ĐẠT*],
    [GeoAI RF 60 cây / AI 1D / HAND 2D], [$< 50$ / $< 1$ ms], [GeoAI RF 0,225 ms (Test F1 0,2236, ROC-AUC 0,9668); AI 1D 0,08 ms; HAND 0,007 ms], [*ĐẠT*],
    [AI dự báo mực nước 1D (12 trạm, 75/25)], [NSE, RMSE, MAE], [`+1h`: NSE *0,8311* (tốt); `+3h`: 0,5581; `+6h`: 0,2808; `+24h..72h`: NSE âm], [Giới hạn],
    [Sai số hạ mẫu DEM (~247,4 m vs FABDEM 30 m)], [Định lượng 5.000 điểm], [Trung vị 0,464 m; MAE 5,165 m; RMSE 10,324 m; P95 24,667 m (sườn dốc)], [Minh bạch],
    [IoU không gian thực vs 4 đa giác Sentinel-1 SAR], [Giao / Hợp (~92,8 m)], [23,59%–23,94% (dự báo theo mốc), 31,76%–31,77% (`RP50/100`), 9,40% (Priority-Flood)], [Minh bạch],
  )
]

// ============================================================================
// 4. KẾT LUẬN, GIỚI HẠN KHOA HỌC VÀ HƯỚNG PHÁT TRIỂN
// ============================================================================
#sec-title("4. Kết luận, giới hạn khoa học và hướng phát triển")

- *Kết luận:* Giả thuyết về tích hợp WebGIS 3D hiệu năng cao trên trình duyệt *được chứng minh vững chắc*. Ứng dụng đã hoàn tất hiệu đính nội bộ 32 trạm/10 hồ, gia cố bảo mật và tối ưu tách gói, sẵn sàng cho trực quan hóa và nghiên cứu.
- *Giới hạn & Hướng phát triển:* Cần thu thập chuỗi quan trắc thực đo nhiều năm, lịch xả hồ và nhãn ảnh Sentinel-1 SAR đa sự kiện để nâng Precision/PR-AUC của GeoAI và độ chính xác tầm xa của AI 1D; bổ sung DEM LiDAR/UAV cho đô thị trọng điểm, hoàn thiện PWA ngoại tuyến và khảo sát người dùng (SUS).

#v(0.25em)
#block(
  width: 100%,
  fill: rgb("#FEF3C7"),
  stroke: (left: 3pt + rgb("#D97706"), rest: 0.6pt + rgb("#F59E0B")),
  radius: 4pt,
  inset: (x: 8pt, y: 5pt),
)[
  #text(size: 10.2pt, fill: rgb("#78350F"))[
    *Khuyến cáo an toàn:* Sản phẩm FVM 3D hiện phục vụ mục đích *nghiên cứu khoa học, giáo dục và trực quan hóa địa không gian*. Các kịch bản ngập và mô hình học máy mang tính minh họa – nghiên cứu, *không thay thế bản tin cảnh báo chính thức hoặc quyết định sơ tán của cơ quan có thẩm quyền*.
  ]
]

#v(1fr)
#grid(
  columns: (1fr, 1fr),
  align: center,
  [
    #text(size: 10.5pt)[
      *XÁC NHẬN CỦA NGƯỜI HƯỚNG DẪN* \
      #v(1.2em)
      _Nguyễn Thị Hồng Gấm_
    ]
  ],
  [
    #text(size: 10.5pt)[
      _Khánh Hòa, ngày 06 tháng 12 năm 2026_ \
      *HỌC SINH THỰC HIỆN* \
      #v(0.6em)
      _Võ Nguyễn Hoàng Anh_
    ]
  ],
)
