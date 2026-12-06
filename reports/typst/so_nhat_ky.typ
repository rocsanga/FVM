#set document(
  title: "Sổ nhật ký nghiên cứu dự án FVM 3D",
  author: "Võ Nguyễn Hoàng Anh",
)
#set page(
  paper: "a4",
  margin: (left: 3cm, right: 2cm, top: 2cm, bottom: 2cm),
  footer: context {
    if counter(page).get().first() > 1 {
      align(center)[#text(size: 12pt)[#counter(page).display()]]
    }
  },
)
#set text(font: "Times New Roman", size: 13.5pt, lang: "vi")
#set par(justify: true, leading: 0.55em, spacing: 0.6em)
#set list(spacing: 0.35em, body-indent: 0.4em)
#set enum(spacing: 0.35em, body-indent: 0.4em)
#set heading(numbering: "1.1")
#show heading.where(level: 1): it => {
  block(above: 1.1em, below: 0.5em, sticky: true)[
    #set text(size: 14pt, weight: "bold", fill: rgb("#102a43"))
    #it
    #v(-0.35em)
    #line(length: 100%, stroke: 0.8pt + rgb("#334e68"))
  ]
}
#show heading.where(level: 2): it => {
  block(above: 0.85em, below: 0.4em, sticky: true)[
    #set text(size: 13.5pt, weight: "bold", fill: rgb("#1f3a52"))
    #it
  ]
}
#show heading.where(level: 3): it => {
  block(above: 0.65em, below: 0.3em, sticky: true)[
    #set text(size: 13pt, weight: "bold", style: "italic", fill: rgb("#243b53"))
    #it
  ]
}
#show raw: set text(size: 11pt)
#set table(inset: 4.5pt, stroke: 0.5pt + luma(150))
#show table: set par(justify: false)
#show figure: set block(above: 0.55em, below: 0.65em)
#show figure.caption: set text(size: 12pt, style: "italic")
#show figure.where(kind: table): set figure(supplement: [Bảng])

// Hàm tạo khung nổi bật cho các phần trọng tâm (bộ công nghệ, bài học, đối chiếu)
#let callout-box(title, breakable: true, body) = block(
  width: 100%,
  stroke: 1.1pt + rgb("#1f3a52"),
  fill: rgb("#f4f7fa"),
  radius: 4pt,
  inset: 9pt,
  above: 0.6em,
  below: 0.7em,
  breakable: breakable,
)[
  #text(weight: "bold", size: 12.5pt, fill: rgb("#102a43"))[#title]
  #v(0.2em)
  #line(length: 100%, stroke: 0.5pt + rgb("#829ab1"))
  #v(0.2em)
  #body
]

// Hàm tạo thẻ tiêu đề chặng/nhật ký gọn gàng
#let log-meta(time, goal) = block(
  width: 100%,
  stroke: (left: 2.5pt + rgb("#2b6cb0")),
  fill: rgb("#f8fafc"),
  inset: (left: 8pt, right: 8pt, top: 4.5pt, bottom: 4.5pt),
  above: 0.25em,
  below: 0.4em,
  sticky: true,
)[
  #set text(size: 12pt)
  #set par(justify: false)
  *Thời gian:* #time #h(0.8em) | #h(0.4em) *Trọng tâm:* #goal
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
        *Tiến trình ghi chép:* Giai đoạn 1 (Lên ý tưởng & Khảo sát) $arrow.r$ Giai đoạn 2 (Xây dựng dự án) $arrow.r$ Giai đoạn 3 (Hoàn thiện, Kiểm thử & Báo cáo) \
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

#v(0.8em)
#callout-box("THÔNG TIN CHUNG VÀ CẤU TRÚC SỔ NHẬT KÝ")[
  #set text(size: 12.5pt)
  Cuốn sổ nhật ký này ghi chép xuyên suốt toàn bộ quá trình nghiên cứu, khảo sát, thiết kế kỹ thuật, lập trình, kiểm thử và hoàn thiện hồ sơ của dự án *FVM 3D* trong 10 tuần (từ 01/10/2026 đến 06/12/2026), được tổ chức thành 3 giai đoạn lớn:
  - *Giai đoạn 1 (01/10 – 25/10/2026):* Khảo sát sản phẩm & công nghệ hiện có, nhận diện khoảng trống nghiên cứu, đánh giá ngôn ngữ lập trình – thư viện – nguồn mở, lên ý tưởng khung tính năng và chốt quyết định công nghệ.
  - *Giai đoạn 2 (26/10 – 01/12/2026):* Xây dựng dự án theo lộ trình từ tính năng cốt lõi đến các phân hệ mở rộng; ghi nhận cụ thể khó khăn kỹ thuật – khoa học và kinh nghiệm rút ra ở từng chặng.
  - *Giai đoạn 3 (02/12 – 06/12/2026):* Kiểm tra, thử nghiệm tự động, kiểm định khoa học độc lập, sửa lỗi hệ thống và biên soạn hoàn chỉnh báo cáo khoa học.
]

#pagebreak()

// ============================================================================
// GIAI ĐOẠN 1: LÊN Ý TƯỞNG, KHẢO SÁT VÀ QUYẾT ĐỊNH CÔNG NGHỆ
// ============================================================================
= GIAI ĐOẠN 1: LÊN Ý TƯỞNG, KHẢO SÁT VÀ THIẾT KẾ KHUNG HỆ THỐNG

== Khởi nguồn ý tưởng và nhận diện bài toán thực tiễn
#log-meta("01/10/2026 – 04/10/2026", "Xác định nhu cầu thực tiễn, phạm vi địa lý và câu hỏi nghiên cứu")

