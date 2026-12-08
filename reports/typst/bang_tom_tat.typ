// Bảng tóm tắt dự án KHKT — Đúng 1 trang A4 trực quan, dễ hiểu cho mọi đối tượng
#let m = json("master_numbers.json")
#let vi(x) = str(x).replace(".", ",")
#let bp = m.browser_perf.before_after_scenarios

#set document(
  title: "Bảng tóm tắt dự án — FVM 3D Khánh Hòa",
  author: "Võ Nguyễn Hoàng Anh",
)

#set page(
  paper: "a4",
  margin: (top: 0.90cm, bottom: 0.80cm, left: 1.25cm, right: 1.25cm),
)

#set text(
  font: ("Segoe UI", "Arial", "Times New Roman"),
  size: 9.4pt,
  fill: rgb("#1E293B"),
  lang: "vi",
)

#set par(justify: false, leading: 0.46em, spacing: 0.34em)
#set list(spacing: 0.25em, body-indent: 0.42em, marker: text(fill: rgb("#0284C7"), weight: "bold")[•])

#let navy = rgb("#0B2545")
#let deep-blue = rgb("#0369A1")
#let ok-green = rgb("#15803D")
#let ok-bg = rgb("#F0FDF4")
#let ok-border = rgb("#86EFAC")
#let warn-amber = rgb("#B45309")
#let warn-bg = rgb("#FFFBEB")
#let warn-border = rgb("#FCD34D")
#let soft-bg = rgb("#F8FAFC")
#let accent-bg = rgb("#EFF6FF")
#let border-blue = rgb("#BFDBFE")

#let sec-title(num, title-str) = {
  v(0.40em)
  block(
    width: 100%,
    below: 0.35em,
    stroke: (bottom: 1.3pt + deep-blue),
    inset: (bottom: 2.2pt),
  )[
    #text(size: 10.5pt, weight: "bold", fill: navy)[
      #text(fill: deep-blue)[#num.] #upper(title-str)
    ]
  ]
}

#let kpi-chip(num-str, label-str) = block(
  width: 100%,
  fill: accent-bg,
  stroke: 0.7pt + border-blue,
  radius: 5pt,
  inset: (x: 5pt, y: 5.5pt),
)[
  #align(center)[
    #text(size: 10.8pt, weight: "bold", fill: deep-blue)[#num-str] \
    #text(size: 8.0pt, fill: rgb("#334155"))[#label-str]
  ]
]

// ── ĐẦU TRANG ────────────────────────────────────────────────────────────────
#block(
  width: 100%,
  fill: navy,
  radius: 6pt,
  inset: (x: 12pt, y: 8pt),
)[
  #align(center)[
    #text(size: 8.1pt, weight: "bold", fill: rgb("#7DD3FC"), tracking: 0.7pt)[
      CUỘC THI KHOA HỌC KỸ THUẬT • BẢN TÓM TẮT DỰ ÁN
    ]
    #v(2pt)
    #text(size: 12.6pt, weight: "bold", fill: white)[
      FVM 3D – BẢN ĐỒ ĐỊA HÌNH 3D & MINH HỌA VÙNG NGẬP TẠI KHÁNH HÒA
    ]
    #v(2pt)
    #text(size: 8.9pt, fill: rgb("#E0F2FE"))[
      Giúp người dân và học sinh quan sát rõ núi sông, vùng dễ ngập ngay trên điện thoại và máy tính
    ]
  ]
]

#v(0.22em)

// ── THÔNG TIN CHUNG ──────────────────────────────────────────────────────────
#block(
  width: 100%,
  fill: soft-bg,
  stroke: 0.6pt + rgb("#CBD5E1"),
  radius: 4pt,
  inset: (x: 9pt, y: 4.5pt),
)[
  #text(size: 8.7pt)[
    #grid(
      columns: (1fr, 1fr, 1.05fr),
      align: (left, center, right),
      [*Thực hiện:* Võ Nguyễn Hoàng Anh],
      [*Hướng dẫn:* Nguyễn Thị Hồng Gấm],
      [*Lĩnh vực:* Khoa học Trái đất & Môi trường],
    )
  ]
]

// ── 1. VÌ SAO CẦN DỰ ÁN NÀY? ─────────────────────────────────────────────────
#sec-title("1", "Vì sao cần dự án này?")

