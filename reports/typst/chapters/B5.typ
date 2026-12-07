= TRIỂN KHAI ỨNG DỤNG TRÊN TRÌNH DUYỆT

== Công nghệ, mã nguồn và lộ trình xây dựng

Ứng dụng web xây dựng bằng `React 19.0.0`, `TypeScript 5.7.3`, `Vite 6.2.0`, `Tailwind CSS 4.0.0` và `MapLibre GL JS 5.2.0`, kết hợp xử lý dữ liệu và học máy bằng `Python 3.11.9` (`scikit-learn 1.9.1`). Mã nguồn lưu trữ tại `https://github.com/rocsanga/FVM` (triển khai cục bộ qua `npm run dev` / `vite preview`). Quá trình phát triển từ 01/10 đến 07/12/2026 gồm giai đoạn khảo sát và 5 chặng (chi tiết trong Sổ nhật ký nghiên cứu):
- *Chuẩn bị (01/10–25/10):* Khảo sát công cụ hiện có, chuyển từ nguyên mẫu 2D sang bản đồ 3D để thể hiện độ dốc núi – đồng bằng.
- *Chặng 1–2 (26/10–11/11):* Dựng nền bản đồ 3D, hạ mẫu địa hình kép xuống 1,94 MB, tích hợp sông `RiverATLAS`, đo sâu `GEBCO`, 32 điểm giám sát và lập 25 sổ tay `Jupyter` kiểm kê dữ liệu.
- *Chặng 3–4 (12/11–26/11):* Loại bỏ lớp đai cao độ 3D và thử nghiệm 6 tầng gây giật hình; xây dựng lưới thủy lực 92,8 m, công cụ vẽ sông bắt dính đáy thung lũng và thử nghiệm mô hình học máy.
- *Chặng 5 (27/11–07/12):* Cập nhật 65 `ĐVHC`, đồng bộ tọa độ trạm/hồ, thay dự báo học máy 1D bằng chuỗi vật lý `ECMWF / GFS / ICON` khóa hạn sau `+6 giờ`, nâng cấp lưới web lên `123,7 m` (`4×`, `Int16` `0,1 m`, bảo toàn rãnh sông, `2,34 MB`), bổ sung *Tái hiện lũ lịch sử 3D* (`2017•2018•2025`, tràn sông + mưa đọng trũng kín) và *tối ưu giao diện điện thoại* (`< 640 px`).

== Các chức năng chính, an toàn thông tin và bản quyền

Giao diện web gồm ba không gian làm việc liên thông: *Bản đồ 3D*, *Bảng Giám Sát* và *FVM River & Waterbody Studio* (Hình 5, Hình 6, Hình 7 và Bảng 4). Trên bản đồ 3D (Hình 5), hệ thống duy trì kết xuất `60 FPS`, cắt biên phẳng ngoài ranh giới tỉnh, hiển thị lớp địa hình kép (`DTM`/`DSM`) và thời tiết `Open-Meteo` trực tuyến. Phân hệ *Tái hiện lũ lịch sử 3D* (Hình 7a) cho phép tua diễn biến `72 giờ` của 3 trận lũ (`Damrey 2017`, `Toraji 2018`, `11/2025`) với tốc độ `0,5× / 1× / 2×`, nút gạt tách màu vùng *tràn sông* (xanh) với *trũng kín mưa đọng* (hồng-đỏ) và bay camera tới từng điểm ngập trọng điểm. Trên màn hình điện thoại (`< 640 px`, Hình 7b–c), giao diện rút gọn thanh điều hướng, mặc định thu gọn bảng `Open-Meteo` thành nút chỉ số nhanh và áp dụng cơ chế *đơn nhiệm* (tự ẩn các bảng/HUD phụ khác khi chọn một công cụ) để tránh che khuất bản đồ 3D. Bảng Giám Sát và xưởng biên tập sông hồ (Hình 6) cho phép theo dõi tổng hợp 32 điểm đo (9 trạm thủy văn gắn nhãn *"Mô phỏng giả lập"*, 13 trạm mưa, 10 hồ chứa với 11 khu vực khí tượng) và số hóa tuyến sông 3D bắt dính `DEM 30 m`. Để đảm bảo an toàn cộng đồng và quyền riêng tư:
- Không hiển thị nhãn "An toàn" cho bất kỳ vị trí nào; trạng thái không ngập được ghi rõ là "Chưa có dấu hiệu ngập (theo mô phỏng, không đảm bảo an toàn)".
- Chức năng đánh giá điểm bằng `Rừng ngẫu nhiên` hiển thị mức nguy cơ tương đối (không diễn giải như xác suất thực tế đã hiệu chuẩn); cao độ lưới `123,7 m` (bước `0,1 m`) hiển thị dạng làm tròn mét kèm dấu `±` trên HUD cảnh báo.
- Tọa độ `GPS` bật thủ công được xử lý 100% cục bộ trên trình duyệt để tra cứu cao độ và ngập quanh điểm, không lưu trữ trên máy chủ; chân trang và thanh trạng thái ghi rõ nguồn và giấy phép `CC BY-NC-SA 4.0` của `FABDEM`.