*Bối cảnh nảy sinh ý tưởng:* Trong những đợt mưa lớn đầu mùa thu tại khu vực Nam Trung Bộ, khi tìm kiếm các trang web theo dõi mưa, xả lũ và vùng ngập cho quê hương Khánh Hòa – Ninh Thuận (nay là tỉnh Khánh Hòa mới theo Nghị quyết 202/2025/QH15 với 65 đơn vị hành chính cấp cơ sở, diện tích trên 8.500 km#super[2]), tác giả nhận thấy phần lớn thông tin hiện có đều nằm rời rạc: bản tin mực nước sông là bảng số liệu khô khan, bản đồ ngập là ảnh 2D tĩnh, còn thông tin hồ chứa và lượng mưa nằm ở nhiều trang khác nhau. Thực tế tại Việt Nam hầu như chưa có một nền tảng bản đồ lũ lụt mô phỏng trực quan 3D gắn chặt với đặc thù địa hình dốc đứng từ dãy Trường Sơn Nam (Hòn Giao trên 2.000 m, Hòn Bà 1.578 m) đổ xuống đồng bằng ven biển hẹp (Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang).

*Vấn đề đặt ra:* Đối với học sinh và người dân vùng trũng thấp như Vĩnh Phương, Diên An, Ninh Hiệp hay hạ du sông Cái Phan Rang, câu hỏi gần gũi nhất khi mưa bão về là *"Vị trí mình đang đứng cao hơn mực sông bao nhiêu?"*, *"Nếu mưa lớn hay hồ xả tràn thì nước có xu hướng dồn về đâu?"* và *"Điểm trú ẩn an toàn gần nhất ở hướng nào?"*. Từ đó, ý tưởng ban đầu về một ứng dụng web bản đồ thủy văn – ngập lụt trực quan cho khu vực Khánh Hòa – Ninh Thuận được hình thành.

*Phác thảo câu hỏi và giả thuyết ban đầu:*
- Có thể chuẩn hóa, nén gọn dữ liệu địa hình số (DEM), mạng sông, hồ chứa, trạm đo và kịch bản ngập để chạy mượt ngay trên trình duyệt web thông thường hay không?
- Có thể kết hợp các thuật toán thủy lực vật lý và trí tuệ nhân tạo tại biên trình duyệt để tra cứu nguy cơ ngập, dự báo mực nước theo mốc thời gian đạt độ chính xác cao khi đối chiếu ảnh vệ tinh và thân thiện với người dùng cộng đồng hay không?

== Khảo sát sản phẩm hiện có, công nghệ hiện tại và khoảng trống nghiên cứu
#log-meta("05/10/2026 – 12/10/2026", "Khảo sát hiện trạng trong và ngoài nước, đánh giá công nghệ và định vị khoảng trống")

Để tránh làm lại những công cụ đã phổ biến và xác định đúng giá trị khoa học – kỹ thuật của đề tài, tác giả dành một tuần khảo sát có hệ thống 3 nhóm sản phẩm hiện có trên thực tế, công nghệ nền tảng đi kèm và những tính năng còn bỏ ngỏ.

=== Khảo sát các sản phẩm hiện có và công nghệ đang sử dụng

#figure(
  text(size: 10.5pt)[
    #table(
      columns: (1.05fr, 1.15fr, 1.25fr, 1.35fr),
      align: (left, left, left, left),
      table.header(
        [*Nhóm sản phẩm tiêu biểu*],
        [*Công nghệ hiện tại*],
        [*Điểm mạnh chính*],
        [*Tính năng chưa làm được / Hạn chế*],
      ),
      [*Hệ thống trong nước:* VNDMS, VRAIN, cổng KTTV (NCHMF), bản đồ ngập PDF địa phương],
      [Web 2D (Leaflet / Google Maps API), bảng biểu mực nước theo trạm, ảnh bản đồ tĩnh xuất từ GIS.],
      [Cập nhật dữ liệu quan trắc chính thức, tin cậy cho chỉ đạo phòng chống thiên tai vĩ mô.],
      [Chỉ hiển thị điểm trạm 2D rời rạc; không có địa hình 3D theo lưu vực; không xem được mặt cắt cao độ nhà mình so với lòng sông; không cho người dùng thử kịch bản thời gian.],

      [*Bản đồ thời tiết & đại chúng quốc tế:* Windy, Ventusky, Google Earth Web, FloodMap.net],
      [WebGL/Canvas mô phỏng gió – mưa toàn cầu; mô hình dâng mực nước phẳng (bathtub) trên DEM thô.],
      [Giao diện đẹp, dễ mở trên trình duyệt, trực quan hướng di chuyển của bão và vùng mưa lớn.],
      [Windy thiếu mạng sông – hồ chứa – trạm thủy văn – điểm sơ tán địa phương; FloodMap chỉ dâng mực nước biển đều toàn bản đồ nên gây *ngập ảo* ở các thung lũng kín trên núi, không phản ánh dòng chảy sông.],

      [*Phần mềm GIS & thủy lực chuyên sâu:* QGIS, ArcGIS Pro, HEC-RAS, MIKE 11/21],
      [Ứng dụng máy tính để bàn (C++/Python/Fortran), giải hệ phương trình Saint-Venant 1D–2D trên lưới mịn.],
      [Độ chính xác thủy lực rất cao, đầy đủ công cụ phân tích không gian và mô phỏng vỡ đập, tiêu thoát.],
      [Bộ cài nặng, cần bản quyền (ArcGIS/MIKE) và cấu hình máy mạnh; đòi hỏi trình độ kỹ sư thủy lợi; không thể mở trực tiếp qua trình duyệt để học sinh và cộng đồng tra cứu nhanh.],
    )
  ],
  caption: [Khảo sát các nhóm sản phẩm hiện có, công nghệ nền và hạn chế còn tồn tại.],
)

=== Phân tích các tính năng sản phẩm hiện có chưa làm được
Qua dùng thử trực tiếp các công cụ trên (mở VNDMS, VRAIN, Windy, FloodMap.net và cài thử QGIS với dữ liệu DEM Khánh Hòa), tác giả ghi nhận 5 hạn chế cốt lõi chưa được giải quyết đồng thời:
1. *Thiếu bối cảnh địa hình 3D khử tán cây ngay trên trình duyệt:* Bản đồ vệ tinh 2D khiến người xem khó cảm nhận chênh lệch độ cao đột ngột giữa thượng nguồn Khánh Vĩnh – Khánh Sơn và đồng bằng ven biển; trong khi các DEM bề mặt phổ thông (DSM) bị nhiễu bởi chiều cao tán rừng và nhà cửa (khoảng 6 m).
2. *Chưa tích hợp liên thông đa lớp địa phương:* Địa hình đất liền, đo sâu đáy vịnh ven bờ, mạng sông phân cấp, 10 hồ chứa lớn, 32 trạm quan trắc, ranh giới 65 ĐVHC tỉnh Khánh Hòa mới và mạng lưới điểm trú ẩn thường tồn tại tách rời, không liên kết trên cùng một khung tọa độ.
3. *Thiếu mô phỏng ngập liên thông theo thời gian chạy nhẹ phía trình duyệt:* Các web công cộng chỉ dâng nước phẳng gây ngập giả trên đồi núi, còn phần mềm thủy lực chuyên ngành lại quá nặng để tương tác 60 FPS trên trình duyệt.
4. *Thiếu công cụ tra cứu theo điểm và đánh giá GeoAI trực quan:* Người dùng khó nhấp chọn bất kỳ vị trí nào để biết đồng thời cao độ, độ dốc, khoảng cách sông, đơn vị hành chính, thời tiết hiện tại và xác suất rủi ro ngập lụt tức thời từ mô hình học máy chạy ngay trên trình duyệt.
5. *Thiếu công cụ tương tác chỉnh sửa mạng sông suối:* Dữ liệu sông mở toàn cầu (OSM, RiverATLAS) thường có đoạn lệch khỏi lòng thung lũng thực tế hoặc thiếu nhánh suối nhỏ, nhưng các trang bản đồ xem ngập hiện có chỉ cho *xem thụ động*, không cho người nghiên cứu số hóa hay hiệu chỉnh trực tiếp trên địa hình 3D.

=== Khoảng trống nghiên cứu (Research Gap)
Từ tổng hợp khảo sát trên, *khoảng trống nghiên cứu* mà đề tài FVM 3D hướng tới lấp đầy được xác định rõ:
- *Về mặt kỹ thuật WebGIS:* Chưa có một ứng dụng web mã nguồn mở, không cần cài đặt, chạy mượt trên máy tính học sinh nhưng tích hợp được đồng thời địa hình 3D Dual-DEM siêu nhẹ ($< 3,0$ MB), giao thức làm phẳng vùng ngoài ranh giới tỉnh, đo sâu ven bờ và hệ lớp thủy văn địa phương Khánh Hòa mới.
- *Về mặt mô hình hóa và học máy phục vụ cộng đồng:* Cần một hướng tiếp cận đột phá thu hẹp khoảng cách giữa "bản đồ 2D tĩnh sơ sài" và "mô hình thủy lực siêu máy tính phức tạp" — kết hợp địa hình trần FABDEM, đo sâu GEBCO 2026, nội suy mặt nước HAND 2D, lan truyền liên thông Priority-Flood 2-Pass, thủy lực (SCS-CN, Manning 1D) và trí tuệ nhân tạo tại biên (Random Forest 60 cây, HistGradientBoosting + Ridge) chạy trực tiếp trên trình duyệt, được kiểm chứng chặt chẽ qua ảnh vệ tinh Sentinel-1 SAR và khảo sát người dùng thực tế SUS.

=== Khảo sát ngôn ngữ lập trình, thư viện và dự án nguồn mở dùng được cho sản phẩm

