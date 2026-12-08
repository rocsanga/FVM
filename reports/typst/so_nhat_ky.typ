#let m = json("master_numbers.json")
#let vi(x) = str(x).replace(".", ",")
#let bp = m.browser_perf.before_after_scenarios

#set document(
  title: "Sổ nhật ký nghiên cứu dự án FVM 3D",
  author: "Võ Nguyễn Hoàng Anh",
)
#set page(
  paper: "a4",
  margin: (left: 3cm, right: 2cm, top: 2cm, bottom: 2cm),
  footer-descent: 35%,
  footer: context {
    if counter(page).get().first() > 1 {
      align(center, text(size: 11pt, [Trang #counter(page).display()]))
    }
  },
)
#set text(font: ("Times New Roman", "Libertinus Serif"), size: 13pt, lang: "vi", region: "vn")
#set par(justify: true, leading: 0.46em, spacing: 0.48em)
#set list(spacing: 0.30em, indent: 0.5em, body-indent: 0.35em)
#set heading(numbering: "1.1.")
#show heading: set text(size: 13.5pt, weight: "bold")
#show heading.where(level: 1): it => block(above: 0.85em, below: 0.42em, sticky: true, upper(it))
#show heading.where(level: 2): it => block(above: 0.65em, below: 0.28em, sticky: true, it)
#set table(inset: (x: 4pt, y: 3pt), align: horizon, stroke: 0.5pt + luma(140), fill: (_, y) => if y == 0 {
  rgb("#E5E7EB")
})
#show table: set par(justify: false, leading: 0.4em)
#show table.cell.where(y: 0): set text(weight: "bold")
#show raw: set text(font: ("Consolas", "Courier New"), size: 10.5pt)

#let session(date, goal, done, result, issue) = block(
  width: 100%,
  stroke: 0.6pt + luma(155),
  radius: 3pt,
  inset: 7pt,
  above: 0.42em,
  below: 0.48em,
  breakable: false,
)[
  #set par(justify: true, leading: 0.44em, spacing: 0.28em)
  *Thời gian:* #date \
  *Mục tiêu:* #goal \
  *Việc đã làm:* #done \
  *Quan sát / Kết quả:* #result \
  *Lỗi, điều chưa rõ & cách xử lý:* #issue
]

// ============================================================================
// TRANG BÌA
// ============================================================================
#page(
  footer: none,
  background: pad(top: 1.3cm, bottom: 1.3cm, left: 2cm, right: 1cm, image("assets/box.png", width: auto, height: 100%)),
)[
  #set par(justify: false)
  #align(center)[
    #v(1.2em)
    *CUỘC THI KHOA HỌC KỸ THUẬT* \
    *SỔ NHẬT KÝ NGHIÊN CỨU KHOA HỌC*
    #v(0.8em)
    Lĩnh vực: *Khoa học Trái đất và Môi trường*
    #v(1.2em)
    #text(size: 16pt, weight: "bold", fill: rgb("#0B2545"))[
      FVM 3D - BẢN ĐỒ SÔNG NGÒI,\
      ĐỊA HÌNH 3D VÀ HỆ THỐNG CẢNH BÁO LŨ LỤT\
      TẠI KHÁNH HÒA
    ]
    #v(1fr)
    #block(width: 86%)[
      #align(left)[
        Người thực hiện: Võ Nguyễn Hoàng Anh \
        Người hướng dẫn: Nguyễn Thị Hồng Gấm \
        Thời gian ghi chép: 01/10/2026 – 08/12/2026
      ]
    ]
    #v(1fr)
    #v(1em)
  ]
]










= GIAI ĐOẠN KHẢO SÁT VÀ THIẾT KẾ NGUYÊN MẪU — 01/10 ĐẾN 25/10/2026

