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
#set table(inset: (x: 4pt, y: 3pt), stroke: 0.5pt + luma(140), fill: (_, y) => if y == 0 { rgb("#E5E7EB") })
#show table: set par(justify: false, leading: 0.4em)
#show table.cell.where(y: 0): set text(weight: "bold")
#show raw: set text(font: ("Consolas", "Courier New"), size: 10.5pt)

#let session(date, goal, done, result, issue, next-step) = block(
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
  *Lỗi, điều chưa rõ & cách xử lý:* #issue \
  *Việc tiếp theo:* #next-step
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

= QUY ƯỚC GHI CHÉP VÀ ĐỐI CHIẾU CHỨNG CỨ

Sổ nhật ký ghi lại nhật trình thực hiện đề tài từ ngày 01/10/2026 đến ngày 08/12/2026 theo từng ngày hoặc từng buổi làm việc, theo khuôn mẫu cố định: *Mục tiêu – Việc đã làm – Quan sát/Kết quả – Lỗi & cách xử lý – Việc tiếp theo*. Chứng cứ đối chiếu gồm:
- *Lịch sử mã nguồn Git:* Các mã commit thực tế trong kho `https://github.com/rocsanga/FVM` từ khi khởi tạo 26/10/2026.
- *Sổ tay Jupyter (`notebooks/`) & tệp kiểm định (`scripts/`, `reports/*.json`):* 25 sổ tay xử lý dữ liệu và bảng số liệu gốc `reports/master_numbers.json`.
- *Lưu ý quy chế cuộc thi:* Trước khi nộp bản cứng, cần hỏi lại ban tổ chức sở/trường xem quy chế có yêu cầu chép tay hoặc ký nháy từng trang trên sổ nhật ký giấy hay không.

= GIAI ĐOẠN KHẢO SÁT VÀ THIẾT KẾ NGUYÊN MẪU (01/10 – 25/10/2026)

#session(
  "03/10/2026 (Buổi tối — Khảo sát bối cảnh)",
  [Xác định phạm vi tỉnh Khánh Hòa mới và rà soát khoảng trống của bản đồ ngập phổ thông.],
  [Thu thập khung tọa độ 108,517°–109,669° Đ; 11,299°–12,850° B (65 ĐVHC), đọc thử tài liệu `QGIS`, `HEC-RAS`, `Windy`, `VNDMS` và tải thử mẫu `NASADEM 30 m`, `FABDEM v1.2`, `RiverATLAS`, `GEBCO 2026`.],
  [Thấy rõ đặc trưng dốc đứng từ dãy Trường Sơn Nam xuống đồng bằng Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang nên lũ dâng rất nhanh.],
  [Lúc đầu còn lúng túng vì các bộ DEM dùng độ phân giải và geoid (`EGM2008`) khác nhau; ghi nhận cần viết script Python chuẩn hóa cùng hệ WGS84 trước khi nạp web.],
  [Thử dựng khung bản đồ 2D đầu tiên bằng React và đánh giá thư viện kết xuất.],
)

#session(
  "11/10/2026 (Cuối tuần — Nguyên mẫu 2D và chọn MapLibre)",
  [So sánh hiệu năng Leaflet, Cesium và MapLibre GL JS cho bài toán hiển thị địa hình.],
  [Dựng thử khung 2D hiển thị đường sông và điểm trạm; thử mở 3D terrain trên MapLibre GL JS v5.2 và Cesium.],
  [MapLibre GL JS tải nhẹ hơn Cesium nhiều lần nhưng đòi hỏi tự chuẩn hóa nguồn gạch địa hình hoặc hàm giải mã lưới nhanh.],
  [Chưa biết cách nén ảnh GeoTIFF ~17 MB xuống dưới 3 MB để trình duyệt mở nhanh; tạm để lại sang bước thiết kế kiến trúc.],
  [Xin ý kiến cô hướng dẫn về việc chuyển hẳn sang bản đồ 3D tương tác.],
)

