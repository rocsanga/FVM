#let m = json("../master_numbers.json")
#let vi(x) = str(x).replace(".", ",")

= ĐẶT VẤN ĐỀ, TỔNG QUAN VÀ MỤC TIÊU NGHIÊN CỨU

== Lí do chọn dự án

Như Hình 1, địa hình khu vực nghiên cứu dốc mạnh từ dãy núi phía Tây (Hòn Giao > 2.060 m, Hòn Bà 1.578 m) xuống các đồng bằng ven biển hẹp như Nha Trang, Diên Khánh, Ninh Hòa và Phan Rang – Tháp Chàm. Sông ngắn, sườn dốc nên nước mưa dồn về hạ lưu rất nhanh: trong bão số 12 Damrey (11/2017, mưa > 350 mm), đỉnh lũ tại Đồng Trăng đạt 12,18 m, vượt Báo động 3 là 1,18 m @qd05_2020.

\
Lũ lên nhanh thường gây ngập khu dân cư, trường học và đường giao thông ở vùng trũng. Tuy nhiên, bản đồ 2D phẳng khó cho thấy hướng nước tràn, còn phần mềm mô phỏng chuyên ngành thì quá phức tạp với học sinh và người dân. Vì vậy, em xây dựng bản đồ địa hình – thủy văn 3D trực tuyến để việc tìm hiểu nguy cơ ngập lụt tại địa phương trở nên trực quan và dễ tiếp cận hơn.

#figure(
  image("../assets/study_area_map.png", width: 80%),
  caption: [Khu vực nghiên cứu Khánh Hòa – Ninh Thuận trên nền FABDEM với mạng sông Strahler ≥ 3, 9 trạm thủy văn (kèm 3 nút mô phỏng), 10 hồ chứa và 3 phân vùng học máy.],
)

== Tổng quan nghiên cứu và so sánh công cụ

Các hướng tiếp cận ngập lụt hiện nay gồm bốn nhóm chính:
- Mô hình 2D chính xác nhưng tính toán nặng, khó phổ cập
- Phương pháp địa hình như chỉ số HAND @nobre2011 và thuật toán Priority-Flood @barnes2014 giúp khoanh vùng trũng nhanh
- Ảnh chụp vệ tinh xuyên mây Sentinel-1 tách mặt nước khi bão để đối chiếu với mô hình dự báo.
- Mô hình học máy Random Forest lập bản đồ lũ kết hợp trực quan hóa 3D giúp người dùng cảm nhận vùng lũ tốt hơn bản đồ 2D.

Điểm mới của FVM 3D là tích hợp đồng thời địa hình kép FABDEM và NASADEM, làm phẳng ngoài ranh giới tỉnh, lưới tràn bờ liên thông HAND.

\

#figure(
  table(
    columns: (1.05fr, 1.35fr, 1.45fr),
    align: (left + horizon, left + horizon, left + horizon),
    table.header(
      [Nhóm công cụ],
      [Ưu điểm chính],
      [Hạn chế với\
        người phổ thông],
    ),
    [VNDMS, VRAIN, NCHMF],
    [Số liệu mưa, mực nước và bản tin nghiệp vụ chính thức theo thời gian thực.],
    [Chủ yếu là bản đồ 2D và bảng số; chưa trực quan hóa địa hình 3D tương tác.],

    [Climate Central, Windy],
    [Tra cứu dâng mực nước biển 2D đơn giản; hiển thị mưa, gió trực quan.],
    [Climate Central dâng phẳng ven biển; Windy thiếu mạng sông, hồ và địa hình.],

    [FVM 3D],
    [Chạy trên trình duyệt; tích hợp địa hình 3D, sông hồ,hiển thị ngập lụt.],
    [Chỉ dùng để học tập;
      còn hạn chế về hiệu năng.],
  ),
  caption: [So sánh tính năng giữa FVM 3D và các công cụ thủy văn – bản đồ hiện có.],
)


== Vấn đề nghiên cứu, câu hỏi nghiên cứu

*Vấn đề nghiên cứu:* trên địa hình dốc xen đồng bằng ven biển hẹp, nếu chỉ dùng một quy tắc dâng nước đơn lẻ cho toàn tỉnh thì bản đồ dễ báo ngập nhầm ở vùng trũng ven biển và thung lũng núi không nối với sông. Cần một nền tảng web 3D gọn nhẹ, hiển thị minh bạch hai lớp địa hình, và đo khách quan đóng góp thực tế của các bộ lọc địa hình (HAND, tràn bờ liên thông) cũng như của việc khoanh vùng hạ lưu khi đối chiếu với ảnh vệ tinh.

*Câu hỏi nghiên cứu:*
+ Làm sao để xây dựng bản đồ 3D trực quan hóa sông ngòi trên nền web?
+ Làm sao để xây dựng mô hình học máy để dự đoán ngập lụt?