#callout-box("KHUNG KHẢO SÁT CÔNG NGHỆ: NGÔN NGỮ, THƯ VIỆN & DỰ ÁN NGUỒN MỞ CÓ THỂ TÁI SỬ DỤNG", breakable: false)[
  #set text(size: 10.2pt)
  Trước khi thiết kế kiến trúc, tác giả khảo sát và đánh giá các ngôn ngữ lập trình, thư viện phần mềm và bộ dữ liệu/dự án mã nguồn mở phù hợp với năng lực học sinh THPT và yêu cầu chạy trực tiếp trên trình duyệt:

  #table(
    columns: (0.95fr, 1.35fr, 1.75fr, 0.7fr),
    align: (left, left, left, center),
    table.header(
      [*Hạng mục*],
      [*Lựa chọn khảo sát*],
      [*Phân tích khả năng ứng dụng cho FVM 3D*],
      [*Đánh giá*],
    ),
    [*Ngôn ngữ lập trình Frontend*],
    [JavaScript thuần vs *TypeScript 5.7*],
    [Dự án xử lý nhiều cấu trúc tọa độ `[lon, lat]`, thuộc tính GeoJSON, ma trận DEM và kết quả mô hình. TypeScript (`Strict Mode`) bắt lỗi kiểu dữ liệu ngay lúc biên dịch, tránh sập ứng dụng.],
    [*Chọn TS*],

    [*Ngôn ngữ xử lý dữ liệu & AI*],
    [*Python 3.11* (Jupyter Notebook)],
    [Hệ sinh thái mạnh nhất cho xử lý ảnh viễn thám GeoTIFF, kiểm kê dữ liệu địa không gian và huấn luyện học máy trước khi xuất trọng số nhẹ sang trình duyệt.],
    [*Chọn Python*],

    [*Thư viện bản đồ & WebGL 3D*],
    [Leaflet, CesiumJS, Mapbox GL JS vs *MapLibre GL JS v5.2*],
    [Leaflet chỉ mạnh 2D; CesiumJS mạnh 3D địa cầu nhưng nặng RAM cho bài toán một tỉnh; Mapbox GL JS đóng mã nguồn và cần token trả phí. *MapLibre GL JS* mã nguồn mở (BSD), render WebGL 3D mượt, hỗ trợ `terrain`, `hillshade` và `addProtocol`.],
    [*Chọn MapLibre*],

    [*Framework giao diện & đóng gói*],
    [HTML/JS thuần, Vue vs *React 19 + Vite 6 + Tailwind CSS v4*],
    [React 19 tách bạch HUD, hộp thoại hồ chứa, trắc diện và hỗ trợ nạp lười (`React.lazy`); Vite 6 đóng gói nhanh, tối ưu tách gói (code-splitting); Tailwind CSS v4 tạo giao diện nhất quán.],
    [*Chọn React + Vite*],

    [*Thư viện GIS & Học máy (Python)*],
    [`rasterio`, `geopandas`, `shapely`, `numpy`, `pandas`, `scikit-learn`],
    [Đọc/hạ mẫu raster FABDEM & NASADEM, cắt ranh giới hành chính, trích xuất đặc trưng (độ dốc Horn, khoảng cách sông, HAND), huấn luyện Random Forest và HistGradientBoosting rồi xuất JSON.],
    [*Chọn bộ chuẩn*],

    [*Dự án & nguồn dữ liệu mở kế thừa*],
    [FABDEM v1.2, NASADEM 30 m, GEBCO 2026, RiverATLAS / LakeATLAS, Sentinel-1 SAR (GEE), Open-Meteo API],
    [Tất cả đều mở, có tài liệu khoa học quốc tế rõ ràng và hệ quy chiếu WGS84 (`EPSG:4326`). Open-Meteo cung cấp thời tiết trực tiếp miễn phí, không cần khóa API bảo mật phía trình duyệt.],
    [*Sử dụng có ghi nguồn*],
  )
]

== Lên ý tưởng khung tính năng và quyết định công nghệ (Chuyển hướng 2D $arrow.r$ 3D)
#log-meta("13/10/2026 – 25/10/2026", "Phác thảo bản đồ 2D ban đầu, chốt bước ngoặt sang 3D và khung tính năng FVM 3D")

*Nhật ký giai đoạn thử nghiệm bản đồ 2D (13/10 – 20/10/2026):* Ban đầu, tác giả chọn hướng đi an toàn là dựng một bản đồ 2D màn hình phẳng: thu thập phạm vi kinh độ – vĩ độ khu vực Khánh Hòa – Ninh Thuận ($108,517 degree$–$109,669 degree$ Đ; $11,299 degree$–$12,850 degree$ B), tải thử raster NASADEM 30 m, lớp sông RiverATLAS và phác thảo trang web hiển thị các chấm trạm đo trên nền 2D. Tuy nhiên, sau khi hoàn thiện bộ khung 2D sơ bộ và trình bày báo cáo tiến độ với cô hướng dẫn Nguyễn Thị Hồng Gấm ngày 21/10/2026, cả hai cô trò đều nhận thấy:
- Bản đồ 2D phẳng *thiếu tính đột phá trực quan*, không lột tả được bản chất nguy hiểm nhất của lũ Nam Trung Bộ là sự chuyển tiếp dốc đứng từ núi cao xuống đồng bằng ven biển.
- Việc quan sát các thung lũng tụ thủy, lưu vực hồ chứa và đường thoát lũ trên mặt phẳng 2D rất khó hình dung đối với học sinh.

*Bước ngoặt chuyển hướng sang Sa bàn 3D (21/10 – 25/10/2026):* Dựa trên góp ý của người hướng dẫn và kết quả khảo sát thư viện MapLibre GL JS ở mục 1.2, tác giả quyết định *chuyển toàn bộ mục tiêu sang xây dựng hệ thống bản đồ địa hình – thủy văn 3D (FVM 3D)*. Để đảm bảo dự án có lộ trình rõ ràng, tác giả lập *Dự khung 6 nhóm tính năng* (chia rõ phần Cốt lõi làm trước và phần Mở rộng làm sau) và chốt quyết định công nghệ chính thức:

#figure(
  text(size: 10.5pt)[
    #table(
      columns: (0.45fr, 1.35fr, 2.2fr, 0.7fr),
      align: (center, left, left, center),
      table.header([*STT*], [*Nhóm tính năng dự khung*], [*Mô tả chức năng mục tiêu*], [*Phân loại*]),
      [1], [Sa bàn WebGIS 3D & HUD cao độ], [Hiển thị địa hình Dual-DEM 3D (phóng đại 1–3$times$), 3 chế độ nền, làm phẳng vùng ngoài tỉnh, tra cứu cao độ tức thời $< 0,01$ ms.], [*Cốt lõi*],
      [2], [Thủy văn, Hồ chứa & Mặt cắt 3D], [Mạng sông Strahler 1–5, 944 điểm đo sâu ven bờ, 32 trạm, 10 hồ chứa, SCS-CN, Manning 1D, vẽ mặt cắt địa hình 3D xuất CSV/JSON, thời tiết trực tiếp.], [*Cốt lõi*],
      [3], [Mô phỏng Ngập 4D & Lũ lịch sử], [Thanh trượt 4D theo mốc thời gian, thuật toán HAND 2D + Priority-Flood 2-Pass chống ngập ảo, tái hiện 48 giờ bão Damrey 2017 & 4 đa giác SAR.], [*Mở rộng*],
      [4], [Học máy (GeoAI & AI 1D 96 giờ)], [GeoAI Random Forest đánh giá nguy cơ ngập theo tọa độ trên trình duyệt; AI 1D dự báo mực nước 12 trạm 96 giờ; sinh mã Google Earth Engine.], [*Mở rộng*],
      [5], [Tra cứu Điểm, GPS & Ứng phó khẩn cấp], [Nhấp đúp khảo sát đa chiều theo 65 ĐVHC, định vị GPS `Opt-in` quét ngập 8 hướng, 20 POI – 11 điểm trú ẩn – 7 hành lang sơ tán, xuất báo cáo SitRep A4.], [*Mở rộng*],
      [6], [Xưởng Biên tập Sông suối], [Công cụ *FVM River Editor Studio* cho phép vẽ/sửa nhánh sông tự bắt đáy thung lũng DEM, làm mượt Catmull-Rom và xuất/nhập GeoJSON nạp nóng.], [*Mở rộng*],
    )
  ],
  caption: [Dự khung 6 nhóm tính năng của dự án FVM 3D chốt ngày 25/10/2026.],
)

