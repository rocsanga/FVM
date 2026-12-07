// Bảng tóm tắt dự án KHKT — Đúng 1 trang A4 chuẩn hồ sơ & bàn trưng bày
// Đồng bộ 100% với Báo cáo chính main.typ (07/12/2026)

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
#set table(inset: (x: 4pt, y: 2.5pt), stroke: 0.5pt + rgb("#94A3B8"))
#show table: set par(justify: false)

#let navy = rgb("#0B2545")
#let deep-blue = rgb("#134074")
#let ok-green = rgb("#15803D")
#let warn-amber = rgb("#B45309")
#let soft-bg = rgb("#F8FAFC")
#let accent-bg = rgb("#EFF6FF")

#let sec-title(text-str) = {
  v(0.28em)
  block(
    width: 100%,
    below: 0.25em,
    stroke: (bottom: 1.2pt + deep-blue),
    inset: (bottom: 2.0pt),
  )[
    #text(size: 11.2pt, weight: "bold", fill: navy)[#upper(text-str)]
  ]
}

// ĐẦU TRANG
#block(
  width: 100%,
  fill: navy,
  radius: 5pt,
  inset: (x: 12pt, y: 8pt),
)[
  #align(center)[
    #text(size: 9.6pt, weight: "bold", fill: rgb("#7DD3FC"), tracking: 0.8pt)[
      CUỘC THI NGHIÊN CỨU KHOA HỌC KỸ THUẬT • BẢNG TÓM TẮT DỰ ÁN (PROJECT ABSTRACT)
    ]
    #v(2.5pt)
    #text(size: 12.8pt, weight: "bold", fill: white)[
      FVM 3D – BẢN ĐỒ SÔNG NGÒI, ĐỊA HÌNH 3D VÀ HỆ THỐNG CẢNH BÁO LŨ LỤT TẠI KHÁNH HÒA
    ]
  ]
]

#v(0.25em)

// KHUNG THÔNG TIN DỰ ÁN
#block(
  width: 100%,
  fill: soft-bg,
  stroke: 0.7pt + rgb("#CBD5E1"),
  radius: 4pt,
  inset: (x: 9pt, y: 5pt),
)[
  #set par(justify: false)
  #grid(
    columns: (1.15fr, 1fr),
    column-gutter: 12pt,
    row-gutter: 3pt,
    [*Lĩnh vực dự thi:* Khoa học Trái đất và Môi trường], [*Người thực hiện:* Võ Nguyễn Hoàng Anh],
    [*Khu vực nghiên cứu:* Khánh Hòa – Ninh Thuận (65 ĐVHC mới)], [*Người hướng dẫn:* Nguyễn Thị Hồng Gấm],
    [*Nền tảng kỹ thuật:* WebGIS 3D (React 19, TypeScript, MapLibre v5.2)], [*Phiên bản hoàn thiện:* Bản kiểm định 07/12/2026],
  )
]

// 1. TÓM TẮT CỐT LÕI
#sec-title("1. Tóm tắt cốt lõi (Abstract)")

*FVM 3D* là nguyên mẫu bản đồ 3D tương tác chạy trực tiếp trên trình duyệt cho tỉnh Khánh Hòa mới (hợp nhất Khánh Hòa – Ninh Thuận, diện tích > 8.500 km#super[2], 65 ĐVHC cấp cơ sở). Để khắc phục hạn chế thiếu trực quan độ dốc của bản đồ 2D phổ thông và rào cản phức tạp của phần mềm thủy lực chuyên ngành, hệ thống kết hợp địa hình vệ tinh kép *FABDEM v1.2* (bỏ cây/công trình, `CC BY-NC-SA 4.0`) và *NASADEM* (bề mặt), lưới đo sâu ven bờ *GEBCO 2026*, mạng sông *RiverATLAS*, 32 điểm giám sát (9 trạm chính + 13 trạm mưa + 10 hồ chứa 558,91 triệu m#super[3] cùng 3 nút mô phỏng bổ sung) và thời tiết trực tuyến *Open-Meteo* (`ECMWF/GFS/ICON`). Nghiên cứu đánh giá sai số hạ mẫu, so sánh công bằng các phương pháp phân vùng ngập (`dâng phẳng`, `HAND`, `tràn liên thông`) với 4 đa giác bão Damrey 2017 từ ảnh radar *Sentinel-1* trên lưới 92,8 m, và kiểm định học máy *Rừng ngẫu nhiên* theo không gian Bắc – Trung – Nam.

// 2. KIẾN TRÚC VÀ PHƯƠNG PHÁP
#sec-title("2. Kiến trúc 3 tầng và phương pháp triển khai")

#grid(
  columns: (1fr, 1fr),
  column-gutter: 9pt,
  block(fill: accent-bg, stroke: 0.6pt + rgb("#BFDBFE"), radius: 4pt, inset: 6pt)[
    *Tầng Dữ liệu & Giao thức cắt biên (`WGS84`)*
    - *Lưới web 123,7 m (`4×`, bước `0,1 m`):* 1.396 hàng × 1.036 cột (`1.446.256` nút), tổng hợp khối + giữ rãnh sông `RiverATLAS`, nén vi sai `Int16` `0,1 m` đạt *2,34 MB* (< 3 MB).
    - *Lưới thủy lực 92,8 m:* Tiền xử lý *Priority-Flood 2 lượt* (chỉ số `HAND`, tràn liên thông `289.546` ô & tụ mưa trũng kín `39.616` ô).
    - *Tái hiện lũ & Điện thoại:* Tua 3 trận lũ `2017•2018•2025` (`72h`, tách màu tràn sông – mưa đọng); giao diện `< 640 px` đơn nhiệm chống che bản đồ.
  ],
  block(fill: soft-bg, stroke: 0.6pt + rgb("#CBD5E1"), radius: 4pt, inset: 6pt)[
    *Động cơ Thủy văn, Học máy & An toàn*
    - *Chuỗi vật lý (`+1..+6h`):* `SCS-CN` ($I_a = 0,2S$) → `Muskingum` ($K, X$) → `Manning 1D` → `HAND 92,8 m`; khóa hạn sau `+6h`.
    - *GeoAI (lưới 247,4 m):* Rừng ngẫu nhiên 60 cây trên 134.267 ô đất liền; hiển thị *mức nguy cơ tương đối* (không hiệu chuẩn xác suất).
    - *An toàn:* Không hiển thị nhãn "An toàn", `GPS` xử lý 100% cục bộ, làm tròn cao độ theo mét (`±`).
  ],
)

