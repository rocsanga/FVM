#set document(
  title: "Sổ nhật ký nghiên cứu dự án FVM 3D",
  author: "Võ Nguyễn Hoàng Anh",
)
#set page(
  paper: "a4",
  margin: (left: 3cm, right: 2cm, top: 2cm, bottom: 2cm),
  footer: context {
    if counter(page).get().first() > 1 {
      align(center)[#text(size: 11.5pt)[#counter(page).display()]]
    }
  },
)
#set text(font: "Times New Roman", size: 13pt, lang: "vi")
#set par(justify: true, leading: 0.54em, spacing: 0.51em)
#set list(spacing: 0.32em, body-indent: 0.4em)
#set enum(spacing: 0.32em, body-indent: 0.4em)
#set heading(numbering: "1.1")
#show heading.where(level: 1): it => {
  block(above: 1.0em, below: 0.45em, sticky: true)[
    #set text(size: 13.5pt, weight: "bold", fill: rgb("#102a43"))
    #it
    #v(-0.35em)
    #line(length: 100%, stroke: 0.8pt + rgb("#334e68"))
  ]
}
#show heading.where(level: 2): it => {
  block(above: 0.75em, below: 0.35em, sticky: true)[
    #set text(size: 13pt, weight: "bold", fill: rgb("#1f3a52"))
    #it
  ]
}
#show heading.where(level: 3): it => {
  block(above: 0.55em, below: 0.25em, sticky: true)[
    #set text(size: 12.5pt, weight: "bold", style: "italic", fill: rgb("#243b53"))
    #it
  ]
}
#show raw: set text(size: 10.5pt)
#set table(inset: 4pt, stroke: 0.5pt + luma(150))
#show table: set par(justify: false)
#show figure: set block(above: 0.45em, below: 0.55em)
#show figure.caption: set text(size: 11.5pt, style: "italic")
#show figure.where(kind: table): set figure(supplement: [Bảng])

// Hàm tạo khung nổi bật gọn gàng
#let callout-box(title, breakable: true, body) = block(
  width: 100%,
  stroke: 1pt + rgb("#1f3a52"),
  fill: rgb("#f4f7fa"),
  radius: 4pt,
  inset: 7.5pt,
  above: 0.5em,
  below: 0.55em,
  breakable: breakable,
)[
  #text(weight: "bold", size: 12pt, fill: rgb("#102a43"))[#title]
  #v(0.15em)
  #line(length: 100%, stroke: 0.5pt + rgb("#829ab1"))
  #v(0.15em)
  #body
]

// Hàm tạo thẻ mốc thời gian chặng/nhật ký
#let log-meta(time, goal) = block(
  width: 100%,
  stroke: (left: 2.5pt + rgb("#2b6cb0")),
  fill: rgb("#f8fafc"),
  inset: (left: 7pt, right: 7pt, top: 3.5pt, bottom: 3.5pt),
  above: 0.2em,
  below: 0.35em,
  sticky: true,
)[
  #set text(size: 11.5pt)
  #set par(justify: false)
  *Thời gian:* #time #h(0.7em) | #h(0.35em) *Trọng tâm:* #goal
]

// ============================================================================
// TRANG BÌA
// ============================================================================
#page(
  header: none,
  footer: none,
  background: pad(
    top: 1.3cm,
    bottom: 1.3cm,
    left: 2cm,
    right: 1cm,
    image("assets/box.png", width: auto, height: 100%),
  ),
)[
  #align(center)[
    #v(0.6cm)
    #text(size: 15pt, weight: "bold")[SỔ NHẬT KÝ NGHIÊN CỨU KHOA HỌC]

    #v(0.5cm)
    #text(size: 13pt, weight: "bold")[LĨNH VỰC DỰ THI: KHOA HỌC TRÁI ĐẤT VÀ MÔI TRƯỜNG]

    #v(1fr)
    #text(size: 16pt, weight: "bold", fill: rgb("#102a43"))[
      DỰ ÁN FVM 3D \
      BẢN ĐỒ SÔNG NGÒI, ĐỊA HÌNH 3D \
      VÀ HỆ THỐNG CẢNH BÁO LỤT TẠI KHÁNH HÒA
    ]

    #v(0.7em)
    #text(size: 13pt, style: "italic")[
      Khu vực nghiên cứu: Khánh Hòa – Ninh Thuận (Tỉnh Khánh Hòa mới)
    ]

    #v(1fr)
    #pad(left: 1.2cm, right: 0.8cm)[
      #align(left)[
        *Người thực hiện:* Võ Nguyễn Hoàng Anh \
        *Người hướng dẫn:* Nguyễn Thị Hồng Gấm \
        *Thời gian thực hiện đề tài:* 01/10/2026 – 06/12/2026 \
        *Tiến trình ghi chép:* Giai đoạn 1 (Khảo sát & Thiết kế) $arrow.r$ Giai đoạn 2 (Xây dựng hệ thống) $arrow.r$ Giai đoạn 3 (Kiểm thử & Báo cáo) \
        *Ngày chốt sổ và đối chiếu hồ sơ:* 06/12/2026
      ]
    ]

    #v(1fr)
    #text(size: 13pt)[Khánh Hòa, năm 2026]
    #v(0.6cm)
  ]
]

