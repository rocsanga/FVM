= DỮ LIỆU, KIẾN TRÚC VÀ PHƯƠNG PHÁP NGHIÊN CỨU

== Nguồn dữ liệu và chuẩn hóa hai lớp địa hình

Toàn bộ dữ liệu quy chiếu về hệ tọa độ WGS84 trong khung 108,517°–109,669° Đ và 11,299°–12,850° B (Đặc khu Trường Sa nằm ngoài khung này nên chưa có địa hình 3D). Bảng 3 phân tách rõ dữ liệu thực và dữ liệu khởi tạo/ước lượng.

#figure(
  table(
    columns: (0.95fr, 1.35fr, 1.2fr),
    align: (left, left, left),
    table.header([Nhóm dữ liệu], [Nguồn và xử lý], [Tính chất]),
    [Địa hình kép (Dual-DEM)], [FABDEM v1.2 (bỏ tán phủ) [5] & NASADEM (bề mặt) [6], gốc khoảng 30,8 m; hạ mẫu 8× thành lưới 699 × 519 (khoảng 247,4 m), mã hóa `Int16 Base64` còn 1,94 MB.], [Dữ liệu vệ tinh thực (đã hạ mẫu)],
    [Độ sâu ven bờ], [GEBCO 2026 [7] tại 5 vịnh/đầm (Nha Trang sâu tới −51 m).], [Dữ liệu đo sâu toàn cầu],
    [Sông, hồ, trạm], [RiverATLAS [8]; 65 ĐVHC; 32 điểm giám sát (9 trạm thủy văn, 13 trạm mưa, 10 hồ tổng 558,91 triệu m#super[3]).], [Tên và vị trí thật; mực nước/lưu lượng hiển thị là giá trị khởi tạo giả lập],
    [Thời tiết & ảnh radar], [Open-Meteo trực tuyến; 4 đa giác bão Damrey từ Sentinel-1A [9].], [Thời tiết thật; 4 đa giác khái quát hóa],
    [Mặt cắt, kịch bản & chuỗi 1D], [5 mặt cắt Manning 1D (hai điểm hạ lưu đáy âm −1,5 đến −4,2 m); đa giác kịch bản `RP10/50/100`, `T+24h`; chuỗi 1D 12 trạm.], [Tham số ước lượng, vùng minh họa tổng hợp quanh các rốn lũ và chuỗi sinh từ mưa],
  ),
  caption: [Nguồn dữ liệu và mức độ thực nghiệm trong FVM 3D.],
)

*Lý giải mức giảm dung lượng 1,94 MB:* Tệp địa hình chứa hai lớp (FABDEM và NASADEM), mỗi lớp có 362.781 nút lưới lưu bằng số nguyên 2 byte mã hóa Base64 (khoảng 0,97 MB/lớp, tổng 1,94 MB). So với một tệp GeoTIFF 30 m gốc (hơn 17 MB), mức giảm dung lượng chủ yếu đến từ *hạ mẫu 64 lần* số điểm lưới (8× mỗi chiều) chứ không phải thuật toán nén đặc biệt, với đánh đổi là giảm chi tiết ở địa hình dốc.

== Kiến trúc 3 tầng và vai trò của hai lưới 247,4 m – 92,8 m

Ứng dụng chia thành 3 tầng độc lập (Hình 2): (1) *Tầng Dữ liệu* lưu tệp địa hình, bộ đệm ngoại tuyến trình duyệt và gọi dịch vụ thời tiết; (2) *Tầng Tính toán* thực hiện nội suy cao độ, thuật toán tràn bờ thủy văn và suy luận học máy; (3) *Tầng Hiển thị 3D* dựng địa hình WebGL với giao thức cắt biên tùy chỉnh giúp giữ nguyên khối 3D trong tỉnh Khánh Hòa mới và làm phẳng vùng ngoài tỉnh bằng ô đệm 0 m gọn nhẹ.

#figure(
  block(width: 100%, stroke: 0.6pt + luma(140), inset: 5pt, radius: 3pt)[
    #set text(size: 13pt)
    #set par(justify: false, leading: 0.4em)
    #grid(
      columns: (1fr, 1fr, 1fr),
      column-gutter: 5pt,
      block(width: 100%, stroke: 0.5pt + luma(160), inset: 4pt)[
        *1. Dữ liệu & Hai lưới*\
        • *Lưới 247,4 m* (1,94 MB): nạp vào RAM để *hiển thị 3D* và tra cao độ điểm.\
        • *Lưới 92,8 m*: tiền xử lý *thủy lực* vì 247,4 m không đủ phân giải lòng sông hẹp.
      ],
      block(width: 100%, stroke: 0.5pt + luma(160), inset: 4pt)[
        *2. Động cơ Thủy văn & AI*\
        • Nội suy song tuyến tính.\
        • Dòng chảy SCS-CN, Manning 1D.\
        • HAND và tràn bờ liên thông 2 lượt.\
        • Random Forest (60 cây).
      ],
      block(width: 100%, stroke: 0.5pt + luma(160), inset: 4pt)[
        *3. Giao diện 3D WebGL*\
        • Dựng khối 3D theo ranh giới tỉnh, làm phẳng vùng ngoài.\
        • Chuyển 3 nền bản đồ, xem mặt cắt, công cụ vẽ sông và báo cáo.
      ],
    )
  ],
  kind: image,
  caption: [Kiến trúc 3 tầng và sự phân vai giữa lưới hiển thị 247,4 m với lưới thủy lực 92,8 m.],
)

