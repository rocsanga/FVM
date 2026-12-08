#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")

= TRIỂN KHAI ỨNG DỤNG TRÊN TRÌNH DUYỆT

== Công nghệ, mã nguồn và lộ trình xây dựng

Ứng dụng web xây dựng bằng `React 19.0.0`, `TypeScript 5.7.3`, `Vite 6.2.0`, `Tailwind CSS 4.0.0` và `MapLibre GL JS 5.2.0`, kết hợp xử lý dữ liệu và học máy bằng Python (`scikit-learn`). Mã nguồn lưu trữ tại `https://github.com/rocsanga/FVM` (triển khai cục bộ qua `npm run dev` hoặc `npm run preview`, bản web tại `https://fvm-nu.vercel.app/`). Quá trình phát triển từ 01/10 đến 08/12/2026 gồm giai đoạn khảo sát và 5 chặng (chi tiết trong Sổ nhật ký nghiên cứu):
- *Chuẩn bị (01/10–25/10):* Khảo sát công cụ hiện có, chuyển từ nguyên mẫu 2D sang bản đồ 3D để thể hiện độ dốc núi – đồng bằng.
- *Chặng 1–2 (26/10–11/11):* Dựng nền bản đồ 3D, hạ mẫu địa hình kép ban đầu xuống 1,94 MB (247,4 m), tích hợp sông RiverATLAS, đo sâu GEBCO, #m.monitoring_network.total_points điểm giám sát và lập 25 sổ tay Jupyter kiểm kê dữ liệu.
- *Chặng 3–4 (12/11–26/11):* Loại bỏ lớp đai cao độ 3D và thử nghiệm 6 tầng gây giật hình; xây dựng lưới thủy lực #vi(m.dem_grid.hydro_raster_m) m, công cụ vẽ sông bắt dính đáy thung lũng và thử nghiệm mô hình học máy.
- *Chặng 5 (27/11–08/12):* Cập nhật #m.study_area.admin_units ĐVHC, đồng bộ tọa độ trạm/hồ (sửa lỗi vĩ độ trạm Phan Rang `NT-TV-01` và gắn cờ *vị trí tham khảo* cho #m.monitoring_network.outliers_gt_15m điểm còn lệch > 15 m), thay dự báo học máy 1D bằng chuỗi vật lý `ECMWF / GFS / ICON` khóa hạn sau `+6 giờ`, nâng cấp lưới web lên #m.dem_grid.resolution_m_vi m (#m.dem_grid.file_mb_vi MB), bổ sung *Tái hiện lũ lịch sử 3D*, tối ưu điện thoại (`< 640 px`) và tối ưu hiệu năng trình duyệt bằng Web Workers, mức chi tiết động (LOD) cùng 3 chế độ chất lượng tự động.

== Các chức năng chính, hiệu năng và an toàn thông tin

