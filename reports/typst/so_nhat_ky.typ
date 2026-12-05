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
    top: 1.3cm, bottom: 1.3cm, left: 2cm, right: 1cm,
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
      *Giai đoạn có minh chứng trong kho mã:* 26/10/2026–18/11/2026 \
      *Ngày tổng hợp và đối chiếu:* 04/12/2026
    ]

    #v(1fr)
    Tài liệu phục dựng từ lịch sử phiên bản và hồ sơ dự án

    #v(1fr)
    Năm 2026
  ]
]

#heading(numbering: none, outlined: false)[CÁCH SỬ DỤNG SỔ]

Sổ này tổng hợp lại các mốc có thể đối chiếu từ kho mã và tài liệu hiện có; không phải bản ghi chép nguyên gốc được lập ngay tại thời điểm thực hiện. Ngày của một phiên bản là ngày lưu thay đổi, không chứng minh ngày bắt đầu hay hoàn thành công việc, người trực tiếp thực hiện từng thao tác, hoặc việc kiểm thử đã thành công. Các nội dung chưa có bằng chứng được đánh dấu để học sinh xác nhận và bổ sung.

Trước khi trình bày với giám khảo, người thực hiện cần đối chiếu từng mốc với ghi chép cá nhân, ảnh, tệp gốc, bản kết quả và xác nhận của người hướng dẫn; sửa thông tin nếu khác thực tế. Không điền hồi cứu các kết quả đo, khảo sát hay chữ ký chưa có thật.

= HÌNH THÀNH Ý TƯỞNG VÀ MỤC TIÊU

*Thời điểm nảy sinh ý tưởng:* Chưa có minh chứng xác định; người thực hiện bổ sung khi đối chiếu hồ sơ cá nhân.

*Vấn đề nghiên cứu được tài liệu dự án mô tả:* Tổ chức địa hình, sông, trạm, hồ và kịch bản ngập trong một môi trường web trực quan để người dùng quan sát theo vị trí.

*Mục tiêu tổng quát:* Xây dựng sản phẩm thử nghiệm gồm bản đồ 3D, tra cứu cao độ, biểu diễn thông tin thủy văn và khảo sát kịch bản; đồng thời nhận biết giới hạn dữ liệu và mô hình.

*Câu hỏi và giả thuyết:* Có thể tích hợp các lớp dữ liệu và tra cứu trên trình duyệt hay không? Giả thuyết là việc chuẩn hóa dữ liệu và dùng lưới cao độ trong bộ nhớ cho phép xây dựng giao diện thống nhất; độ tin cậy dự báo chỉ xác định được bằng kiểm định độc lập.

*Việc cần xác nhận:* Hoàn cảnh nảy sinh ý tưởng, ngày thảo luận, phương án ban đầu và đóng góp cụ thể của từng người chưa được xác minh bằng ghi chép nguyên gốc.

= DÒNG THỜI GIAN THAM KHẢO TỪ ĐẦU THÁNG 10

Các khoảng ngày và nội dung sau là *khung phục dựng minh họa*, không phải xác nhận các hoạt động đã diễn ra đúng ngày. Khung giúp sắp xếp hồ sơ theo trình tự nghiên cứu; chỉ chuyển thành nhật ký thực tế sau khi người thực hiện đối chiếu bằng chứng. Các mốc có thể đối chiếu trực tiếp với kho mã được trình bày riêng ở phần sau.

== 01–05/10/2026 — Đề xuất ý tưởng

*Nội dung gợi ý đối chiếu:* Xác định nhu cầu tìm hiểu mối liên hệ giữa địa hình, sông và ngập lụt; phác thảo ý tưởng dùng bản đồ 3D trên web. Làm rõ nhóm người dùng, phạm vi địa lý và câu hỏi nghiên cứu.

*Bằng chứng cần bổ sung:* Ghi chép ý tưởng ban đầu, thời điểm thực tế và bản phác thảo nếu có.

== 06–10/10/2026 — Tìm hiểu cơ sở khoa học

*Nội dung gợi ý đối chiếu:* Tìm hiểu DEM, GeoJSON, các nguồn bản đồ, nội suy cao độ, dòng chảy mặt và những giới hạn của dữ liệu viễn thám. So sánh nhu cầu sử dụng dữ liệu tĩnh với dữ liệu cập nhật.

*Bằng chứng cần bổ sung:* Tài liệu đã đọc, ghi chú, ngày truy cập và lý do lựa chọn nguồn.

== 11–15/10/2026 — Chuẩn bị dữ liệu địa hình

*Nội dung gợi ý đối chiếu:* Xác định phạm vi theo kinh độ, vĩ độ; tìm raster địa hình phù hợp; ghi nguồn, giấy phép, độ phân giải và hệ tọa độ. Dự kiến kiểm tra dữ liệu thiếu và khả năng bao phủ.