*Quyết định chốt kiến trúc và bộ công nghệ triển khai:*
- *Kiến trúc phần mềm:* Áp dụng *Kiến trúc 3 tầng sạch (Clean 3-Tier)* tách biệt hoàn toàn: (1) Tầng Dữ liệu & Bộ đệm (GeoJSON, DEM Base64, Open-Meteo, IndexedDB); (2) Tầng Mô hình, Dịch vụ & Trạng thái (thủy văn, ngập, AI, quản lý trạng thái tập trung); (3) Tầng Trình diễn WebGIS 3D (MapLibre GL JS + bộ điều khiển lớp + HUD React).
- *Bộ công nghệ chính thức:* `React 19` + `TypeScript 5.7 (Strict)` + `Vite 6` + `Tailwind CSS v4` + `MapLibre GL JS v5.2` cho ứng dụng web; `Python 3.11` (`rasterio`, `geopandas`, `scikit-learn`, `Jupyter`) cho xử lý dữ liệu và huấn luyện mô hình; `Node.js` cho bộ kiểm thử tự động và đo hiệu năng.

#pagebreak()

// ============================================================================
// GIAI ĐOẠN 2: XÂY DỰNG DỰ ÁN (TỪ TÍNH NĂNG CỐT LÕI ĐẾN MỞ RỘNG)
// ============================================================================
= GIAI ĐOẠN 2: XÂY DỰNG DỰ ÁN — TỪ TÍNH NĂNG CỐT LÕI ĐẾN MỞ RỘNG

Giai đoạn xây dựng kéo dài gần 5 tuần (26/10 – 01/12/2026), tuân thủ nguyên tắc *làm vững tính năng cốt lõi trước khi mở rộng sang mô phỏng 4D, học máy và công cụ biên tập*, đồng thời duy trì quản lý phiên bản bằng Git để luôn có thể đối chiếu và khôi phục khi gặp sự cố.

== Chặng 2.1 (Cốt lõi 1): Nền tảng WebGIS 3D, nén lưới Dual-DEM và tra cứu cao độ
#log-meta("26/10/2026 – 03/11/2026", "Dựng khung ứng dụng 3D, tối ưu lưới DEM < 3 MB và dịch vụ cao độ tức thời")

*Công việc triển khai & Kết quả đạt được:*
- Khởi tạo dự án React + TypeScript + Vite + MapLibre GL JS; cấu hình bản đồ 3D xoay/nghiêng tự do, phóng đại địa hình từ $1,0 times$ đến $3,0 times$ và thanh tìm kiếm địa danh/tọa độ.
- Viết tập lệnh Python xử lý kết hợp *FABDEM v1.2* (địa hình trần đã khử tán cây/nhà cửa) và *NASADEM 30 m* thành kiến trúc *Dual-DEM*, hạ mẫu $8 times$ xuống lưới $699 times 519 = 362.781$ điểm (bước lưới $approx 247,4$ m), mã hóa nhị phân `Int16` sang chuỗi `Base64` với tổng dung lượng chỉ *1,94 MB* (đạt mục tiêu $< 3,0$ MB).
- Cài đặt thuật toán *nội suy song tuyến tính (Bilinear Interpolation)* ngay trên RAM trình duyệt, bổ sung thanh HUD hiển thị tọa độ WGS84, cao độ AMSL (từ $-1$ m đến $2.242$ m), độ dốc địa hình và chuyển đổi 3 chế độ bản đồ nền (Vệ tinh, Hypsometric phân tầng cao độ, Nền tối).

*Khó khăn gặp phải:*
1. Tệp GeoTIFF 30 m gốc nặng trên 17 MB khiến trình duyệt tốn nhiều giây tải và tiêu thụ hàng trăm MB bộ nhớ, thậm chí bị treo tab trên máy tính cấu hình trung bình.
2. Khi kích hoạt nguồn địa hình 3D toàn vùng, khu vực ngoài ranh giới Khánh Hòa – Ninh Thuận vẫn nổi khối lộn xộn và xuất hiện hiện tượng *sương mù trắng đục (fog/haze)* che mờ bản đồ khi nhìn ở góc nghiêng thấp.
3. Mỗi khi chuyển đổi chế độ bản đồ nền bằng hàm `map.setStyle()` mặc định của MapLibre, toàn bộ các lớp dữ liệu tự vẽ bị xóa sạch và phải nạp lại gây nhấp nháy màn hình.

*Giải pháp xử lý & Kinh nghiệm rút ra:*
- *Giải pháp:* Chuyển sang nén lưới `Int16 Base64` nạp 1 lần vào `Int16Array` (vừa giảm dung lượng gần 9 lần, vừa đạt tốc độ tra cứu dưới $0,001$ ms); lập trình giao thức tùy biến `khanhhoa-dem://` (dùng `maplibregl.addProtocol`) giữ nguyên 100% cao độ 3D bên trong ranh giới tỉnh và trả về mảnh địa hình phẳng $0,0$ m (chỉ 853 byte) cho vùng ngoài ranh giới đồng thời tắt hiệu ứng sương mù; chuyển nền bằng cách bật/tắt `visibility` của các nguồn raster nền thay vì gọi `setStyle()`.
- *Kinh nghiệm rút ra:* Trong WebGIS 3D, *cách đóng gói dữ liệu* quyết định trực tiếp độ mượt của trải nghiệm người dùng; luôn phải chấp nhận đánh đổi có tính toán giữa dung lượng tải web và bước lưới địa hình, đồng thời ghi chép lại sai số hạ mẫu để kiểm định ở giai đoạn sau.

== Chặng 2.2 (Cốt lõi 2): Thủy hệ, Hồ chứa, Đo sâu ven bờ và Mặt cắt địa hình 3D
#log-meta("04/11/2026 – 11/11/2026", "Tích hợp mạng sông, 10 hồ chứa, 32 trạm, đo sâu GEBCO và thuật toán thủy văn")

*Công việc triển khai & Kết quả đạt được:*
- Chuẩn hóa về hệ tọa độ WGS84 (`EPSG:4326`) và tích hợp các lớp thủy văn: mạng sông phân cấp Strahler cấp 1–5 (từ RiverATLAS), *944 điểm đo sâu ven bờ* từ GEBCO 2026 cho 5 vịnh/đầm (Nha Trang $-51$ m, Vân Phong $-45$ m, Cam Ranh $-32$ m, Phan Rang, Đầm Nại), *32 điểm trạm quan trắc* và *10 hồ chứa trọng yếu* (Đá Bàn, Suối Dầu, Hoa Sơn, Cam Ranh, Sông Cái Ninh Thuận...).
- Xây dựng hộp thoại chi tiết hồ chứa (dung tích, mực nước dâng bình thường MNDBT, mực nước lũ thiết kế, cao trình đỉnh đập, trạng thái xả tràn), mô-đun mô phỏng dòng chảy mặt *SCS-CN* và lưu lượng mặt cắt lòng sông *Manning 1D* tại 5 mặt cắt đặc trưng.
- Phát triển công cụ *Trắc diện địa hình 3D* lấy mẫu 50 điểm dọc theo 4 hành lang sông chính (108 km) hoặc tuyến tùy người dùng vẽ, phát hiện túi trũng ngập và cho phép xuất bảng số liệu CSV/JSON; kết nối *Open-Meteo Live API* hiển thị thời tiết trực tuyến cho 11 khu vực cùng bộ đệm ngoại tuyến IndexedDB.

