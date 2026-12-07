// Poster trưng bày KHKT — Bố cục 3 cột cao đồng đều 120 cm (40 cm | 80 cm | 40 cm)
// Kích thước tổng: 160 cm × 120 cm | Tối ưu cân đối & dễ đọc từ khoảng cách 1,5–2 m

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
  size: 24.5pt,
  fill: rgb("#0F172A"),
  lang: "vi",
)

#set par(justify: false, leading: 0.52em, spacing: 0.44em)
#set list(spacing: 0.40em, body-indent: 0.55em, marker: text(fill: rgb("#0369A1"), weight: "bold")[▪])
#set enum(spacing: 0.40em, body-indent: 0.55em)
#set table(
  inset: (x: 10pt, y: 8pt),
  stroke: 0.9pt + rgb("#93C5FD"),
)
#show table: set par(justify: false)

// Bảng màu thống nhất: 1 màu nhấn duy nhất (accent-num) cho số liệu quan trọng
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
    inset: (top: 19pt),
  )[
    #block(
      width: 100%,
      height: if height == auto { auto } else { 100% },
      fill: fill-color,
      stroke: 2.4pt + border-color,
      radius: 11pt,
      inset: (top: 32pt, bottom: inset-bottom, x: 18pt),
    )[
      #align(top + left)[#body]
    ]
    #place(top + center, dy: -19pt)[
      #block(
        fill: pill-color,
        stroke: 2pt + white,
        radius: 18pt,
        inset: (x: 24pt, y: 7pt),
      )[
        #text(size: 24.5pt, weight: "bold", fill: white, tracking: 0.4pt)[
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
  inset: (x: 8pt, y: 7pt),
)[
  #align(center)[
    #text(size: 18pt, fill: rgb("#475569"), weight: "bold")[#label] \
    #text(size: 22pt, fill: accent-num, weight: "bold")[#val]
  ]
]