*Bằng chứng cần bổ sung:* Hồ sơ tải dữ liệu, siêu dữ liệu, phiên bản raster và kết quả kiểm tra gốc.

== 16–20/10/2026 — Chuẩn bị dữ liệu bản đồ và thủy văn

*Nội dung gợi ý đối chiếu:* Tìm các lớp sông, hồ, trạm và bản đồ nền; xem xét hình học, tọa độ, tên và đơn vị thuộc tính. Xác định các lớp chưa có nguồn hoặc chỉ dùng để minh họa.

*Bằng chứng cần bổ sung:* Danh mục dữ liệu, địa chỉ nguồn, thời gian thu thập và quyền sử dụng.

== 21–25/10/2026 — Thiết kế giải pháp và xử lý lưới

*Nội dung gợi ý đối chiếu:* Phác thảo cấu trúc dữ liệu và giao diện; xem xét hạ mẫu raster, mã hóa lưới, kiểm tra biên và độ phân giải. Xác định sự đánh đổi giữa dung lượng và chi tiết địa hình.

*Bằng chứng cần bổ sung:* Script đã sử dụng, bản dữ liệu trước và sau xử lý, thông số và ghi chép thử nghiệm.

== 26–31/10/2026 — Dựng bản đồ và hiển thị đối tượng

*Nội dung gợi ý đối chiếu:* Xây dựng khung ứng dụng, tích hợp bản đồ và địa hình 3D, thử chọn vị trí và biểu diễn trạm, hồ. Chú ý kiểm tra nguồn tile, góc nhìn, trạng thái tải và hiệu năng.

*Bằng chứng liên quan:* Các phiên bản `0a3c93b`, `c458438`; chi tiết và thời điểm từng thao tác vẫn cần xác nhận.

== 01–07/11/2026 — Tra cứu cao độ và lớp bản đồ

*Nội dung gợi ý đối chiếu:* Xây dựng hoặc điều chỉnh các dịch vụ dữ liệu, phép nội suy và giao diện tra cứu; xem xét mặt cắt, các điểm ngoài phạm vi và trạng thái không có dữ liệu.

*Bằng chứng liên quan:* Các phiên bản `917845d`, `62ae877`; bổ sung trường hợp thử, đầu ra và thiết bị nếu có.

== 08–14/11/2026 — Phân tích dữ liệu và thiết kế mô hình

*Nội dung gợi ý đối chiếu:* Tổng hợp các lớp thủy văn, tìm hiểu đặc trưng cao độ, độ dốc, mưa và khoảng cách sông; thiết kế phương án xây dựng nhãn và chia tập theo không gian hoặc thời gian.

*Bằng chứng liên quan:* Các phiên bản `3163b42`, `119e6ff`; chưa đủ bằng chứng khẳng định đã có bộ dữ liệu huấn luyện hoàn chỉnh.

== 15–21/11/2026 — Nghiên cứu huấn luyện và đánh giá học máy

*Nội dung gợi ý đối chiếu:* Dự kiến thử mô hình tham chiếu và Random Forest, điều chỉnh tham số trên tập xác nhận, sau đó đánh giá trên tập độc lập bằng ma trận nhầm lẫn và các chỉ số phù hợp.

*Trạng thái:* Chưa xác nhận đã huấn luyện hoặc đánh giá thực tế. Chỉ bổ sung kết quả khi có dữ liệu, mã, cấu hình, nhật ký chạy và kết quả gốc.

== 22–27/11/2026 — Nghiên cứu tích hợp mô hình vào bản đồ

*Nội dung gợi ý đối chiếu:* Xem xét cách đưa đầu ra mô hình theo tọa độ lên bản đồ, quản lý phiên bản mô hình, kiểm tra đầu vào và hiển thị độ không chắc chắn. So sánh phương án này với hàm đánh giá theo quy tắc hiện có.

*Trạng thái:* Chưa có bằng chứng rằng ứng dụng đã nạp mô hình học máy được huấn luyện; không coi công cụ quy tắc hiện tại là bằng chứng tích hợp mô hình.

== 28/11–01/12/2026 — Tổng hợp, phân tích và điều chỉnh

*Nội dung gợi ý đối chiếu:* Thu thập các vấn đề về dữ liệu, giao diện và kịch bản; xem xét nguồn sai lệch, đề xuất điều chỉnh và phân biệt kiểm thử phần mềm với kiểm định khoa học.

*Bằng chứng cần bổ sung:* Bảng lỗi, phiên bản trước và sau điều chỉnh, điều kiện thử và kết quả thực tế nếu có.

