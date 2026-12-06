// Poster trưng bày KHKT — Bố cục Bảng trưng bày 3 cánh (Cánh trái — Tấm giữa nhô cao — Cánh phải)
// Kích thước tổng: 120 cm × 90 cm (Cánh trái 29×66 cm | Tấm giữa 60×90 cm | Cánh phải 29×66 cm)
// Tương thích Typst 0.14+ (không cần gói ngoài)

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
  size: 17.5pt,
  fill: rgb("#0F172A"),
  lang: "vi",
)

#set par(justify: true, leading: 0.46em, spacing: 0.45em)
#set list(spacing: 0.3em, body-indent: 0.45em, marker: text(fill: rgb("#0284C7"), weight: "bold")[▪])
#set enum(spacing: 0.3em, body-indent: 0.45em)
#set table(
  inset: (x: 7pt, y: 5.5pt),
  stroke: 0.7pt + rgb("#93C5FD"),
)

// Bảng màu chuẩn Poster KHKT (Xanh hoàng gia – Vàng kim – Trắng sạch)
#let panel-blue = rgb("#0055B8")
#let panel-dark = rgb("#0B3A82")
#let pill-navy = rgb("#163269")
#let gold = rgb("#FDE047")
#let gold-soft = rgb("#FEF08A")
#let cyan-light = rgb("#BAE6FD")
#let card-border = rgb("#1D4ED8")
#let soft-blue = rgb("#EFF6FF")
#let ok-green = rgb("#15803D")
#let ok-bg = rgb("#DCFCE7")
#let warn-bg = rgb("#FEF3C7")
#let warn-border = rgb("#D97706")

// Hàm tạo thẻ trắng có dải tiêu đề pill màu xanh đậm nổi lên trên viền (giống mẫu)
#let khtk-card(title, height: auto, body) = {
  block(
    width: 100%,
    height: height,
    inset: (top: 14pt),
  )[
    #block(
      width: 100%,
      height: if height == auto { auto } else { 100% },
      fill: white,
      stroke: 1.8pt + card-border,
      radius: 10pt,
      inset: (top: 22pt, bottom: 12pt, x: 14pt),
    )[#body]
    #place(top + center, dy: -14pt)[
      #block(
        fill: pill-navy,
        stroke: 1.5pt + white,
        radius: 14pt,
        inset: (x: 20pt, y: 6pt),
      )[
        #text(size: 18.5pt, weight: "bold", fill: white, tracking: 0.5pt)[
          #text(fill: gold)[♦] #h(6pt) #upper(title) #h(6pt) #text(fill: gold)[♦]
        ]
      ]
    ]
  ]
}

// Hàm tạo ô chức năng nhỏ trong lưới 6 ô (tấm giữa bên phải)
#let feature-tile(num, title, desc) = {
  block(
    width: 100%,
    fill: soft-blue,
    stroke: 1pt + rgb("#93C5FD"),
    radius: 7pt,
    inset: (x: 9pt, y: 7pt),
  )[
    #text(size: 15.5pt, weight: "bold", fill: panel-dark)[#num. #title] \
    #v(2pt)
    #text(size: 14.5pt, fill: rgb("#1E293B"))[#desc]
  ]
}

