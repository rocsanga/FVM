"""
scripts/build_ho_so_toan_dien_bw.py
Tao ban Ho so Toan dien Du an FVM 3D thu gon, toi uu in an trang den (100% B&W),
dong bo day du so lieu kiem thu, kiem dinh mo rong & 8 noi dung giai trinh khoa hoc (08/12/2026).
"""

import os
import subprocess
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPORTS_DIR = os.path.join(ROOT_DIR, "reports")
HTML_OUT = os.path.join(REPORTS_DIR, "ho_so_toan_dien_in_trang_den.html")
PDF_OUT = os.path.join(REPORTS_DIR, "HO_SO_TOAN_DIEN_DU_AN_FVM_3D.pdf")

CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
]

HTML_CONTENT = r"""<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<title>Hồ sơ Toàn diện Dự án FVM 3D — Bản In Trắng Đen Thu Gọn</title>
<style>
  @page {
    size: A4 portrait;
    margin: 12mm 13mm 13mm 18mm;
    @top-left {
      content: "HỒ SƠ TOÀN DIỆN DỰ ÁN FVM 3D — TỈNH KHÁNH HÒA MỚI (BẢN IN TRẮNG ĐEN)";
      font-family: "Times New Roman", serif;
      font-size: 8.4pt;
      color: #000;
    }
    @bottom-center {
      content: "Trang " counter(page) " / " counter(pages);
      font-family: "Times New Roman", serif;
      font-size: 9pt;
      color: #000;
    }
  }
  @page :first {
    @top-left { content: none; }
  }

  * {
    box-sizing: border-box;
    color: #000 !important;
    background: transparent !important;
    box-shadow: none !important;
    text-shadow: none !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  body {
    font-family: "Times New Roman", Times, serif;
    font-size: 9.6pt;
    line-height: 1.29;
    margin: 0;
    padding: 0;
    color: #000;
    background: #fff !important;
  }

  .doc-header {
    border-top: 2.2pt solid #000;
    border-bottom: 1.2pt solid #000;
    padding: 7pt 0 6pt 0;
    margin-bottom: 7pt;
    text-align: center;
  }
  .doc-kicker {
    font-size: 8.8pt;
    font-weight: bold;
    letter-spacing: 0.5pt;
    text-transform: uppercase;
    margin-bottom: 2.5pt;
  }
  .doc-title {
    font-size: 14.5pt;
    font-weight: bold;
    line-height: 1.2;
    margin: 0 0 3.5pt 0;
    text-transform: uppercase;
  }
  .doc-subtitle {
    font-size: 9.8pt;
    font-style: italic;
    margin: 0 0 4.5pt 0;
  }
  .meta-line {
    font-size: 9.3pt;
    display: flex;
    justify-content: space-between;
    border-top: 0.5pt solid #000;
    padding-top: 3.5pt;
    margin-top: 3.5pt;
    text-align: left;
  }

  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 6pt;
    margin: 6pt 0 8pt 0;
  }
  .kpi-box {
    border: 0.8pt solid #000;
    padding: 4.5pt 5.5pt;
    text-align: center;
  }
  .kpi-val {
    font-size: 11pt;
    font-weight: bold;
    display: block;
    margin-bottom: 1.5pt;
  }
  .kpi-lbl {
    font-size: 8.2pt;
    line-height: 1.2;
    display: block;
  }

  h1 {
    font-size: 10.8pt;
    font-weight: bold;
    text-transform: uppercase;
    border-bottom: 1pt solid #000;
    padding-bottom: 1.5pt;
    margin: 8.5pt 0 4pt 0;
    page-break-after: avoid;
    break-after: avoid;
  }
  h2 {
    font-size: 9.9pt;
    font-weight: bold;
    margin: 5.5pt 0 2.5pt 0;
    page-break-after: avoid;
    break-after: avoid;
  }
  p {
    margin: 0 0 3.5pt 0;
    text-align: justify;
  }
  ul, ol {
    margin: 1.5pt 0 4pt 0;
    padding-left: 15pt;
  }
  li {
    margin-bottom: 1.8pt;
    text-align: justify;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  code {
    font-family: Consolas, "Courier New", monospace;
    font-size: 8.5pt;
    background: #f2f2f2 !important;
    padding: 0 2pt;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    margin: 4.5pt 0 6.5pt 0;
    font-size: 8.8pt;
    line-height: 1.26;
  }
  th, td {
    border: 0.6pt solid #000;
    padding: 3pt 4pt;
    vertical-align: top;
    text-align: left;
  }
  th {
    font-weight: bold;
    background: #efefef !important;
    text-align: center;
  }
  tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .num { text-align: right; white-space: nowrap; }
  .ctr { text-align: center; }

  .callout {
    border: 0.8pt solid #000;
    border-left: 3pt solid #000;
    padding: 4.5pt 7pt;
    margin: 5.5pt 0;
    font-size: 9.5pt;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .callout-strong {
    border: 1.2pt solid #000;
    border-left: 4pt solid #000;
    background: #f5f5f5 !important;
    padding: 5.5pt 8pt;
    margin: 6pt 0;
    font-size: 9.5pt;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .formula {
    border: 0.5pt dashed #000;
    padding: 3.5pt 7pt;
    margin: 3.5pt 0 4.5pt 0;
    font-family: "Times New Roman", serif;
    font-size: 9.6pt;
    text-align: center;
    break-inside: avoid;
  }

  .two-col {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8pt;
    margin: 4pt 0 6pt 0;
  }
  .box {
    border: 0.6pt solid #000;
    padding: 4.5pt 6pt;
    break-inside: avoid;
  }
  .box-title {
    font-weight: bold;
    font-size: 9.6pt;
    border-bottom: 0.5pt solid #000;
    padding-bottom: 2pt;
    margin-bottom: 3pt;
  }

  .diagram-wrap {
    border: 0.6pt solid #000;
    padding: 4.5pt;
    margin: 4.5pt 0 6.5pt 0;
    text-align: center;
    break-inside: avoid;
  }
  .caption {
    font-size: 8.6pt;
    font-style: italic;
    margin-top: 2.5pt;
    text-align: center;
  }

  .compact-table td, .compact-table th {
    padding: 2pt 3.4pt;
    font-size: 8.2pt;
  }
  .small-note {
    font-size: 8.6pt;
    font-style: italic;
  }
</style>
</head>
<body>

<div class="doc-header">
  <div class="doc-kicker">Hồ sơ Kỹ thuật &amp; Khoa học Toàn diện (Bản In Trắng Đen) • Cuộc thi KHKT 2026</div>
  <div class="doc-title">Hệ thống Bản đồ 3D Thủy văn, Địa hình, GeoAI &amp; Mô phỏng Ngập lụt FVM 3D</div>
  <div class="doc-subtitle">Khu vực liên lưu vực Khánh Hòa – Ninh Thuận (Tỉnh Khánh Hòa mới theo NQ 202/2025/QH15 &amp; 1667/NQ-UBTVQH15)</div>
  <div class="meta-line">
    <span><b>Tác giả:</b> Võ Nguyễn Hoàng Anh</span>
    <span><b>GVHD:</b> Nguyễn Thị Hồng Gấm</span>
    <span><b>Cập nhật xác thực:</b> 08/12/2026</span>
  </div>
</div>

<div class="kpi-grid">
  <div class="kpi-box">
    <span class="kpi-val">21 / 21 PASSED</span>
    <span class="kpi-lbl">621 assertions tự động • 0 lỗi TS • 0 cảnh báo build</span>
  </div>
  <div class="kpi-box">
    <span class="kpi-val">2,34 MB / 0,00037 ms</span>
    <span class="kpi-lbl">Lưới 123,7 m (1.446.256 nút) • MAE đồng bằng 0,28 m</span>
  </div>
  <div class="kpi-box">
    <span class="kpi-val">137,27 kB gzip</span>
    <span class="kpi-lbl">Gói chính sau lazy-load • 65 ĐVHC • 32 trạm/hồ</span>
  </div>
  <div class="kpi-box">
    <span class="kpi-val">IoU 31,8% / 40,6%</span>
    <span class="kpi-lbl">RP50 7 vùng (31,8%) &amp; dâng phẳng cục bộ (40,6%) vs ≤ 16,5% toàn tỉnh</span>
  </div>
</div>

<div class="callout-strong">
  <b>Giới thiệu 30 giây &amp; Tuyên bố Phạm vi Sơ tán:</b> <b>FVM 3D</b> là bản đồ 3D chạy ngay trên trình duyệt (React 19, TypeScript 5.7, MapLibre GL JS v5.2), giúp người dân, học sinh và giáo viên tại Khánh Hòa – Ninh Thuận xem <b>nơi nào dễ ngập khi mưa lớn, ngập sâu ước tính cỡ nào, và 11 điểm trú ẩn tham khảo ở đâu</b> dựa trên dữ liệu địa hình, sông ngòi mở, dự báo mưa Open-Meteo, chuỗi công thức thủy văn (khóa hạn sau <code>+6 giờ</code>) và GeoAI tham khảo. <b>Công cụ này KHÔNG dùng để quyết định sơ tán ngoài thực địa</b>; toàn bộ bản đồ, kịch bản và chỉ số chỉ phục vụ <b>học tập, giáo dục STEM và tham khảo trực quan</b>, không thay thế bản tin chính thức của cơ quan Khí tượng Thủy văn (KTTV) hay lệnh điều hành của Ban Chỉ huy PCTT. Trên giao diện đã gắn hộp cảnh báo dùng chung (<code>SimulationSafetyDisclaimer.tsx</code>) và loại bỏ hoàn toàn nhãn <i>"An toàn"</i>.
</div>

<h1>1. Bối cảnh Địa lý, Mục tiêu, Khác biệt &amp; Phần Việc Tự Thực Hiện</h1>
<p>Tỉnh Khánh Hòa mới (hợp nhất Khánh Hòa – Ninh Thuận từ 01/07/2025 với <b>65 đơn vị hành chính cấp cơ sở</b>: 48 xã, 16 phường, 1 đặc khu Trường Sa; diện tích &gt; 8.500 km², &gt; 490 km bờ biển; khung 108,517°–109,669° Đ, 11,299°–12,850° B) có địa hình chuyển dốc rất nhanh từ dãy núi phía Tây (Hòn Giao &gt; 2.060 m, Hòn Bà 1.578 m) xuống đồng bằng hẹp (Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang). Lũ trên các sông ngắn (Sông Cái Nha Trang, Sông Dinh, Sông Cái Phan Rang, Sông Lu) tập trung nhanh chỉ trong 3–6 giờ (bão Damrey 11/2017 đẩy đỉnh Đồng Trăng lên 12,18 m, vượt BĐ3 1,18 m). Đối tượng phục vụ chính gồm <b>học sinh, giáo viên, cộng đồng dân cư và cán bộ cơ sở</b> cần công cụ trực quan để hiểu độ cao địa hình, khoảng cách sông và kịch bản ngập.</p>

<div class="callout">
  <b>Khác biệt so với Windy, cổng KTTV hay Google Flood Hub (và phạm vi so sánh):</b> Các hệ thống chính thống rất tốt và FVM 3D không thay thế được. Điểm riêng của FVM 3D là: (1) tập trung chuyên biệt một khu vực liên lưu vực với <b>địa hình 3D chi tiết</b>; (2) hiển thị <b>bản đồ vùng ngập kèm độ sâu 3 cấp</b> (tách tràn sông và mưa đọng trũng kín) chứ không chỉ mưa hay mực nước tại trạm; (3) tích hợp <b>11 điểm trú ẩn tham khảo (~31.300 người)</b>, 7 hành lang tham khảo và <b>tua lại 3 trận lũ lịch sử 72 giờ</b> (Damrey 2017, Toraji 2018, 11/2025); (4) có trình soạn thảo sông suối <b>River Studio</b> và chạy 100% trên trình duyệt không cần cài đặt. <i>Lưu ý:</i> chưa thực hiện đối chứng định lượng trực tiếp với sản phẩm thương mại bên ngoài.
</div>

<div class="two-col">
  <div class="box">
    <div class="box-title">Mục tiêu &amp; Giả thuyết kiểm chứng</div>
    <ul>
      <li><b>KT1 (Nén &amp; sai số):</b> Nén Dual-DEM 30 m còn &lt; 3,0 MB (đạt <b>2,34 MB</b> ở lưới 4× ~123,7 m, bước 0,1 m), độ trễ tra cứu &lt; 0,01 ms/lượt, sai số đồng bằng &lt; 1 m (đạt <b>MAE = 0,28 m</b>).</li>
      <li><b>H2 (HAND &amp; liên thông trên lưới 92,8 m):</b> Kiểm tra công bằng giữa đánh giá toàn tỉnh và cắt trong cùng mặt nạ 7 vùng <code>RP50</code> xem lọc <code>HAND</code> và tràn bờ liên thông có vượt dâng phẳng hay phần lớn đến từ khoanh vùng rốn lũ.</li>
      <li><b>H3 (Học máy vs luật đơn biến):</b> Kiểm chứng xem Random Forest 60 cây có vượt luật ngưỡng cao độ/HAND đơn giản trên tập kiểm tra độc lập miền Nam và kiểm định chéo 3 vùng hay không.</li>
    </ul>
  </div>
  <div class="box">
    <div class="box-title">Em tự làm phần nào? (Phân định rạch ròi nguồn mở &amp; công sức tác giả)</div>
    <ul>
      <li><b>Tài nguyên đầu vào &amp; thư viện có sẵn:</b> Dữ liệu vệ tinh/mở quốc tế (<code>FABDEM v1.2</code>, <code>NASADEM</code>, <code>GEBCO 2026</code>, <code>RiverATLAS</code>, <code>LakeATLAS</code>, <code>Open-Meteo</code>) và thư viện mã nguồn mở (<code>React</code>, <code>MapLibre GL JS</code>, <code>scikit-learn</code>).</li>
      <li><b>Phần tác giả tự thiết kế &amp; lập trình:</b> (1) Kiến trúc 3 tầng &amp; 9 bộ điều khiển WebGL; (2) Thuật toán hạ mẫu <code>4×</code> bảo toàn 24.714 ô rãnh sông + nén vi sai <code>base64_delta_rle_v2</code> (2,34 MB); (3) Giao thức cắt biên phẳng <code>khanhhoa-dem://</code>; (4) Toàn bộ mã TypeScript tính song tuyến tính, <code>Horn 3×3</code>, <code>SCS-CN</code>, <code>Muskingum</code>, <code>Manning 1D</code>, <code>HAND 2D</code>, <code>Priority-Flood 2-Pass</code>, suy luận <code>RF</code>, <i>Tái hiện lũ lịch sử 3D</i>, <i>River Studio</i> (bắt đáy 45 m + Catmull-Rom) và tối ưu mobile; (5) Toàn bộ kịch bản Python huấn luyện, benchmark, kiểm định định lượng và tự chạy kiểm chứng <code>lint</code>, <code>build</code>, 621 assertions (chịu trách nhiệm kiểm tra toàn bộ logic và số liệu khi dùng công cụ hỗ trợ viết mã).</li>
      <li><b>Bài học kỹ thuật nổi bật:</b> Phát hiện "ngập ảo" trên sườn núi và trũng kín nên đã bổ sung lọc <code>HAND ≤ 20 m</code> (ngưỡng thử nghiệm cắt sườn núi, chưa tối ưu lưới tự động; đối chiếu <code>HAND ≤ 5 m</code> tại mục 6.3) cùng <code>Priority-Flood</code>; phát hiện và công khai rõ <code>AI 1D</code> có NSE âm sau +24h (nên tắt khỏi giao diện) và <code>RF</code> chưa vượt luật cao độ trên tập Nam.</li>
    </ul>
  </div>
</div>

<h1>2. Kiến trúc 3 Tầng, Công nghệ &amp; Luồng Xử lý Hệ thống</h1>
<p>Hệ thống dùng kiến trúc <b>Clean 3-Tier</b> tách biệt tầng dữ liệu, tầng mô hình/dịch vụ và tầng trình diễn WebGL 3D. Trạng thái chung quản lý qua <code>appStore</code> (<code>useSyncExternalStore</code>), được bảo vệ bởi <code>AppErrorBoundary</code>; các hộp thoại nặng nạp lười (<code>React.lazy</code>) giúp gói tải chính còn <b>485,17 kB (137,27 kB gzip)</b>, tách riêng <code>GeoAIWorkbenchModal</code> (82,61 kB gzip) và <code>vendor-maplibre</code> (284,34 kB gzip).</p>

<div class="diagram-wrap">
  <svg width="100%" height="94" viewBox="0 0 720 94" xmlns="http://www.w3.org/2000/svg">
    <rect x="6" y="8" width="212" height="78" fill="#fff" stroke="#000" stroke-width="1.2"/>
    <rect x="6" y="8" width="212" height="19" fill="#efefef" stroke="#000" stroke-width="1"/>
    <text x="112" y="21" font-family="Times New Roman" font-size="10.2" font-weight="bold" text-anchor="middle">1. TẦNG DỮ LIỆU &amp; BỘ ĐỆM</text>
    <text x="13" y="40" font-family="Times New Roman" font-size="9.2">• Dual-DEM 123,7 m Int16 0,1 m (2,34 MB)</text>
    <text x="13" y="53" font-family="Times New Roman" font-size="9.2">• Hydro Raster 92,8 m (.bin.gz), GEBCO</text>
    <text x="13" y="66" font-family="Times New Roman" font-size="9.2">• 65 ĐVHC, 32 Trạm/Hồ, Open-Meteo API</text>
    <text x="13" y="79" font-family="Times New Roman" font-size="9.2">• OfflineCache (IndexedDB + RAM TTL)</text>

    <line x1="218" y1="47" x2="250" y2="47" stroke="#000" stroke-width="1.2"/>
    <polygon points="250,47 243,43 243,51" fill="#000"/>

    <rect x="252" y="8" width="216" height="78" fill="#fff" stroke="#000" stroke-width="1.2"/>
    <rect x="252" y="8" width="216" height="19" fill="#efefef" stroke="#000" stroke-width="1"/>
    <text x="360" y="21" font-family="Times New Roman" font-size="10.2" font-weight="bold" text-anchor="middle">2. TẦNG MÔ HÌNH &amp; DỊCH VỤ</text>
    <text x="259" y="40" font-family="Times New Roman" font-size="9.2">• Bilinear, SCS-CN, Muskingum, Manning 1D</text>
    <text x="259" y="53" font-family="Times New Roman" font-size="9.2">• HAND 2D (&le;20m) &amp; Priority-Flood 2-Pass</text>
    <text x="259" y="66" font-family="Times New Roman" font-size="9.2">• GeoAI RF 60 cây (chỉ số nguy cơ tương đối)</text>
    <text x="259" y="79" font-family="Times New Roman" font-size="9.2">• appStore (khóa hạn vật lý sau +6h)</text>

    <line x1="468" y1="47" x2="500" y2="47" stroke="#000" stroke-width="1.2"/>
    <polygon points="500,47 493,43 493,51" fill="#000"/>

    <rect x="502" y="8" width="212" height="78" fill="#fff" stroke="#000" stroke-width="1.2"/>
    <rect x="502" y="8" width="212" height="19" fill="#efefef" stroke="#000" stroke-width="1"/>
    <text x="608" y="21" font-family="Times New Roman" font-size="10.2" font-weight="bold" text-anchor="middle">3. TẦNG TRÌNH DIỄN WEBGL 3D</text>
    <text x="509" y="40" font-family="Times New Roman" font-size="9.2">• MapLibre GL v5.2 + khanhhoa-dem://</text>
    <text x="509" y="53" font-family="Times New Roman" font-size="9.2">• 9 Map Controllers + WaterSurface3D</text>
    <text x="509" y="66" font-family="Times New Roman" font-size="9.2">• Replay lũ 72h, Mobile đơn nhiệm (&lt;640px)</text>
    <text x="509" y="79" font-family="Times New Roman" font-size="9.2">• River Studio &amp; SafetyDisclaimer</text>
  </svg>
  <div class="caption">Hình 1: Kiến trúc 3 tầng sạch (Clean 3-Tier) và luồng dữ liệu một chiều trong hệ thống FVM 3D.</div>
</div>

<h1>3. Phân Tách Dữ Liệu Thật và Dữ Liệu Mô Phỏng / Ước Lượng (Bảng 3 của Báo cáo)</h1>
<p>Toàn bộ dữ liệu quy chiếu về hệ tọa độ ngang <code>WGS84</code> (<code>EPSG:4326</code>); Đặc khu Trường Sa nằm ngoài khung địa lý nên chưa có DEM 3D. Về cao độ đứng, <code>FABDEM</code>/<code>NASADEM</code> dùng geoid <code>EGM2008</code> trong khi trạm thủy văn Việt Nam dùng chuẩn quốc gia <code>Hòn Dấu (VN2000)</code> (chênh vài decimét đến gần 1 m; mô phỏng dùng <code>HAND</code> tương đối để giảm lệch hằng số nhưng chưa quy đổi sang mốc VN2000). Bảng dưới đây phân tách trung thực nguồn thật và thành phần ước lượng/mô phỏng.</p>

<table>
  <thead>
    <tr>
      <th style="width:17%">Nhóm dữ liệu</th>
      <th style="width:49%">Nguồn gốc, quy mô &amp; xử lý</th>
      <th style="width:34%">Phân tách: Dữ liệu Thật vs Mô phỏng / Ước lượng</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><b>Địa hình kép hai lớp</b></td>
      <td><code>FABDEM v1.2</code> (bỏ cây/công trình) &amp; <code>NASADEM</code> gốc 30,8 m; hạ mẫu khối <code>4×4</code> giữ cực tiểu 24.714 ô rãnh sông <code>RiverATLAS</code> thành lưới 1.396 × 1.036 (1.446.256 nút, <b>~123,7 m</b>), lưu <code>Int16</code> bước <code>0,1 m</code> + chiều cao tán phủ nén <code>base64_delta_rle_v2</code> còn <b>2,34 MB</b>.</td>
      <td><b>Dữ liệu vệ tinh thật</b> (đã hạ mẫu; <code>FABDEM</code> cấp phép phi thương mại <code>CC BY-NC-SA 4.0</code>). Sai số hạ mẫu đo với <code>FABDEM 30 m</code>: đồng bằng 0,28 m, núi dốc ≥ 25° tới 9,86 m.</td>
    </tr>
    <tr>
      <td><b>Độ sâu ven bờ</b></td>
      <td><code>GEBCO 2026</code> tại 5 vịnh/đầm biển (Vân Phong −45 m, Nha Trang tới −51 m, Cam Ranh, Đầm Nại...), 944 điểm đo sâu.</td>
      <td><b>Dữ liệu đo sâu toàn cầu thật</b> (nguồn mở); dùng trực quan hóa đáy biển ven bờ.</td>
    </tr>
    <tr>
      <td><b>Sông, hồ, trạm, ĐVHC &amp; POI</b></td>
      <td><code>RiverATLAS</code>, <code>LakeATLAS</code>; 65 ĐVHC (NQ 202/2025/QH15); 11 điểm trú ẩn (31.300 người) &amp; 20 POI; 32 điểm giám sát (9 trạm thủy văn danh mục, 13 trạm mưa, 10 hồ 558,91 triệu m³) + 3 nút 1D bổ sung.</td>
      <td><b>Tên &amp; vị trí tham khảo thật</b>; riêng <b>mực nước, lưu lượng tĩnh ban đầu là giá trị khởi tạo mô phỏng</b> (gắn nhãn <i>"Mô phỏng giả lập"</i> trên 9 trạm); ranh giới/POI tổng hợp nguồn mở; 3 nút 1D bổ sung là nút mô phỏng.</td>
    </tr>
    <tr>
      <td><b>Thời tiết, nền bản đồ &amp; ảnh radar SAR</b></td>
      <td>API trực tuyến <code>Open-Meteo</code> (11 khu vực); 3 nền ảnh (Esri, Google Satellite, EOX Sentinel-2) + nền tối GPU; 4 đa giác bão Damrey từ <code>Sentinel-1A</code> (05/11/2017); nhãn tham chiếu <code>GloFAS</code> trên SitRep.</td>
      <td><b>Thời tiết Open-Meteo &amp; ảnh nền là dữ liệu thật</b>; <b>4 đa giác SAR là khái quát hóa</b> từ mặt nạ 96,85 km² thành 134,03 km² (9–14 đỉnh/đa giác); <code>GloFAS</code> mới gắn nhãn tham chiếu tĩnh.</td>
    </tr>
    <tr>
      <td><b>Mặt cắt, kịch bản, lũ lịch sử &amp; chuỗi 1D</b></td>
      <td>5 mặt cắt <code>Manning 1D</code>; 3 cấp kịch bản <code>RP10/50/100</code> quanh 7 vùng rốn lũ; 3 trận lũ lịch sử 72 giờ (2017, 2018, 2025); chuỗi 1D 12 nút trạm &amp; lớp trũng kín 39.616 ô (lưới thủy lực <code>92,8 m</code>, 3,51 MB gz).</td>
      <td><b>Tham số ước lượng / mô phỏng</b>: Cầu Vĩnh Phương &amp; Xóm Bóng dùng ngưỡng tham chiếu ước lượng; lũ 72h lấy mốc đỉnh công bố kết hợp nội suy 3 pha dâng–rút; <b>đa giác RP tổng hợp minh họa quanh 7 rốn lũ</b>.</td>
    </tr>
  </tbody>
</table>

<h1>4. Giải Thích Dễ Hiểu 4 Thuật Toán Cốt Lõi &amp; Sơ Đồ Nguyên Lý</h1>
<p>Hệ thống nối tiếp 4 thuật toán thủy văn theo chuỗi vật lý: <b>Mưa dự báo (ECMWF/GFS/ICON) → SCS-CN → Muskingum → Manning 1D → HAND + Priority-Flood</b>, đồng thời chạy song song <b>GeoAI Random Forest</b> để tham khảo mức nguy cơ theo địa hình.</p>

<div class="diagram-wrap">
  <svg width="100%" height="150" viewBox="0 0 720 150" xmlns="http://www.w3.org/2000/svg">
    <!-- 1. SCS-CN -->
    <rect x="4" y="6" width="168" height="138" fill="#fff" stroke="#000" stroke-width="1.1"/>
    <rect x="4" y="6" width="168" height="18" fill="#efefef" stroke="#000" stroke-width="1"/>
    <text x="88" y="18" font-family="Times New Roman" font-size="9.5" font-weight="bold" text-anchor="middle">1. SCS-CN (SINH DÒNG CHẢY)</text>
    <line x1="34" y1="38" x2="34" y2="54" stroke="#000" stroke-width="1" stroke-dasharray="2,2"/>
    <line x1="88" y1="38" x2="88" y2="54" stroke="#000" stroke-width="1" stroke-dasharray="2,2"/>
    <line x1="142" y1="38" x2="142" y2="54" stroke="#000" stroke-width="1" stroke-dasharray="2,2"/>
    <text x="88" y="34" font-family="Times New Roman" font-size="8.5" text-anchor="middle">Mưa rơi P (mm)</text>
    <polygon points="14,57 162,57 162,81 14,81" fill="#f2f2f2" stroke="#000" stroke-width="0.9"/>
    <text x="88" y="67" font-family="Times New Roman" font-size="8.2" text-anchor="middle">Đất thấm &amp; đọng lá (I<tspan dy="2" font-size="6.5">a</tspan><tspan dy="-2"> = 0,2S)</tspan></text>
    <text x="88" y="78" font-family="Times New Roman" font-size="7.9" text-anchor="middle">Rừng CN thấp | Bê tông CN cao</text>
    <line x1="88" y1="81" x2="128" y2="96" stroke="#000" stroke-width="1.2"/>
    <polygon points="128,96 120,95 124,90" fill="#000"/>
    <text x="88" y="110" font-family="Times New Roman" font-size="8.5" font-weight="bold" text-anchor="middle">Phần dư Q<tspan dy="2" font-size="6.5">mặt</tspan><tspan dy="-2"> chảy tràn</tspan></text>
    <text x="88" y="124" font-family="Times New Roman" font-size="8" text-anchor="middle">Q = (P − 0,2S)² / (P + 0,8S)</text>
    <text x="88" y="137" font-family="Times New Roman" font-size="8" font-style="italic" text-anchor="middle">Đổi lượng mưa → nước đổ sông</text>

    <!-- Arrow 1->2 -->
    <line x1="172" y1="75" x2="184" y2="75" stroke="#000" stroke-width="1.2"/>
    <polygon points="184,75 179,72 179,78" fill="#000"/>

    <!-- 2. MUSKINGUM -->
    <rect x="185" y="6" width="168" height="138" fill="#fff" stroke="#000" stroke-width="1.1"/>
    <rect x="185" y="6" width="168" height="18" fill="#efefef" stroke="#000" stroke-width="1"/>
    <text x="269" y="18" font-family="Times New Roman" font-size="9.5" font-weight="bold" text-anchor="middle">2. MUSKINGUM (DẪN LŨ SÔNG)</text>
    <path d="M198,84 Q216,38 234,84" fill="none" stroke="#000" stroke-width="1.2" stroke-dasharray="3,2"/>
    <path d="M242,84 Q282,52 336,84" fill="none" stroke="#000" stroke-width="1.4"/>
    <line x1="194" y1="84" x2="342" y2="84" stroke="#000" stroke-width="0.8"/>
    <text x="216" y="41" font-family="Times New Roman" font-size="8" text-anchor="middle">Vào I<tspan dy="2" font-size="6.5">t</tspan></text>
    <text x="292" y="55" font-family="Times New Roman" font-size="8" font-weight="bold" text-anchor="middle">Ra O<tspan dy="2" font-size="6.5">t</tspan><tspan dy="-2"> (trễ K, dẹt X)</tspan></text>
    <text x="269" y="100" font-family="Times New Roman" font-size="8" text-anchor="middle">O<tspan dy="2" font-size="6.2">t</tspan><tspan dy="-2"> = C</tspan><tspan dy="2" font-size="6.2">0</tspan><tspan dy="-2">I</tspan><tspan dy="2" font-size="6.2">t</tspan><tspan dy="-2"> + C</tspan><tspan dy="2" font-size="6.2">1</tspan><tspan dy="-2">I</tspan><tspan dy="2" font-size="6.2">t−1</tspan><tspan dy="-2"> + C</tspan><tspan dy="2" font-size="6.2">2</tspan><tspan dy="-2">O</tspan><tspan dy="2" font-size="6.2">t−1</tspan></text>
    <text x="269" y="113" font-family="Times New Roman" font-size="8" text-anchor="middle">K = 1,8–7,4h | X = 0,16–0,25</text>
    <text x="269" y="125" font-family="Times New Roman" font-size="8" text-anchor="middle">Rồi Manning 1D đổi Q → mực nước H</text>
    <text x="269" y="137" font-family="Times New Roman" font-size="8" font-style="italic" text-anchor="middle">Mô phỏng đỉnh lũ trễ &amp; dàn phẳng</text>

    <!-- Arrow 2->3 -->
    <line x1="353" y1="75" x2="365" y2="75" stroke="#000" stroke-width="1.2"/>
    <polygon points="365,75 360,72 360,78" fill="#000"/>

    <!-- 3. HAND -->
    <rect x="366" y="6" width="168" height="138" fill="#fff" stroke="#000" stroke-width="1.1"/>
    <rect x="366" y="6" width="168" height="18" fill="#efefef" stroke="#000" stroke-width="1"/>
    <text x="450" y="18" font-family="Times New Roman" font-size="9.5" font-weight="bold" text-anchor="middle">3. HAND (CAO ĐỘ SO VỚI SÔNG)</text>
    <polyline points="374,40 402,44 434,84 468,84 498,64 526,48" fill="none" stroke="#000" stroke-width="1.3"/>
    <line x1="418" y1="66" x2="492" y2="66" stroke="#000" stroke-width="1" stroke-dasharray="3,2"/>
    <line x1="392" y1="43" x2="392" y2="84" stroke="#000" stroke-width="0.9" stroke-dasharray="2,2"/>
    <line x1="388" y1="84" x2="434" y2="84" stroke="#000" stroke-width="0.7" stroke-dasharray="2,2"/>
    <text x="394" y="36" font-family="Times New Roman" font-size="7.7" text-anchor="middle">HAND cao</text>
    <text x="454" y="60" font-family="Times New Roman" font-size="8" font-weight="bold" text-anchor="middle">Mặt nước WSE</text>
    <text x="451" y="95" font-family="Times New Roman" font-size="8" text-anchor="middle">Lòng sông (Z<tspan dy="2" font-size="6.2">sông</tspan><tspan dy="-2">)</tspan></text>
    <text x="450" y="110" font-family="Times New Roman" font-size="8.2" text-anchor="middle">HAND = Z<tspan dy="2" font-size="6.2">đất</tspan><tspan dy="-2"> − Z</tspan><tspan dy="2" font-size="6.2">sông gần nhất</tspan></text>
    <text x="450" y="124" font-family="Times New Roman" font-size="8" text-anchor="middle">Lọc HAND ≤ 20 m cắt sườn núi cao</text>
    <text x="450" y="137" font-family="Times New Roman" font-size="8" font-style="italic" text-anchor="middle">Đo độ cao tương đối theo thoát nước</text>

    <!-- Arrow 3->4 -->
    <line x1="534" y1="75" x2="546" y2="75" stroke="#000" stroke-width="1.2"/>
    <polygon points="546,75 541,72 541,78" fill="#000"/>

    <!-- 4. PRIORITY-FLOOD -->
    <rect x="547" y="6" width="169" height="138" fill="#fff" stroke="#000" stroke-width="1.1"/>
    <rect x="547" y="6" width="169" height="18" fill="#efefef" stroke="#000" stroke-width="1"/>
    <text x="631" y="18" font-family="Times New Roman" font-size="9.5" font-weight="bold" text-anchor="middle">4. PRIORITY-FLOOD (LIÊN THÔNG)</text>
    <polyline points="554,48 574,80 598,44 622,74 654,74 680,86 709,86" fill="none" stroke="#000" stroke-width="1.3"/>
    <line x1="612" y1="62" x2="709" y2="62" stroke="#000" stroke-width="1" stroke-dasharray="3,2"/>
    <text x="574" y="62" font-family="Times New Roman" font-size="7.7" text-anchor="middle">Khô</text>
    <text x="598" y="39" font-family="Times New Roman" font-size="7.8" text-anchor="middle">Đỉnh chắn</text>
    <text x="662" y="56" font-family="Times New Roman" font-size="8" font-weight="bold" text-anchor="middle">Tràn từ sông → 8 hướng</text>
    <text x="688" y="79" font-family="Times New Roman" font-size="8" text-anchor="middle">Ngập thật</text>
    <text x="631" y="110" font-family="Times New Roman" font-size="8.2" text-anchor="middle">Ngưỡng = max(Ngưỡng cũ, Z<tspan dy="2" font-size="6.2">kề</tspan><tspan dy="-2">)</tspan></text>
    <text x="631" y="124" font-family="Times New Roman" font-size="8" text-anchor="middle">Bị đỉnh chắn → loại trũng kín cô lập</text>
    <text x="631" y="137" font-family="Times New Roman" font-size="8" font-style="italic" text-anchor="middle">Kiểm tra đường nước chảy tới thật</text>
  </svg>
  <div class="caption">Hình 2: Sơ đồ nguyên lý 4 thuật toán thủy văn cốt lõi tự cài đặt trong FVM 3D (SCS-CN, Muskingum, HAND và Priority-Flood).</div>
</div>

<table class="compact-table">
  <thead>
    <tr>
      <th style="width:15%">Thuật toán</th>
      <th style="width:38%">Giải thích bằng lời thông thường (Nguyên lý cốt lõi)</th>
      <th style="width:47%">Cách hoạt động &amp; Vai trò cụ thể trong FVM 3D</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><b>SCS-CN</b></td>
      <td>Khi mưa xuống, đất khô và tán lá giữ lại một phần nước ban đầu; chỉ phần nước dư không thấm kịp mới chảy tràn xuống suối. Đất rừng giữ nước tốt (<code>CN</code> thấp), bê tông đô thị đẩy nước chảy gần hết (<code>CN</code> cao).</td>
      <td>Tính tiềm năng giữ nước <i>S</i> = 25400/<i>CN</i> − 254, trừ tổn thất ban đầu 0,2<i>S</i>, rồi tính dòng chảy <i>Q</i> = (<i>P</i> − 0,2<i>S</i>)²/(<i>P</i> + 0,8<i>S</i>) theo từng giờ mưa tích lũy từ API <code>Open-Meteo</code>. Ví dụ mưa <i>P</i> = 190 mm: rừng dốc (<i>CN</i>=78) sinh 124,8 mm, đô thị (<i>CN</i>=88) sinh 154,0 mm.</td>
    </tr>
    <tr>
      <td><b>Muskingum</b></td>
      <td>Một cơn lũ từ thượng nguồn không dịch chuyển tức thì xuống hạ lưu mà vừa bị <b>trễ giờ</b>, vừa bị <b>làm dẹt đỉnh</b> do lòng sông chứa nước tạm thời.</td>
      <td>Lưu lượng ra ở cuối đoạn sông tính từ lưu lượng vào và lưu lượng giờ trước: <i>O<sub>t</sub></i> = <i>C</i><sub>0</sub><i>I<sub>t</sub></i> + <i>C</i><sub>1</sub><i>I<sub>t−1</sub></i> + <i>C</i><sub>2</sub><i>O<sub>t−1</sub></i> (chia bước thời gian con để 2<i>KX</i> ≤ Δ<i>t</i> bảo toàn khối lượng; <i>K</i> = 1,8–7,4 h, <i>X</i> = 0,16–0,25), rồi đưa sang <b>Manning 1D</b> giải ngược ra mực nước <i>H</i> tại 12 nút trạm.</td>
    </tr>
    <tr>
      <td><b>HAND</b></td>
      <td>Nước dâng từ lòng sông gần nhất lên, nên muốn biết điểm đất có dễ ngập hay không phải đo <b>độ cao tương đối so với lòng sông thoát nước gần nhất</b>, thay vì đo độ cao so với mực nước biển.</td>
      <td>Chạy lượt 1 trên lưới thủy lực <code>92,8 m</code> để gán cho mỗi ô cao độ chênh lệch <code>HAND = Z_đất − Z_sông</code>. Khi có mực nước mặt sông (WSE), độ sâu ngập = <code>WSE − Z_đất</code> nếu đạt lọc <code>HAND ≤ 20 m</code>, nhờ đó cắt bỏ vùng ngập ảo trên sườn núi cao dù ở xa có mực nước cao hơn.</td>
    </tr>
    <tr>
      <td><b>Priority-Flood</b></td>
      <td>Nước ngoài đời luôn chảy qua chỗ thấp nhất trước và <b>chỉ làm ngập những nơi có đường thông nối liền tới sông hồ</b>; hố trũng bị đồi/đê bao kín sẽ không ngập do nước sông tràn vào.</td>
      <td>Đưa các ô sông (<code>RiverATLAS</code>) và hồ (<code>LakeATLAS</code>) vào hàng đợi ưu tiên theo cao độ thấp nhất, lan dần sang 8 ô kề qua <b>2 lượt quét</b> trên lưới <code>92,8 m</code> (<code>289.546</code> ô đồng bằng nối thông + <code>39.616</code> ô tụ mưa trũng kín). Nhờ đó tách rạch ròi <i>ngập tràn sông</i> và <i>mưa đọng nội đô</i>.</td>
    </tr>
  </tbody>
</table>

<h1>5. Phân Hệ Học Máy: Vì Sao Chưa Tốt Hơn Luật Đơn Giản &amp; Tắt AI 1D</h1>
<h2>5.1. GeoAI Random Forest 60 cây — Kiểm định độc lập &amp; 3 nguyên nhân không vượt luật đơn</h2>
<p>Tập dữ liệu <code>134.267</code> ô đất liền (<code>247,4 m</code>, không thiếu dữ liệu) dùng 4 đặc trưng từ <code>FABDEM</code> &amp; <code>RiverATLAS</code>: <b>cao độ trần (50,7%)</b>, <b>khoảng cách tới 1.171 đỉnh sông Strahler ≥ 3 (18,8%)</b>, <b>HAND* (16,2%)</b> và <b>độ dốc Horn 3×3 (14,3%)</b>, chia theo vĩ độ: Huấn luyện miền Trung (<code>39.991</code> ô, <code>2,48%</code> ngập), Thẩm định miền Bắc (<code>33.239</code> ô, <code>1,86%</code> ngập) và Kiểm tra độc lập miền Nam (<code>61.037</code> ô Phan Rang – Đầm Nại, chỉ <code>418</code> ô ngập = <b>0,68%</b>).</p>

<table class="compact-table">
  <thead>
    <tr>
      <th style="width:34%">Phương pháp trên Tập Kiểm Tra Miền Nam (418+ / 61.037 ô)</th>
      <th style="width:13%">Chuẩn xác (%)</th>
      <th style="width:13%">Độ phủ (%)</th>
      <th style="width:13%">F1-Score</th>
      <th style="width:13%">PR-AUC</th>
      <th style="width:14%">Kết luận H3</th>
    </tr>
  </thead>
  <tbody>
    <tr><td>Luật đơn <code>HAND* ≤ 1,0 m</code> (tối ưu thẩm định)</td><td class="ctr">2,78</td><td class="ctr">48,33</td><td class="ctr">0,053</td><td class="ctr">0,029</td><td class="ctr">Thấp</td></tr>
    <tr><td>Luật đơn <code>cao độ ≤ 4,0 m</code> (tối ưu thẩm định)</td><td class="ctr">11,88</td><td class="ctr">65,31</td><td class="ctr">0,201</td><td class="ctr">0,097</td><td class="ctr">Nền đối chứng</td></tr>
    <tr><td>Luật hậu nghiệm <code>cao độ ≤ 5,0 m</code> (oracle)</td><td class="ctr">12,72</td><td class="ctr">85,89</td><td class="ctr"><b>0,222</b></td><td class="ctr">0,097</td><td class="ctr">Ngưỡng đơn mạnh</td></tr>
    <tr><td>Hồi quy Logistic (ngưỡng 0,20)</td><td class="ctr">13,52</td><td class="ctr">28,95</td><td class="ctr">0,184</td><td class="ctr">0,124</td><td class="ctr">Chưa vượt</td></tr>
    <tr><td><b>Random Forest 60 cây (ngưỡng 0,55)</b></td><td class="ctr"><b>15,92</b></td><td class="ctr">37,56</td><td class="ctr"><b>0,224</b></td><td class="ctr"><b>0,133</b></td><td class="ctr"><b>Không ủng hộ H3</b></td></tr>
  </tbody>
</table>

<div class="callout">
  <b>Vì sao học máy không tốt hơn luật đơn giản trên tập Nam?</b> (1) <b>Mất cân bằng lớp rất mạnh (chỉ 0,68% ô ngập):</b> Tỷ lệ dương tính giảm gần 4 lần so với miền Trung (2,48%), làm bùng phát dương tính giả (TP = 157, FP = 829, Precision chỉ 15,92%); bootstrap trên 384 khối không gian (<code>0,03° × 0,03°</code>) cho <code>F1 = 0,208 [CI95%: 0,058–0,353]</code>, giao phủ hoàn toàn luật <code>cao độ ≤ 5,0 m</code> (0,222). (2) <b>Chỉ có 1 đa giác kiểm tra ở vùng Nam:</b> Vùng kiểm tra chỉ có 1 cụm đa giác Phan Rang – Đầm Nại nên độ đa dạng không gian hẹp. (3) <b>Nhiễu đầm phá, ao tôm, ruộng muối &amp; sai lệch <code>HAND*</code>:</b> Vùng Đầm Nại có nhiều mặt nước nuôi trồng/làm muối làm nhiễu tín hiệu radar SAR, còn <code>HAND*</code> trên lưới 247,4 m chỉ trừ thẳng đỉnh sông theo đường chim bay nên yếu hơn <code>HAND</code> thoát nước 92,8 m. Lưu ý trên kiểm định chéo 3 vùng (<code>LORO-CV</code>), RF nhỉnh hơn luật cao độ ở miền Trung (<code>F1 = 0,399</code> vs <code>0,325</code>) và miền Bắc (<code>0,494</code> vs <code>0,261</code>); do đó trên web, đầu ra RF chỉ hiển thị như <b>chỉ số nguy cơ tương đối</b>.
</div>

<h2>5.2. Minh bạch về AI Dự báo Mực nước 1D (Đã tắt trên giao diện chính)</h2>
<p>Thử nghiệm <code>HistGradientBoostingRegressor + Ridge</code> trên 12 trạm (<code>17.424 dòng × 34 cột</code> mưa tổng hợp) cho <code>NSE = 0,831</code> ở <code>+1h</code>, <code>0,558</code> ở <code>+3h</code>, giảm còn <code>0,281</code> ở <code>+6h</code>, <code>0,016</code> ở <code>+12h</code> và <b>âm (−0,110 đến −0,125) từ +24h..+72h</b>, lại huấn luyện trên chuỗi tổng hợp từ mưa nên thiếu khách quan. Vì vậy, hệ thống đã <b>tắt dự báo AI 1D</b>, thay bằng chuỗi vật lý minh bạch (<code>SCS-CN → Muskingum → Manning 1D → HAND 92,8 m</code>) và khóa hạn dự báo sau <code>+6 giờ</code>.</p>

<h1>6. Kiểm Thử, Bảng Đo Thiết Bị Cụ Thể &amp; Kiểm Định Không Gian SAR</h1>
<h2>6.1. Kiểm thử tự động, Đo độ trễ Node.js &amp; Benchmark FPS trình duyệt (08/12/2026)</h2>
<p><b>Tách biệt kiểm thử phần mềm và kiểm định khoa học:</b> Kết quả <code>21/21 phân hệ PASSED (621 assertions)</code> chứng minh <i>phần mềm vận hành đúng thiết kế kỹ thuật</i> (công thức, cấu trúc dữ liệu, không lỗi); còn <i>mức độ khớp thực tế</i> của mô hình được đánh giá riêng bằng IoU/F1/NSE ở mục 5 và 6.3. Mọi tác vụ ngẫu nhiên dùng hạt giống cố định (<code>seed = 2026</code>) và đã loại bỏ <code>Math.random()</code> trong <code>src/</code> để bảo đảm kết quả tái lập hoàn toàn.</p>
<p><b>FPS đo ở đâu, trên máy nào?</b> (1) Đo CPU/nạp dữ liệu bằng lệnh <code>.\node_modules\.bin\tsx.cmd scripts/benchmark_device_latency.ts</code> (<code>Node.js v24.22.1</code> headless, không đo GPU frame time) và (2) Đo thực nghiệm WebGL trên trình duyệt (<code>reports/browser_perf_baseline.json</code>, bản dựng <code>vite preview</code> <code>127.0.0.1:4173</code>) trên cùng máy: <b>Windows 11 (10.0.26200, x64) • CPU Intel(R) Core(TM) Ultra 7 155U (12 nhân, 14 luồng) • RAM 31,32 GB</b>. Trên Chrome Desktop <code>1280×800</code> (WebGL ANGLE): <i>Toàn cảnh xoay/kéo</i> đạt <b>23,1 FPS</b> (P5 thấp 10,0; heap 171,6 MB); <i>Nha Trang zoom/pan</i> đạt <b>18,4 FPS</b> (P5 4,0); <i>Tái hiện lũ Damrey</i> đạt <b>16,7 FPS</b> (P5 3,7); <i>River Studio 2D</i> đạt <b>59,7 FPS</b> (0 long tasks); chuyển đổi tab 4 chu kỳ tăng bộ nhớ chỉ <b>+0,01 MB</b> (205,05 → 205,06 MB). Ở chế độ <i>Mobile Emulation</i> (<code>390×844</code>, 4× CPU throttle), FPS giảm còn <b>4,6 FPS</b> (P5 1,9) — <b>vẫn chưa đo trên điện thoại vật lý thật / mạng 4G và chưa chạy Lighthouse</b>.</p>

<table class="compact-table">
  <thead>
    <tr>
      <th style="width:42%">Tác vụ đo CPU / Nạp dữ liệu (<code>device_latency_benchmark.json</code>)</th>
      <th style="width:10%">Số mẫu</th>
      <th style="width:12%">Mean (ms)</th>
      <th style="width:12%">Median P50</th>
      <th style="width:12%">P95 (ms)</th>
      <th style="width:12%">Max (ms)</th>
    </tr>
  </thead>
  <tbody>
    <tr><td>Nạp lạnh: Đọc &amp; parse JSON DEM 123,7 m + giải mã <code>base64_delta_rle_v2</code></td><td class="ctr">1</td><td class="num">10,42 + 54,43</td><td class="ctr">—</td><td class="ctr">—</td><td class="ctr">—</td></tr>
    <tr><td>Nạp lạnh: Giải nén &amp; khởi tạo raster thủy văn <code>92,8 m</code> (<code>.bin.gz</code>)</td><td class="ctr">1</td><td class="num">137,92</td><td class="ctr">—</td><td class="ctr">—</td><td class="ctr">—</td></tr>
    <tr><td>Truy vấn cao độ DEM <code>getElevationAt</code> (vòng lặp thuần)</td><td class="ctr">5.000</td><td class="num"><b>0,000366</b></td><td class="ctr">—</td><td class="ctr">—</td><td class="ctr">—</td></tr>
    <tr><td>Truy vấn cao độ DEM <code>getElevationAt</code> (đo từng lần)</td><td class="ctr">5.000</td><td class="num">0,000614</td><td class="num">0,000400</td><td class="num">0,001200</td><td class="num">0,0444</td></tr>
    <tr><td>Duyệt cây quyết định GeoAI (<code>DecisionTreeEvaluator</code>)</td><td class="ctr">5.000</td><td class="num">0,001168</td><td class="num">0,000700</td><td class="num">0,002600</td><td class="num">0,4889</td></tr>
    <tr><td>Suy luận chuỗi 12 trạm (<code>inferCustomScenario</code>)</td><td class="ctr">1.000</td><td class="num">0,032690</td><td class="num">0,026400</td><td class="num">0,054500</td><td class="num">0,4923</td></tr>
    <tr><td>Nội suy điểm HAND (<code>computeFloodDepthAtPoint</code>)</td><td class="ctr">1.000</td><td class="num">0,002982</td><td class="num">0,002500</td><td class="num">0,005800</td><td class="num">0,1538</td></tr>
    <tr><td>Cập nhật toàn trường lũ <code>Priority-Flood 92,8 m</code></td><td class="ctr">10</td><td class="num">17,8157</td><td class="num">16,7835</td><td class="num">23,7357</td><td class="num">24,5367</td></tr>
    <tr><td>Đánh giá điểm trên lưới <code>92,8 m</code> (<code>evaluatePoint</code>)</td><td class="ctr">2.000</td><td class="num">0,033210</td><td class="num">0,028000</td><td class="num">0,052900</td><td class="num">0,5257</td></tr>
    <tr><td>Quét ngập lân cận 8 hướng bán kính 1 km (<code>scanFloodAroundPoint</code>)</td><td class="ctr">200</td><td class="num">0,137076</td><td class="num">0,101800</td><td class="num">0,284400</td><td class="num">0,9432</td></tr>
    <tr><td>Tổng hợp thẻ thông tin vị trí (<code>buildSynchronousSnapshot</code>)</td><td class="ctr">500</td><td class="num">0,280852</td><td class="num">0,185100</td><td class="num">0,539000</td><td class="num">20,1655</td></tr>
  </tbody>
</table>
<p class="small-note">Cùng ngày 08/12/2026 trên thiết bị này: <code>npm.cmd run lint</code> = 0 lỗi; <code>npm.cmd run build</code> = 19,98 s, 0 cảnh báo; <code>npm.cmd run test:all</code> = <b>21/21 phân hệ PASSED (621 assertions)</b> trong 2,42 s (lưới 123,7 m đạt 0,00091 ms/truy vấn trong bộ test, RF 60 cây 0,691 ms/lần, HAND 0,0191 ms/điểm, tua 4D 0,0388 ms/lượt).</p>

<h2>6.2. Sai số hạ mẫu DEM 123,7 m (so với FABDEM 30 m) &amp; Kiểm toán 32 trạm/hồ</h2>
<p>Trên 5.000 điểm ngẫu nhiên (<code>seed = 2026</code>) có <code>2.903</code> điểm đất liền (<code>1.889</code> điểm trong ranh giới tỉnh): <b>Đồng bằng</b> (&lt; 15 m, dốc &lt; 2°, <i>n</i>=199) đạt <b>MAE = 0,28 m</b> (RMSE 0,45 m; trung vị 0,17 m); <b>Ven dẫn nước</b> (HAND ≤ 5 m, <i>n</i>=418) đạt <b>MAE = 2,21 m</b> (RMSE 5,35 m); <b>Dốc 2°–15°</b> (<i>n</i>=964) đạt MAE 4,88 m; <b>Núi dốc ≥ 25°</b> (<i>n</i>=538) đạt <b>MAE = 9,86 m</b>; toàn bộ 2.903 điểm đất liền đạt MAE 5,64 m (giảm 36–43% ở vùng thấp so với lưới thô 247,4 m). Sau đồng bộ tọa độ trạm Vĩnh Phương và đỉnh đập Hồ Hoa Sơn (42,5 m), vẫn còn <b>19/32 điểm</b> có cao độ JSON lệch &gt; 15 m so với FABDEM 30 m (6 trạm thủy văn lệch bờ/sườn dốc, 6 trạm mưa đặt theo tâm địa danh núi, 7 hồ do DEM chụp trước đắp đập hoặc đặt tại đỉnh đầu nguồn).</p>

<h2>6.3. Đối chiếu công bằng Sentinel-1A SAR, Cơ sở 7 vùng RP50 &amp; Mặt nạ SAR gốc</h2>
<table class="compact-table">
  <thead>
    <tr>
      <th style="width:44%">Phương án đối chiếu trên lưới thủy lực 92,8 m (loại biển)</th>
      <th style="width:14%">Diện tích (km²)</th>
      <th style="width:14%">IoU (%)</th>
      <th style="width:14%">Chuẩn xác (%)</th>
      <th style="width:14%">Độ phủ (%)</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><b>Toàn tỉnh:</b> Dâng phẳng cực đại (≤ 7,0 m)</td><td class="num">561,07</td><td class="num">16,53</td><td class="num">17,60</td><td class="num">73,11</td></tr>
    <tr><td><b>Toàn tỉnh:</b> Chỉ lọc <code>HAND ≤ 3,0 m</code></td><td class="num">1.080,22</td><td class="num">7,43</td><td class="num">7,78</td><td class="num">62,22</td></tr>
    <tr><td><b>Toàn tỉnh:</b> Tràn liên thông (≤ 3,5 m / ≤ 5,0 m &amp; ≤ 15 m)</td><td class="num">1.018,9 / 681,5</td><td class="num">7,94 / 13,67</td><td class="num">8,33 / 14,41</td><td class="num">62,86 / 72,70</td></tr>
    <tr><td>Kịch bản 7 vùng: <code>RP10</code> / <code>RP100</code></td><td class="num">119,68 / 320,88</td><td class="num">26,34 / 31,76</td><td class="num">44,37 / 34,25</td><td class="num">39,32 / 81,37</td></tr>
    <tr><td>Kịch bản vừa <code>RP50</code> (7 vùng, không lọc)</td><td class="num">209,26</td><td class="num"><b>31,77</b></td><td class="num">39,67</td><td class="num">61,48</td></tr>
    <tr><td><b>Cắt cùng mặt nạ 7 vùng RP50:</b> + <code>HAND ≤ 20 m</code></td><td class="num">179,64</td><td class="num">31,66</td><td class="num">42,12</td><td class="num">56,03</td></tr>
    <tr><td><b>Cắt cùng mặt nạ 7 vùng RP50:</b> + <code>HAND ≤ 5 m</code></td><td class="num">144,60</td><td class="num"><b>33,79</b></td><td class="num">48,84</td><td class="num">52,30</td></tr>
    <tr><td><b>Cắt cùng mặt nạ 7 vùng RP50:</b> + Tràn liên thông (≤ 5 m)</td><td class="num">137,98</td><td class="num">32,80</td><td class="num">48,88</td><td class="num">49,94</td></tr>
    <tr><td><b>Cắt cùng mặt nạ 7 vùng RP50:</b> + Dâng phẳng cục bộ (≤ 7,0 m)</td><td class="num">104,20</td><td class="num"><b>40,57</b></td><td class="num">66,27</td><td class="num">51,13</td></tr>
  </tbody>
</table>

<ul>
  <li><b>Vì sao HAND không thắng dâng phẳng cục bộ trong cùng mặt nạ 7 vùng? (Phát hiện thật của đề tài):</b> Mặt nạ 7 vùng <code>RP50</code> là 7 đồng bằng hạ lưu sát biển nên đã <b>tự động loại bỏ phần lớn vùng núi cao và các thung lũng kín trên cao</b>. Khi đã thu gọn vào đồng bằng thấp, ngưỡng dâng phẳng cục bộ <code>≤ 7,0 m</code> cắt gọt mạnh các dải gò đất cao nằm lọt trong đa giác tổng hợp (đạt <code>IoU = 40,57%</code>), cao hơn lọc <code>HAND ≤ 5 m</code> (<code>33,79%</code>). Ngược lại, <b><code>HAND</code> và tràn liên thông phát huy vai trò mạnh nhất khi xét trên toàn tỉnh địa hình dốc</b> (cắt ngập ảo vùng núi và loại đúng <code>3/3</code> điểm đồi cao 48–83 m trong 20 POI thực địa, khớp <code>16/17</code> điểm hạ lưu).</li>
  <li><b>7 vùng RP50 vẽ dựa trên đâu &amp; Thừa nhận nguy cơ vòng lặp:</b> Các đa giác <code>RP10/50/100</code> được sinh trong <code>scripts/generate_hydrology_phase3_4_5.py</code> quanh 7 rốn lũ hạ lưu quen thuộc (Vĩnh Phương, Vĩnh Ngọc, Diên Khánh – Diên Điền, Ninh Hòa, Phước Sơn, An Hải, Sông Pha; bán kính gốc <code>0,018°–0,028°</code> nhân hệ số <code>0,85 / 1,15 / 1,45</code>). Đây là <b>đa giác tổng hợp minh họa</b>, không phải kết quả giải thủy lực 2D. Tác giả <b>thừa nhận nguy cơ vòng lặp (circularity bias)</b>: vì 7 tâm rốn lũ được đặt dựa trên tri thức các vùng ngập lịch sử (trùng vị trí bão Damrey 2017), mức tăng <code>IoU</code> từ ≤ 16,53% lên 31,77% phản ánh chủ yếu giá trị của việc khoanh vùng trước.</li>
  <li><b>Mặt nạ SAR gốc đâu?</b> Kho mã hiện <b>chưa lưu mặt nạ raster Sentinel-1A 10 m gốc</b>; dữ liệu đối chiếu hiện có là 4 đa giác khái quát hóa (<code>134,03 km²</code> / raster 92,8 m <code>135,05 km²</code>, rộng hơn ~38% so với <code>96,85 km²</code> thống kê ròng ban đầu) chụp ngày 05/11/2017 lúc nước bắt đầu rút. Quy trình tái lập trên Google Earth Engine đã được chuẩn bị sẵn trong <code>scripts/sentinel1_flood_detection.js</code> (lọc <code>COPERNICUS/S1_GRD</code> IW VV+VH, khử nhiễu đốm <code>focal_median 50 m</code>, tách nước theo ngưỡng dB, loại sườn dốc ≥ 5° và cao độ ≥ 100 m trên NASADEM) để chạy lại và xuất GeoJSON/GeoTIFF gốc khi mở rộng kiểm định nhiều trận bão.</li>
</ul>

<h1>7. An Toàn Sử Dụng, Bảo Mật, Giới Hạn &amp; Lệnh Kiểm Chứng</h1>
<div class="two-col">
  <div class="box">
    <div class="box-title">An toàn cộng đồng &amp; Bảo mật đã hoàn tất</div>
    <ul>
      <li><b>Không dùng quyết định sơ tán:</b> Công cụ chỉ phục vụ học tập – tham khảo; đã gắn <code>SimulationSafetyDisclaimer.tsx</code> tại mọi màn hình kết quả và bỏ nhãn <i>"An toàn"</i> (thay bằng <i>"Chưa có dấu hiệu ngập (theo mô phỏng, không đảm bảo an toàn)"</i>).</li>
      <li><b>Bảo mật, định vị GPS &amp; bộ nhớ đệm:</b> Tách <code>.env</code> khỏi Git, loại bỏ 100% <code>innerHTML</code> (chống XSS) và <code>Math.random()</code> trong <code>src/</code>. Định vị GPS không dùng IP: bản dựng hiện tại tạm tắt hộp thoại hỏi GPS (<code>ENABLE_USER_LOCATION_FEATURE = false</code>); khi bật (opt-in), tọa độ chỉ xử lý <b>100% cục bộ trong RAM trình duyệt</b>, không gửi lên máy chủ hay lưu lịch sử. Dữ liệu mưa <code>Open-Meteo</code> (11 khu vực) lưu tạm trên <code>IndexedDB</code> (<code>FVM_Spatial_Cache_v1</code>) với chu kỳ làm mới <b>15 phút</b> (thời tiết khu vực) và <b>60 phút</b> (chuỗi mưa theo giờ/điểm), chưa phải ứng dụng PWA ngoại tuyến hoàn chỉnh.</li>
      <li><b>Chi phí, giấy phép &amp; khả năng tiếp cận:</b> Miễn phí cho học tập – nghiên cứu phi thương mại; ghi rõ nguồn mở và giấy phép <code>CC BY-NC-SA 4.0</code> của <code>FABDEM</code> trên chân trang và thanh trạng thái; có giao diện rút gọn cho màn hình điện thoại (<code>&lt; 640 px</code>).</li>
    </ul>
  </div>
  <div class="box">
    <div class="box-title">Giới hạn hiện tại &amp; Hướng phát triển 4 bước</div>
    <ul>
      <li><b>Chưa đo điện thoại vật lý &amp; người dùng thật:</b> Đã có baseline Chrome/giả lập mobile, nhưng <b>chưa đo FPS trên điện thoại thật / mạng 4G</b> và chưa khảo sát người dùng <code>SUS</code> (đã chuẩn bị bộ 5 tác vụ, thang SUS 10 mục và phiếu đồng ý phụ huynh tại <code>docs/HUONG_DAN_THU_NGHIEM_KHA_NANG_SU_DUNG_VA_DONG_Y.md</code>).</li>
      <li><b>Khoảng trống địa hình &amp; dữ liệu:</b> Chưa có mặt nạ SAR 10 m thô, chưa có mốc <code>VN2000/Hòn Dấu</code> (19/32 điểm lệch &gt; 15 m), lưới 123,7 m / 92,8 m chưa giải cống đô thị hay thủy động lực 2D; chưa gắn biểu mẫu/email phản hồi trực tiếp trong app và chưa có đối chiếu ảnh/mốc ngập thực địa do người dân ghi nhận.</li>
      <li><b>Hướng tiếp theo:</b> (1) Xuất lại mặt nạ SAR 10 m nhiều trận bão từ GEE &amp; xin chuỗi mực nước/lịch xả hồ nhiều năm; (2) Hiệu chỉnh tham số <code>CN</code>/<code>Muskingum</code>/<code>Manning</code>; (3) Nâng cấp LiDAR/UAV + 2D cho đô thị (Nha Trang); (4) Đo thiết bị thật, gắn kênh góp ý và khảo sát SUS.</li>
    </ul>
  </div>
</div>

<h1>8. Hướng Dẫn Sử Dụng Nhanh &amp; Tổng Hợp Hỏi – Đáp Theo Nhóm Người Hỏi</h1>
<p>Tổng hợp đối chiếu trực tiếp từ mã nguồn và <i>Bản Hỏi – Đáp theo từng nhóm người hỏi</i> (đã đồng bộ số liệu xác thực ngày 08/12/2026: lưới <code>123,7 m / 2,34 MB</code>, thủy lực <code>92,8 m</code>, <code>621 assertions</code>, tắt AI 1D).</p>

<div class="two-col">
  <div class="box">
    <div class="box-title">Hướng dẫn sử dụng 3 bước &amp; Tên nút chính (C1)</div>
    <ul>
      <li><b>Bước 1 – Chọn chế độ ở thanh trên:</b> Mở trên trình duyệt, chọn tab <b>Bản Đồ 3D</b> (mobile: <i>Bản Đồ</i>), <b>Bảng Giám Sát</b> (<i>Giám Sát</i>) hoặc <b>River Studio</b> (<i>Studio</i>).</li>
      <li><b>Bước 2 – Tìm vị trí (<code>SmartSearchBar</code>):</b> Gõ tên xã/phường/đặc khu (65 ĐVHC), tên trạm/hồ, hoặc nhập tọa độ <code>[lon, lat]</code> để bay camera tới điểm cần xem.</li>
      <li><b>Bước 3 – Bật lớp trên thanh phải (<code>RightToolstripDock</code>):</b> Chọn <i>Tái Hiện Lũ Lịch Sử (2017•2018•2025)</i>, <i>Mô Phỏng Kịch Bản Ngập Vật Lý (+1h..+6h)</i>, <i>GeoAI (RF 60 Cây)</i>, <i>Trạm Thủy Văn &amp; Hồ Chứa</i>, <i>Mặt Cắt Địa Hình 3D</i>, <i>SitRep</i> hoặc đổi nền (<i>Vệ Tinh 3D</i> / <i>Địa Hình Cao Độ</i> / <i>Đô Thị Nền Tối</i>).</li>
    </ul>
  </div>
  <div class="box">
    <div class="box-title">Chú giải màu trực quan &amp; Giải thích chỉ số (C2, C3, C8)</div>
    <ul>
      <li><b>Vùng ngập 3D (<code>WaterSurface3DLayer</code>):</b> Chuyển sắc theo 3 cấp độ sâu: <b>ngập nông</b> (<code>&lt; 0,5 m</code>), <b>ngập trung bình</b> (<code>0,5 – &lt; 1,5 m</code>), <b>ngập sâu</b> (<code>≥ 1,5 m</code>). Khi tua lũ lịch sử có công tắc tô <b>màu hồng–đỏ</b> cho vùng <b>mưa đọng trũng kín</b> (khác màu xanh nước sông tràn).</li>
      <li><b>Lớp chu kỳ lặp &amp; Trạm đo:</b> Đa giác <code>RP10 / RP50 / RP100</code> dùng xanh da trời / xanh biển sâu / xanh coban thẫm; trạm đo dùng <b>Cyan</b> (bình thường), <b>Vàng</b> (BĐ1), <b>Cam</b> (BĐ2), <b>Đỏ</b> (BĐ3).</li>
      <li><b>Chỉ số GeoAI (ví dụ <code>69% ± 19,2%</code>):</b> Là tỉ lệ bỏ phiếu của <b>60 cây quyết định</b> (vd. 51/60 cây) kèm độ phân tán <code>±</code>; chỉ phản ánh <i>mức nhạy cảm địa hình tương đối</i>, không phải xác suất hôm nay ngập. Nhà dân có thể ngập/không ngập khác bản đồ vì lưới 92,8–123,7 m không thấy cống nhỏ, hẻm hay đê kè cục bộ.</li>
    </ul>
  </div>
</div>

<table class="compact-table">
  <thead>
    <tr>
      <th style="width:14%">Nhóm hỏi</th>
      <th style="width:36%">Câu hỏi trọng tâm thường gặp</th>
      <th style="width:50%">Câu trả lời trung thực &amp; số liệu xác thực hiện hành (08/12/2026)</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><b>Nhóm A</b><br/>Giám khảo không chuyên</td>
      <td><b>A5–A7:</b> Đã thử lũ thật chưa? Tin đến đâu? Sao công khai con số thấp?</td>
      <td>Đã tái hiện 3 trận lũ 72h (Damrey 2017, Toraji 2018, 11/2025) và đối chiếu 2017 với ảnh SAR (IoU 9,4%–40,6%, xem mục 6.3). Độ tin cậy giảm nhanh sau <code>+3h..+6h</code>, không dùng quyết định sơ tán. Công khai điểm yếu vì công cụ liên quan an toàn không được giấu hạn chế.</td>
    </tr>
    <tr>
      <td><b>Nhóm B</b><br/>Giám khảo chuyên môn</td>
      <td><b>B4–B8:</b> Vì sao Precision RF 15,92%, AI 1D tắt, ngưỡng HAND 20 m &amp; chia dữ liệu thế nào?</td>
      <td>Chia không gian Bắc–Trung–Nam (cách 10–40 km) chống rò rỉ; tập Nam chỉ có 0,68% ô ngập nên Precision RF chỉ 15,92% (F1 0,224 vs luật cao độ ≤ 5 m đạt 0,222). AI 1D học từ chuỗi tổng hợp và NSE âm từ +24h nên đã <b>tắt khỏi giao diện</b>. Ngưỡng <code>HAND ≤ 20 m</code> là mức lọc thử nghiệm cắt sườn núi (chưa tối ưu tự động).</td>
    </tr>
    <tr>
      <td><b>Nhóm C</b><br/>Khách dùng thử</td>
      <td><b>C5–C9:</b> Dự báo tin mấy giờ? Có thu GPS, mất phí hay cần mạng không?</td>
      <td>Chỉ mở khóa vật lý tới <b>+6 giờ</b> (tin nhất 1–3 giờ đầu). Miễn phí học tập/phi thương mại; không thu thập GPS (hiện tắt hỏi GPS; nếu bật chỉ xử lý cục bộ RAM). Cần mạng để lấy <code>Open-Meteo</code> (làm mới mỗi 15–60 phút trong IndexedDB).</td>
    </tr>
    <tr>
      <td><b>Nhóm D</b><br/>Phản biện hóc búa</td>
      <td><b>D1–D5:</b> Xử lý rủi ro báo nhầm "không ngập", 1 trận bão 2017 &amp; thông điệp chính?</td>
      <td>Recall GeoAI mới đạt 37,56% (bỏ sót cao) nên bắt buộc gắn <code>SimulationSafetyDisclaimer</code> và bỏ chữ <i>"An toàn"</i>. Thừa nhận 1 trận bão chưa đủ tổng quát hóa và rủi ro vòng lặp ở 7 rốn lũ RP50. Thông điệp: <i>"Giúp nhìn thấy nguy cơ lũ tại quê mình, và chỉ rõ khi nào không nên tin."</i></td>
    </tr>
  </tbody>
</table>

<p class="small-note" style="margin-top:2pt;">
  <b>Hạng mục cần tác giả điền bổ sung khi công bố rộng rãi:</b> (1) Đường dẫn triển khai công khai chính thức (nếu xuất bản); (2) Địa chỉ email/biểu mẫu tiếp nhận góp ý người dùng; (3) Ảnh hoặc mốc ngập thực địa đối chứng từ người dân/báo chí địa phương (hiện kho mã chưa lưu).
</p>

<h2>Lệnh tái lập &amp; kiểm chứng nhanh (Windows PowerShell)</h2>
<table class="compact-table">
  <tbody>
    <tr><td style="width:37%; white-space:nowrap;"><code>npm.cmd run lint</code> &amp; <code>npm.cmd run build</code></td><td>Kiểm tra kiểu tĩnh TypeScript (0 lỗi) và đóng gói <code>dist/</code> (19,98 s, 0 cảnh báo, gói chính 137,27 kB gzip).</td></tr>
    <tr><td style="white-space:nowrap;"><code>npm.cmd run test:all</code></td><td>Chạy 21 phân hệ kiểm thử tự động (<b>621 assertions, 100% PASSED</b> trong 2,42 s).</td></tr>
    <tr><td style="white-space:nowrap;"><code>.\node_modules\.bin\tsx.cmd scripts/benchmark_device_latency.ts</code></td><td>Tái lập bảng đo độ trễ CPU &amp; nạp lạnh trên thiết bị hiện tại (ghi ra <code>reports/device_latency_benchmark.json</code>).</td></tr>
    <tr><td style="white-space:nowrap;"><code>python scripts/run_priority_validation.py</code> &amp; <code>run_extended_validation.py</code></td><td>Tái lập sai số hạ mẫu 123,7 m, kiểm toán 32 điểm, đối chiếu IoU 7 vùng/toàn tỉnh và kiểm định chéo học máy.</td></tr>
  </tbody>
</table>

<p class="small-note" style="margin-top:3pt; text-align:right;">
  Xác nhận đối chiếu trực tiếp từ mã nguồn, kết quả kiểm thử và kiểm định tại <code>d:\projects\FVM</code> — Ngày 08 tháng 12 năm 2026.
</p>

</body>
</html>
"""