#session(
  "03/10/2026: Khảo sát bối cảnh và dữ liệu địa hình",
  [Xác định phạm vi nghiên cứu của tỉnh Khánh Hòa mới và rà soát hạn chế của các bản đồ ngập phổ thông.],
  [Thu thập khung tọa độ, đọc tài liệu về `QGIS`, `HEC-RAS`, `Windy`, `VNDMS` và tải thử mẫu dữ liệu `NASADEM` 30 m, `FABDEM v1.2`, `RiverATLAS`, `GEBCO 2026`.],
  [Địa hình khu vực có độ dốc lớn từ dãy Trường Sơn Nam xuống các vùng đồng bằng Nha Trang, Diên Khánh, Ninh Hòa và Phan Rang, khiến lũ trên các sông ngắn dâng rất nhanh.],
  [Ban đầu gặp khó khăn do các bộ dữ liệu độ cao có độ phân giải và mốc quy chiếu khác nhau; ghi nhận cần viết kịch bản `Python` chuẩn hóa đồng bộ về cùng hệ tọa độ `WGS84` trước khi đưa lên web.],
)

#session(
  "11/10/2026 Nguyên mẫu 2D và lựa chọn thư viện bản đồ 3D",
  [So sánh hiệu năng giữa `Leaflet`, `Cesium` và `MapLibre GL JS` cho bài toán hiển thị địa hình.],
  [Dựng thử khung bản đồ 2D hiển thị mạng sông và vị trí trạm; thử nghiệm kết xuất địa hình 3D trên `MapLibre GL JS` v5.2 và `Cesium`.],
  [`MapLibre GL JS` tải nhẹ và phản hồi nhanh hơn `Cesium`, nhưng đòi hỏi tự chuẩn hóa nguồn dữ liệu độ cao và hàm giải mã lưới nhanh trên trình duyệt.],
  [Chưa giải quyết được cách nén tệp ảnh độ cao gốc dung lượng khoảng 17 MB xuống dưới 3,0 MB để mở nhanh trên web; nội dung này được chuyển sang bước thiết kế kiến trúc.],
)

#session(
  "19/10/2026 — Trao đổi với giáo viên hướng dẫn Nguyễn Thị Hồng Gấm",
  [Thống nhất đề cương 5 chặng, kiến trúc ba tầng và giới hạn phạm vi sản phẩm.],
  [Trình bày nguyên mẫu 2D trước giáo viên hướng dẫn và thảo luận ưu, nhược điểm của việc xử lý dữ liệu trực tiếp trên trình duyệt.],
  [Giáo viên hướng dẫn góp ý giữ cấu trúc ba tầng tách biệt gồm dữ liệu, tính toán và hiển thị, đồng thời tránh tích hợp quá nhiều tính năng nặng gây chậm trên điện thoại phổ thông.],
  [Ban đầu dự kiến đưa toàn bộ mô hình thủy động lực 2D lên web; sau khi đánh giá khả năng tính toán thực tế của trình duyệt cùng giáo viên hướng dẫn, đề tài chuyển hướng sang phương pháp lưới `HAND`.],
)

= NĂM CHẶNG XÂY DỰNG, KIỂM ĐỊNH VÀ TỐI ƯU — 26/10 ĐẾN 08/12/2026

#session(
  "26/10 – 29/10/2026 — Khởi tạo kho mã nguồn và xử lý hiển thị 3D ban đầu",
  [Dựng bản đồ nền 3D `MapLibre` và hiển thị lớp trạm thủy văn đầu tiên.],
  [Khởi tạo kho mã nguồn `Git` ngày 26/10, tích hợp lớp địa hình 3D dạng ảnh màu độ cao, bổ sung lớp trạm cơ bản và hàm tra cứu cao độ theo vị trí con trỏ.],
  [Hệ thống đã hiển thị được khối địa hình 3D đầu tiên trực tiếp trên trình duyệt.],
  [Khi xoay hoặc nghiêng bản đồ nhanh, khung hình bị giật và đã được khắc phục liên tiếp trong ngày 29/10; tệp địa hình gốc lớn hơn 17 MB nên không thể truyền thẳng tới trình duyệt.],
)

