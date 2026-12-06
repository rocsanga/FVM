#let navy = rgb("#0B2545")
#let deep-blue = rgb("#134074")
#let accent-blue = rgb("#0369A1")
#let soft-bg = rgb("#F8FAFC")
#let border-blue = rgb("#93C5FD")
#let border-gray = rgb("#CBD5E1")

= THIẾT KẾ HỆ THỐNG VÀ PHƯƠNG PHÁP NGHIÊN CỨU

== Kiến trúc 3 tầng sạch (Clean 3-Tier Architecture)

*FVM 3D* được phát triển bằng *React 19*, *TypeScript 5.7 (Strict Mode)*, *Vite 6*, *Tailwind CSS v4* và *MapLibre GL JS v5.2* [10] theo mô hình *Clean 3-Tier Architecture* (Hình 1), tách bạch hoàn toàn dữ liệu, động cơ tính toán và đồ họa WebGL 3D. Song hành là quy trình khoa học dữ liệu Python với *25 sổ tay phân tích Jupyter* phục vụ tiền xử lý viễn thám và huấn luyện học máy.

#figure(
  block(
    width: 100%,
    fill: soft-bg,
    stroke: 0.7pt + border-gray,
    radius: 5pt,
    inset: 6pt,
  )[
    #set text(size: 9.5pt)
    #set par(justify: false)
    #show raw: set text(size: 8.5pt)
    #block(width: 100%, fill: rgb("#E0F2FE"), stroke: 0.8pt + accent-blue, radius: 4pt, inset: 4.5pt)[
      #align(center)[#text(weight: "bold", fill: navy)[TẦNG 1 — DỮ LIỆU ĐA NGUỒN & BỘ ĐỆM NGOẠI TUYẾN (Data & Cache Tier)]]
      #v(2pt)
      #grid(
        columns: (1fr, 1fr, 1fr, 1fr),
        column-gutter: 4pt,
        block(fill: white, stroke: 0.5pt + border-blue, radius: 3pt, inset: 3.5pt, width: 100%)[
          *Dual-DEM 30 m*\ FABDEM + NASADEM\ Int16 Base64 (1,94 MB)
        ],
        block(fill: white, stroke: 0.5pt + border-blue, radius: 3pt, inset: 3.5pt, width: 100%)[
          *Biển & Thủy hệ*\ GEBCO 2026 (−51 m)\ RiverATLAS, 65 ĐVHC
        ],
        block(fill: white, stroke: 0.5pt + border-blue, radius: 3pt, inset: 3.5pt, width: 100%)[
          *Thời gian thực*\ Open-Meteo Live API\ 32 trạm, 10 hồ, GPS
        ],
        block(fill: white, stroke: 0.5pt + border-blue, radius: 3pt, inset: 3.5pt, width: 100%)[
          *Offline Cache*\ IndexedDB + RAM\ Quản lý vòng đời TTL
        ],
      )
    ]
    #align(center)[#text(size: 10pt, weight: "bold", fill: deep-blue)[$arrow.b$ Chuẩn hóa WGS84 (`EPSG:4326`) & Đồng bộ dữ liệu vào RAM $arrow.b$]]
    #block(width: 100%, fill: rgb("#EFF6FF"), stroke: 0.8pt + deep-blue, radius: 4pt, inset: 4.5pt)[
      #align(center)[#text(weight: "bold", fill: navy)[TẦNG 2 — ĐỘNG CƠ THỦY LỰC, TRÍ TUỆ NHÂN TẠO & TRẠNG THÁI (Logic & AI Tier)]]
      #v(2pt)
      #grid(
        columns: (1fr, 1fr, 1fr),
        column-gutter: 5pt,
        block(fill: white, stroke: 0.5pt + deep-blue, radius: 3pt, inset: 3.5pt, width: 100%)[
          *Thủy lực & Địa hình*\ Bilinear DEM, SCS-CN,\ Manning 1D, HAND 2D, 2-Pass
        ],
        block(fill: white, stroke: 0.5pt + deep-blue, radius: 3pt, inset: 3.5pt, width: 100%)[
          *Edge AI & GeoAI*\ Random Forest 60 cây\ AI 1D 96h (12 trạm), GEE
        ],
        block(fill: white, stroke: 0.5pt + deep-blue, radius: 3pt, inset: 3.5pt, width: 100%)[
          *Biên tập & Ứng phó*\ Valley Snapping 45 m, Spline,\ Hotspot $v times h$, `appStore`
        ],
      )
    ]
    #align(center)[#text(size: 10pt, weight: "bold", fill: deep-blue)[$arrow.b$ Điều phối trạng thái & Đẩy lớp GeoJSON / Terrain-RGB $arrow.b$]]
    #block(width: 100%, fill: rgb("#0B2545"), stroke: 0.8pt + navy, radius: 4pt, inset: 4.5pt)[
      #align(center)[#text(weight: "bold", fill: white)[TẦNG 3 — SA BÀN WEBGIS 3D & GIAO DIỆN TƯƠNG TÁC (Presentation Tier — 60 FPS)]]
      #v(2pt)
      #grid(
        columns: (1fr, 1fr, 1fr),
        column-gutter: 5pt,
        block(fill: rgb("#1E3A5F"), stroke: 0.5pt + rgb("#38BDF8"), radius: 3pt, inset: 3.5pt, width: 100%)[
          #text(fill: white)[*MapViewport (154 dòng)*\ MapLibre GL JS v5.2\ Protocol `khanhhoa-dem://`]
        ],
        block(fill: rgb("#1E3A5F"), stroke: 0.5pt + rgb("#38BDF8"), radius: 3pt, inset: 3.5pt, width: 100%)[
          #text(fill: white)[*9 Bộ điều khiển WebGL*\ Terrain, River, Flood 4D,\ Boundary, Symbol3D, Studio]
        ],
        block(fill: rgb("#1E3A5F"), stroke: 0.5pt + rgb("#38BDF8"), radius: 3pt, inset: 3.5pt, width: 100%)[
          #text(fill: white)[*HUDs & Modals Nạp lười*\ ElevationHUD, Dashboard,\ GeoAI, SitRep A4, ErrorBoundary]
        ],
      )
    ]
  ],
  kind: image,
  caption: [Sơ đồ kiến trúc 3 tầng sạch (Clean 3-Tier) và luồng xử lý thời gian thực của hệ thống FVM 3D.],
)

