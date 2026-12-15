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
      FVM 3D – BẢN ĐỒ ĐỊA HÌNH 3D, SÔNG NGÒI \
      VÀ HỆ THỐNG CẢNH BÁO LŨ LỤT TẠI KHÁNH HÒA
    ]
    #v(2pt)
    #text(size: 8.9pt, fill: rgb("#E0F2FE"))[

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
#sec-title("1", "Vấn đề và tính cấp thiết?")

#grid(
  columns: (8fr, 1.02fr),
  column-gutter: 10pt,
  align: horizon,
  [
    *Đặc điểm địa hình:*


    - Núi cao, sông ngắn và dốc, đồng bằng hẹp khiến nhiều khu vực có nguy cơ lũ, ngập khi mưa lớn.

    *Hạn chế thông tin hiện có*

    - Ứng dụng thời tiết như Windy cung cấp thông tin mưa, bão nhưng chưa trực tiếp thể hiện nguy cơ ngập cụ thể tại từng khu vực.

    *Khoảng trống công nghệ*

    - Công cụ GIS chuyên ngành chưa thật sự dễ tiếp cận và thuận tiện cho người dùng phổ thông.

    *Nhu cầu thực tiễn*

    - Cần một bản đồ 3D trực tuyến giúp trực quan hóa địa hình, sông ngòi và mô phỏng các vùng có nguy cơ ngập, hỗ trợ người dân nhận diện khu vực cần chú ý.
  ],
)

// ── 2. ĐIỂM MỚI DỄ HIỂU: CÁCH TÍNH NGẬP THỰC TẾ ──────────────────────────────
#sec-title("2", "Câu Hỏi Nghiên Cứu")

#grid(
  columns: (1fr, 1fr),
  column-gutter: 10pt,
  align: top,

  block(
    width: 100%,
    fill: warn-bg,
    stroke: (left: 3pt + warn-amber, rest: 0.6pt + warn-border),
    radius: 4pt,
    inset: 8pt,
  )[
    #grid(
      columns: (1.5fr, 0.7fr),
      column-gutter: 8pt,
      align: top,
      [
        *Làm sao để xây dựng bản đồ 3D trực quan hóa sông ngòi trên nền web?*

        *1. Ngôn ngữ lập trình và thư viện*
        - MapLibre GL JS 5.2, React 19, Vite, WebGL.
        - Python và TypeScript.

        *2. Địa hình*
        - Sử dụng dữ liệu NASADEM và FABDEM.
        - Áp dụng MAE, RMSE và trung vị để giảm 2.903 xuống 1.000 điểm, tối ưu độ chính xác và FPS.

        *3. Sông ngòi*
        - Sử dụng RiverATLAS/HydroATLAS xây dựng mạng lưới sông.
        - Phân loại theo Strahler: sông chính (≥ 3), sông nhánh (< 3).
        - Tính khoảng cách đến sông và chỉ số HAND phục vụ dự báo ngập.
      ],
    )
  ],

  block(
    width: 100%,
    fill: ok-bg,
    stroke: (left: 3pt + ok-green, rest: 0.6pt + ok-border),
    radius: 4pt,
    inset: 8pt,
  )[
    #grid(
      columns: (1.5fr, 0.7fr),
      column-gutter: 8pt,
      align: top,
      [
        *Làm sao để xây dựng mô hình học máy để dự đoán ngập lụt?*

        *1. Dữ liệu đầu vào*
        - Tọa độ, cao độ, độ dốc, khoảng cách đến sông, chỉ số HAND và độ cao tương đối so với sông gần nhất.
        - Dữ liệu vệ tinh Sentinel-1A về các trận lũ lịch sử như 2017, 2018 và 2025.
        - Chia dữ liệu thành Train, Validation, Test để đánh giá khả năng dự đoán ở khu vực khác.
        - Sử dụng Precision, Recall, F1, PR-AUC để đánh giá mô hình.

        *2. Dữ liệu đầu ra*
        - Xác suất ngập lụt tại từng điểm tọa độ.
        - Phân loại khu vực theo mức độ nguy cơ ngập

      ],
    )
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
    Xem lại diễn biến 72 giờ của lũ 2017, 2018, 2025; phân tách màu vùng nước sông tràn và vùng mưa đọng trũng kín.
  ],
)

// ── 4. KẾT QUẢ KIỂM TRA & LƯU Ý SỬ DỤNG ─────────────────────────────────────
#sec-title("4", "Kết quả và Hướng phát triển")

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

    *Kết luận:*
    - Xây dựng được bản đồ 3D có khả năng hiển thị trực tuyến , tối ưu dung lượng dữ liệu và tốc độ xử lý
    - Xây dựng được mô hình học máy để dự đoán vùng ngập lụt trên địa bàn tỉnh Khánh Hòa
    - Chọn 2 mô hình thuật toán Dâng Phẳng và HAND để xác định vùng ngập lụt có mức độ chính xác cao
    - Tạo công cụ trực quan . Hỗ trợ người dùng xác định nhanh vùng ngập lụt trên địa bàn tỉnh Khánh Hòa
  ],
  block(
    width: 100%,
    height: 4.35cm,
    fill: warn-bg,
    stroke: 0.7pt + warn-border,
    radius: 5pt,
    inset: (x: 8pt, y: 6.5pt),
  )[
    *Hướng phát triển:*
    - Hoàn thiện các mô hình thuật toán, học máy có độ chính xác cao hơn
    - Cải thiện tốc độ khung hình để mượt mà trên cả điện thoại di động và máy tính
    - Mở rộng bản đồ 3D địa hình sang các khu vực lân cận
  ],
)