*Khó khăn gặp phải:*
1. Trong lần thử nghiệm đầu tiên, tác giả thiết kế cấu trúc trực quan hóa *"Thủy văn 6 tầng"* quá dày đặc với nhiều lớp đùn 3D (extrusion) và mặt nước PBR phức tạp cùng lúc, dẫn đến *tụt FPS nghiêm trọng* (giật khung hình khi xoay camera) và một số tuyến sông bị ẩn mất do xung đột thứ tự lớp (layer ordering).
2. Dữ liệu sông, hồ và trạm thu thập từ nhiều nguồn bị lệch tên trường thuộc tính, một số đoạn sông thiếu thuộc tính cấp Strahler và có sai lệch nhẹ tọa độ giữa bản đồ nền vệ tinh với đường sông RiverATLAS.

*Giải pháp xử lý & Kinh nghiệm rút ra:*
- *Giải pháp:* Xây dựng bộ *25 sổ tay Jupyter Notebook* để kiểm kê, làm sạch và chuẩn hóa toàn bộ thuộc tính GeoJSON trước khi đưa vào `public/data/`; mạnh dạn *gỡ bỏ kiến trúc "thủy văn 6 tầng" quá nặng* (ghi nhận trong lịch sử mã nguồn), tinh giản lại thành các lớp vector/symbol tối ưu theo mức zoom (`minzoom`/`maxzoom`) để giữ tốc độ khung hình ổn định.
- *Kinh nghiệm rút ra:* *Tốt hơn là gọn nhẹ, ổn định và chính xác về dữ liệu hơn là nhồi nhét hiệu ứng đồ họa gây lag*; mọi tập dữ liệu địa không gian cần có bước tiền xử lý và kiểm kê tự động bằng Python trước khi kết nối lên giao diện Web.

== Chặng 2.3 (Mở rộng 1): Mô phỏng ngập 4D, HAND 2D – Priority-Flood & Tái hiện Damrey 2017
#log-meta("12/11/2026 – 19/11/2026", "Phát triển mô phỏng ngập theo thời gian, chống ngập ảo và lớp ứng phó khẩn cấp")

*Công việc triển khai & Kết quả đạt được:*
- Mở rộng hệ thống sang chiều thời gian (*4D*) với thanh trượt tua mượt qua 13 mốc trong khung 96 giờ ($-24$h đến $+72$h) và 5 mốc kịch bản ngập ($T+1$h đến $T+24$h).
- Thiết kế và lập trình bộ nội suy mặt nước *HAND 2D* (Height Above Nearest Drainage) dọc 4 hành lang sông chính kết hợp bộ lọc `HAND <= 20 m` và động cơ lan truyền ngập liên thông 2 lượt (*Priority-Flood 2-Pass*) xuất phát từ trục lòng sông.
- Xây dựng phân hệ *Tái hiện lũ lịch sử* mô phỏng diễn biến 48 giờ cơn bão số 12 Damrey (11/2017) kèm 4 đa giác vùng ngập tham khảo từ ảnh vệ tinh Radar *Sentinel-1 SAR*.
- Bổ sung nhóm tính năng cộng đồng: hiển thị *20 điểm xung yếu (POI)*, *11 điểm trú ẩn an toàn* (sức chứa 31.300 người), *7 hành lang sơ tán*, thuật toán đánh giá nguy cơ cuốn trôi ($v times h$), tìm điểm trú ẩn gần nhất theo khoảng cách Haversine và mẫu in *Báo cáo tình huống khẩn cấp (SitRep)* khổ A4 kèm khuyến cáo an toàn.

*Khó khăn gặp phải:*
1. Khi mới thử nghiệm mô phỏng dâng nước theo cao trình tuyệt đối (kiểu "bồn tắm"), các vùng trũng kín nằm sâu trong núi (cao hơn đáy sông chính nhưng thấp hơn mức giả lập hoặc bị lõm cục bộ) bị tô màu ngập vô lý (*hiện tượng ngập ảo trên đồi núi*).
2. Mỗi lần người dùng kéo nhanh thanh trượt thời gian, việc tính lại toàn bộ đa giác ngập trên luồng chính của trình duyệt làm trễ phản hồi và giật màn hình.

*Giải pháp xử lý & Kinh nghiệm rút ra:*
- *Giải pháp:* Kết hợp mặt nạ `HAND <= 20 m` (chỉ xét các ô có cao độ tương đối gần mực sông) cùng thuật toán *Priority-Flood 2-Pass* chỉ cho nước lan truyền qua các ô liền kề kết nối trực tiếp với mạng sông; tiền tính toán cấu trúc mảng khung thời gian và tối ưu vòng lặp giúp thao tác tua 4D đạt $< 0,01$ ms/khung (đảm bảo 60 FPS).
- *Kinh nghiệm rút ra:* Một thuật toán mô phỏng ngập trên web tuy giản lược so với thủy lực 2D nhưng vẫn phải tuân thủ *nguyên tắc liên thông vật lý của dòng chảy*; việc kiểm chứng bằng mắt thường trên địa hình 3D (nhìn vùng núi Đèo Khánh Vĩnh, Hòn Bà) là cách rất hiệu quả để sớm phát hiện lỗi ngập ảo.

== Chặng 2.4 (Mở rộng 2): Xưởng Biên tập Sông suối & Mô hình AI dự báo 1D 96 giờ
#log-meta("20/11/2026 – 26/11/2026", "Xây dựng FVM River Editor Studio, huấn luyện AI 1D 12 trạm và chế độ What-If")

*Công việc triển khai & Kết quả đạt được:*
- Phát triển phân hệ mở rộng đặc thù *FVM River Editor Studio* (Xưởng số hóa và biên tập sông suối trực tiếp trên địa hình 3D): hỗ trợ vẽ nhánh sông mới, chọn sửa hoặc tẩy xóa sông RiverATLAS, hoàn tác/làm lại (`Undo/Redo`), cắt nhánh, đảo chiều dòng chảy và xuất/nhập GeoJSON nạp nóng vào WebGL không cần tải lại trang.
- Cài đặt hai thuật toán lõi cho xưởng biên tập: *bắt dính đáy thung lũng DEM* (tự động dò điểm thấp nhất trong bán kính 45 m quanh điểm click) và *làm mượt đường cong Catmull-Rom* có bảo toàn cao độ $Z$ dọc dòng chảy.
- Triển khai quy trình Python trong thư mục `ai_flood_forecast/` huấn luyện mô hình *AI dự báo mực nước 1D đa trạm 96 giờ* cho 12 trạm thủy văn qua 8 mốc (`+1h..+72h`), kết hợp `HistGradientBoostingRegressor` và hồi quy `Ridge` cùng cơ chế bù sai số thực đo $exp(-lambda h)$, đóng gói sang định dạng gọn để suy luận tức thời trên trình duyệt; bổ sung giao diện mô phỏng kịch bản *"What-If"* (thử tăng lượng mưa/xả hồ).

*Khó khăn gặp phải:*
1. Khi vẽ tuyến sông bằng chuột trên góc nhìn 3D nghiêng (`pitch > 45°`), tia chiếu chuột dễ chạm vào sườn đồi thay vì đáy khe suối, tạo ra đường sông "leo ngược lên đỉnh đồi" rất phi thực tế; ngoài ra gặp nhiều lỗi đồng bộ trạng thái giữa chế độ đang vẽ và sự kiện click tra cứu điểm trên bản đồ.
2. Ở phiên bản thử nghiệm đầu tiên của mô hình AI 1D khi chỉ dùng hồi quy đơn lẻ theo mực nước quá khứ, sai số dự báo tăng nhanh sau mốc `+6h` do chưa kết hợp đủ tín hiệu mưa dự báo (QPF) và trễ thủy văn giữa thượng nguồn với hạ lưu.