#session(
  "19/10/2026 (Trao đổi với GVHD Nguyễn Thị Hồng Gấm)",
  [Thống nhất đề cương 5 chặng, kiến trúc 3 tầng và giới hạn sản phẩm.],
  [Trình bày nguyên mẫu 2D trước cô hướng dẫn; thảo luận ưu nhược điểm của việc chạy toàn bộ trên trình duyệt.],
  [Cô góp ý giữ cấu trúc 3 tầng tách biệt (Dữ liệu – Tính toán – Hiển thị) và không tham quá nhiều tính năng nặng làm đơ điện thoại phổ thông.],
  [Ban đầu mình định đưa cả mô hình thủy động lực 2D lên web, cô nhắc kiểm tra khả năng tính toán thực tế của trình duyệt nên chuyển hướng sang lưới HAND.],
  [Khởi tạo kho mã Git và bắt đầu dựng lõi bản đồ 3D.],
)

= NĂM CHẶNG XÂY DỰNG, KIỂM ĐỊNH VÀ TỐI ƯU (26/10 – 08/12/2026)

#session(
  "26/10 – 29/10/2026 (Khởi tạo Git & gỡ lỗi giật hình ban đầu)",
  [Dựng bản đồ nền 3D MapLibre và lớp trạm thủy văn đầu tiên.],
  [Khởi tạo kho Git (26/10), gắn Terrain-RGB, thêm lớp trạm cơ bản và hàm tra cao độ theo con trỏ.],
  [Hiển thị được khối địa hình 3D đầu tiên trên trình duyệt.],
  [Xoay/nghiêng bản đồ nhanh bị khựng nặng (phải sửa liên tiếp trong ngày 29/10); tệp GeoTIFF gốc > 17 MB không thể gửi thẳng cho trình duyệt.],
  [Viết script hạ mẫu địa hình thành lưới web nén gọn.],
)

#session(
  "30/10 – 03/11/2026 (Hạ mẫu địa hình 8× ban đầu)",
  [Tạo tệp địa hình kép vừa mặt đất trần (`FABDEM`) vừa tán phủ (`NASADEM`) dưới 3 MB.],
  [Viết script Python hạ mẫu 8× mỗi chiều (699 × 519 = 362.781 điểm, bước ~247,4 m), lưu `Int16` bước 1 m và làm phẳng vùng ngoài ranh giới tỉnh (`khanhhoa-dem://`).],
  [Dung lượng tệp giảm còn 1,94 MB; vùng ngoài tỉnh phẳng hẳn, hết hiện tượng sương mù che địa hình.],
  [Mình sớm nhận ra hạ mẫu cách bước 8× làm mất đáy rãnh sông hẹp và bước 1 m gây giật bậc ở đồng bằng; ghi chú để nâng cấp lưới ở chặng cuối.],
  [Nạp hệ thống sông RiverATLAS, 32 điểm giám sát và dữ liệu độ sâu đáy biển GEBCO.],
)

#session(
  "04/11 – 11/11/2026 (Thủy hệ, Open-Meteo & 25 sổ tay dữ liệu)",
  [Tích hợp mạng sông Strahler 1–5, 944 điểm GEBCO 2026, 32 điểm giám sát (9 trạm sông, 13 trạm mưa, 10 hồ) và thời tiết Open-Meteo.],
  [Lập 25 sổ tay Jupyter kiểm kê dữ liệu (`01_dem_hydrology.ipynb`, `04–06_*_unified.ipynb`), ghép 5 mặt cắt Manning 1D (đáy −1,5 đến −4,2 m) và công thức SCS-CN.],
  [Hiển thị đầy đủ sông hồ, vịnh Nha Trang sâu tới −51 m và trắc diện cắt ngang địa hình.],
  [*Thử nghiệm thất bại (08/11):* Lớp khối đai cao độ 3D gây tụt khung hình nặng nên phải xóa bỏ, chuyển sang bật/tắt thuộc tính hiển thị để đổi 3 nền bản đồ không tải lại style. Một số trạm thiếu trường `source`.],
  [Xử lý lớp ngập và khắc phục ngập giả ở thung lũng kín trên núi.],
)

