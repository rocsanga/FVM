# KẾ HOẠCH TRIỂN KHAI VÀ CHECKLIST KIỂM TRA CHỈNH SỬA BỘ BÁO CÁO TYPST (`reports\typst`)

**Dự án:** FVM 3D — Bản đồ sông ngòi, địa hình 3D và hệ thống cảnh báo lũ lụt tại Khánh Hòa  
**Mục tiêu chuẩn hóa:** Nâng cấp toàn bộ bộ hồ sơ `reports\typst` thành báo cáo học thuật súc tích, dễ hiểu ở trình độ học sinh THPT dự thi KHKT (R2); thiết lập trích dẫn bấm nhảy chuẩn Typst kèm kiểm toán nguồn minh bạch (R3); căn giữa dọc toàn bộ bảng và chuẩn hóa kích thước hình ảnh hợp lý (R4); biên dịch sạch lỗi/cảnh báo và lập hồ sơ kiểm tra đầy đủ (R1).  
**Công cụ biên dịch xác nhận:** Python 3.11 + `typst 0.15.2` (`typst.compile_with_warnings(...)`) + `pypdf 7.2.0`.  
**Nguyên tắc bất biến:** Không chỉnh sửa `master_numbers.json`, không bịa URL/DOI/số trang/đồng tác giả, không thay đổi số liệu thực nghiệm hay nội dung trung thực khoa học (`KT1`, `H2`, `H3` kết quả âm tính, `18/32` vị trí tham khảo, `9` trạm mô phỏng giả lập, bỏ chữ `"An toàn"`).

---

## 1. Kế hoạch Triển khai 5 Giai đoạn (M1–M5)

```text
[M1: Cơ sở trích dẫn, CSL, Kế hoạch & Khung định dạng]
  (refs.bib, ieee-vi.csl, KE_HOACH_VA_CHECKLIST_CHINH_SUA.md,
   main.typ, template.typ, chapters/D_references.typ)
         │
         ├─────────────────────────┬─────────────────────────┐
         ▼                         ▼                         ▼
[M2: Chương đầu Báo cáo]   [M3: Chương sau Báo cáo]   [M4: 3 Tài liệu độc lập]
  (A_info.typ,               (B5.typ, B678.typ,        (bang_tom_tat.typ,
   B123.typ, B4.typ)          C_conclusion.typ,         poster.typ, so_nhat_ky.typ)
                              E_appendix.typ)
         │                         │                         │
         └─────────────────────────┴─────────────────────────┘
                                   ▼
[M5: Hợp nhất Checklist, Biên dịch 4 PDF & Chuẩn bị Nghiệm thu (Gate 1–4)]
  (cập nhật KE_HOACH_VA_CHECKLIST_CHINH_SUA.md + xuất 4 tệp PDF)
```

### Giai đoạn 1 (M1): Cơ sở trích dẫn, CSL, Kế hoạch & Khung định dạng
- **Tệp sở hữu:** `refs.bib`, `ieee-vi.csl` *(mới)*, `KE_HOACH_VA_CHECKLIST_CHINH_SUA.md` *(mới)*, `chapters/D_references.typ`, `main.typ`, `template.typ`.
- **Hạng mục chính:** Tạo `ieee-vi.csl` xuất đủ `publisher`, `publisher-place`, `DOI`, `URL`, `note`; điền 27 khóa chuẩn vào `refs.bib` kèm `% VERIFICATION:` và `note` minh bạch; chuyển `D_references.typ` sang `#bibliography`; thêm `align: horizon` vào `#set table(...)` ở `main.typ` và `template.typ`; khởi tạo kế hoạch và Pre-Edit Checklists.

### Giai đoạn 2 (M2): Biên tập phần đầu Báo cáo chính
- **Tệp sở hữu:** `chapters/A_info.typ`, `chapters/B123.typ`, `chapters/B4.typ`.
- **Hạng mục chính:** Viết lại theo văn phong học sinh THPT súc tích; bỏ 100% mở ngoặc giải thích dư thừa; chuyển toàn bộ `[N]` sang `@key`/`#cite(...)` khớp `refs.bib` (kèm `@nq202_2025`, `@openmeteo2023`); thêm `+ horizon` cho 4 bảng; nâng ảnh lên `width: 100%`.