// ============================================================================
// BỐ CỤC 3 CỘT CAO ĐỒNG ĐỀU 120 cm:
//   CỘT TRÁI:  40 cm × 120 cm
//   CỘT GIỮA:  80 cm × 120 cm
//   CỘT PHẢI:  40 cm × 120 cm
// Tổng khổ trang: 160 cm × 120 cm (mỗi cột có viền khung 0,65 cm đều 4 cạnh)
// ============================================================================
#grid(
  columns: (40cm, 80cm, 40cm),
  column-gutter: 0pt,
  rows: (120cm,),

  // ==========================================================================
  // 1. CỘT TRÁI (40 cm × 120 cm) — TẠI SAO QUAN TRỌNG, VẤN ĐỀ, CÂU HỎI & VÙNG NGHIÊN CỨU
  // ==========================================================================
  block(width: 40cm, height: 120cm, inset: 0.65cm)[
    #nebula-panel(
      height: 100%,
      radius: 10pt,
      inset: (x: 16pt, y: 15pt),
    )[
      #set text(size: 24.5pt)
      #set par(leading: 0.50em, spacing: 0.42em)
      #grid(
        rows: (auto, 0.95fr, 1.05fr),
        row-gutter: 13pt,

        // Ô TẠI SAO QUAN TRỌNG?
        block(
          width: 100%,
          fill: soft-blue,
          stroke: 2.4pt + panel-blue,
          radius: 10pt,
          inset: (x: 18pt, y: 14pt),
        )[
          #text(size: 25.5pt, weight: "bold", fill: panel-dark)[TẠI SAO QUAN TRỌNG?] \
          #v(4pt)
          #text(size: 24pt, fill: rgb("#0F172A"))[
            - *Người dùng mục tiêu:* Người dân vùng trũng, cán bộ phòng chống thiên tai cơ sở và giáo viên/học sinh STEM.
            - *Giá trị thực tiễn:* Thay thế phần mềm GIS/thủy lực phức tạp (QGIS, HEC-RAS) bằng bản đồ WebGIS 3D nhẹ, mở tức thì ngay trên trình duyệt.
          ]
        ],

        // THẺ 1: VẤN ĐỀ & BỐI CẢNH
        khtk-card("1. Vấn đề & Bối cảnh")[
          #grid(
            rows: (auto, auto, 1fr, auto),
            row-gutter: 10pt,
            [
              - *Địa hình dốc Khánh Hòa mới:* Diện tích > #stat[8.500 km²] (#stat[65] ĐVHC) chuyển tiếp nhanh từ đỉnh núi > #stat[2.060 m] xuống đồng bằng ven biển; bão Damrey (11/2017) đẩy đỉnh lũ Đồng Trăng lên #stat[12,18 m].
              - *Khoảng trống công cụ:* Bản đồ 2D thiếu trực quan độ dốc; mô phỏng dâng nước phẳng (_bathtub_) gây ngập ảo nghiêm trọng tại các thung lũng kín trên núi.
              - *Giải pháp cốt lõi:* Ràng buộc chỉ số *HAND* kết hợp tràn bờ liên thông *Priority-Flood* trên nền WebGL nhẹ giúp cắt bỏ ngập ảo vùng cao.
            ],
            grid(
              columns: (1fr, 1fr, 1fr),
              column-gutter: 8pt,
              kpi-chip("Quy mô vùng", "> 8.500 km² • 65 ĐVHC"),
              kpi-chip("Biên độ địa hình", "> 2.060 m → Biển"),
              kpi-chip("Đỉnh lũ Damrey", "12,18 m (Đồng Trăng)"),
            ),
            align(center + horizon)[
              #block(width: 100%, stroke: 1.5pt + rgb("#CBD5E1"), radius: 8pt, clip: true)[
                #image("assets/problem_bathtub_vs_hand.png", width: 100%)
              ]
            ],
            align(center)[
              #text(size: 19.5pt, style: "italic", fill: rgb("#475569"))[
                Hình 1: Ngập ảo khi dâng nước phẳng (A) và cách triệt tiêu bằng HAND + tràn bờ liên thông (B).
              ]
            ],
          )
        ],

        // THẺ 2: CÂU HỎI, GIẢ THUYẾT & VÙNG NGHIÊN CỨU
        khtk-card("2. Câu hỏi, Giả thuyết & Vùng NC")[
          #grid(
            rows: (auto, 1fr, auto),
            row-gutter: 10pt,
            block(
              width: 100%,
              fill: soft-blue,
              stroke: 1.4pt + rgb("#BFDBFE"),
              radius: 8pt,
              inset: (x: 15pt, y: 14pt),
            )[
              #text(size: 25pt)[
                *Câu hỏi nghiên cứu:* Liệu bản đồ web 3D nhẹ kết hợp HAND + tràn bờ liên thông có giảm ngập ảo so với dâng nước phẳng và hỗ trợ phân loại ngập?

                #v(7pt)
                *Ba giả thuyết kiểm chứng:*
                - *H1 (Nén & sai số):* Hạ mẫu #stat[30 m] bằng số nguyên 16-bit giảm mạnh dung lượng, giữ sai số đồng bằng < #stat[1 m].
                - *H2 (HAND + liên thông):* Đạt IoU cao hơn mức tốt nhất của dâng phẳng khi đối chiếu ảnh radar Sentinel-1A.
                - *H3 (Học máy):* Rừng ngẫu nhiên đạt F1 cao hơn có ý nghĩa thống kê so với luật ngưỡng đơn.
              ]
            ],
            align(center + horizon)[
              #block(width: 97%, stroke: 1.5pt + rgb("#CBD5E1"), radius: 8pt, clip: true)[
                #image("assets/study_area_map.png", width: 100%)
              ]
            ],
            align(center)[
              #text(size: 19.5pt, style: "italic", fill: rgb("#475569"))[
                Hình 2: Vùng nghiên cứu tỉnh Khánh Hòa mới (địa hình kép, sông cấp ≥ 3, 10 hồ, 12 trạm và 3 khối Bắc–Trung–Nam).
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
      #set text(size: 24.5pt)
      #set par(leading: 0.50em, spacing: 0.40em)
      #grid(
        rows: (auto, auto, 1.24fr, 0.85fr, auto),
        row-gutter: 12pt,

        // --- ĐẦU ĐỀ TÀI ---
        block(
          width: 100%,
          fill: white.transparentize(8%),
          stroke: 2.2pt + rgb("#3B5998"),
          radius: 11pt,
          inset: (x: 24pt, y: 14pt),
        )[
          #align(center)[
            #text(size: 24pt, weight: "bold", fill: pill-navy, tracking: 1.2pt)[
              CUỘC THI NGHIÊN CỨU KHOA HỌC KỸ THUẬT • NĂM 2026
            ]
            #v(4pt)
            #text(size: 44pt, weight: "bold", fill: panel-dark, tracking: 0.2pt)[
              FVM 3D — BẢN ĐỒ ĐỊA HÌNH 3D, SÔNG NGÒI VÀ MINH HỌA VÙNG NGẬP TẠI KHÁNH HÒA
            ]
            #v(5pt)
            #text(size: 27pt, weight: "bold", fill: accent-num)[
              Giảm ngập ảo vùng dốc bằng chỉ số HAND & tràn bờ liên thông trên nền WebGL nhẹ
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
                text(size: 24pt, fill: white)[*Thực hiện:* Võ Nguyễn Hoàng Anh],
                text(size: 24pt, fill: gold)[*Khoa học Trái đất & Môi trường • 65 ĐVHC*],
                text(size: 24pt, fill: white)[*Hướng dẫn:* Nguyễn Thị Hồng Gấm],
              )
            ]
          ]
        ],

        // --- 3. QUY TRÌNH NGHIÊN CỨU ---
        khtk-card("3. Quy trình: Dữ liệu DEM → HAND → Priority-Flood → Kiểm định SAR", height: auto, inset-bottom: 10pt)[
          #align(center)[
            #image("assets/method_workflow.png", width: 92%)
          ]
        ],

        // --- 4. KẾT QUẢ CHÍNH: SO SÁNH BẢN ĐỒ THẬT + ĐỐI CHIẾU SENTINEL-1A ---
        khtk-card("4. Kết quả chính: Giảm ngập ảo khi đối chiếu Sentinel-1A SAR & 20 điểm thực địa")[
          #grid(
            columns: (1.28fr, 0.94fr),
            column-gutter: 18pt,
            align: horizon,
            [
              #block(stroke: 1.6pt + rgb("#93C5FD"), radius: 8pt, clip: true)[
                #image("assets/bathtub_vs_hand_real_map.png", width: 100%)
              ]
              #v(4pt)
              #align(center)[
                #text(size: 19.5pt, style: "italic", fill: rgb("#334155"))[
                  Hình 3: Địa hình thật Nha Trang – Diên Khánh: Dâng phẳng ≤ 5 m (trái) vs Lọc HAND ≤ 20 m + liên thông (phải).
                ]
              ]
              #v(8pt)
              #block(stroke: 1.6pt + rgb("#93C5FD"), radius: 8pt, clip: true)[
                #image("assets/sar_overlay_validation.png", width: 100%)
              ]
              #v(4pt)
              #align(center)[
                #text(size: 19.5pt, style: "italic", fill: rgb("#334155"))[
                  Hình 4: Chồng lớp RP50 (chưa lọc HAND: IoU = 31,77%) lên 4 đa giác Sentinel-1A; khi lọc thêm HAND đạt 32,87%–35,13%.
                ]
              ]
            ],
            [
              #block(stroke: 1.6pt + rgb("#93C5FD"), radius: 8pt, clip: true)[
                #image("assets/iou_comparison_chart.png", width: 100%)
              ]
              #v(12pt)
              #block(
                width: 100%,
                fill: ok-bg,
                stroke: 2pt + ok-green,
                radius: 9pt,
                inset: (x: 16pt, y: 13pt),
              )[
                #align(center)[
                  #text(size: 25pt, weight: "bold", fill: rgb("#14532D"))[
                    IoU: #text(fill: accent-num)[32,9%–35,1%] (RP50 + lọc HAND) \
                    & #text(fill: accent-num)[31,8%] (RP50 chưa lọc) vs #text(fill: rgb("#991B1B"))[12,7%] (Dâng phẳng)
                  ]
                ]
              ]
              #v(12pt)
              #block(
                width: 100%,
                fill: soft-blue,
                stroke: (left: 5.5pt + panel-blue, rest: 1.2pt + rgb("#BFDBFE")),
                radius: 8pt,
                inset: (x: 16pt, y: 14pt),
              )[
                #text(size: 24pt)[
                  - *Ủng hộ H2:* Lọc HAND ≤ 20 m → ≤ 5 m nâng IoU lên #stat[32,9%–35,1%] (gấp #stat[2,6–2,8×] dâng phẳng #stat[12,7%]) và Độ chuẩn xác từ #stat[39,7%] lên #stat[48,9%].
                  - *Kiểm chứng bổ sung:* Khớp #stat[16/17] điểm hạ lưu trong 20 điểm xung yếu thực địa (loại #stat[3/3] điểm đồi HAND 48–83 m); đối chiếu đỉnh lũ đa năm #stat[2010–2022] tại 9 trạm.
                  - *Lý giải IoU trung thực:* Ảnh Sentinel-1A (05/11/2017) chụp lúc nước bắt đầu rút (lệch pha đỉnh RP50) và 4 đa giác tham chiếu được khái quát hóa.
                ]
              ]
            ],
          )
        ],

        // --- 5. KẾT QUẢ PHỤ (2 CỘT: H1 & H3) ---
        grid(
          columns: (1.02fr, 1.04fr),
          column-gutter: 16pt,

          khtk-card("5a. Nén dữ liệu & Sai số hạ mẫu (123,7 m vs FABDEM 30 m)")[
            #grid(
              rows: (auto, 1fr, auto, auto),
              row-gutter: 7pt,
              grid(
                columns: (1.04fr, 1fr),
                column-gutter: 12pt,
                align: horizon,
                [
                  #text(size: 20.5pt)[
                    #table(
                      columns: (1.28fr, 1.02fr),
                      align: (left, center),
                      fill: (_, y) => if y == 0 { pill-navy } else if y == 2 { ok-bg } else { soft-blue },
                      table.header(
                        text(fill: white, weight: "bold")[Định dạng DEM], text(fill: white, weight: "bold")[Dung lượng]
                      ),
                      [2 GeoTIFF gốc 30 m], [*37,5 MiB*],
                      [*Lưới 4× vi sai 0,1 m*], [*2,34 MB* (-94%)],
                    )
                  ]
                  #v(5pt)
                  #text(size: 20.5pt)[
                    Hạ mẫu khối 4× rút #stat[37,5 MiB] còn #stat[2,34 MB]. Đồng bằng sai số #stat[0,28 m]; núi dốc sai số #stat[9,86 m] → vùng dốc mang tính minh họa.
                  ]
                ],
                [
                  #text(size: 20.5pt)[
                    #table(
                      columns: (1.58fr, 0.54fr, 0.72fr),
                      align: (left, center, center),
                      fill: (_, y) => if y == 0 { pill-navy } else if y == 1 { ok-bg } else if calc.odd(y) {
                        soft-blue
                      } else { white },
                      table.header(
                        text(fill: white, weight: "bold")[Phân vùng (2.903)],
                        text(fill: white, weight: "bold")[Mẫu],
                        text(fill: white, weight: "bold")[MAE (m)],
                      ),
                      [*Đồng bằng (< 15 m)*], [199], [*0,28*],
                      [Ven dẫn (HAND ≤ 5)], [418], [2,21],
                      [Núi dốc (≥ 25°)], [538], [*9,86*],
                      [*Toàn đất liền*], [*2.903*], [*5,64*],
                    )
                  ]
                ],
              ),
              align(center + horizon)[
                #block(width: 96%, stroke: 1.5pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                  #image("assets/dem_elevation.png", width: 100%)
                ]
              ],
              align(center)[
                #text(size: 18pt, style: "italic", fill: rgb("#475569"))[
                  Hình 5: Bản đồ độ cao số NASADEM 30 m (trái) & phân bố cao trình (đồng bằng < 20 m vs núi > 500 m, phải).
                ]
              ],
              block(
                width: 100%,
                fill: ok-bg,
                stroke: 1.5pt + ok-green,
                radius: 7pt,
                inset: (x: 12pt, y: 7pt),
              )[
                #align(center)[
                  #text(size: 20.5pt, weight: "bold", fill: rgb("#14532D"))[
                    ✓ Đạt H1 nâng cao: Dung lượng 2,34 MB (-94%) • Sai số đồng bằng 0,28 m (< 1 m)
                  ]
                ]
              ],
            )
          ],

          khtk-card("5b. Rừng ngẫu nhiên & Luật đơn (Tập kiểm tra Nam)")[
            #grid(
              rows: (auto, auto, 1fr, auto),
              row-gutter: 7pt,
              text(size: 21.5pt)[
                #table(
                  columns: (1.72fr, 0.62fr, 0.68fr, 0.58fr, 0.58fr),
                  align: (left, center, center, center, center),
                  fill: (_, y) => if y == 0 { pill-navy } else if calc.odd(y) { soft-blue } else { white },
                  table.header(
                    text(fill: white, weight: "bold")[Phương pháp (61.037 ô)],
                    text(fill: white, weight: "bold")[Đúng],
                    text(fill: white, weight: "bold")[Chuẩn],
                    text(fill: white, weight: "bold")[Phủ],
                    text(fill: white, weight: "bold")[F1],
                  ),
                  [Luật `HAND ≤ 5 m`], [82,2%], [3,5%], [94,5%], [0,068],
                  [Luật `cao độ ≤ 5 m`], [95,9%], [12,7%], [85,9%], [*0,222*],
                  [Hồi quy Logistic], [98,3%], [13,5%], [29,0%], [0,184],
                  [*Rừng ngẫu nhiên (60 cây)*], [*98,2%*], [*15,9%*], [37,6%], [*0,224*],
                )
              ],
              text(size: 21pt)[
                Ô ngập chỉ chiếm #stat[0,68%] (mất cân bằng lớp mạnh) khiến Accuracy đạt #stat[98,2%] nhưng Precision chỉ #stat[3,5–15,9%]. Trên tập Nam, F1 = #stat[0,224] vs #stat[0,222] (cao độ ≤ 5 m), PR-AUC = #stat[0,133] vs #stat[0,097].
              ],
              align(horizon)[
                #block(
                  width: 100%,
                  fill: soft-blue,
                  stroke: (left: 5pt + panel-blue, rest: 1.2pt + rgb("#BFDBFE")),
                  radius: 8pt,
                  inset: (x: 14pt, y: 11pt),
                )[
                  #text(size: 20.5pt)[
                    - *Khoảng tin cậy 95% (384 khối không gian):* Rừng ngẫu nhiên đạt F1 = #stat[0,208] `[0,058–0,353]`, giao phủ hoàn toàn ngưỡng cao độ đơn.
                    - *Kiểm định chéo 3 vùng (LORO-CV):* Vùng Trung đạt F1 = #stat[0,399] (PR-AUC #stat[0,405]); vùng Bắc đạt F1 = #stat[0,494] (PR-AUC #stat[0,466]), vượt luật cao độ (#stat[0,325] & #stat[0,261]).
                    - *Minh bạch ứng dụng:* Đầu ra trên web chỉ hiển thị *mức nguy cơ tương đối*; mô hình 1D học máy (NSE âm từ +24h) đã tắt để ưu tiên chuỗi vật lý.
                  ]
                ]
              ],
              align(bottom)[
                #block(
                  width: 100%,
                  fill: warn-bg,
                  stroke: 1.5pt + warn-border,
                  radius: 7pt,
                  inset: (x: 12pt, y: 7pt),
                )[
                  #align(center)[
                    #text(size: 21pt, weight: "bold", fill: warn-amber)[
                      ! Chưa ủng hộ H3: Chênh lệch F1 = 0,002 không có ý nghĩa thống kê
                    ]
                  ]
                ]
              ],
            )
          ],
        ),

        // --- THUẬT NGỮ CỐT LÕI (NẰM GỌN TRONG CỘT GIỮA 80 CM) ---
        block(
          width: 100%,
          fill: white,
          stroke: 2.2pt + card-border,
          radius: 10pt,
          inset: (x: 16pt, y: 11pt),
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
                #text(size: 22pt, weight: "bold", fill: gold)[THUẬT NGỮ]\
                #text(size: 20.5pt, weight: "bold", fill: white)[CỐT LÕI]
              ]
            ],
            text(size: 20pt, fill: rgb("#0F172A"))[
              #set par(leading: 0.44em, spacing: 0.25em)
              #grid(
                columns: (1fr, 1fr, 1fr, 1fr),
                column-gutter: 14pt,
                row-gutter: 8pt,
                [• *DEM kép:* Kết hợp FABDEM (đất trần) & NASADEM (bề mặt có tán phủ).],
                [• *HAND:* Cao độ tương đối so với mặt nước lòng dẫn gần nhất.],
                [• *Priority-Flood:* Tràn bờ liên thông 8 hướng cắt bỏ trũng kín tách biệt.],
                [• *Dâng phẳng:* Tô ngập mọi ô dưới mức nước, dễ tạo ngập ảo vùng cao.],

                [• *Sentinel-1A SAR:* Ảnh radar xuyên mây băng C tách mặt nước ngập thực tế.],
                [• *IoU:* Tỷ lệ giao trên hợp giữa vùng mô phỏng và vùng radar thực.],
                [• *MAE / F1:* Sai số tuyệt đối TB (m); trung bình điều hòa Chuẩn xác – Phủ.],
                [• *RP50 / VN2000:* Kịch bản lũ chu kỳ 50 năm; hệ quy chiếu cao độ quốc gia.],
              )
            ],
          )
        ],
      )
    ]
  ],

  // ==========================================================================
  // 3. CỘT PHẢI (40 cm × 120 cm) — SẢN PHẨM WEBGIS + LINK TRẢI NGHIỆM, HẠN CHẾ & KẾT LUẬN
  // ==========================================================================
  block(width: 40cm, height: 120cm, inset: 0.65cm)[
    #nebula-panel(
      height: 100%,
      radius: 10pt,
      inset: (x: 16pt, y: 15pt),
    )[
      #set text(size: 24.5pt)
      #set par(leading: 0.50em, spacing: 0.40em)
      #grid(
        rows: (1.33fr, 0.71fr, 0.96fr),
        row-gutter: 13pt,

        // THẺ 6: GIAO DIỆN WEBGIS 3D (MÁY TÍNH, LŨ LỊCH SỬ & ĐIỆN THOẠI) + LINK TRẢI NGHIỆM
        khtk-card("6. Sản phẩm WebGIS 3D & Link trải nghiệm")[
          #grid(
            rows: (auto, auto, 1fr, auto, auto),
            row-gutter: 8pt,

            // Hàng 1: (a) Toàn cảnh 3D & (b) Tái hiện lũ lịch sử 3D (cùng tỉ lệ 1.60)
            grid(
              columns: (1fr, 1fr),
              column-gutter: 10pt,
              [
                #block(width: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                  #image("assets/ui_map3d_overview.jpg", width: 100%)
                ]
                #v(2pt)
                #align(center)[#text(size: 18pt, weight: "bold", fill: panel-dark)[(a) Toàn cảnh 3D 65 ĐVHC (60 FPS)]]
              ],
              [
                #block(width: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                  #image("assets/ui_historical_flood_replay.jpg", width: 100%)
                ]
                #v(2pt)
                #align(center)[#text(size: 18pt, weight: "bold", fill: panel-dark)[(b) Tái hiện lũ lịch sử 3D (2017•18•25)]]
              ],
            ),

            // Hàng 2: (c) & (d) tỉ lệ (1.86 : 2.21) để cao bằng nhau tuyệt đối, to rõ
            grid(
              columns: (1.86fr, 2.21fr),
              column-gutter: 10pt,
              [
                #block(width: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                  #image("assets/ui_monitoring_dashboard.jpg", width: 100%)
                ]
                #v(2pt)
                #align(center)[#text(size: 18pt, weight: "bold", fill: panel-dark)[(c) Bảng Giám Sát 43 điểm]]
              ],
              [
                #block(width: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                  #image("assets/ui_hydro_stations_grid.jpg", width: 100%)
                ]
                #v(2pt)
                #align(center)[#text(size: 18pt, weight: "bold", fill: panel-dark)[(d) 9 trạm (Mô phỏng giả lập)]]
              ],
            ),

            // Hàng 3: (e) River Studio 3D + (f) Giao diện điện thoại (2 màn hình) + Link WebGIS 3D
            align(horizon)[
              #grid(
                columns: (1.28fr, 0.90fr, 1.15fr),
                column-gutter: 10pt,
                align: horizon,
                [
                  #block(width: 100%, stroke: 1.6pt + rgb("#93C5FD"), radius: 7pt, clip: true)[
                    #image("assets/ui_river_studio.jpg", width: 100%)
                  ]
                  #v(2pt)
                  #align(center)[#text(size: 17.5pt, weight: "bold", fill: panel-dark)[(e) River Studio 3D (DEM 30 m)]]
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
                  #align(center)[#text(size: 17.5pt, weight: "bold", fill: panel-dark)[(f) Điện thoại (`< 640 px`)]]
                ],
                block(
                  width: 100%,
                  fill: soft-blue,
                  stroke: 3.4pt + panel-blue,
                  radius: 11pt,
                  inset: (x: 10pt, y: 18pt),
                )[
                  #align(center)[
                    #block(
                      fill: pill-navy,
                      radius: 14pt,
                      inset: (x: 14pt, y: 6pt),
                    )[
                      #text(size: 19pt, weight: "bold", fill: gold, tracking: 0.3pt)[
                        TRẢI NGHIỆM WEBGIS 3D
                      ]
                    ]
                    #v(12pt)
                    #block(
                      width: 100%,
                      fill: white,
                      stroke: 2.4pt + card-border,
                      radius: 9pt,
                      inset: (x: 6pt, y: 14pt),
                    )[
                      #align(center)[
                        #link("https://fvm-nu.vercel.app/")[
                          #text(size: 24.5pt, weight: "bold", fill: panel-blue)[
                            https://fvm-nu.vercel.app/
                          ]
                        ]
                      ]
                    ]
                    #v(10pt)
                    #text(size: 18pt, weight: "bold", fill: panel-dark)[
                      Mở trực tiếp trên PC & Điện thoại
                    ]
                  ]
                ],
              )
            ],

            align(center)[
              #text(size: 18.5pt, style: "italic", fill: rgb("#475569"))[
                Hình 6: Giao diện FVM 3D (`60 FPS`): Toàn cảnh 3D (a), Tái hiện lũ lịch sử 72h (b), Giám sát & 9 trạm (c–d), River Studio (e), Điện thoại (f).
              ]
            ],

            // Tính năng & Kiểm thử
            block(
              width: 100%,
              fill: soft-blue,
              stroke: (left: 5pt + panel-blue, rest: 1.2pt + rgb("#BFDBFE")),
              radius: 8pt,
              inset: (x: 13pt, y: 9pt),
            )[
              #text(size: 22.5pt)[
                - *Tính năng cốt lõi:* Địa hình 3D #stat[1–3×], cắt biên phẳng, Giám sát #stat[32] trạm & #stat[10] hồ, River Studio 3D, *Tái hiện lũ lịch sử 3D* (`2017•2018•2025`, tràn sông + mưa đọng trũng kín #stat[72h]) và *tối ưu điện thoại* (`< 640 px`, đơn nhiệm tránh che bản đồ).
                - *Kiểm thử (07/12/2026):* Đạt #stat[21/21] nhóm chức năng (#stat[621] khẳng định), #stat[0] lỗi TypeScript; FPS trình duyệt thực tế và điểm SUS chưa đo ngoài thực địa.
              ]
            ],
          )
        ],

        // THẺ 7: HẠN CHẾ & RỦI RO SỬ DỤNG
        khtk-card(
          "7. Hạn chế & Phạm vi sử dụng (Cần lưu ý)",
          fill-color: warn-bg,
          border-color: warn-border,
          pill-color: warn-amber,
          inset-bottom: 14pt,
        )[
          #set list(marker: text(fill: warn-amber, weight: "bold")[!], spacing: 0.52em)
          #align(horizon)[
            #text(size: 24.5pt)[
              - *Chưa đo trình duyệt & người dùng:* Chưa đo FPS, bộ nhớ trình duyệt và chưa khảo sát SUS trên người dùng thật (mới có quy trình).
              - *Độ phân giải & dự báo:* Lưới #stat[123,7 m] / #stat[92,8 m] chưa giải cống hay nước nông 2D; mô hình 1D có NSE âm từ +24h nên đã loại khỏi kết quả.
              - *Kiểm định & mốc đo:* Mới có 1 trận Sentinel-1A (4 đa giác khái quát); #stat[20/32] điểm lệch > #stat[15 m] do thiếu mốc VN2000.
              - *Khuyến nghị:* FABDEM cấp phép `CC BY-NC-SA 4.0`. Công cụ chỉ phục vụ học tập – tham khảo, không thay thế bản tin KTTV.
            ]
          ]
        ],

        // THẺ 8: KẾT LUẬN, HƯỚNG PHÁT TRIỂN & THAM KHẢO
        khtk-card("8. Kết luận, Hướng phát triển & Tham khảo")[
          #grid(
            rows: (auto, auto, 1fr),
            row-gutter: 11pt,
            block(
              width: 100%,
              fill: soft-blue,
              stroke: 1.4pt + rgb("#BFDBFE"),
              radius: 8pt,
              inset: (x: 15pt, y: 12pt),
            )[
              #text(size: 24.5pt)[
                *Kết luận tổng hợp:*
                - Hoàn thiện nguyên mẫu WebGIS FVM 3D chạy trình duyệt cho tỉnh Khánh Hòa mới.
                - *#underline[*H2 được ủng hộ:*]* HAND + liên thông đạt IoU #stat[32,9%–35,1%] (chưa lọc #stat[31,8%]) vs #stat[12,7%] dâng phẳng.
                - *#underline[*H1 đạt nâng cao:*]* Nhẹ #stat[2,34 MB], đồng bằng #stat[0,28 m], núi dốc giảm còn #stat[9,86 m].
                - *#underline[*H3 chưa được ủng hộ:*]* Rừng ngẫu nhiên đạt F1 #stat[0,224] vs #stat[0,222] (chênh không có ý nghĩa).
              ]
            ],
            block(
              width: 100%,
              fill: rgb("#F8FAFC"),
              stroke: (left: 5pt + pill-navy, rest: 1.2pt + rgb("#CBD5E1")),
              radius: 8pt,
              inset: (x: 15pt, y: 12pt),
            )[
              #text(size: 24pt)[
                *Hướng phát triển:*
                - (1) Bổ sung chuỗi mưa – lũ thực đo nhiều năm, ảnh SAR 10 m và mốc VN2000.
                - (2) Nâng cấp LiDAR/UAV & mô phỏng nước nông 2D cho đô thị/hạ lưu.
                - (3) Đo FPS trình duyệt thực tế và khảo sát mức độ hài lòng người dùng (SUS).
              ]
            ],
            align(bottom)[
              #line(length: 100%, stroke: 1.2pt + rgb("#CBD5E1"))
              #v(6pt)
              #text(size: 20.5pt, fill: rgb("#334155"))[
                *Tài liệu tham khảo chọn lọc:*
                [1] Thủ tướng CP, _QĐ 05/2020/QĐ-TTg_.
                [2] IFRC, _Typhoon Damrey_, 2017.
                [3] Nobre et al., _HAND_, J. Hydrol., 2011.
                [5] Hawker et al., _FABDEM 30 m_, ERL, 2022.
                [9] ESA, _Sentinel-1A SAR (05/11/2017)_.
                [11] Barnes et al., _Priority-Flood_, 2014. \
                #v(4pt)
                *Lời cảm ơn:* Cảm ơn cô Nguyễn Thị Hồng Gấm hướng dẫn cùng các nguồn dữ liệu mở ESA, NASA, FABDEM, GEBCO, HydroATLAS và Open-Meteo.
              ]
            ],
          )
        ],
      )
    ]
  ],
)