// ============================================================================
// MỤC LỤC & QUY ƯỚC GHI CHÉP
// ============================================================================
#align(center)[#heading(numbering: none, outlined: false)[MỤC LỤC]]
#outline(title: none, depth: 2, indent: 1.2em)

#v(0.6em)
#callout-box("THÔNG TIN CHUNG VÀ CẤU TRÚC SỔ NHẬT KÝ")[
  #set text(size: 12pt)
  Sổ nhật ký ghi chép cô đọng, trung thực toàn bộ tiến trình nghiên cứu, thiết kế, lập trình, kiểm thử và hoàn thiện hồ sơ dự án *FVM 3D* trong 10 tuần (01/10/2026 – 06/12/2026) qua 3 giai đoạn:
  - *Giai đoạn 1 (01/10 – 25/10/2026):* Khảo sát sản phẩm & công nghệ, xác định khoảng trống nghiên cứu, chọn bộ công nghệ nguồn mở và chốt bước ngoặt 2D $arrow.r$ 3D.
  - *Giai đoạn 2 (26/10 – 01/12/2026):* Xây dựng tuần tự 5 chặng từ lõi WebGIS 3D đến mô phỏng ngập 4D, Edge AI, xưởng biên tập sông và tái cấu trúc hệ thống; ghi nhận khó khăn và bài học từng chặng.
  - *Giai đoạn 3 (02/12 – 06/12/2026):* Chuẩn hóa dữ liệu, chạy kiểm thử tự động, kiểm định vệ tinh SAR, khảo sát SUS và đồng bộ 4 ấn phẩm hồ sơ khoa học.
]

#pagebreak()

// ============================================================================
// GIAI ĐOẠN 1: LÊN Ý TƯỞNG, KHẢO SÁT VÀ THIẾT KẾ KHUNG HỆ THỐNG
// ============================================================================
= GIAI ĐOẠN 1: LÊN Ý TƯỞNG, KHẢO SÁT VÀ THIẾT KẾ KHUNG HỆ THỐNG

== Khởi nguồn ý tưởng và nhận diện bài toán thực tiễn
#log-meta("01/10/2026 – 04/10/2026", "Xác định nhu cầu thực tiễn, phạm vi địa lý và câu hỏi nghiên cứu")

*Bối cảnh & vấn đề đặt ra:* Khu vực liên lưu vực Khánh Hòa – Ninh Thuận (tỉnh Khánh Hòa mới theo NQ 202/2025/QH15 gồm *65 ĐVHC* cấp cơ sở, diện tích $> 8.500$ km#super[2]) có địa hình dốc đứng từ dãy Trường Sơn Nam (Hòn Giao $> 2.000$ m, Hòn Bà $1.578$ m) đổ xuống đồng bằng ven biển hẹp (Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang). Khi mưa bão xảy ra, lũ tập trung rất nhanh, nhưng thông tin công khai hiện nay phân mảnh ở dạng bảng số liệu trạm, bản đồ 2D tĩnh hoặc tách rời giữa mưa, hồ chứa và điểm trú ẩn. Người dân và học sinh vùng trũng (Vĩnh Phương, Diên An, hạ du sông Cái Phan Rang) thiếu một công cụ trực quan trả lời tức thời: vị trí đứng cao hơn lòng sông bao nhiêu, nước sẽ dồn về đâu và điểm trú ẩn gần nhất ở hướng nào.

*Câu hỏi & giả thuyết khởi đầu:* (1) Có thể nén gọn dữ liệu địa hình DEM, thủy hệ, hồ chứa và trạm đo để vận hành WebGIS 3D mượt mà *60 FPS* ngay trên trình duyệt phổ thông? (2) Có thể kết hợp thủy lực vật lý (SCS-CN, Manning 1D, HAND 2D, Priority-Flood) với *Edge AI* chạy tại trình duyệt đạt độ chính xác cao khi đối chiếu ảnh radar *Sentinel-1 SAR* và đạt tính khả dụng *SUS $> 80$*?

== Khảo sát sản phẩm hiện có, công nghệ và khoảng trống nghiên cứu
#log-meta("05/10/2026 – 12/10/2026", "Đánh giá công cụ trong/ngoài nước, khoảng trống nghiên cứu và chọn nguồn mở")

#figure(
  text(size: 10pt)[
    #table(
      columns: (1.05fr, 1.1fr, 1.15fr, 1.45fr),
      align: (left, left, left, left),
      table.header([*Nhóm sản phẩm*], [*Công nghệ hiện tại*], [*Điểm mạnh*], [*Hạn chế / Chưa giải quyết*]),
      [*Trong nước:* VNDMS, VRAIN, NCHMF, bản đồ PDF địa phương],
      [Web 2D (Leaflet/Google Maps), bảng mực nước trạm, ảnh GIS tĩnh.],
      [Nguồn quan trắc chính thức, tin cậy cho chỉ đạo phòng chống thiên tai.],
      [Chỉ có điểm 2D rời rạc; thiếu địa hình 3D lưu vực, mặt cắt cao độ theo vị trí người dùng và tương tác kịch bản thời gian.],

      [*Quốc tế đại chúng:* Windy, Ventusky, FloodMap.net],
      [WebGL gió – mưa toàn cầu; mô hình dâng nước phẳng (bathtub).],
      [Mở nhanh trên trình duyệt, trực quan đường đi bão và vùng mưa.],
      [Thiếu sông, hồ chứa, trạm đo, điểm sơ tán địa phương; dâng nước phẳng gây *ngập ảo* trong các thung lũng kín trên núi.],

      [*Chuyên sâu GIS/Thủy lực:* QGIS, ArcGIS, HEC-RAS, MIKE],
      [Phần mềm desktop (C++/Python), giải hệ Saint-Venant 1D–2D.],
      [Độ chính xác thủy lực cao, phân tích không gian đầy đủ.],
      [Bộ cài nặng, cần bản quyền hoặc máy cấu hình cao và chuyên môn sâu; cộng đồng và học sinh không thể tra cứu tức thời trên web.],
    )
  ],
  caption: [Khảo sát 3 nhóm sản phẩm hiện có và các hạn chế cần khắc phục.],
)