#session(
  "30/10 – 03/11/2026 — Hạ mẫu địa hình bước 8 lần ở phiên bản đầu",
  [Tạo tệp dữ liệu địa hình kép kết hợp mặt đất trần `FABDEM` và bề mặt có tán phủ `NASADEM` với dung lượng dưới 3,0 MB.],
  [Viết công cụ `Python` hạ mẫu 8 lần theo mỗi chiều tạo lưới `699 × 519` gồm `362.781` điểm với bước lưới #vi(m.dem_grid.old_resolution_m) m, lưu dưới dạng số nguyên 16-bit ở bước `1 m` và làm phẳng khu vực ngoài ranh giới tỉnh.],
  [Dung lượng tệp giảm còn `1,94 MB`; vùng ngoài ranh giới tỉnh được làm phẳng giúp loại bỏ hiện tượng che khuất quanh biên bản đồ.],
  [Kết quả kiểm tra sớm cho thấy cách lấy mẫu nhảy bước 8 lần làm mất đáy các rãnh sông hẹp, còn bước chia `1 m` gây hiện tượng bậc thang ở đồng bằng; nội dung này được ghi nhận để nâng cấp lưới ở chặng sau.],
)

#session(
  "04/11 – 11/11/2026 — Tích hợp thủy hệ, dữ liệu thời tiết và 25 sổ tay xử lý",
  [Tích hợp mạng sông phân cấp Strahler từ cấp 1 đến cấp 5, `944` điểm độ sâu biển `GEBCO 2026`, #m.monitoring_network.total_points điểm giám sát gồm #m.monitoring_network.hydrology_stations trạm sông, #m.monitoring_network.rain_stations trạm mưa, #m.monitoring_network.reservoirs hồ chứa và dữ liệu thời tiết `Open-Meteo`.],
  [Lập 25 sổ tay `Jupyter` để kiểm kê và chuẩn hóa dữ liệu, ghép 5 mặt cắt dòng chảy `Manning 1D` có cao trình đáy từ `−1,5 m` đến `−4,2 m` cùng công thức tính dòng chảy mặt `SCS-CN`.],
  [Bản đồ hiển thị đầy đủ mạng sông hồ, độ sâu vịnh Nha Trang tới `−51 m` và biểu đồ mặt cắt ngang địa hình.],
  [*Thử nghiệm thất bại ngày 08/11:* Lớp khối đai cao độ 3D làm giảm mạnh tốc độ khung hình nên phải loại bỏ, chuyển sang bật tắt thuộc tính hiển thị để đổi 3 nền bản đồ mà không tải lại toàn bộ cấu hình; đồng thời bổ sung thông tin nguồn còn thiếu cho một số trạm.],
)

#session(
  "12/11/2026 — Trao đổi với giáo viên hướng dẫn và phát hiện lỗi dâng nước phẳng",
  [Kiểm tra cách hiển thị vùng ngập trên địa hình dốc và báo cáo kết quả cho giáo viên hướng dẫn.],
  [Chạy thử phương pháp dâng nước phẳng lên khu vực đồi núi Khánh Vĩnh – Diên Khánh và gửi ảnh chụp kết quả cho giáo viên hướng dẫn nhận xét.],
  [Giáo viên hướng dẫn chỉ ra nhiều thung lũng kín giữa núi bị tô màu ngập dù các dãy núi xung quanh chắn hoàn toàn dòng nước từ sông, như minh họa trong Hình 1 bên dưới.],
  [Nguyên nhân là thuật toán ban đầu chỉ so sánh độ cao địa hình với mực nước mà bỏ qua đường nối thủy văn ra sông; cần bổ sung thuật toán xét tính liên thông dòng chảy.],
)



