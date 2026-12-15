#align(center)[
  #heading(numbering: none, outlined: true)[TÀI LIỆU THAM KHẢO]
]
#v(0.12em)

#set par(spacing: 0.24em, justify: false, leading: 0.38em)

#bibliography("../refs.bib", style: "../ieee-vi.csl", title: none)

= PHỤ LỤC
#figure(
  table(
    columns: (1.05fr, 2.55fr),
    align: (left + horizon, left + horizon),
    table.header([Thuật ngữ / Ký hiệu], [Ý nghĩa thống nhất]),
    [DEM, FABDEM, NASADEM], [Mô hình số độ cao; FABDEM bỏ cây/nhà (mặt đất trần), NASADEM gồm tán phủ.],

    [HAND, Strahler, GEBCO], [Độ cao so với lòng dẫn gần nhất; cấp phân nhánh sông; đo sâu đáy biển toàn cầu 2026.],

    [SAR, IoU, RP10/50/100], [Radar Sentinel-1 xuyên mây; chỉ số giao trên hợp; 3 cấp Nhỏ/Vừa/Lớn quanh 7 rốn lũ.],

    [MAE, RMSE, NSE, F1],
    [Sai số tuyệt đối TB; căn sai số bình phương TB; hiệu quả Nash–Sutcliffe; điểm điều hòa F1, PR-AUC.],

    [ĐVHC, MNDBT, FPS, SUS], [Đơn vị hành chính; mực nước dâng bình thường; khung hình/giây; thang đo khả dụng.],
  ),
  caption: [Chú giải thuật ngữ viết tắt chính dùng trong báo cáo.],
)