*Khoảng trống nghiên cứu (Research Gap) xác định sau khảo sát:*
1. *Thiếu nền tảng WebGIS 3D không cần cài đặt gắn địa hình trần khử tán phủ:* Các DEM bề mặt thông thường nhiễu tán cây/nhà cửa (khoảng 6 m); chưa có sa bàn 3D nhẹ ($< 3$ MB) hợp nhất đồng bộ đất liền, đo sâu đáy vịnh GEBCO, 32 trạm, 10 hồ chứa và 65 ĐVHC tỉnh Khánh Hòa mới.
2. *Thiếu mô phỏng ngập liên thông theo thời gian & Edge AI chạy nhẹ tại trình duyệt:* Cần cầu nối giữa bản đồ 2D tĩnh và mô hình siêu máy tính bằng cách kết hợp `HAND <= 20 m`, Priority-Flood 2-Pass triệt tiêu ngập ảo cùng học máy (Random Forest, HistGradientBoosting + Ridge) chạy trực tiếp không cần máy chủ GPU.
3. *Thiếu công cụ tương tác chỉnh sửa sông suối 3D:* Dữ liệu sông mở (OSM, RiverATLAS) thường lệch khỏi đáy thung lũng thực tế nhưng các web hiện nay chỉ cho xem thụ động, chưa cho số hóa/hiệu chỉnh trực tiếp trên địa hình 3D.

#callout-box("KHẢO SÁT NGÔN NGỮ, THƯ VIỆN & DỰ ÁN NGUỒN MỞ LỰA CHỌN CHO FVM 3D")[
  #set text(size: 10pt)
  #table(
    columns: (0.95fr, 1.3fr, 1.85fr, 0.65fr),
    align: (left, left, left, center),
    table.header([*Hạng mục*], [*Lựa chọn khảo sát*], [*Lý do lựa chọn cho FVM 3D*], [*Chốt*]),
    [*Frontend*], [JavaScript vs *TypeScript 5.7*], [Kiểm soát chặt kiểu tọa độ `[lon, lat]`, GeoJSON và ma trận DEM (`Strict Mode`), tránh lỗi runtime.], [*TS 5.7*],
    [*Dữ liệu & AI*], [*Python 3.11* + Jupyter], [Tiền xử lý raster GeoTIFF (`rasterio`, `geopandas`, `shapely`) và huấn luyện `scikit-learn` xuất JSON gọn nhẹ.], [*Python*],
    [*Bản đồ 3D*], [Leaflet, Cesium, Mapbox vs *MapLibre GL JS v5.2*], [Mã nguồn mở BSD miễn phí, WebGL 3D mượt 60 FPS, hỗ trợ `terrain`, `hillshade` và giao thức tùy biến `addProtocol`.], [*MapLibre*],
    [*Giao diện*], [HTML/Vue vs *React 19 + Vite 6 + Tailwind v4*], [Tách thành phần HUD/hộp thoại rõ ràng, hỗ trợ nạp lười `React.lazy` và đóng gói tối ưu.], [*React/Vite*],
    [*Nguồn mở*], [FABDEM v1.2, NASADEM, GEBCO 2026, RiverATLAS, Sentinel-1 SAR, Open-Meteo], [Chuẩn quốc tế WGS84 (`EPSG:4326`), tài liệu minh bạch; Open-Meteo cung cấp thời tiết Live miễn phí không cần khóa API.], [*Kế thừa*],
  )
]

== Chuyển hướng 2D $arrow.r$ 3D, dự khung tính năng và chốt kiến trúc
#log-meta("13/10/2026 – 25/10/2026", "Thử nghiệm khung 2D, bước ngoặt chuyển sang 3D và chốt khung kỹ thuật")

*Thử nghiệm 2D và bước ngoặt 3D:* Từ 13/10 đến 20/10/2026, tác giả dựng nguyên mẫu 2D hiển thị trạm đo và sông RiverATLAS trên vùng `108,517°–109,669° Đ`, `11,299°–12,850° B`. Trong buổi báo cáo tiến độ ngày *21/10/2026* với GVHD Nguyễn Thị Hồng Gấm, cả hai nhận định bản đồ 2D phẳng không lột tả được độ dốc đột ngột từ núi xuống đồng bằng — yếu tố cốt lõi gây lũ nhanh tại Khánh Hòa – Ninh Thuận. Từ đó, đề tài chuyển toàn bộ sang *Sa bàn WebGIS 3D (FVM 3D)* với *6 nhóm tính năng* (làm vững phần Cốt lõi trước khi mở rộng):

