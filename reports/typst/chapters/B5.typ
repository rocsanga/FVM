#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")

= TRIỂN KHAI ỨNG DỤNG TRÊN TRÌNH DUYỆT

== Công nghệ, mã nguồn và lộ trình xây dựng

Ứng dụng web xây dựng bằng React 19, TypeScript 5.7, Vite 6.2, Tailwind CSS 4 và MapLibre GL JS 5.2 @maplibre, kết hợp Python (scikit-learn) xử lý dữ liệu và học máy. Mã nguồn lưu tại #link("https://github.com/rocsanga/FVM")[https://github.com/rocsanga/FVM] và bản chạy thử tại #link("https://fvm-nu.vercel.app/")[https://fvm-nu.vercel.app/]. Quá trình phát triển từ 01/10 đến 08/12/2026 gồm 5 chặng chính: khảo sát công cụ và chuyển sang nền 3D (01/10–25/10); dựng địa hình kép ban đầu 247,4 m cùng RiverATLAS, GEBCO và #m.monitoring_network.total_points điểm giám sát (26/10–11/11); xây dựng lưới thủy lực #vi(m.dem_grid.hydro_raster_m) m, công cụ vẽ sông và thử nghiệm học máy (12/11–26/11); cập nhật #m.study_area.admin_units ĐVHC, sửa vĩ độ NT-TV-01, gắn cờ "vị trí tham khảo" cho #m.monitoring_network.outliers_gt_15m điểm lệch > 15 m, nâng cấp lưới web lên #m.dem_grid.resolution_m_vi m (#m.dem_grid.file_mb_vi MB), bổ sung Tái hiện lũ lịch sử 3D, tối ưu di động và tăng tốc bằng Web Workers cùng LOD (27/11–08/12).

== Các chức năng chính, hiệu năng và an toàn thông tin

Giao diện gồm ba không gian liên thông: Bản đồ 3D, Bảng Giám Sát và FVM River & Waterbody Studio (Hình 5, Hình 6, Bảng 5). Đo thực tế bản vite preview trên Chrome 1280×800 (CPU Intel Core Ultra 7 155U, 31,3 GB RAM), Bản đồ 3D đạt #vi(m.browser_perf.before_after_scenarios.overview_rotate_pan.after_avgFps) FPS khi xoay toàn cảnh, #vi(m.browser_perf.before_after_scenarios.nha_trang_zoom_rotate_pan.after_avgFps) FPS tại Nha Trang, #vi(m.browser_perf.before_after_scenarios.historical_flood_replay_damrey.after_avgFps) FPS khi tái hiện lũ Damrey, #vi(m.browser_perf.before_after_scenarios.river_studio.after_avgFps) FPS trong River Studio 2D và #vi(m.browser_perf.before_after_scenarios.mobile_390x844_4x_cpu_touch.after_avgFps) FPS trên giả lập di động 390×844 tiết lưu 4× CPU. Phân hệ Tái hiện lũ lịch sử 3D cho phép tua 72 giờ của 3 trận lũ (2017, 2018, 2025) ở tốc độ 0,5×/1×/2×, tách màu tràn sông với trũng kín mưa đọng; trên màn hình < 640 px áp dụng cơ chế đơn nhiệm và tự hạ chất lượng khi < 30 FPS. Hệ thống tuân thủ ba nguyên tắc minh bạch: không dùng nhãn "An toàn" (thay bằng "Chưa có dấu hiệu ngập" kèm cảnh báo mô phỏng); mọi trạm sông và hồ gắn nhãn "Mô phỏng giả lập" còn Rừng ngẫu nhiên chỉ hiển thị mức nguy cơ tương đối; GPS xử lý 100% cục bộ trên trình duyệt và ghi nhận đầy đủ bản quyền FABDEM (CC BY-NC-SA 4.0) @hawker2022 cùng nền bản đồ.