#session(
  "12/11/2026 (Trao đổi GVHD & phát hiện lỗi dâng nước phẳng)",
  [Kiểm tra hiển thị vùng ngập trên địa hình dốc và báo cáo cô hướng dẫn.],
  [Chạy thử phương pháp dâng nước phẳng (`bathtub`) lên khu vực đồi núi Khánh Vĩnh – Diên Khánh và gửi ảnh chụp cho cô Gấm xem.],
  [Cô chỉ ngay ra các vùng trũng kín giữa núi bị tô xanh lè dù dãy núi chắn hoàn toàn nước sông (minh họa trong Hình 1 bên dưới).],
  [Sai lầm ban đầu là chỉ kiểm tra `elevation <= waterLevel` mà quên kiểm tra đường nối thủy văn ra sông; cần thuật toán xét tính liên thông.],
  [Nghiên cứu và cài đặt Priority-Flood 2 lượt + HAND trên lưới 92,8 m.],
)

#figure(
  image("assets/problem_bathtub_vs_hand.png", width: 88%),
  caption: [Bằng chứng trung gian ngày 12/11: mặt cắt minh họa lỗi ngập ảo ở thung lũng kín khi dâng phẳng (trên) và hướng cắt bỏ bằng Priority-Flood + HAND (dưới).],
)

#session(
  "19/11/2026 (Thay kiến trúc 6 tầng — các commit `3a47aa1`, `1131dc8`, `07a91c7`)",
  [Xây lưới thủy lực 92,8 m bằng Priority-Flood 2 lượt và dọn bỏ kiến trúc đồ họa gây lag.],
  [Viết `scripts/build_hydro_connectivity_raster.py` tính HAND & ngưỡng tràn 8 hướng trên FABDEM 92,8 m; thử nghiệm kiến trúc `"thủy văn 6 tầng"` và huấn luyện bước đầu Rừng ngẫu nhiên.],
  [Lưới 92,8 m cắt bỏ được hầu hết ngập ảo vùng đồi núi; sửa lỗi mất lớp sông tại commit `1131dc8`.],
  [*Thử nghiệm phải hủy:* Kiến trúc 6 tầng đùn khối 3D phức tạp làm trình duyệt tụt khung hình nghiêm trọng. Trong cùng ngày 19/11 em quyết định xóa bỏ toàn bộ lớp thủy văn 6 tầng (`07a91c7`) và hoàn thiện lại bộ lọc FPS/ngập (`3a47aa1`).],
  [Phát triển công cụ vẽ và chỉnh sửa tuyến sông 3D.],
)

#session(
  "20/11 – 22/11/2026 (Công cụ biên tập sông 3D — `7fb81e5`, `3ab4be2`..`0c71574`)",
  [Cho phép vẽ mới, cắt nhánh, đảo chiều dòng chảy và tẩy xóa sông/hồ tùy chọn ngay trên bản đồ 3D.],
  [Triển khai kế hoạch (`7fb81e5`), tách thành River Editor Studio (`3ab4be2`) và lần lượt vá các lỗi xung đột chuột (`b732492`, `a072374`, `90d66b1`, `0c71574`).],
  [Người dùng có thể vẽ tuyến sông mượt bằng Catmull-Rom và xuất GeoJSON dùng lại trong lưới thủy lực.],
  [Khi xoay bản đồ nghiêng lớn, con trỏ hay trượt lên sườn núi; đã sửa bằng thuật toán bắt dính điểm thấp nhất trên DEM 30 m bán kính 45 m và khóa click tra cứu điểm khi đang vẽ.],
  [Thử nghiệm mô hình dự báo mực nước 1D và giao diện What-If.],
)

#session(
  "23/11 – 26/11/2026 (Thử nghiệm AI 1D, What-If & họp GVHD — `7b79860`, `b204534`, `130ec36`)",
  [Thử hồi quy tuyến tính Ridge 1D cho 12 trạm (`-24h..+72h`) và kiểm tra tính trung thực dữ liệu.],
  [Huấn luyện (`7b79860`), làm mô phỏng What-If (`b204534`), lập kế hoạch lan truyền dòng chảy (`130ec36`) và rà soát cùng cô hướng dẫn ngày 25/11.],
  [Xuất được trọng số JSON nhưng kết quả NSE giảm rất nhanh (`0,831` ở `+1h` xuống `0,281` ở `+6h` và âm từ `+24h`), lại chấm trên chuỗi tổng hợp từ mưa nên không đủ tin cậy.],
  [Cô Gấm nhắc thẳng: không được gắn nhãn *"dự báo chính xác"* khi thiếu chuỗi thực đo nhiều năm và NSE bị âm; thống nhất chuyển sang chuỗi vật lý và công bố thẳng phép thử 1D chưa đạt.],
  [Chuẩn hóa 65 ĐVHC, định vị cục bộ và tách gọn cấu trúc mã nguồn.],
)