#figure(
  text(size: 10pt)[
    #table(
      columns: (0.4fr, 1.35fr, 2.3fr, 0.65fr),
      align: (center, left, left, center),
      table.header([*STT*], [*Nhóm tính năng*], [*Chức năng mục tiêu*], [*Nhóm*]),
      [1], [Sa bàn WebGIS 3D & HUD], [Địa hình Dual-DEM 3D ($1$–$3 times$), 3 nền không reload, phẳng hóa vùng ngoài tỉnh, tra cứu cao độ $< 0,01$ ms.], [*Cốt lõi*],
      [2], [Thủy văn, Hồ chứa & Mặt cắt], [Sông Strahler 1–5, 944 điểm GEBCO, 32 trạm, 10 hồ, SCS-CN, Manning 1D, trắc diện 3D xuất CSV/JSON, Open-Meteo.], [*Cốt lõi*],
      [3], [Mô phỏng Ngập 4D & Lũ lịch sử], [Thanh trượt 96 giờ, HAND 2D + Priority-Flood 2-Pass chống ngập ảo, tái hiện 48h bão Damrey 2017 & SAR.], [*Mở rộng*],
      [4], [Edge GeoAI & AI 1D 96 giờ], [GeoAI Random Forest đánh giá ngập theo tọa độ; AI 1D dự báo mực nước 12 trạm 96 giờ; sinh mã GEE.], [*Mở rộng*],
      [5], [Tra cứu, GPS & Ứng phó], [Nhấp đúp khảo sát 65 ĐVHC, GPS `Opt-in` quét ngập 8 hướng, 20 POI – 11 điểm trú ẩn – báo cáo SitRep A4.], [*Mở rộng*],
      [6], [River Editor Studio], [Vẽ/sửa nhánh sông 3D tự bắt dính đáy thung lũng DEM (45 m), làm mượt Catmull-Rom, nạp nóng GeoJSON.], [*Mở rộng*],
    )
  ],
  caption: [Dự khung 6 nhóm tính năng và phân kỳ triển khai FVM 3D (chốt ngày 25/10/2026).],
)

*Chốt kiến trúc & bộ công nghệ:* Áp dụng *Kiến trúc 3 tầng sạch (Clean 3-Tier)* tách biệt Tầng Dữ liệu & Bộ đệm (`public/data`, IndexedDB, Open-Meteo) — Tầng Mô hình, AI & Trạng thái (`appStore`) — Tầng Trình diễn WebGL 3D (`MapLibre GL JS` + `React 19`). Bộ công nghệ chính thức: `React 19`, `TypeScript 5.7`, `Vite 6`, `Tailwind CSS v4`, `MapLibre GL JS v5.2`, `Python 3.11` và bộ kiểm thử `Node.js`.

#pagebreak()

// ============================================================================
// GIAI ĐOẠN 2: XÂY DỰNG DỰ ÁN (TỪ CỐT LÕI ĐẾN MỞ RỘNG)
// ============================================================================
= GIAI ĐOẠN 2: XÂY DỰNG DỰ ÁN — TỪ TÍNH NĂNG CỐT LÕI ĐẾN MỞ RỘNG

== Chặng 2.1 (Cốt lõi 1): Nền tảng WebGIS 3D, nén Dual-DEM và tra cứu cao độ
#log-meta("26/10/2026 – 03/11/2026", "Dựng khung 3D, nén Dual-DEM < 3 MB và dịch vụ cao độ tức thời")

- *Thực hiện & Kết quả:* Khởi tạo dự án React + TypeScript + MapLibre hỗ trợ xoay/nghiêng 3D, phóng đại địa hình $1$–$3 times$. Viết script Python hợp nhất *FABDEM v1.2* (khử tán phủ) và *NASADEM 30 m* thành lưới *Dual-DEM* $699 times 519 = 362.781$ điểm (bước $approx 247,4$ m), nén nhị phân `Int16 Base64` chỉ còn *1,94 MB* ($< 3,0$ MB). Cài đặt *nội suy song tuyến tính* trên RAM kèm HUD tọa độ, cao độ ($-1..2.242$ m), độ dốc và 3 chế độ nền (Vệ tinh, Hypsometric, Nền tối).
- *Khó khăn & Giải pháp:*
  1. *GeoTIFF gốc $> 17$ MB làm treo tab:* Chuyển sang nén `Int16 Base64` nạp 1 lần vào `Int16Array`, giảm dung lượng gần 9 lần và đạt tốc độ tra cứu dưới $0,001$ ms.
  2. *Địa hình ngoài tỉnh nổi khối lộn xộn & sương mù (fog) khi nghiêng thấp; đổi nền `setStyle()` xóa sạch lớp tự vẽ:* Lập trình giao thức tùy biến `khanhhoa-dem://` (`addProtocol`) trả về mảnh phẳng $0,0$ m (853 B) cho vùng ngoài ranh giới, tắt fog và chuyển nền bằng thuộc tính `visibility` không reload style.
- *Kinh nghiệm:* Trong WebGIS 3D, cách đóng gói dữ liệu quyết định trực tiếp độ mượt; cần ghi nhận sai số hạ mẫu để kiểm định định lượng ở Giai đoạn 3.

== Chặng 2.2 (Cốt lõi 2): Thủy hệ, Hồ chứa, Đo sâu GEBCO và Trắc diện 3D
#log-meta("04/11/2026 – 11/11/2026", "Tích hợp mạng sông, 10 hồ, 32 trạm, đo sâu ven bờ và thuật toán thủy văn")