== Phương pháp thủy văn và học máy

*1. Nội suy song tuyến tính cao độ:* Cao độ $h$ tại điểm bất kỳ trong ô lưới được nội suy từ 4 đỉnh lân cận $h_(00), h_(10), h_(01), h_(11)$ theo tọa độ tương đối trong ô lưới $d_x, d_y in [0, 1]$:
$ h(d_x, d_y) = (1 - d_y)((1 - d_x) h_(00) + d_x h_(10)) + d_y ((1 - d_x) h_(01) + d_x h_(11)) $

*2. Dòng chảy mặt SCS-CN và lưu lượng Manning 1D:* Phương pháp SCS-CN [10] ước lượng độ sâu dòng chảy mặt $Q_"run"$ (mm) từ lượng mưa $P$ (mm) và chỉ số đường cong $C N$ (với lượng giữ tối đa $S$ mm):
$ S = 25400 / (C N) - 254, quad Q_"run" = cases(0 & "khi " P <= "0,2" S, (P - "0,2" S)^2 / (P + "0,8" S) & "khi " P > "0,2" S) $
Với trận mưa giả định $P$ = 190 mm ở điều kiện ẩm trung bình (AMC II), vùng rừng dốc ($C N = 78$) sinh $Q_"run"$ = 124,8 mm (tỷ lệ 65,7%), còn vùng đô thị ($C N = 88$) sinh $Q_"run"$ = 154,0 mm (81,0%). Tại 5 mặt cắt sông, lưu lượng $Q_"flow"$ (m#super[3]/s) tính theo công thức Manning 1D: $Q_"flow" = (1/n) A R^(2/3) S_0^(1/2)$, trong đó $n$ là hệ số nhám (0,035–0,038), $A$ là diện tích ướt (m#super[2]), $R = A / P_w$ là bán kính thủy lực ($P_w$ là chu vi ướt, m) và $S_0$ là độ dốc đáy. Hình 3 trình bày 3 mặt cắt tiêu biểu: trạm Đồng Trăng (đáy +0,8 m; Báo động 3 là 11,0 m theo Quyết định 05/2020/QĐ-TTg [1]) và *hai trong ba mặt cắt có đáy âm* dưới mực nước biển trung bình (Cầu Vĩnh Phương −1,5 m; Cầu Xóm Bóng −4,2 m) dùng tham số ước lượng thủy lực vì ảnh vệ tinh không xuyên qua mặt nước sông.

#figure(
  image("../assets/river_bathymetry_clean.png", width: 88%),
  caption: [Ba mặt cắt lòng sông tiêu biểu (Đồng Trăng đáy +0,8 m; Vĩnh Phương −1,5 m; Xóm Bóng −4,2 m) với ngưỡng Báo động 3 và chu kỳ lặp 100 năm.],
)