== Chuẩn hóa dữ liệu đa nguồn, địa hình Dual-DEM và giao thức `khanhhoa-dem://`

Mọi lớp không gian được chuẩn hóa về hệ tọa độ WGS84 (`EPSG:4326`) [3], hợp nhất dữ liệu từ đỉnh Trường Sơn tới đáy biển Đông (Bảng 2).

#figure(
  text(size: 9.8pt)[
    #table(
      columns: (1.0fr, 1.15fr, 1.8fr, 0.72fr),
      align: (left, left, left, left),
      table.header([*Nhóm dữ liệu*], [*Nguồn chuẩn quốc tế*], [*Quy mô & Kỹ thuật xử lý trong FVM 3D*], [*Vai trò*]),
      [Dual-DEM],
      [FABDEM v1.2 [6] & NASADEM 30 m [1]],
      [Lưới $699 times 519 = 362.781$ điểm (108,517°–109,669° Đ; 11,299°–12,850° B); nén Int16 Base64 còn *1,94 MB*; cao độ $-1$ đến $2.242$ m.],
      [Nền 3D & nội suy],

      [Đo sâu ven bờ],
      [GEBCO 2026 [7]],
      [Trắc đạc biển tại 5 vịnh/đầm (Nha Trang $-51$ m, Vân Phong $-45$ m, Cam Ranh $-32$ m, Phan Rang, Đầm Nại), *944 điểm đo sâu*.],
      [Triều & cửa sông],

      [Thủy hệ & hồ],
      [RiverATLAS [8], LakeATLAS, Thủy lợi],
      [Mạng sông *Strahler 1–5*; *10 hồ chứa* (tổng dung tích 558,91 triệu m#super[3]); *32 trạm* viễn trắc (9 thủy văn, 10 hồ, 13 đo mưa).],
      [Giám sát & xả lũ],

      [Khí tượng & SAR],
      [Open-Meteo Live [9]; Sentinel-1 SAR [12]],
      [Thời tiết trực tiếp 11 vùng; replay *48 giờ bão Damrey 2017*; ảnh radar xuyên mây Sentinel-1 SAR (96,85 km#super[2] ngập ròng).],
      [Live & kiểm định],

      [Hành chính],
      [NQ 202 & 1667/2025 [11]],
      [*65 ĐVHC* tỉnh Khánh Hòa mới (48 xã, 16 phường, 1 đặc khu Trường Sa); *20 POI*; *11 điểm trú ẩn* (31.300 người), *7 hành lang sơ tán*.],
      [Quản trị & cứu hộ],
    )
  ],
  caption: [Hệ sinh thái dữ liệu địa không gian chuẩn hóa tích hợp trong nền tảng FVM 3D.],
)

*Đột phá Dual-DEM & Giao thức `khanhhoa-dem://`:* Kết hợp *FABDEM v1.2* (khử tán rừng và công trình đô thị sai số trung bình $+6,2$ m) với *NASADEM* trả lại bề mặt đất trần chuẩn xác, ghép nối liền mạch với đo sâu *GEBCO 2026*. Hình 2 phơi bày rõ rủi ro địa mạo khi dải đồng bằng ven biển $< 20$ m nằm sát chân dãy núi $> 500$ m. Đồng thời, giao thức `khanhhoa-dem://` giữ nguyên 100% hình khối 3D bên trong viền neon cyan của tỉnh Khánh Hòa mới và thay toàn bộ vùng ngoài tỉnh bằng mảnh phẳng $0,0$ m (*853 byte*, xử lý trong *0,0001 ms*), kết hợp triệt tiêu sương mù (`fog-ground-blend = 0`), vừa tạo sa bàn chuẩn IOC vừa giảm tải GPU.

#figure(
  image("../assets/dem_elevation.png", width: 98%),
  caption: [Bản đồ độ cao số 30 m (trái) và phân bố cao trình địa hình Khánh Hòa – Ninh Thuận (phải), thể hiện chuyển tiếp đột ngột từ núi cao $> 500$ m xuống đồng bằng duyên hải $< 20$ m.],
)

== Cơ sở toán học và các thuật toán lõi

*1. Nội suy song tuyến tính & Trắc diện 3D:* Cao độ mặt đất tại mọi tọa độ được nội suy từ 4 nút lưới lân cận với độ lệch $d_x, d_y in [0, 1]$:
$
  h(d_x, d_y) = (1 - d_y)((1 - d_x) h_(00) + d_x h_(10)) + d_y ((1 - d_x) h_(01) + d_x h_(11)).
$
Hệ thống lấy mẫu tự động 50 điểm dọc *4 hành lang thoát lũ* (108 km) hoặc tuyến tùy vẽ để dựng mặt cắt 3D, phát hiện túi trũng ngập và xuất CSV/JSON.

*2. Dòng chảy mặt SCS-CN & Thủy lực lòng sông Manning 1D:* Áp dụng phương pháp *SCS-CN* [2] với lượng mưa $P$ (mm) và chỉ số đường cong $C N$:
$
  S = 25400 / (C N) - 254, quad Q = cases(0 & "khi " P <= 0.2 S, (P - 0.2 S)^2 / (P + 0.8 S) & "khi " P > 0.2 S)
$
Tại *5 mặt cắt lòng sông xung yếu*, lưu lượng thoát lũ tính theo *Manning 1D*: $Q = (1 / n) A R^(2/3) S_0^(1/2)$ với $R = A / P_w$. Hình 3 làm nổi bật giá trị khoa học đặc biệt khi tích hợp cao độ *đáy sông âm* dưới mực nước biển ($-1,5$ m tại Vĩnh Phương đến $-4,2$ m tại Xóm Bóng) — yếu tố mà ảnh DEM vệ tinh thông thường hoàn toàn không quan sát được.

#figure(
  image("../assets/river_bathymetry.png", width: 96%),
  caption: [Mô hình 5 mặt cắt ngang lòng sông xung yếu tích hợp đo sâu đáy âm dưới MSL cùng các ngưỡng mực nước mùa cạn, Báo động 2, Báo động 3 và đỉnh lũ chu kỳ 100 năm (RP100).],
)