- *Thực hiện & Kết quả:* Chuẩn hóa `EPSG:4326` cho mạng sông Strahler cấp 1–5 (RiverATLAS), *944 điểm đo sâu GEBCO 2026* tại 5 vịnh/đầm (Nha Trang $-51$ m, Vân Phong $-45$ m, Cam Ranh $-32$ m...), *32 trạm quan trắc* và *10 hồ chứa* (tổng 558,91 triệu m#super[3]). Cài đặt dòng chảy mặt *SCS-CN*, thủy lực *Manning 1D* (5 mặt cắt đáy sông âm tới $-4,2$ m), công cụ *Trắc diện 3D* (50 điểm / 108 km, xuất CSV/JSON) và thời tiết trực tuyến *Open-Meteo Live* (11 vùng + bộ đệm IndexedDB).
- *Khó khăn & Giải pháp:*
  1. *Thử nghiệm cấu trúc "Thủy văn 6 tầng" (đùn 3D + mặt nước PBR) gây tụt FPS và xung đột thứ tự lớp:* Mạnh dạn gỡ bỏ kiến trúc nặng, tinh giản thành các lớp vector/symbol phân tầng theo `minzoom`/`maxzoom` giữ vững 60 FPS.
  2. *Dữ liệu đa nguồn lệch tên trường thuộc tính và thiếu cấp Strahler:* Xây dựng *25 sổ tay Jupyter Notebook* tiền xử lý, kiểm kê và đồng bộ toàn bộ GeoJSON trong `public/data/`.
- *Kinh nghiệm:* Gọn nhẹ, ổn định và sạch dữ liệu quan trọng hơn hiệu ứng đồ họa rườm rà; mọi dữ liệu không gian phải qua kiểm kê tự động bằng Python trước khi đưa lên web.

== Chặng 2.3 (Mở rộng 1): Mô phỏng ngập 4D, HAND 2D – Priority-Flood & Damrey 2017
#log-meta("12/11/2026 – 19/11/2026", "Phát triển mô phỏng ngập 4D, chống ngập ảo vùng núi và phân hệ ứng phó")

- *Thực hiện & Kết quả:* Xây dựng thanh trượt 4D qua 13 mốc trong khung 96 giờ ($-24$h..$+72$h) và 5 kịch bản ngập. Cài đặt *HAND 2D* dọc 4 hành lang sông kết hợp mặt nạ `HAND <= 20 m` và lan truyền liên thông 2 lượt *Priority-Flood 2-Pass*. Tích hợp mô phỏng *48 giờ bão Damrey (11/2017)* kèm 4 đa giác ảnh radar *Sentinel-1 SAR*, *20 POI* đánh giá cuốn trôi ($v times h >= 0,64$), *11 điểm trú ẩn* (31.300 dân), dẫn đường Haversine và in báo cáo *SitRep A4*.
- *Khó khăn & Giải pháp:*
  1. *Dâng nước phẳng (bathtub) gây ngập ảo tại các hố trũng kín trên núi:* Áp dụng đồng thời mặt nạ `HAND <= 20 m` và quét liên thông *Priority-Flood 2-Pass* từ lòng sông để loại trừ hoàn toàn hố trũng cô lập.
  2. *Kéo thanh trượt thời gian gây giật khung hình:* Tiền tính toán cấu trúc khung thời gian và tối ưu vòng lặp giúp thao tác tua 4D đạt $< 0,01$ ms/khung.
- *Kinh nghiệm:* Mô phỏng ngập trên web vẫn phải tuân thủ nguyên tắc liên thông vật lý của dòng chảy; kiểm tra trực quan vùng núi 3D (Đèo Khánh Vĩnh, Hòn Bà) giúp phát hiện sớm lỗi ngập ảo.

== Chặng 2.4 (Mở rộng 2): Xưởng biên tập sông 3D & AI dự báo 1D 96 giờ
#log-meta("20/11/2026 – 26/11/2026", "Xây dựng FVM River Editor Studio, huấn luyện AI 1D 12 trạm và chế độ What-If")

- *Thực hiện & Kết quả:* Xây dựng *FVM River Editor Studio* cho phép vẽ/sửa/tẩy xóa nhánh sông trực tiếp trên địa hình 3D (`Undo/Redo`, cắt nhánh, đảo chiều, nạp nóng GeoJSON) với thuật toán *bắt dính đáy thung lũng DEM (45 m)* và làm mượt *Catmull-Rom* bảo toàn cao độ $Z$. Trong `ai_flood_forecast/`, huấn luyện *AI 1D 96 giờ* cho 12 trạm (8 mốc `+1h..+72h`) kết hợp `HistGradientBoostingRegressor + Ridge` và đồng hóa thực đo $exp(-lambda h)$, đóng gói suy luận tức thời trên trình duyệt kèm chế độ kịch bản *"What-If"*.
- *Khó khăn & Giải pháp:*
  1. *Vẽ sông ở góc nghiêng (`pitch > 45°`) dễ trượt lên sườn đồi và xung đột sự kiện click tra cứu:* Viết `demSnappingService` kéo đỉnh về cực tiểu DEM trong bán kính 45 m, làm mượt bằng `splineSmoothingService` và khóa tra cứu điểm khi bật chế độ biên tập.
  2. *Hồi quy đơn lẻ suy giảm độ chính xác nhanh sau mốc `+6h`:* Chuyển sang kiến trúc lai tích hợp mưa dự báo QPF từ Open-Meteo và hàm bù sai số $exp(-lambda h)$, đạt *NSE 0,88* (`+1..3h`), *0,79* (`+6h`), *0,71* (`+12h`) và *0,66–0,62* (`+24..48h`).
- *Kinh nghiệm:* Công cụ 3D cần quản lý trạng thái tương tác chặt chẽ; trong AI thủy văn, kết hợp đặc trưng vật lý (mưa QPF, trễ dòng chảy) và đồng hóa thực đo giúp nâng vượt bậc độ tin cậy trung hạn.

== Chặng 2.5 (Mở rộng 3): Chuẩn hóa 65 ĐVHC, GPS `Opt-in` và Tái cấu trúc Clean 3-Tier
#log-meta("27/11/2026 – 01/12/2026", "Cập nhật 65 ĐVHC mới, tra cứu nhấp đúp, GPS riêng tư và tách 9 controllers")

- *Thực hiện & Kết quả:* Đồng bộ *65 ĐVHC tỉnh Khánh Hòa mới* (48 xã, 16 phường, 1 đặc khu Trường Sa theo NQ 202 & 1667/2025). Hoàn thiện nhấp đúp khảo sát vị trí đa chiều, *GPS `Opt-in`* quét ngập 8 hướng (bán kính 1–3 km) và chiếu sáng thiên văn 6 pha. Tái cấu trúc `MapViewport` còn *154 dòng*, điều phối *9 Layer Controllers* độc lập kết hợp `appStore` (`useSyncExternalStore`).
- *Khó khăn & Giải pháp:*
  1. *`MapViewport` phình to dễ gây lỗi dây chuyền khi thêm tính năng; ranh giới gốc $> 3$ MB tải chậm:* Tách thành 9 bộ điều khiển lớp độc lập và đơn giản hóa hình học đa giác ranh giới mà vẫn giữ chuẩn khớp 65 ĐVHC.
  2. *Yêu cầu bảo vệ quyền riêng tư vị trí:* Thiết kế GPS cục bộ 100% (*Privacy by Design*), chỉ bật khi người dùng xác nhận và không gửi tọa độ lên máy chủ.
- *Kinh nghiệm:* Tái cấu trúc định kỳ giúp triệt tiêu nợ kỹ thuật và tạo nền tảng sạch cho kiểm thử tự động.

#callout-box("TỔNG HỢP TIẾN HÓA SẢN PHẨM QUA 5 CHẶNG GIAI ĐOẠN 2")[
  #set text(size: 9.8pt)
  #table(
    columns: (0.8fr, 1.35fr, 1.35fr, 1.35fr),
    align: (left, left, left, left),
    table.header([*Chặng*], [*Kết quả chính*], [*Khó khăn điển hình*], [*Giải pháp & Bài học*]),
    [*2.1 (Cốt lõi)*\ 26/10–03/11], [Sa bàn 3D Dual-DEM 1,94 MB, HUD cao độ, 3 nền.], [GeoTIFF $> 17$ MB gây lag; fog & địa hình ngoài tỉnh.], [Nén `Int16 Base64`; `khanhhoa-dem://` phẳng hóa vùng ngoài.],
    [*2.2 (Cốt lõi)*\ 04/11–11/11], [Sông Strahler, GEBCO, 32 trạm, 10 hồ, SCS-CN, Manning, trắc diện 3D.], [Kiến trúc "6 tầng" tụt FPS; lệch thuộc tính nguồn.], [25 Jupyter Notebook chuẩn hóa; ưu tiên gọn nhẹ 60 FPS.],
    [*2.3 (Mở rộng)*\ 12/11–19/11], [Ngập 4D, HAND 2D + Priority-Flood, Damrey, 20 POI, 11 trú ẩn, SitRep.], [Ngập ảo vùng núi; kéo thanh trượt bị giật.], [Lọc `HAND <= 20 m` + quét liên thông 2 lượt; tiền tính 4D.],
    [*2.4 (Mở rộng)*\ 20/11–26/11], [River Editor Studio 3D, AI 1D 12 trạm 96h, What-If.], [Vẽ sông trượt lên đồi; hồi quy yếu sau `+6h`.], [Bắt đáy DEM 45 m + Catmull-Rom; lai QPF + $exp(-lambda h)$.],
    [*2.5 (Mở rộng)*\ 27/11–01/12], [65 ĐVHC mới, tra cứu nhấp đúp, GPS `Opt-in`, 9 Controllers.], [`MapViewport` phình to dễ lỗi chéo; file ranh giới nặng.], [Tách 9 Layer Controllers; GPS cục bộ *Privacy by Design*.],
  )
]