def find_browser():
    for path in CHROME_CANDIDATES:
        if os.path.exists(path):
            return path
    return None


def main():
    with open(HTML_OUT, "w", encoding="utf-8") as f:
        f.write(HTML_CONTENT)
    print("Wrote B&W HTML:", HTML_OUT)

    browser = find_browser()
    if not browser:
        print("ERROR: Chrome/Edge not found for PDF rendering.", file=sys.stderr)
        sys.exit(1)

    file_url = "file:///" + HTML_OUT.replace("\\", "/")
    cmd = [
        browser,
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--no-pdf-header-footer",
        f"--print-to-pdf={PDF_OUT}",
        file_url,
    ]
    print("Rendering PDF with:", browser)
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print("STDERR:", res.stderr, file=sys.stderr)
        sys.exit(res.returncode)

    size_kb = os.path.getsize(PDF_OUT) / 1024.0
    print(f"Generated PDF: {PDF_OUT} ({size_kb:.1f} KB)")

    try:
        from pypdf import PdfReader
        reader = PdfReader(PDF_OUT)
        print(f"Total pages: {len(reader.pages)}")
        for idx, page in enumerate(reader.pages):
            txt = (page.extract_text() or "").strip()
            first_line = next((l.strip() for l in txt.splitlines() if l.strip()), "")
            print(f"  Page {idx + 1}: {len(txt)} chars | {first_line[:90]}")
    except Exception as exc:
        print("Could not inspect PDF with pypdf:", exc)


if __name__ == "__main__":
    main()