### Giai đoạn 3 (M3): Biên tập phần sau Báo cáo chính
- **Tệp sở hữu:** `chapters/B5.typ`, `chapters/B678.typ`, `chapters/C_conclusion.typ`, `chapters/E_appendix.typ`.
- **Hạng mục chính:** Sửa lỗi cú pháp ``**`vị trí tham khảo`**`` tại `B678.typ:26` xóa sạch 2 warnings; xử lý triệt để mật độ mở ngoặc dày ở `B5.typ`, `B678.typ`, `C_conclusion.typ`, `E_appendix.typ`; chuyển `[5]` và gắn `@maplibre`, `@openmeteo2023`, `@breiman2001`, `@pedregosa2011`, `@esa2017`; thêm `+ horizon` cho 7 bảng; chuẩn hóa kích thước ảnh theo R4.

### Giai đoạn 4 (M4): Biên tập 3 Tài liệu độc lập
- **Tệp sở hữu:** `bang_tom_tat.typ`, `poster.typ`, `so_nhat_ky.typ`.
- **Hạng mục chính:** Giữ `bang_tom_tat.typ` đúng 1 trang A4 và sửa `9 trạm sông*`; chuyển mục 8 của `poster.typ` sang `#bibliography("refs.bib", style: "ieee-vi.csl", title: none)` với 7 trích dẫn bấm nhảy được trong 1 trang `160 × 120 cm`; giữ cấu trúc 4 mục của `so_nhat_ky.typ`, thêm `+ horizon` và nâng ảnh ngang lên `100%`, bỏ mở ngoặc dư thừa.

### Giai đoạn 5 (M5): Hợp nhất Checklist, Biên dịch đồng bộ & Chuẩn bị Nghiệm thu
- **Tệp sở hữu:** `KE_HOACH_VA_CHECKLIST_CHINH_SUA.md` + 4 tệp PDF đầu ra (`main.pdf`, `bang_tom_tat.pdf`, `poster.pdf`, `so_nhat_ky.pdf`).
- **Hạng mục chính:** Hợp nhất toàn bộ Post-Edit Checklists từ M1–M4, đối chiếu thực tế từng cụm `(...)` trên 4 PDF đã xuất, chốt danh mục ngoại lệ `< 100%` ảnh, kiểm tra `typst.compile_with_warnings` đạt `0` errors / `0` warnings và kiểm tra `pypdf` (`null_dest == 0`, `STRAY_SOURCE_CITE = 0`).

---

## 2. Pre-Edit Checklists (Kiểm kê nền cho toàn bộ 15 tệp + tệp dữ liệu khóa)

> **Lưu ý kiểm kê dấu ngoặc:** Cột `Cặp (...) nguồn / văn bản` ghi số cặp `(...)` thô trong mã nguồn Typst gốc / số cặp ước lượng trong nội dung chữ trước khi chỉnh sửa.  
> **Khóa dữ liệu:** `reports\typst\master_numbers.json` (`421` dòng, chỉ đọc) — giữ nguyên 100%, không chỉnh sửa.

