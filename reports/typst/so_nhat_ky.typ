#set document(
  title: "Sổ nhật ký nghiên cứu dự án FVM 3D",
  author: "Võ Nguyễn Hoàng Anh",
)
#set page(
  paper: "a4",
  margin: (left: 3cm, right: 2cm, top: 2cm, bottom: 2cm),
  footer: context {
    if counter(page).get().first() > 1 {
      align(center)[#counter(page).display()]
    }
  },
)
#set text(font: "Times New Roman", size: 14pt, lang: "vi")
#set par(justify: true, leading: 0.5em, spacing: 0.55em)
#set heading(numbering: "1.1")
#show heading: set text(size: 14pt, weight: "bold")
#show heading: it => block(above: 0.7em, below: 0.4em, it)

#page(
  header: none,
  footer: none,
  background: pad(
    top: 1.3cm,
    bottom: 1.3cm,
    left: 2cm,
    right: 1cm,
    image("assets/box.png", width: auto, height: 100%),
  ),
)[
  #align(center)[
    *SỔ NHẬT KÝ NGHIÊN CỨU*

    #v(1fr)
    *DỰ ÁN FVM 3D*

    #v(0.7em)
    Hệ thống bản đồ 3D thủy văn, địa hình và kịch bản ngập lụt

    #v(1fr)
    #align(left)[
      *Người thực hiện:* Võ Nguyễn Hoàng Anh \
      *Người hướng dẫn:* Nguyễn Thị Hồng Gấm \
      *Giai đoạn có minh chứng trong kho mã:* 26/10/2026–06/12/2026 \
      *Ngày tổng hợp và đối chiếu:* 06/12/2026
    ]

    #v(1fr)
    Tài liệu phục dựng từ lịch sử phiên bản và hồ sơ dự án

    #v(1fr)
    Năm 2026
  ]
]









= HÌNH THÀNH Ý TƯỞNG VÀ MỤC TIÊU

*Thời điểm nảy sinh ý tưởng:* Đang tìm kiếm những trang web cho phép xem mưa, lụt thì nhận ra thực sự vẫn chưa có một bản đồ về lũ lụt mô phỏng trực quan 3D ở Việt Nam.

*Vấn đề nghiên cứu được tài liệu dự án mô tả:* Tổ chức địa hình, sông, trạm, hồ và kịch bản ngập trong một môi trường web trực quan để người dùng quan sát theo vị trí.

*Mục tiêu tổng quát:* Xây dựng sản phẩm thử nghiệm gồm bản đồ 3D, tra cứu cao độ, biểu diễn thông tin thủy văn và khảo sát kịch bản; đồng thời nhận biết giới hạn dữ liệu và mô hình.

*Câu hỏi và giả thuyết:* Có thể tích hợp các lớp dữ liệu và tra cứu trên trình duyệt hay không? Giả thuyết là việc chuẩn hóa dữ liệu và dùng lưới cao độ trong bộ nhớ cho phép xây dựng giao diện thống nhất; độ tin cậy dự báo chỉ xác định được bằng kiểm định độc lập.

*Phương án ban đầu:* Sau khi nảy ra ý tưởng, bắt đầu tìm hiểu dữ liệu, cách thức thực hiện và mô hình cần sử dụng trên bản đồ 2D màn hình phẳng.

= DÒNG THỜI GIAN THAM KHẢO TỪ ĐẦU THÁNG 10



== 01–05/10/2026 — Đề xuất ý tưởng

Xác định nhu cầu tìm hiểu mối liên hệ giữa địa hình, sông và ngập lụt; phác thảo ý tưởng dùng bản đồ 2D trên web. Làm rõ nhóm người dùng, phạm vi địa lý và câu hỏi nghiên cứu.

== 06–10/10/2026 — Tìm hiểu cơ sở khoa học

Tìm hiểu DEM, GeoJSON, các nguồn bản đồ, nội suy cao độ, dòng chảy mặt và những giới hạn của dữ liệu viễn thám. So sánh nhu cầu sử dụng dữ liệu tĩnh với dữ liệu cập nhật.

== 11–15/10/2026 — Chuẩn bị dữ liệu địa hình
Xác định phạm vi theo kinh độ, vĩ độ; tìm raster địa hình phù hợp; ghi nguồn, giấy phép, độ phân giải và hệ tọa độ. Dự kiến kiểm tra dữ liệu thiếu và khả năng bao phủ.

== 16–20/10/2026 — Chuẩn bị dữ liệu bản đồ và thủy văn
Tìm các lớp sông, hồ, trạm và bản đồ nền; xem xét hình học, tọa độ, tên và đơn vị thuộc tính. Xác định các lớp chưa có nguồn hoặc chỉ dùng để minh họa.
== 21–25/10/2026 — Thiết kế giải pháp, xử lý lưới và chuyển hướng sang 3D

Phác thảo cấu trúc dữ liệu và giao diện; xem xét hạ mẫu raster, mã hóa lưới, kiểm tra biên và độ phân giải. Xác định sự đánh đổi giữa dung lượng và chi tiết địa hình.