#grid(
  columns: (1.38fr, 1.02fr),
  column-gutter: 10pt,
  align: horizon,
  [
    - *Thực tế:* Tỉnh Khánh Hòa mới rộng hơn 8.500 km², địa hình dốc mạnh từ núi cao xuống biển nên khi mưa bão, nước sông dâng rất nhanh.
    - *Hạn chế hiện có:* Bản đồ phẳng 2D khó thấy độ dốc, còn phần mềm thủy lực chuyên ngành đòi hỏi đào tạo chuyên môn sâu.
    - *Giải pháp:* Xây dựng nguyên mẫu bản đồ địa hình 3D chạy trực tiếp trên trình duyệt web và điện thoại, tích hợp lưới địa hình nhẹ #m.dem_grid.file_mb_vi MB để minh họa vùng dễ ngập.
  ],
  grid(
    columns: (1fr, 1fr),
    column-gutter: 6pt,
    row-gutter: 5.5pt,
    kpi-chip("> 8.500 km²", "65 xã, phường toàn tỉnh"),
    kpi-chip("32 điểm", "9 trạm giả lập, 13 mưa, 10 hồ"),
    kpi-chip("3 trận lũ", "Tái hiện 2017 • 2018 • 2025"),
    kpi-chip("WebGL 3D", "Chạy trực tiếp trên Web & ĐT"),
  ),
)

// ── 2. ĐIỂM MỚI DỄ HIỂU: CÁCH TÍNH NGẬP THỰC TẾ ──────────────────────────────
#sec-title("2", "Điểm mới cốt lõi: Tránh tô ngập nhầm trên vùng núi cao")

#grid(
  columns: (0.95fr, 1.25fr),
  column-gutter: 10pt,
  align: horizon,
  [
    #block(
      width: 100%,
      fill: warn-bg,
      stroke: (left: 3pt + warn-amber, rest: 0.6pt + warn-border),
      radius: 4pt,
      inset: (x: 8pt, y: 5.5pt),
    )[
      *Cách cũ theo kiểu nước dâng ngang:* \
      Mọi vùng thấp hơn mực nước đặt trước đều bị tô ngập, dẫn đến *báo ngập nhầm* cả những thung lũng kín trên núi cao dù nước sông không chảy tới được.
    ]
    #v(4.5pt)
    #block(
      width: 100%,
      fill: ok-bg,
      stroke: (left: 3pt + ok-green, rest: 0.6pt + ok-border),
      radius: 4pt,
      inset: (x: 8pt, y: 5.5pt),
    )[
      *Cách tiếp cận của FVM 3D:* \
      Chỉ minh họa ngập khi *nước tràn liên thông từ lòng sông tới được* và dựa vào chỉ số *độ cao so với mặt sông gần nhất HAND*. Nhờ đó cắt bỏ ngập ảo trên đồi núi.
    ]
  ],
  [
    #block(
      width: 100%,
      stroke: 0.7pt + rgb("#CBD5E1"),
      radius: 5pt,
      clip: true,
    )[
      #image("assets/problem_bathtub_vs_hand.png", width: 100%)
    ]
    #v(2pt)
    #align(center)[
      #text(size: 7.8pt, style: "italic", fill: rgb("#475569"))[
        Minh họa mặt cắt từ núi xuống biển: phần trên là cách cũ tô ngập nhầm thung lũng kín; phần dưới là cách mới chỉ tính vùng nước sông chảy tới được.
      ]
    ]
  ],
)

// ── 3. SẢN PHẨM THỰC TẾ & TÍNH NĂNG CHÍNH ───────────────────────────────────
#sec-title("3", "Sản phẩm nguyên mẫu & Các tính năng chính")

#grid(
  columns: (1.42fr, 1.42fr, 0.56fr, 0.72fr),
  column-gutter: 7pt,
  align: top,
  [
    #block(width: 100%, height: 3.35cm, stroke: 0.7pt + rgb("#93C5FD"), radius: 4pt, clip: true)[
      #image("assets/ui_map3d_nhatrang.jpg", width: 100%, height: 100%, fit: "cover")
    ]
    #v(2pt)
    #align(center)[#text(size: 7.9pt, weight: "bold", fill: navy)[(a) Bản đồ nổi 3D núi – sông – hồ]]
  ],
  [
    #block(width: 100%, height: 3.35cm, stroke: 0.7pt + rgb("#93C5FD"), radius: 4pt, clip: true)[
      #image("assets/ui_historical_flood_replay.jpg", width: 100%, height: 100%, fit: "cover")
    ]
    #v(2pt)
    #align(center)[#text(size: 7.9pt, weight: "bold", fill: navy)[(b) Tái hiện ngập 3D theo từng giờ]]
  ],
  [
    #align(center)[
      #block(height: 3.35cm, stroke: 0.7pt + rgb("#93C5FD"), radius: 4pt, clip: true)[
        #image("assets/ui_mobile_nhatrang_flood.jpg", height: 100%, fit: "contain")
      ]
    ]
    #v(2pt)
    #align(center)[#text(size: 7.9pt, weight: "bold", fill: navy)[(c) Bản di động]]
  ],
  [
    #block(
      width: 100%,
      height: 3.35cm,
      fill: accent-bg,
      stroke: 1pt + deep-blue,
      radius: 5pt,
      inset: 4pt,
    )[
      #align(center + horizon)[
        #image("assets/qr_demo.png", width: 1.9cm)
        #v(2.5pt)
        #text(size: 7.6pt, weight: "bold", fill: navy)[Quét để mở thử] \
        #link("https://fvm-nu.vercel.app/")[
          #text(size: 7.2pt, weight: "bold", fill: deep-blue)[fvm-nu.vercel.app]
        ]
      ]
    ]
    #v(2pt)
    #align(center)[#text(size: 7.9pt, weight: "bold", fill: navy)[(d) Mở trực tiếp]]
  ],
)