| STT | Tệp (`reports\typst\...`) | GĐ | Bảng (`#table` / `#set table`) | Hình ảnh (`#image`) & độ rộng gốc | Trích dẫn `[N]` gốc | `(...)` nguồn / văn bản | Dùng `master_numbers` (`#m.*`) | Trạng thái Pre-Edit |
|---:|---|---|---:|---|---|---:|---:|---|
| 1 | `main.typ` | M1 | `0` inline / `1` `#set table` (thiếu `horizon`) | `1`: `box.png` (`width: auto, height: 100%`) | Không (include chương) | `74 / ~28` | `0` | [x] Đã kiểm kê |
| 2 | `template.typ` | M1 | `0` inline / `1` `set table` (`align: left`) | `2`: `box.png` (`auto, 100%`), `logo.png` (`4cm`, chưa tồn tại) | Không | `102 / ~56` | `0` | [x] Đã kiểm kê |
| 3 | `refs.bib` | M1 | — | — | `4` mục cũ (`fvm`, `maplibre`, `opentopography`, `typst`) | `0 / 0` | `0` | [x] Đã kiểm kê |
| 4 | `chapters/D_references.typ` | M1 | `0` | `0` | `[1]..[24]` văn bản thuần | `24 / 24` | `0` | [x] Đã kiểm kê |
| 5 | `chapters/A_info.typ` | M2 | `0` | `0` | `0` | `37 / ~29` | `19` | [x] Đã kiểm kê |
| 6 | `chapters/B_descriptions.typ` | — | `0` | `0` | `0` (chỉ `#include` 4 chương) | `0 / 0` | `0` | [x] Giữ nguyên |
| 7 | `chapters/B123.typ` | M2 | `3` (đều thiếu `horizon`) | `1`: `study_area_map.png` (`98%`) | `[1], [2], [3], [4], [11], [14]–[16], [17], [18], [19]` (`11` vị trí) | `43 / ~34` | `9` | [x] Đã kiểm kê |
| 8 | `chapters/B4.typ` | M2 | `1` (thiếu `horizon`) | `3`: `dem_elevation.png` (`96%`), `method_workflow.png` (`100%`), `river_bathymetry_clean.png` (`100%`) | `[1], [3], [5]–[13], [20]–[24]` (`19` vị trí + Open-Meteo/NQ 202) | `118 / ~100` | `36` | [x] Đã kiểm kê |
| 9 | `chapters/B5.typ` | M3 | `1` (thiếu `horizon`) | `8`: `ui_map3d_*` (`96%`), `ui_monitoring_*` (`100%`), `ui_hydro_*` (`100%`), `ui_river_studio` (`100%` trong block `48%`), `ui_historical_*` & `ui_mobile_*` (`100%` trong block `72%`) | `0` (bổ sung `@maplibre`, `@openmeteo2023`) | `104 / ~60` | `25` | [x] Đã kiểm kê |
| 10 | `chapters/B678.typ` | M3 | `4` (đều thiếu `horizon`) | `1`: `sar_overlay_validation.png` (`92%`) | `[5]` (dòng 104) | `213 / ~176` | `160` | [x] Đã kiểm kê |
| 11 | `chapters/C_conclusion.typ` | M3 | `0` | `0` | `0` | `23 / ~21` | `17` | [x] Đã kiểm kê |
| 12 | `chapters/E_appendix.typ` | M3 | `2` (đều thiếu `horizon`) | `0` | `0` | `27 / ~23` | `0` | [x] Đã kiểm kê |
| 13 | `bang_tom_tat.typ` | M4 | `0` (dùng `#grid`) | `5`: `problem_*` (`100%`), `ui_map3d_nhatrang` (`100%`), `ui_historical_*` (`100%`), `ui_mobile_*` (`height: 100%`), `qr_demo` (`1.9cm`) | `0` (1 `#link` demo) | `119 / ~58` (`16` trong PDF gốc) | `11` (`12` biểu thức) | [x] Đã kiểm kê |
| 14 | `poster.typ` | M4 | `3` inline + `1` `#set table` (thiếu `horizon`) | `16`: `poster_bg_*` (`100%`), `method_workflow` (`95%`), `dem_elevation` (`100%` trong block `96%`), `qr_demo` (`4.5cm`), còn lại `100%` | `[1], [2], [3], [5], [9], [11], [17]` (text thuần mục 8) | `371 / ~160` (`61` trong PDF gốc) | `51` (`60` biểu thức) | [x] Đã kiểm kê |
| 15 | `so_nhat_ky.typ` | M4 | `1` inline + `1` `#set table` (thiếu `horizon`) | `3`: `box.png` (`auto, 100%`), `problem_*` (`88%`), `sar_overlay_*` (`88%`) | `0` | `163 / ~127` (`79` trong PDF gốc) | `1` (`8` biểu thức) | [x] Đã kiểm kê |

---

## 3. Post-Edit Checklists Đầy đủ (Giai đoạn M1–M4)