#figure(
  grid(
    columns: (1fr, 1fr),
    column-gutter: 6pt,
    [
      #block(stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
        #image("../assets/ui_map3d_overview.jpg", width: 96%)
      ]
      #v(1pt)
      #align(center)[#text(size: 10.5pt, style: "italic")[(a) Toàn cảnh 3D tỉnh Khánh Hòa mới (60 FPS)]]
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
  caption: [Giao diện Bản đồ 3D trên FVM 3D (`60 FPS`): (a) toàn cảnh mạng sông hồ và ranh giới 65 ĐVHC cắt biên phẳng; (b) góc nghiêng 3D lưu vực Sông Cái Nha Trang kèm HUD cao độ `DTM`/`DSM`, bảng `Open-Meteo` và nhãn *"Chưa có dấu hiệu ngập"*.],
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
      #block(width: 54%, stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
        #image("../assets/ui_river_studio.jpg", width: 100%)
      ]
      #v(1pt)
      #text(size: 10.5pt, style: "italic")[(c) Xưởng biên tập FVM River & Waterbody Studio (số hóa, tẩy xóa, bắt dính DEM 30 m & xuất GeoJSON)]
    ]
  ],
  kind: image,
  caption: [Các phân hệ giám sát thủy văn và biên tập sông hồ 3D trên FVM 3D.],
)

#figure(
  align(center)[
    #block(width: 78%)[
      #grid(
        columns: (1.605fr, 0.93fr),
        column-gutter: 6pt,
        align: top,
        [
          #block(stroke: 0.6pt + rgb("#CBD5E1"), radius: 3pt, clip: true)[
            #image("../assets/ui_historical_flood_replay.jpg", width: 100%)
          ]
          #v(1pt)
          #align(center)[#text(size: 10.5pt, style: "italic")[(a) Tái hiện lũ lịch sử 3D (`2017•2018•2025`, tràn sông + mưa đọng)]]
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
  caption: [Phân hệ tái hiện lũ lịch sử 3D trên máy tính (a) và giao diện tối ưu trên điện thoại di động (b–c).],
)

#figure(
  table(
    columns: (1.10fr, 2.40fr),
    align: (left, left),
    table.header([Nhóm chức năng], [Vai trò trong nền tảng]),
    [Địa hình 3D],
    [Xoay/nghiêng, phóng đại cao độ 1–3×, đổi 3 nền bản đồ, bóng đổ mặt trời và đọc cao độ làm tròn mét (`±`).],

    [Thủy hệ & trắc diện],
    [Xem 32 điểm giám sát, 10 hồ chứa, thời tiết `Open-Meteo`, vẽ tuyến cắt 3D và xem 5 mặt cắt `Manning` 1D.],

    [Ngập & đối chiếu `SAR`],
    [Minh họa 3 cấp kịch bản nhỏ/vừa/lớn hoặc bão Damrey 2017 trên lưới `HAND` và tràn bờ liên thông 92,8 m.],

    [Chuỗi vật lý (`+1..+6h`)],
    [Nối mưa `ECMWF/GFS/ICON` qua `SCS-CN`, `Muskingum`, `Manning` sang `HAND 92,8 m`; khóa hạn sau `+6 giờ`.],

    [Nguy cơ điểm & `GPS`],
    [Tính *mức nguy cơ tương đối* `Rừng ngẫu nhiên` tại tọa độ chọn; `GPS` bật thủ công, xử lý cục bộ trên trình duyệt.],

    [Tái hiện lũ & Điện thoại],
    [Tua 3 trận lũ lịch sử `72h` (`0,5×/1×/2×`), tách màu tràn sông – trũng kín mưa đọng; tối ưu màn hình `< 640 px` (cơ chế đơn nhiệm chống chồng lấp).],

    [Sơ tán & biên tập sông],
    [Kiểm tra $v times h >= "0,64"$ m#super[2]/s, đo khoảng cách tới 11 điểm trú ẩn, in báo cáo và vẽ tuyến sông 3D.],
  ),
  caption: [Tóm tắt các nhóm chức năng triển khai trên giao diện FVM 3D.],
)