== 02–04/12/2026 — Hoàn thiện tài liệu

*Nội dung gợi ý đối chiếu:* Sắp xếp minh chứng, tổng hợp phương pháp, kết quả và giới hạn; biên soạn báo cáo và sổ nhật ký; rà soát định dạng và tính nhất quán.

*Bằng chứng hiện có:* Các tệp báo cáo và nhật ký được tổng hợp ngày 04/12/2026. Việc nghiệm thu mô hình và các bước thí nghiệm còn thiếu cần được xác nhận riêng.

= NHẬT KÝ CÁC MỐC CÓ MINH CHỨNG

== 26/10/2026 — Khởi tạo kho mã và dữ liệu địa hình

*Minh chứng:* Phiên bản `0a3c93b` là mốc lưu đầu tiên trong lịch sử hiện có; danh sách tệp gồm cấu trúc ứng dụng, tài liệu kế hoạch, raster địa hình và lưới DEM.

*Nội dung có thể xác nhận:* Đến thời điểm lưu phiên bản, các tài nguyên trên đã có trong kho. Không thể suy ra từ phiên bản này ngày thu thập dữ liệu, người tải dữ liệu hoặc độ chính xác của raster.

*Vấn đề cần làm rõ:* Lưu hồ sơ nguồn, giấy phép, hệ tọa độ, mốc cao độ và ngày tải bản gốc. Ngày nêu trong kế hoạch là lịch dự kiến, không thay thế nhật ký thực tế.

== 28–29/10/2026 — Trạm thủy văn và cải thiện hiển thị

*Minh chứng:* Phiên bản `c458438` ngày 28/10 nêu bổ sung trạm thủy văn, thân neo và dịch vụ dữ liệu; các phiên bản ngày 29/10 có thông điệp cải thiện độ trễ và tính năng thủy văn.

*Nội dung có thể xác nhận:* Đã có thay đổi mã và dữ liệu liên quan tới các thành phần này. Nội dung thông điệp không chứng minh đã đo tốc độ hay xác thực quan trắc.

*Cần bổ sung:* Mô tả thao tác thực hiện, khó khăn gặp phải, điều kiện thử và bản kết quả gốc nếu còn lưu.

== 05–06/11/2026 — Mở rộng chức năng và dịch vụ cao độ

*Minh chứng:* Các phiên bản `917845d` và `62ae877` ghi nhận thay đổi theo giai đoạn; `62ae877` có tệp dịch vụ cao độ và bộ nhớ đệm.

*Nội dung có thể xác nhận:* Dịch vụ cao độ và các thành phần liên quan có thay đổi trong mốc này. Việc tra cứu được thiết kế để nội suy từ lưới; sai số và tốc độ cần kiểm tra bằng số liệu độc lập.

*Cần bổ sung:* Trường hợp thử tọa độ trong/ngoài phạm vi, kết quả mong đợi, kết quả thực tế và thiết bị đã dùng.

== 09/11/2026 — Chuẩn bị kiểm thử và khảo sát dữ liệu

*Minh chứng:* Phiên bản `2ed79b0` bổ sung hướng dẫn và mã kiểm thử; phiên bản `3163b42` bổ sung nhiều notebook liên quan đến DEM, trạm, hồ, vùng ngập và điểm sơ tán.

*Nội dung có thể xác nhận:* Dự án có xây dựng công cụ kiểm tra và tài liệu khảo sát dữ liệu. Có mã kiểm thử không đồng nghĩa đã chạy thành công; notebook không tự chứng minh dữ liệu được xác thực.

*Cần bổ sung:* Nhật ký chạy thực tế, phiên bản phần mềm, dữ liệu đầu vào, kết quả và cách xử lý lỗi.

== 12/11/2026 — Tổng hợp dữ liệu thủy văn

*Minh chứng:* Phiên bản `119e6ff` bổ sung notebook tổng hợp thủy văn cùng các hình liên quan mạng sông, hồ và mặt cắt.

*Nội dung có thể xác nhận:* Có tài liệu phân tích và hình minh họa được thêm vào kho. Cần đối chiếu nguồn và phương pháp tạo từng lớp trước khi xem là số liệu thực địa.

*Cần bổ sung:* Tên dữ liệu nguồn, cách chọn phạm vi, ngày xử lý và kết quả kiểm tra do người thực hiện thực sự ghi lại.

== 16/11/2026 — Dữ liệu sông và kịch bản theo thời gian

*Minh chứng:* Phiên bản `da4f56b` thay đổi dữ liệu sông và script xử lý; `9f5cbe4` thay đổi kế hoạch, dữ liệu kịch bản, dịch vụ và giao diện liên quan mốc thời gian.

