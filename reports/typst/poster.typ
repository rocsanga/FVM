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
        rows: (auto, 0.94fr, 1.06fr),
        row-gutter: 12pt,

        block(
          width: 100%,
          fill: soft-blue,
          stroke: 2.5pt + panel-blue,
          radius: 11pt,
          inset: (x: 18pt, y: 16pt),
        )[
          #text(size: 40pt, weight: "bold", fill: panel-dark)[TẠI SAO CHỌN ĐỀ TÀI?] \
          #v(6pt)
          #text(size: 37pt, fill: rgb("#0F172A"))[
            - Giúp học sinh và người dân dễ quan sát mối liên hệ núi dốc – sông ngắn – vùng ngập 3D.
            - Mở trực tiếp trên trình duyệt với tệp địa hình nhẹ #stat[#m.dem_grid.file_mb_vi MB], không cần cài phần mềm GIS.
          ]
        ],

        khtk-card("1. Vấn đề & Bối cảnh")[
          #grid(
            rows: (auto, auto, 1fr, auto),
            row-gutter: 11pt,
            [
              - Khánh Hòa mới rộng #stat[> 8.500 km²] (#m.study_area.admin_units ĐVHC), núi cao #stat[> 2.060 m] dốc xuống đồng bằng hẹp; bão Damrey 2017 đỉnh lũ Đồng Trăng đạt #stat[12,18 m] @qd05_2020.
              - Dâng nước phẳng theo một cao độ dễ báo ngập nhầm cả thung lũng kín trên núi.
              - Giải pháp: Kết hợp chỉ số #stat[HAND] @nobre2011 và tràn bờ liên thông #stat[Priority-Flood] @barnes2014.
            ],
            grid(
              columns: (1fr, 1fr, 1fr),
              column-gutter: 8pt,
              kpi-chip("Diện tích", "> 8.500 km²"),
              kpi-chip("Độ dốc", "> 2.060 m → Biển"),
              kpi-chip("Đỉnh lũ 2017", "12,18 m"),
            ),
            align(center + horizon)[
              #block(width: 100%, height: 100%, stroke: 1.5pt + rgb("#CBD5E1"), radius: 8pt, clip: true, fill: white)[
                #image("assets/problem_bathtub_vs_hand.png", width: 100%, height: 100%, fit: "contain")
              ]
            ],
            align(center)[
              #text(size: 29pt, style: "italic", fill: rgb("#475569"))[
                Hình 1: Ngập ảo khi dâng phẳng (A) và lọc tràn bờ liên thông HAND (B).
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
              #text(size: 37pt)[
                - #stat[#m.standardization.hypothesis_labels.kt1 (Nén DEM):] Hạ mẫu FABDEM 30 m @hawker2022 về lưới #m.dem_grid.resolution_m_vi m dưới #stat[3 MB], giữ MAE đồng bằng #stat[< 1 m].
                - #stat[#m.standardization.hypothesis_labels.h2 (Đối chiếu SAR):] Đo độ khớp IoU với ảnh Sentinel-1A @esa2017 toàn tỉnh và trong 7 vùng RP50.
                - #stat[#m.standardization.hypothesis_labels.h3 (Học máy):] Kiểm tra Random Forest 60 cây có vượt ngưỡng cao độ đơn giản không.
              ]
            ],
            align(center + horizon)[
              #block(width: 100%, height: 100%, stroke: 1.5pt + rgb("#CBD5E1"), radius: 8pt, clip: true, fill: white)[
                #image("assets/study_area_map.png", width: 100%, height: 100%, fit: "contain")
              ]
            ],
            align(center)[
              #text(size: 29pt, style: "italic", fill: rgb("#475569"))[
                Hình 2: Khu vực nghiên cứu, sông Strahler ≥ 3, 12 nút sông, 10 hồ và 3 vùng học máy.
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
        rows: (auto, auto, 1.16fr, 0.98fr, auto),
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
          "3. Kiến trúc 3 tầng: DEM kép → Thủy lực HAND → WebGL 3D",
          height: auto,
          inset-bottom: 10pt,
        )[
          #align(center)[
            #image("assets/method_workflow.png", width: 96%)
          ]
        ],

        khtk-card("4. Kết quả H2: Đối chiếu vết ngập Sentinel-1 (Lưới 92,8 m)")[
          #grid(
            columns: (1.12fr, 1.08fr),
            column-gutter: 18pt,
            align: horizon,
            grid(
              rows: (1fr, auto, 1fr, auto),
              row-gutter: 6pt,
              block(width: 100%, height: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 8pt, clip: true, fill: white)[
                #image("assets/bathtub_vs_hand_real_map.png", width: 100%, height: 100%, fit: "contain")
              ],
              align(center)[
                #text(size: 28.5pt, style: "italic", fill: rgb("#334155"))[
                  Hình 3: Dâng phẳng toàn tỉnh ≤ 5 m (16,52%, trái) và cắt 7 vùng RP50 + HAND ≤ 20 m (31,42%, phải).
                ]
              ],
              block(width: 100%, height: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 8pt, clip: true, fill: white)[
                #image("assets/sar_overlay_validation.png", width: 100%, height: 100%, fit: "contain")
              ],
              align(center)[
                #text(size: 28.5pt, style: "italic", fill: rgb("#334155"))[
                  Hình 4: Chồng lớp RP50 lên 4 vùng SAR Damrey 2017 (HAND ≤ 5 m đạt 33,25%; ≤ 7 m đạt 40,33%).
                ]
              ],
            ),
            grid(
              rows: (1fr, auto, auto, auto),
              row-gutter: 9pt,
              block(width: 100%, height: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 8pt, clip: true, fill: white)[
                #image("assets/iou_comparison_chart.png", width: 100%, height: 100%, fit: "contain")
              ],
              align(center)[
                #text(size: 28pt, style: "italic", fill: rgb("#475569"))[
                  Nhóm dưới: toàn đất liền tỉnh (#vi(m.study_area.province_land_km2) km²) • Nhóm trên: trong 7 vùng RP50 (#vi(m.sar_iou.rp50_unfiltered_area) km²).
                ]
              ],
              block(
                width: 100%,
                fill: ok-bg,
                stroke: 2.2pt + ok-green,
                radius: 9pt,
                inset: (x: 16pt, y: 13pt),
              )[
                #align(center)[
                  #text(size: 34pt, weight: "bold", fill: rgb("#14532D"))[
                    Toàn tỉnh: ≤ #m.sar_iou.global_bathtub_max_iou_vi% → Khoanh 7 vùng RP50: #m.sar_iou.rp50_unfiltered_iou_vi% \
                    Cùng mặt nạ: HAND ≤ 5 m #text(fill: accent-num)[#m.sar_iou.rp50_hand5_iou_vi%] • Dâng phẳng ≤ 7 m #text(fill: warn-amber)[#m.sar_iou.rp50_bathtub7_iou_vi%]
                  ]
                ]
              ],
              block(
                width: 100%,
                fill: soft-blue,
                stroke: (left: 6pt + panel-blue, rest: 1.4pt + rgb("#BFDBFE")),
                radius: 8pt,
                inset: (x: 18pt, y: 14pt),
              )[
                #text(size: 36.5pt)[
                  - Khoanh vùng rốn lũ là yếu tố chính nâng IoU lên #stat[#m.sar_iou.rp50_unfiltered_iou_vi%]. Bộ lọc HAND giúp cắt ngập ảo miền núi toàn tỉnh nhưng chỉ tăng nhẹ trong đồng bằng sát biển.
                  - Nha Trang đạt #stat[#vi(m.sar_iou.per_polygon.s1_gt_song_cai_nha_trang.rp50_iou)%], Diên Khánh #stat[#vi(m.sar_iou.per_polygon.s1_gt_dien_khanh.rp50_iou)%], Ninh Hòa #stat[#vi(m.sar_iou.per_polygon.s1_gt_ninh_hoa_ha_du.rp50_iou)%], còn Phan Rang đạt #stat[#vi(m.sar_iou.per_polygon.s1_gt_phan_rang_dam_nai.rp50_iou)%] (lên #stat[#vi(m.sar_iou.per_polygon.s1_gt_phan_rang_dam_nai.rp50_hand5_iou)%] với HAND) do nhiễu ao tôm, ruộng muối.
                ]
              ],
            ),
          )
        ],

        grid(
          columns: (1.05fr, 0.99fr),
          column-gutter: 16pt,

          khtk-card("5a. Kết quả KT1: Nén DEM & Hiệu năng Web")[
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
                      [Đồng bằng], [199], [*#m.dem_grid.lowland_mae_vi m*],
                      [HAND ≤ 5 m], [418], [#m.dem_grid.near_stream_mae_vi m],
                      [Núi ≥ 25°], [538], [#vi(m.dem_grid.steep_slope_mae_m) m],
                      [Đất liền], [2.903], [#m.dem_grid.all_land_mae_vi m],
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

                      [Di động 4×],
                      [#vi(bp.mobile_390x844_4x_cpu_touch.before_avgFps)],
                      [*#vi(bp.mobile_390x844_4x_cpu_touch.after_avgFps)*],
                    )
                  ]
                ],
              ),
              align(center + horizon)[
                #block(width: 100%, height: 100%, stroke: 1.5pt + rgb("#93C5FD"), radius: 7pt, clip: true, fill: white)[
                  #image("assets/dem_elevation.png", width: 100%, height: 100%, fit: "contain")
                ]
              ],
              block(
                width: 100%,
                fill: ok-bg,
                stroke: 1.8pt + ok-green,
                radius: 8pt,
                inset: (x: 12pt, y: 11pt),
              )[
                #align(center)[
                  #text(size: 31pt, weight: "bold", fill: rgb("#14532D"))[
                    ✓ Đạt KT1: Tệp #m.dem_grid.file_mb_vi MB (-94%) • MAE đồng bằng #m.dem_grid.lowland_mae_vi m (giảm #m.dem_grid.improvement_range_pct_vi)
                  ]
                ]
              ],
            )
          ],

          khtk-card("5b. Kết quả H3: Học máy (Kết quả âm tính)")[
            #grid(
              rows: (auto, 1fr, auto),
              row-gutter: 12pt,
              text(size: 34pt)[
                #table(
                  columns: (1.75fr, 0.72fr, 0.62fr, 0.74fr),
                  align: (left + horizon, center + horizon, center + horizon, center + horizon),
                  inset: (x: 10pt, y: 12pt),
                  fill: (_, y) => if y == 0 { pill-navy } else if calc.odd(y) { soft-blue } else { white },
                  table.header(
                    text(fill: white, weight: "bold")[Tập Nam (61.037 ô)],
                    text(fill: white, weight: "bold")[Chuẩn],
                    text(fill: white, weight: "bold")[F1],
                    text(fill: white, weight: "bold")[PR-AUC],
                  ),
                  [HAND\* ≤ 1,0 m], [2,78%], [#vi(m.ml.hand_star_f1)], [#vi(m.ml.hand_star_pr_auc)],
                  [Cao độ ≤ 4,0 m], [11,88%], [#vi(m.ml.elev_le_4m_f1)], [#vi(m.ml.elev_le_4m_pr_auc)],
                  [Cao độ ≤ 5,0 m], [12,72%], [*#vi(m.ml.elev_le_5m_f1)*], [#vi(m.ml.elev_le_4m_pr_auc)],
                  [Hồi quy Logistic], [13,52%], [#vi(m.ml.logreg_f1)], [#vi(m.ml.logreg_pr_auc)],
                  [Random Forest 60], [15,92%], [*#vi(m.ml.rf_f1)*], [*#vi(m.ml.rf_pr_auc)*],
                )
              ],
              align(horizon)[
                #block(
                  width: 100%,
                  fill: soft-blue,
                  stroke: (left: 5.5pt + panel-blue, rest: 1.4pt + rgb("#BFDBFE")),
                  radius: 8pt,
                  inset: (x: 16pt, y: 15pt),
                )[
                  #text(size: 36pt)[
                    - Mất cân bằng mạnh (chỉ #stat[#vi(m.ml.south_pos_pct)%] ô ngập): RF đạt F1 = #stat[#vi(m.ml.rf_f1)], chỉ ngang ngưỡng cao độ ≤ 5 m (#vi(m.ml.elev_le_5m_f1)).
                    - Dự báo 1D có NSE âm từ +24h nên đã tắt, ưu tiên dùng chuỗi vật lý SCS-CN → Muskingum → Manning.
                  ]
                ]
              ],
              block(
                width: 100%,
                fill: warn-bg,
                stroke: 1.8pt + warn-border,
                radius: 8pt,
                inset: (x: 12pt, y: 11pt),
              )[
                #align(center)[
                  #text(size: 31.5pt, weight: "bold", fill: warn-amber)[
                    ! Chưa ủng hộ H3: RF không vượt ngưỡng cao độ ở vùng Nam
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
                [• *DEM kép:* Đất trần FABDEM + tán phủ NASADEM.],
                [• *HAND:* Độ cao so với mặt sông thoát nước gần nhất.],
                [• *Priority-Flood:* Tràn bờ 8 hướng, loại bỏ trũng kín.],

                [• *Sentinel-1 SAR:* Ảnh radar xuyên mây tách mặt nước lũ.],
                [• *IoU:* Tỷ lệ giao/hợp đo độ trùng khớp vùng ngập.],
                [• *MAE / F1:* Sai số độ cao TB (m); điểm cân bằng F1.],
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
        rows: (1.25fr, 0.50fr, 1.25fr),
        row-gutter: 12pt,

        khtk-card("6. Giao diện WebGIS 3D & Mã QR")[
          #grid(
            rows: (1fr, 1fr, 1fr, auto),
            row-gutter: 8pt,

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

            grid(
              columns: (1fr, 1fr),
              column-gutter: 10pt,
              grid(
                rows: (1fr, auto),
                row-gutter: 3pt,
                block(width: 100%, height: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                  #image("assets/ui_monitoring_dashboard.jpg", width: 100%, height: 100%, fit: "cover")
                ],
                align(center)[#text(size: 27.5pt, weight: "bold", fill: panel-dark)[(c) Giám sát 32 điểm đo]],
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

            grid(
              columns: (1.10fr, 0.80fr, 1.25fr),
              column-gutter: 9pt,
              grid(
                rows: (1fr, auto),
                row-gutter: 3pt,
                block(width: 100%, height: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                  #image("assets/ui_river_studio.jpg", width: 100%, height: 100%, fit: "cover")
                ],
                align(center)[#text(size: 27pt, weight: "bold", fill: panel-dark)[(e) Vẽ sông 3D]],
              ),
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

            block(
              width: 100%,
              fill: soft-blue,
              stroke: (left: 5.5pt + panel-blue, rest: 1.4pt + rgb("#BFDBFE")),
              radius: 8pt,
              inset: (x: 15pt, y: 12pt),
            )[
              #text(size: 35.5pt)[
                - Xoay địa hình 3D #stat[#m.dem_grid.resolution_m_vi m], xem #stat[#m.monitoring_network.total_points điểm] sông – hồ – mưa Open-Meteo và tua #stat[72h] lũ lịch sử.
                - Vượt #stat[21/21] bài kiểm thử; tải 4G lần đầu #stat[1,94 s], tự giảm chi tiết khi #stat[< 30 FPS].
              ]
            ],
          )
        ],

        khtk-card(
          "7. Hạn chế & Cảnh báo an toàn",
          fill-color: warn-bg,
          border-color: warn-border,
          pill-color: warn-amber,
          inset-bottom: 12pt,
        )[
          #set list(marker: text(fill: warn-amber, weight: "bold")[!], spacing: 0.46em)
          #align(horizon)[
            #text(size: 36.5pt)[
              - Lưới #stat[#m.dem_grid.resolution_m_vi m / #vi(m.dem_grid.hydro_raster_m) m] chưa giải dòng chảy 2D hay cống đô thị; thiếu mặt nạ SAR 10 m thô và mốc VN2000 (#m.monitoring_network.outliers_gt_15m/#m.monitoring_network.total_points điểm tham khảo).
              - Chưa đo trên nhiều điện thoại thật và chưa khảo sát SUS trên học sinh.
              - Chỉ dùng cho học tập, không thay thế bản tin dự báo hay lệnh sơ tán chính thức; GPS chỉ xử lý cục bộ.
            ]
          ]
        ],

        khtk-card("8. Kết luận, Hướng mở & Tham khảo")[
          #grid(
            rows: (auto, auto, 1fr),
            row-gutter: 10pt,
            block(
              width: 100%,
              fill: soft-blue,
              stroke: 1.5pt + rgb("#BFDBFE"),
              radius: 8pt,
              inset: (x: 14pt, y: 12pt),
            )[
              #text(size: 36.5pt)[
                - #stat[#m.standardization.hypothesis_labels.kt1:] Tệp #m.dem_grid.file_mb_vi MB đạt MAE đồng bằng #stat[#m.dem_grid.lowland_mae_vi m]. Chrome đạt #stat[#vi(bp.overview_rotate_pan.after_avgFps) FPS] toàn cảnh, #stat[#vi(bp.historical_flood_replay_damrey.after_avgFps) FPS] tái hiện lũ.
                - #stat[#m.standardization.hypothesis_labels.h2:] Khoanh vùng rốn lũ nâng IoU từ ≤ #m.sar_iou.global_bathtub_max_iou_vi% lên #stat[#m.sar_iou.rp50_unfiltered_iou_vi%], còn HAND cắt tốt ngập ảo vùng núi.
                - #stat[#m.standardization.hypothesis_labels.h3:] RF đạt F1 #vi(m.ml.rf_f1), chưa vượt ngưỡng cao độ (#vi(m.ml.elev_le_5m_f1)) ở vùng Nam.
              ]
            ],
            block(
              width: 100%,
              fill: rgb("#F8FAFC"),
              stroke: (left: 5.5pt + pill-navy, rest: 1.4pt + rgb("#CBD5E1")),
              radius: 8pt,
              inset: (x: 14pt, y: 11pt),
            )[
              #text(size: 36pt)[
                1. Bổ sung mặt nạ Sentinel-1 10 m gốc, dữ liệu lũ 11/2025 và quy đổi mốc VN2000.
                2. Thử nghiệm dòng chảy 2D hạ lưu, đo điện thoại thật và khảo sát học sinh.
              ]
            ],
            block(
              width: 100%,
              inset: (x: 10pt, y: 6pt),
            )[
              #line(length: 100%, stroke: 1.2pt + rgb("#CBD5E1"))
              #v(6pt)
              #text(size: 29.5pt, fill: rgb("#334155"))[
                #set par(leading: 0.42em, spacing: 0.24em)
                *Tài liệu tham khảo chính:*
                #bibliography("refs.bib", style: "ieee-vi.csl", title: none)
                #v(5pt)
                *Lời cảm ơn:* Em xin cảm ơn cô Nguyễn Thị Hồng Gấm đã hướng dẫn cùng các nguồn dữ liệu mở ESA, NASA, FABDEM, GEBCO, HydroATLAS và Open-Meteo.
              ]
            ],
          )
        ],
      )
    ]
  ],
)
