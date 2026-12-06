= TÀI LIỆU THAM KHẢO

[1] NASA JPL, _NASADEM Merged DEM Global 1 arc second V001_, NASA Land Processes Distributed Active Archive Center, 2020. #link("https://doi.org/10.5067/MEASURES/NASADEM/NASADEM_HGT.001")[doi:10.5067/MEASURES/NASADEM/NASADEM_HGT.001].

[2] United States Soil Conservation Service, _Urban Hydrology for Small Watersheds (TR-55)_, ấn bản 2, Washington, D.C.: U.S. Department of Agriculture, 1986.

[3] H. Butler, M. Daly, A. Doyle, S. Gillies, S. Hagen, T. Schaub, _The GeoJSON Format_, RFC 7946, RFC Editor, 2016. #link("https://doi.org/10.17487/RFC7946")[doi:10.17487/RFC7946].

[4] L. Breiman, _Random Forests_, Machine Learning, tập 45, tr. 5–32, Kluwer Academic Publishers, 2001. #link("https://doi.org/10.1023/A:1010933404324")[doi:10.1023/A:1010933404324].

[5] K. J. Beven, M. J. Kirkby, _A Physically Based, Variable Contributing Area Model of Basin Hydrology_, Hydrological Sciences Bulletin, tập 24, số 1, tr. 43–69, 1979; kết hợp A. D. Nobre và cộng sự, _Height Above the Nearest Drainage – a hydrologically relevant new terrain model_, Journal of Hydrology, tập 404, tr. 13–29, 2011.

[6] L. Hawker và cộng sự, _A 30 m global map of elevation with forests and buildings removed (FABDEM)_, Environmental Research Letters, tập 17, số 2, 024016, 2022. #link("https://doi.org/10.1088/1748-9326/ac4d4f")[doi:10.1088/1748-9326/ac4d4f].

[7] GEBCO Compilation Group, _GEBCO Gridded Bathymetry Data_, General Bathymetric Chart of the Oceans, 2026. #link("https://www.gebco.net")[https://www.gebco.net].

[8] B. Lehner, G. Grill, _Global river hydrography and network routing: baseline data and new approaches to study the world's large river systems (HydroSHEDS / RiverATLAS)_, Hydrological Processes, tập 27, số 15, tr. 2171–2186, 2013.

[9] Open-Meteo, _Open-Source Weather Forecast and Historical Climate API_, 2026. #link("https://open-meteo.com")[https://open-meteo.com].

[10] MapLibre Organization, _MapLibre GL JS – Interactive Vector Tile Maps in WebGL_, phiên bản 5.2, 2025. #link("https://maplibre.org")[https://maplibre.org].

[11] Quốc hội và Ủy ban Thường vụ Quốc hội nước CHXHCN Việt Nam, _Nghị quyết số 202/2025/QH15 về việc sắp xếp đơn vị hành chính cấp tỉnh_ và _Nghị quyết số 1667/NQ-UBTVQH15 về sắp xếp đơn vị hành chính cấp xã của tỉnh Khánh Hòa_, năm 2025.

#pagebreak()

#heading(numbering: none, outlined: true)[PHỤ LỤC]

*Phụ lục A – Nhật ký kiểm thử tự động tái lập (Reproducibility Log)*
- *Thời điểm kiểm tra:* 06/12/2026
- *Phiên bản mã nguồn:* Git commit `59f1828` (nhánh `main`)
- *Thiết bị thử nghiệm:* Intel Core Ultra 7 155U, RAM 31,3 GB, Windows, Node.js `v24.22.1`
- *Lệnh kiểm tra kiểu tĩnh:* `npm run lint` (`tsc --noEmit`) $arrow.r$ *0 lỗi*.
- *Lệnh đóng gói sản phẩm:* `npm run build` (`tsc && vite build`) $arrow.r$ *Thành công trong 8,35 giây (1.674 mô-đun)*.
- *Lệnh kiểm thử toàn diện:* `npm run test:all` (`tsx scripts/test_all_features.ts`) $arrow.r$ *21/21 phân hệ PASSED, 566 assertions, tổng thời gian 6,72 giây*.