*3. HAND, tràn bờ liên thông và cách tạo các kịch bản ngập:*
- *Lưới thủy lực 92,8 m (HAND & tràn bờ):* Từ các ô sông RiverATLAS và hồ chứa, lượt duyệt 1 theo cao độ DEM tăng dần (cơ chế Priority-Flood [11]) gán cao độ đáy thung lũng gần nhất để tính chỉ số HAND [3]; lượt duyệt 2 theo ngưỡng bờ chắn thấp nhất xác định mực nước dâng tối thiểu (`spill_rise`) để nước tràn liên thông 8 hướng tới từng ô đất. Tại các điểm xung yếu, hệ thống kiểm tra ngưỡng cuốn trôi người đi bộ $v times h >= "0,64"$ m#super[2]/s [12].
- *Cách tạo các lớp kịch bản `RP10/50/100` và `T+24h`:* Khác với lưới dâng đồng đều từ lòng sông, các lớp kịch bản `RP10/50/100` (7 vùng ngập trọng điểm tại Vĩnh Phương, Vĩnh Ngọc, Diên Điền, Ninh Hòa, Phước Sơn, An Hải, Sông Pha) và lớp diễn biến theo giờ `T+1h..T+24h` (6 vùng rốn lũ chính) được *xây dựng dạng đa giác tổng hợp quanh các rốn lũ hạ lưu đã biết* (độ rộng mở rộng theo hệ số chu kỳ lặp 0,85; 1,15; 1,45), KHÔNG phải đầu ra chạy giải phương trình thủy động lực 2D. Trong kiểm định, các lớp này đóng vai trò mặt nạ vùng ngập hạ lưu để thử nghiệm tác dụng cắt lọc của bộ lọc `HAND`.

*4. Mô hình phân loại GeoAI (Random Forest 60 cây trên lưới 247,4 m):* Huấn luyện bằng scikit-learn theo Breiman [13] trên *134.267 ô đất liền của lưới web 247,4 m* (lọc trong ranh giới tỉnh từ lưới 699 × 519 điểm). Bốn đặc trưng gồm cao độ FABDEM, độ dốc theo toán tử Horn 3×3, khoảng cách ngắn nhất tới 1.171 đỉnh sông RiverATLAS cấp Strahler ≥ 3 và giá trị `HAND` ước lượng bằng hiệu cao độ ô lưới trừ cao độ DEM tại đỉnh sông gần nhất. Nhãn ngập lấy từ 4 đa giác bão Damrey 2017. Để giảm tự tương quan không gian, dữ liệu được *chia theo ba khối vĩ độ* (Hình 1): huấn luyện ở vùng Trung (39.991 ô), tinh chỉnh ngưỡng trên tập thẩm định vùng Bắc (33.239 ô) và đánh giá ở vùng Nam (61.037 ô). Cần lưu ý rằng tập kiểm tra vùng Nam chỉ có đúng 1 đa giác đơn giản hóa, nên phép kiểm định tách vùng này còn nhiều hạn chế.

== Quy trình đối chiếu ảnh radar Sentinel-1 SAR

Ảnh *Sentinel-1A* (chế độ IW GRD, phân cực VV + VH, độ phân giải gốc 10 m) chụp ngày *05/11/2017* (lúc 10:48Z, sau tâm bão một ngày khi nước bắt đầu rút ở một số khu vực) so sánh với ảnh nền ngày *12/10/2017* [9]. Theo siêu dữ liệu xử lý trên Google Earth Engine, ảnh được lọc đốm Lee, tách mặt nước theo *ngưỡng tán xạ ngược tuyệt đối $sigma^0$ < −16,8 dB* theo phương pháp Otsu và loại sườn dốc ≥ 5° (thống kê toàn vùng ghi nhận 96,85 km#super[2]). Tệp lưu trên web hiện là 4 đa giác khái quát hóa (9–14 đỉnh/đa giác) có tổng diện tích hình học 134,03 km#super[2] (135,05 km#super[2] trên lưới 92,8 m). Đánh giá trùng khớp giữa vùng mô phỏng $M_"pred"$ và vùng tham chiếu $M_"obs"$ bằng chỉ số giao trên hợp:
$ "IoU" = (|M_"pred" inter M_"obs"|) / (|M_"pred" union M_"obs"|), quad "Precision" = (|M_"pred" inter M_"obs"|) / (|M_"pred"|), quad "Recall" = (|M_"pred" inter M_"obs"|) / (|M_"obs"|) $