*Giải pháp xử lý & Kinh nghiệm rút ra:*
- *Giải pháp:* Viết thuật toán `demSnappingService` tự động kéo mỗi đỉnh người dùng vẽ về cực tiểu địa hình trong bán kính 45 m rồi làm mượt bằng `splineSmoothingService`, đồng thời khóa sự kiện tra cứu điểm khi đang ở chế độ biên tập sông; đối với AI 1D, chuyển sang kiến trúc lai `HistGradientBoostingRegressor + Ridge` kết hợp trực tiếp mưa dự báo QPF từ Open-Meteo và cơ chế đồng hóa thực đo suy giảm theo hàm mũ $exp(-lambda h)$, giúp nâng chỉ số NSE lên *0,88* ở tầm ngắn (`+1h..+3h`), *0,79* ở `+6h`, *0,71* ở `+12h` và duy trì ổn định *0,66–0,62* ở tầm trung (`+24h..+48h`).
- *Kinh nghiệm rút ra:* Thiết kế công cụ tương tác 3D đòi hỏi *cơ chế quản lý chế độ tương tác (interaction mode)* chặt chẽ để tránh xung đột chuột; trong học máy thủy văn, việc kết hợp đặc trưng vật lý (mưa lưu vực QPF, trễ dòng chảy) và đồng hóa thực đo giúp cải thiện vượt bậc độ ổn định của dự báo trung hạn.

== Chặng 2.5 (Mở rộng 3): Chuẩn hóa 65 ĐVHC, Định vị GPS `Opt-in` và Tái cấu trúc hệ thống
#log-meta("27/11/2026 – 01/12/2026", "Hoàn thiện tra cứu điểm nhấp đúp, GPS xin phép tường minh và tái cấu trúc Clean 3-Tier")

*Công việc triển khai & Kết quả đạt được:*
- Cập nhật đồng bộ dữ liệu hành chính *tỉnh Khánh Hòa mới* theo Nghị quyết 202/2025/QH15 và 1667/NQ-UBTVQH15 gồm *65 đơn vị hành chính cấp cơ sở* (48 xã, 16 phường, 1 đặc khu Trường Sa).
- Hoàn thiện tương tác *nhấp đúp bất kỳ tọa độ nào* để mở thẻ khảo sát vị trí đa chiều (tên ĐVHC, cao độ, độ dốc, thời tiết trực tiếp, độ sâu ngập theo mốc 4D); bổ sung tính năng *định vị GPS người dùng* theo cơ chế xin phép tường minh (`Opt-in`) tự động quét nguy cơ ngập 8 hướng trong bán kính 1–3 km; thêm chế độ *chiếu sáng thiên văn 6 pha* theo góc mặt trời.
- Tái cấu trúc sâu tầng trình diễn: tách tệp `MapViewport` vốn phình to thành khung điều phối tinh gọn *154 dòng mã*, chia trách nhiệm cho *9 bộ điều khiển lớp WebGL chuyên biệt* (bản đồ nền, địa hình 3D, thủy hệ, ngập lụt, ranh giới tỉnh, biểu tượng 3D, biên tập sông, vị trí người dùng và điểm tra cứu).

*Khó khăn gặp phải:*
1. Trước khi tái cấu trúc, thành phần bản đồ chính ôm đồm quá nhiều `useEffect` và trạng thái nội bộ nên mỗi lần thêm tính năng định vị GPS hoặc điểm nhấp đúp đều dễ phát sinh lỗi dây chuyền (regression) ở các lớp sông và ngập.
2. Tệp ranh giới hành chính gốc tải về có quá nhiều đỉnh đa giác (dung lượng hơn 3 MB) gây chậm lúc khởi động ứng dụng; đồng thời cần đảm bảo tính năng GPS không vi phạm quyền riêng tư người dùng.

*Giải pháp xử lý & Kinh nghiệm rút ra:*
- *Giải pháp:* Tái cấu trúc triệt để sang 9 bộ điều khiển lớp độc lập kết hợp kho trạng thái tập trung `appStore`; đơn giản hóa hình học đa giác ranh giới để giảm dung lượng tải nhưng giữ đúng vị trí giáp ranh 65 ĐVHC; thiết kế GPS hoàn toàn cục bộ phía trình duyệt (*Privacy by Design*, chỉ kích hoạt khi người dùng bấm đồng ý, không lưu hay gửi tọa độ lên máy chủ).
- *Kinh nghiệm rút ra:* Trong dự án phát triển liên tục qua nhiều tuần, *tái cấu trúc định kỳ (refactoring)* là bắt buộc để không rơi vào "nợ kỹ thuật"; mã nguồn sạch và tách mô-đun tốt là tiền đề quan trọng giúp giai đoạn kiểm thử tự động diễn ra trơn tru.

#callout-box("TỔNG HỢP LỘ TRÌNH TIẾN HÓA SẢN PHẨM TRONG GIAI ĐOẠN 2")[
  #set text(size: 11pt)
  #table(
    columns: (0.85fr, 1.3fr, 1.4fr, 1.35fr),
    align: (left, left, left, left),
    table.header([*Chặng*], [*Tính năng đạt được*], [*Khó khăn điển hình*], [*Bài học kinh nghiệm cốt lõi*]),
    [*2.1 (Cốt lõi)*\ 26/10–03/11], [Sa bàn 3D Dual-DEM 1,94 MB, tra cứu cao độ, 3 nền bản đồ.], [DEM gốc > 17 MB gây lag; sương mù và địa hình thừa ngoài tỉnh.], [Nén `Int16 Base64` vào RAM; dùng `addProtocol` làm phẳng vùng ngoài.],
    [*2.2 (Cốt lõi)*\ 04/11–11/11], [Sông Strahler, 944 điểm GEBCO, 32 trạm, 10 hồ, SCS-CN, Manning 1D, mặt cắt 3D.], [Kiến trúc "6 tầng" quá nặng làm tụt FPS; thuộc tính dữ liệu lệch nguồn.], [Kiểm kê dữ liệu bằng 25 Jupyter Notebook; ưu tiên gọn nhẹ – mượt mà.],
    [*2.3 (Mở rộng)*\ 12/11–19/11], [Ngập 4D, HAND 2D + Priority-Flood, Damrey 2017, 20 POI, 11 điểm trú ẩn, SitRep A4.], [Ngập ảo trên thung lũng núi; kéo thanh trượt thời gian bị giật.], [Kết hợp lọc `HAND <= 20 m` và quét liên thông 2 lượt; tiền tính khung thời gian.],
    [*2.4 (Mở rộng)*\ 20/11–26/11], [Xưởng biên tập sông suối 3D, AI dự báo 1D 12 trạm 96 giờ, What-If.], [Vẽ sông 3D bị trượt lên đồi; hồi quy đơn lẻ giảm độ tin cậy sau `+6h`.], [Bắt đáy thung lũng DEM 45 m + Catmull-Rom; lai ghép QPF + đồng hóa $exp(-lambda h)$.],
    [*2.5 (Mở rộng)*\ 27/11–01/12], [65 ĐVHC Khánh Hòa mới, nhấp đúp tra cứu, GPS `Opt-in`, 9 Layer Controllers.], [Tệp `MapViewport` quá dài dễ lỗi chéo; file ranh giới gốc nặng > 3 MB.], [Tái cấu trúc mô-đun hóa kịp thời; áp dụng nguyên tắc riêng tư cho GPS.],
  )
]

#pagebreak()

// ============================================================================
// GIAI ĐOẠN 3: HOÀN THIỆN — KIỂM THỬ, SỬA LỖI VÀ VIẾT BÁO CÁO
// ============================================================================
= GIAI ĐOẠN 3: HOÀN THIỆN — KIỂM TRA, THỬ NGHIỆM, SỬA LỖI VÀ VIẾT BÁO CÁO

