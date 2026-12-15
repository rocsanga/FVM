// Báo cáo kết quả nghiên cứu KHKT: ≤ 15 trang A4, Times New Roman 14pt, giãn dòng single, lề trái 3cm, phải/trên/dưới 2cm.
#set document(
  title: "Báo cáo kết quả nghiên cứu dự án FVM 3D",
  author: "Võ Nguyễn Hoàng Anh",
)

#let navy = rgb("#0B2545")
#let deep-blue = rgb("#134074")
#let accent-blue = rgb("#0369A1")
#let soft-bg = rgb("#F8FAFC")
#let tint-bg = rgb("#EFF6FF")
#let border-gray = rgb("#CBD5E1")

#set page(
  paper: "a4",
  margin: (left: 3cm, right: 2cm, top: 2cm, bottom: 2cm),
  header: context {
    if counter(page).get().first() > 1 {
      align(right)[
        #set text(size: 14pt, style: "italic", fill: luma(110))

      ]
      v(-0.55em)
      line(length: 100%, stroke: 0.4pt + luma(200))
    }
  },
  footer: context {
    if counter(page).get().first() > 1 {
      line(length: 100%, stroke: 0.4pt + luma(200))
      v(-0.4em)
      align(center)[
        #set text(size: 14pt, fill: luma(80))
        #counter(page).display()
      ]
    }
  },
)

#set text(font: ("Times New Roman", "Libertinus Serif"), size: 14pt, lang: "vi", fill: rgb("#111827"))
#set par(justify: true, leading: 0.41em, spacing: 0.35em)
#set list(spacing: 0.24em, body-indent: 0.38em, marker: [•])
#set enum(spacing: 0.24em, body-indent: 0.38em)

#set heading(numbering: "1.1.")
#show heading.where(level: 1): it => {
  block(above: 0.72em, below: 0.36em, sticky: true)[
    #set text(size: 14pt, weight: "bold", fill: navy)
    #it
    #v(-0.28em)
    #line(length: 100%, stroke: 0.8pt + deep-blue)
  ]
}
#show heading.where(level: 2): it => {
  block(above: 0.58em, below: 0.28em, sticky: true)[
    #set text(size: 14pt, weight: "bold", fill: deep-blue)
    #it
  ]
}
#show heading.where(level: 3): it => {
  block(above: 0.46em, below: 0.22em, sticky: true)[
    #set text(size: 14pt, weight: "bold", style: "italic", fill: rgb("#1E293B"))
    #it
  ]
}

#show raw: set text(font: ("Consolas", "Courier New"), size: 13pt)
#show link: it => if type(it.dest) == str { text(fill: accent-blue, underline(it)) } else { it }
#set table(
  inset: (x: 5.5pt, y: 3.8pt),
  stroke: 0.5pt + border-gray,
  align: horizon,
  fill: (_, y) => if y == 0 { deep-blue } else if calc.odd(y) { soft-bg } else { white },
)
#show table: set par(justify: false, leading: 0.45em)
#show table: set text(size: 14pt, top-edge: "bounds", bottom-edge: "bounds")
#show table.cell.where(y: 0): set text(fill: white, weight: "bold")

#set figure(gap: 0.50em)
#show figure: set block(above: 0.58em, below: 0.62em, breakable: false)
#show figure.where(kind: table): set figure(supplement: [Bảng])
#show figure.where(kind: table): set figure.caption(position: top)
#show figure.where(kind: image): set figure(supplement: [Hình])
#show figure.caption: set text(size: 14pt, style: "italic", fill: rgb("#334155"))

// ============================================================================
// TRANG BÌA (COVER PAGE) — Đối chiếu quy định ẩn danh của cuộc thi trước khi nộp
// ============================================================================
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
    #v(1.4em)
    #text(size: 12pt, weight: "bold", fill: deep-blue)[CUỘC THI KHOA HỌC KỸ THUẬT]
    #v(0.25em)
    #text(size: 15pt, weight: "bold", fill: navy)[BÁO CÁO NGHIÊN CỨU ]

    #v(0.8fr)
    #text(size: 13.5pt, weight: "bold", fill: accent-blue)[LĨNH VỰC DỰ THI: KHOA HỌC TRÁI ĐẤT VÀ MÔI TRƯỜNG]

    #v(0.65fr)

    #text(size: 16pt, weight: "bold", fill: navy)[
      FVM 3D – BẢN ĐỒ SÔNG NGÒI,
      ĐỊA HÌNH 3D\
      VÀ HỆ THỐNG CẢNH BÁO LŨ LỤT
      TẠI KHÁNH HÒA
    ]

    #v(0.75em)
    #block(width: 84%)[
      #set par(justify: true, leading: 0.48em)
      #text(size: 14pt, fill: rgb("#1E293B"))[
        Nội dung cơ bản: Xây dựng bản đồ 3D trực tuyến tích hợp dữ liệu địa hình vệ tinh, mạng lưới sông hồ, lượng mưa thời gian thực và mô phỏng vùng trũng ngập lụt phục vụ học tập, tìm hiểu thiên tai tại tỉnh Khánh Hòa.
      ]
    ]

    #v(0.8fr)
    #block(width: 84%)[
      #align(left)[
        #set par(justify: false, leading: 0.55em)
        \
        *Người thực hiện:* Võ Nguyễn Hoàng Anh \
        *Người hướng dẫn:* Nguyễn Thị Hồng Gấm
      ]
    ]

    #v(0.9fr)
    #text(size: 13.5pt, weight: "bold", fill: navy)[KHÁNH HÒA, NĂM 2026]
    #v(0.5em)
  ]
]

#include "chapters/A_info.typ"
#pagebreak()
#align(center)[
  #text(size: 14pt, weight: "bold", fill: navy)[MỤC LỤC]
]
#v(0.25em)
#outline(title: none, depth: 2, indent: 1.4em)
#pagebreak()
#include "chapters/B_descriptions.typ"
#include "chapters/C_conclusion.typ"
#include "chapters/D_references.typ"
#include "chapters/E_appendix.typ"
