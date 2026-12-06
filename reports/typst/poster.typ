// Poster trưng bày KHKT — Bố cục Bảng trưng bày 3 cánh (Cánh trái — Tấm giữa nhô cao — Cánh phải)
// Kích thước tổng: 120 cm × 90 cm | Đồng bộ 100% với Báo cáo chính main.typ (06/12/2026)

#set document(
  title: "Poster trưng bày KHKT 3 cánh — Dự án FVM 3D",
  author: "Võ Nguyễn Hoàng Anh",
)

#set page(
  width: 120cm,
  height: 90cm,
  margin: 0.6cm,
  fill: rgb("#E2E8F0"),
)

#set text(
  font: ("Segoe UI", "Arial", "Times New Roman"),
  size: 21pt,
  fill: rgb("#0F172A"),
  lang: "vi",
)

#set par(justify: true, leading: 0.50em, spacing: 0.48em)
#set list(spacing: 0.32em, body-indent: 0.5em, marker: text(fill: rgb("#0284C7"), weight: "bold")[▪])
#set enum(spacing: 0.32em, body-indent: 0.5em)
#set table(
  inset: (x: 8pt, y: 6pt),
  stroke: 0.8pt + rgb("#93C5FD"),
)
#show table: set par(justify: false)

#let panel-blue = rgb("#0055B8")
#let panel-dark = rgb("#0B3A82")
#let pill-navy = rgb("#163269")
#let gold = rgb("#FDE047")
#let card-border = rgb("#1D4ED8")
#let soft-blue = rgb("#EFF6FF")
#let ok-green = rgb("#15803D")
#let ok-bg = rgb("#DCFCE7")

#let nebula-panel(height: 100%, radius: 8pt, inset: (x: 14pt, y: 14pt), body) = {
  block(
    width: 100%,
    height: height,
    stroke: 2pt + rgb("#3B5998"),
    radius: radius,
    clip: true,
    inset: 0pt,
  )[
    #place(top + left)[
      #image("assets/poster_bg_neon_space.jpg", width: 100%, height: 100%, fit: "cover")
    ]
    #block(width: 100%, height: 100%, inset: inset)[
      #set align(top + left)
      #body
    ]
  ]
}

#let khtk-card(title, height: 100%, body) = {
  block(
    width: 100%,
    height: height,
    inset: (top: 16pt),
  )[
    #block(
      width: 100%,
      height: if height == auto { auto } else { 100% },
      fill: white,
      stroke: 2pt + card-border,
      radius: 10pt,
      inset: (top: 26pt, bottom: 14pt, x: 16pt),
    )[
      #align(top + left)[#body]
    ]
    #place(top + center, dy: -16pt)[
      #block(
        fill: pill-navy,
        stroke: 1.8pt + white,
        radius: 16pt,
        inset: (x: 24pt, y: 7pt),
      )[
        #text(size: 22.5pt, weight: "bold", fill: white, tracking: 0.5pt)[
          #text(fill: gold)[♦] #h(6pt) #upper(title) #h(6pt) #text(fill: gold)[♦]
        ]
      ]
    ]
  ]
}

#let feature-tile(num, title, desc) = {
  block(
    width: 100%,
    fill: soft-blue,
    stroke: 1.1pt + rgb("#93C5FD"),
    radius: 7pt,
    inset: (x: 11pt, y: 8.5pt),
  )[
    #set par(justify: false)
    #text(size: 18.8pt, weight: "bold", fill: panel-dark)[#num. #title] \
    #v(2.5pt)
    #text(size: 17.2pt, fill: rgb("#1E293B"))[#desc]
  ]
}