#v(0.24em)

#grid(
  columns: (1fr, 1fr, 1fr),
  column-gutter: 8pt,
  block(width: 100%, fill: soft-bg, stroke: 0.6pt + rgb("#CBD5E1"), radius: 4pt, inset: 5.5pt)[
    *1. Xoay & phóng to địa hình 3D:* \
    Quan sát rõ núi, đồng bằng, vịnh biển và mạng sông của #m.study_area.admin_units đơn vị hành chính; bấm vào điểm bất kỳ để tra độ cao trên lưới #m.dem_grid.resolution_m_vi m.
  ],
  block(width: 100%, fill: soft-bg, stroke: 0.6pt + rgb("#CBD5E1"), radius: 4pt, inset: 5.5pt)[
    *2. Theo dõi mưa, sông & hồ chứa:* \
    Cập nhật mưa Open-Meteo trực tuyến, theo dõi 9 trạm sông mô phỏng giả lập, 13 trạm mưa, 10 hồ và chạy kịch bản 6 giờ nhưng chưa kiểm định bằng số đo thực tế.
  ],
  block(width: 100%, fill: soft-bg, stroke: 0.6pt + rgb("#CBD5E1"), radius: 4pt, inset: 5.5pt)[
    *3. Tua lại 3 trận lũ lịch sử:* \
    Xem lại diễn biến 72 giờ của lũ 2017, 2018, 2025; phân tách màu vùng *nước sông tràn* và vùng *mưa đọng trũng kín*.
  ],
)

// ── 4. KẾT QUẢ KIỂM TRA & LƯU Ý SỬ DỤNG ─────────────────────────────────────
#sec-title("4", "Kết quả kiểm định trung thực & Lưu ý sử dụng")

#grid(
  columns: (1.14fr, 1fr),
  column-gutter: 9pt,
  block(
    width: 100%,
    height: 4.35cm,
    fill: ok-bg,
    stroke: 0.7pt + ok-border,
    radius: 5pt,
    inset: (x: 8pt, y: 6.5pt),
  )[
    *Những kết quả định lượng đã kiểm chứng:*
    - *Địa hình nhẹ, sát ở đồng bằng:* Tệp địa hình web chỉ nặng #m.dem_grid.file_mb_vi MB; sai số hạ mẫu đồng bằng thấp đạt *#m.dem_grid.lowland_mae_vi m* so với FABDEM 30 m, giảm #m.dem_grid.improvement_range_pct_vi so với lưới cũ. Chrome đạt #vi(bp.overview_rotate_pan.after_avgFps) FPS toàn cảnh và #vi(bp.historical_flood_replay_damrey.after_avgFps) FPS tái hiện lũ.
    - *Đối chiếu bão Damrey năm 2017:* Trên toàn tỉnh, các cách tự động chỉ đạt IoU ≤ #m.sar_iou.global_bathtub_max_iou_vi%. #m.standardization.h2_conclusion
  ],
  block(
    width: 100%,
    height: 4.35cm,
    fill: warn-bg,
    stroke: 0.7pt + warn-border,
    radius: 5pt,
    inset: (x: 8pt, y: 6.5pt),
  )[
    *Minh bạch hạn chế & Lưu ý khi sử dụng:*
    - *Công bố thẳng kết quả chưa đạt:* Ở vùng Nam, mô hình Rừng ngẫu nhiên đạt F1 = #vi(m.ml.rf_f1), còn dự báo 1D có NSE âm từ +24 giờ nên đã tắt. Hiện #m.monitoring_network.outliers_gt_15m/32 điểm gắn cờ *vị trí tham khảo* và chưa đo điện thoại thật hay khảo sát SUS học sinh.
    - *Phạm vi sử dụng:* Đây là *công cụ học tập và minh họa kịch bản tham khảo*, *không thay thế* bản tin hay lệnh sơ tán của cơ quan Khí tượng Thủy văn.
  ],
)