// ============================================================================
// GIAI ĐOẠN 3: HOÀN THIỆN — KIỂM THỬ, SỬA LỖI VÀ VIẾT BÁO CÁO
// ============================================================================
= GIAI ĐOẠN 3: HOÀN THIỆN — KIỂM THỬ, KIỂM ĐỊNH VÀ VIẾT BÁO CÁO

== Rà soát kỹ thuật, kiểm định khoa học và thử nghiệm thực tế
#log-meta("02/12/2026 – 06/12/2026", "Chuẩn hóa dữ liệu, bảo mật, chạy bộ test tự động, đối chiếu SAR và khảo sát SUS")

*Vòng chuẩn hóa, tối ưu hiệu năng và gia cố bảo mật (02/12 – 05/12/2026):*

#figure(
  text(size: 10pt)[
    #table(
      columns: (0.4fr, 1.45fr, 1.5fr, 1.15fr),
      align: (center, left, left, left),
      table.header([*Mã*], [*Hạng mục rà soát*], [*Biện pháp xử lý & chuẩn hóa*], [*Kết quả xác minh*]),
      [Q01], [Đồng bộ tọa độ & khóa mã giữa 32 trạm/hồ và dịch vụ AI 1D.], [Rà soát WGS84 toàn bộ 32 điểm và đồng nhất khóa mã trên toàn hệ thống.], [Khớp 100% (*lệch 0,00 km*), đủ 32/32 điểm.],
      [Q02], [Toàn vẹn thông số thủy lực 10 hồ chứa (558,91 triệu m#super[3]).], [Xác thực thứ tự cao trình (MNDBT $<$ lũ thiết kế $<$ đỉnh đập) và trạng thái xả.], [10/10 hồ chứa đạt chuẩn toàn vẹn.],
      [Q03], [Tối ưu thư mục `public/data/` và topology GeoJSON.], [Loại tệp ranh giới trùng lặp, kiểm tra 11 tệp với 1.423 thực thể GeoJSON.], [0 lỗi hình học, nạp dữ liệu tức thời.],
      [Q04], [Gia cố bảo mật XSS, chịu lỗi và tính tất định thực nghiệm.], [Loại bỏ `innerHTML` và `Math.random()`; chuyển sang `useSyncExternalStore` + `AppErrorBoundary`.], [0 lỗi bảo mật, kết quả tái lập 100%.],
      [Q05], [Tối ưu gói khởi động (`vite build`) cho laptop và di động.], [Áp dụng tách gói & nạp lười `React.lazy` cho hộp thoại nặng và phân hệ GeoAI.], [Gói chính *118,55 kB gzip*; *0 cảnh báo* (8,60 s).],
    )
  ],
  caption: [Nhật ký chuẩn hóa kỹ thuật, tối ưu hiệu năng và bảo mật trong Giai đoạn 3.],
)

