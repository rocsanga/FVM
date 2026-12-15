// Poster trưng bày KHKT — Bố cục 3 cột cao đồng đều 120 cm (40 cm | 80 cm | 40 cm)
// Kích thước tổng: 160 cm × 120 cm | Đọc dữ liệu trực tiếp từ master_numbers.json
#let m = json("master_numbers.json")
#let vi(x) = str(x).replace(".", ",")
#let bp = m.browser_perf.before_after_scenarios

#set document(
  title: "Poster trưng bày KHKT 3 cột (40-80-40 × 120 cm) — Dự án FVM 3D",
  author: "Võ Nguyễn Hoàng Anh",
)

#set page(
  width: 160cm,
  height: 120cm,
  margin: 0cm,
  fill: rgb("#E2E8F0"),
)

#set text(
  font: ("Segoe UI", "Arial", "Times New Roman"),
  size: 37pt,
  fill: rgb("#0F172A"),
  lang: "vi",
)

#set par(justify: false, leading: 0.48em, spacing: 0.42em)
#set list(spacing: 0.42em, body-indent: 0.50em, marker: text(fill: rgb("#0369A1"), weight: "bold")[▪])
#set enum(spacing: 0.40em, body-indent: 0.50em)
#set table(
  inset: (x: 11pt, y: 10pt),
  align: horizon,
  stroke: 1.0pt + rgb("#93C5FD"),
)
#show table: set par(justify: false)

#let panel-blue = rgb("#0055B8")
#let panel-dark = rgb("#0B2545")
#let pill-navy = rgb("#163269")
#let accent-num = rgb("#0369A1")
#let gold = rgb("#FDE047")
#let card-border = rgb("#1D4ED8")
#let soft-blue = rgb("#EFF6FF")
#let ok-green = rgb("#15803D")
#let ok-bg = rgb("#DCFCE7")
#let warn-amber = rgb("#B45309")
#let warn-bg = rgb("#FFFBEB")
#let warn-border = rgb("#D97706")

#let stat(body) = text(fill: accent-num, weight: "bold")[#body]

#let nebula-panel(height: 100%, radius: 10pt, inset: (x: 16pt, y: 15pt), body) = {
  block(
    width: 100%,
    height: height,
    stroke: 2.2pt + rgb("#3B5998"),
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

#let khtk-card(
  title,
  height: 100%,
  fill-color: white,
  border-color: card-border,
  pill-color: pill-navy,
  inset-bottom: 14pt,
  body,
) = {
  block(
    width: 100%,
    height: height,
    inset: (top: 24pt),
  )[
    #block(
      width: 100%,
      height: if height == auto { auto } else { 100% },
      fill: fill-color,
      stroke: 2.5pt + border-color,
      radius: 12pt,
      inset: (top: 40pt, bottom: inset-bottom, x: 18pt),
    )[
      #align(top + left)[#body]
    ]
    #place(top + center, dy: -24pt)[
      #block(
        fill: pill-color,
        stroke: 2.2pt + white,
        radius: 22pt,
        inset: (x: 24pt, y: 9pt),
      )[
        #text(size: 34pt, weight: "bold", fill: white, tracking: 0.2pt)[
          #text(fill: gold)[♦] #h(5pt) #upper(title) #h(5pt) #text(fill: gold)[♦]
        ]
      ]
    ]
  ]
}

#let kpi-chip(label, val) = block(
  width: 100%,
  fill: soft-blue,
  stroke: 1.6pt + rgb("#93C5FD"),
  radius: 8pt,
  inset: (x: 8pt, y: 10pt),
)[
  #align(center)[
    #text(size: 27pt, fill: rgb("#475569"), weight: "bold")[#label] \
    #text(size: 32pt, fill: accent-num, weight: "bold")[#val]
  ]
]