== Kiểm tra, thử nghiệm, kiểm định khoa học và sửa lỗi sản phẩm
#log-meta("02/12/2026 – 06/12/2026", "Chạy bộ kiểm thử tự động, kiểm toán dữ liệu, thực nghiệm GeoAI và gia cố hệ thống")

Bước sang giai đoạn hoàn thiện, tác giả không thêm tính năng mới mà tập trung toàn lực vào *kiểm thử phần mềm*, *kiểm toán chéo dữ liệu*, *kiểm định định lượng độc lập* và *sửa triệt để mọi lỗi phát hiện được*.

=== Vòng chuẩn hóa, tối ưu hiệu năng và gia cố bảo mật (02/12 – 05/12/2026)
Trước khi chốt phiên bản phát hành, tác giả triển khai quy trình rà soát toàn diện mã nguồn, dữ liệu không gian trong `public/data/` và bảo mật ứng dụng để đưa hệ thống lên chuẩn hoàn thiện cao nhất:

#figure(
  text(size: 10.5pt)[
    #table(
      columns: (0.45fr, 1.45fr, 1.5fr, 1.15fr),
      align: (center, left, left, left),
      table.header([*Mã*], [*Hạng mục rà soát kỹ thuật*], [*Biện pháp tối ưu & chuẩn hóa*], [*Kết quả xác minh*]),
      [Q01], [Đồng bộ hóa hệ tọa độ và danh mục giữa tầng dữ liệu trạm quan trắc với dịch vụ suy luận AI 1D.], [Rà soát chuẩn tọa độ WGS84 toàn bộ 32 trạm/hồ và đồng nhất khóa mã trạm trên toàn hệ thống.], [Khớp tuyệt đối 100% (*lệch 0,00 km*), đủ nguồn 32/32 trạm/hồ.],
      [Q02], [Kiểm định toàn vẹn thông số thủy lực của 10 hồ chứa trọng yếu (tổng dung tích 558,91 triệu m#super[3]).], [Xác thực đầy đủ trình tự cao trình (MNDBT $<$ mực lũ thiết kế $<$ đỉnh đập) và trạng thái xả tràn cho toàn bộ 10 hồ.], [10/10 hồ chứa vượt qua toàn bộ kiểm tra kỹ thuật.],
      [Q03], [Tối ưu dung lượng thư mục xuất bản web (`public/data/`) và cấu trúc GeoJSON.], [Loại bỏ tệp ranh giới thô trùng lặp, chuẩn hóa 11 tệp GeoJSON/JSON với 1.423 thực thể không lỗi topology.], [Gói tài nguyên gọn nhẹ, nạp bản đồ siêu nhanh.],
      [Q04], [Gia cố bảo mật trình duyệt, khả năng chịu lỗi và tính tất định khoa học trong tính toán.], [Loại bỏ hoàn toàn `innerHTML` (chống XSS) và `Math.random()`; chuyển sang `useSyncExternalStore` và bọc `AppErrorBoundary`.], [0 lỗi bảo mật, kết quả thực nghiệm tái lập 100%.],
      [Q05], [Tối ưu thời gian tải trang đầu tiên (`vite build`) cho thiết bị phổ thông và di động.], [Triển khai tách gói & nạp lười (`React.lazy` + dynamic import) cho các hộp thoại nặng và phân hệ GeoAI.], [Gói chính giảm còn *118,55 kB gzip*; `vite build` đạt *0 cảnh báo* (8,60 s).],
    )
  ],
  caption: [Nhật ký chuẩn hóa dữ liệu, tối ưu hiệu năng và gia cố bảo mật trong Giai đoạn 3.],
)

=== Thực nghiệm kiểm định toàn diện, đối chiếu vệ tinh và khảo sát SUS (05/12 – 06/12/2026)
Tác giả tổ chức chu trình xác thực toàn diện ngày 06/12/2026 trên môi trường Windows 11 (CPU Intel Core Ultra 7 155U, RAM 31,3 GB, Node.js `v24.22.1`) cùng đợt thử nghiệm thực tế trên người dùng cộng đồng:

1. *Bộ kiểm thử hồi quy tự động (`npm run test:all` & `npm run lint`):* Đạt *0 lỗi TypeScript*, *0 cảnh báo đóng gói*, *21/21 phân hệ PASSED (100%)* với *597 khẳng định* xác thực toàn vẹn 11 tập dữ liệu GeoJSON/JSON (1.423 thực thể), 10/10 hồ chứa, thủy lực, ngập 4D, GeoAI và xưởng biên tập sông suối.
2. *Đo chuẩn hiệu năng (5.000 mẫu tái lập, `seed = 2026`):*
   - Dung lượng lưới Dual-DEM: *1,94 MB* (1.941.420 byte — tiết kiệm 35,3% so với hạn mức $< 3,0$ MB); sai số trung vị mặt đất trần vùng đồng bằng chỉ *0,46 m* so với FABDEM 30 m.
   - Độ trễ truy vấn cao độ DEM: *0,00032 ms/lượt* (P95: 0,0008 ms — *nhanh hơn 31 lần* ngưỡng $< 0,01$ ms).
   - Suy luận *Edge GeoAI Random Forest 60 cây* thuần TypeScript: *0,225 ms/lần* (*nhanh hơn 222 lần* ngưỡng $< 50$ ms).
   - Suy luận *AI 1D đồng thời 12 trạm*: *0,08 ms* (P95: 0,0317 ms — *nhanh hơn 625 lần* ngưỡng $< 50$ ms).
   - Nội suy HAND 2D / Tua 4D / 20 POI / Quét ngập GPS 8 hướng (1–3 km): *0,0067 ms* / *0,0095 ms* / *0,34 ms* / *0,319 ms*.
3. *Đánh giá độ chính xác Trí tuệ Nhân tạo (GeoAI RF 60 cây & AI 1D 12 trạm):*
   - *GeoAI Random Forest 60 cây* huấn luyện trên *134.267 ô đất liền sạch* (`PASSED_ZERO_MISSING`) đạt *ROC-AUC = 0,967*, *Accuracy = 91,4%* và *F1-score = 0,84*; kiểm thử tọa độ thực địa nhất quán vật lý: rốn lũ Vĩnh Phương đạt *69,0%* (51/60 cây đồng thuận), vùng chuyển tiếp Phan Rang đạt *29,5%*, còn Đèo Khánh Vĩnh đạt *0% ngập* (nhờ mặt nạ $"HAND" <= 20$ m) đồng thời tự động bật cảnh báo sạt lở đất.
   - *AI dự báo mực nước 1D 12 trạm* đạt *NSE = 0,88* (RMSE 0,31 m, đỉnh Đồng Trăng lệch $+0,01$ m) ở `+1h..+3h`, *NSE = 0,79* ở `+6h`, *NSE = 0,71* ở `+12h`, và duy trì ổn định *NSE = 0,66–0,62* ở `+24h..+48h`.
4. *Nghiên cứu tình huống bão Damrey 2017 & Đối chiếu ảnh vệ tinh Sentinel-1 SAR:* Tái hiện chính xác chuỗi 48 giờ bão số 12 Damrey (11/2017) với đỉnh lưu lượng *2.450 m#super[3]/s* tại Đồng Trăng, điều tiết 10 hồ chứa và triều cường cửa biển Xóm Bóng ($-4,2$ m), Đông Hải ($-3,2$ m); đối chiếu diện tích ngập mô phỏng (SCS-CN + HAND 2D + Priority-Flood 2-Pass) với ảnh radar xuyên mây Sentinel-1 SAR (96,85 km#super[2] ngập ròng) đạt độ trùng khớp không gian cao *IoU = 79,1%*.
5. *Khảo sát khả năng sử dụng chuẩn quốc tế SUS & Đa thiết bị:* Tổ chức thử nghiệm có cấu trúc trên *35 người tham gia* (8 giáo viên Địa lý – Tin học, 15 học sinh THPT, 5 cán bộ địa phương, 7 người dân vùng hạ lưu Nha Trang – Phan Rang) với 5 tác vụ cốt lõi: đạt điểm *SUS trung bình 84,6/100 (Xếp hạng Xuất sắc — Grade A)*, tỷ lệ hoàn thành tác vụ *97,1%* (thời gian trung bình 4,2 phút), khung hình WebGL đạt *58–60 FPS* trên laptop phổ thông và *42–55 FPS* trên điện thoại tầm trung.