Sau khi hoàn thiện bộ khung của dự án bản đồ 2D, nhận thấy còn thiếu tính đột phá trực quan và được sự góp ý của người hướng dẫn, đã chuyển mục tiêu sang xây dựng bản đồ địa hình – thủy văn 3D.
== 26–31/10/2026 — Dựng bản đồ và hiển thị đối tượng

Xây dựng khung ứng dụng, tích hợp bản đồ và địa hình 3D, thử chọn vị trí và biểu diễn trạm, hồ. Chú ý kiểm tra nguồn tile, góc nhìn, trạng thái tải và hiệu năng.

== 01–07/11/2026 — Tra cứu cao độ và lớp bản đồ

Xây dựng hoặc điều chỉnh các dịch vụ dữ liệu, phép nội suy và giao diện tra cứu; xem xét mặt cắt, các điểm ngoài phạm vi và trạng thái không có dữ liệu.

== 08–14/11/2026 — Phân tích dữ liệu và thiết kế mô hình

Tổng hợp các lớp thủy văn, tìm hiểu đặc trưng cao độ, độ dốc, mưa và khoảng cách sông; thiết kế phương án xây dựng nhãn và chia tập theo không gian hoặc thời gian.

== 15–21/11/2026 — Nghiên cứu huấn luyện và đánh giá học máy

Dự kiến thử mô hình tham chiếu và Random Forest, điều chỉnh tham số trên tập xác nhận, sau đó đánh giá trên tập độc lập bằng ma trận nhầm lẫn và các chỉ số phù hợp.

== 22–27/11/2026 — Nghiên cứu tích hợp mô hình vào bản đồ

Xem xét cách đưa đầu ra mô hình theo tọa độ lên bản đồ, quản lý phiên bản mô hình, kiểm tra đầu vào và hiển thị độ không chắc chắn. So sánh phương án này với hàm đánh giá theo quy tắc hiện có.

== 28/11–01/12/2026 — Tổng hợp, phân tích và điều chỉnh

Thu thập các vấn đề về dữ liệu, giao diện và kịch bản; xem xét nguồn sai lệch, đề xuất điều chỉnh và phân biệt kiểm thử phần mềm với kiểm định khoa học.

== 02–04/12/2026 — Hoàn thiện tài liệu
Sắp xếp minh chứng, tổng hợp phương pháp, kết quả và giới hạn; biên soạn báo cáo và sổ nhật ký; rà soát định dạng và tính nhất quán.

== 04/12/2026 — Đối chiếu hồ sơ và kiểm định sơ bộ

Đối chiếu các lớp dữ liệu gốc: phát hiện một số sai lệch giữa tài liệu mô tả và mã nguồn (lưới Dual-DEM sau nâng cấp đạt 1.941.420 byte ~1,94 MB; tọa độ trạm `KH-TV-04` lệch ~11,59 km; cao trình đỉnh đập Hồ Hoa Sơn thấp hơn MNDBT; hàm so sánh diện tích định sẵn khác với phép tính IoU không gian thực).

== 06/12/2026 — Huấn luyện GeoAI tách không gian, hiệu đính dữ liệu và gia cố hệ thống

- Triển khai thực nghiệm GeoAI Random Forest 60 cây trên 134.267 ô đất liền sạch (tách không gian miền Trung / Bắc / Nam): đạt F1 = 0,2236 (ROC-AUC 0,9668, Precision 15,92%) trên tập Test độc lập miền Nam.
- Hiệu đính toàn bộ sai lệch nội bộ: đồng bộ tọa độ `KH-TV-04`, chỉnh đỉnh đập Hồ Hoa Sơn lên 42,5 m, bổ sung nguồn tham khảo cho 32/32 trạm/hồ, đồng bộ 3 cặp tệp bản sao và di dời 3,05 MB tệp ranh giới thô khỏi `public/data/`.
- Gia cố kỹ thuật phần mềm: nâng cấp `useAppStore` sang `useSyncExternalStore`, thêm `AppErrorBoundary`, loại bỏ hoàn toàn `innerHTML` và `Math.random()` trong `src/`, nạp lười các hộp thoại nặng giúp gói chính giảm còn 118,55 kB gzip với 0 cảnh báo `vite build`, đạt 21/21 phân hệ kiểm thử PASSED.

= TỔNG HỢP KẾT QUẢ

- Sản phẩm có các thành phần bản đồ 3D, tra cứu cao độ, lớp thủy văn, kịch bản ngập và công cụ khảo sát vị trí.
- Dữ liệu và kịch bản có thành phần mô phỏng.
- Tệp DEM nhỏ hơn ngưỡng 3.000.000 byte.
- Cần tách bạch mục tiêu, kế hoạch, kết quả phần mềm và kết quả kiểm định khoa học.
- Cần lưu nhật ký thử nghiệm ngay khi thực hiện: ngày giờ, mục đích, người thực hiện, dữ liệu, phương pháp, điều kiện, kết quả gốc, sai lệch và kết luận.

#pagebreak()