#grid(
  columns: (40cm, 80cm, 40cm),
  column-gutter: 0pt,
  rows: (120cm,),

  // ==========================================================================
  // 1. CỘT TRÁI (40 cm × 120 cm) — Ý NGHĨA, BỐI CẢNH, MỤC TIÊU & VÙNG NGHIÊN CỨU
  // ==========================================================================
  block(width: 40cm, height: 120cm, inset: 0.65cm)[
    #nebula-panel(
      height: 100%,
      radius: 10pt,
      inset: (x: 16pt, y: 15pt),
    )[
      #set text(size: 38pt)
      #set par(leading: 0.48em, spacing: 0.44em)
      #grid(
        rows: (1.5fr, 1fr),
        row-gutter: 12pt,

        khtk-card("1. Đặt vấn đề tính cấp thiết")[
          #grid(
            rows: (auto, auto, 1fr, auto),
            row-gutter: 11pt,
            [*Đặc điểm địa hình:*\


              - Núi cao, sông ngắn và dốc, đồng bằng hẹp khiến nhiều khu vực có nguy cơ lũ, ngập khi mưa lớn.

              *Hạn chế thông tin hiện có*

              - Ứng dụng thời tiết như Windy cung cấp thông tin mưa, bão nhưng chưa trực tiếp thể hiện nguy cơ ngập cụ thể tại từng khu vực.

              *Khoảng trống công nghệ*

              - Công cụ GIS chuyên ngành chưa thật sự dễ tiếp cận và thuận tiện cho người dùng phổ thông.

              *Nhu cầu thực tiễn*

              - Cần một bản đồ 3D trực tuyến giúp trực quan hóa địa hình, sông ngòi và mô phỏng các vùng có nguy cơ ngập, hỗ trợ người dân nhận diện khu vực cần chú ý.
              #image("assets/study_area_map.png", width: 100%)

            ],
            grid(
              columns: (1fr, 1fr, 1fr),
              column-gutter: 8pt,
            ),
            align(center + horizon)[
              #block(width: 100%, height: 100%, stroke: 1.5pt + rgb("#CBD5E1"), radius: 8pt, clip: true, fill: white)[

              ]
            ],
            align(center)[
              #text(size: 29pt, style: "italic", fill: rgb("#475569"))[

              ]
            ],
          )
        ],

        khtk-card("2. Mục tiêu & Vùng nghiên cứu")[
          #grid(
            rows: (auto, 1fr, auto),
            row-gutter: 10pt,
            block(
              width: 100%,
              fill: soft-blue,
              stroke: 1.5pt + rgb("#BFDBFE"),
              radius: 8pt,
              inset: (x: 16pt, y: 14pt),
            )[
              #text(size: 45pt)[
                *Vấn đề nghiên cứu:* trên địa hình dốc xen đồng bằng ven biển hẹp, nếu chỉ dùng một quy tắc dâng nước đơn lẻ cho toàn tỉnh thì bản đồ dễ báo ngập nhầm ở vùng trũng ven biển và thung lũng núi không nối với sông. Cần một nền tảng web 3D gọn nhẹ, hiển thị minh bạch hai lớp địa hình, và đo khách quan đóng góp thực tế của các bộ lọc địa hình (HAND, tràn bờ liên thông) cũng như của việc khoanh vùng hạ lưu khi đối chiếu với ảnh vệ tinh.

                *Câu hỏi nghiên cứu:*
                + Làm sao để xây dựng bản đồ 3D trực quan hóa sông ngòi trên nền web?
                + Làm sao để xây dựng mô hình học máy để dự đoán ngập lụt?
                #image("/assets/image.png", width: 100%)
              ]
            ],
            align(center + horizon)[
              #block(width: 100%, height: 100%, stroke: 1.5pt + rgb("#CBD5E1"), radius: 8pt, clip: true, fill: white)[

              ]
            ],
            align(center)[
              #text(size: 29pt, style: "italic", fill: rgb("#475569"))[
                .
              ]
            ],
          )
        ],
      )
    ]
  ],

  // ==========================================================================
  // 2. CỘT GIỮA (80 cm × 120 cm) — TIÊU ĐỀ, QUY TRÌNH, KẾT QUẢ & THUẬT NGỮ
  // ==========================================================================
  block(width: 80cm, height: 120cm, inset: 0.65cm)[
    #nebula-panel(
      height: 100%,
      radius: 10pt,
      inset: (x: 18pt, y: 15pt),
    )[
      #set text(size: 36pt)
      #set par(leading: 0.46em, spacing: 0.40em)
      #grid(
        rows: (auto, auto, 0.8fr, 1fr, auto),
        row-gutter: 11pt,

        block(
          width: 100%,
          fill: white.transparentize(6%),
          stroke: 2.4pt + rgb("#3B5998"),
          radius: 12pt,
          inset: (x: 24pt, y: 16pt),
        )[
          #align(center)[
            #text(size: 33pt, weight: "bold", fill: pill-navy, tracking: 1.0pt)[
              CUỘC THI KHOA HỌC KỸ THUẬT • NĂM 2026
            ]
            #v(6pt)
            #text(size: 58pt, weight: "bold", fill: panel-dark)[
              FVM 3D — BẢN ĐỒ ĐỊA HÌNH 3D, SÔNG NGÒI\
              VÀ HỆ THỐNG CẢNH BÁO LŨ LỤT TẠI KHÁNH HÒA
            ]
            #v(6pt)
            #text(size: 32pt, weight: "bold", fill: accent-num)[
              Ứng dụng: #link("https://fvm-nu.vercel.app/")[#underline[https://fvm-nu.vercel.app/]] #h(16pt) • #h(16pt) Mã nguồn: #link("https://github.com/rocsanga/FVM")[#underline[https://github.com/rocsanga/FVM]]
            ]
            #v(10pt)
            #block(
              width: 100%,
              fill: pill-navy,
              stroke: 2pt + rgb("#F59E0B"),
              radius: 9pt,
              inset: (x: 22pt, y: 11pt),
            )[
              #grid(
                columns: (0.95fr, 1.30fr, 0.95fr),
                align: (left, center, right),
                text(size: 32pt, fill: white)[Thực hiện: *Võ Nguyễn Hoàng Anh*],
                text(size: 32pt, fill: gold)[*Lĩnh vực: Khoa học Trái đất & Môi trường*],
                text(size: 32pt, fill: white)[Hướng dẫn: *Nguyễn Thị Hồng Gấm*],
              )
            ]
          ]
        ],

        khtk-card(
          "3.Tiến Trình Nghiên Cứu",
          height: auto,
          inset-bottom: 10pt,
        )[
          #align(center)[
            #image("/assets/method_workflow_v2.png", width: 85%)
          ]
        ],

        khtk-card("4.Làm sao để xây dựng bản đồ 3D trực quan hóa sông ngòi trên nền web?")[
          #grid(
            columns: (1fr, 1fr),
            column-gutter: 16pt,
            align: top,

            // CỘT BÊN TRÁI: NỘI DUNG HIỆN TẠI
            [
              #grid(
                rows: (auto, 1fr, auto),
                row-gutter: 10pt,

                grid(
                  columns: (1.03fr, 1.01fr),
                  column-gutter: 12pt,
                  align: top,

                  [
                    #text(size: 33pt)[
                      #table(
                        columns: (1.42fr, 0.54fr, 0.74fr),
                        align: (left + horizon, center + horizon, center + horizon),
                        fill: (_, y) => if y == 0 { pill-navy } else if y == 1 { ok-bg } else if calc.odd(y) {
                          soft-blue
                        } else { white },
                        table.header(
                          text(fill: white, weight: "bold")[Phân vùng],
                          text(fill: white, weight: "bold")[Mẫu],
                          text(fill: white, weight: "bold")[MAE],
                        ),
                        [Đồng bằng], [199], [*0,28 m*],
                        [HAND ≤ 5 m], [418], [2,21 m],
                        [Dốc 2–15°], [964], [4,88 m],
                        [Núi ≥ 25°], [538], [9,86 m],
                        [Đất liền], [2.903], [5,64 m],
                      )
                    ]
                  ],

                  [
                    #text(size: 33pt)[
                      #table(
                        columns: (1.35fr, 0.62fr, 0.62fr),
                        align: (left + horizon, center + horizon, center + horizon),
                        fill: (_, y) => if y == 0 { pill-navy } else if calc.odd(y) { soft-blue } else { white },
                        table.header(
                          text(fill: white, weight: "bold")[Kịch bản],
                          text(fill: white, weight: "bold")[Trước],
                          text(fill: white, weight: "bold")[Sau],
                        ),
                        [Toàn cảnh],
                        [#vi(bp.overview_rotate_pan.before_avgFps)],
                        [*#vi(bp.overview_rotate_pan.after_avgFps)*],

                        [Nha Trang],
                        [#vi(bp.nha_trang_zoom_rotate_pan.before_avgFps)],
                        [*#vi(bp.nha_trang_zoom_rotate_pan.after_avgFps)*],

                        [Tái hiện lũ],
                        [#vi(bp.historical_flood_replay_damrey.before_avgFps)],
                        [*#vi(bp.historical_flood_replay_damrey.after_avgFps)*],

                        [Di động (giả lập 4×)],
                        [#vi(bp.mobile_390x844_4x_cpu_touch.before_avgFps)],
                        [*#vi(bp.mobile_390x844_4x_cpu_touch.after_avgFps)*],
                      )
                    ]
                  ],
                ),

                align(center + horizon)[
                  #block(
                    width: 100%,
                    height: 100%,
                    stroke: 1.5pt + rgb("#93C5FD"),
                    radius: 7pt,
                    clip: true,
                    fill: white,
                  )[
                    #image("assets/dem_elevation.png", width: 100%, height: 100%, fit: "contain")
                  ]
                ],
              )
            ],

            // CỘT BÊN PHẢI: BOX TRỐNG ĐỂ BỔ SUNG NỘI DUNG
            [
              #block(
                width: 100%,
                height: 100%,
                fill: white,
                stroke: 1.5pt + rgb("#93C5FD"),
                radius: 8pt,
                inset: 14pt,
              )[

                *1.Ngôn ngữ lập trình và thư viện*
                - Dùng MapLibre GL JS 5.2 và React 19 , Vite, WebGL.
                - Python và TypeScript
                *2.Địa hình:*
                - Lấy dữ liệu từ NASADEM và FABDEM của các điểm ngẫu nhiên , cho thấy độ cao địa hình có sai số lớn đến vị trí của các trạm bị sai số đến vài mét
                - Cách giải quyết : dùng công thức MAE , RMSE , tính trung vị để làm giảm số điểm (giảm số điểm từ 2.903 xuống còn 1000) nhưng vẫn giữ nguyên dữ liệu địa hình giúp bản đồ ít sai số kèm thêm tăng tốc độ khung hình (FPS)
                *3. Sông ngòi*
                - Sử dụng dữ liệu mạng lưới sông từ RiverATLAS/HydroATLAS, xử lý thành dữ liệu không gian để hiển thị trên bản đồ.
                - Phân loại sông theo cấp Strahler: sông chính (≥ 3), sông nhánh (< 3); tải dữ liệu theo mức thu phóng để tối ưu hiệu năng.
                - Ứng dụng mạng lưới sông trong phân tích thủy văn và AI, tính khoảng cách đến sông gần nhất và chỉ số HAND làm đặc trưng dự báo nguy cơ ngập.

              ]
            ],
          )
        ],

        khtk-card("5.Làm sao để xây dựng mô hình học máy để dự đoán ngập lụt?")[
          // Hai hình nằm cạnh nhau
          #grid(
            columns: (1fr, 1fr),
            column-gutter: 18pt,
            align: horizon,

            block(
              width: 100%,
              stroke: 1.6pt + rgb("#93C5FD"),
              radius: 8pt,
              clip: true,
              fill: white,
            )[
              #image("assets/sar_overlay_validation.png", width: 100%, fit: "contain")
            ],

            block(
              width: 100%,
              stroke: 1.6pt + rgb("#93C5FD"),
              radius: 8pt,
              clip: true,
              fill: white,
            )[
              #image("assets/iou_comparison_chart.png", width: 100%, fit: "contain")
            ],
          )

          // Văn bản nằm bên dưới, chiếm toàn bộ chiều rộng
          #block(
            width: 100%,
            fill: soft-blue,
            stroke: (left: 6pt + panel-blue, rest: 1.4pt + rgb("#BFDBFE")),
            radius: 8pt,
            inset: (x: 18pt, y: 14pt),
          )[
            #text(size: 36pt)[

              + *Dữ liệu đầu vào:*
                - tọa độ , cao độ, độ dốc, khoảng cách từ điểm đó đến sông và chỉ số HAND , độ cao tương đối so với sông gần nhất.
                - Nhận dữ liệu từ vệ tinh Sentinel-1A về những trận lũ lịch sử ví dụ : bão 2017 , 2018 và 2025 .
                - Kiểm tra dữ liệu và chia dữ liệu thành từng phần :
                Train , Validation , Test nhằm kiểm tra xem mô hình học ở một khu vực có hoạt động ở khu vực khác hay không
                - Dùng các chỉ số về độ chính xác của mô hình: Precision, Recall , F1,PR-AUC.
              + *Dữ liệu đầu ra:*
                xác suất ngập lụt của điểm tại tọa độ .

                - Lựa chọn BATHTUB làm mô hình chính để mô phỏng phạm vi ngập lụt, tiếp tục duy trì HAND làm mô hình đối chứng nhằm đánh giá và kiểm chứng kết quả.
            ]
          ]
        ],

        block(
          width: 100%,
          fill: white,
          stroke: 2.2pt + card-border,
          radius: 10pt,
          inset: (x: 16pt, y: 12pt),
        )[
          #grid(
            columns: (auto, 1fr),
            column-gutter: 16pt,
            align: horizon,
            block(
              fill: pill-navy,
              radius: 8pt,
              inset: (x: 18pt, y: 14pt),
            )[
              #align(center)[
                #text(size: 30pt, weight: "bold", fill: gold)[THUẬT NGỮ]\
                #text(size: 28pt, weight: "bold", fill: white)[CỐT LÕI]
              ]
            ],
            text(size: 31pt, fill: rgb("#0F172A"))[
              #set par(leading: 0.44em)
              #grid(
                columns: (1fr, 1fr, 1fr),
                column-gutter: 16pt,
                row-gutter: 8pt,
                [• *DEM kép:*  FABDEM + NASADEM.],
                [• *HAND:* Độ cao so với mặt sông gần nhất.],
                [• *Priority-Flood:* Tràn bờ, loại bỏ trũng kín.],

                [• *Sentinel-1 SAR:* Ảnh vệ tinh xuyên mây .],
                [• *IoU:* đo độ trùng khớp vùng ngập.],
                [• *MAE:* Sai số độ cao TB (m).],
              )
            ],
          )
        ],
      )
    ]
  ],

  // ==========================================================================
  // 3. CỘT PHẢI (40 cm × 120 cm) — SẢN PHẨM WEBGIS + QR, HẠN CHẾ & KẾT LUẬN
  // ==========================================================================
  block(width: 40cm, height: 120cm, inset: 0.65cm)[
    #nebula-panel(
      height: 100%,
      radius: 10pt,
      inset: (x: 16pt, y: 15pt),
    )[
      #set text(size: 37pt)
      #set par(leading: 0.48em, spacing: 0.42em)
      #grid(
        rows: (3fr, 1fr),
        row-gutter: 12pt,

        khtk-card("6. Giao diện WebGIS 3D")[
          #grid(
            rows: (1fr, 1fr, 1fr, 1fr),
            row-gutter: 8pt,

            // Hàng 1: (a)
            grid(
              columns: (1fr, 1fr),
              column-gutter: 10pt,
              grid(
                rows: (1fr, auto),
                row-gutter: 3pt,
                block(width: 100%, height: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                  #image("assets/ui_map3d_overview.jpg", width: 100%, height: 100%, fit: "cover")
                ],
                align(center)[#text(size: 27.5pt, weight: "bold", fill: panel-dark)[(a) Toàn cảnh: 42,9 FPS]],
              ),
              grid(
                rows: (1fr, auto),
                row-gutter: 3pt,
                block(width: 100%, height: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                  #image("assets/ui_historical_flood_replay.jpg", width: 100%, height: 100%, fit: "cover")
                ],
                align(center)[#text(size: 27.5pt, weight: "bold", fill: panel-dark)[(b) Tái hiện lũ: 36,0 FPS]],
              ),
            ),

            // Hàng 2: (c), (d)
            grid(
              columns: (1fr, 1fr),
              column-gutter: 10pt,
              grid(
                rows: (1fr, auto),
                row-gutter: 3pt,
                block(width: 100%, height: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                  #image("assets/ui_monitoring_dashboard.jpg", width: 100%, height: 100%, fit: "cover")
                ],
                align(center)[#text(size: 27.5pt, weight: "bold", fill: panel-dark)[(c) Giám sát 32 điểm]],
              ),
              grid(
                rows: (1fr, auto),
                row-gutter: 3pt,
                block(width: 100%, height: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                  #image("assets/ui_hydro_stations_grid.jpg", width: 100%, height: 100%, fit: "cover")
                ],
                align(center)[#text(size: 27.5pt, weight: "bold", fill: panel-dark)[(d) 9 trạm gắn nhãn giả lập]],
              ),
            ),

            // Hàng 3: (e)
            grid(
              columns: (1fr,),
              grid(
                rows: (1fr, auto),
                row-gutter: 3pt,
                block(width: 100%, height: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                  #image("assets/ui_river_studio.jpg", width: 100%, height: 100%, fit: "cover")
                ],
                align(center)[#text(size: 27pt, weight: "bold", fill: panel-dark)[(e) Vẽ sông 3D]],
              ),
            ),

            // Hàng 4: (f) và QR
            grid(
              columns: (3fr, 1fr),
              column-gutter: 9pt,
              grid(
                rows: (1fr, auto),
                row-gutter: 3pt,
                grid(
                  columns: (1fr, 1fr),
                  column-gutter: 4pt,
                  block(width: 100%, height: 100%, stroke: 1.4pt + rgb("#93C5FD"), radius: 6pt, clip: true)[
                    #image("assets/ui_mobile_overview.jpg", width: 100%, height: 100%, fit: "cover")
                  ],
                  block(width: 100%, height: 100%, stroke: 1.4pt + rgb("#93C5FD"), radius: 6pt, clip: true)[
                    #image("assets/ui_mobile_nhatrang_flood.jpg", width: 100%, height: 100%, fit: "cover")
                  ],
                ),
                align(center)[#text(size: 27pt, weight: "bold", fill: panel-dark)[(f) Điện thoại]],
              ),
              block(
                width: 100%,
                height: 100%,
                fill: soft-blue,
                stroke: 2.8pt + panel-blue,
                radius: 10pt,
                inset: (x: 8pt, y: 8pt),
              )[
                #align(center + horizon)[
                  #text(size: 25pt, weight: "bold", fill: pill-navy)[QUÉT MỞ WEB 3D] \
                  #v(3pt)
                  #image("assets/qr_demo.png", width: 3.9cm)
                  #v(3pt)
                  #link("https://fvm-nu.vercel.app/")[
                    #text(size: 23pt, weight: "bold", fill: panel-blue)[#underline[fvm-nu.vercel.app]]
                  ]
                ]
              ],
            ),
          )



        ],

        khtk-card("7. Kết luận và hướng phát triển", height: 68.5cm)[
          #grid(
            rows: (auto, auto, 1fr),
            row-gutter: 20pt,
            block(
              width: 100%,
              fill: soft-blue,
              stroke: 1.5pt + rgb("#BFDBFE"),
              radius: 8pt,
              inset: (x: 14pt, y: 12pt),
            )[
              #text(size: 36.5pt)[
                *Kết luận:*
                - Xây dựng được bản đồ 3D có khả năng hiển thị trực tuyến , tối ưu dung lượng dữ liệu và tốc độ xử lý
                - Xây dựng được mô hình học máy để dự đoán vùng ngập lụt trên địa bàn tỉnh Khánh Hòa
                - Chọn 2 mô hình thuật toán Dâng Phẳng và HAND để xác định vùng ngập lụt có mức độ chính xác cao
                - Tạo công cụ trực quan . Hỗ trợ người dùng xác định nhanh vùng ngập lụt trên địa bàn tỉnh Khánh Hòa
              ]
            ],
            block(
              width: 100%,
              fill: rgb("#F8FAFC"),
              stroke: (left: 5.5pt + pill-navy, rest: 1.4pt + rgb("#CBD5E1")),
              radius: 8pt,
              inset: (x: 14pt, y: 11pt),
            )[
              #text(size: 35pt)[
                *Hướng phát triển:*
                + Hoàn thiện các mô hình thuật toán, học máy có độ chính xác cao hơn
                + Cải thiện tốc độ khung hình để mượt mà trên cả điện thoại di động và máy tính
                + Mở rộng bản đồ 3D địa hình sang các khu vực lân cận
              ]
            ],
            block(
              width: 100%,
              inset: (x: 10pt, y: 6pt),
            )[
              #line(length: 100%, stroke: 1.2pt + rgb("#CBD5E1"))
              #v(6pt)
              #text(size: 34.5pt, fill: rgb("#334155"))[
                #set par(leading: 0.42em, spacing: 0.24em)

                #bibliography("refs.bib", style: "ieee-vi.csl", title: none)
                #v(5pt)


              ]
            ],
          )
        ],
      )
    ]
  ],
)