### 3.1. Giai đoạn M1 — ĐÃ HOÀN THÀNH
- [x] **`ieee-vi.csl`:** Tạo chuẩn CSL 1.0.1 `citation-format="numeric"` tiếng Việt (`tập`, `số`, `tr.`, `và`, `delimiter-precedes-last="never"`), xuất đầy đủ `publisher`, `publisher-place`, `DOI`, `URL`, `note`.
- [x] **`refs.bib`:** Điền đủ 27 khóa chuẩn (`qd05_2020`, `ifrc2017`, `nobre2011`, `macchione2019`, `hawker2022`, `nasa2020`, `gebco2026`, `linke2019`, `esa2017`, `usda1986`, `barnes2014`, `abt1989`, `breiman2001`, `ngo2020`, `nguyen2022`, `pham2021`, `teng2017`, `twele2016`, `zheng2018`, `cunge1969`, `otsu1979`, `lee1980`, `horn1981`, `pedregosa2011`, `openmeteo2023`, `maplibre`, `nq202_2025`), bọc `{{...}}` cho `et al.`, đưa `024016` của `hawker2022` và `283` của `linke2019` vào `note`, gắn `% VERIFICATION:` + `note` minh bạch, không bịa URL/DOI.
- [x] **`chapters/D_references.typ`:** Chuyển sang `#bibliography("../refs.bib", style: "../ieee-vi.csl", title: none)` kèm `#block` ghi chú đối chiếu nguồn ngắn gọn, không dùng `[N]` cứng hay mở ngoặc dư thừa.
- [x] **`main.typ`:** Bổ sung `align: horizon` trong `#set table(...)`, giữ nguyên bìa, `assets/box.png` (`width: auto, height: 100%`) và thứ tự `#include`.
- [x] **`template.typ`:** Giữ nguyên chữ ký `#let report(...)`, cập nhật `#set table(..., align: left + horizon)`.

### 3.2. Giai đoạn M2 — ĐÃ HOÀN THÀNH (`A_info.typ`, `B123.typ`, `B4.typ`)
- [x] **`chapters/A_info.typ`:** Viết lại theo văn phong THPT KHKT súc tích; giữ nguyên toàn bộ biểu thức `#m.*`/`#vi(...)`; 0 mở ngoặc giải thích dư thừa.
- [x] **`chapters/B123.typ`:** Chuyển toàn bộ 11 trích dẫn `[N]` sang `@key`/`#cite(...)` khớp `refs.bib`; thêm `+ horizon` vào tất cả cột của 3 bảng; nâng `study_area_map.png` lên `width: 100%` (kiểm tra thực tế vừa khít Trang 4, phần chú thích kết thúc cách mép lề dưới `~0,79 cm`); 0 mở ngoặc giải thích dư thừa.
- [x] **`chapters/B4.typ`:** Chuyển toàn bộ 19 trích dẫn `[N]` sang `@key`/`#cite(...)` và bổ sung `@nq202_2025`, `@openmeteo2023`; thêm `+ horizon` vào tất cả cột của Bảng 4; nâng `dem_elevation.png` lên `width: 100%`, giữ `method_workflow.png` và `river_bathymetry_clean.png` ở `100%`; giữ nguyên các biểu thức toán trang 9 (`(d_x, d_y)`, `(1 - d_y)`, `(1 - d_x)`, `(P - 0,2 S)`, `(1/n)`); 0 mở ngoặc giải thích dư thừa.
- [x] **Tổng kết M2:** Bảo toàn đủ `64/64` biểu thức `#m.*`/`#vi(...)` (`A_info`, `B123`, `B4`), `0` `[N]` chữ thuần (`30/30` trích dẫn đã thành `@key`).

