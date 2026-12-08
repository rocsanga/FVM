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
  size: 29pt,
  fill: rgb("#0F172A"),
  lang: "vi",
)

#set par(justify: false, leading: 0.50em, spacing: 0.44em)
#set list(spacing: 0.42em, body-indent: 0.55em, marker: text(fill: rgb("#0369A1"), weight: "bold")[▪])
#set enum(spacing: 0.42em, body-indent: 0.55em)
#set table(
  inset: (x: 10pt, y: 9pt),
  align: horizon,
  stroke: 0.9pt + rgb("#93C5FD"),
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
    inset: (top: 20pt),
  )[
    #block(
      width: 100%,
      height: if height == auto { auto } else { 100% },
      fill: fill-color,
      stroke: 2.4pt + border-color,
      radius: 11pt,
      inset: (top: 34pt, bottom: inset-bottom, x: 18pt),
    )[
      #align(top + left)[#body]
    ]
    #place(top + center, dy: -20pt)[
      #block(
        fill: pill-color,
        stroke: 2pt + white,
        radius: 19pt,
        inset: (x: 24pt, y: 8pt),
      )[
        #text(size: 27pt, weight: "bold", fill: white, tracking: 0.3pt)[
          #text(fill: gold)[♦] #h(6pt) #upper(title) #h(6pt) #text(fill: gold)[♦]
        ]
      ]
    ]
  ]
}

#let kpi-chip(label, val) = block(
  width: 100%,
  fill: soft-blue,
  stroke: 1.4pt + rgb("#93C5FD"),
  radius: 7pt,
  inset: (x: 8pt, y: 9pt),
)[
  #align(center)[
    #text(size: 20.5pt, fill: rgb("#475569"), weight: "bold")[#label] \
    #text(size: 24.5pt, fill: accent-num, weight: "bold")[#val]
  ]
]