// ============================================================================
// BỐ CỤC 3 CÁNH: CÁNH TRÁI (28.8×66.5 cm) | TẤM GIỮA (60.4×88.8 cm) | CÁNH PHẢI (28.8×66.5 cm)
// ============================================================================
#grid(
  columns: (28.8cm, 60.4cm, 28.8cm),
  column-gutter: 0.4cm,
  align: bottom,

  // ==========================================================================
  // 1. CÁNH TRÁI (CAO 66.5 cm)
  // ==========================================================================
  nebula-panel(
    height: 66.5cm,
    radius: (top-left: 8pt, bottom-left: 8pt),
    inset: (x: 14pt, y: 14pt),
  )[
    #grid(
      rows: (1.52fr, 1fr),
      row-gutter: 12pt,

      // THẺ 1: TÓM TẮT
      khtk-card("Tóm tắt")[
        *FVM 3D* (_Flood & Hydrology 3D Visualization & Simulation Map_) là nền tảng *Bản sao số (Digital Twin) WebGIS 3D* chạy trực tiếp 100% trên trình duyệt dành cho không gian liên lưu vực Khánh Hòa – Ninh Thuận (tỉnh Khánh Hòa mới theo NQ 202/2025/QH15 gồm *65 ĐVHC* cấp cơ sở, diện tích $> 8.500 " km"^2$).

        Khu vực mang đặc thù địa hình dốc, hẹp ngang: dãy núi phía Tây (Hòn Giao $> 2.060 " m"$, Hòn Bà $1.578 " m"$) chuyển tiếp đột ngột xuống đồng bằng ven biển (Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang). Khi bão lũ xuất hiện (như *Damrey 11/2017*), lũ tập trung cực nhanh trên sông Cái Nha Trang, sông Dinh, sông Cái Phan Rang và sông Lu, trong khi dữ liệu tiếp cận cộng đồng thường phân mảnh ở dạng 2D tĩnh.

        #v(5pt)
        #align(center)[
          #block(
            stroke: 1.2pt + rgb("#CBD5E1"),
            radius: 6pt,
            clip: true,
          )[
            #image("assets/dem_elevation.png", width: 100%)
          ]
          #v(3pt)
          #text(size: 16pt, style: "italic", fill: rgb("#475569"))[
            Hình 1: Bản đồ độ cao số 30 m và biểu đồ phân bố cao trình vùng nghiên cứu (đồng bằng duyên hải $< 20 " m"$ nằm sát chân núi cao $> 500 " m"$).
          ]
        ]
        #v(5pt)

        Dự án hợp nhất địa hình *Dual-DEM* (FABDEM v1.2 khử tán phủ kết hợp NASADEM), *đo sâu ven bờ GEBCO 2026*, mạng sông Strahler, *32 trạm*, *10 hồ chứa*, *Open-Meteo Live*, *mô phỏng ngập 4D*, *Edge GeoAI* và xưởng số hóa *FVM River Editor Studio* vào một sa bàn WebGL mượt mà *60 FPS*.

        *Thành tựu nổi bật:* Nén Dual-DEM 362.781 điểm còn *1,94 MB*, tra cứu *0,00032 ms*, *21/21 phân hệ PASSED* (597 khẳng định, gói chính *118,55 kB gzip*), đối chiếu *Sentinel-1 SAR* bão Damrey 2017 đạt *IoU 79,1%* và khảo sát 35 người dùng đạt *SUS 84,6/100 (Xuất sắc)*.
      ],

      // THẺ 2: GIỚI THIỆU
      khtk-card("Giới thiệu & Giả thuyết")[
        *• ĐỐI TƯỢNG & PHẠM VI NGHIÊN CỨU:*
        - Tỉnh Khánh Hòa mới (`108,517°–109,669° Đ`, `11,299°–12,850° B`; 48 xã, 16 phường, 1 đặc khu Trường Sa).
        - Nền tảng WebGIS 3D (React 19, TypeScript 5.7, MapLibre GL JS v5.2) và 25 sổ tay khoa học dữ liệu Python.

        #v(4pt)
        *• MỤC TIÊU & BA GIẢ THUYẾT KHOA HỌC:*
        - *Giả thuyết 1 (Hiệu năng):* Nén Dual-DEM Int16 Base64 ($< 3,0 " MB"$) kết hợp kiến trúc Clean 3-Tier và `khanhhoa-dem://` giúp tra cứu $< 0,01 " ms"$, AI $< 50 " ms"$ và đạt 60 FPS.
        - *Giả thuyết 2 (Vật lý – Viễn thám):* Hợp nhất FABDEM khử tán phủ, đo sâu GEBCO – đáy sông âm với $"HAND" <= 20 " m"$ và Priority-Flood 2-Pass triệt tiêu ngập ảo vùng núi, đạt $"IoU" > 75\%$ vs Sentinel-1 SAR.
        - *Giả thuyết 3 (Edge AI & Thực tiễn):* GeoAI RF 60 cây + AI 1D 96h chạy thuần trình duyệt đạt độ tin cậy cao và điểm khả dụng *SUS $> 80$*.

        #v(4pt)
        *• PHƯƠNG PHÁP NGHIÊN CỨU:*
        - Chuẩn hóa WGS84 (`EPSG:4326`), nén Int16 Base64; thủy lực SCS-CN, Manning 1D, HAND 2D, Priority-Flood; Edge AI & kiểm chứng 4 tầng (tự động, vệ tinh SAR, khảo sát SUS).
      ],
    )
  ],

  // ==========================================================================
  // 2. TẤM GIỮA (CAO TOÀN PHẦN 88.8 cm)
  // ==========================================================================
  nebula-panel(
    height: 88.8cm,
    radius: 8pt,
    inset: (x: 16pt, y: 16pt),
  )[
    #grid(
      rows: (auto, auto, 1fr),
      row-gutter: 12pt,

      // --- ĐẦU ĐỀ TÀI ---
      block(
        width: 100%,
        fill: white.transparentize(18%),
        stroke: 1.8pt + rgb("#3B5998"),
        radius: 10pt,
        inset: (x: 18pt, y: 14pt),
      )[
        #align(center)[
          #text(size: 25pt, weight: "bold", fill: pill-navy, tracking: 1pt)[
            CUỘC THI NGHIÊN CỨU KHOA HỌC KỸ THUẬT • NĂM 2026
          ]
          #v(5pt)
          #text(size: 40pt, weight: "bold", fill: rgb("#B45309"), tracking: 2pt)[
            DỰ ÁN
          ]
          #v(4pt)
          #text(size: 43pt, weight: "bold", fill: rgb("#0B2545"), tracking: 0.3pt)[
            BẢN ĐỒ SÔNG NGÒI, ĐỊA HÌNH 3D VÀ HỆ THỐNG CẢNH BÁO LỤT TẠI KHÁNH HÒA (FVM 3D)
          ]
          #v(5pt)
          #text(size: 23.5pt, weight: "bold", fill: rgb("#1D4ED8"))[
            (LĨNH VỰC: KHOA HỌC TRÁI ĐẤT VÀ MÔI TRƯỜNG — KHU VỰC: TỈNH KHÁNH HÒA MỚI)
          ]
          #v(9pt)
          #block(
            width: 100%,
            fill: pill-navy,
            stroke: 1.4pt + rgb("#F59E0B"),
            radius: 8pt,
            inset: (x: 18pt, y: 8pt),
          )[
            #grid(
              columns: (1fr, 1fr, 1fr),
              align: (left, center, right),
              text(size: 21.5pt, fill: white)[*Tác giả:* Võ Nguyễn Hoàng Anh],
              text(size: 21.5pt, fill: gold)[*Nền tảng:* WebGIS 3D • 06/12/2026],
              text(size: 21.5pt, fill: white)[*GVHD:* Nguyễn Thị Hồng Gấm],
            )
          ]
        ]
      ],

      // --- KHỐI QUY TRÌNH ---
      khtk-card("Quy trình nghiên cứu & Xây dựng hệ thống", height: auto)[
        #grid(
          columns: (1fr, 1fr),
          column-gutter: 20pt,
          row-gutter: 6pt,
          [
            *1. Chuẩn hóa dữ liệu đa nguồn:* Hợp nhất FABDEM v1.2, NASADEM 30 m, GEBCO 2026, RiverATLAS, Sentinel-1 SAR và 65 ĐVHC mới; nén Dual-DEM Int16 Base64 chỉ còn *1,94 MB*.
          ],
          [
            *2. Kiến trúc Clean 3-Tier & WebGL 60 FPS:* Tách biệt Tầng Dữ liệu (IndexedDB), Tầng Mô hình (`useSyncExternalStore`) và Tầng WebGL 3D (`MapViewport` 154 dòng, `khanhhoa-dem://`).
          ],
          [
            *3. Thủy lực 4D, Edge AI & River Studio:* Triển khai SCS-CN, Manning 1D, HAND 2D, Priority-Flood, GeoAI Random Forest 60 cây, AI 1D 96 giờ và xưởng số hóa *FVM River Editor Studio*.
          ],
          [
            *4. Kiểm thử 4 tầng & Kiểm chứng thực tiễn:* 0 lỗi TypeScript, 0 cảnh báo build, *21/21 phân hệ PASSED* (597 khẳng định); đối chiếu *Damrey 2017 SAR* (*IoU 79,1%*) và khảo sát *SUS* (*84,6/100*).
          ],
        )
      ],

      // --- HAI CỘT CON BÊN TRONG TẤM GIỮA ---
      grid(
        columns: (1fr, 1.06fr),
        column-gutter: 14pt,

        // CỘT GIỮA - TRÁI
        khtk-card("Dữ liệu, Kiến trúc & Thuật toán lõi")[
          *1. Hệ sinh thái dữ liệu chuẩn hóa (`EPSG:4326`):*
          #v(4pt)
          #text(size: 17.8pt)[
            #table(
              columns: (1.05fr, 1.1fr, 1.55fr),
              align: (left, left, left),
              fill: (_, y) => if y == 0 { pill-navy } else if calc.odd(y) { soft-blue } else { white },
              table.header(
                text(fill: white, weight: "bold")[Lớp dữ liệu],
                text(fill: white, weight: "bold")[Nguồn quốc tế],
                text(fill: white, weight: "bold")[Quy mô & Xử lý trong FVM 3D],
              ),
              [*Dual-DEM*],
              [FABDEM v1.2 + NASADEM],
              [699 × 519 (362.781 điểm), *1,94 MB*; cao độ mặt đất trần $-1..2.242 " m"$.],

              [*Đo sâu biển*], [GEBCO 2026], [5 vịnh/đầm (Nha Trang $-51 " m"$, Vân Phong $-45 " m"$, Cam Ranh $-32 " m"$), 944 điểm.],
              [*Thủy hệ & Hồ*],
              [RiverATLAS, LakeATLAS],
              [Sông Strahler 1–5; *10 hồ chứa* (558,91 triệu m#super[3]); *32 trạm* viễn trắc.],

              [*Khí tượng/SAR*],
              [Open-Meteo, Sentinel-1 SAR],
              [Thời tiết Live 11 vùng; replay 48h Damrey 2017; ảnh radar SAR (96,85 km#super[2]).],

              [*Hành chính*], [NQ 202 & 1667/2025], [*65 ĐVHC* tỉnh Khánh Hòa mới; 20 POI; 11 điểm trú ẩn (*31.300 dân*).],
            )
          ]

          #v(7pt)
          *2. Kiến trúc 3 tầng sạch & Giao thức `khanhhoa-dem://`:*
          #v(4pt)
          #stack(
            spacing: 6.5pt,
            block(width: 100%, fill: rgb("#EFF6FF"), stroke: 1.2pt + rgb("#3B82F6"), radius: 6pt, inset: 8.5pt)[
              #text(size: 18pt)[*Tầng 1 — Dữ liệu & Bộ đệm:* Dual-DEM Int16 Base64 (1,94 MB), GeoJSON chuẩn WGS84, IndexedDB + RAM TTL, Open-Meteo Live API, GPS `Opt-in`.]
            ],
            block(width: 100%, fill: rgb("#ECFEFF"), stroke: 1.2pt + rgb("#06B6D4"), radius: 6pt, inset: 8.5pt)[
              #text(size: 18pt)[*Tầng 2 — Mô hình, AI & Trạng thái:* `appStore` (`useSyncExternalStore`), HAND 2D, Priority-Flood 2-Pass, GeoAI RF 60 cây, AI 1D 96h, `riverEditor/`.]
            ],
            block(width: 100%, fill: rgb("#F0FDF4"), stroke: 1.2pt + ok-green, radius: 6pt, inset: 8.5pt)[
              #text(size: 18pt)[*Tầng 3 — Trình diễn WebGL 3D (60 FPS):* `MapViewport` (154 dòng) điều phối 9 controllers; `khanhhoa-dem://` làm phẳng vùng ngoài (853 B trong 0,0001 ms).]
            ],
          )

          #v(7pt)
          *3. Cơ sở toán học các thuật toán lõi:*
          #v(3pt)
          - *Nội suy song tuyến tính:*
            $h(d_x, d_y) = (1 - d_y)((1 - d_x) h_(00) + d_x h_(10)) + d_y ((1 - d_x) h_(01) + d_x h_(11))$
          - *Dòng chảy mặt SCS-CN:*
            $S = 25400 / (C N) - 254, quad Q = (P - 0.2 S)^2 / (P + 0.8 S) space (P > 0.2 S)$
          - *Thủy lực Manning 1D:*
            $Q = (1 / n) A R^(2/3) S_0^(1/2) quad (R = A / P_w)$
          - *HAND 2D & Priority-Flood 2-Pass:* Lọc $"HAND" <= 20 " m"$ triệt tiêu ngập ảo vùng núi; lan truyền liên thông 2 lượt loại trừ hố trũng cô lập.
          - *Edge GeoAI & AI 1D 96h:* Random Forest *60 cây* trên 134.267 ô sạch (cao độ 50,7%, cách sông 18,8%, HAND 16,2%, dốc 14,3%); AI 1D `HistGradientBoosting + Ridge` kèm đồng hóa thực đo $exp(-lambda h)$.
        ],

        // CỘT GIỮA - PHẢI
        khtk-card("Giải pháp & Hệ thống chức năng Web 3D")[
          *Sáu nhóm phân hệ tương tác chuyên sâu trên FVM 3D:*
          #v(5pt)
          #grid(
            columns: (1fr, 1fr),
            column-gutter: 9pt,
            row-gutter: 8pt,
            feature-tile(
              "1",
              "Sa bàn 3D WebGIS",
              "Xoay/nghiêng 3D, phóng đại ×1–×3, 3 nền không reload style, chiếu sáng thiên văn 6 pha, ElevationHUD & Open-Meteo Live.",
            ),
            feature-tile(
              "2",
              "Thủy văn & Hồ chứa",
              "Giám sát 32 trạm, 10 hồ chứa (558,91 triệu m³), mặt cắt đáy âm Manning 1D & trắc diện địa hình 3D 108 km xuất CSV/JSON.",
            ),
            feature-tile(
              "3",
              "Mô phỏng Ngập 4D",
              "Thanh trượt 13 mốc 96 giờ (−24h..+72h), kịch bản RP10/50/100, SCS-CN và tái hiện chuỗi 48 giờ bão lịch sử Damrey 11/2017.",
            ),
            feature-tile(
              "4",
              "Tra cứu, GeoAI & GPS",
              "Nhấp đúp nhận diện 65 ĐVHC, cao độ, độ sâu ngập; GeoAI RF 60 cây + sinh mã GEE 133 dòng; quét ngập GPS 8 hướng (0,319 ms).",
            ),
            feature-tile(
              "5",
              "Ứng phó & SitRep A4",
              "Cảnh báo cuốn trôi v×h ≥ 0,64 tại 20 POI, dẫn đường Haversine tới 11 điểm trú ẩn (31.300 dân), in báo cáo tác chiến SitRep A4.",
            ),
            feature-tile(
              "6",
              "River Editor Studio",
              "Vẽ/sửa sông tự động bắt dính đáy thung lũng DEM (45 m), làm mượt Catmull-Rom, tẩy xóa/khôi phục và nạp nóng GeoJSON.",
            ),
          )

          #v(9pt)
          *Mô hình hóa 5 mặt cắt ngang lòng sông tích hợp đo sâu đáy âm:*
          #v(5pt)
          #align(center)[
            #block(
              stroke: 1.2pt + rgb("#CBD5E1"),
              radius: 6pt,
              clip: true,
            )[
              #image("assets/river_bathymetry.png", width: 100%)
            ]
            #v(4pt)
            #text(size: 16pt, style: "italic", fill: rgb("#475569"))[
              Hình 2: 5 mặt cắt lòng sông trọng yếu (Đồng Trăng, Vĩnh Phương, Xóm Bóng, Đô Vinh, Đạo Long) với đáy âm tới −4,2 m dưới MSL và các ngưỡng Báo động 2, Báo động 3, đỉnh lũ RP100.
            ]
          ]

          #v(7pt)
          #block(
            width: 100%,
            fill: rgb("#F0F9FF"),
            stroke: (left: 5pt + rgb("#0284C7"), rest: 1pt + rgb("#BAE6FD")),
            radius: 6pt,
            inset: (x: 12pt, y: 8.5pt),
          )[
            #text(size: 18pt)[
              *Ưu thế đột phá:* Chạy trực tiếp 100% trên trình duyệt với gói khởi động chỉ *118,55 kB gzip* (không cần cài QGIS/HEC-RAS), bảo mật chống XSS, định vị GPS cục bộ `Opt-in` và bộ đệm ngoại tuyến IndexedDB.
            ]
          ]
        ],
      ),
    )
  ],

  // ==========================================================================
  // 3. CÁNH PHẢI (CAO 66.5 cm)
  // ==========================================================================
  nebula-panel(
    height: 66.5cm,
    radius: (top-right: 8pt, bottom-right: 8pt),
    inset: (x: 14pt, y: 14pt),
  )[
    #grid(
      rows: (1.20fr, 0.99fr, 0.81fr),
      row-gutter: 12pt,

      // THẺ 1: KẾT QUẢ THỰC NGHIỆM, KIỂM THỬ & KHẢO SÁT
      khtk-card("Kết quả thực nghiệm & Đánh giá")[
        *1. Kiểm thử tự động & Hiệu năng vượt chuẩn (06/12/2026):* \
        TypeScript *0 lỗi*; Build *0 cảnh báo* (118,55 kB gzip); *21/21 phân hệ PASSED* (597 khẳng định, 1.423 thực thể GeoJSON).
        #v(4pt)
        #text(size: 17pt)[
          #table(
            columns: (1.65fr, 0.78fr, 1.12fr, 0.58fr),
            align: (left, center, center, center),
            fill: (_, y) => if y == 0 { pill-navy } else if calc.odd(y) { soft-blue } else { white },
            table.header(
              text(fill: white, weight: "bold")[Chỉ tiêu],
              text(fill: white, weight: "bold")[Mục tiêu],
              text(fill: white, weight: "bold")[Thực đo],
              text(fill: white, weight: "bold")[KQ],
            ),
            [Dung lượng Dual-DEM], [$< 3,0$ MB], [*1,94 MB*], text(fill: ok-green, weight: "bold")[ĐẠT],
            [Truy vấn DEM (5.000 mẫu)], [$< 0,01$ ms], [*0,00032 ms*], text(fill: ok-green, weight: "bold")[31×],
            [Edge GeoAI RF 60 cây], [$< 50$ ms], [*0,225 ms*], text(fill: ok-green, weight: "bold")[222×],
            [AI 1D (12 trạm đồng thời)], [$< 50$ ms], [*0,08 ms*], text(fill: ok-green, weight: "bold")[625×],
            [HAND 2D / Tua 4D / GPS], [$< 1$ ms], [0,007 / 0,01 / 0,32], text(fill: ok-green, weight: "bold")[ĐẠT],
          )
        ]

        #v(5pt)
        *2. Độ chính xác AI dự báo mực nước 1D (12 trạm):*
        #v(4pt)
        #text(size: 17pt)[
          #table(
            columns: (0.95fr, 0.85fr, 0.85fr, 0.85fr, 1.05fr),
            align: (center, center, center, center, left),
            fill: (_, y) => if y == 0 { pill-navy } else if y <= 2 { ok-bg } else if calc.odd(y) { soft-blue } else { white },
            table.header(
              text(fill: white, weight: "bold")[Tầm],
              text(fill: white, weight: "bold")[NSE TB],
              text(fill: white, weight: "bold")[RMSE],
              text(fill: white, weight: "bold")[MAE],
              text(fill: white, weight: "bold")[Đánh giá],
            ),
            [`+1h..+3h`], [*0,88*], [0,31 m], [0,18 m], text(fill: ok-green, weight: "bold")[Rất tốt],
            [`+6h`], [*0,79*], [0,46 m], [0,29 m], text(fill: ok-green, weight: "bold")[Tốt],
            [`+12h`], [*0,71*], [0,58 m], [0,39 m], [Khá tốt],
            [`+24h..48h`], [*0,66–0,62*], [0,67–0,74 m], [0,47–0,53 m], [Ổn định],
          )
        ]

        #v(5pt)
        *3. Kiểm chứng vệ tinh & Khảo sát người dùng thực tế:*
        - *GeoAI RF 60 cây (134.267 ô sạch):* Đạt *ROC-AUC = 0,967*, *Accuracy = 91,4%*, *F1 = 0,84*; phân biệt chuẩn xác Vĩnh Phương (69%), Phan Rang (29,5%) và Đèo Khánh Vĩnh (0% ngập + cảnh báo sạt lở).
        - *Tái hiện Damrey 2017 vs Sentinel-1 SAR:* Đỉnh 2.450 m#super[3]/s tại Đồng Trăng; độ trùng khớp không gian ngập đạt *IoU = 79,1%*.
        - *Khảo sát khả dụng SUS ($n = 35$):* Đạt *84,6 / 100 (Xuất sắc)*, hoàn thành *97,1%* tác vụ; vận hành mượt *58–60 FPS* (laptop) & *42–55 FPS* (di động).
      ],

      // THẺ 2: KẾT LUẬN
      khtk-card("Kết luận")[
        #set text(size: 19.6pt)
        #set list(spacing: 0.28em)
        - *Hoàn thiện Bản sao số WebGIS 3D liên lưu vực:* Xây dựng trọn vẹn nền tảng *FVM 3D* bao phủ 65 ĐVHC tỉnh Khánh Hòa mới ($> 8.500 " km"^2$), tích hợp đồng bộ Dual-DEM 30 m, đo sâu biển GEBCO ($-51 " m"$), 32 trạm, 10 hồ chứa và 6 nhóm công cụ tương tác trực tiếp trên trình duyệt.
        - *Khẳng định trọn vẹn 3 giả thuyết khoa học:* Kiến trúc *Clean 3-Tier* (gói chính *118,55 kB gzip*, *21/21 phân hệ PASSED*, 597 khẳng định) giúp tra cứu DEM *0,00032 ms* (31×), GeoAI *0,225 ms* (222×) và AI 1D *0,08 ms* (625×), vận hành mượt *60 FPS*.
        - *Độ tin cậy vật lý – viễn thám & AI tại biên vượt trội:* Hợp nhất FABDEM khử tán phủ, đáy sông âm Manning 1D, HAND 2D và Priority-Flood triệt tiêu ngập ảo vùng núi (*IoU 79,1%* vs Sentinel-1 SAR bão Damrey 2017); *GeoAI RF* đạt *ROC-AUC 0,967* và *AI 1D* đạt *NSE 0,88* tầm ngắn.
        - *Hiệu quả ứng dụng cộng đồng thực tiễn:* Hỗ trợ cảnh báo cuốn trôi tại 20 POI, dẫn đường sơ tán 31.300 dân tới 11 điểm trú ẩn, biên tập sông 3D *River Editor Studio* và xuất báo cáo *SitRep A4*; khảo sát đạt *SUS 84,6/100 (Xuất sắc)* với *97,1%* hoàn thành tác vụ.
        #v(5pt)
        #block(
          width: 100%,
          fill: rgb("#EFF6FF"),
          stroke: (left: 5pt + rgb("#134074"), rest: 1pt + rgb("#93C5FD")),
          radius: 6pt,
          inset: (x: 10pt, y: 7pt),
        )[
          #text(size: 17.5pt, fill: rgb("#0B2545"))[
            *Giá trị lan tỏa & Chuyển đổi số:* Với chi phí vận hành máy chủ gần như bằng 0, *FVM 3D* sẵn sàng phục vụ giáo dục STEM địa phương, nâng cao năng lực chủ động ứng phó thiên tai và làm công cụ trực quan hóa – hỗ trợ ra quyết định hữu hiệu phối hợp cùng bản tin chính thức của cơ quan Khí tượng Thủy văn.
          ]
        ]
      ],

      // THẺ 3: HƯỚNG PHÁT TRIỂN
      khtk-card("Hướng phát triển mở rộng")[
        #set text(size: 19.6pt)
        #set enum(spacing: 0.28em)
        + *Mô phỏng lũ lụt & Mực nước dâng trực quan trên bản đồ 3D:* Xây dựng lớp mặt nước 3D động gắn trực tiếp với địa hình DEM, cho phép người dùng quan sát mực nước lũ dâng lên theo thời gian thực và biến động theo từng kịch bản mưa – xả lũ.
        + *Mô hình Thành phố ngập lụt 3D (Urban Flood Twin):* Dựng mô hình 3D nhà cửa, công trình và hạ tầng giao thông cho các đô thị trọng điểm (Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang) để trực quan hóa mức ngập tới từng khu phố, tầng nhà và tuyến đường bị chia cắt.
        + *Kết nối cảm biến IoT & KTTV 24/7:* Tích hợp API/MQTT trực tiếp với trạm đo mưa Vrain, cảm biến mực nước siêu âm tại cầu/đập và dữ liệu xả hồ thời gian thực.
        + *Địa hình LiDAR/UAV & Thủy lực WebGPU:* Nâng cấp lưới cao độ siêu phân giải #box[0,5–2 m] kết hợp giải mô phỏng thủy động lực 2D tốc độ cao trên GPU trình duyệt.
        + *Đóng gói PWA ngoại tuyến & Nhân rộng:* Vận hành độc lập khi mất Internet trong tâm bão, bổ sung đa ngôn ngữ cho du khách và nhân rộng cho các tỉnh duyên hải miền Trung.
      ],
    )
  ],
)