#figure(
  [
    #grid(
      columns: (1fr, 1fr),
      column-gutter: 6pt,
      [
        #block(stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
          #image("../assets/ui_map3d_overview.jpg", width: 100%)
        ]
        #align(center)[#text(style: "italic")[(a) Toàn cảnh 3D (42,9 FPS)]]
      ],
      [
        #block(stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
          #image("../assets/ui_map3d_nhatrang.jpg", width: 100%)
        ]
        #align(center)[#text(style: "italic")[(b) Cận cảnh 3D Nha Trang]]
      ],
    )
    #v(3pt)
    #align(center)[
      #block(width: 60%)[
        #grid(
          columns: (1.605fr, 0.93fr),
          column-gutter: 6pt,
          align: top,
          [
            #block(stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
              #image("../assets/ui_historical_flood_replay.jpg", width: 100%)
            ]
            #align(center)[#text(style: "italic")[(c) Tái hiện lũ 72h (36,0 FPS)]]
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
            #align(center)[#text(style: "italic")[(d) Di động]]
          ],
        )
      ]
    ]
  ],
  kind: image,
  caption: [Giao diện Bản đồ 3D (a–b), Tái hiện lũ lịch sử 3D (c) và giao diện đơn nhiệm trên màn hình hẹp < 640 px (d) đo trên Chrome 1280×800.],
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
        #align(center)[#text(style: "italic")[(a) Bảng Giám Sát 11 địa bàn]]
      ],
      [
        #block(stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
          #image("../assets/ui_hydro_stations_grid.jpg", width: 100%)
        ]
        #align(center)[#text(style: "italic")[(b) 9 trạm "Mô phỏng giả lập"]]
      ],
    )
    #v(3pt)
    #align(center)[
      #block(width: 35%, stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
        #image("../assets/ui_river_studio.jpg", width: 100%)
      ]
      #v(1pt)
      #text(style: "italic")[(c) Xưởng FVM River & Waterbody Studio (60,0 FPS)]
    ]
  ],
  kind: image,
  caption: [Các phân hệ giám sát thủy văn (a–b) và biên tập sông hồ bắt dính DEM 30 m (c).],
)

#figure(
  table(
    columns: (1.05fr, 2.45fr),
    align: (left + horizon, left + horizon),
    table.header([Nhóm chức năng], [Vai trò trong nền tảng]),
    [Địa hình 3D & Chất lượng],
    [Xoay nghiêng bản đồ, phóng đại cao độ 1–3×, đổi 3 nền bản đồ, 3 mức chất lượng (Cao/Vừa/Thấp) và đọc cao độ làm tròn mét kèm dấu `±`.],

    [Thủy hệ & trắc diện],
    [Theo dõi #m.monitoring_network.total_points điểm (#m.monitoring_network.reservoirs hồ, #m.monitoring_network.hydrology_stations trạm sông gắn nhãn "Mô phỏng giả lập"), thời tiết Open-Meteo @openmeteo2023, tuyến cắt 3D và 5 mặt cắt Manning 1D.],

    [Ngập, SAR & Chuỗi +1..+6h],
    [Minh họa 3 cấp Nhỏ/Vừa/Lớn hoặc Damrey 2017 trên HAND #vi(m.dem_grid.hydro_raster_m) m; nối mưa ECMWF/GFS/ICON qua SCS-CN, Muskingum, Manning (khóa hạn +6 giờ).],

    [Nguy cơ điểm & GPS],
    [Tính mức nguy cơ tương đối Rừng ngẫu nhiên tại tọa độ chọn; GPS bật thủ công và xử lý cục bộ.],

    [Tái hiện lũ & Di động],
    [Tua 3 trận lũ 72h (0,5×/1×/2×), tách màu tràn sông với trũng kín; tối ưu màn hình < 640 px.],

    [Sơ tán & biên tập sông],
    [Kiểm tra $v times h >= "0,64"$ m#super[2]/s, đo khoảng cách tới #m.monitoring_network.shelters_count điểm trú ẩn tham khảo và vẽ tuyến sông 3D.],
  ),
  caption: [Tóm tắt các nhóm chức năng triển khai trên giao diện FVM 3D.],
)
