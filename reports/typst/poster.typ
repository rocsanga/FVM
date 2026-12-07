// Poster trưng bày KHKT — Bố cục Bảng trưng bày 3 cánh (Cánh trái — Tấm giữa nhô cao — Cánh phải)
// Kích thước tổng: 120 cm × 90 cm | Đồng bộ 100% với Báo cáo chính (main.typ) & Sổ nhật ký (so_nhat_ky.typ)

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
  size: 24pt,
  fill: rgb("#0F172A"),
  lang: "vi",
)

#set par(justify: false, leading: 0.52em, spacing: 0.50em)
#set list(spacing: 0.36em, body-indent: 0.55em, marker: text(fill: rgb("#0284C7"), weight: "bold")[▪])
#set enum(spacing: 0.36em, body-indent: 0.55em)
#set table(
  inset: (x: 10pt, y: 7pt),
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
#let warn-amber = rgb("#B45309")
#let warn-bg = rgb("#FFFBEB")
#let warn-border = rgb("#D97706")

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

#let khtk-card(
  title,
  height: 100%,
  fill-color: white,
  border-color: card-border,
  pill-color: pill-navy,
  body,
) = {
  block(
    width: 100%,
    height: height,
    inset: (top: 17pt),
  )[
    #block(
      width: 100%,
      height: if height == auto { auto } else { 100% },
      fill: fill-color,
      stroke: 2.2pt + border-color,
      radius: 10pt,
      inset: (top: 30pt, bottom: 15pt, x: 18pt),
    )[
      #align(top + left)[#body]
    ]
    #place(top + center, dy: -17pt)[
      #block(
        fill: pill-color,
        stroke: 1.8pt + white,
        radius: 16pt,
        inset: (x: 24pt, y: 7pt),
      )[
        #text(size: 23.5pt, weight: "bold", fill: white, tracking: 0.4pt)[
          #text(fill: gold)[♦] #h(6pt) #upper(title) #h(6pt) #text(fill: gold)[♦]
        ]
      ]
    ]
  ]
}