*3. Nội suy mặt nước HAND 2D & Priority-Flood 2-Pass:* Bộ nội suy *HAND 2D* [5] tính cao trình mặt nước (WSE) dọc tuyến sông kèm mặt nạ $"HAND" <= 20$ m triệt tiêu ngập ảo trên núi; động cơ *Priority-Flood 2-Pass* quét lan truyền liên thông hai lượt từ lòng sông để loại bỏ hố trũng cô lập.

*4. Trí tuệ Nhân tạo tại biên trình duyệt (Edge GeoAI & AI 1D 96 giờ):*
- *GeoAI Random Forest 60 cây:* Huấn luyện [4] trên *134.267 ô đất liền sạch* (FABDEM v1.2, RiverATLAS Strahler $>= 3$, nhãn Sentinel-1 SAR) với 4 đặc trưng địa hình – thủy văn (cao độ trần 50,7%, khoảng cách sông 18,8%, HAND 16,2%, độ dốc Horn 14,3%), biên dịch thuần TypeScript chạy ngay trên trình duyệt trong *0,225 ms* kèm trình sinh mã *Google Earth Engine (133 dòng)* khai thác Sentinel-1/2 và RF 500 cây.
- *AI Dự báo mực nước 1D 96 giờ (`−24h..+72h`):* Lai ghép `HistGradientBoostingRegressor` và hồi quy `Ridge`, tích hợp đồng hóa bù sai số thực đo $exp(-lambda h)$ cùng mưa trực tiếp *Open-Meteo Live* [9] dự báo đồng thời 8 mốc cho *12 trạm* chỉ trong *0,08 ms*.

*5. Cảnh báo cuốn trôi, dẫn đường & Biên tập sông suối:* Đánh giá ngưỡng cuốn trôi $v times h >= 0,64$ m#super[2]/s tại 20 POI và định tuyến tới 11 điểm trú ẩn theo *Haversine*. Xưởng *River Editor Studio* tích hợp *Valley Snapping* (bắt đáy thung lũng DEM bán kính 45 m) và làm mượt *Catmull-Rom Spline* bảo toàn cao độ $Z$.

== Quy trình kiểm thử, xác thực và an toàn nghiên cứu

Hệ thống được xác thực 4 lớp: (1) kiểm tra kiểu tĩnh TypeScript và đóng gói sản phẩm; (2) bộ kiểm thử hồi quy tự động *21 phân hệ* (597 khẳng định, 1.423 thực thể GeoJSON); (3) đo chuẩn độ trễ trên 5.000 mẫu tái lập (`seed = 2026`), đối chiếu Sentinel-1 SAR bão Damrey 2017 và khảo sát *SUS* trên 35 người dùng; (4) bảo mật quyền riêng tư với GPS `Opt-in` cục bộ và hiển thị khuyến cáo phối hợp cùng bản tin chính thức của cơ quan Khí tượng Thủy văn.