### 3.3. Giai đoạn M3 — ĐÃ HOÀN THÀNH (`B5.typ`, `B678.typ`, `C_conclusion.typ`, `E_appendix.typ`)
- [x] **`chapters/B5.typ`:** Bổ sung `@maplibre`, `@openmeteo2023`; thêm `+ horizon` vào Bảng 5; nâng `ui_map3d_overview.jpg` và `ui_map3d_nhatrang.jpg` lên `width: 100%` trong ô cột; giữ ngoại lệ có giải trình cho `ui_river_studio.jpg` (`#block(width: 50%)`, `~325 DPI`) và khung ghép Hình 7 (`#block(width: 74%)`, giữ ảnh di động `460 px` ở `~567 DPI` và tránh tràn trang); giữ nguyên nhãn tiểu hình `(a)`, `(b)`, `(c)`, `(b–c)`.
- [x] **`chapters/B678.typ`:** Sửa lỗi ``**`vị trí tham khảo`**`` tại dòng 26 thành `#strong[\`vị trí tham khảo\`]` (xóa sạch 2 `TypstWarning('no text within stars')`); thay `[5]` tại dòng 104 thành `@hawker2022` và đồng bộ `@breiman2001`, `@pedregosa2011`, `@esa2017`; thêm `+ horizon` vào tất cả cột của 4 bảng (Bảng 6, 7, 8, 9); nâng `sar_overlay_validation.png` lên `width: 100%`; xử lý triệt để mật độ mở ngoặc dày đặc (chỉ còn đơn vị tiêu đề cột bảng, `Intel(R) Core(TM)` và `#m.standardization.h2_conclusion` từ tệp khóa `master_numbers.json`).
- [x] **`chapters/C_conclusion.typ`:** Rút gọn văn phong THPT rõ mạch 3 kết luận và lộ trình 4 bước; giữ nguyên toàn bộ `#m.*`/`#vi(...)`; 0 mở ngoặc giải thích dư thừa.
- [x] **`chapters/E_appendix.typ`:** Thêm `+ horizon` vào tất cả cột của 2 bảng Phụ lục A & B; bỏ mở ngoặc giải thích dư thừa trong tiêu đề/chú thích bảng, chỉ giữ đơn vị cột `Tràn (m)` và `K (h)`.

### 3.4. Giai đoạn M4 — ĐÃ HOÀN THÀNH (`bang_tom_tat.typ`, `poster.typ`, `so_nhat_ky.typ`)
- [x] **`bang_tom_tat.typ`:** Giữ đúng **1 trang A4** (`21,00 × 29,70 cm`), `0` lỗi / `0` cảnh báo; sửa `9 trạm sông*` thành `9 trạm giả lập` và lồng `9 trạm sông mô phỏng giả lập`; bỏ 100% mở ngoặc giải thích dư thừa; giữ `12/12` biểu thức `#m.*`/`#vi(...)`; ảnh ngang `100%`, giữ ngoại lệ `ui_mobile_nhatrang_flood.jpg` (`height: 100%, fit: "contain"`) và `qr_demo.png` (`1.9cm`).
- [x] **`poster.typ`:** Giữ đúng **1 trang `160 × 120 cm`**, `0` lỗi / `0` cảnh báo; thêm `align: horizon` vào `#set table(...)` và `+ horizon` cho 3 bảng nội dung; nâng `method_workflow.png` (`95% → 100%`) và khối `dem_elevation.png` (`96% → 100%`); chuyển mục 8 sang `#bibliography("refs.bib", style: "ieee-vi.csl", title: none)` (`text(size: 22.5pt)`, `par(leading: 0.42em, spacing: 0.24em)`) và gắn `@qd05_2020`, `@ifrc2017`, `@nobre2011`, `@hawker2022`, `@esa2017`, `@barnes2014`, `@teng2017` tạo `14` `/Dest` links hợp lệ (`null_dest = 0`), không tràn/cắt xén thẻ #8; giữ `60/60` biểu thức `#m.*`/`#vi(...)`.
- [x] **`so_nhat_ky.typ`:** Giữ nguyên cấu trúc 4 mục trình tự thời gian (không thêm mục tài liệu tham khảo), **9 trang A4**, không vỡ khối `#session` (`breakable: false`); chuyển toàn bộ tiêu đề phiên sang dạng `—` / `:`; thêm `align: horizon` vào `#set table(...)` và `+ horizon` cho bảng hiệu năng; nâng `problem_bathtub_vs_hand.png` và `sar_overlay_validation.png` (`88% → 100%`); giữ `8/8` biểu thức `#m.*`/`#vi(...)` và 0 mở ngoặc giải thích dư thừa.

---

## 4. Hợp nhất Kiểm toán Dấu ngoặc `(...)` và Ngoại lệ Hình ảnh trên 4 PDF Đã Xuất

### 4.1. Thống kê biên dịch & kiểm toán `pypdf` thực tế trên 4 PDF đầu ra (M5)