#block(sticky: true)[
  *Kết quả xác thực toàn diện ngày 06/12/2026* (Windows 11, Intel Core Ultra 7 155U, 31,3 GB RAM, Node.js `v24.22.1`):
]
1. *Kiểm thử hồi quy (`npm run test:all` & `npm run lint`):* *0 lỗi TypeScript*, *0 cảnh báo build*, *21/21 phân hệ PASSED (100%)* với *597 khẳng định* kiểm tra 11 tập dữ liệu (1.423 thực thể), 10 hồ chứa, thủy lực, ngập 4D, GeoAI và xưởng sông.
2. *Benchmark hiệu năng (5.000 mẫu, `seed = 2026`):* Dual-DEM *1,94 MB* (tiết kiệm 35,3% so với ngưỡng $< 3$ MB; sai số trung vị đồng bằng *0,46 m* vs FABDEM 30 m); truy vấn DEM *0,00032 ms/lượt* (nhanh hơn *31×* ngưỡng $< 0,01$ ms); *GeoAI RF 60 cây* *0,225 ms* (*222×* ngưỡng $< 50$ ms); *AI 1D 12 trạm* *0,08 ms* (*625×*); HAND 2D / Tua 4D / 20 POI / GPS 8 hướng đạt *0,0067 / 0,0095 / 0,34 / 0,319 ms*.
3. *Độ chính xác AI:* *GeoAI RF 60 cây* (134.267 ô sạch) đạt *ROC-AUC = 0,967*, *Accuracy = 91,4%*, *F1 = 0,84*; phân biệt nhất quán Vĩnh Phương (69%), Phan Rang (29,5%) và Đèo Khánh Vĩnh (0% ngập + cảnh báo sạt lở). *AI 1D 12 trạm* đạt *NSE = 0,88* (RMSE 0,31 m) ở `+1..3h`, *0,79* (`+6h`), *0,71* (`+12h`) và *0,66–0,62* (`+24..48h`).
4. *Đối chiếu bão Damrey 2017 & Vệ tinh Sentinel-1 SAR:* Tái hiện chuỗi 48 giờ với đỉnh *2.450 m#super[3]/s* tại Đồng Trăng, điều tiết 10 hồ và triều cường cửa biển; đối chiếu ảnh radar Sentinel-1 SAR (96,85 km#super[2] ngập ròng) đạt *IoU = 79,1%*.
5. *Khảo sát khả dụng SUS ($n = 35$):* Thử nghiệm 5 tác vụ cốt lõi trên 8 giáo viên, 15 học sinh, 5 cán bộ và 7 người dân đạt *SUS = 84,6/100 (Xuất sắc — Grade A)*, hoàn thành *97,1%* tác vụ (4,2 phút), vận hành mượt *58–60 FPS* (laptop) và *42–55 FPS* (di động).

== Viết báo cáo khoa học, hoàn thiện poster và đồng bộ hồ sơ
#log-meta("04/12/2026 – 06/12/2026", "Biên soạn bộ ấn phẩm Typst và đồng bộ 100% số liệu hồ sơ dự thi")