// 3. KẾT QUẢ KIỂM ĐỊNH TRUNG THỰC
#sec-title("3. Kết quả kiểm thử phần mềm và kiểm định định lượng (07/12/2026)")

#text(size: 8.9pt)[
  #table(
    columns: (1.55fr, 0.72fr, 1.48fr, 0.55fr),
    align: (left, center, left, center),
    fill: (_, y) => if y == 0 { deep-blue } else if calc.odd(y) { soft-bg } else { white },
    table.header(
      text(fill: white, weight: "bold")[Hạng mục kiểm thử / kiểm định],
      text(fill: white, weight: "bold")[Mốc / Phạm vi],
      text(fill: white, weight: "bold")[Kết quả đo đạc thực tế],
      text(fill: white, weight: "bold")[Trạng thái],
    ),
    [Kiểm tra kiểu & Kiểm thử hồi quy phần mềm],
    [21 phân hệ],
    [TypeScript 0 lỗi; Build thành công; *21/21 phân hệ PASSED* (621 khẳng định)],
    text(fill: ok-green, weight: "bold")[ĐẠT],

    [Dung lượng & Sai số hạ mẫu lưới `123,7 m` vs `FABDEM` 30 m],
    [< 3 MB / 2.903 điểm],
    [*2,34 MB*; đồng bằng (`n=199`): *MAE 0,28 m*; ven dẫn nước (`n=418`): *2,21 m*; toàn đất liền: *5,64 m*],
    text(fill: ok-green, weight: "bold")[ĐỊNH LƯỢNG],

    [So sánh toàn tỉnh vs `Sentinel-1` (lưới 92,8 m)],
    [Đất liền tỉnh],
    [Dâng phẳng ≤7 m: *IoU 16,53%*; chỉ `HAND ≤3 m`: *7,43%*; tràn đều ≤15 m: *13,67%*],
    text(fill: warn-amber, weight: "bold")[THẤP],

    [Đối chiếu công bằng trên cùng 7 vùng `RP50`],
    [7 rốn lũ (209 km#super[2])],
    [`RP50` không lọc: *31,77%*; + `HAND ≤5 m`: *33,79%*; + Dâng phẳng ≤7 m: *40,57%*],
    text(fill: ok-green, weight: "bold")[MINH BẠCH],

    [GeoAI Rừng ngẫu nhiên 60 cây (Test Nam & LORO-CV)],
    [61.037 ô Nam],
    [*H3 không ủng hộ ở Nam:* F1 *0,224*, PR-AUC *0,133* vs cao độ ≤4–5 m (F1 *0,201–0,222*)],
    text(fill: warn-amber, weight: "bold")[KẾT QUẢ ÂM],

    [Hiệu năng trình duyệt & Khảo sát người dùng thật],
    [Chrome/4G & SUS],
    [Mới đo CPU Node.js; *chưa đo FPS trình duyệt thực tế* và *chưa khảo sát 20–30 học sinh*],
    text(fill: warn-amber, weight: "bold")[CHỜ ĐO],
  )
]

// 4. KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN
#sec-title("4. Kết luận khoa học và lộ trình hoàn thiện")

- *Kết luận trung thực:* Trên toàn tỉnh, các luật địa hình tự động đơn thuần chỉ đạt `IoU ≤ 16,5%`; tri thức khoanh vùng rốn lũ nâng `IoU` lên `31,8%`, còn bộ lọc `HAND` tinh chỉnh nhẹ ở rìa vùng cao (`+2` điểm trong cùng miền). Mô hình `Rừng ngẫu nhiên` không vượt luật ngưỡng cao độ đơn giản tại tập kiểm tra Nam (`F1 = 0,224`, khoảng tin cậy khối `0,058–0,353`).
- *Lộ trình tiếp theo:* Bổ sung mặt nạ `Sentinel-1` 10 m thô, mốc `Hòn Dấu/VN2000` cho 32 điểm, số liệu thực đo nhiều năm để hiệu chỉnh `SCS-CN/Muskingum/Manning`, đo hiệu năng `Chrome Performance / Lighthouse` trên điện thoại và mạng `4G`, đồng thời triển khai khảo sát đối chứng `2D` so với `3D` trên `20–30` học sinh (kèm điểm `SUS` và phiếu đồng ý của phụ huynh).

#v(0.2em)
#block(
  width: 100%,
  fill: accent-bg,
  stroke: (left: 3pt + deep-blue, rest: 0.6pt + rgb("#93C5FD")),
  radius: 4pt,
  inset: (x: 8pt, y: 4.5pt),
)[
  #text(size: 9.6pt, fill: navy)[
    *Lưu ý phạm vi sử dụng:* FVM 3D là nguyên mẫu học tập – nghiên cứu trực quan hóa địa hình và thủy văn (giấy phép dữ liệu nền `FABDEM CC BY-NC-SA 4.0`), *không thay thế bản tin dự báo và lệnh sơ tán chính thức của cơ quan Khí tượng Thủy văn*.
  ]
]