Giao diện web gồm ba không gian làm việc liên thông: *Bản đồ 3D*, *Bảng Giám Sát* và *FVM River & Waterbody Studio* (Hình 5, Hình 6, Hình 7 và Bảng 5). Khi đo thực nghiệm trên trình duyệt Chrome `1280×800` (CPU Intel Core Ultra 7 155U, `31,3 GB` RAM, bản đóng gói `vite preview`) sau đợt tối ưu ngày 08/12/2026, bản đồ 3D đạt trung bình #vi(m.browser_perf.before_after_scenarios.overview_rotate_pan.after_avgFps) FPS khi xoay nghiêng toàn cảnh, #vi(m.browser_perf.before_after_scenarios.nha_trang_zoom_rotate_pan.after_avgFps) FPS khi zoom cận cảnh Nha Trang, #vi(m.browser_perf.before_after_scenarios.historical_flood_replay_damrey.after_avgFps) FPS khi bật *Tái hiện lũ Damrey*, #vi(m.browser_perf.before_after_scenarios.river_studio.after_avgFps) FPS trong River Studio 2D và #vi(m.browser_perf.before_after_scenarios.mobile_390x844_4x_cpu_touch.after_avgFps) FPS trên giả lập điện thoại `390×844` tiết lưu 4× CPU (chi tiết trước/sau tối ưu ở Bảng 7). Phân hệ *Tái hiện lũ lịch sử 3D* (Hình 7a) cho phép tua diễn biến 72 giờ của 3 trận lũ (Damrey 2017, Toraji 2018, 11/2025) với tốc độ `0,5× / 1× / 2×`, tách màu vùng *tràn sông* với *trũng kín mưa đọng* và tự giảm mức chi tiết khi kéo camera. Trên điện thoại (`< 640 px`, Hình 7b–c), giao diện áp dụng cơ chế *đơn nhiệm* (tự ẩn các bảng phụ khi chọn một công cụ) và chế độ chất lượng tự hạ xuống `Vừa`/`Thấp` nếu FPS < 30 trong 3 giây đầu. Bảng Giám Sát (Hình 6) theo dõi tổng hợp #m.monitoring_network.total_points điểm (#m.monitoring_network.hydrology_stations trạm thủy văn gắn nhãn *"Mô phỏng giả lập"*, #m.monitoring_network.rain_stations trạm mưa kết nối Open-Meteo, #m.monitoring_network.reservoirs hồ chứa với #m.monitoring_network.open_meteo_regions khu vực khí tượng). Để đảm bảo minh bạch và quyền riêng tư:
- Không hiển thị nhãn *"An toàn"* cho bất kỳ điểm hay trạng thái mô phỏng nào; trạng thái không ngập được ghi rõ *"Chưa có dấu hiệu ngập (theo mô phỏng, không đảm bảo an toàn)"*, còn mọi mực nước/lưu lượng của #m.monitoring_network.hydrology_stations trạm sông đều gắn nhãn *"Mô phỏng giả lập"*.
- Chức năng đánh giá điểm bằng Rừng ngẫu nhiên hiển thị mức nguy cơ tương đối (không diễn giải như xác suất thực tế đã hiệu chuẩn); cao độ lưới #m.dem_grid.resolution_m_vi m hiển thị làm tròn mét kèm dấu `±`.
- Tọa độ GPS bật thủ công được xử lý 100% cục bộ trên trình duyệt, không gửi về máy chủ; phần ghi nhận nguồn nêu rõ giấy phép `CC BY-NC-SA 4.0` của FABDEM và bản quyền nền bản đồ của Esri, Google, EOX và OpenStreetMap/CARTO.

#figure(
  grid(
    columns: (1fr, 1fr),
    column-gutter: 6pt,
    [
      #block(stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
        #image("../assets/ui_map3d_overview.jpg", width: 96%)
      ]
      #v(1pt)
      #align(center)[#text(size: 10.5pt, style: "italic")[(a) Toàn cảnh 3D Khánh Hòa mới (42,9 FPS Chrome Desktop)]]
    ],
    [
      #block(stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
        #image("../assets/ui_map3d_nhatrang.jpg", width: 96%)
      ]
      #v(1pt)
      #align(center)[#text(size: 10.5pt, style: "italic")[(b) Chi tiết 3D Nha Trang – Diên Khánh & Đầm Nha Phu]]
    ],
  ),
  kind: image,
  caption: [Giao diện Bản đồ 3D trên FVM 3D (đo thực tế trên Chrome `1280×800`, Intel Core Ultra 7 155U): (a) toàn cảnh mạng sông hồ và ranh giới #m.study_area.admin_units ĐVHC cắt biên phẳng; (b) góc nghiêng 3D lưu vực Sông Cái Nha Trang kèm HUD cao độ DTM/DSM và bảng Open-Meteo.],
)

#figure(
  [
    #grid(
      columns: (1.86fr, 2.21fr),
      column-gutter: 6pt,
      align: top,
      [
        #block(stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
          #image("../assets/ui_monitoring_dashboard.jpg", width: 100%)
        ]
        #v(1pt)
        #align(center)[#text(size: 10.5pt, style: "italic")[(a) Bảng Giám Sát tổng hợp & khí tượng 11 địa bàn]]
      ],
      [
        #block(stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
          #image("../assets/ui_hydro_stations_grid.jpg", width: 100%)
        ]
        #v(1pt)
        #align(center)[#text(size: 10.5pt, style: "italic")[(b) Mạng lưới 9 trạm thủy văn (nhãn "Mô phỏng giả lập")]]
      ],
    )
    #v(3pt)
    #align(center)[
      #block(width: 48%, stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
        #image("../assets/ui_river_studio.jpg", width: 100%)
      ]
      #v(1pt)
      #text(size: 10.5pt, style: "italic")[(c) Xưởng biên tập FVM River & Waterbody Studio (60,0 FPS, bắt dính DEM 30 m & xuất GeoJSON)]
    ]
  ],
  kind: image,
  caption: [Các phân hệ giám sát thủy văn và biên tập sông hồ 3D trên FVM 3D.],
)

