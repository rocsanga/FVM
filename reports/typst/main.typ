// Báo cáo kết quả nghiên cứu: ≤ 15 trang A4, Times New Roman 14pt, giãn dòng single, lề trái 3cm, phải/trên/dưới 2cm.
#set document(
  title: "Báo cáo kết quả nghiên cứu dự án FVM 3D",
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
#set par(justify: true, leading: 0.45em, spacing: 0.5em)
#set list(spacing: 0.4em, body-indent: 0.4em)
#set enum(spacing: 0.4em, body-indent: 0.4em)
#set heading(numbering: "1.1")
#show heading: set text(size: 14pt, weight: "bold")
#show heading: it => block(above: 0.7em, below: 0.35em, it)
#show raw: set text(size: 12pt)
#set table(inset: 4.5pt, stroke: 0.5pt + luma(160))
#show figure: set block(above: 0.55em, below: 0.55em)
#show figure.caption: set text(size: 12.5pt, style: "italic")

#page(
  header: none,
  footer: none,
  background: pad(
    top: 1.3cm, bottom: 1.3cm, left: 2cm, right: 1cm,
    image("assets/box.png", width: auto, height: 100%),
  ),
)[
  #align(center)[
    *BÁO CÁO KẾT QUẢ NGHIÊN CỨU*

    #v(1fr)
    *LĨNH VỰC DỰ THI: KHOA HỌC TRÁI ĐẤT VÀ MÔI TRƯỜNG*

    #v(1fr)
    *BẢN ĐỒ SÔNG NGÒI, ĐỊA HÌNH 3D\
     VÀ HỆ THỐNG CẢNH BÁO LỤT TẠI KHÁNH HÒA*

    #v(0.7em)
    Khu vực nghiên cứu: Khánh Hòa – Ninh Thuận (Tỉnh Khánh Hòa mới)

    #v(1fr)
    #align(left)[
      *Người thực hiện:* Võ Nguyễn Hoàng Anh \
      *Người hướng dẫn:* Nguyễn Thị Hồng Gấm
    ]

    #v(1fr)
    *Nội dung cơ bản:* Xây dựng ứng dụng web 3D để quan sát địa hình, dữ liệu thủy văn và kịch bản ngập.

    #v(1fr)
    Năm 2026
  ]
]

#include "chapters/A_info.typ"
#pagebreak()
#align(center)[#heading(numbering: none, outlined: false)[MỤC LỤC]]
#outline(title: none, depth: 2, indent: 1.2em)
#pagebreak()
#include "chapters/B_descriptions.typ"
#include "chapters/C_conclusion.typ"
#pagebreak()
#include "chapters/D_references.typ"
