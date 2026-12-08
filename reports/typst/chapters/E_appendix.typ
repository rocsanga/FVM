#pagebreak()
#heading(numbering: none, outlined: true)[PHỤ LỤC]

#heading(level: 2, numbering: none)[Phụ lục A: Danh mục 20 điểm xung yếu tham khảo (tổng hợp nguồn mở) trên lưới thủy lực 92,8 m]

#figure(
  table(
    columns: (0.48fr, 1.78fr, 0.85fr, 0.48fr, 0.48fr, 0.48fr, 0.50fr),
    align: (left, left, left, center, center, center, center),
    table.header([Mã], [Tên điểm (nguồn mở tham khảo)], [Địa bàn], [Ghi nhận], [DEM 92,8], [HAND], [Tràn (m)]),
    [`poi_01`], [Trường Tiểu học Vĩnh Phương 1], [TP. Nha Trang], [3,8], [2,0], [1,0], [2,0],
    [`poi_02`], [Trường THCS Trần Đại Nghĩa], [Diên Khánh], [4,5], [10,4], [4,7], [5,0],
    [`poi_03`], [Bệnh viện Đa khoa Diên Khánh], [Diên Khánh], [6,2], [8,3], [4,5], [5,0],
    [`poi_04`], [Trường Tiểu học Diên Lạc], [Diên Khánh], [7,1], [12,2], [6,7], [7,0],
    [`poi_05`], [Cầu Gỗ Phú Kiểng (Vĩnh Ngọc)], [TP. Nha Trang], [2,4], [0,0], [0,0], [0,0],
    [`poi_06`], [Bệnh viện ĐKKV Ninh Hòa], [TX. Ninh Hòa], [8,5], [5,0], [4,4], [5,0],
    [`poi_07`], [Trạm Y tế Xã Ninh Sim], [TX. Ninh Hòa], [14,2], [35,1], [24,8], [25,0],
    [`poi_08`], [Cầu Chợ Mới Ninh Hà], [TX. Ninh Hòa], [3,2], [2,6], [0,4], [1,0],
    [`poi_09`], [BVĐK Tỉnh Ninh Thuận (hiệu chỉnh NT-TV-01)], [Phan Rang], [6,0], [7,0], [1,0], [1,2],
    [`poi_10`], [Trường THPT An Phước], [Ninh Phước], [8,0], [10,9], [6,0], [6,7],
    [`poi_11`], [Trường TH Quán Thẻ], [Thuận Nam], [5,5], [71,1], [0,0], [21,8],
    [`poi_12`], [Cầu Hiền Lương Vạn Giã], [Vạn Ninh], [3,5], [3,0], [2,4], [3,0],
    [`poi_13`], [Trường THPT Lý Tự Trọng], [TP. Nha Trang], [4,2], [6,3], [0,0], [0,2],
    [`poi_14`], [Bệnh viện ĐK Tỉnh Khánh Hòa], [TP. Nha Trang], [5,0], [3,0], [0,0], [0,0],
    [`poi_15`], [Trạm Y tế TT Cam Đức], [Cam Lâm], [11,5], [20,7], [20,7], [21,4],
    [`poi_16`], [Trường PTDTNT Bác Ái], [Bác Ái], [65,0], [115,0], [105,1], [105,2],
    [`poi_17`], [Cầu Tân Mỹ Sông Cái PR], [Ninh Sơn], [62,0], [165,7], [0,0], [136,9],
    [`poi_18`], [Ngầm tràn TL8 Diên Đồng], [Diên Khánh], [22,0], [19,0], [13,1], [14,2],
    [`poi_19`], [Cây Xăng Vĩnh Thạnh 23/10], [TP. Nha Trang], [3,9], [5,0], [1,3], [1,6],
    [`poi_20`], [Khu dân cư Gốm Bàu Trúc], [Ninh Phước], [7,2], [10,0], [6,2], [7,0],
  ),
  caption: [20 điểm xung yếu tham khảo trong `aiTemporalFloodEngine.ts` đối chiếu trên raster thủy lực `92,8 m` (ghi chú: `poi_11`, `poi_17` lệch vị trí sườn đồi/cửa thung lũng nên cao độ raster lớn).],
)

#heading(level: 2, numbering: none)[Phụ lục B: Cấu hình tham số thủy văn 12 nút lưu vực và lệnh tái lập]

#figure(
  table(
    columns: (0.68fr, 1.30fr, 0.45fr, 0.52fr, 0.48fr, 0.56fr, 0.62fr),
    align: (left, left, center, center, center, center, center),
    table.header([Mã trạm], [Lưu vực / nút mô phỏng], [CN], [K (h)], [X], [n], [Diện tích]),
    [`KH-TV-01`], [Đồng Trăng (Sông Cái NT)], [78], [2,6], [0,22], [0,036], [450 km²],
    [`KH-TV-02`], [Ninh Hòa (Sông Dinh)], [78], [4,8], [0,20], [0,038], [980 km²],
    [`KH-TV-03`], [Diên Khánh (Sông Cái NT)], [79], [4,2], [0,21], [0,036], [1.120 km²],
    [`KH-TV-04`], [Vĩnh Phương (hạ lưu Sông Cái)], [80], [6,2], [0,18], [0,034], [1.650 km²],
    [`KH-TV-05`], [Suối Dầu (nhánh Sông Cái)], [77], [2,2], [0,24], [0,037], [310 km²],
    [`KH-TV-06`], [Đá Bàn (thượng lưu Sông Dinh)], [76], [1,8], [0,25], [0,038], [265 km²],
    [`KH-TV-07`], [Vạn Giã (Sông Vạn Lương)], [79], [2,4], [0,20], [0,036], [215 km²],
    [`NT-TV-01`], [Phan Rang (hạ lưu Sông Cái PR)], [75], [7,4], [0,16], [0,033], [2.850 km²],
    [`NT-TV-02`], [Tân Mỹ (trung lưu Sông Cái PR)], [74], [4,5], [0,20], [0,036], [1.480 km²],
    [`NT-TV-03`], [Phước Hà (Sông Lu)], [76], [3,1], [0,22], [0,037], [390 km²],
    [`NT-TV-04`], [Ba Tháp (hạ lưu Sông Lu)], [77], [4,6], [0,19], [0,035], [520 km²],
    [`NT-TV-05`], [Quán Thẻ (Suối Quán Thẻ)], [78], [2,0], [0,23], [0,036], [185 km²],
  ),
  caption: [Bảng tham số cấu hình ước lượng cho chuỗi SCS-CN → Muskingum → Manning 1D (`src/services/physicalFloodSimulationService.ts`).],
)

*Danh sách lệnh tái lập toàn bộ kết quả và hồ sơ:*
- Kiểm tra kiểu TypeScript và bộ kiểm thử 21 phân hệ: `npm run lint`, `npm run build`, `npm run test:all`.
- Chạy kiểm định địa hình, trạm/hồ & IoU với SAR: `python scripts/run_priority_validation.py` và `python scripts/run_extended_validation.py`.
- Đo độ trễ Node.js và tổng hợp bảng số liệu gốc: `npx tsx scripts/benchmark_device_latency.ts`, `python scripts/build_master_numbers.py`.
- Vẽ lại hình và biên dịch báo cáo PDF: `python scripts/regenerate_report_figures.py` và biên dịch Typst từ `reports/typst/*.typ`.