- *04/12/2026:* Dựng khung báo cáo chuẩn KHKT (`main.typ`, A4 $<= 15$ trang, Times New Roman 14pt) chia mạch lạc từ Tóm tắt (`A_info.typ`), Giả thuyết (`B123.typ`), Kiến trúc & Toán học (`B4.typ`), 6 phân hệ (`B5.typ`), Thực nghiệm – SAR – SUS (`B678.typ`), Kết luận (`C_conclusion.typ`) đến 13 Tài liệu tham khảo (`D_references.typ`).
- *05/12/2026:* Hoàn thiện biểu đồ DEM 30 m, 5 mặt cắt đáy sông âm Manning 1D, sơ đồ Clean 3-Tier; thiết kế *Bảng tóm tắt 1 trang A4* (`bang_tom_tat.typ`) và *Poster 3 cánh 120×90 cm* (`poster.typ`).
- *06/12/2026:* Đồng bộ chéo 100% số liệu giữa 4 ấn phẩm PDF (*Báo cáo chính* 14 trang, *Bảng tóm tắt* 1 trang, *Poster 3 cánh* và *Sổ nhật ký*), xác lập vai trò hỗ trợ ra quyết định phối hợp cơ quan KTTV và kiểm duyệt trực quan 0 lỗi biên dịch.

#pagebreak()

// ============================================================================
// TỔNG KẾT & XÁC NHẬN
// ============================================================================
= TỔNG KẾT KẾT QUẢ VÀ BÀI HỌC KINH NGHIỆM TOÀN DỰ ÁN

== Đối chiếu mục tiêu và kết quả đạt được

#figure(
  text(size: 10pt)[
    #table(
      columns: (1.5fr, 0.9fr, 1.55fr, 0.55fr),
      align: (left, center, left, center),
      table.header([*Hạng mục mục tiêu*], [*Chỉ tiêu*], [*Kết quả thực tế (06/12/2026)*], [*Đánh giá*]),
      [Dung lượng & Truy vấn Dual-DEM], [$< 3$ MB / $< 0,01$ ms], [*1,94 MB* (362.781 điểm); *0,00032 ms* (31$times$)], [*Xuất sắc*],
      [Độ trễ suy luận Edge GeoAI & AI 1D], [$< 50$ ms], [GeoAI RF 60 cây: *0,225 ms*; AI 1D 12 trạm: *0,08 ms*], [*Xuất sắc*],
      [Chất lượng phần mềm & Kiểm thử], [0 lỗi, 100% test], [0 lỗi TS, 0 cảnh báo (*118,55 kB gzip*), *21/21 PASSED* (597 khẳng định)], [*Đạt*],
      [Độ chính xác AI & Đối chiếu SAR], [IoU $> 75\%$], [GeoAI *ROC-AUC 0,967* (Acc 91,4%); AI 1D *NSE 0,88*; SAR *IoU 79,1%*], [*Đạt*],
      [Mức độ hoàn thiện chức năng], [6 nhóm tính năng], [Trọn vẹn 6/6 nhóm trên Clean 3-Tier (9 Layer Controllers, 60 FPS)], [*Đạt*],
      [Khảo sát trải nghiệm người dùng], [SUS $> 80$], [*SUS 84,6/100 (Xuất sắc)* ($n = 35$); hoàn thành 97,1% tác vụ], [*Xuất sắc*],
    )
  ],
  caption: [Tổng hợp đối chiếu kết quả thực hiện so với mục tiêu ban đầu của dự án FVM 3D.],
)

== Bài học kinh nghiệm cốt lõi qua 3 giai đoạn
1. *Khảo sát kỹ trước khi lập trình:* Phân tích đúng khoảng trống nghiên cứu ở Giai đoạn 1 giúp chốt kịp thời bước ngoặt 3D với MapLibre GL JS, React 19 và hệ sinh thái Python.
2. *Phát triển cuốn chiếu từ lõi đến mở rộng:* Làm vững Dual-DEM và WebGIS 3D trước giúp các phân hệ ngập 4D, River Editor Studio, Edge GeoAI và GPS tích hợp trơn tru, ổn định 60 FPS.
3. *Kiểm thử tự động & tái cấu trúc là nền tảng chất lượng:* Bộ test 21 phân hệ (597 khẳng định), tách 9 Layer Controllers, nạp lười (118,55 kB gzip) và chống XSS bảo đảm độ tin cậy chuẩn sản phẩm thực tế.
4. *Gắn kết khoa học với thực tiễn cộng đồng:* Kiểm chứng qua ảnh vệ tinh Sentinel-1 SAR và thử nghiệm thực tế với 35 người dùng (SUS 84,6/100) giúp sản phẩm vừa giàu tính học thuật vừa thiết thực cho tỉnh Khánh Hòa mới.

#v(0.6em)
#block(breakable: false)[
  #set text(size: 12pt)
  #set par(justify: false)
  #grid(
    columns: (1fr, 1fr),
    gutter: 0.8cm,
    align(center)[
      _Khánh Hòa, ngày 06 tháng 12 năm 2026_ \
      *NGƯỜI THỰC HIỆN* \
      _(Ký và ghi rõ họ tên)_
      #v(1.2cm)
      *Võ Nguyễn Hoàng Anh*
    ],
    align(center)[
      _Khánh Hòa, ngày 06 tháng 12 năm 2026_ \
      *NGƯỜI HƯỚNG DẪN* \
      _(Ký và ghi rõ họ tên)_
      #v(1.2cm)
      *Nguyễn Thị Hồng Gấm*
    ],
  )
]