#figure(
  align(center)[
    #block(width: 72%)[
      #grid(
        columns: (1.605fr, 0.93fr),
        column-gutter: 6pt,
        align: top,
        [
          #block(stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
            #image("../assets/ui_historical_flood_replay.jpg", width: 100%)
          ]
          #v(1pt)
          #align(center)[#text(size: 10.5pt, style: "italic")[(a) Tái hiện lũ lịch sử 3D (2017•2018•2025, 36,0 FPS Desktop)]]
        ],
        [
          #grid(
            columns: (1fr, 1fr),
            column-gutter: 4pt,
            [
              #block(stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
                #image("../assets/ui_mobile_overview.jpg", width: 100%)
              ]
            ],
            [
              #block(stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
                #image("../assets/ui_mobile_nhatrang_flood.jpg", width: 100%)
              ]
            ],
          )
          #v(1pt)
          #align(center)[#text(size: 10.5pt, style: "italic")[(b–c) Giao diện điện thoại (`< 640 px`): toàn cảnh & ngập Sông Cái]]
        ],
      )
    ]
  ],
  kind: image,
  caption: [Phân hệ tái hiện lũ lịch sử 3D trên máy tính (a) và giao diện tối ưu cho màn hình hẹp (b–c).],
)

#figure(
  table(
    columns: (1.10fr, 2.40fr),
    align: (left, left),
    table.header([Nhóm chức năng], [Vai trò trong nền tảng]),
    [Địa hình 3D & Chất lượng],
    [Xoay/nghiêng, phóng đại cao độ 1–3×, đổi 3 nền bản đồ, 3 mức chất lượng (`Cao/Vừa/Thấp` tự hạ khi < 30 FPS) và đọc cao độ làm tròn mét (`±`).],

    [Thủy hệ & trắc diện],
    [Xem #m.monitoring_network.total_points điểm giám sát (#m.monitoring_network.reservoirs hồ chứa, #m.monitoring_network.hydrology_stations trạm sông gắn nhãn *Mô phỏng giả lập*), thời tiết Open-Meteo, vẽ tuyến cắt 3D và 5 mặt cắt Manning 1D.],

    [Ngập & đối chiếu SAR],
    [Minh họa 3 cấp kịch bản Nhỏ/Vừa/Lớn hoặc bão Damrey 2017 trên lưới HAND và tràn bờ liên thông #vi(m.dem_grid.hydro_raster_m) m.],

    [Chuỗi vật lý (`+1..+6h`)],
    [Nối mưa `ECMWF/GFS/ICON` qua SCS-CN, Muskingum, Manning sang HAND #vi(m.dem_grid.hydro_raster_m) m; khóa hạn sau `+6 giờ` (mô phỏng kịch bản chưa kiểm định).],

    [Nguy cơ điểm & GPS],
    [Tính *mức nguy cơ tương đối* Rừng ngẫu nhiên tại tọa độ chọn; GPS bật thủ công, xử lý cục bộ trên trình duyệt.],

    [Tái hiện lũ & Điện thoại],
    [Tua 3 trận lũ lịch sử 72h (`0,5×/1×/2×`), tách màu tràn sông – trũng kín mưa đọng; tối ưu màn hình `< 640 px` (cơ chế đơn nhiệm chống chồng lấp).],

    [Sơ tán & biên tập sông],
    [Kiểm tra $v times h >= "0,64"$ m#super[2]/s theo kịch bản, đo khoảng cách tới #m.monitoring_network.shelters_count điểm trú ẩn tham khảo, in báo cáo và vẽ tuyến sông 3D.],
  ),
  caption: [Tóm tắt các nhóm chức năng triển khai trên giao diện FVM 3D.],
)