#session(
  "27/11 – 04/12/2026 (Định vị cục bộ, 65 ĐVHC & khởi tạo Typst — `63cc375`, `5704158`, `4f437bd`, `38fdb54`)",
  [Hoàn thiện ranh giới 65 ĐVHC, định vị GPS thủ công bảo vệ quyền riêng tư và chuyển hồ sơ sang Typst.],
  [Tích hợp định vị người dùng (`63cc375`, `5704158`) chỉ xử lý trên máy cá nhân khi người dùng bấm bật, làm phẳng file ranh giới, khởi tạo `reports/typst/` (`4f437bd`) và bổ sung sơ đồ luồng (`38fdb54`).],
  [Ứng dụng gọn hơn, ẩn hoàn toàn HUD vị trí khi người dùng từ chối GPS.],
  [Phát hiện có chỗ ghép chuỗi HTML có nguy cơ XSS và file ranh giới nặng; đã chuyển sang dựng DOM thuần bằng `createElement` + `textContent` và đơn giản hóa ranh giới.],
  [Rà soát câu chữ an toàn trên giao diện và chuẩn hóa kiểm định.],
)

#session(
  "05/12/2026 (Ẩn màn hình giả lập dễ gây hiểu nhầm — `2075f9e`, `df02471`, `cffcfb3`, `087b80b`, `083c480`, `9650ed0`)",
  [Loại bỏ ngôn từ dễ gây hiểu nhầm dữ liệu mô phỏng thành số đo thật và cảnh báo chính thức.],
  [Sửa lỗi bản đồ (`2075f9e`), ẩn giao diện giả lập dự báo trước đó (`cffcfb3`), bổ sung `SimulationSafetyDisclaimer`, soạn quy trình khảo sát SUS kèm phiếu đồng ý phụ huynh và cập nhật báo cáo (`087b80b`, `083c480`).],
  [Giao diện hiển thị rõ nhãn nguồn dữ liệu và bỏ các kết luận khẳng định an toàn thiếu căn cứ.],
  [Chưa kịp tổ chức khảo sát SUS trên 20–30 học sinh kèm đầy đủ chữ ký phụ huynh; quyết định ghi nhận rõ là hạng mục chưa làm thay vì tự điền điểm.],
  [Chạy bộ kiểm định mở rộng cho học máy, dâng phẳng vs HAND và hiệu chuẩn tham số.],
)

#session(
  "06/12/2026 (Kiểm định IoU & học máy trên lưới 247,4 m — `59f1828`..`f6867fa`)",
  [Đo định lượng IoU với 4 đa giác Sentinel-1A, kiểm định học máy Bắc–Trung–Nam và đo hàm lõi Node.js.],
  [Chạy `run_priority_validation.py` và `run_extended_validation.py` trên nền lưới cũ `247,4 m`, kiểm tra công bằng cả trên toàn tỉnh lẫn cắt theo 7 vùng RP50, thử nghiệm bootstrap 384 khối và LORO-CV, sửa cao trình đập Hoa Sơn (42,5 m) và tọa độ Vĩnh Phương.],
  [Ở lưới cũ `247,4 m`, MAE đồng bằng thấp đạt `0,49 m`; trên tập Nam (0,68% ô ngập), Random Forest chỉ đạt `F1 = 0,224` so với `cao độ ≤ 5 m` (`0,222`), chứng tỏ giả thuyết H3 chưa được ủng hộ.],
  [*Điều làm sai trước khi sửa:* Ban đầu em quên loại ô mặt biển (`seed_type = 3`) khi cắt `RP50 + HAND`, làm IoU hiển thị `32,87%–35,13%` (cao hơn thực tế ~1,2–1,9 điểm) và còn ghi nhầm sai số đồng bằng lưới cũ `0,49 m` sang các bản nháp sau. Cũng phát hiện `19–20/32` điểm trạm/hồ còn lệch > 15 m so với FABDEM.],
  [Nâng cấp lưới web từ `247,4 m` lên `123,7 m` để giảm sai số đồng bằng và rãnh sông.],
)

