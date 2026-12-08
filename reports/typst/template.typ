// template.typ — Mẫu báo cáo học thuật tiếng Việt
// Tương thích Typst 0.14+

#let report(
  title: "Tên báo cáo",
  subtitle: none,
  type: "BÁO CÁO MÔN HỌC",
  school: "Trường Đại học Kỹ thuật",
  faculty: "Khoa Công nghệ Thông tin",
  course: "Biên soạn và Xuất bản Số",
  location: "TP. Hồ Chí Minh",
  header: none,
  firstpage_header: none,
  authors: (),
  advisor: none,
  abstract: [],
  keywords: (),
  margin: (top: 2cm, bottom: 2cm, outside: 2cm, inside: 2.5cm),
  body,
) = {

  // 1. Tạo một biến lưu định dạng trang (mặc định là none = không in)
  let page-fmt = state("page-fmt", none)

  // 2. Thiết lập trang ──────────────────────────────────────────────────
  set page(
    paper: "a4",
    margin: margin,
    header: context {
      let fmt = page-fmt.get()
      let pg = counter(page).get().first()
      // Thêm điều kiện: chỉ vẽ header khi fmt != none
      if fmt != none and pg > 0 {
        align(center)[
          #set text(size: 11pt, fill: luma(120))
          #smallcaps(header) 
          #line(length: 100%, stroke: 0.4pt + luma(180))
        ]
      }
    },
    footer: context {
      let fmt = page-fmt.get()
      let pg = counter(page).get().first()
      
      // Thêm điều kiện: chỉ vẽ footer khi fmt != none
      if fmt != none and pg > 0 {
        align(center)[
          #line(length: 100%, stroke: 0.4pt + luma(180))
          #set text(size: 8pt, fill: luma(160))
          
          // Dùng biến fmt thay cho "1" cứng
          Trang #counter(page).display(fmt) 
        ]
      }
    },
  )

  // ── Thiết lập văn bản ────────────────────────────────────────────────
  set text(
    font: ("Times New Roman", "Libertinus Serif"),
    size: 14pt,
    lang: "vi",
  )

  set par(
    justify: true,
    leading: 0.85em,
    spacing: 1.4em,
    first-line-indent: (amount: 1.5em, all: true),
  )


  // ── Heading styles ────────────────────────────────────────────────────
  set heading(numbering: (..nums) => {
    let numbers = nums.pos()
    if numbers.len() == 1 {
      numbering("A.", numbers.at(0))
    } else if numbers.len() == 2 {
      numbering("1.", numbers.at(1))
    } else if numbers.len() == 3 {
      numbering("a.", numbers.at(2))
    } else {
      // numbering("i.", numbers.at(3))
    }
  })

  show heading.where(level: 1): it => {
    v(1em)
    block(
      width: 100%,
      above: 0pt,
      below: 1em,
    )[
      #set text(size: 14pt, weight: "bold", fill: rgb("#1a1a2e"))
      #it
    ]
  }

  show heading.where(level: 2): it => {
    block(above: 1em, below: 1em)[
      #set text(size: 14pt, weight: "bold")
      #it
    ]
  }

  show heading.where(level: 3): it => {
    block(above: 1em, below: 1em)[
      #set text(size: 14pt, weight: "bold", style: "italic")
      #it
    ]
  }

  // ── Hình và bảng ─────────────────────────────────────────────────────
  set figure(supplement: auto)
  set figure.caption(separator: [. ]) // Dấu phân cách chung

  // --- Thiết lập cho BẢNG ---
  show figure.where(kind: table): set figure(supplement: [Bảng])
  show figure.where(kind: table): set figure.caption(position: top) // Cấp riêng cho bảng

  // --- Thiết lập cho HÌNH ẢNH ---
  show figure.where(kind: image): set figure(supplement: [Hình])
  show figure.where(kind: image): set figure.caption(position: bottom) // Cấp riêng cho hình

  // Thiết lập khoảng cách trên/dưới cho tất cả figure
  show figure: it => {
    block(above: 1.5em, below: 1.5em, it)
  }

  // ── Code blocks với nền ───────────────────────────────────────────────
  show raw.where(block: true): it => {
    block(
      width: 100%,
      fill: rgb("#f6f8fa"),
      stroke: (left: 3pt + rgb("#4a6fa5"), rest: 0.5pt + luma(210)),
      radius: (left: 0pt, right: 4pt),
      inset: (x: 12pt, y: 10pt),
    )[
      #set text(size: 10pt, font: ("Consolas", "Courier New", "DejaVu Sans Mono"))
      #it
    ]
  }

  show raw.where(block: false): it => {
    box(
      fill: rgb("#f0f4ff"),
      stroke: 0.5pt + luma(210),
      radius: 2pt,
      inset: (x: 4pt, y: 2pt),
    )[
      #set text(size: 10.5pt, font: ("Consolas", "Courier New", "DejaVu Sans Mono"))
      #it
    ]
  }

  // ── Bảng ─────────────────────────────────────────────────────────────
  set table(
    stroke: 0.5pt + luma(200),
    inset: (x: 10pt, y: 6pt),
    align: left + horizon,
  )

  // ── Trích dẫn khối ────────────────────────────────────────────────────
  show quote.where(block: true): it => {
    pad(left: 1.5em, right: 0.5em)[
      #set text(style: "italic", fill: luma(60))
      #it.body
      #if it.attribution != none [
        #linebreak()
        #align(right)[#set text(size: 10pt); — #it.attribution]
      ]
    ]
  }

  // ══════════════════════════════════════════════════════════════════════
  //  TRANG BÌA
  // ══════════════════════════════════════════════════════════════════════
  set page(numbering: none)
  page(
    paper: "a4",
    margin: margin,
    background: pad(top: 1.3cm, bottom: 1.3cm, left: 2cm, right: 1cm, 
                    image("assets/box.png", width: auto, height: 100%, )
    ),
  )[
    #align(center)[
      #block(above: 0pt, below: 0.4em)[
        #set text(size: 14pt, weight: "bold")
        #upper(firstpage_header)
      ]
      #block(above: 0pt, below: 1.5em)[
        #set text(size: 14pt)
        #faculty
      ]

      #v(1fr)

      #image("assets/logo.png", width: 4cm, height: auto)
      #v(1fr)

      #block[
        #set text(size: 11pt, fill: luma(80))
        #type
      ]
      #v(0.5em)

      #block(width: 90%)[
        #set text(size: 20pt, weight: "bold", fill: rgb("#1a1a2e"))
        #set par(justify: false, leading: 1.2em)
        #align(center)[#upper(title)]
      ]

      #if subtitle != none [
        #v(0.4em)
        #block[
          #set text(size: 16pt, style: "italic", fill: luma(60))
          #subtitle
        ]
      ]

      #v(1fr)

      #block[
        #set text(size: 14pt)
        #align(left)[
          #par(first-line-indent: 0em)[*Tác giả:* #authors.join([, ])]
          #par(first-line-indent: 0em)[*Người hướng dẫn:* #advisor]
          #par(first-line-indent: 0em)[*Trường:* #school]
        ]
      ]

      #v(2fr)

      #block[
        #set text(size: 14pt, fill: luma(80))
        #location, tháng #datetime.today().display("[month]") năm #datetime.today().display("[year]")
      ]
    ]
  ]

  // Các trang sau không có ảnh nền
  set page(background: none)
  pagebreak()

  // ══════════════════════════════════════════════════════════════════════
  //  TÓM TẮT
  // ══════════════════════════════════════════════════════════════════════
  if abstract != [] {
    pagebreak()
    heading(level: 1, numbering: none)[Tóm tắt]
    abstract
    if keywords.len() > 0 {
      v(0.8em)
      par(first-line-indent: 0em)[
        #text(weight: "bold")[Từ khóa: ]
        #keywords.join([, ])
      ]
    }
  }

  // ══════════════════════════════════════════════════════════════════════
  //  MỤC LỤC
  // ══════════════════════════════════════════════════════════════════════
  pagebreak()
  align(center)[
  #heading(level: 1, numbering: none, outlined: false)[MỤC LỤC]
  ]
  outline(
    title: none,
    indent: 2em,
    depth: 3,
  )

  // ══════════════════════════════════════════════════════════════════════
  //  NỘI DUNG CHÍNH
  // ══════════════════════════════════════════════════════════════════════
  pagebreak()
  page-fmt.update("1")  // <--- Đổi sang số La Mã, tự động hiện footer
  counter(page).update(1)
  body
}