#grid(
  columns: (40cm, 80cm, 40cm),
  column-gutter: 0pt,
  rows: (120cm,),

  // ==========================================================================
  // 1. CỘT TRÁI (40 cm × 120 cm) — TẠI SAO QUAN TRỌNG, VẤN ĐỀ, GIẢ THUYẾT & VÙNG NC
  // ==========================================================================
  block(width: 40cm, height: 120cm, inset: 0.65cm)[
    #nebula-panel(
      height: 100%,
      radius: 10pt,
      inset: (x: 16pt, y: 15pt),
    )[
      #set text(size: 31.5pt)
      #set par(leading: 0.54em, spacing: 0.50em)
      #grid(
        rows: (auto, 0.90fr, 1.10fr),
        row-gutter: 12pt,

        block(
          width: 100%,
          fill: soft-blue,
          stroke: 2.4pt + panel-blue,
          radius: 10pt,
          inset: (x: 18pt, y: 17pt),
        )[
          #text(size: 32pt, weight: "bold", fill: panel-dark)[TẠI SAO QUAN TRỌNG?] \
          #v(6pt)
          #text(size: 30.5pt, fill: rgb("#0F172A"))[
            - *Người dùng mục tiêu:* Học sinh/giáo viên STEM, người dân vùng trũng và cán bộ cơ sở.
            - *Giá trị thực tiễn:* Đưa địa hình kép 3D và lưới thủy lực nhẹ #m.dem_grid.file_mb_vi MB lên trình duyệt web mà không cần phần mềm GIS chuyên sâu.
          ]
        ],

        khtk-card("1. Vấn đề & Bối cảnh")[
          #grid(
            rows: (auto, auto, 1fr, auto),
            row-gutter: 12pt,
            [
              #set par(leading: 0.56em, spacing: 0.54em)
              #set list(spacing: 0.54em)
              - *Địa hình dốc Khánh Hòa mới:* Diện tích hơn #stat[8.500 km²] gồm #stat[#m.study_area.admin_units] ĐVHC, chuyển tiếp nhanh từ đỉnh cao hơn #stat[2.060 m] xuống đồng bằng hẹp; đỉnh Đồng Trăng từng đạt #stat[12,18 m], vượt mức báo động lũ @qd05_2020 trong bão Damrey tháng 11/2017 @ifrc2017.
              - *Vấn đề dâng nước phẳng:* Tô ngập mọi ô thấp hơn mực đặt trước làm ngập ảo cả thung lũng kín trên núi.
              - *Hướng xử lý:* Ràng buộc chỉ số *HAND* @nobre2011 và tràn bờ liên thông *Priority-Flood* trên WebGL nhẹ.
            ],
            grid(
              columns: (1fr, 1fr, 1fr),
              column-gutter: 8pt,
              kpi-chip("Quy mô vùng", "> 8.500 km² • 65 ĐVHC"),
              kpi-chip("Biên độ địa hình", "> 2.060 m → Biển"),
              kpi-chip("Đỉnh Damrey 2017", "12,18 m tại Đồng Trăng"),
            ),
            align(center + horizon)[
              #block(width: 100%, stroke: 1.5pt + rgb("#CBD5E1"), radius: 8pt, clip: true)[
                #image("assets/problem_bathtub_vs_hand.png", width: 100%)
              ]
            ],
            align(center)[
              #text(size: 22.5pt, style: "italic", fill: rgb("#475569"))[
                Hình 1: Ngập ảo khi dâng nước phẳng ở phần A và cách cắt ngập ảo vùng núi bằng HAND cùng liên thông ở phần B.
              ]
            ],
          )
        ],

        khtk-card("2. Yêu cầu KT1, Giả thuyết & Vùng NC")[
          #grid(
            rows: (auto, 1fr, auto),
            row-gutter: 11pt,
            block(
              width: 100%,
              fill: soft-blue,
              stroke: 1.4pt + rgb("#BFDBFE"),
              radius: 8pt,
              inset: (x: 16pt, y: 17pt),
            )[
              #set par(leading: 0.56em, spacing: 0.54em)
              #text(size: 31pt)[
                *Mục tiêu kiểm chứng KT1, H2, H3:*
                - *#m.standardization.hypothesis_labels.kt1 — Nén và hạ mẫu:* Hạ mẫu FABDEM 30 m @hawker2022 thành lưới #m.dem_grid.resolution_m_vi m dưới #stat[3 MB], giữ MAE đồng bằng dưới #stat[1 m].
                - *#m.standardization.hypothesis_labels.h2 — Đối chiếu SAR công bằng:* Đo IoU với Sentinel-1A @esa2017 cả trên toàn tỉnh lẫn trong cùng mặt nạ 7 vùng RP50.
                - *#m.standardization.hypothesis_labels.h3 — Học máy:* So sánh Rừng ngẫu nhiên 60 cây với luật cao độ và HAND\* đơn biến.
              ]
            ],
            align(center + horizon)[
              #block(width: 100%, stroke: 1.5pt + rgb("#CBD5E1"), radius: 8pt, clip: true)[
                #image("assets/study_area_map.png", width: 100%)
              ]
            ],
            align(center)[
              #text(size: 22.5pt, style: "italic", fill: rgb("#475569"))[
                Hình 2: Vùng nghiên cứu Khánh Hòa – Ninh Thuận gồm sông Strahler ≥ 3, 12 nút thủy văn, 10 hồ chứa và 3 khối Bắc–Trung–Nam.
              ]
            ],
          )
        ],
      )
    ]
  ],

  // ==========================================================================
  // 2. CỘT GIỮA (80 cm × 120 cm) — TIÊU ĐỀ, QUY TRÌNH, 3 KẾT QUẢ CHÍNH & THUẬT NGỮ
  // ==========================================================================
  block(width: 80cm, height: 120cm, inset: 0.65cm)[
    #nebula-panel(
      height: 100%,
      radius: 10pt,
      inset: (x: 18pt, y: 15pt),
    )[
      #set text(size: 28pt)
      #set par(leading: 0.50em, spacing: 0.42em)
      #grid(
        rows: (auto, auto, 1.20fr, 0.88fr, auto),
        row-gutter: 11pt,

        block(
          width: 100%,
          fill: white.transparentize(8%),
          stroke: 2.2pt + rgb("#3B5998"),
          radius: 11pt,
          inset: (x: 24pt, y: 14pt),
        )[
          #align(center)[
            #text(size: 26pt, weight: "bold", fill: pill-navy, tracking: 1.2pt)[
              CUỘC THI NGHIÊN CỨU KHOA HỌC KỸ THUẬT • NĂM 2026
            ]
            #v(4pt)
            #text(size: 46pt, weight: "bold", fill: panel-dark, tracking: 0.2pt)[
              FVM 3D — BẢN ĐỒ ĐỊA HÌNH 3D, SÔNG NGÒI VÀ MINH HỌA VÙNG NGẬP TẠI KHÁNH HÒA
            ]
            #v(5pt)
            #text(size: 25.5pt, weight: "bold", fill: accent-num)[
              Ứng dụng: #link("https://fvm-nu.vercel.app/")[#underline[https://fvm-nu.vercel.app/]] #h(16pt) • #h(16pt) Mã nguồn: #link("https://github.com/rocsanga/FVM")[#underline[https://github.com/rocsanga/FVM]]
            ]
            #v(9pt)
            #block(
              width: 100%,
              fill: pill-navy,
              stroke: 1.8pt + rgb("#F59E0B"),
              radius: 9pt,
              inset: (x: 22pt, y: 9pt),
            )[
              #grid(
                columns: (1fr, 1.2fr, 1fr),
                align: (left, center, right),
                text(size: 25.5pt, fill: white)[*Thực hiện:* Võ Nguyễn Hoàng Anh],
                text(size: 25.5pt, fill: gold)[*Khoa học Trái đất & Môi trường • 65 ĐVHC*],
                text(size: 25.5pt, fill: white)[*Hướng dẫn:* Nguyễn Thị Hồng Gấm],
              )
            ]
          ]
        ],

        khtk-card(
          "3. Quy trình: Dữ liệu DEM → HAND → Priority-Flood → Kiểm định SAR",
          height: auto,
          inset-bottom: 10pt,
        )[
          #align(center)[
            #image("assets/method_workflow.png", width: 100%)
          ]
        ],

        khtk-card("4. Kết quả chính H2: Đối chiếu công bằng theo miền đánh giá trên lưới 92,8 m đã loại biển")[
          #grid(
            columns: (1.16fr, 1.06fr),
            column-gutter: 18pt,
            align: horizon,
            [
              #block(stroke: 1.6pt + rgb("#93C5FD"), radius: 8pt, clip: true)[
                #image("assets/bathtub_vs_hand_real_map.png", width: 100%)
              ]
              #v(4pt)
              #align(center)[
                #text(size: 22pt, style: "italic", fill: rgb("#334155"))[
                  Hình 3: Nha Trang – Diên Khánh: bên trái là dâng phẳng toàn tỉnh ≤ 5 m đạt 16,52%; bên phải là khoanh vùng RP50 + HAND ≤ 20 m đạt 31,42% cùng các điểm POI tham khảo.
                ]
              ]
              #v(8pt)
              #block(stroke: 1.6pt + rgb("#93C5FD"), radius: 8pt, clip: true)[
                #image("assets/sar_overlay_validation.png", width: 100%)
              ]
              #v(4pt)
              #align(center)[
                #text(size: 22pt, style: "italic", fill: rgb("#334155"))[
                  Hình 4: Chồng lớp RP50 đạt IoU = #m.sar_iou.rp50_unfiltered_iou_vi% lên 4 đa giác Sentinel-1A; cùng mặt nạ, HAND ≤ 5 m đạt #m.sar_iou.rp50_hand5_iou_vi% và dâng phẳng ≤ 7 m đạt #m.sar_iou.rp50_bathtub7_iou_vi%.
                ]
              ]
            ],
            [
              #block(stroke: 1.6pt + rgb("#93C5FD"), radius: 8pt, clip: true)[
                #image("assets/iou_comparison_chart.png", width: 100%)
              ]
              #v(6pt)
              #align(center)[
                #text(size: 20.5pt, style: "italic", fill: rgb("#475569"))[
                  Ghi chú miền đánh giá: Thanh dưới đo trên toàn đất liền tỉnh rộng #vi(m.study_area.province_land_km2) km²; thanh trên đo khi cắt trong mặt nạ 7 vùng RP50 rộng #vi(m.sar_iou.rp50_unfiltered_area) km².
                ]
              ]
              #v(10pt)
              #block(
                width: 100%,
                fill: ok-bg,
                stroke: 2pt + ok-green,
                radius: 9pt,
                inset: (x: 16pt, y: 14pt),
              )[
                #align(center)[
                  #text(size: 29pt, weight: "bold", fill: rgb("#14532D"))[
                    Toàn tỉnh: ≤ #m.sar_iou.global_bathtub_max_iou_vi% → Khoanh 7 vùng RP50: #m.sar_iou.rp50_unfiltered_iou_vi% \
                    Cùng mặt nạ: + HAND ≤ 5 m #text(fill: accent-num)[#m.sar_iou.rp50_hand5_iou_vi%] vs + Dâng phẳng ≤ 7 m #text(fill: warn-amber)[#m.sar_iou.rp50_bathtub7_iou_vi%]
                  ]
                ]
              ]
              #v(10pt)
              #block(
                width: 100%,
                fill: soft-blue,
                stroke: (left: 5.5pt + panel-blue, rest: 1.2pt + rgb("#BFDBFE")),
                radius: 8pt,
                inset: (x: 18pt, y: 16pt),
              )[
                #set par(leading: 0.56em, spacing: 0.55em)
                #set list(spacing: 0.55em)
                #text(size: 29.5pt)[
                  - *Kết luận #m.standardization.hypothesis_labels.h2:* #m.standardization.h2_conclusion
                  - *Chênh lệch 4 lưu vực:* Nha Trang #vi(m.sar_iou.per_polygon.s1_gt_song_cai_nha_trang.rp50_iou)%, Diên Khánh #vi(m.sar_iou.per_polygon.s1_gt_dien_khanh.rp50_iou)%, Ninh Hòa #vi(m.sar_iou.per_polygon.s1_gt_ninh_hoa_ha_du.rp50_iou)%, Phan Rang – Đầm Nại #vi(m.sar_iou.per_polygon.s1_gt_phan_rang_dam_nai.rp50_iou)% và tăng lên #vi(m.sar_iou.per_polygon.s1_gt_phan_rang_dam_nai.rp50_hand5_iou)% khi lọc HAND ≤ 5 m.
                  - *Nguy cơ vòng lặp:* 7 vùng RP50 chọn quanh rốn lũ quen thuộc, cùng 4 đa giác SAR chụp sau đỉnh bão 05/11/2017.
                ]
              ]
            ],
          )
        ],

        grid(
          columns: (1.06fr, 0.98fr),
          column-gutter: 16pt,

          khtk-card("5a. Kết quả KT1: Hạ mẫu 123,7 m & Hiệu năng trình duyệt")[
            #grid(
              rows: (auto, 1fr, auto),
              row-gutter: 10pt,
              grid(
                columns: (1.02fr, 1.04fr),
                column-gutter: 12pt,
                align: top,
                [
                  #text(size: 24.5pt)[
                    #table(
                      columns: (1.50fr, 0.54fr, 0.72fr),
                      align: (left + horizon, center + horizon, center + horizon),
                      fill: (_, y) => if y == 0 { pill-navy } else if y == 1 { ok-bg } else if calc.odd(y) {
                        soft-blue
                      } else { white },
                      table.header(
                        text(fill: white, weight: "bold")[Phân vùng],
                        text(fill: white, weight: "bold")[Mẫu],
                        text(fill: white, weight: "bold")[MAE],
                      ),
                      [*Đồng bằng < 15 m*], [199], [*#m.dem_grid.lowland_mae_vi m*],
                      [Ven sông HAND ≤ 5], [418], [#m.dem_grid.near_stream_mae_vi m],
                      [Núi dốc ≥ 25°], [538], [#vi(m.dem_grid.steep_slope_mae_m) m],
                      [*Toàn đất liền*], [*2.903*], [*#m.dem_grid.all_land_mae_vi m*],
                    )
                  ]
                ],
                [
                  #text(size: 24.5pt)[
                    #table(
                      columns: (1.42fr, 0.65fr, 0.65fr),
                      align: (left + horizon, center + horizon, center + horizon),
                      fill: (_, y) => if y == 0 { pill-navy } else if calc.odd(y) { soft-blue } else { white },
                      table.header(
                        text(fill: white, weight: "bold")[Đo Chrome (FPS)],
                        text(fill: white, weight: "bold")[Trước],
                        text(fill: white, weight: "bold")[Sau],
                      ),
                      [Toàn cảnh 3D],
                      [#vi(bp.overview_rotate_pan.before_avgFps)],
                      [*#vi(bp.overview_rotate_pan.after_avgFps)*],

                      [Nha Trang 3D],
                      [#vi(bp.nha_trang_zoom_rotate_pan.before_avgFps)],
                      [*#vi(bp.nha_trang_zoom_rotate_pan.after_avgFps)*],

                      [Tái hiện lũ],
                      [#vi(bp.historical_flood_replay_damrey.before_avgFps)],
                      [*#vi(bp.historical_flood_replay_damrey.after_avgFps)*],

                      [Di động 4× CPU],
                      [#vi(bp.mobile_390x844_4x_cpu_touch.before_avgFps)],
                      [*#vi(bp.mobile_390x844_4x_cpu_touch.after_avgFps)*],
                    )
                  ]
                ],
              ),
              align(center + horizon)[
                #block(width: 100%, stroke: 1.5pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                  #image("assets/dem_elevation.png", width: 100%)
                ]
              ],
              block(
                width: 100%,
                fill: ok-bg,
                stroke: 1.5pt + ok-green,
                radius: 7pt,
                inset: (x: 12pt, y: 10pt),
              )[
                #align(center)[
                  #text(size: 24.5pt, weight: "bold", fill: rgb("#14532D"))[
                    ✓ Đạt KT1: Lưới #m.dem_grid.resolution_m_vi m nặng #m.dem_grid.file_mb_vi MB, giảm 94% • MAE đồng bằng #m.dem_grid.lowland_mae_vi m, giảm #m.dem_grid.improvement_range_pct_vi
                  ]
                ]
              ],
            )
          ],

          khtk-card("5b. Kết quả H3: Học máy — Âm tính có chủ đích")[
            #grid(
              rows: (auto, 1fr, auto),
              row-gutter: 14pt,
              text(size: 26pt)[
                #table(
                  columns: (1.85fr, 0.70fr, 0.62fr, 0.72fr),
                  align: (left + horizon, center + horizon, center + horizon, center + horizon),
                  inset: (x: 10pt, y: 14pt),
                  fill: (_, y) => if y == 0 { pill-navy } else if calc.odd(y) { soft-blue } else { white },
                  table.header(
                    text(fill: white, weight: "bold")[Tập Nam: 61.037 ô],
                    text(fill: white, weight: "bold")[Chuẩn],
                    text(fill: white, weight: "bold")[F1],
                    text(fill: white, weight: "bold")[PR-AUC],
                  ),
                  [Luật HAND\* ≤ 1,0 m], [2,78%], [#vi(m.ml.hand_star_f1)], [#vi(m.ml.hand_star_pr_auc)],
                  [Luật cao độ ≤ 4,0 m], [11,88%], [#vi(m.ml.elev_le_4m_f1)], [#vi(m.ml.elev_le_4m_pr_auc)],
                  [Luật cao độ ≤ 5,0 m], [12,72%], [*#vi(m.ml.elev_le_5m_f1)*], [#vi(m.ml.elev_le_4m_pr_auc)],
                  [Hồi quy Logistic], [13,52%], [#vi(m.ml.logreg_f1)], [#vi(m.ml.logreg_pr_auc)],
                  [*Rừng ngẫu nhiên 60 cây*], [*15,92%*], [*#vi(m.ml.rf_f1)*], [*#vi(m.ml.rf_pr_auc)*],
                )
              ],
              align(horizon)[
                #block(
                  width: 100%,
                  fill: soft-blue,
                  stroke: (left: 5pt + panel-blue, rest: 1.2pt + rgb("#BFDBFE")),
                  radius: 8pt,
                  inset: (x: 18pt, y: 18pt),
                )[
                  #set par(leading: 0.60em)
                  #set list(spacing: 0.65em)
                  #text(size: 29.5pt)[
                    - *Mất cân bằng lớp với 0,68% ngập:* Khoảng tin cậy 95% trên 384 khối không gian đạt `F1 = 0,208` trong `[0,058–0,353]`, giao phủ hoàn toàn ngưỡng cao độ đơn.
                    - *Thẳng thắn về học máy 1D:* NSE tụt xuống `0,281` ở mốc +6h và âm từ `+24h` nên đã tắt hẳn để dùng chuỗi vật lý `SCS-CN → Muskingum → Manning → HAND`.
                  ]
                ]
              ],
              align(bottom)[
                #block(
                  width: 100%,
                  fill: warn-bg,
                  stroke: 1.5pt + warn-border,
                  radius: 7pt,
                  inset: (x: 12pt, y: 12pt),
                )[
                  #align(center)[
                    #text(size: 28pt, weight: "bold", fill: warn-amber)[
                      ! Chưa ủng hộ H3: RF không vượt ngưỡng cao độ ở vùng Nam
                    ]
                  ]
                ]
              ],
            )
          ],
        ),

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
              inset: (x: 16pt, y: 14pt),
            )[
              #align(center)[
                #text(size: 24.5pt, weight: "bold", fill: gold)[THUẬT NGỮ]\
                #text(size: 23pt, weight: "bold", fill: white)[CỐT LÕI]
              ]
            ],
            text(size: 23.5pt, fill: rgb("#0F172A"))[
              #set par(leading: 0.46em, spacing: 0.25em)
              #grid(
                columns: (1fr, 1fr, 1fr, 1fr),
                column-gutter: 14pt,
                row-gutter: 8pt,
                [• *DEM kép:* Kết hợp nền đất trần FABDEM và bề mặt có tán phủ NASADEM.],
                [• *HAND:* Cao độ tương đối so với mặt nước lòng dẫn gần nhất.],
                [• *Priority-Flood @barnes2014:* Tràn bờ liên thông 8 hướng cắt bỏ trũng kín tách biệt.],
                [• *Dâng phẳng:* Tô ngập mọi ô dưới mức nước, dễ tạo ngập ảo vùng cao.],

                [• *Sentinel-1A SAR:* Ảnh radar xuyên mây băng C tách mặt nước tham chiếu.],
                [• *IoU:* Tỷ lệ giao trên hợp đo mức trùng khớp hình học vùng ngập.],
                [• *MAE / F1:* Sai số tuyệt đối TB tính bằng m; F1 là trung bình điều hòa Chuẩn – Phủ.],
                [• *RP50 / VN2000:* Kịch bản minh họa mức vừa; hệ quy chiếu cao độ quốc gia.],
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
      #set text(size: 30.5pt)
      #set par(leading: 0.54em, spacing: 0.46em)
      #grid(
        rows: (1.32fr, 0.54fr, 1.14fr),
        row-gutter: 12pt,

        khtk-card("6. Sản phẩm WebGIS 3D & Mã QR trải nghiệm")[
          #grid(
            rows: (1fr, 1fr, 1fr, auto, auto),
            row-gutter: 7pt,

            align(horizon)[
              #grid(
                columns: (1fr, 1fr),
                column-gutter: 10pt,
                [
                  #block(width: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                    #image("assets/ui_map3d_overview.jpg", width: 100%)
                  ]
                  #v(2pt)
                  #align(center)[#text(size: 22pt, weight: "bold", fill: panel-dark)[(a) Toàn cảnh 3D: 42,9 FPS]]
                ],
                [
                  #block(width: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                    #image("assets/ui_historical_flood_replay.jpg", width: 100%)
                  ]
                  #v(2pt)
                  #align(center)[#text(size: 22pt, weight: "bold", fill: panel-dark)[(b) Tái hiện lũ 72h: 36,0 FPS]]
                ],
              )
            ],

            align(horizon)[
              #grid(
                columns: (1.86fr, 2.21fr),
                column-gutter: 10pt,
                [
                  #block(width: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                    #image("assets/ui_monitoring_dashboard.jpg", width: 100%)
                  ]
                  #v(2pt)
                  #align(center)[#text(size: 22pt, weight: "bold", fill: panel-dark)[(c) Giám sát 32 điểm: 9+13+10]]
                ],
                [
                  #block(width: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                    #image("assets/ui_hydro_stations_grid.jpg", width: 100%)
                  ]
                  #v(2pt)
                  #align(center)[#text(size: 22pt, weight: "bold", fill: panel-dark)[(d) 9 trạm sông mô phỏng giả lập]]
                ],
              )
            ],

            align(horizon)[
              #grid(
                columns: (1.20fr, 0.84fr, 1.26fr),
                column-gutter: 10pt,
                align: horizon,
                [
                  #block(width: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                    #image("assets/ui_river_studio.jpg", width: 100%)
                  ]
                  #v(2pt)
                  #align(center)[#text(size: 21.5pt, weight: "bold", fill: panel-dark)[(e) River Studio 3D: 60,0 FPS]]
                ],
                [
                  #grid(
                    columns: (1fr, 1fr),
                    column-gutter: 4pt,
                    [
                      #block(width: 100%, stroke: 1.4pt + rgb("#93C5FD"), radius: 6pt, clip: true)[
                        #image("assets/ui_mobile_overview.jpg", width: 100%)
                      ]
                    ],
                    [
                      #block(width: 100%, stroke: 1.4pt + rgb("#93C5FD"), radius: 6pt, clip: true)[
                        #image("assets/ui_mobile_nhatrang_flood.jpg", width: 100%)
                      ]
                    ],
                  )
                  #v(2pt)
                  #align(center)[#text(size: 21.5pt, weight: "bold", fill: panel-dark)[(f) Điện thoại `< 640 px`]]
                ],
                block(
                  width: 100%,
                  fill: soft-blue,
                  stroke: 3pt + panel-blue,
                  radius: 10pt,
                  inset: (x: 8pt, y: 10pt),
                )[
                  #align(center)[
                    #text(size: 19pt, weight: "bold", fill: pill-navy)[QUÉT MỞ WEBGIS 3D] \
                    #v(4pt)
                    #image("assets/qr_demo.png", width: 4.1cm)
                    #v(4pt)
                    #link("https://fvm-nu.vercel.app/")[
                      #text(size: 17.5pt, weight: "bold", fill: panel-blue)[#underline[https://fvm-nu.vercel.app/]]
                    ]
                    #v(2pt)
                    #link("https://github.com/rocsanga/FVM")[
                      #text(size: 16.5pt, weight: "bold", fill: pill-navy)[#underline[github.com/rocsanga/FVM]]
                    ]
                  ]
                ],
              )
            ],

            align(center)[
              #text(size: 21.5pt, style: "italic", fill: rgb("#475569"))[
                Hình 6: Giao diện FVM 3D sau tối ưu Web Workers và 3 mức chất lượng Cao, Vừa, Thấp.
              ]
            ],

            block(
              width: 100%,
              fill: soft-blue,
              stroke: (left: 5pt + panel-blue, rest: 1.2pt + rgb("#BFDBFE")),
              radius: 8pt,
              inset: (x: 15pt, y: 15pt),
            )[
              #set par(leading: 0.56em, spacing: 0.52em)
              #set list(spacing: 0.52em)
              #text(size: 29.5pt)[
                - *Sản phẩm hoàn thiện:* Địa hình 3D #stat[123,7 m] phóng đại #stat[1–3×], theo dõi #stat[32 điểm] gồm 9 trạm giả lập, 13 mưa Open-Meteo, 10 hồ, Tái hiện lũ #stat[72h] và tối ưu di động.
                - *Kiểm thử ngày 08/12/2026:* Đạt #stat[21/21] phân hệ với #stat[621] khẳng định, 0 lỗi TypeScript; tải 4G cold #stat[1,94 s], warm #stat[0,73 s].
              ]
            ],
          )
        ],

        khtk-card(
          "7. Hạn chế & Phạm vi sử dụng minh bạch",
          fill-color: warn-bg,
          border-color: warn-border,
          pill-color: warn-amber,
          inset-bottom: 14pt,
        )[
          #set list(marker: text(fill: warn-amber, weight: "bold")[!], spacing: 0.72em)
          #set par(leading: 0.58em)
          #align(horizon)[
            #text(size: 32pt)[
              - *Chưa đo thiết bị di động rời & SUS:* Mới đo trên Chrome Desktop và giả lập 4× CPU/4G; chưa đo trên điện thoại phần cứng thật và chưa khảo sát SUS trên học sinh.
              - *Độ phân giải & dự báo:* Lưới #stat[123,7 m] và #stat[92,8 m] chưa giải cống hay dòng chảy nước nông 2D @teng2017; mô hình 1D có NSE âm từ +24h nên đã tắt.
              - *Kiểm định & mốc đo:* Thiếu mặt nạ SAR 10 m thô; còn #stat[#m.monitoring_network.outliers_gt_15m/32] điểm sau khi sửa NT-TV-01 gắn cờ *vị trí tham khảo* do thiếu mốc VN2000.
              - *Khuyến nghị:* Dữ liệu FABDEM dùng theo giấy phép `CC BY-NC-SA 4.0`; hệ thống chỉ phục vụ học tập – tham khảo, không thay thế bản tin KTTV.
            ]
          ]
        ],

        khtk-card("8. Kết luận, Hướng phát triển & Tham khảo")[
          #grid(
            rows: (auto, auto, 1fr),
            row-gutter: 11pt,
            block(
              width: 100%,
              fill: soft-blue,
              stroke: 1.4pt + rgb("#BFDBFE"),
              radius: 8pt,
              inset: (x: 14pt, y: 12pt),
            )[
              #set par(leading: 0.54em, spacing: 0.45em)
              #set list(spacing: 0.45em)
              #text(size: 29.5pt)[
                *Kết luận tổng hợp:*
                - *#m.standardization.hypothesis_labels.kt1:* Lưới #m.dem_grid.resolution_m_vi m nặng #m.dem_grid.file_mb_vi MB giảm MAE đồng bằng còn #m.dem_grid.lowland_mae_vi m; Chrome đạt #vi(bp.overview_rotate_pan.after_avgFps) FPS toàn cảnh và #vi(bp.historical_flood_replay_damrey.after_avgFps) FPS tái hiện lũ.
                - *#m.standardization.hypothesis_labels.h2:* #m.standardization.h2_conclusion
                - *#m.standardization.hypothesis_labels.h3:* Chưa ủng hộ ở vùng Nam vì RF chỉ đạt F1 #vi(m.ml.rf_f1) so với ngưỡng cao độ #vi(m.ml.elev_le_5m_f1).
              ]
            ],
            block(
              width: 100%,
              fill: rgb("#F8FAFC"),
              stroke: (left: 5pt + pill-navy, rest: 1.2pt + rgb("#CBD5E1")),
              radius: 8pt,
              inset: (x: 14pt, y: 12pt),
            )[
              #set par(leading: 0.54em, spacing: 0.45em)
              #set enum(spacing: 0.45em, body-indent: 0.5em)
              #text(size: 29pt)[
                *Hướng phát triển:*
                + Chạy lại mặt nạ Sentinel-1 10 m thô trên GEE, bổ sung trận lũ 11/2025 và mốc VN2000.
                + Nâng cấp địa hình LiDAR/UAV và mô phỏng nước nông 2D cho đô thị, hạ lưu.
                + Đo hiệu năng trên điện thoại thật của học sinh và khảo sát điểm SUS trên 20–30 học sinh.
              ]
            ],
            block(
              width: 100%,
              inset: (x: 14pt, y: 12pt),
            )[
              #line(length: 100%, stroke: 1.2pt + rgb("#CBD5E1"))
              #v(6pt)
              #text(size: 22.5pt, fill: rgb("#334155"))[
                #set par(leading: 0.42em, spacing: 0.24em)
                *Tài liệu tham khảo chọn lọc:* \
                #bibliography("refs.bib", style: "ieee-vi.csl", title: none)
                #v(5pt)
                *Lời cảm ơn:* Cảm ơn cô Nguyễn Thị Hồng Gấm hướng dẫn cùng các nguồn dữ liệu mở ESA, NASA, FABDEM, GEBCO, HydroATLAS và Open-Meteo.
              ]
            ],
          )
        ],
      )
    ]
  ],
)