#figure(
  image("assets/sar_overlay_validation.png", width: 88%),
  caption: [Bằng chứng trung gian: chồng lớp kịch bản RP50 lên 4 đa giác Sentinel-1A sau khi đã loại mặt biển và đồng bộ lại số liệu `31,77% / 31,42% / 33,25% / 40,33%`.],
)

#session(
  "07/12/2026 — Sáng (Nâng cấp lưới web từ 247,4 m lên 123,7 m & chuỗi vật lý)",
  [Khắc phục giới hạn của lưới `247,4 m` bước `1 m` mà vẫn giữ kích thước tải dưới 3 MB.],
  [Thay hạ mẫu nhảy bước `8×` bằng tổng hợp khối `4×4` căn tâm (`1.396 × 1.036 = 1.446.256` nút, bước `123,7 m`) kết hợp giữ cực tiểu `24.714` ô rãnh sông RiverATLAS, chuyển `Int16` sang bước décimét (`0,1 m`) và nén `base64_delta_rle_v2`. Đồng thời thay dự báo học máy 1D bằng chuỗi vật lý `ECMWF/GFS/ICON → SCS-CN → Muskingum → Manning 1D → HAND 92,8 m`, khóa hạn sau `+6 giờ`.],
  [Dung lượng tệp `khanhhoa_ninhthuan_dem_grid.json` đạt `2,34 MB` (< 3 MB, giảm 94% so với 37,5 MiB GeoTIFF); sai số đồng bằng thấp giảm 43% từ `0,49 m` xuống *0,28 m* (`n = 199`), ven dẫn nước giảm 29% từ `3,13 m` xuống *2,21 m*, toàn đất liền giảm 36% còn *5,64 m*.],
  [Sau khi nâng cấp lưới `123,7 m`, một số bảng tóm tắt cũ vẫn vô tình chép lại số `0,49 m` hoặc ghi nhầm mức cải thiện `36%–43%` thay vì `29%–43%`; cần lập một tệp số liệu gốc duy nhất để khóa toàn bộ.],
  [Hoàn thiện tái hiện lũ lịch sử 72h và giao diện điện thoại `< 640 px`.],
)

#session(
  "07/12/2026 — Chiều (Tái hiện lũ 3D & giao diện điện thoại — `6a2c529`..`c806fca`)",
  [Hoàn thành 3 trận lũ lịch sử 72h, giao diện điện thoại `< 640 px` và rà soát kiểm thử tự động.],
  [Bổ sung `HistoricalFloodReplayPanel` cho Damrey 2017, Toraji 2018 và lũ 11/2025 (tách màu tràn sông và `39.609` ô trũng kín mưa đọng), áp dụng cơ chế đơn nhiệm ẩn HUD phụ khi màn hình `< 640 px` (`1c6f3e5`, `27aed7f`), sửa hồ đã tẩy xóa (`6a2c529`) và cập nhật hồ sơ (`c806fca`).],
  [Bộ kiểm thử tự động vượt `21/21` phân hệ (`621` khẳng định, `0` lỗi TypeScript).],
  [Đến cuối ngày 07/12 vẫn còn nhắc trong báo cáo là *"60 FPS"* mà chưa đo thực tế trên trình duyệt thật (trước đó chỉ mới đo CPU thuần Node.js), nên dẫn tới mâu thuẫn khi cô hướng dẫn kiểm tra lại.],
  [Sáng 08/12: đo FPS/bộ nhớ/4G thật trên Chrome trước khi sửa, rồi tối ưu triệt để lag mà không xóa tính năng.],
)