*Nội dung có thể xác nhận:* Các lớp và công cụ minh họa được bổ sung hoặc chỉnh sửa. Kịch bản và giá trị hiển thị không mặc nhiên là kết quả mô hình thủy lực hay dự báo đã kiểm định.

*Rủi ro:* Không sử dụng các vùng ngập hoặc điểm sơ tán minh họa làm căn cứ hành động khi xảy ra thiên tai. Cần xác minh nguồn, dữ liệu đo và an toàn thực địa.

== 17–18/11/2026 — Tổng hợp báo cáo và định hướng hoàn thiện

*Minh chứng:* Phiên bản `32a1075` bổ sung báo cáo cơ bản; `e7c653c` bổ sung kế hoạch hoàn thiện và mô tả quá trình nghiên cứu.

*Nội dung có thể xác nhận:* Các tài liệu được lưu vào kho tại những thời điểm trên. Một số con số trong tài liệu mô tả chưa có đầy đủ hồ sơ thí nghiệm hoặc kiểm định độc lập; cần đối chiếu mã và dữ liệu trước khi sử dụng.

*Cần bổ sung:* Bản gốc kết quả thí nghiệm, nguồn ảnh vệ tinh, cách chia tập, mã huấn luyện, phiên bản mô hình và các phép đo nếu thực sự đã thực hiện.

== 04/12/2026 — Đối chiếu hồ sơ và chuẩn bị tài liệu

*Căn cứ:* Kiểm tra cấu trúc mã nguồn và siêu dữ liệu tệp lưới hiện có; đối chiếu lịch sử phiên bản và các tài liệu dự án để biên soạn báo cáo và sổ này.

*Kết quả đối chiếu:* Lưới gồm 699 × 519 điểm, kích thước 972.007 byte; siêu dữ liệu ghi bước lưới khoảng 247,4 m. Dịch vụ trạm có mô phỏng; hàm đánh giá tọa độ dùng quy tắc và điểm hiệu chuẩn. Hàm so sánh diện tích định sẵn không phải phép tính IoU không gian từ giao và hợp.

*Giới hạn:* Chưa có kết quả chạy mới cho kiểm thử, kiểm tra kiểu và đo hiệu năng trong hồ sơ này; không khẳng định mô hình đã được kiểm định hay sản phẩm đủ điều kiện cảnh báo chính thức.

*Việc tiếp theo:* Người thực hiện kiểm tra, bổ sung bằng chứng còn thiếu và xác nhận tính chính xác của từng mốc trước khi sử dụng sổ tại buổi phỏng vấn.

= TỔNG HỢP KẾT QUẢ VÀ BÀI HỌC

- Sản phẩm có các thành phần bản đồ 3D, tra cứu cao độ, lớp thủy văn, kịch bản ngập và công cụ khảo sát vị trí.
- Dữ liệu và kịch bản có thành phần mô phỏng; độ phân giải lưới, nguồn gốc và sai số phải được ghi rõ.
- Tệp DEM nhỏ hơn ngưỡng 3.000.000 byte; chưa có bằng chứng đo mới cho các ngưỡng độ trễ.
- Cần tách bạch mục tiêu, kế hoạch, kết quả phần mềm và kết quả kiểm định khoa học; không suy ra tính an toàn của cộng đồng từ giao diện.
- Cần lưu nhật ký thử nghiệm ngay khi thực hiện: ngày giờ, mục đích, người thực hiện, dữ liệu, phương pháp, điều kiện, kết quả gốc, sai lệch và kết luận.

#pagebreak()
= PHIẾU BỔ SUNG THÔNG TIN CHƯA ĐƯỢC XÁC MINH

#set par(justify: false)
Thời điểm nảy sinh ý tưởng:

#line(length: 100%, stroke: 0.5pt)

Những công việc do người thực hiện trực tiếp đảm nhận:

#line(length: 100%, stroke: 0.5pt)

#line(length: 100%, stroke: 0.5pt)

Dữ liệu thực tế đã thu thập, thời gian và nguồn:

#line(length: 100%, stroke: 0.5pt)

#line(length: 100%, stroke: 0.5pt)

Các lần thử nghiệm có hồ sơ gốc và nơi lưu kết quả:

#line(length: 100%, stroke: 0.5pt)

#line(length: 100%, stroke: 0.5pt)

Vấn đề phát sinh, cách khắc phục và ngày hoàn thành thực tế:

#line(length: 100%, stroke: 0.5pt)

#line(length: 100%, stroke: 0.5pt)

Người thực hiện đối chiếu, xác nhận:

Chữ ký: ............................................. Ngày: .................................

Người hướng dẫn xác nhận:

Chữ ký: ............................................. Ngày: .................................