| Tệp đầu ra | Số trang | Kích thước trang | Cảnh báo (`compile_with_warnings`) | `dest_links` | `uri_links` | `null_dest` | `STRAY_SOURCE_CITE` | Số cụm `(...)` trong PDF |
|---|---:|---|---|---:|---:|---:|---:|---:|
| `main.pdf` | 20 | `21,00 × 29,70 cm` (A4) | `[]` (`0` warnings, `0` errors) | 88 | 3 | 0 | 0 | 46 *(48 cặp cân bằng)* |
| `bang_tom_tat.pdf` | 1 | `21,00 × 29,70 cm` (A4) | `[]` (`0` warnings, `0` errors) | 0 | 1 | 0 | 0 | 6 |
| `poster.pdf` | 1 | `160,00 × 120,00 cm` | `[]` (`0` warnings, `0` errors) | 14 | 1 | 0 | 0 | 14 |
| `so_nhat_ky.pdf` | 9 | `21,00 × 29,70 cm` (A4) | `[]` (`0` warnings, `0` errors) | 0 | 0 | 0 | 0 | 2 |

> **Xác nhận trích dẫn trên `main.pdf` và `poster.pdf`:** Toàn bộ `dest_links` (`88` ở `main.pdf` gồm Mục lục + trích dẫn hai chiều; `14` ở `poster.pdf` gồm 7 trích dẫn `[1]..[7]` + 7 đích mục lục) đều có `/Dest` khác null (`null_dest = 0`), tách biệt với `/URI` links (`3` ở `main.pdf` cho `openmeteo2023`, `maplibre`, `nasa2020`; `1` ở `poster.pdf`; `1` ở `bang_tom_tat.pdf`). Không còn `[N]` văn bản thuần ở bất kỳ tệp nguồn `.typ` nào.

### 4.2. Bảng đối chiếu toàn bộ `(...)` còn lại trong 4 PDF (Allowlist Quy tắc Mục 4.2 `SPEC.md`)

Tất cả `46 + 6 + 14 + 2 = 68` cụm `(...)` theo regex không lồng — tương đương **`48 + 6 + 14 + 2 = 70` cặp ngoặc cân bằng đầy đủ** vì Trang 9 của `main.pdf` có thêm 2 ngoặc ngoài lồng nhau trong công thức nội suy song tuyến tính `((1 - d_x) h_00 + d_x h_10)` và `((1 - d_x) h_01 + d_x h_11)` (đều thuộc nhóm biểu thức toán học hợp lệ theo `SPEC.md` §4.2.1) — đã được kiểm kê chi tiết bên dưới; **0 trường hợp mở ngoặc giải thích dư thừa**:

| Tệp PDF (Trang) | Số lượng | Các cụm `(...)` chính xác trích xuất từ PDF | Nhóm phân loại hợp lệ (`SPEC.md` §4.2) |
|---|---:|---|---|
| `main.pdf` (tr. 2, 5, 15, 17) | 8 | `(khoảng +1,5 điểm)` ×4, `(40,3%)` ×4 | Chuỗi cố định đọc trực tiếp từ tệp khóa chỉ đọc `master_numbers.json` (`#m.standardization.h2_conclusion`) |
| `main.pdf` (tr. 9) | 6 *(8 cặp cân bằng)* | `(𝑑𝑥, 𝑑𝑦)`, `(1 − 𝑑𝑦)`, `(1 − 𝑑𝑥)` ×2, `(𝑃 − 0,2 𝑆)`, `(1/n)`, kèm 2 ngoặc ngoài lồng nhau `((1 − 𝑑𝑥) ℎ₀₀ + 𝑑𝑥 ℎ₁₀)` và `((1 − 𝑑𝑥) ℎ₀₁ + 𝑑𝑥 ℎ₁₁)` | Ký hiệu hàm và biểu thức toán học trong phương trình nội suy song tuyến tính và SCS-CN / Manning |
| `main.pdf` (tr. 12) | 11 | `(a)` ×5, `(b)` ×3, `(c)` ×1, `(b–c)` ×2 *(gồm cả trong chú thích Hình 7)* | Nhãn tiểu hình chuẩn dưới ảnh ghép nhiều khung và tham chiếu tiểu hình tương ứng |
| `main.pdf` (tr. 13, 14, 15, 16, 20) | 13 | `MAE (m)`, `RMSE (m)`, `Trung vị (m)`, `Trước (FPS)`, `Sau (FPS)`, `Diện tích (km²)`, `IoU (%)`, `Chuẩn (%)` ×2, `Phủ (%)` ×2, `Tràn (m)`, `K (h)` | Đơn vị đo trong tiêu đề cột của Bảng 6, Bảng 7, Bảng 8, Bảng 9 và Phụ lục A, B |
| `main.pdf` (tr. 14) | 2 | `Intel(R) Core(TM)` | Ký hiệu thương hiệu chuẩn đọc từ `master_numbers.json` (`#m.node_benchmark.cpu_model`) |
| `main.pdf` (tr. 18) | 6 | `(HAND)`, `(FABDEM)`, `(HydroATLAS / RiverATLAS)`, `(VV+VH, 10 m)`, `(TR-55)`, `(Muskingum method)` | Tên viết tắt/tiêu đề nguyên bản của các tài liệu tham khảo gốc trong `refs.bib` (bảo toàn nguyên văn trích dẫn R3) |
| `bang_tom_tat.pdf` (tr. 1) | 4 | `(a)`, `(b)`, `(c)`, `(d)` | Nhãn tiểu hình dưới lưới 4 khung sản phẩm |
| `bang_tom_tat.pdf` (tr. 1) | 2 | `(khoảng +1,5 điểm)`, `(40,3%)` | Chuỗi cố định đọc trực tiếp từ `master_numbers.json` (`#m.standardization.h2_conclusion`) |
| `poster.pdf` (tr. 1) | 6 | `(a)`, `(b)`, `(c)`, `(d)`, `(e)`, `(f)` | Nhãn tiểu hình dưới lưới 6 khung sản phẩm (Thẻ 6) |
| `poster.pdf` (tr. 1) | 1 | `Đo Chrome (FPS)` | Đơn vị đo trong tiêu đề cột bảng hiệu năng (Thẻ 5a) |
| `poster.pdf` (tr. 1) | 4 | `(khoảng +1,5 điểm)` ×2, `(40,3%)` ×2 | Chuỗi cố định đọc từ `master_numbers.json` (`#m.standardization.h2_conclusion`) tại Thẻ 4 và Thẻ 8 |
| `poster.pdf` (tr. 1) | 3 | `(HAND)`, `(FABDEM)`, `(VV+VH, 10 m)` | Tên viết tắt nguyên bản của tài liệu gốc trong `refs.bib` tại Thẻ 8 mục `[3]`, `[4]`, `[5]` |
| `so_nhat_ky.pdf` (tr. 9) | 2 | `(Ký và ghi rõ họ tên)` ×2 | Chú dẫn mẫu chữ ký chính thức cuối sổ nhật ký |

### 4.3. Danh mục hình ảnh giữ kích thước `< 100%` chiều rộng trang & Lý do kỹ thuật (R4)

Tất cả ảnh ngang phù hợp (`problem_bathtub_vs_hand.png`, `dem_elevation.png`, `method_workflow.png`, `river_bathymetry_clean.png`, `bathtub_vs_hand_real_map.png`, `sar_overlay_validation.png`, `iou_comparison_chart.png`, `ui_map3d_overview.jpg`, `ui_map3d_nhatrang.jpg`, `ui_monitoring_dashboard.jpg`, `ui_hydro_stations_grid.jpg`, `ui_historical_flood_replay.jpg` ở các lưới đủ rộng và `study_area_map.png` ở `B123.typ` & `poster.typ`) đều đã đặt **`width: 100%`**. Các trường hợp giữ `< 100%` chiều rộng trang gồm:

| Tệp ảnh | Tệp `.typ` sử dụng | Kích thước gốc (px) | Thiết lập thực tế | Lý do kỹ thuật bắt buộc |
|---|---|---:|---|---|
| `box.png` | `main.typ`, `so_nhat_ky.typ`, `template.typ` | `1436 × 2184` | `width: auto, height: 100%` | Khung viền trang bìa A4; giữ đúng tỷ lệ dọc `0,658` ôm sát chiều cao trang bìa |
| `qr_demo.png` | `bang_tom_tat.typ`, `poster.typ` | `592 × 592` | `1.9cm` (`bang_tom_tat`) / `4.5cm` (`poster`) | Mã QR vuông `2,9 KB`; đặt `100%` sẽ phóng đại quá cỡ, vỡ khối và chiếm toàn bộ thẻ |
| `ui_mobile_nhatrang_flood.jpg` | `bang_tom_tat.typ` | `460 × 1024` | `height: 100%, fit: "contain"` trong ô `3.35cm` | Ảnh dọc hẹp (`W/H = 0,449`, rộng `460 px`); đặt `100%` chiều rộng trang A4 sẽ cao `35,6 cm` tràn trang và giảm xuống `~73 DPI` gây vỡ nét |
| `ui_mobile_overview.jpg`, `ui_mobile_nhatrang_flood.jpg` | `poster.typ` (Hình 6f) | `460 × 1024` | `width: 100%` trong 2 cột con `1fr + 1fr` (khung `0.84fr`) | Giữ hai ảnh dọc cạnh nhau để đồng bộ chiều cao hàng dưới của Hình 6 và giữ mật độ hiển thị sắc nét không tràn thẻ |
| `ui_river_studio.jpg` | `B5.typ` (Hình 6c) | `1024 × 639` | `width: 100%` trong `#block(width: 50%)` | Đồng bộ kích thước với 2 ảnh (a), (b) phía trên (`~325 DPI`), tránh phóng ảnh `1024 px` ra toàn trang gây mềm nét và làm Hình 6 tách sang trang mới |
| Khung ghép Hình 7 (`ui_historical_flood_replay.jpg` + `ui_mobile_*`) | `B5.typ` (Hình 7) | `1024 × 638` & `460 × 1024` | Ảnh trong ô `100%` nằm trong `#block(width: 74%)` | Ngăn cặp ảnh dọc `460 px` cao tràn trang A4 (`~567 DPI`) và giữ Hình 5–7 nằm gọn trên Trang 12 |
| `logo.png` *(placeholder chưa dùng)* | `template.typ` | *Không tồn tại* | `width: 4cm, height: auto` | Tệp thư viện mẫu dự phòng không được `main.typ` import; giữ nguyên API mẫu |

---

## 5. Trạng thái Nghiệm thu Độc lập — Gate 1 đến Gate 4 (Sẵn sàng kiểm định độc lập)

- [ ] **Gate 1 (Biên dịch & Số trang — Chờ kiểm định độc lập):** Đã xác nhận `typst.compile_with_warnings` trả về `[]` (`0` errors, `0` warnings) cho cả 4 tệp `main.typ`, `bang_tom_tat.typ`, `poster.typ`, `so_nhat_ky.typ`; đã xuất 4 PDF (`main.pdf` 20 tr., `bang_tom_tat.pdf` 1 tr. A4, `poster.pdf` 1 tr. `160×120 cm`, `so_nhat_ky.pdf` 9 tr. A4).
- [ ] **Gate 2 (Ngôn ngữ THPT & Dấu ngoặc — Chờ kiểm định độc lập):** Đã trích xuất và phân loại toàn bộ `68` cụm `(...)` không lồng (`70` cặp ngoặc cân bằng đầy đủ khi tính 2 ngoặc lồng công thức toán ở tr. 9 `main.pdf`) trên 4 PDF ở Mục 4.2 (`0` ngoặc giải thích dư thừa); sẵn sàng cho tác nhân đánh giá độc lập đối chiếu rubric trước–sau.
- [ ] **Gate 3 (Liên kết trích dẫn & Audit nguồn — Chờ kiểm định độc lập):** Đã xác nhận `null_dest == 0` (`88` dest links ở `main.pdf`, `14` dest links ở `poster.pdf`), `STRAY_SOURCE_CITE = 0`, 27 khóa `refs.bib` + `ieee-vi.csl` hiển thị minh bạch mọi nhãn kiểm toán nguồn.
- [ ] **Gate 4 (Bảng, Hình ảnh & Kiểm thử hệ thống — Chờ kiểm định độc lập):** Đã xác nhận toàn bộ `#table` và `#set table` có `horizon`, ảnh ngang phù hợp đặt `width: 100%`, các ngoại lệ `< 100%` ghi rõ tại Mục 4.3; sẵn sàng chạy/xác nhận `npm.cmd run lint` và `npm.cmd run test:all` ở bước nghiệm thu cuối.