#session(
  "08/12/2026 — Sáng (Đo baseline & xử lý lag không xóa tính năng trên nhánh làm việc hiện tại)",
  [Tìm đúng điểm nghẽn khung hình trên Chrome trước rồi tối ưu tải, GPU, React và chế độ chất lượng tự động.],
  [Viết script Chrome CDP đo 4 kịch bản + bóc từng lớp + 4× CPU di động (baseline: toàn cảnh `23,1 FPS`, Nha Trang `18,4 FPS`, tái hiện lũ `16,7 FPS`, di động 4× CPU `4,6 FPS`, ScriptDuration `+18,34 s`). Sau đó lần lượt: (1) đưa giải mã DEM `123,7 m`, raster `92,8 m` và GeoAI vào 3 Web Workers (`demDecode`, `hydroDecode`, `geoCompute`); (2) tắt lặp `triggerRepaint` thừa ở T0, bổ sung shader LOD (`u_fastPath`) tắt `valueNoise` & B-Spline khi đang kéo camera; (3) tách `riveratlas` thành nhánh chính `Strahler ≥ 3` (`185 KB`) và nhánh phụ nạp lười khi zoom; (4) thêm 3 mức chất lượng (`Cao/Vừa/Thấp`) tự hạ nếu `< 30 FPS`; (5) loại bỏ 400.000 cấp phát biến tạm mỗi tick và hoãn `precomputeHistoricalFrames` trong `hydroFloodSpreadEngine.ts`.],
  [Đo lại đúng 4 kịch bản trên Chrome `1280×800` cho thấy cải thiện rõ rệt (Bảng dưới): toàn cảnh `23,1 → 42,9 FPS`, Nha Trang `18,4 → 30,9 FPS`, tái hiện lũ Damrey `16,7 → 36,0 FPS` (Long Tasks giảm `70%` từ `9.698 ms` xuống `2.926 ms`), di động 4× CPU tăng `4,6 → 11,5 FPS`, mạng 4G mô phỏng tải lần đầu xong tương tác trong `1.944 ms` (`528 KB` cục bộ) và mở lại trong `732 ms`.],
  [Lúc mới tối ưu xong đợt đầu, tái hiện lũ Damrey bất ngờ tụt xuống `9,4 FPS`! Khi bật Chrome CPU Profiler thì mới phát hiện lỗi do `precomputeHistoricalFrames` cấp phát 36 khung × 10 MB song song ngay lúc phát lũ + `computeCellFloodState` tạo hàng trăm nghìn object rác mỗi tick. Sau khi dùng `scratchCell` tái sử dụng và dãn lịch precompute 6 mốc chính, FPS nhảy vọt lên `36,0 FPS`.],
  [Sửa lỗi tọa độ trạm/nhãn UI, chốt `master_numbers.json` và đồng bộ 4 hồ sơ PDF.],
)

