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
        #set text(size: 10pt, style: "italic", fill: luma(110))
        Báo cáo nghiên cứu KHKT — Dự án FVM 3D (Khánh Hòa)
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
        #set text(size: 11pt, fill: luma(80))
        #counter(page).display()
      ]
    }
  },
)

#set text(font: ("Times New Roman", "Libertinus Serif"), size: 14pt, lang: "vi", fill: rgb("#111827"))
#set par(justify: true, leading: 0.46em, spacing: 0.44em)
#set list(spacing: 0.28em, body-indent: 0.42em, marker: [•])
#set enum(spacing: 0.28em, body-indent: 0.42em)

#set heading(numbering: "1.1.")
#show heading.where(level: 1): it => {
  block(above: 0.72em, below: 0.35em, sticky: true)[
    #set text(size: 14pt, weight: "bold", fill: navy)
    #it
    #v(-0.45em)
    #line(length: 100%, stroke: 0.8pt + deep-blue)
  ]
}
#show heading.where(level: 2): it => {
  block(above: 0.56em, below: 0.26em, sticky: true)[
    #set text(size: 14pt, weight: "bold", fill: deep-blue)
    #it
  ]
}
#show heading.where(level: 3): it => {
  block(above: 0.4em, below: 0.2em, sticky: true)[
    #set text(size: 14pt, weight: "bold", style: "italic", fill: rgb("#1E293B"))
    #it
  ]
}

#show raw: set text(size: 11.5pt)
#set table(
  inset: (x: 3.5pt, y: 2.2pt),
  stroke: 0.5pt + border-gray,
  fill: (_, y) => if y == 0 { deep-blue } else if calc.odd(y) { soft-bg } else { white },
)
#show table: set par(justify: false, leading: 0.42em)
#show table: set text(size: 14pt)
#show table.cell.where(y: 0): set text(fill: white, weight: "bold")

#set figure(gap: 0.35em)
#show figure: set block(above: 0.36em, below: 0.36em, breakable: false)
#show figure.where(kind: table): set figure(supplement: [Bảng])
#show figure.where(kind: table): set figure.caption(position: top)
#show figure.where(kind: image): set figure(supplement: [Hình])
#show figure.caption: set text(size: 14pt, style: "italic", fill: rgb("#334155"))

// ============================================================================
// TRANG BÌA (COVER PAGE)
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
    #v(1.6em)
    #text(size: 12pt, weight: "bold", fill: deep-blue)[CUỘC THI KHOA HỌC KỸ THUẬT ]
    #v(0.25em)
    #text(size: 15pt, weight: "bold", fill: navy)[BÁO CÁO KẾT QUẢ NGHIÊN CỨU]

    #v(0.9fr)
    #text(size: 13.5pt, weight: "bold", fill: accent-blue)[LĨNH VỰC DỰ THI: KHOA HỌC TRÁI ĐẤT VÀ MÔI TRƯỜNG]

    #v(0.7fr)
    #block(
      width: 94%,
      fill: tint-bg,
      stroke: 1pt + deep-blue,
      radius: 6pt,
      inset: (x: 12pt, y: 12pt),
    )[
      #text(size: 16pt, weight: "bold", fill: navy)[
        FVM 3D - BẢN ĐỒ SÔNG NGÒI,
        ĐỊA HÌNH 3D\
        VÀ HỆ THỐNG CẢNH BÁO LŨ LỤT
        TẠI KHÁNH HÒA
      ]
    ]

    #v(0.6em)
    #text(size: 13.5pt, style: "italic", fill: rgb("#334155"))[

    ]

    #v(1fr)
    #block(width: 82%)[
      #align(left)[
        *Người thực hiện:* Võ Nguyễn Hoàng Anh \
        *Người hướng dẫn:* Nguyễn Thị Hồng Gấm
      ]
    ]

    #v(0.8fr)
    #block(width: 90%)[
      #set par(justify: true, leading: 0.45em)
      #set text(size: 13pt)

    ]

    #v(1fr)
    #text(size: 14pt, weight: "bold", fill: navy)[]
    #v(0.6em)
  ]
]

#include "chapters/A_info.typ"
#pagebreak()
#align(center)[
  #text(size: 14.5pt, weight: "bold", fill: navy)[MỤC LỤC]
]
#v(0.3em)
#outline(title: none, depth: 2, indent: 1.4em)
#pagebreak()
#include "chapters/B_descriptions.typ"
#include "chapters/C_conclusion.typ"
#include "chapters/D_references.typ"