*Phụ lục B – Danh mục 21 phân hệ chức năng đã vượt qua kiểm thử tự động*
#text(size: 10.5pt)[
  #table(
    columns: (0.4fr, 2.2fr, 0.8fr, 0.7fr),
    align: (center, left, right, center),
    table.header([*STT*], [*Tên phân hệ kiểm thử*], [*Thời gian*], [*Kết quả*]),
    [01], [Dịch vụ độ cao DEM & Mã hóa Terrain-RGB (5.000 mẫu: 0,00054 ms)], [27,9 ms], [*PASSED*],
    [02], [Dòng dữ liệu viễn trắc thủy văn & Mô phỏng lũ (32 trạm)], [11,3 ms], [*PASSED*],
    [03], [Hệ thống 10 hồ chứa thủy lợi & thủy điện trọng yếu], [1,0 ms], [*PASSED*],
    [04], [Trắc diện lòng sông & Thủy lực hở Manning 1D (5 mặt cắt)], [2,0 ms], [*PASSED*],
    [05], [Mặt cắt địa hình đa tuyến 3D (4 hành lang, 108 km)], [0,6 ms], [*PASSED*],
    [06], [GeoAI Cây quyết định CART thuần TypeScript (0,020 ms/lượt)], [0,8 ms], [*PASSED*],
    [07], [Trình tạo mã Google Earth Engine (133 dòng JS)], [0,5 ms], [*PASSED*],
    [08], [Chiếu sáng mặt trời thiên văn & Đổ bóng Hillshade 6 pha], [1,3 ms], [*PASSED*],
    [09], [Bản đồ ngập chu kỳ RP10/50/100 & 11 điểm trú ẩn sơ tán], [4,9 ms], [*PASSED*],
    [10], [Bộ đệm dữ liệu ngoại tuyến (IndexedDB / Fallback + TTL)], [29,5 ms], [*PASSED*],
    [11], [Báo cáo tình huống khẩn cấp tác chiến SitRep khổ A4], [0,4 ms], [*PASSED*],
    [12], [Thanh tìm kiếm thông minh & Bộ phân tích tọa độ GPS], [0,2 ms], [*PASSED*],
    [13], [Toàn vẹn cấu trúc 11 tệp GeoJSON/JSON (1.407 thực thể)], [24,8 ms], [*PASSED*],
    [14], [Kiểm tra tĩnh kiểu dữ liệu & Kiến trúc Clean 3-Tier], [1,4 ms], [*PASSED*],
    [15], [Dự báo lũ đa giai đoạn (+1h..+24h) & SCS-CN], [3,7 ms], [*PASSED*],
    [16], [Phát hiện 20 điểm xung yếu (POI) & Đo sâu GEBCO 2026], [4,0 ms], [*PASSED*],
    [17], [Tầng dữ liệu thực tế (Open-Meteo Live API, SAR, Damrey 2017)], [6.179,2 ms], [*PASSED*],
    [18], [Tầng bản đồ 3D WebGL, Zustand Store & 9 Map Controllers], [1,8 ms], [*PASSED*],
    [19], [Công cụ số hóa & biên tập sông suối (River Editor Studio)], [1,1 ms], [*PASSED*],
    [20], [AI dự báo mực nước 1D (12 trạm) & Nội suy HAND 2D / Priority-Flood], [411,8 ms], [*PASSED*],
    [21], [Ranh giới 65 ĐVHC Khánh Hòa mới & Giao thức `khanhhoa-dem://`], [7,3 ms], [*PASSED*],
  )
]

*Phụ lục C – Kho sổ tay phân tích khoa học và hồ sơ dữ liệu*
Toàn bộ 25 sổ tay Jupyter trong thư mục `notebooks/` (`00_master_data_catalog_inventory.ipynb` đến `23_damrey_2017_replay_series.ipynb`) cùng báo cáo kiểm kê dữ liệu AI (`ai_flood_forecast/docs/BAO_CAO_DU_LIEU_THU_THAP.md`) được lưu kèm trong kho mã nguồn để phục vụ đối chiếu và kiểm tra độc lập của hội đồng chấm thi.