#session(
  "19/11/2026 — Xây dựng lưới thủy lực 92,8 m và loại bỏ kiến trúc gây chậm",
  [Xây dựng lưới thủy lực #vi(m.dem_grid.hydro_raster_m) m bằng thuật toán `Priority-Flood` 2 lượt và loại bỏ cấu trúc đồ họa gây chậm.],
  [Tính chỉ số `HAND` và ngưỡng tràn theo 8 hướng trên nền `FABDEM` độ phân giải #vi(m.dem_grid.hydro_raster_m) m; thử nghiệm kiến trúc thủy văn 6 tầng và bước đầu huấn luyện mô hình Rừng ngẫu nhiên.],
  [Lưới #vi(m.dem_grid.hydro_raster_m) m đã loại bỏ được phần lớn vùng ngập ảo ở khu vực đồi núi và khắc phục lỗi mất hiển thị lớp sông khi bật lớp ngập.],
  [*Thử nghiệm phải hủy:* Kiến trúc 6 tầng dựng khối 3D phức tạp làm trình duyệt giảm tốc độ khung hình nghiêm trọng, nên trong cùng ngày 19/11 đã loại bỏ hoàn toàn cấu trúc này và hoàn thiện bộ lọc hiển thị mặt nước theo hiệu năng thực tế.],
)

#session(
  "20/11 – 22/11/2026 — Phát triển công cụ biên tập mạng sông 3D",
  [Cho phép vẽ thêm nhánh sông, cắt nhánh, đảo chiều dòng chảy và chỉnh sửa đối tượng sông hồ ngay trên bản đồ 3D.],
  [Xây dựng phân hệ biên tập mạng sông độc lập và khắc phục tuần tự các lỗi xung đột thao tác chuột khi tương tác trong không gian 3D.],
  [Người dùng có thể vẽ tuyến sông mượt theo đường cong nội suy `Catmull-Rom` và xuất tệp `GeoJSON` để nạp lại vào lưới thủy lực.],
  [Khi xoay nghiêng bản đồ ở góc lớn, con trỏ dễ trượt lên sườn núi; lỗi được khắc phục bằng thuật toán tự động bắt dính vào điểm thấp nhất trên `DEM 30 m` trong bán kính `45 m` và tạm khóa thao tác tra cứu điểm khi đang vẽ.],
)

#session(
  "23/11 – 26/11/2026 — Thử nghiệm dự báo học máy 1D và kiểm tra tính trung thực dữ liệu",
  [Thử nghiệm mô hình hồi quy tuyến tính `Ridge` 1D cho #m.monitoring_network.routing_nodes_1d nút sông trong khung từ `−24 giờ` đến `+72 giờ` và đánh giá độ tin cậy khoa học.],
  [Huấn luyện mô hình, xây dựng giao diện mô phỏng kịch bản giả định, lập kế hoạch lan truyền dòng chảy và rà soát kết quả cùng giáo viên hướng dẫn vào ngày 25/11.],
  [Mô hình xuất được bộ trọng số nhưng chỉ số hiệu quả dự báo `NSE` giảm nhanh từ #vi(m.ml.ml_1d.at("+1h").nse_mean) ở mốc `+1 giờ` xuống #vi(m.ml.ml_1d.at("+6h").nse_mean) ở mốc `+6 giờ` và nhận giá trị âm từ mốc `+24 giờ`; ngoài ra mô hình được đánh giá trên chuỗi tổng hợp từ lượng mưa nên chưa đủ độ tin cậy.],
  [Giáo viên hướng dẫn lưu ý không gắn nhãn dự báo chính xác khi thiếu chuỗi quan trắc nhiều năm và khi chỉ số `NSE` bị âm; đề tài thống nhất chuyển sang chuỗi tính toán vật lý và công bố trung thực kết quả chưa đạt của phép thử 1D.],
)

#session(
  "27/11 – 04/12/2026 — Định vị cục bộ, 65 đơn vị hành chính và chuyển hồ sơ sang Typst",
  [Hoàn thiện ranh giới #m.study_area.admin_units đơn vị hành chính, bổ sung định vị `GPS` bảo vệ quyền riêng tư và chuyển toàn bộ hồ sơ báo cáo sang `Typst`.],
  [Tích hợp tính năng định vị chỉ xử lý cục bộ trên thiết bị cá nhân khi người dùng cho phép, rút gọn tệp ranh giới hành chính, khởi tạo bộ tài liệu `Typst` và bổ sung sơ đồ quy trình hệ thống.],
  [Ứng dụng vận hành gọn nhẹ hơn và ẩn hoàn toàn bảng hiển thị vị trí khi người dùng từ chối chia sẻ `GPS`.],
  [Kiểm tra mã nguồn phát hiện một số đoạn ghép chuỗi `HTML` tiềm ẩn rủi ro bảo mật và tệp ranh giới còn nặng; đã chuyển sang tạo phần tử giao diện an toàn và đơn giản hóa hình học ranh giới.],
)

#session(
  "05/12/2026 — Rà soát nhãn dữ liệu và bổ sung cảnh báo giới hạn mô phỏng",
  [Loại bỏ cách diễn đạt dễ gây nhầm lẫn giữa dữ liệu mô phỏng học tập với số liệu quan trắc thật và bản tin cảnh báo chính thức.],
  [Khắc phục lỗi hiển thị bản đồ, ẩn màn hình giả lập dự báo chưa đạt độ tin cậy, bổ sung hộp thông báo giới hạn mô phỏng, soạn quy trình khảo sát đánh giá mức độ dễ sử dụng `SUS` kèm phiếu đồng ý của phụ huynh và cập nhật hồ sơ báo cáo.],
  [Giao diện thể hiện rõ nguồn gốc dữ liệu và loại bỏ các nhận định khẳng định an toàn thiếu căn cứ.],
  [Chưa kịp tổ chức khảo sát `SUS` trên 20 đến 30 học sinh kèm đầy đủ chữ ký phụ huynh; nội dung này được ghi nhận rõ là hạng mục chưa thực hiện thay vì tự điền số liệu.],
)

#session(
  "06/12/2026 — Kiểm định IoU với ảnh radar và học máy trên lưới 247,4 m",
  [Đo chỉ số trùng khớp hình học `IoU` với 4 đa giác radar `Sentinel-1A`, kiểm định mô hình học máy ba vùng Bắc – Trung – Nam và đo tốc độ xử lý hàm lõi trên `Node.js`.],
  [Chạy bộ kiểm định trên nền lưới cũ #vi(m.dem_grid.old_resolution_m) m, so sánh công bằng trên phạm vi toàn tỉnh và khi cắt theo mặt nạ 7 vùng ngập `RP50`, thử nghiệm lấy mẫu lặp 384 khối và kiểm định chéo rời từng vùng, đồng thời chỉnh cao trình đập Hoa Sơn lên `42,5 m` và tọa độ trạm Vĩnh Phương.],
  [Ở lưới cũ #vi(m.dem_grid.old_resolution_m) m, sai số tuyệt đối trung bình `MAE` tại đồng bằng thấp đạt #vi(m.dem_grid.lowland_old_mae_m) m; trên tập kiểm tra miền Nam chỉ có #vi(m.ml.south_pos_pct)% số ô ngập, mô hình Rừng ngẫu nhiên đạt F1 = #vi(m.ml.rf_f1) so với ngưỡng cao độ từ `5 m` trở xuống đạt #vi(m.ml.elev_le_5m_f1), cho thấy giả thuyết `H3` chưa được ủng hộ.],
  [*Điều chỉnh sai sót phát hiện trong kiểm định:* Ở lần chạy đầu tiên, các ô mặt biển chưa được loại bỏ khi cắt theo mặt nạ `RP50 + HAND`, làm chỉ số `IoU` hiển thị từ `32,87%` đến `35,13%`, cao hơn thực tế khoảng 1,2 đến 1,9 điểm phần trăm; một số bản nháp sau đó cũng giữ nhầm sai số cũ #vi(m.dem_grid.lowland_old_mae_m) m. Quá trình kiểm toán còn phát hiện #m.monitoring_network.outliers_gt_15m_before_nt_tv_01_fix/#m.monitoring_network.total_points điểm trạm và hồ lệch độ cao trên 15 m so với `FABDEM`.],
)


#session(
  "07/12/2026: Nâng cấp lưới địa hình web lên 123,7 m và chuyển sang chuỗi vật lý",
  [Khắc phục hạn chế của lưới #vi(m.dem_grid.old_resolution_m) m bước `1 m` mà vẫn giữ dung lượng tệp tải về dưới `3,0 MB`.],
  [Thay cách lấy mẫu nhảy bước 8 lần bằng phương pháp gộp khối `4 × 4` căn tâm gồm `1.396 × 1.036 = 1.446.256` nút với bước lưới #m.dem_grid.resolution_m_vi m, kết hợp giữ giá trị thấp nhất tại `24.714` ô rãnh sông từ `RiverATLAS`, chuyển bước lượng tử hóa sang `0,1 m` và nén dữ liệu bằng mã hóa hiệu sai theo chiều dài. Đồng thời thay dự báo học máy 1D bằng chuỗi vật lý `ECMWF/GFS/ICON → SCS-CN → Muskingum → Manning 1D → HAND` #vi(m.dem_grid.hydro_raster_m) m, khóa hạn sau `+6 giờ`.],
  [Dung lượng tệp lưới địa hình đạt #m.dem_grid.file_mb_vi MB, dưới ngưỡng `3,0 MB` và giảm #m.dem_grid.size_reduction_pct% so với tệp `GeoTIFF` gốc `37,5 MiB`; sai số `MAE` vùng đồng bằng thấp trên #m.dem_grid.lowland_n điểm mẫu giảm #m.dem_grid.improvement_lowland_pct% từ #vi(m.dem_grid.lowland_old_mae_m) m xuống *#m.dem_grid.lowland_mae_vi m*, vùng ven dẫn nước giảm #m.dem_grid.improvement_near_stream_pct% từ #vi(m.dem_grid.near_stream_old_mae_m) m xuống *#m.dem_grid.near_stream_mae_vi m*, và toàn đất liền giảm #m.dem_grid.improvement_all_land_pct% xuống *#m.dem_grid.all_land_mae_vi m*.],
  [Sau khi nâng cấp lưới #m.dem_grid.resolution_m_vi m, một số bảng tóm tắt cũ vẫn còn sót số #vi(m.dem_grid.lowland_old_mae_m) m hoặc ghi chưa khớp khoảng cải thiện #m.dem_grid.improvement_range_pct_vi; cần lập một tệp số liệu gốc duy nhất để khóa toàn bộ hồ sơ.],
)

#session(
  "07/12/2026: Tái hiện lũ 3D, giao diện điện thoại và kiểm thử tự động",
  [Hoàn thiện tái hiện 72 giờ cho 3 trận lũ lịch sử, tối ưu giao diện điện thoại có bề rộng dưới `640 px` và rà soát bộ kiểm thử tự động.],
  [Bổ sung bảng điều khiển tái hiện lũ cho bão Damrey 2017, bão Toraji 2018 và đợt lũ tháng 11/2025, tách biệt màu nước tràn từ sông với `39.609` ô trũng kín đọng mưa; áp dụng giao diện đơn nhiệm ẩn các bảng phụ khi màn hình dưới `640 px`; sửa lỗi hồ chứa đã xóa nhưng tự xuất hiện lại và cập nhật hồ sơ tài liệu.],
  [Toàn bộ `21/21` phân hệ kiểm thử tự động đều đạt chuẩn với `621` khẳng định kiểm tra và `0` lỗi kiểu dữ liệu `TypeScript`.],
  [Đến cuối ngày 07/12, báo cáo vẫn nêu mức *60 FPS* dựa trên phép đo tốc độ hàm thuần trên `Node.js` mà chưa đo trực tiếp trên trình duyệt thật, dẫn tới sai lệch khi giáo viên hướng dẫn kiểm tra lại.],
)

#session(
  "08/12/2026 : Đo hiệu năng thực tế trên Chrome và tối ưu tốc độ khung hình",
  [Tìm đúng điểm nghẽn khung hình trên trình duyệt `Chrome` trước khi chỉnh sửa, sau đó tối ưu đồng bộ bước tải dữ liệu, xử lý đồ họa và chế độ chất lượng tự động mà không xóa bỏ tính năng.],
  [Viết kịch bản đo tự động trên `Chrome` cho 4 tình huống sử dụng kèm chế độ giả lập điện thoại giảm 4 lần tốc độ `CPU`; mức đo ban đầu cho thấy toàn cảnh đạt #vi(bp.overview_rotate_pan.before_avgFps) FPS, khu vực Nha Trang đạt #vi(bp.nha_trang_zoom_rotate_pan.before_avgFps) FPS, tái hiện lũ đạt #vi(bp.historical_flood_replay_damrey.before_avgFps) FPS, di động đạt #vi(bp.mobile_390x844_4x_cpu_touch.before_avgFps) FPS và thời gian chạy mã kịch bản tăng thêm #vi(m.browser_perf.cdp_cumulative_metrics.before_ScriptDuration_delta_s) s. Sau đó thực hiện 5 giải pháp: thứ nhất, chuyển giải mã địa hình #m.dem_grid.resolution_m_vi m, lưới thủy lực #vi(m.dem_grid.hydro_raster_m) m và tính toán `GeoAI` sang 3 luồng chạy nền độc lập; thứ hai, ngừng gọi vẽ lại dư thừa và bổ sung chế độ giản lược hiệu ứng mặt nước khi đang kéo bản đồ; thứ ba, tách mạng sông chính cấp `Strahler ≥ 3` dung lượng `185 KB` khỏi nhánh phụ chỉ nạp khi phóng to; thứ tư, bổ sung 3 mức chất lượng Cao, Vừa, Thấp tự hạ khi dưới `30 FPS`; thứ năm, loại bỏ hàng trăm nghìn lần cấp phát biến tạm mỗi bước mô phỏng kèm giãn tiến độ tính trước khung hình lũ lịch sử.],
  [Đo lại đúng 4 tình huống trên `Chrome` độ phân giải `1280×800` ở Bảng 1 cho thấy tốc độ khung hình cải thiện rõ rệt: toàn cảnh tăng từ #vi(bp.overview_rotate_pan.before_avgFps) lên #vi(bp.overview_rotate_pan.after_avgFps) FPS, Nha Trang từ #vi(bp.nha_trang_zoom_rotate_pan.before_avgFps) lên #vi(bp.nha_trang_zoom_rotate_pan.after_avgFps) FPS, tái hiện lũ Damrey từ #vi(bp.historical_flood_replay_damrey.before_avgFps) lên #vi(bp.historical_flood_replay_damrey.after_avgFps) FPS với tổng thời gian tác vụ dài giảm `70%` từ `9.698 ms` xuống `2.926 ms`, giả lập di động tăng từ #vi(bp.mobile_390x844_4x_cpu_touch.before_avgFps) lên #vi(bp.mobile_390x844_4x_cpu_touch.after_avgFps) FPS; trên mạng `4G` giả lập, lần mở đầu đạt trạng thái tương tác sau `1.944 ms` với `528 KB` dữ liệu cục bộ và mở lại trong `732 ms`.],
  [Sau đợt tối ưu thứ nhất, chế độ tái hiện lũ Damrey giảm xuống còn `9,4 FPS`. Kiểm tra bằng công cụ phân tích `CPU` của `Chrome` cho thấy nguyên nhân là việc cấp phát đồng thời 36 khung hình dung lượng lớn ngay lúc phát lũ kèm tạo quá nhiều biến tạm ở mỗi bước tính; sau khi tái sử dụng một vùng nhớ đệm cố định và chỉ tính trước 6 mốc thời gian chính, tốc độ đạt #vi(bp.historical_flood_replay_damrey.after_avgFps) FPS.],
)

#session(
  "08/12/2026: Chuẩn hóa nhãn giao diện, sửa tọa độ trạm và đồng bộ hồ sơ",
  [Xóa bỏ mọi mâu thuẫn số liệu giữa ứng dụng web, báo cáo chính, bản tóm tắt và áp phích để chuẩn bị cho vòng vấn đáp.],
  [Thực hiện 5 đầu việc đồng bộ cuối: thứ nhất, rà soát toàn bộ giao diện để bỏ từ *"An toàn"* khỏi thẻ trạm, bản đồ, hồ chứa và công trình, đồng thời gắn nhãn *"Mô phỏng giả lập"* tại mọi nơi hiển thị mực nước hoặc lưu lượng của #m.monitoring_network.hydrology_stations trạm sông; thứ hai, sửa lỗi nhập sai vĩ độ trạm Phan Rang `NT-TV-01` từ `11,9767` về `11,5767`, cập nhật lại lưới thủy lực #vi(m.dem_grid.hydro_raster_m) m và gắn nhãn vị trí tham khảo cho #m.monitoring_network.outliers_gt_15m/#m.monitoring_network.total_points điểm còn lệch độ cao trên 15 m do chưa đo định vị vệ tinh thực địa; thứ ba, lập tệp số liệu gốc dùng chung cho toàn bộ hồ sơ; thứ tư, vẽ lại 6 biểu đồ và bản đồ để loại bỏ hoàn toàn các số liệu cũ không còn chính xác; thứ năm, biên dịch lại báo cáo chính không quá 15 trang, bản tóm tắt 1 trang, áp phích `160×120 cm` và sổ nhật ký kèm chạy kiểm thử toàn hệ thống.],
  [Cả 4 tài liệu `PDF` thống nhất dùng chung một nguồn số liệu gốc gồm mức dâng phẳng toàn tỉnh #m.sar_iou.global_bathtub_max_iou_vi%, bộ chỉ số `IoU` trong 7 vùng `RP50` lần lượt là #m.sar_iou.rp50_unfiltered_iou_vi%, #m.sar_iou.rp50_hand5_iou_vi% và #m.sar_iou.rp50_bathtub7_iou_vi%, sai số `MAE` đồng bằng #m.dem_grid.lowland_mae_vi m, tốc độ tra cứu `Node.js` đạt #vi(m.node_benchmark.dem_lookup_per_call_us) µs, #m.monitoring_network.outliers_gt_15m/#m.monitoring_network.total_points điểm tham khảo và mức khung hình #vi(bp.overview_rotate_pan.after_avgFps), #vi(bp.nha_trang_zoom_rotate_pan.after_avgFps), #vi(bp.historical_flood_replay_damrey.after_avgFps) và #vi(bp.mobile_390x844_4x_cpu_touch.after_avgFps) FPS; kiểm tra kiểu dữ liệu đạt `0` lỗi và bộ kiểm thử đạt `21/21` phân hệ với `621` khẳng định.],
  [Ghi nhận các công việc thực tế cần tiếp tục hoàn thiện ngoài máy tính gồm thử nghiệm trực tiếp trên điện thoại thật của học sinh, in thử áp phích khổ `A0` và bản `A4` để kiểm tra mã `QR`, xin chữ ký xác nhận của giáo viên hướng dẫn và đóng gói phiên bản hoàn chỉnh.],
)

