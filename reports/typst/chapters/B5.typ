#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")

= TRIỂN KHAI ỨNG DỤNG TRÊN TRÌNH DUYỆT

== Công nghệ , chức năng

Giao diện gồm ba không gian liên thông: Bản đồ 3D, Bảng Giám Sát và FVM River Studio (Hình 5, Hình 6, Bảng 3). Trên Chrome, bản đồ 3D đạt #vi(m.browser_perf.before_after_scenarios.overview_rotate_pan.after_avgFps) FPS khi xoay toàn cảnh và #vi(m.browser_perf.before_after_scenarios.historical_flood_replay_damrey.after_avgFps) FPS khi tái hiện lũ Damrey (chi tiết ở Bảng 5). Phân hệ Tái hiện lũ lịch sử 3D cho phép tua 72 giờ của 3 trận lũ (2017, 2018, 2025) ở tốc độ 0,5×/1×/2×, tách màu nước tràn sông thành màu xanh  với trũng kín đọng mưa thành màu đỏ. Màn hình < 640 px dùng giao diện đơn nhiệm, và chế độ chất lượng tự hạ khi dưới 30 FPS.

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
  caption: [Giao diện Bản đồ 3D , Tái hiện lũ lịch sử 3D  và giao diện đơn nhiệm trên màn hình hẹp < 640 px đo trên Chrome 1280×800.],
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
)

#figure(
  table(
    columns: (1.05fr, 2.45fr),
    align: (left + horizon, left + horizon),
    table.header([Nhóm chức năng], [Vai trò trong nền tảng]),
    [Địa hình 3D ],
    [Xoay nghiêng bản đồ, phóng đại cao độ 1–3×, đổi 3 nền bản đồ, 3 mức tốc độ khung hình (FPS) (Cao/Vừa/Thấp) .],

    [Mặt nước và lượng mưa],
    [Theo dõi #m.monitoring_network.total_points điểm (#m.monitoring_network.reservoirs hồ, #m.monitoring_network.hydrology_stations trạm sông, #m.monitoring_network.rain_stations trạm mưa), thời tiết Open-Meteo @openmeteo2023.],

    [Hiển thị ngập  lụt , dự báo mưa , dự báo lũ],
    [Minh họa 3 cấp ngập Nhỏ/Vừa/Lớn , Nối mưa từ Open-Meteo (ECMWF/GFS/ICON) .],

    [Tái hiện lũ và tính năng điện thoại di động],
    [Tua 3 trận lũ 72h (0,5×/1×/2×),  tách màu nước tràn sông thành màu xanh  với trũng kín đọng mưa thành màu đỏ, tối ưu màn hình < 640 px.],

    [River Studio], [vẽ tuyến sông 3D bằng phương pháp dịch chuyển vị trí điểm neo.],
  ),
  caption: [Tóm tắt các nhóm chức năng triển khai trên giao diện FVM 3D.],
)