#figure(
  table(
    columns: (1.5fr, 0.72fr, 0.72fr, 0.85fr, 0.85fr),
    align: (left, center, center, center, center),
    table.header([Kịch bản trên Chrome (`vite preview`)], [Trước], [Sau], [Long Task trước], [Long Task sau]),
    [Toàn cảnh 3D (xoay/kéo)], [#vi(bp.overview_rotate_pan.before_avgFps) FPS], [*#vi(bp.overview_rotate_pan.after_avgFps) FPS*], [2.416 ms], [*755 ms*],
    [Nha Trang (zoom xoay/nghiêng)], [#vi(bp.nha_trang_zoom_rotate_pan.before_avgFps) FPS], [*#vi(bp.nha_trang_zoom_rotate_pan.after_avgFps) FPS*], [8.083 ms], [*4.488 ms*],
    [Tái hiện lũ Damrey 2017], [#vi(bp.historical_flood_replay_damrey.before_avgFps) FPS], [*#vi(bp.historical_flood_replay_damrey.after_avgFps) FPS*], [9.698 ms], [*2.926 ms*],
    [Giả lập di động 390×844 (4× CPU)], [#vi(bp.mobile_390x844_4x_cpu_touch.before_avgFps) FPS], [*#vi(bp.mobile_390x844_4x_cpu_touch.after_avgFps) FPS*], [—], [—],
  ),
  caption: [Kết quả đo trước/sau tối ưu ngày 08/12/2026 trên Intel Core Ultra 7 155U, Chrome WebGL ANGLE.],
)

#session(
  "08/12/2026 — Chiều (Dọn nhãn UI, sửa NT-TV-01, chốt master_numbers.json & đồng bộ 4 tài liệu)",
  [Xóa mọi mâu thuẫn số liệu giữa web app, báo cáo, tóm tắt, poster và chuẩn bị vấn đáp.],
  [(1) Rà soát toàn kho mã: bỏ chữ *"An toàn"* khỏi thẻ trạm/bản đồ/hồ chứa/hạ tầng, gắn nhãn *"Mô phỏng giả lập"* tại mọi nơi hiển thị mực nước/lưu lượng của 9 trạm sông; (2) sửa lỗi gõ vĩ độ trạm Phan Rang `NT-TV-01` từ `11.9767` về `11.5767` (chỉnh lại cả raster thủy lực `92,8 m`), gắn cờ `vi_tri_tham_khao` cho `18/32` điểm còn lệch > 15 m chưa có GNSS thực địa; (3) viết `scripts/build_master_numbers.py` sinh bảng gốc `reports/master_numbers.json`; (4) vẽ lại 6 biểu đồ/bản đồ sạch hết số cũ (`12,7%`, `32,87%`, `16/17`, `thực địa`); (5) biên dịch lại Báo cáo (`20 trang`), Tóm tắt (`1 trang`), Poster (`160×120 cm`) và Nhật ký cùng kiểm thử `21/21` phân hệ.],
  [Toàn bộ 4 tài liệu PDF dùng chung một bảng số liệu gốc (`16,64%` dâng phẳng toàn tỉnh, `31,77% / 33,25% / 40,33%` trong 7 vùng RP50, MAE đồng bằng `0,28 m`, Node.js `0,53 µs`, `18/32` điểm tham khảo, `42,9 / 30,9 / 36,0 / 11,5 FPS`), chạy `npm run lint` 0 lỗi và `npm run test:all` đạt `21/21` (`621` khẳng định).],
  [Ghi nhận các hạng mục vật lý cần thực hiện tiếp bằng tay ngoài máy: thử trực tiếp trên điện thoại thật của học sinh qua USB Debugging, in thử poster A0 & bản A4 để quét QR thực tế, xin chữ ký tươi của cô hướng dẫn và chốt tag Git `v1.0-contest`.],
  [Tập trình bày vấn đáp theo `reports/CHUAN_BI_VAN_DAP.md` và kiểm tra bản in trước ngày nộp.],
)

*Đoạn log kiểm thử xác nhận hệ thống cuối ngày 08/12/2026 (`npm run test:all`):*
```text
- Tổng số phân hệ đã kiểm thử : 21 / 21 phân hệ (PASSED: 21, FAILED: 0)
- Tổng số khẳng định kiểm tra: 621 assertions | Kiểm tra kiểu (tsc): 0 lỗi
- Benchmark Node.js: DEM lookup = 0.53 µs/truy vấn (< 10 µs) | Hydro 92.8m update = 11.65 ms
```

= XÁC NHẬN HOÀN THÀNH SỔ NHẬT KÝ

#v(0.4em)
#block(breakable: false)[
  #set par(justify: false, leading: 0.45em)
  Tôi xin cam đoan những ghi chép trong sổ nhật ký này phản ánh đúng trình tự công việc đã thực hiện, có thể đối chiếu qua lịch sử mã nguồn Git, 25 sổ tay Jupyter, `reports/master_numbers.json` và các kịch bản kiểm định trong kho dự án. Các hạng mục chưa thực hiện trên thiết bị phần cứng ngoài thực tế (điện thoại thật, khảo sát SUS trên học sinh) đã được ghi nhận rõ trạng thái.

  #v(1.1em)
  #grid(
    columns: (1fr, 1fr),
    align(center)[
      *GIÁO VIÊN HƯỚNG DẪN*\
      _(Ký và ghi rõ họ tên)_
      #v(3.2em)
      Nguyễn Thị Hồng Gấm
    ],
    align(center)[
      \
      *HỌC SINH THỰC HIỆN*\
      _(Ký và ghi rõ họ tên)_
      #v(3.2em)
      Võ Nguyễn Hoàng Anh
    ],
  )
]
