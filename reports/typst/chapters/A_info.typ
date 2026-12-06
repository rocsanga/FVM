#let navy = rgb("#0B2545")
#let deep-blue = rgb("#134074")
#let tint-bg = rgb("#EFF6FF")
#let border-blue = rgb("#93C5FD")

#align(center)[
  #text(size: 14.5pt, weight: "bold", fill: navy)[TÓM TẮT DỰ ÁN]
]
#v(0.15em)

*FVM 3D* (_Flood & Hydrology 3D Visualization & Simulation Map_) là nền tảng WebGIS 3D thế hệ mới chạy trực tiếp trên trình duyệt mà không cần cài đặt phần mềm chuyên dụng, thiết kế riêng cho không gian liên lưu vực *Khánh Hòa – Ninh Thuận* (tỉnh Khánh Hòa mới theo Nghị quyết 202/2025/QH15 với diện tích trên 8.500 km#super[2], 65 đơn vị hành chính cấp cơ sở). Giải quyết thực trạng dữ liệu thiên tai rời rạc ở dạng 2D tĩnh, dự án hợp nhất toàn diện *địa hình Dual-DEM 3D* (FABDEM v1.2/NASADEM), *đo sâu ven bờ* (GEBCO 2026 tới $-51$ m), *mạng sông phân cấp Strahler*, *32 trạm quan trắc*, *10 hồ chứa*, *khí tượng trực tiếp* (Open-Meteo Live), *mô phỏng ngập 4D* và *xưởng số hóa sông suối 3D* vào một sa bàn số thống nhất.

*Điểm đột phá khoa học – công nghệ:*
- *Kiến trúc 3 tầng sạch & nén địa hình siêu nhẹ:* Xây dựng bằng React 19, TypeScript 5.7 Strict Mode và MapLibre GL JS v5.2. Mã hóa Int16 Base64 nén lưới Dual-DEM *362.781 điểm* còn *1,94 MB* (giảm $> 90\%$ dung lượng), cho phép tra cứu cao độ trực tiếp trong RAM với độ trễ *0,00032 ms/lượt* (nhanh hơn 31 lần ngưỡng thiết kế).
- *Giao thức sa bàn `khanhhoa-dem://`:* Bảo toàn 100% địa hình 3D nội tỉnh Khánh Hòa mới và làm phẳng tức thời vùng ngoài ranh giới bằng mảnh địa hình 853 byte trong 0,0001 ms, triệt tiêu sương mù để vận hành mượt mà *60 FPS*.
- *Hội tụ Thủy lực Vật lý & Trí tuệ Nhân tạo tại biên (Edge GeoAI):* Kết hợp dòng chảy *SCS-CN*, mặt cắt đáy sông âm *Manning 1D*, *HAND 2D* chống ngập ảo trên núi và *Priority-Flood 2-Pass* cùng mô hình *GeoAI Random Forest 60 cây* chạy thuần TypeScript trên trình duyệt (*0,225 ms/lần*, ROC-AUC *0,967*, Accuracy *91,4%*) và *AI dự báo mực nước 1D 96 giờ* cho 12 trạm (*0,08 ms*, NSE *0,88* ở tầm ngắn `+1h..+3h`).
- *Xưởng số hóa thủy hệ trực tuyến (FVM River Editor Studio):* Cho phép vẽ, chỉnh sửa nhánh sông tự động bắt dính đáy thung lũng DEM 30 m, làm mượt *Catmull-Rom Spline* bảo toàn cao độ $Z$ và nạp nóng (_Hot-Reload_) tức thời vào sa bàn 3D.

*Kết quả thực nghiệm và giá trị thực tiễn:* Toàn hệ thống đạt *21/21 phân hệ kiểm thử tự động PASSED (100%, 597 khẳng định)*, 0 lỗi TypeScript, đóng gói web 0 cảnh báo (gói chính *118,55 kB gzip*). Đối chiếu trận bão lịch sử *Damrey 2017* với ảnh radar *Sentinel-1 SAR* đạt *IoU 79,1%*. Khảo sát 35 người dùng đạt điểm khả dụng *SUS 84,6/100 (Xuất sắc)*, khẳng định giá trị nổi bật cho cảnh báo sớm, quản trị thiên tai và giáo dục STEM địa phương.

#v(0.25em)
#block(
  width: 100%,
  fill: tint-bg,
  stroke: 0.8pt + border-blue,
  radius: 5pt,
  inset: (x: 8pt, y: 6pt),
)[
  #align(center)[
    #text(size: 11pt, weight: "bold", fill: navy)[CHỈ SỐ KỸ THUẬT NỔI BẬT CỦA HỆ THỐNG FVM 3D]
  ]
  #v(0.2em)
  #set text(size: 10.5pt)
  #set par(justify: false)
  #grid(
    columns: (1fr, 1fr, 1fr, 1fr),
    column-gutter: 6pt,
    align: center,
    block(fill: white, stroke: 0.5pt + border-blue, radius: 4pt, inset: 4.5pt, width: 100%)[
      #text(size: 13pt, weight: "bold", fill: deep-blue)[1,94 MB]\
      Dual-DEM 362.781 điểm\
      Tra cứu *0,00032 ms*
    ],
    block(fill: white, stroke: 0.5pt + border-blue, radius: 4pt, inset: 4.5pt, width: 100%)[
      #text(size: 13pt, weight: "bold", fill: deep-blue)[21/21 ĐẠT]\
      100% Kiểm thử tự động\
      597 khẳng định, 0 lỗi
    ],
    block(fill: white, stroke: 0.5pt + border-blue, radius: 4pt, inset: 4.5pt, width: 100%)[
      #text(size: 13pt, weight: "bold", fill: deep-blue)[0,225 ms]\
      GeoAI RF 60 cây\
      ROC-AUC *0,967*
    ],
    block(fill: white, stroke: 0.5pt + border-blue, radius: 4pt, inset: 4.5pt, width: 100%)[
      #text(size: 13pt, weight: "bold", fill: deep-blue)[84,6 / 100]\
      Điểm khả dụng SUS\
      Mượt mà *60 FPS*
    ],
  )
]
