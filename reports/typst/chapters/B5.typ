= TRIỂN KHAI ỨNG DỤNG TRÊN TRÌNH DUYỆT

== Tóm tắt lộ trình xây dựng

Ứng dụng được xây dựng từ tháng 10 đến tháng 12/2026 qua giai đoạn khảo sát và 5 chặng triển khai (chi tiết từng đợt ghi trong Sổ nhật ký nghiên cứu):
- *Chuẩn bị (01/10–25/10):* Khảo sát công cụ hiện có, chuyển từ nguyên mẫu 2D sang bản đồ 3D để thể hiện độ dốc núi – đồng bằng.
- *Chặng 1–2 (26/10–11/11):* Dựng nền bản đồ 3D, hạ mẫu địa hình kép xuống 1,94 MB, tích hợp sông RiverATLAS, đo sâu GEBCO, 32 điểm giám sát, bỏ lớp đai cao độ 3D gây giật hình và lập 25 sổ tay Jupyter kiểm kê dữ liệu.
- *Chặng 3–4 (12/11–26/11):* Loại bỏ thử nghiệm đồ họa 6 tầng gây tụt khung hình; xây dựng lưới thủy lực 92,8 m, công cụ vẽ sông tự bắt dính đáy thung lũng và thử nghiệm mô hình học máy.
- *Chặng 5 (27/11–07/12):* Cập nhật 65 ĐVHC, đồng bộ dữ liệu trạm/hồ, ẩn màn hình dự báo AI giả lập, thay bằng chuỗi mô phỏng vật lý đa mô hình (`ECMWF/GFS/ICON`) gắn nhãn nguồn dữ liệu và khóa hạn `> +6h`, đồng thời chạy kiểm định định lượng.

== Các chức năng chính trên giao diện

Giao diện đặt bản đồ 3D làm trung tâm cùng các bảng công cụ mở theo nhu cầu (Hình 4 và Bảng 4). Các chức năng mô phỏng mang tính thăm dò kịch bản được giữ tách biệt với lớp dữ liệu tham chiếu thực và có thông báo giới hạn sử dụng.

#figure(
  image("../assets/web_app_full.jpg", width: 80%),
  kind: image,
  caption: [Giao diện chính của ứng dụng web FVM 3D với địa hình 3D tỉnh Khánh Hòa mới, các hồ chứa, thanh tìm kiếm và bảng thời tiết Open-Meteo.],
)

#figure(
  table(
    columns: (1.15fr, 2.35fr),
    align: (left, left),
    table.header([Nhóm chức năng], [Vai trò trong nền tảng]),
    [Hiển thị địa hình 3D], [Xoay/nghiêng, phóng đại cao độ 1–3×, đổi 3 nền bản đồ, bóng đổ theo góc mặt trời và đọc cao độ tại con trỏ.],
    [Thủy hệ & mặt cắt], [Xem 32 điểm giám sát, 10 hồ chứa, thời tiết trực tuyến, vẽ tuyến cắt địa hình 3D và xem 5 mặt cắt Manning 1D.],
    [Ngập liên thông & SAR], [Minh họa vùng ngập theo kịch bản chu kỳ lặp hoặc bão Damrey 2017 dựa trên lưới HAND và tràn bờ liên thông.],
    [Chuỗi vật lý (+1h..+6h)], [Nối mưa `ECMWF/GFS/ICON` qua `SCS-CN`, `Muskingum`, `Manning 1D` sang `HAND 92,8 m`; đối chiếu BĐ1–3/RP100, khóa `> +6h` và gắn nhãn nguồn dữ liệu.],
    [Đánh giá điểm & GPS], [Ước tính nguy cơ ngập bằng Random Forest tại tọa độ chọn; định vị GPS bật thủ công để quét 8 hướng xung quanh.],
    [Sơ tán & biên tập sông], [Cảnh báo điểm vượt ngưỡng cuốn trôi, tìm khoảng cách tới 11 điểm trú ẩn, in mẫu SitRep và vẽ/chỉnh sửa tuyến sông 3D.],
  ),
  caption: [Tóm tắt các nhóm chức năng triển khai trên giao diện FVM 3D.],
)