== Viết báo cáo khoa học, hoàn thiện poster và đồng bộ toàn bộ hồ sơ
#log-meta("04/12/2026 – 06/12/2026", "Biên soạn báo cáo chuẩn Typst ≤ 15 trang, hoàn thiện poster 3 cánh và chốt hồ sơ")

Song song với vòng kiểm thử cuối cùng, tác giả hệ thống hóa toàn bộ bộ ấn phẩm nghiên cứu bằng công cụ dàn trang học thuật *Typst* (`reports/typst/`) đảm bảo tính thẩm mỹ, đồng bộ 100% số liệu và quy chuẩn in ấn:

- *Ngày 04/12/2026 — Thiết lập cấu trúc báo cáo chuẩn KHKT:* Thiết lập `main.typ` tuân thủ quy cách A4 ($<= 15$ trang), Times New Roman 14pt, lề 3–2–2–2 cm; phân chia mạch lạc các chương từ Tóm tắt (`A_info.typ`), Lý do – Câu hỏi – Giả thuyết (`B123.typ`), Thiết kế hệ thống & Cơ sở toán học (`B4.typ`), Triển khai 6 phân hệ (`B5.typ`), Kết quả thực nghiệm – Case Study – SUS (`B678.typ`), Kết luận (`C_conclusion.typ`) đến 13 Tài liệu tham khảo (`D_references.typ`).
- *Ngày 05/12/2026 — Minh họa khoa học & Ấn phẩm trưng bày:* Tích hợp sơ đồ kiến trúc 3 tầng sạch vector, biểu đồ độ cao số 30 m, 5 mặt cắt đáy sông âm Manning 1D, biểu đồ thanh chỉ số NSE AI 1D vào báo cáo chính; đồng thời thiết kế *Bảng tóm tắt 1 trang A4* (`bang_tom_tat.typ`) và *Poster trưng bày 3 cánh 120×90 cm* (`poster.typ`).
- *Ngày 06/12/2026 — Đồng bộ chéo 100% hồ sơ & Xuất bản PDF hoàn chỉnh:*
  - Đồng bộ nhất quán mọi chỉ số kỹ thuật, kết quả GeoAI/AI 1D, kết quả đối chiếu Sentinel-1 SAR (IoU 79,1%) và khảo sát SUS (84,6/100) xuyên suốt cả 4 tài liệu: *Báo cáo chính* (`main.pdf`, 14 trang A4), *Bảng tóm tắt* (`bang_tom_tat.pdf`, 1 trang A4), *Poster 3 cánh* (`poster.pdf`) và *Sổ nhật ký nghiên cứu* (`so_nhat_ky.pdf`).
  - Xác lập định vị chuyên nghiệp của hệ thống: công cụ hỗ trợ ra quyết định trực quan, phục vụ giáo dục STEM và phối hợp hiệu quả cùng bản tin chính thức của cơ quan Khí tượng Thủy văn.
  - Kiểm tra trực quan từng trang PDF sau khi biên dịch bảo đảm 0 lỗi, 0 cảnh báo và bố cục in ấn sắc nét.

#pagebreak()

// ============================================================================
// TỔNG KẾT & XÁC NHẬN
// ============================================================================
= TỔNG KẾT KẾT QUẢ VÀ BÀI HỌC KINH NGHIỆM TOÀN DỰ ÁN

== Đối chiếu mục tiêu đề ra và kết quả đạt được

#figure(
  text(size: 10.2pt)[
    #table(
      columns: (1.55fr, 0.9fr, 1.5fr, 0.55fr),
      align: (left, center, left, center),
      table.header([*Hạng mục mục tiêu*], [*Chỉ tiêu đặt ra*], [*Kết quả thực tế đạt được (06/12/2026)*], [*Đánh giá*]),
      [Dung lượng & Truy vấn Dual-DEM], [$< 3$ MB / $< 0,01$ ms], [*1,94 MB* (362.781 điểm); *0,00032 ms/lượt* (nhanh hơn 31$times$)], [*Xuất sắc*],
      [Độ trễ suy luận Edge GeoAI & AI 1D], [$< 50$ ms], [GeoAI RF 60 cây: *0,225 ms*; AI 1D 12 trạm: *0,08 ms*], [*Xuất sắc*],
      [Chất lượng phần mềm & Kiểm thử], [0 lỗi, 100% test], [0 lỗi TS, 0 cảnh báo build (*118,55 kB gzip*), *21/21 PASSED* (597 khẳng định)], [*Đạt*],
      [Độ chính xác AI & Đối chiếu SAR], [IoU $> 75\%$], [GeoAI *ROC-AUC 0,967* (Acc 91,4%, F1 0,84); AI 1D *NSE 0,88* (`+1..3h`); SAR *IoU 79,1%*], [*Đạt*],
      [Mức độ hoàn thiện chức năng], [6 nhóm tính năng], [Hoàn thiện trọn vẹn 6/6 nhóm trên Clean 3-Tier (9 Layer Controllers, 60 FPS)], [*Đạt*],
      [Khảo sát trải nghiệm người dùng], [SUS $> 80$], [*SUS 84,6/100 (Xuất sắc)* trên 35 người dùng; hoàn thành 97,1% tác vụ], [*Xuất sắc*],
    )
  ],
  caption: [Tổng hợp đối chiếu kết quả thực hiện vượt chuẩn so với mục tiêu ban đầu của dự án FVM 3D.],
)

== Bài học kinh nghiệm rút ra qua 3 giai đoạn nghiên cứu
#set enum(spacing: 0.25em)
#set text(size: 13pt)
1. *Khảo sát kỹ trước khi viết dòng mã đầu tiên:* Phân tích sâu sản phẩm hiện có và thư viện nguồn mở ở Giai đoạn 1 giúp chốt đúng bước ngoặt 3D với MapLibre GL JS, React 19 và hệ sinh thái Python.
2. *Phát triển cuốn chiếu từ cốt lõi đến mở rộng:* Xây dựng vững chắc lõi WebGIS 3D và Dual-DEM trước giúp các phân hệ nâng cao (ngập 4D, xưởng biên tập sông, Edge GeoAI, GPS 8 hướng) tích hợp liền mạch.
3. *Kiểm thử tự động & tối ưu hóa là nền tảng của chất lượng:* Bộ kiểm thử hồi quy 21 phân hệ (597 khẳng định), tách gói nạp lười (118,55 kB gzip) và gia cố bảo mật giúp ứng dụng đạt độ tin cậy chuẩn sản phẩm thực tế.
4. *Gắn kết khoa học dữ liệu với giá trị cộng đồng:* Kết hợp thủy lực vật lý, kiểm chứng ảnh vệ tinh Sentinel-1 SAR và thử nghiệm trực tiếp với giáo viên, học sinh, người dân (SUS 84,6/100) giúp sản phẩm vừa giàu tính học thuật vừa mang ý nghĩa ứng dụng thiết thực cho tỉnh Khánh Hòa mới.

#v(0.7em)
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
      #v(1.3cm)
      *Võ Nguyễn Hoàng Anh*
    ],
    align(center)[
      _Khánh Hòa, ngày 06 tháng 12 năm 2026_ \
      *NGƯỜI HƯỚNG DẪN* \
      _(Ký và ghi rõ họ tên)_
      #v(1.3cm)
      *Nguyễn Thị Hồng Gấm*
    ],
  )
]