// ============================================================================
// BỐ CỤC 3 CÁNH: CÁNH TRÁI (29cm × 66cm) | TẤM GIỮA (60cm × 88.8cm) | CÁNH PHẢI (29cm × 66cm)
// ============================================================================
#grid(
  columns: (28.8cm, 60.4cm, 28.8cm),
  column-gutter: 0.4cm,
  align: bottom,

  // ==========================================================================
  // 1. CÁNH TRÁI (CAO 66.5 cm, CĂN ĐÁY)
  // ==========================================================================
  block(
    width: 100%,
    height: 66.5cm,
    fill: gradient.linear(panel-dark, panel-blue, rgb("#1D70D1"), angle: 90deg),
    stroke: 2pt + panel-dark,
    radius: (top-left: 8pt, bottom-left: 8pt),
    inset: (x: 14pt, y: 14pt),
  )[
    #stack(
      spacing: 12pt,

      // THẺ 1: TÓM TẮT (CÓ HÌNH ĐỊA HÌNH Ở GIỮA NHƯ MẪU)
      khtk-card("Tóm tắt", height: 39.2cm)[
        *FVM 3D* (_Flood & Hydrology 3D Visualization & Simulation Map_) là ứng dụng WebGIS 3D chạy trực tiếp trên trình duyệt cho không gian liên lưu vực Khánh Hòa – Ninh Thuận (tỉnh Khánh Hòa mới theo NQ 202/2025/QH15 gồm *65 ĐVHC* cấp cơ sở, diện tích $> 8.500 " km"^2$).

        Khu vực có địa hình dốc, hẹp ngang: dãy núi phía Tây (Hòn Giao $> 2.000 " m"$, Hòn Bà $1.578 " m"$) chuyển tiếp nhanh xuống đồng bằng ven biển (Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang). Khi có mưa lớn hoặc bão (như bão Damrey 11/2017), lũ tập trung nhanh trên sông Cái Nha Trang, sông Dinh, sông Cái Phan Rang và sông Lu, trong khi dữ liệu địa không gian tiếp cận cộng đồng thường rời rạc ở dạng 2D tĩnh.

        #v(4pt)
        #align(center)[
          #block(
            stroke: 1pt + rgb("#CBD5E1"),
            radius: 6pt,
            clip: true,
          )[
            #image("assets/dem_elevation.png", width: 100%)
          ]
          #v(2pt)
          #text(size: 13.5pt, style: "italic", fill: rgb("#475569"))[
            Hình 1: Bản đồ độ cao số NASADEM 30 m và phân bố cao trình vùng nghiên cứu (đồng bằng $< 20 " m"$ chuyển dốc lên núi cao $> 500 " m"$).
          ]
        ]
        #v(4pt)

        Dự án hợp nhất địa hình *Dual-DEM* (FABDEM/NASADEM), đo sâu ven bờ (GEBCO 2026), mạng sông Strahler, *32 trạm* quan trắc, *10 hồ chứa*, khí tượng trực tuyến (Open-Meteo), kịch bản ngập 4D và xưởng biên tập sông suối vào một giao diện WebGL thống nhất.

        *Kết quả chính:* Nén lưới Dual-DEM 362.781 điểm còn *1,94 MB* (Int16 Base64), tra cứu cao độ đạt *0,00032 ms/lượt*, đóng gói web *0 cảnh báo* (gói chính 118,55 kB gzip), đạt *21/21 phân hệ kiểm thử PASSED* (0 lỗi TypeScript) và kiểm định định lượng thẳng thắn các giới hạn khoa học của mô hình dự báo.
      ],

      // THẺ 2: GIỚI THIỆU (ĐỐI TƯỢNG, MỤC TIÊU, PHƯƠNG PHÁP)
      khtk-card("Giới thiệu", height: 24.8cm)[
        *• ĐỐI TƯỢNG & PHẠM VI NGHIÊN CỨU:*
        - Không gian địa lý tỉnh Khánh Hòa mới (`108,517°–109,669° Đ`, `11,299°–12,850° B`; 48 xã, 16 phường, 1 đặc khu Trường Sa).
        - Nền tảng WebGIS 3D (React 19, TypeScript 5.7, MapLibre GL JS v5.2) và bộ dữ liệu thủy văn – địa hình mở.
        - Thời gian triển khai & đối chiếu mã nguồn: 10/2026 – 06/12/2026 (bản hoàn thiện 06/12/2026).

        #v(4pt)
        *• MỤC TIÊU & GIẢ THUYẾT KHOA HỌC:*
        - Nén lưới Dual-DEM $< 3,0 " MB"$, tra cứu cao độ $< 0,01 " ms/lượt"$, suy luận AI/GeoAI $< 50 " ms"$.
        - *Giả thuyết 1:* Kiến trúc Clean 3-Tier + lưới DEM Int16 nạp RAM cho phép trực quan hóa 3D và tra cứu thời gian thực trên trình duyệt.
        - *Giả thuyết 2:* Học máy trên dữ liệu mở/tổng hợp phản ánh tốt xu hướng không gian và dự báo ngắn hạn (`+1h..+3h`), nhưng chưa đủ xác nhận độ chính xác nghiệp vụ tầm xa nếu thiếu chuỗi thực đo nhiều năm và lịch xả hồ.

        #v(4pt)
        *• PHƯƠNG PHÁP NGHIÊN CỨU:*
        - Chuẩn hóa hệ tọa độ WGS84 (`EPSG:4326`), nén nhị phân Int16 Base64.
        - Mô hình hóa địa hình – thủy lực (song tuyến tính, SCS-CN, Manning 1D, HAND 2D, Priority-Flood 2-Pass) & học máy (Random Forest 60 cây tách không gian, HistGradientBoosting + Ridge).
        - Kiểm thử tự động 4 tầng & kiểm định định lượng độc lập (sai số DEM, NSE/RMSE, IoU SAR thực).
      ],
    )
  ],

  // ==========================================================================
  // 2. TẤM GIỮA (CAO TOÀN PHẦN 88.8 cm — CÓ ĐẦU ĐỀ TÀI NHÔ CAO)
  // ==========================================================================
  block(
    width: 100%,
    height: 88.8cm,
    fill: gradient.linear(panel-dark, panel-blue, rgb("#1D70D1"), angle: 90deg),
    stroke: 2.2pt + panel-dark,
    radius: 8pt,
    inset: (x: 16pt, y: 14pt),
  )[
    // --- ĐẦU ĐỀ TÀI (HEADER BANNER) ---
    #align(center)[
      #text(size: 19pt, weight: "bold", fill: white, tracking: 0.8pt)[
        CUỘC THI NGHIÊN CỨU KHOA HỌC KỸ THUẬT • NĂM 2026
      ]
      #v(4pt)
      #text(size: 32pt, weight: "bold", fill: gold, tracking: 1.5pt)[
        DỰ ÁN
      ]
      #v(3pt)
      #text(size: 34pt, weight: "bold", fill: gold, tracking: 0.4pt)[
        BẢN ĐỒ SÔNG NGÒI, ĐỊA HÌNH 3D VÀ HỆ THỐNG CẢNH BÁO LỤT TẠI KHÁNH HÒA (FVM 3D)
      ]
      #v(4pt)
      #text(size: 19pt, weight: "bold", fill: gold-soft)[
        (LĨNH VỰC: KHOA HỌC TRÁI ĐẤT VÀ MÔI TRƯỜNG — KHU VỰC: TỈNH KHÁNH HÒA MỚI)
      ]
      #v(7pt)
      #block(
        width: 100%,
        fill: rgb("#082F6B"),
        stroke: 1pt + rgb("#60A5FA"),
        radius: 6pt,
        inset: (x: 14pt, y: 6pt),
      )[
        #grid(
          columns: (1fr, 1fr, 1fr),
          align: (left, center, right),
          text(size: 17pt, fill: white)[*Tác giả:* Võ Nguyễn Hoàng Anh],
          text(size: 17pt, fill: cyan-light)[*Cập nhật:* Bản hoàn thiện 06/12/2026],
          text(size: 17pt, fill: white)[*GVHD:* Nguyễn Thị Hồng Gấm],
        )
      ]
    ]

    #v(10pt)

    // --- KHỐI QUY TRÌNH (TOÀN CHIỀU NGANG TẤM GIỮA NHƯ MẪU) ---
    #khtk-card("Quy trình nghiên cứu & Xây dựng hệ thống")[
      #grid(
        columns: (1fr, 1fr),
        column-gutter: 18pt,
        row-gutter: 4pt,
        [
          *1. Chuẩn hóa dữ liệu địa không gian:* Thu thập FABDEM v1.2, NASADEM 30 m, GEBCO 2026, RiverATLAS, LakeATLAS và 65 ĐVHC; hạ mẫu & nén Dual-DEM Int16 Base64 ($< 3,0 " MB"$).
        ],
        [
          *2. Thiết kế kiến trúc Clean 3-Tier:* Tách biệt Tầng Dữ liệu (IndexedDB), Tầng Mô hình/Dịch vụ (`useSyncExternalStore`) và Tầng Trình diễn WebGL 3D (9 bộ điều khiển, `AppErrorBoundary`, nạp lười, `khanhhoa-dem://`).
        ],

        [
          *3. Phát triển thuật toán & 6 phân hệ Web:* Cài đặt song tuyến tính, SCS-CN, Manning 1D, HAND 2D, Priority-Flood, GeoAI Random Forest 60 cây, AI 1D 96 giờ và _FVM River Editor Studio_.
        ],
        [
          *4. Kiểm thử tự động & Kiểm định khoa học:* Kiểm tra kiểu tĩnh, đóng gói ứng dụng (0 cảnh báo), chạy 21 phân hệ kiểm thử tự động; kiểm định độc lập sai số DEM, GeoAI tách không gian, AI 1D 12 trạm, IoU SAR thực và xác lập giới hạn an toàn.
        ],
      )
    ]

    #v(10pt)

    // --- HAI CỘT CON BÊN TRONG TẤM GIỮA (LẤP ĐẦY CHIỀU CAO CÒN LẠI ~55.5cm) ---
    #grid(
      columns: (1fr, 1.08fr),
      column-gutter: 14pt,

      // CỘT GIỮA - TRÁI: DỮ LIỆU, KIẾN TRÚC & CƠ SỞ TOÁN HỌC
      khtk-card("Dữ liệu, Kiến trúc & Thuật toán lõi", height: 55.2cm)[
        *1. Tổng hợp dữ liệu chuẩn hóa (`EPSG:4326`):*
        #v(3pt)
        #text(size: 14.8pt)[
          #table(
            columns: (1.05fr, 1.1fr, 1.55fr),
            align: (left, left, left),
            fill: (_, y) => if y == 0 { pill-navy } else if calc.odd(y) { soft-blue } else { white },
            table.header(
              text(fill: white, weight: "bold")[Lớp dữ liệu],
              text(fill: white, weight: "bold")[Nguồn mở],
              text(fill: white, weight: "bold")[Quy mô trong FVM 3D],
            ),
            [*Dual-DEM*],
            [FABDEM v1.2 + NASADEM],
            [699 × 519 (362.781 điểm), ~247,4 m, *1,94 MB*; cao độ $-1..2.242 " m"$.],

            [*Đo sâu biển*], [GEBCO 2026], [5 vịnh/đầm (Nha Trang $-51 " m"$, Vân Phong $-45 " m"$), 944 điểm.],
            [*Thủy hệ & Hồ*],
            [RiverATLAS, LakeATLAS],
            [Sông Strahler 1–5; 10 hồ chứa (558,91 triệu m#super[3]); 32 trạm.],

            [*Khí tượng/SAR*],
            [Open-Meteo, Damrey 2017],
            [Thời tiết Live 11 vùng; replay 48 giờ; 4 đa giác Sentinel-1 SAR.],

            [*Hành chính*], [NQ 202/2025/QH15], [65 ĐVHC tỉnh Khánh Hòa mới; 20 POI; 11 điểm trú ẩn (31.300 người).],
          )
        ]

        #v(6pt)
        *2. Kiến trúc 3 tầng sạch & Giao thức `khanhhoa-dem://`:*
        #v(3pt)
        #stack(
          spacing: 5pt,
          block(width: 100%, fill: rgb("#EFF6FF"), stroke: 1pt + rgb("#3B82F6"), radius: 6pt, inset: 7pt)[
            #text(
              size: 15pt,
            )[*Tầng 1 — Dữ liệu & Bộ đệm:* Kho lưu trữ DEM và thủy văn, bộ đệm ngoại tuyến (IndexedDB + RAM TTL), Open-Meteo API, GPS `Opt-in`.]
          ],
          block(width: 100%, fill: rgb("#ECFEFF"), stroke: 1pt + rgb("#06B6D4"), radius: 6pt, inset: 7pt)[
            #text(
              size: 15pt,
            )[*Tầng 2 — Mô hình & Dịch vụ:* Kho trạng thái tập trung (`useSyncExternalStore`), HAND 2D, Priority-Flood 2-Pass, GeoAI RF 60 cây, AI 1D 96h, phân hệ biên tập sông.]
          ],
          block(width: 100%, fill: rgb("#F0FDF4"), stroke: 1pt + ok-green, radius: 6pt, inset: 7pt)[
            #text(
              size: 15pt,
            )[*Tầng 3 — Trình diễn WebGL 3D:* 9 bộ điều khiển lớp WebGL, `AppErrorBoundary`, nạp lười modal nặng; `khanhhoa-dem://` giữ 100% 3D nội tỉnh, làm phẳng vùng ngoài (853 B).]
          ],
        )

        #v(6pt)
        *3. Cơ sở toán học các thuật toán lõi:*
        #v(3pt)
        - *Nội suy cao độ song tuyến tính:*
          $h(d_x, d_y) = (1 - d_y)((1 - d_x) h_(00) + d_x h_(10)) + d_y ((1 - d_x) h_(01) + d_x h_(11))$
        - *Dòng chảy mặt SCS-CN:*
          $S = 25400 / (C N) - 254, quad Q = (P - 0.2 S)^2 / (P + 0.8 S) space (P > 0.2 S)$
        - *Lưu lượng mặt cắt Manning 1D:*
          $Q = (1 / n) A R^(2/3) S_0^(1/2) quad (R = A / P_w)$
        - *Mặt nạ chống ngập ảo HAND 2D & Priority-Flood 2-Pass:* Nội suy mặt nước WSE dọc 4 hành lang sông, áp lọc $"HAND" <= 20 " m"$ triệt tiêu ngập trên đồi núi; lan truyền 2 lượt loại trừ hố trũng cô lập.
        - *Học máy GeoAI & AI 1D 96 giờ:* Random Forest 60 cây huấn luyện trên 134.267 ô đất liền sạch (cao độ 50,7%, cách sông 18,8%, HAND 16,2%, dốc 14,3%), kiểm định tách không gian miền Nam ($> 40$ km); AI 1D dùng `HistGradientBoosting` + `Ridge` bù sai số thực đo $exp(-lambda h)$.
      ],

      // CỘT GIỮA - PHẢI: GIẢI PHÁP & 6 NHÓM CHỨC NĂNG + HÌNH MẶT CẮT LÒNG SÔNG
      khtk-card("Giải pháp & Hệ thống chức năng Web 3D", height: 55.2cm)[
        *Sáu nhóm công cụ tương tác tích hợp trên FVM 3D:*
        #v(4pt)
        #grid(
          columns: (1fr, 1fr),
          column-gutter: 8pt,
          row-gutter: 7pt,
          feature-tile(
            "1",
            "Sa bàn 3D WebGIS",
            "Xoay/nghiêng 3D, phóng đại ×1–×3, 3 nền (Vệ tinh, Hypsometric, Tối), chiếu sáng 6 pha, HUD cao độ & thời tiết Live.",
          ),
          feature-tile(
            "2",
            "Thủy văn & Hồ chứa",
            "Giám sát 32 trạm, 10 hồ chứa (MNDBT, đỉnh đập, lưu lượng xả), mặt cắt Manning 1D & trắc diện địa hình 3D (108 km).",
          ),

          feature-tile(
            "3",
            "Mô phỏng Ngập 4D",
            "Thanh trượt 13 mốc 96 giờ (−24h đến +72h), kịch bản T+1..T+24h, SCS-CN và tái hiện chuỗi 48 giờ bão Damrey 11/2017.",
          ),
          feature-tile(
            "4",
            "Tra cứu, GeoAI & GPS",
            "Nhấp đúp nhận diện 65 ĐVHC, cao độ, độ sâu ngập; suy luận Random Forest 60 cây & sinh mã GEE; quét ngập 8 hướng bán kính 1–3 km.",
          ),

          feature-tile(
            "5",
            "Ứng phó & SitRep A4",
            "Đánh giá nguy cơ cuốn trôi v×h, 20 POI xung yếu, 11 điểm trú ẩn (31.300 người), 7 hành lang sơ tán, in báo cáo SitRep A4.",
          ),
          feature-tile(
            "6",
            "River Editor Studio",
            "Vẽ nhánh sông mới tự động bắt đáy thung lũng DEM (45 m), làm mượt Catmull-Rom, xóa/khôi phục và xuất/nhập GeoJSON.",
          ),
        )

        #v(8pt)
        *Minh họa mô hình hóa 5 mặt cắt ngang lòng sông xung yếu:*
        #v(4pt)
        #align(center)[
          #block(
            stroke: 1pt + rgb("#CBD5E1"),
            radius: 6pt,
            clip: true,
          )[
            #image("assets/river_bathymetry.png", width: 100%)
          ]
          #v(3pt)
          #text(size: 13.8pt, style: "italic", fill: rgb("#475569"))[
            Hình 2: 5 mặt cắt lòng sông tích hợp đo sâu đáy âm (Đồng Trăng, Vĩnh Phương, Xóm Bóng, Đô Vinh, Đạo Long) với các ngưỡng Báo động 2, Báo động 3 và đỉnh lũ RP100 phục vụ tính toán thủy lực Manning 1D.
          ]
        ]

        #v(6pt)
        #block(
          width: 100%,
          fill: rgb("#F0F9FF"),
          stroke: (left: 4pt + rgb("#0284C7"), rest: 0.8pt + rgb("#BAE6FD")),
          radius: 6pt,
          inset: (x: 10pt, y: 7pt),
        )[
          #text(size: 15pt)[
            *Điểm mới về trải nghiệm:* Toàn bộ công cụ vận hành trực tiếp trên trình duyệt (không cần cài QGIS/HEC-RAS), có cơ chế định vị GPS xin phép tường minh (`Opt-in`) và bộ đệm ngoại tuyến IndexedDB.
          ]
        ]
      ],
    )
  ],

  // ==========================================================================
  // 3. CÁNH PHẢI (CAO 66.5 cm, CĂN ĐÁY)
  // ==========================================================================
  block(
    width: 100%,
    height: 66.5cm,
    fill: gradient.linear(panel-dark, panel-blue, rgb("#1D70D1"), angle: 90deg),
    stroke: 2pt + panel-dark,
    radius: (top-right: 8pt, bottom-right: 8pt),
    inset: (x: 14pt, y: 14pt),
  )[
    #stack(
      spacing: 11pt,

      // THẺ 1: ĐÁNH GIÁ HIỆU QUẢ, KIỂM THỬ & KIỂM ĐỊNH
      khtk-card("Đánh giá hiệu năng & Kiểm định", height: 37.8cm)[
        *1. Kiểm thử phần mềm & hiệu năng (06/12/2026):*
        Kiểu tĩnh *0 lỗi*; đóng gói *0 cảnh báo* (gói chính *118,55 kB* gzip); *21/21 PASSED*.
        #v(3pt)
        #text(size: 14.5pt)[
          #table(
            columns: (1.65fr, 0.78fr, 1.12fr, 0.52fr),
            align: (left, center, center, center),
            fill: (_, y) => if y == 0 { pill-navy } else if calc.odd(y) { soft-blue } else { white },
            table.header(
              text(fill: white, weight: "bold")[Chỉ tiêu],
              text(fill: white, weight: "bold")[Mục tiêu],
              text(fill: white, weight: "bold")[Thực đo],
              text(fill: white, weight: "bold")[KQ],
            ),
            [Dung lượng Dual-DEM], [$< 3,0$ MB], [*1,94 MB*], text(fill: ok-green, weight: "bold")[ĐẠT],
            [Truy vấn DEM (5.000 mẫu)], [$< 0,01$ ms], [*0,00032 ms*], text(fill: ok-green, weight: "bold")[ĐẠT],
            [GeoAI Random Forest (60 cây)], [$< 50$ ms], [*0,225 ms*], text(fill: ok-green, weight: "bold")[ĐẠT],
            [AI 1D (12 trạm đồng thời)], [$< 50$ ms], [*0,08 ms*], text(fill: ok-green, weight: "bold")[ĐẠT],
            [HAND 2D / Tua 4D], [$< 1$ / $0,1$ ms], [0,007 / 0,010], text(fill: ok-green, weight: "bold")[ĐẠT],
            [Priority-Flood (~92 m)], [—], [10,62 ms], [Ghi nhận],
          )
        ]

        #v(5pt)
        *2. Đánh giá AI dự báo mực nước 1D (12 trạm, 75/25):*
        #v(3pt)
        #text(size: 14.5pt)[
          #table(
            columns: (0.65fr, 1.35fr, 0.8fr, 0.8fr, 1.0fr),
            align: (center, center, center, center, left),
            fill: (_, y) => if y == 0 { pill-navy } else if y == 1 { ok-bg } else if y >= 5 { rgb("#FEF2F2") } else {
              white
            },
            table.header(
              text(fill: white, weight: "bold")[Tầm],
              text(fill: white, weight: "bold")[NSE TB (Min–Max)],
              text(fill: white, weight: "bold")[RMSE],
              text(fill: white, weight: "bold")[MAE],
              text(fill: white, weight: "bold")[Mức],
            ),
            [`+1h`], [*0,831* (0,82–0,85)], [0,482 m], [0,188 m], text(fill: ok-green, weight: "bold")[Tốt],
            [`+3h`], [0,558 (0,52–0,59)], [0,780 m], [0,452 m], [Trung bình],
            [`+6h`], [0,281 (0,22–0,33)], [0,995 m], [0,668 m], [Thấp],
            [`+12h`], [0,016 ($-0,04$–0,06)], [1,164 m], [0,839 m], [Kém],
            [`+24..72h`],
            [$-0,110$..$-0,125$],
            [1,23 m],
            [0,904 m],
            text(fill: rgb("#B91C1C"), weight: "bold")[Chưa đạt],
          )
        ]

        #v(5pt)
        *3. Kiểm định ưu tiên & Liêm chính khoa học:*
        - *GeoAI RF 60 cây (Test độc lập 61.037 ô Nam):* F1 *0,2236* (> Baseline 0,1843), ROC-AUC *0,9668*, nhưng Precision *15,92%*, PR-AUC *0,1334*.
        - *Sai số DEM & IoU SAR thực:* DEM RMSE *10,324 m* (trung vị 0,464 m); IoU thực vs 4 đa giác SAR đạt *23,59%–31,77%* (minh bạch so với tỉ số 79,1%).
        - *Hiệu đính trạm/hồ:* Đã đồng bộ tọa độ `KH-TV-04` (lệch 0 km), hiệu đính đỉnh đập Hồ Hoa Sơn (42,5 m) và bổ sung nguồn 32/32 trạm/hồ.
      ],

      // THẺ 2: KẾT LUẬN + KHUYẾN CÁO AN TOÀN
      khtk-card("Kết luận", height: 14.3cm)[
        - *Giả thuyết 1 được ủng hộ mạnh mẽ:* 21/21 phân hệ PASSED, đóng gói 0 cảnh báo, Dual-DEM 1,94 MB, tra cứu DEM 0,00032 ms và suy luận GeoAI RF / AI 1D $< 0,3 " ms"$ khẳng định tính khả thi của WebGIS 3D thuần trình duyệt.
        - *Giả thuyết 2 phù hợp nhận định thận trọng:* AI 1D chỉ đạt NSE tốt ở `+1h`; GeoAI RF tách không gian có Precision thấp (15,92%); độ chính xác dự báo nghiệp vụ *chưa được xác nhận*.
        #v(3pt)
        #block(
          width: 100%,
          fill: warn-bg,
          stroke: (left: 4pt + warn-border, rest: 0.8pt + warn-border),
          radius: 5pt,
          inset: (x: 8pt, y: 5pt),
        )[
          #text(size: 14.8pt, fill: rgb("#78350F"))[
            *⚠ Khuyến cáo an toàn:* Sản phẩm phục vụ *nghiên cứu, giáo dục và trực quan hóa*; *không thay thế bản tin cảnh báo chính thức* hay quyết định sơ tán của cơ quan có thẩm quyền.
          ]
        ]
      ],

      // THẺ 3: HƯỚNG PHÁT TRIỂN CỦA ĐỀ TÀI
      khtk-card("Hướng phát triển của đề tài", height: 11.9cm)[
        + *Hiệu đính dữ liệu & kiểm định độc lập:* Chuẩn hóa nguồn chính thống cho 32 trạm/10 hồ; thu thập chuỗi mưa – mực nước thực đo nhiều năm và lịch xả hồ để huấn luyện/kiểm định độc lập theo từng trận bão & lưu vực.
        + *Nâng độ phân giải địa hình:* Bổ sung DEM LiDAR/UAV cho đô thị trọng điểm (Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang) và liên kết mô hình thủy lực 1D–2D.
        + *Vận hành thực tế:* Hoàn thiện PWA ngoại tuyến, đo FPS đa thiết bị và triển khai khảo sát người dùng (SUS ẩn danh).
      ],
    )
  ],
)