#let method-step(step-num, title, desc, fill-col, stroke-col) = {
  block(
    width: 100%,
    fill: fill-col,
    stroke: 1.5pt + stroke-col,
    radius: 8pt,
    inset: (x: 13pt, y: 10pt),
  )[
    #text(size: 21pt, weight: "bold", fill: panel-dark)[#step-num. #title] \
    #v(3pt)
    #text(size: 19pt, fill: rgb("#1E293B"))[#desc]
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
  // 1. CÁNH TRÁI (CAO 66.5 cm) — VẤN ĐỀ, CÂU HỎI & GIẢ THUYẾT
  // ==========================================================================
  nebula-panel(
    height: 66.5cm,
    radius: (top-left: 8pt, bottom-left: 8pt),
    inset: (x: 14pt, y: 14pt),
  )[
    #grid(
      rows: (1.17fr, 0.99fr),
      row-gutter: 12pt,

      // THẺ 1: ĐẶT VẤN ĐỀ & BỐI CẢNH
      khtk-card("1. Vấn đề & Bối cảnh nghiên cứu")[
        - *Địa hình dốc, lũ tập trung nhanh:* Tỉnh Khánh Hòa mới (65 ĐVHC, > 8.500 km#super[2]) chuyển tiếp đột ngột từ núi cao phía Tây (Hòn Giao > 2.060 m) xuống đồng bằng ven biển hẹp. Trong bão *Damrey (11/2017)*, mưa > 350 mm khiến đỉnh lũ Đồng Trăng đạt *12,18 m* (vượt BĐ3 1,18 m).
        - *Khoảng trống công cụ:* Bản đồ 2D phổ thông thiếu cảm nhận độ dốc; phương pháp *dâng nước phẳng (bathtub)* gây *ngập ảo tại các thung lũng kín trên núi* (Hình 1). Phần mềm chuyên ngành (QGIS, HEC-RAS) lại đòi hỏi chuyên môn và dữ liệu phức tạp.
        - *Luận điểm cốt lõi:* Kết hợp chỉ số cao độ tương đối so với lòng sông (*HAND*) và tràn bờ liên thông (*Priority-Flood*) trên bản đồ 3D nhẹ giúp giảm ngập ảo rõ rệt so với dâng phẳng.

        #v(8pt)
        #block(stroke: 1.3pt + rgb("#CBD5E1"), radius: 7pt, clip: true)[
          #image("assets/problem_bathtub_vs_hand.png", width: 100%)
        ]
        #v(4pt)
        #align(center)[
          #text(size: 18pt, style: "italic", fill: rgb("#475569"))[
            Hình 1: Minh họa ngập ảo ở thung lũng kín khi dâng phẳng (A) và cách khắc phục bằng ràng buộc HAND + tràn bờ liên thông (B).
          ]
        ]
      ],

      // THẺ 2: CÂU HỎI & GIẢ THUYẾT (SO SÁNH H1–H3)
      khtk-card("2. Câu hỏi & Giả thuyết kiểm chứng")[
        #grid(
          columns: (1fr, 0.72fr),
          column-gutter: 10pt,
          align: top,
          [
            *Câu hỏi nghiên cứu:* Liệu một bản đồ 3D nhẹ chạy trên trình duyệt kết hợp ràng buộc *HAND* và tràn bờ liên thông có giảm được ngập ảo so với dâng phẳng và hỗ trợ phân loại ngập tại vùng dốc?

            #v(6pt)
            *Ba giả thuyết so sánh (như Báo cáo):*
            - *H1 (Nén & sai số):* Hạ mẫu lưới 30 m kết hợp mã hóa `Int16 Base64` giảm mạnh dung lượng truyền tải so với GeoTIFF gốc mà vẫn giữ sai số đồng bằng phù hợp trực quan hóa cấp lưu vực.
            - *H2 (Thủy lực vs Dâng phẳng):* Mô hình có *HAND + liên thông* đạt chỉ số *IoU* cao hơn mức IoU tốt nhất của dâng nước phẳng (`bathtub`) khi đối chiếu ảnh *Sentinel-1 SAR*.
            - *H3 (Học máy vs Ngưỡng đơn biến):* Mô hình *Random Forest* đạt *F1* cao hơn các luật ngưỡng đơn lẻ (`HAND` hoặc `cao độ`) trên tập kiểm tra tách vùng.
          ],
          [
            #block(stroke: 1.2pt + rgb("#CBD5E1"), radius: 6pt, clip: true)[
              #image("assets/study_area_map.png", width: 100%)
            ]
            #v(3pt)
            #align(center)[
              #text(size: 16.5pt, style: "italic", fill: rgb("#475569"))[
                Hình 2: Vùng nghiên cứu (Dual-DEM, sông Strahler ≥ 3, 10 hồ, 12 trạm & chia tập Bắc–Trung–Nam).
              ]
            ]
          ],
        )
      ],
    )
  ],

  // ==========================================================================
  // 2. TẤM GIỮA (CAO TOÀN PHẦN 88.8 cm) — TIÊU ĐỀ, PHƯƠNG PHÁP & KẾT QUẢ CHÍNH
  // ==========================================================================
  nebula-panel(
    height: 88.8cm,
    radius: 8pt,
    inset: (x: 16pt, y: 16pt),
  )[
    #grid(
      rows: (auto, auto, 1.44fr, 0.76fr),
      row-gutter: 12pt,

      // --- ĐẦU ĐỀ TÀI ---
      block(
        width: 100%,
        fill: white.transparentize(12%),
        stroke: 2pt + rgb("#3B5998"),
        radius: 10pt,
        inset: (x: 20pt, y: 14pt),
      )[
        #align(center)[
          #text(size: 24pt, weight: "bold", fill: pill-navy, tracking: 1pt)[
            CUỘC THI NGHIÊN CỨU KHOA HỌC KỸ THUẬT • NĂM 2026
          ]
          #v(4pt)
          #text(size: 40pt, weight: "bold", fill: rgb("#0B2545"), tracking: 0.3pt)[
            FVM 3D — BẢN ĐỒ SÔNG NGÒI, ĐỊA HÌNH 3D VÀ HỆ THỐNG CẢNH BÁO LŨ LỤT TẠI KHÁNH HÒA
          ]
          #v(5pt)
          #text(size: 24pt, weight: "bold", fill: rgb("#1D4ED8"))[
            LĨNH VỰC: KHOA HỌC TRÁI ĐẤT VÀ MÔI TRƯỜNG • TỈNH KHÁNH HÒA MỚI (65 ĐVHC)
          ]
          #v(8pt)
          #block(
            width: 100%,
            fill: pill-navy,
            stroke: 1.5pt + rgb("#F59E0B"),
            radius: 8pt,
            inset: (x: 18pt, y: 8pt),
          )[
            #grid(
              columns: (1fr, 1fr, 1fr),
              align: (left, center, right),
              text(size: 22pt, fill: white)[*Người thực hiện:* Võ Nguyễn Hoàng Anh],
              text(size: 22pt, fill: gold)[*Nền tảng:* WebGIS 3D],
              text(size: 22pt, fill: white)[*Người hướng dẫn:* Nguyễn Thị Hồng Gấm],
            )
          ]
        ]
      ],

      // --- 3. PHƯƠNG PHÁP: HAI LƯỚI, HAND + PRIORITY-FLOOD, ĐỐI CHIẾU SAR ---
      khtk-card("3. Phương pháp: Hai lưới địa hình, HAND + Priority-Flood & Đối chiếu SAR", height: auto)[
        #grid(
          columns: (1fr, auto, 1fr, auto, 1fr),
          column-gutter: 8pt,
          align: horizon,
          method-step(
            "1",
            "Dữ liệu & Hai lưới",
            [Hợp nhất *FABDEM v1.2* (bỏ tán phủ), *NASADEM* (30 m), *GEBCO 2026* và *RiverATLAS*. Tách *lưới hiển thị 247,4 m* (1,94 MB, 2 lớp) cho WebGL và *lưới thủy lực 92,8 m* cho tính tràn bờ.],
            soft-blue,
            rgb("#3B82F6"),
          ),
          text(size: 32pt, weight: "bold", fill: panel-blue)[→],
          method-step(
            "2",
            "HAND + Priority-Flood & RF",
            [Duyệt hàng đợi ưu tiên 2 lượt trên lưới 92,8 m: tính *HAND* từ lòng dẫn, lan truyền liên thông 8 hướng và lọc *HAND ≤ 20 m*. Huấn luyện *Random Forest 60 cây* (chia khối Bắc–Trung–Nam).],
            rgb("#ECFEFF"),
            rgb("#06B6D4"),
          ),
          text(size: 32pt, weight: "bold", fill: panel-blue)[→],
          method-step(
            "3",
            "Kiểm định độc lập",
            [Đo sai số hạ mẫu trên *2.905* điểm; quét toàn bộ ngưỡng dâng phẳng (0,5–5,0 m) làm chuẩn đối chiếu với *4 đa giác Sentinel-1A SAR* (bão Damrey, 05/11/2017) và so sánh RF với luật đơn biến.],
            rgb("#F0FDF4"),
            ok-green,
          ),
        )
      ],

      // --- 4. KẾT QUẢ CHÍNH (HÌNH LỚN NHẤT Ở GIỮA POSTER) ---
      khtk-card("4. Kết quả chính: Giảm ngập ảo khi đối chiếu Sentinel-1 SAR (Damrey 2017)")[
        #grid(
          columns: (1.28fr, 0.92fr),
          column-gutter: 16pt,
          align: horizon,
          [
            #block(stroke: 1.5pt + rgb("#93C5FD"), radius: 8pt, clip: true)[
              #image("assets/sar_overlay_validation.png", width: 100%)
            ]
            #v(4pt)
            #align(center)[
              #text(size: 18.5pt, style: "italic", fill: rgb("#334155"))[
                Hình 3 (Hình 5 Báo cáo): Chồng lớp kịch bản thủy lực RP50 lên 4 đa giác tham chiếu bão Damrey 2017 từ ảnh Sentinel-1 SAR.
              ]
            ]
            #v(8pt)
            #block(
              width: 100%,
              fill: ok-bg,
              stroke: 1.5pt + ok-green,
              radius: 7pt,
              inset: (x: 14pt, y: 9pt),
            )[
              #align(center)[
                #text(size: 22pt, weight: "bold", fill: rgb("#14532D"))[
                  Kết quả đối chiếu chính: IoU = 31,8%–35,1% (HAND + liên thông)  vs  12,7% (Dâng phẳng tốt nhất)
                ]
              ]
            ]
          ],
          [
            #block(stroke: 1.5pt + rgb("#93C5FD"), radius: 8pt, clip: true)[
              #image("assets/iou_comparison_chart.png", width: 100%)
            ]
            #v(8pt)
            #block(
              width: 100%,
              fill: soft-blue,
              stroke: (left: 5pt + panel-blue, rest: 1pt + rgb("#BFDBFE")),
              radius: 7pt,
              inset: (x: 13pt, y: 10pt),
            )[
              #text(size: 21.5pt)[
                - *Ủng hộ giả thuyết H2:* Liên thông + lọc *HAND* đạt *IoU 31,8%–35,1%*, cao hơn *2,5–2,8 lần* mức dâng phẳng tốt nhất (*12,7%*) và tràn đồng đều (*9,4%*).
                - *Độ nhạy HAND:* Siết từ không lọc (31,8%) → *HAND ≤ 20 m* (32,9%) → *HAND ≤ 5 m* (35,1%) nâng Precision từ *39,7%* lên *48,9%*, cắt bỏ ngập ảo trên sườn núi.
                - *Lý giải trung thực mức IoU 31,8%–35,1%:* Ảnh Sentinel-1A chụp ngày 05/11/2017 khi nước bắt đầu rút (lệch pha đỉnh RP50), và 4 đa giác tham chiếu là hình bao khái quát hóa.
              ]
            ]
          ],
        )
      ],

      // --- 5. KẾT QUẢ PHỤ (2 CỘT GỌN) ---
      grid(
        columns: (1fr, 1.05fr),
        column-gutter: 14pt,

        khtk-card("5a. Sai số hạ mẫu lưới web 247,4 m vs FABDEM 30 m")[
          #text(size: 20.5pt)[
            #table(
              columns: (1.55fr, 0.55fr, 0.72fr, 0.72fr),
              align: (left, center, center, center),
              fill: (_, y) => if y == 0 { pill-navy } else if y == 1 { ok-bg } else if calc.odd(y) { soft-blue } else { white },
              table.header(
                text(fill: white, weight: "bold")[Phân vùng (2.905 điểm)],
                text(fill: white, weight: "bold")[Mẫu],
                text(fill: white, weight: "bold")[MAE (m)],
                text(fill: white, weight: "bold")[RMSE (m)],
              ),
              [*Đồng bằng thấp (< 15 m, < 2°)*], [202], [*0,49*], [*0,86*],
              [Ven dẫn nước (HAND ≤ 5 m)], [415], [3,13], [7,31],
              [Núi dốc (≥ 25°)], [535], [*14,12*], [18,05],
              [*Toàn bộ đất liền*], [*2.905*], [*8,87*], [*13,54*],
            )
          ]
          #v(4pt)
          #text(size: 20pt)[
            Hạ mẫu 8× giảm 2 lớp DEM (> 17 MB/lớp) còn *1,94 MB*; đồng bằng sai số *0,49 m* đủ cho quan sát lưu vực nhưng vẫn đáng kể so với ngập nông (0,5–1,5 m).
          ]
        ],

        khtk-card("5b. Học máy Random Forest vs Luật đơn giản (tập Nam)")[
          #text(size: 20.5pt)[
            #table(
              columns: (1.55fr, 0.68fr, 0.72fr, 0.65fr, 0.60fr),
              align: (left, center, center, center, center),
              fill: (_, y) => if y == 0 { pill-navy } else if calc.odd(y) { soft-blue } else { white },
              table.header(
                text(fill: white, weight: "bold")[Phương pháp (61.037 ô)],
                text(fill: white, weight: "bold")[Acc],
                text(fill: white, weight: "bold")[Prec],
                text(fill: white, weight: "bold")[Rec],
                text(fill: white, weight: "bold")[F1],
              ),
              [Luật `HAND ≤ 5 m`], [82,2%], [3,5%], [94,5%], [0,068],
              [Luật `cao độ ≤ 5 m`], [95,9%], [12,7%], [85,9%], [*0,222*],
              [Logistic Regression], [98,3%], [13,5%], [29,0%], [0,184],
              [*Random Forest (60 cây)*], [*98,2%*], [*15,9%*], [37,6%], [*0,224*],
            )
          ]
          #v(4pt)
          #text(size: 20pt)[
            RF đạt *ROC-AUC = 0,967* (Logistic: *0,972*), giảm ~3× báo động giả (829 vs 2.463 ô) nhưng *F1 = 0,224* gần ngang luật `cao độ ≤ 5 m` (*0,222*) → *H3 chưa được ủng hộ rõ rệt*.
          ]
        ],
      ),
    )
  ],

  // ==========================================================================
  // 3. CÁNH PHẢI (CAO 66.5 cm) — GIAO DIỆN, HẠN CHẾ NỔI BẬT, KẾT LUẬN & TLTK
  // ==========================================================================
  nebula-panel(
    height: 66.5cm,
    radius: (top-right: 8pt, bottom-right: 8pt),
    inset: (x: 14pt, y: 14pt),
  )[
    #grid(
      rows: (0.98fr, 0.94fr, 1.08fr),
      row-gutter: 12pt,

      // THẺ 6: GIAO DIỆN ỨNG DỤNG WEBGIS 3D
      khtk-card("6. Giao diện bản đồ 3D tương tác (Nguyên mẫu)")[
        #grid(
          columns: (1.12fr, 0.88fr),
          column-gutter: 10pt,
          align: center + horizon,
          [
            #block(stroke: 1.2pt + rgb("#CBD5E1"), radius: 6pt, clip: true)[
              #image("assets/web_app_full.jpg", width: 100%)
            ]
          ],
          [
            #block(stroke: 1.2pt + rgb("#CBD5E1"), radius: 6pt, clip: true)[
              #image("assets/web_map_clean.jpg", width: 100%)
            ]
          ],
        )
        #v(4pt)
        #align(center)[
          #text(size: 17.5pt, style: "italic", fill: rgb("#475569"))[
            Hình 4: Giao diện ứng dụng web FVM 3D (trái) và nền bản đồ 3D cắt biên phẳng ngoài tỉnh Khánh Hòa mới (phải).
          ]
        ]
        #v(5pt)
        - *Chức năng trực quan trên trình duyệt:* Bản đồ 3D phóng đại 1–3×, thời tiết Open-Meteo trực tuyến, hiển thị 32 điểm giám sát & 10 hồ chứa, mặt cắt địa hình 3D, minh họa vùng ngập liên thông, vẽ/chỉnh sửa tuyến sông 3D và minh họa 11 điểm trú ẩn / 20 điểm xung yếu.
        - *Kiểm thử & đo thực tế (06/12/2026):* Bộ kiểm thử phần mềm đạt *21/21 nhóm chức năng*, *0 lỗi TypeScript*. Các hàm lõi chạy ở mức dưới mili-giây trên Node.js; *SUS và FPS trình duyệt: chưa đo, nêu trong hướng phát triển*.
      ],

      // THẺ 7: HẠN CHẾ & RỦI RO SỬ DỤNG (HIỂN THỊ NỔI BẬT)
      khtk-card(
        "7. Hạn chế & Phạm vi sử dụng (Cần lưu ý)",
        fill-color: warn-bg,
        border-color: warn-border,
        pill-color: warn-amber,
      )[
        #set list(marker: text(fill: warn-amber, weight: "bold")[!])
        - *Chưa đo trình duyệt & người dùng:* Chưa đo tốc độ khung hình (FPS), bộ nhớ trên Chrome DevTools và *chưa thực hiện khảo sát SUS trên người dùng thật* (mới soạn quy trình & phiếu đồng ý).
        - *Độ phân giải & thủy lực:* Lưới 247,4 m và 92,8 m chưa phân giải cống thoát nước hay từng tuyến phố; chưa giải phương trình nước nông 2D. Thử nghiệm dự báo mực nước 1D dùng chuỗi tổng hợp từ mưa cho NSE âm từ +24h nên đã loại khỏi kết quả chính.
        - *Kiểm định & mốc trắc địa:* Mới đối chiếu 1 trận bão qua 4 đa giác khái quát hóa; 20/32 điểm trạm/hồ còn lệch > 15 m so với DEM do thiếu mốc thủy chuẩn VN2000; Đặc khu Trường Sa nằm ngoài khung DEM.
        - *Vai trò khuyến nghị:* FABDEM mang giấy phép phi thương mại `CC BY-NC-SA 4.0`. Đây là công cụ trực quan hóa học tập – tham khảo, *không thay thế* bản tin chính thức của cơ quan Khí tượng Thủy văn.
      ],

      // THẺ 8: KẾT LUẬN, HƯỚNG PHÁT TRIỂN & TÀI LIỆU THAM KHẢO
      khtk-card("8. Kết luận, Hướng phát triển & Tham khảo")[
        *Kết luận (Ủng hộ một phần luận điểm):*
        - Đã hoàn thiện nguyên mẫu bản đồ 3D tương tác *FVM 3D* chạy trên trình duyệt cho tỉnh Khánh Hòa mới. *H2 được ủng hộ:* ràng buộc *HAND + liên thông* nâng IoU lên *31,8%–35,1%* so với mức cao nhất của dâng phẳng (*12,7%*). *H1 đạt một phần* (nhẹ 1,94 MB, MAE đồng bằng 0,49 m); *H3 chưa được ủng hộ rõ* (RF F1 = 0,224 gần ngang luật cao độ ≤ 5 m là 0,222).

        #v(4pt)
        *Hướng phát triển (3 trọng tâm sát thực tế):*
        + Bổ sung chuỗi mưa – mực nước thực đo nhiều năm, bản đồ ngập Sentinel-1 chi tiết 10 m và cao độ mốc VN2000 cho 32 điểm giám sát.
        + Tích hợp DEM *LiDAR/UAV* cho đô thị ven biển và giải gần đúng phương trình nước nông 2D.
        + Đo *FPS* và bộ nhớ thực tế bằng Chrome DevTools trên laptop – điện thoại và triển khai khảo sát *SUS* có phiếu đồng ý.

        #v(5pt)
        #line(length: 100%, stroke: 0.9pt + rgb("#CBD5E1"))
        #v(4pt)
        #text(size: 16.5pt, fill: rgb("#334155"))[
          *Tài liệu tham khảo chọn lọc (trong 13 nguồn của Báo cáo):*
          [1] Thủ tướng Chính phủ, _QĐ 05/2020/QĐ-TTg_, 2020.
          [2] IFRC & VNRC, _Typhoon Damrey SitRep_, ReliefWeb, 2017.
          [3] Nobre et al., _HAND_, J. Hydrol., 404, 2011.
          [5] Hawker et al., _FABDEM 30 m_, Environ. Res. Lett., 2022.
          [9] ESA, _Copernicus Sentinel-1A SAR (05/11/2017)_.
          [11] Barnes et al., _Priority-Flood_, Comput. Geosci., 2014. \
          *Lời cảm ơn:* Xin cảm ơn cô Nguyễn Thị Hồng Gấm đã hướng dẫn, cùng các nguồn dữ liệu mở ESA, NASA, FABDEM, GEBCO, HydroATLAS và Open-Meteo.
        ]
      ],
    )
  ],
)
