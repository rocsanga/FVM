// Báo cáo thực hiện dự án: định dạng theo yêu cầu cuộc thi.
#set document(
  title: "Báo cáo thực hiện dự án FVM 3D",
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
#set table(inset: 5pt, stroke: 0.5pt + luma(160))

#page(
  header: none,
  footer: none,
  background: pad(
    top: 1.3cm, bottom: 1.3cm, left: 2cm, right: 1cm,
    image("assets/box.png", width: auto, height: 100%),
  ),
)[
  #align(center)[
    *BÁO CÁO THỰC HIỆN DỰ ÁN*

    #v(1fr)
    *LĨNH VỰC DỰ THI: KHOA HỌC TRÁI ĐẤT VÀ MÔI TRƯỜNG*

    #v(1fr)
    *HỆ THỐNG BẢN ĐỒ 3D THỦY VĂN, ĐỊA HÌNH VÀ KỊCH BẢN NGẬP LỤT FVM*

    #v(0.7em)
    Khu vực nghiên cứu: Khánh Hòa – Ninh Thuận

    #v(1fr)
    #align(left)[
      *Người thực hiện:* Võ Nguyễn Hoàng Anh \
      *Người hướng dẫn:* Nguyễn Thị Hồng Gấm
    ]

    #v(1fr)
    *Nội dung cơ bản:* Xây dựng ứng dụng web 3D để quan sát địa hình, dữ liệu thủy văn và kịch bản ngập; khảo sát khả năng tra cứu cao độ và các giới hạn của phương pháp.

    #v(1fr)
    Năm 2026
  ]
]

#include "chapters/A_info.typ"
#pagebreak()
#align(center)[#heading(numbering: none, outlined: false)[MỤC LỤC]]
#outline(title: none, depth: 2, indent: auto)
#pagebreak()
#include "chapters/B_descriptions.typ"
#include "chapters/C_conclusion.typ"
#include "chapters/D_references.typ"
