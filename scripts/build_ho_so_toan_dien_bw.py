"""
scripts/build_ho_so_toan_dien_bw.py
Tao ban Ho so Toan dien Du an FVM 3D thu gon, toi uu in an trang den (100% B&W),
dong bo day du so lieu kiem thu & kiem dinh moi nhat ngay 06/12/2026.
"""

import html
import json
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
      content: "HỒ SƠ DỰ ÁN FVM 3D — KHÁNH HÒA & NINH THUẬN (BẢN IN TRẮNG ĐEN)";
      font-family: "Times New Roman", serif;
      font-size: 8.5pt;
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
    font-size: 9.7pt;
    line-height: 1.29;
    margin: 0;
    padding: 0;
    color: #000;
    background: #fff !important;
  }

  /* Header block - crisp B&W, no color or dark fill */
  .doc-header {
    border-top: 2.2pt solid #000;
    border-bottom: 1.2pt solid #000;
    padding: 8pt 0 7pt 0;
    margin-bottom: 8pt;
    text-align: center;
  }
  .doc-kicker {
    font-size: 9pt;
    font-weight: bold;
    letter-spacing: 0.6pt;
    text-transform: uppercase;
    margin-bottom: 3pt;
  }
  .doc-title {
    font-size: 15pt;
    font-weight: bold;
    line-height: 1.2;
    margin: 0 0 4pt 0;
    text-transform: uppercase;
  }
  .doc-subtitle {
    font-size: 10pt;
    font-style: italic;
    margin: 0 0 5pt 0;
  }
  .meta-line {
    font-size: 9.5pt;
    display: flex;
    justify-content: space-between;
    border-top: 0.5pt solid #000;
    padding-top: 4pt;
    margin-top: 4pt;
    text-align: left;
  }

  /* KPI strip - pure B&W bordered boxes */
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 6pt;
    margin: 7pt 0 9pt 0;
  }
  .kpi-box {
    border: 0.8pt solid #000;
    padding: 5pt 6pt;
    text-align: center;
  }
  .kpi-val {
    font-size: 11.5pt;
    font-weight: bold;
    display: block;
    margin-bottom: 1.5pt;
  }
  .kpi-lbl {
    font-size: 8.5pt;
    line-height: 1.2;
    display: block;
  }

  h1 {
    font-size: 11pt;
    font-weight: bold;
    text-transform: uppercase;
    border-bottom: 1pt solid #000;
    padding-bottom: 1.5pt;
    margin: 9pt 0 4pt 0;
    page-break-after: avoid;
    break-after: avoid;
  }
  h2 {
    font-size: 10pt;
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
    font-size: 8.8pt;
    background: #f2f2f2 !important;
    padding: 0 2pt;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    margin: 5pt 0 7pt 0;
    font-size: 9pt;
    line-height: 1.28;
  }
  th, td {
    border: 0.6pt solid #000;
    padding: 3.2pt 4.5pt;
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
    padding: 5pt 7pt;
    margin: 6pt 0;
    font-size: 9.8pt;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .formula {
    border: 0.5pt dashed #000;
    padding: 4pt 7pt;
    margin: 4pt 0 5pt 0;
    font-family: "Times New Roman", serif;
    font-size: 10pt;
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
    padding: 5pt 6.5pt;
    break-inside: avoid;
  }
  .box-title {
    font-weight: bold;
    font-size: 9.8pt;
    border-bottom: 0.5pt solid #000;
    padding-bottom: 2pt;
    margin-bottom: 3.5pt;
  }

  .diagram-wrap {
    border: 0.6pt solid #000;
    padding: 5pt;
    margin: 5pt 0 7pt 0;
    text-align: center;
    break-inside: avoid;
  }
  .caption {
    font-size: 8.8pt;
    font-style: italic;
    margin-top: 3pt;
    text-align: center;
  }

  .compact-table td, .compact-table th {
    padding: 2pt 3.5pt;
    font-size: 8.3pt;
  }
  .small-note {
    font-size: 8.8pt;
    font-style: italic;
  }
</style>
</head>
<body>

<div class="doc-header">
  <div class="doc-kicker">Hồ sơ Kỹ thuật &amp; Khoa học Thu gọn (Bản In Trắng Đen) • Cuộc thi KHKT 2026</div>
  <div class="doc-title">Hệ thống Bản đồ 3D Thủy văn, Địa hình, GeoAI &amp; Mô phỏng Ngập lụt FVM 3D</div>
  <div class="doc-subtitle">Khu vực liên lưu vực Khánh Hòa – Ninh Thuận (Tỉnh Khánh Hòa mới theo NQ 202/2025/QH15 &amp; 1667/NQ-UBTVQH15)</div>
  <div class="meta-line">
    <span><b>Tác giả:</b> Võ Nguyễn Hoàng Anh</span>
    <span><b>GVHD:</b> Nguyễn Thị Hồng Gấm</span>
    <span><b>Cập nhật xác thực:</b> 06/12/2026</span>
  </div>
</div>

<div class="kpi-grid">
  <div class="kpi-box">
    <span class="kpi-val">21 / 21 PASSED</span>
    <span class="kpi-lbl">597 assertions tự động • 0 lỗi TS • 0 cảnh báo build</span>
  </div>
  <div class="kpi-box">
    <span class="kpi-val">1,94 MB / 0,00032 ms</span>
    <span class="kpi-lbl">Dual-DEM 362.781 điểm • Tra cứu 5.000 mẫu (seed 2026)</span>
  </div>
  <div class="kpi-box">
    <span class="kpi-val">118,55 kB gzip</span>
    <span class="kpi-lbl">Gói chính sau lazy-load (-49%) • 65 ĐVHC • 32 trạm/hồ</span>
  </div>
  <div class="kpi-box">
    <span class="kpi-val">0,53 ms / 0,13 ms</span>
    <span class="kpi-lbl">Suy luận GeoAI RF 60 cây &amp; AI 1D 12 trạm trên trình duyệt</span>
  </div>
</div>

<div class="callout">
  <b>Tóm tắt điều hành &amp; Phạm vi an toàn:</b> <b>FVM 3D</b> là ứng dụng WebGIS 3D thuần trình duyệt (React 19, TypeScript 5.7, MapLibre GL JS v5.2) hợp nhất địa hình trần Dual-DEM (FABDEM/NASADEM), đo sâu ven bờ GEBCO 2026, mạng sông phân cấp Strahler, 32 trạm/hồ chứa, khí tượng trực tiếp Open-Meteo, mô phỏng ngập 4D, mô-đun học máy (GeoAI Random Forest 60 cây &amp; AI 1D 96 giờ) và xưởng số hóa sông suối. Toàn bộ kịch bản ngập và đầu ra học máy phục vụ <b>nghiên cứu, giáo dục và trực quan hóa</b>, <b>không thay thế bản tin cảnh báo chính thức hay quyết định sơ tán của cơ quan có thẩm quyền</b>.
</div>

<h1>1. Bối cảnh Địa lý, Vấn đề &amp; Mục tiêu Khoa học</h1>
<p>Không gian liên lưu vực Khánh Hòa – Ninh Thuận (từ 01/07/2025 hợp nhất thành tỉnh Khánh Hòa mới với <b>65 đơn vị hành chính cấp cơ sở</b>: 48 xã, 16 phường, 1 đặc khu Trường Sa; diện tích &gt; 8.500 km², &gt; 490 km bờ biển; khung 108,517°–109,669° Đ, 11,299°–12,850° B) có địa hình chuyển dốc đột ngột từ dãy Trường Sơn Nam (Hòn Giao &gt; 2.000 m, Hòn Bà 1.578 m, VQG Phước Bình) xuống đồng bằng hẹp (Nha Trang, Diên Khánh, Ninh Hòa, Phan Rang). Chiều dài sông ngắn (Sông Cái Nha Trang, Sông Dinh, Sông Cái Phan Rang, Sông Lu) khiến thời gian tập trung lũ chỉ 3–6 giờ; khi mưa cực đoan kết hợp xả hồ và triều cường sẽ gây ngập sâu hạ lưu.</p>

<div class="two-col">
  <div class="box">
    <div class="box-title">Mục tiêu kỹ thuật &amp; khoa học</div>
    <ul>
      <li>Nén Dual-DEM &lt; 3,0 MB, độ trễ truy vấn &lt; 0,01 ms/lượt.</li>
      <li>Xây dựng kiến trúc 3 tầng sạch (0 lỗi TypeScript, 0 cảnh báo build, chống XSS, có <code>AppErrorBoundary</code>).</li>
      <li>Tích hợp thuật toán địa hình – thủy lực (song tuyến tính, SCS-CN, Manning 1D, HAND 2D, Priority-Flood), học máy và xưởng biên tập sông suối.</li>
      <li>Kiểm thử tự động 21 phân hệ và kiểm định định lượng trung thực mọi giới hạn mô hình.</li>
    </ul>
  </div>
  <div class="box">
    <div class="box-title">Giả thuyết &amp; Phân định phần việc</div>
    <ul>
      <li><b>Giả thuyết 1 (Hiệu năng):</b> Dual-DEM Int16 Base64 nạp RAM + kiến trúc 3 tầng cho phép trực quan hóa 3D và suy luận thời gian thực trên trình duyệt.</li>
      <li><b>Giả thuyết 2 (Độ tin cậy dự báo):</b> Học máy trên dữ liệu mở/tổng hợp phản ánh tốt xu hướng không gian và dự báo ngắn hạn (+1h..+3h), nhưng chưa đủ xác nhận dự báo nghiệp vụ tầm xa nếu thiếu chuỗi thực đo nhiều năm và lịch xả hồ.</li>
      <li><b>Phân định:</b> Nguồn mở quốc tế dùng làm tài nguyên đầu vào; tác giả thiết kế kiến trúc, tiền xử lý dữ liệu, lập trình web/thuật toán và kiểm định.</li>
    </ul>
  </div>
</div>

<h1>2. Kiến trúc 3 Tầng, Công nghệ &amp; Luồng Xử lý Hệ thống</h1>
<p>Hệ thống áp dụng kiến trúc <b>Clean 3-Tier</b> nhằm tách biệt tầng dữ liệu, tầng mô hình/dịch vụ và tầng trình diễn WebGL 3D. Trạng thái dùng chung được quản lý qua <code>appStore</code> theo chuẩn React <code>useSyncExternalStore</code>; toàn bộ ứng dụng được bảo vệ bởi <code>AppErrorBoundary</code>; 7 hộp thoại nặng (gồm <code>GeoAIWorkbenchModal</code> và <code>RiverEditorStudioModal</code>) được nạp lười (<code>React.lazy</code>) giúp giảm gói tải đầu từ 988,28 kB xuống 413,84 kB (118,55 kB gzip).</p>

<div class="diagram-wrap">
  <svg width="100%" height="96" viewBox="0 0 720 96" xmlns="http://www.w3.org/2000/svg">
    <rect x="6" y="10" width="212" height="76" fill="#fff" stroke="#000" stroke-width="1.2"/>
    <rect x="6" y="10" width="212" height="19" fill="#efefef" stroke="#000" stroke-width="1"/>
    <text x="112" y="23" font-family="Times New Roman" font-size="10.5" font-weight="bold" text-anchor="middle">1. TẦNG DỮ LIỆU &amp; BỘ ĐỆM</text>
    <text x="14" y="42" font-family="Times New Roman" font-size="9.5">• Dual-DEM Int16 Base64 (1,94 MB)</text>
    <text x="14" y="55" font-family="Times New Roman" font-size="9.5">• Hydro Raster 92m, GEBCO, 65 ĐVHC</text>
    <text x="14" y="68" font-family="Times New Roman" font-size="9.5">• 32 Trạm/Hồ, Open-Meteo Live API</text>
    <text x="14" y="80" font-family="Times New Roman" font-size="9.5">• OfflineCache (IndexedDB + RAM TTL)</text>

    <line x1="218" y1="48" x2="250" y2="48" stroke="#000" stroke-width="1.2"/>
    <polygon points="250,48 243,44 243,52" fill="#000"/>

    <rect x="252" y="10" width="216" height="76" fill="#fff" stroke="#000" stroke-width="1.2"/>
    <rect x="252" y="10" width="216" height="19" fill="#efefef" stroke="#000" stroke-width="1"/>
    <text x="360" y="23" font-family="Times New Roman" font-size="10.5" font-weight="bold" text-anchor="middle">2. TẦNG MÔ HÌNH &amp; DỊCH VỤ</text>
    <text x="260" y="42" font-family="Times New Roman" font-size="9.5">• Song tuyến tính, SCS-CN, Manning 1D</text>
    <text x="260" y="55" font-family="Times New Roman" font-size="9.5">• HAND 2D (&lt;=20m) &amp; Priority-Flood</text>
    <text x="260" y="68" font-family="Times New Roman" font-size="9.5">• GeoAI RF 60 cây &amp; AI 1D 12 trạm 96h</text>
    <text x="260" y="80" font-family="Times New Roman" font-size="9.5">• appStore (useSyncExternalStore)</text>

    <line x1="468" y1="48" x2="500" y2="48" stroke="#000" stroke-width="1.2"/>
    <polygon points="500,48 493,44 493,52" fill="#000"/>

    <rect x="502" y="10" width="212" height="76" fill="#fff" stroke="#000" stroke-width="1.2"/>
    <rect x="502" y="10" width="212" height="19" fill="#efefef" stroke="#000" stroke-width="1"/>
    <text x="608" y="23" font-family="Times New Roman" font-size="10.5" font-weight="bold" text-anchor="middle">3. TẦNG TRÌNH DIỄN WEBGL 3D</text>
    <text x="510" y="42" font-family="Times New Roman" font-size="9.5">• MapLibre GL v5.2 + khanhhoa-dem://</text>
    <text x="510" y="55" font-family="Times New Roman" font-size="9.5">• 9 Map Controllers + WaterSurface3D</text>
    <text x="510" y="68" font-family="Times New Roman" font-size="9.5">• HUD Cao độ/Thời tiết, SitRep A4, GPS</text>
    <text x="510" y="80" font-family="Times New Roman" font-size="9.5">• River Studio &amp; AppErrorBoundary</text>
  </svg>
  <div class="caption">Hình 1: Kiến trúc 3 tầng sạch (Clean 3-Tier) và luồng dữ liệu một chiều trong hệ thống FVM 3D.</div>
</div>

<table>
  <thead>
    <tr>
      <th style="width:22%">Thành phần công nghệ</th>
      <th style="width:26%">Phiên bản / Công cụ</th>
      <th style="width:52%">Vai trò cốt lõi trong dự án</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><b>Giao diện &amp; Kiểu tĩnh</b></td>
      <td>React 19, TypeScript 5.7, Tailwind CSS v4, Vite 6.4</td>
      <td>Dựng UI/HUD 3D, kiểm tra kiểu nghiêm ngặt (<code>strict: true</code>), tách chunk lười các modal nặng, build 0 cảnh báo.</td>
    </tr>
    <tr>
      <td><b>Đồ họa WebGIS 3D</b></td>
      <td>MapLibre GL JS v5.2 (WebGL2)</td>
      <td>Hiển thị địa hình 3D Terrain-RGB, 9 bộ điều khiển lớp, lớp mặt nước WebGL2, chiếu sáng thiên văn 6 pha, 3 chế độ nền.</td>
    </tr>
    <tr>
      <td><b>Tiền xử lý &amp; Học máy</b></td>
      <td>Python 3.11, NumPy, Pandas, Scikit-Learn 1.9, SciPy</td>
      <td>Xử lý GeoTIFF FABDEM/NASADEM, nén raster thủy văn 92 m, huấn luyện GeoAI Random Forest &amp; AI 1D, chạy kiểm định ưu tiên.</td>
    </tr>
    <tr>
      <td><b>Kiểm thử &amp; Xác thực</b></td>
      <td><code>tsx</code>, <code>test_all_features.ts</code>, <code>run_priority_validation.py</code></td>
      <td>Tự động hóa 21 phân hệ (597 khẳng định), đo benchmark độ trễ tái lập (<code>seed=2026</code>), kiểm toán DEM/trạm/hồ/IoU SAR.</td>
    </tr>
  </tbody>
</table>

<h1>3. Hệ sinh thái Dữ liệu Địa không gian &amp; Mạng Quan trắc</h1>
<p>Toàn bộ lớp dữ liệu được quy chiếu về hệ tọa độ WGS84 (<code>EPSG:4326</code>). Các tệp ranh giới thô chưa dùng trên web (~3,05 MB) đã được di dời sang <code>data/raw/</code>, đồng thời 3 cặp tệp trạm/hồ trong <code>public/data/</code> và <code>public/data/stations/</code> đã được đồng bộ byte-for-byte kèm trường nguồn tham khảo (<code>source</code>) cho toàn bộ 32 điểm quan trắc.</p>

<table>
  <thead>
    <tr>
      <th style="width:18%">Nhóm dữ liệu</th>
      <th style="width:22%">Nguồn tham khảo</th>
      <th style="width:42%">Quy mô, xử lý &amp; dung lượng chính</th>
      <th style="width:18%">Bản chất</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><b>Dual-DEM web</b></td>
      <td>FABDEM v1.2 DTM &amp; NASADEM 30 m</td>
      <td>Lưới 699 × 519 (362.781 điểm), hạ mẫu 8× (~247,4 m), Int16 Base64 (<b>1,94 MB</b>); cao độ −1 đến 2.242 m.</td>
      <td>Viễn thám chuẩn hóa</td>
    </tr>
    <tr>
      <td><b>Hydro Raster 92 m</b></td>
      <td>FABDEM 30 m + RiverATLAS</td>
      <td><code>fvm_hydro_raster_90m.bin.gz</code> (3,51 MB), giải nén <code>DecompressionStream</code>, phục vụ Priority-Flood 2-Pass.</td>
      <td>Raster thủy lực nén</td>
    </tr>
    <tr>
      <td><b>Thủy hệ &amp; Đo sâu</b></td>
      <td>RiverATLAS, LakeATLAS, GEBCO 2026</td>
      <td>Mạng sông phân cấp Strahler 1–5 (1,53 MB); 5 mặt cắt đáy sông; 5 vịnh/đầm biển (Nha Trang −51 m, Vân Phong −45 m), 944 điểm đo sâu.</td>
      <td>Nền + trắc đạc biển</td>
    </tr>
    <tr>
      <td><b>Khí tượng &amp; Lịch sử</b></td>
      <td>Open-Meteo API, Lũ 2017/2018/2025, Sentinel-1 SAR</td>
      <td>Thời tiết trực tiếp 11 khu vực; tái hiện 3 trận lũ lịch sử 72 giờ (Damrey 2017, Toraji 2018, Kỷ lục 11/2025); 4 đa giác SAR (diện tích ròng thống kê 96,85 km², diện tích bao đơn giản hóa 134,03 km²).</td>
      <td>API live + lịch sử</td>
    </tr>
    <tr>
      <td><b>Hành chính &amp; Ứng phó</b></td>
      <td>NQ 202/2025/QH15 &amp; 1667/NQ-UBTVQH15</td>
      <td>65 ĐVHC tỉnh Khánh Hòa mới (48 xã, 16 phường, 1 đặc khu Trường Sa); 20 POI xung yếu; 11 điểm trú ẩn (31.300 người), 7 hành lang sơ tán.</td>
      <td>Hành chính &amp; danh mục</td>
    </tr>
  </tbody>
</table>

<p class="small-note">Ghi chú mạng quan trắc: 9 trạm thủy văn nền (Đồng Trăng, Ninh Hòa, Diên Khánh, Vĩnh Phương, Phan Rang, Tân Mỹ, Phước Hà, Ba Tháp, Quán Thẻ) cùng 13 trạm đo mưa (Hòn Bà, Khánh Vĩnh, Khánh Sơn, Nha Trang, Cam Ranh, Vạn Ninh...) tạo thành mạng 32 điểm giám sát liên tỉnh.</p>

<h1>4. Cơ sở Toán học, Thủy lực &amp; Công cụ Chuyên biệt</h1>
<ol>
  <li><b>Nội suy cao độ song tuyến tính &amp; Mặt cắt 3D:</b> Từ 4 nút lưới Dual-DEM lân cận <i>h</i><sub>00</sub>, <i>h</i><sub>10</sub>, <i>h</i><sub>01</sub>, <i>h</i><sub>11</sub> với độ lệch chuẩn hóa <i>d<sub>x</sub></i>, <i>d<sub>y</sub></i> &isin; [0, 1]:
    <div class="formula"><i>h</i>(<i>d<sub>x</sub></i>, <i>d<sub>y</sub></i>) = (1 &minus; <i>d<sub>y</sub></i>)[(1 &minus; <i>d<sub>x</sub></i>)<i>h</i><sub>00</sub> + <i>d<sub>x</sub></i><i>h</i><sub>10</sub>] + <i>d<sub>y</sub></i>[(1 &minus; <i>d<sub>x</sub></i>)<i>h</i><sub>01</sub> + <i>d<sub>x</sub></i><i>h</i><sub>11</sub>]</div>
    Hỗ trợ dựng trắc diện 50 điểm dọc 4 hành lang thoát lũ (108 km) hoặc tuyến tùy vẽ, phát hiện túi trũng ngập và xuất CSV/JSON.
  </li>
  <li><b>Dòng chảy mặt SCS-CN &amp; Thủy lực hở Manning 1D:</b> Với lượng mưa <i>P</i> (mm) và chỉ số đường cong <i>CN</i>, tiềm năng giữ nước tối đa <i>S</i> = 25400/<i>CN</i> &minus; 254; dòng chảy trực tiếp <i>Q</i> = (<i>P</i> &minus; 0,2<i>S</i>)² / (<i>P</i> + 0,8<i>S</i>) khi <i>P</i> &gt; 0,2<i>S</i> (ngược lại <i>Q</i> = 0). Tại 5 mặt cắt lòng sông, lưu lượng tính theo Manning 1D: <i>Q</i> = (1/<i>n</i>) &middot; <i>A</i> &middot; <i>R</i><sup>2/3</sup> &middot; <i>S</i><sub>0</sub><sup>1/2</sup> với bán kính thủy lực <i>R</i> = <i>A</i> / <i>P<sub>w</sub></i>.</li>
  <li><b>Nội suy mặt nước HAND 2D &amp; Priority-Flood 2-Pass:</b> Bộ nội suy HAND 2D tính cao trình mặt nước (WSE) dọc 4 hành lang sông rồi trừ cao độ DEM kèm mặt nạ lọc <code>HAND &le; 20 m</code> để triệt tiêu ngập ảo trên sườn núi. Động cơ <code>HydroFloodSpreadEngine</code> quét liên thông 2 lượt trên lưới ~92,8 m (<code>289.546</code> ô đồng bằng nối thông + <code>39.616</code> ô tụ mưa trũng kín <code>pluvialCapDm</code>) nhằm loại trừ hố trũng cô lập vô căn cứ và phân tách rõ tràn sông với mưa đọng nội đô.</li>
  <li><b>Tái hiện Lũ Lịch Sử 3D (2017 &bull; 2018 &bull; 2025) &amp; Tối ưu Điện thoại (&lt; 640 px):</b> Bảng <code>HistoricalFloodReplayPanel</code> cho phép tua <code>0h &rarr; 72h</code> (<code>0,5&times;/1&times;/2&times;</code>) cho Damrey 2017 (thiên tràn sông, Đồng Trăng 12,18 m), Toraji 2018 (mưa đọng đô thị Nha Trang 235 mm/3h) và Lũ 11/2025 (kết hợp cực đoan, Đồng Trăng 13,14 m), kèm nút tách màu trũng mưa đọng (hồng-đỏ) và bay camera tới điểm ngập trọng điểm. Trên điện thoại (&lt; 640 px), giao diện rút gọn thanh điều hướng, thu gọn bảng <code>Open-Meteo</code> thành nút nhanh và áp dụng cơ chế đơn nhiệm (<code>clearOtherMobileFeatures</code>) tránh chồng lấp bản đồ.</li>
  <li><b>Giao thức <code>khanhhoa-dem://</code> &amp; Chiếu sáng 6 pha:</b> Giữ nguyên 100% độ cao 3D bên trong tỉnh Khánh Hòa mới và thay toàn bộ mảnh ngoài ranh giới bằng Flat DEM Tile 0,0 m (853 byte, nạp trong 0,0001 ms), đồng thời tắt sương mù mặt đất để làm nổi bật sa bàn 3D.</li>
  <li><b>Cảnh báo cuốn trôi, Định vị GPS &amp; FVM River Editor Studio:</b> Đánh giá nguy cơ cuốn trôi <i>v &times; h</i> tại 20 POI xung yếu, tìm điểm trú ẩn gần nhất theo Haversine; quét ngập 8 hướng bán kính 1–3 km khi người dùng cấp quyền GPS tường minh (<code>Opt-in</code>); xưởng số hóa sông suối hỗ trợ bắt đáy thung lũng DEM trong bán kính 45 m, làm mượt Catmull-Rom bảo toàn cao độ <i>Z</i>, tẩy xóa/khôi phục và xuất/nhập GeoJSON nạp nóng vào WebGL.</li>
</ol>

<h2>4.1. Giải thích dễ hiểu các thuật toán cốt lõi (Nguyên lý – Cách hoạt động – Mục đích)</h2>
<div class="callout"><b>Chuỗi mô phỏng vật lý:</b> Mưa dự báo (ECMWF / GFS / ICON) &rarr; <b>SCS-CN</b> (lượng nước chảy tràn) &rarr; <b>Muskingum</b> (dẫn lũ theo dòng sông) &rarr; <b>Manning 1D</b> (lưu lượng &rarr; mực nước, so ngưỡng BĐ1/BĐ2/BĐ3) &rarr; <b>HAND 2D + Priority-Flood</b> (bản đồ vùng ngập &amp; độ sâu). Song song, <b>GeoAI Random Forest</b> đánh giá mức dễ bị ngập theo địa hình.</div>

<table class="compact-table">
  <thead>
    <tr>
      <th style="width:13%">Thuật toán</th>
      <th style="width:25%">Nguyên lý hoạt động</th>
      <th style="width:37%">Cách thức hoạt động</th>
      <th style="width:25%">Mục đích trong dự án</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><b>Random Forest</b> (Rừng ngẫu nhiên)</td>
      <td>Nhiều cây quyết định cùng dự đoán rồi gộp kết quả; đông cây thì lỗi của từng cây bù trừ nhau nên chính xác hơn một cây.</td>
      <td>(1) Mỗi cây học trên một phần dữ liệu lấy ngẫu nhiên, mỗi lần tách nhánh chỉ xét một số đặc trưng ngẫu nhiên; (2) mỗi cây hỏi lần lượt các câu dạng "cao độ &le; 5 m?", "cách sông &le; 200 m?"… đến khi ra kết quả; (3) lấy trung bình xác suất của 60 cây và so với ngưỡng 0,55.</td>
      <td>Dự đoán một vị trí ở Khánh Hòa – Ninh Thuận có dễ bị ngập không, dựa trên 4 yếu tố: cao độ, độ dốc, khoảng cách tới sông và HAND (FABDEM &amp; RiverATLAS).</td>
    </tr>
    <tr>
      <td><b>HAND 2D</b> (Height Above Nearest Drainage)</td>
      <td>Nước lũ dâng từ sông lên; vị trí nào thấp hơn mặt nước sông gần đó thì bị ngập, càng cao so với lòng sông càng khó ngập.</td>
      <td>(1) Lấy cao độ mặt đất từ DEM; (2) tìm đoạn sông gần nhất, nội suy mực nước mặt sông (WSE) từ các trạm; (3) HAND = cao độ mặt đất &minus; cao độ đáy sông; (4) nếu HAND &le; 20 m và có đường nước nối thông với sông thì độ sâu ngập = WSE &minus; mặt đất, ngược lại là khô; (5) phân loại: nông (&lt; 0,5 m), trung bình (&lt; 1,5 m), sâu (&ge; 1,5 m).</td>
      <td>Biến mực nước dự báo tại 12 trạm (AI 1D) thành bản đồ vùng ngập kèm độ sâu, khoảng 0,01 ms/điểm; ngưỡng 20 m loại bỏ "ngập ảo" trên sườn núi.</td>
    </tr>
    <tr>
      <td><b>SCS-CN</b> (Soil Conservation Service – Curve Number)</td>
      <td>Khi mưa, một phần nước ngấm vào đất hoặc đọng trên lá cây, chỉ phần còn lại chảy tràn xuống sông. Chỉ số CN (0–100) thể hiện mức không thấm của bề mặt: rừng CN thấp, bê tông CN cao.</td>
      <td>(1) Lượng nước đất giữ tối đa <i>S</i> = 25400/<i>CN</i> &minus; 254 (mm); (2) bỏ tổn thất ban đầu 0,2<i>S</i>; (3) <i>Q</i> = (<i>P</i> &minus; 0,2<i>S</i>)² / (<i>P</i> + 0,8<i>S</i>). Ví dụ <i>P</i> = 190 mm: rừng dốc (CN = 78) &rarr; <i>Q</i> &asymp; 125 mm; đô thị bê tông (CN = 88) &rarr; <i>Q</i> &asymp; 154 mm.</td>
      <td>Bước đầu tiên của chuỗi mô phỏng vật lý: đổi lượng mưa dự báo thành lượng nước chảy tràn đổ về sông.</td>
    </tr>
    <tr>
      <td><b>Manning 1D</b></td>
      <td>Lòng sông càng dốc, càng sâu, càng trơn thì nước chảy càng nhanh, lưu lượng càng lớn; làm ngược lại, biết lưu lượng <i>Q</i> sẽ suy ra mực nước <i>H</i>.</td>
      <td><i>Q</i> = (1/<i>n</i>)&middot;<i>A</i>&middot;<i>R</i><sup>2/3</sup>&middot;<i>S</i><sup>1/2</sup> (<i>n</i>: độ nhám 0,034–0,038; <i>A</i>: diện tích mặt cắt ướt; <i>R</i> = <i>A</i>/<i>P</i>: bán kính thủy lực; <i>S</i>: độ dốc đáy). Mỗi trạm có mặt cắt hình thang (bề rộng đáy, độ xoải bờ); nhận <i>Q</i> từ SCS-CN &rarr; Muskingum, thử dần độ sâu đến khi khớp <i>Q</i>, cộng cao độ đáy sông ra <i>H</i>, rồi so với BĐ1/BĐ2/BĐ3.</td>
      <td>Đổi lưu lượng (m³/s) thành mực nước (m) tại từng trạm; mực nước này được đưa sang HAND 2D để vẽ bản đồ ngập.</td>
    </tr>
    <tr>
      <td><b>Priority-Flood</b></td>
      <td>Nước luôn tràn vào chỗ thấp trước; một ô chỉ bị ngập nếu có đường nước nối liền tới sông. Hố trũng bị đồi/đê bao quanh không ngập dù thấp hơn mặt nước sông.</td>
      <td>(1) Chia bản đồ thành lưới ô ~92,8 m; (2) đưa ô sông (RiverATLAS) và hồ (LakeATLAS) vào hàng đợi ưu tiên, luôn lấy ô thấp nhất trước; (3) xét 8 ô hàng xóm, ghi lại ngưỡng tràn (nước phải dâng bao nhiêu mới tới được ô đó); (4) lặp đến hết lưới; (5) khi mô phỏng, ô bị ngập khi mực nước vượt ngưỡng tràn.</td>
      <td>Đi kèm HAND 2D để loại bỏ "ngập ảo" ở hố trũng cô lập, kiểm tra nước có thật sự chảy tới được vị trí đó, giúp bản đồ ngập sát thực tế hơn.</td>
    </tr>
  </tbody>
</table>

<table class="compact-table">
  <thead>
    <tr>
      <th style="width:13%">Cấp báo động</th>
      <th style="width:22%">Ý nghĩa</th>
      <th style="width:65%">Tình huống (QĐ 05/2020/QĐ-TTg; Manning 1D so mực nước <i>H</i> với 3 mốc cố định của từng trạm)</th>
    </tr>
  </thead>
  <tbody>
    <tr><td class="ctr"><b>BĐ1</b></td><td>Nước bắt đầu lên cao</td><td>Lũ mới hình thành, cần theo dõi.</td></tr>
    <tr><td class="ctr"><b>BĐ2</b></td><td>Nguy hiểm</td><td>Nước tràn bãi, ngập vùng trũng, cần chuẩn bị ứng phó.</td></tr>
    <tr><td class="ctr"><b>BĐ3</b></td><td>Rất nguy hiểm</td><td>Ngập diện rộng, đe dọa đê và khu dân cư, có thể phải sơ tán.</td></tr>
  </tbody>
</table>

<h2>4.2. Danh mục công thức tính toán (Công thức – Dữ liệu cần – Cách tính – Dùng để làm gì)</h2>
<table class="compact-table">
  <thead>
    <tr>
      <th style="width:4%">#</th>
      <th style="width:27%">Công thức</th>
      <th style="width:21%">Dữ liệu cần</th>
      <th style="width:28%">Mô tả cách tính</th>
      <th style="width:20%">Dùng để làm gì</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td class="ctr">1</td>
      <td><b>Nội suy song tuyến tính</b><br><i>h</i> = (1&minus;<i>d<sub>y</sub></i>)[(1&minus;<i>d<sub>x</sub></i>)<i>h</i><sub>00</sub> + <i>d<sub>x</sub>h</i><sub>10</sub>] + <i>d<sub>y</sub></i>[(1&minus;<i>d<sub>x</sub></i>)<i>h</i><sub>01</sub> + <i>d<sub>x</sub>h</i><sub>11</sub>]</td>
      <td>Lưới Dual-DEM 699 × 519 (FABDEM/NASADEM, ô ~247 m); tọa độ [Lon, Lat] cần tra.</td>
      <td>Đổi tọa độ sang vị trí hàng/cột thực trên lưới, lấy 4 nút bao quanh, <i>d<sub>x</sub></i>, <i>d<sub>y</sub></i> là phần lẻ (0–1); cao độ là trung bình có trọng số theo khoảng cách tới 4 nút.</td>
      <td>Tra cao độ tức thời (0,00032 ms) cho HUD, mặt cắt địa hình 3D, đặc trưng GeoAI và HAND.</td>
    </tr>
    <tr>
      <td class="ctr">2</td>
      <td><b>Độ dốc Horn 3×3</b><br>&part;<i>z</i>/&part;<i>x</i> = [(<i>z<sub>c</sub></i>+2<i>z<sub>f</sub></i>+<i>z<sub>i</sub></i>) &minus; (<i>z<sub>a</sub></i>+2<i>z<sub>d</sub></i>+<i>z<sub>g</sub></i>)] / (8&Delta;)<br>Độ dốc = arctan&radic;[(&part;<i>z</i>/&part;<i>x</i>)² + (&part;<i>z</i>/&part;<i>y</i>)²]</td>
      <td>Cửa sổ 3×3 ô cao độ DEM quanh điểm (<i>z<sub>a</sub></i>…<i>z<sub>i</sub></i>); kích thước ô &Delta; (m).</td>
      <td>Tính chênh cao theo hướng Đông – Tây và Bắc – Nam (ô giữa cạnh nhân trọng số 2), ghép hai thành phần thành góc dốc (độ).</td>
      <td>Đặc trưng <code>slope_deg</code> của GeoAI; nhận diện sườn dốc để bật cảnh báo sạt lở.</td>
    </tr>
    <tr>
      <td class="ctr">3</td>
      <td><b>Khoảng cách Haversine</b><br><i>d</i> = 2<i>R</i>&middot;arcsin&radic;[sin²(&Delta;&phi;/2) + cos&phi;<sub>1</sub>cos&phi;<sub>2</sub>sin²(&Delta;&lambda;/2)], <i>R</i> = 6.371 km</td>
      <td>Tọa độ 2 điểm (vĩ độ &phi;, kinh độ &lambda;) — vị trí người dùng/POI và điểm trú ẩn, trạm, sông.</td>
      <td>Đổi độ sang radian, tính khoảng cách cung tròn trên mặt cầu Trái Đất.</td>
      <td>Tìm điểm trú ẩn/trạm gần nhất, đo chiều dài tuyến sông vẽ trong River Studio.</td>
    </tr>
    <tr>
      <td class="ctr">4</td>
      <td><b>SCS-CN</b><br><i>S</i> = 25400/<i>CN</i> &minus; 254; <i>I<sub>a</sub></i> = 0,2<i>S</i><br><i>Q</i> = (<i>P</i> &minus; <i>I<sub>a</sub></i>)² / (<i>P</i> &minus; <i>I<sub>a</sub></i> + <i>S</i>) khi <i>P</i> &gt; <i>I<sub>a</sub></i>, ngược lại <i>Q</i> = 0</td>
      <td>Mưa tích lũy <i>P</i> (mm) từ Open-Meteo (ECMWF/GFS/ICON) và mưa tiền kỳ 24 h; chỉ số <i>CN</i> theo lớp phủ (mặc định 78).</td>
      <td>Cộng dồn mưa từng giờ, tính <i>Q</i> tích lũy; lượng chảy tràn của mỗi giờ = <i>Q</i>(giờ này) &minus; <i>Q</i>(giờ trước).</td>
      <td>Đổi lượng mưa thành lượng nước chảy tràn đổ về sông — bước 1 của chuỗi mô phỏng vật lý.</td>
    </tr>
    <tr>
      <td class="ctr">5</td>
      <td><b>Diễn toán Muskingum</b><br><i>O<sub>t</sub></i> = <i>C</i><sub>0</sub><i>I<sub>t</sub></i> + <i>C</i><sub>1</sub><i>I<sub>t&minus;1</sub></i> + <i>C</i><sub>2</sub><i>O<sub>t&minus;1</sub></i><br><i>D</i> = <i>K</i>(1&minus;<i>X</i>) + &Delta;<i>t</i>/2; <i>C</i><sub>0</sub> = (&Delta;<i>t</i>/2 &minus; <i>KX</i>)/<i>D</i>; <i>C</i><sub>1</sub> = (&Delta;<i>t</i>/2 + <i>KX</i>)/<i>D</i>; <i>C</i><sub>2</sub> = (<i>K</i>(1&minus;<i>X</i>) &minus; &Delta;<i>t</i>/2)/<i>D</i></td>
      <td>Chuỗi lưu lượng vào <i>I</i> (m³/s, từ SCS-CN quy đổi theo diện tích lưu vực + dòng chảy nền); hệ số trễ <i>K</i> (giờ) và hệ số nêm <i>X</i> (0,16–0,25) của từng nhánh sông.</td>
      <td>Chia bước thời gian con sao cho 2<i>KX</i> &le; &Delta;<i>t</i> để <i>C</i><sub>0</sub>, <i>C</i><sub>1</sub>, <i>C</i><sub>2</sub> &ge; 0 (bảo toàn khối lượng); lặp theo từng giờ để ra lưu lượng ra <i>O</i>.</td>
      <td>Mô tả con lũ di chuyển và bị làm "dẹt" dọc dòng sông, ra lưu lượng tại trạm theo thời gian.</td>
    </tr>
    <tr>
      <td class="ctr">6</td>
      <td><b>Manning 1D – mặt cắt hình thang</b><br><i>A</i> = (<i>b</i> + <i>zh</i>)<i>h</i>; <i>P<sub>w</sub></i> = <i>b</i> + 2<i>h</i>&radic;(1+<i>z</i>²); <i>R</i> = <i>A</i>/<i>P<sub>w</sub></i><br><i>v</i> = (1/<i>n</i>)<i>R</i><sup>2/3</sup><i>S</i><sub>0</sub><sup>1/2</sup>; <i>Q</i> = <i>A</i>&middot;<i>v</i></td>
      <td>Lưu lượng <i>Q</i> từ Muskingum; bề rộng đáy <i>b</i> (28–118 m), độ xoải bờ <i>z</i> (1,8–3,2), độ nhám <i>n</i> (0,034–0,038), độ dốc đáy <i>S</i><sub>0</sub> của 12 trạm.</td>
      <td>Giải ngược bằng phương pháp chia đôi 30 vòng trên khoảng độ sâu [0,05; 28] m: thử <i>h</i>, tính <i>Q</i>(<i>h</i>), thu hẹp khoảng đến khi khớp <i>Q</i>; mực nước <i>H</i> = cao độ "0" của trạm + <i>h</i>.</td>
      <td>Đổi lưu lượng (m³/s) thành mực nước (m) và vận tốc dòng chảy <i>v</i> tại từng trạm.</td>
    </tr>
    <tr>
      <td class="ctr">7</td>
      <td><b>Phân cấp báo động</b><br><i>H</i> &ge; RP100 &rarr; vượt lũ 100 năm; <i>H</i> &ge; BĐ3 &rarr; BĐ3; <i>H</i> &ge; BĐ2 &rarr; BĐ2; <i>H</i> &ge; BĐ1 &rarr; BĐ1</td>
      <td>Mực nước <i>H</i> (Manning hoặc AI 1D); 3 mốc BĐ1/BĐ2/BĐ3 theo QĐ 05/2020/QĐ-TTg và mực RP100 của từng trạm.</td>
      <td>So sánh lần lượt từ mốc cao nhất xuống mốc thấp nhất.</td>
      <td>Tô màu cảnh báo cho trạm, đưa vào báo cáo SitRep.</td>
    </tr>
    <tr>
      <td class="ctr">8</td>
      <td><b>HAND &amp; độ sâu ngập</b><br>HAND = <i>Z</i><sub>DEM</sub> &minus; <i>Z</i><sub>đáy sông</sub><br><i>h</i>(<i>x</i>,<i>y</i>) = max(0, WSE &minus; <i>Z</i><sub>DEM</sub>) khi HAND &le; 20 m và ô nối thông với sông</td>
      <td>Cao độ DEM tại điểm; 4 hành lang sông; mực nước các trạm (từ AI 1D/Manning) và cao độ đáy sông.</td>
      <td>Tìm hành lang sông gần nhất, nội suy có trọng số mực nước mặt (WSE) và cao độ đáy từ các trạm; tính HAND; nếu đạt ngưỡng và được Priority-Flood xác nhận nối thông thì tính độ sâu; phân lớp nông &lt; 0,5 m, trung bình &lt; 1,5 m, sâu &ge; 1,5 m.</td>
      <td>Biến mực nước tại trạm thành bản đồ vùng ngập và độ sâu trên toàn khu vực (~0,01 ms/điểm).</td>
    </tr>
    <tr>
      <td class="ctr">9</td>
      <td><b>Priority-Flood (ngưỡng tràn)</b><br>Ngưỡng(ô kề) = max(Ngưỡng(ô đang xét), <i>Z</i>(ô kề)); ô ngập khi mực nước dâng &gt; ngưỡng tràn của ô</td>
      <td>Lưới raster thủy văn ~92,8 m (FABDEM 30 m); ô sông RiverATLAS và hồ LakeATLAS làm ô gốc.</td>
      <td>Đưa ô sông/hồ vào hàng đợi ưu tiên (luôn lấy ô thấp nhất), lan sang 8 ô kề và ghi ngưỡng tràn; làm 2 lượt để loại các hố trũng cô lập.</td>
      <td>Kiểm tra nước có thật sự chảy tới ô đó không, loại bỏ "ngập ảo" của HAND.</td>
    </tr>
    <tr>
      <td class="ctr">10</td>
      <td><b>Random Forest – gộp xác suất</b><br><i>p</i> = (1/<i>N</i>)&Sigma;<i>p<sub>i</sub></i>; &sigma; = &radic;[(1/<i>N</i>)&Sigma;<i>p<sub>i</sub></i>² &minus; <i>p</i>²]<br>Ngập khi <i>p</i> &ge; 0,55</td>
      <td>4 đặc trưng: cao độ, độ dốc, khoảng cách tới sông Strahler &ge; 3, HAND; 60 cây đã huấn luyện (nhãn Sentinel-1 SAR bão Damrey 2017).</td>
      <td>Cho vector 4 đặc trưng đi qua từng cây (so "đặc trưng &le; ngưỡng" để rẽ trái/phải) tới lá lấy <i>p<sub>i</sub></i>; tính trung bình, độ lệch chuẩn và số cây có <i>p<sub>i</sub></i> &ge; 0,5.</td>
      <td>Đánh giá mức dễ bị ngập của một vị trí và độ bất định của dự đoán (Workbench GeoAI).</td>
    </tr>
    <tr>
      <td class="ctr">11</td>
      <td><b>Chỉ số cuốn trôi</b><br><i>HI</i> = <i>v</i> &times; <i>h</i> (m²/s)<br>Sơ tán khi <i>v</i>&times;<i>h</i> &ge; 0,64 hoặc <i>h</i> &ge; 0,8 m; cảnh giác khi <i>v</i>&times;<i>h</i> &ge; 0,3 hoặc <i>h</i> &ge; 0,4 m</td>
      <td>Độ sâu ngập <i>h</i> (HAND) và vận tốc dòng <i>v</i> (Manning hoặc theo cấp độ sâu) tại 20 POI xung yếu.</td>
      <td>Nhân vận tốc với độ sâu, so với các ngưỡng an toàn cho người đi bộ/xe máy.</td>
      <td>Cảnh báo nguy cơ bị cuốn trôi, khuyến nghị sơ tán và chỉ đường tới điểm trú ẩn.</td>
    </tr>
    <tr>
      <td class="ctr">12</td>
      <td><b>Bù sai số AI 1D</b><br><i>H</i><sub>hiệu chỉnh</sub>(<i>t</i>) = <i>H</i><sub>dự báo</sub>(<i>t</i>) + <i>e</i><sub>0</sub>&middot;exp(&minus;0,045<i>t</i>)</td>
      <td>Mực nước dự báo của mô hình ở tầm <i>t</i> giờ; sai số <i>e</i><sub>0</sub> = mực nước thực đo &minus; mô hình tại thời điểm hiện tại.</td>
      <td>Cộng sai số hiện tại vào dự báo, giảm dần theo hàm mũ: tầm gần (+1..+6 h) được bù nhiều, tầm xa (+72 h) gần như không bù.</td>
      <td>Kéo đường dự báo 96 giờ khớp với số đo thực ở các giờ đầu.</td>
    </tr>
    <tr>
      <td class="ctr">13</td>
      <td><b>Chỉ số kiểm định</b><br>NSE = 1 &minus; &Sigma;(<i>O</i>&minus;<i>P</i>)² / &Sigma;(<i>O</i>&minus;<i>Ō</i>)²<br>Precision = TP/(TP+FP); Recall = TP/(TP+FN); F1 = 2PR/(P+R)<br>IoU = |<i>A</i>&cap;<i>B</i>| / |<i>A</i>&cup;<i>B</i>|</td>
      <td>Giá trị thực <i>O</i> và dự báo <i>P</i> (mực nước); ma trận nhầm lẫn TP/FP/FN của GeoAI; vùng ngập mô phỏng <i>A</i> và vết ngập Sentinel-1 SAR <i>B</i>.</td>
      <td>NSE so sai số mô hình với việc chỉ đoán bằng trung bình (1 = hoàn hảo, &le; 0 = không hơn trung bình); F1 cân bằng giữa báo đúng và bỏ sót; IoU = phần giao / phần hợp của hai vùng ngập.</td>
      <td>Đánh giá trung thực chất lượng AI 1D (NSE), GeoAI (F1, PR-AUC) và bản đồ ngập (IoU).</td>
    </tr>
  </tbody>
</table>

<h1>5. Phân hệ Học máy: GeoAI Random Forest &amp; AI 1D 96 Giờ</h1>

<h2>5.1. GeoAI Random Forest 60 cây — Kiểm định Độc lập Không gian</h2>
<p>Khắc phục hoàn toàn hạn chế cây CART nội bộ trước đây, hệ thống đã xây dựng tập dữ liệu sạch <b>134.267 ô đất liền</b> (<code>PASSED_ZERO_MISSING</code>, 0 giá trị NaN/Inf/trùng tọa độ) từ FABDEM v1.2, RiverATLAS (Strahler &ge; 3) và nhãn Sentinel-1 SAR (bão Damrey 2017) với 4 đặc trưng: <b>cao độ trần (50,7%)</b>, <b>khoảng cách sông (18,8%)</b>, <b>HAND tương đối (16,2%)</b> và <b>độ dốc Horn (14,3%)</b>. Tập dữ liệu được chia tách độc lập theo lưu vực/vĩ độ: Train miền Trung (39.991 ô, Sông Cái Nha Trang), Validation miền Bắc (33.239 ô, Sông Dinh, cách &gt; 10 km) và Test miền Nam (61.037 ô, Phan Rang, tỷ lệ dương tính 0,68%, cách &gt; 40 km).</p>

<table>
  <thead>
    <tr>
      <th style="width:26%">Mô hình (Test miền Nam — 61.037 ô)</th>
      <th style="width:11%">Ngưỡng</th>
      <th style="width:12%">F1-Score</th>
      <th style="width:12%">Precision</th>
      <th style="width:11%">Recall</th>
      <th style="width:13%">ROC-AUC</th>
      <th style="width:15%">PR-AUC / Ma trận</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Baseline (Logistic Regression)</td>
      <td class="ctr">0,20</td>
      <td class="ctr">0,1843</td>
      <td class="ctr">—</td>
      <td class="ctr">—</td>
      <td class="ctr">0,9721</td>
      <td class="ctr">PR-AUC 0,1255</td>
    </tr>
    <tr>
      <td><b>Random Forest (60 cây — Web)</b></td>
      <td class="ctr"><b>0,55</b></td>
      <td class="ctr"><b>0,2236</b><br><span style="font-size:7.8pt">[0,198–0,250]</span></td>
      <td class="ctr">15,92%</td>
      <td class="ctr">37,56%</td>
      <td class="ctr">0,9668</td>
      <td class="ctr">0,1334<br><span style="font-size:7.8pt">TP 157 / FP 829</span></td>
    </tr>
  </tbody>
</table>
<p>Mô hình chạy suy luận thuần TypeScript (không pha trộn trọng số hiệu chuẩn cứng): Vĩnh Phương đạt <b>69% &plusmn; 19,2%</b> (51/60 cây đồng thuận), Phan Rang <b>29,5% &plusmn; 28,5%</b>, Đèo Khánh Vĩnh <b>0%</b> (bật cảnh báo sạt lở phụ). Tuy vượt Baseline về F1 và PR-AUC, Precision thấp (15,92%) trên bài toán lớp mất cân bằng mạnh cho thấy GeoAI cần thêm nhãn SAR nhiều trận bão khác nhau trước khi ứng dụng nghiệp vụ.</p>

<h2>5.2. AI Dự báo Mực nước 1D Đa trạm 96 Giờ (12 trạm thủy văn)</h2>
<p>Sử dụng <code>HistGradientBoostingRegressor</code> kết hợp hồi quy <code>Ridge</code> (75% huấn luyện / 25% kiểm thử trên tập 17.424 dòng &times; 34 cột/trạm từ mưa tổng hợp + <i>Unit Hydrograph</i>) kèm đồng hóa bù sai số thực đo suy giảm hàm mũ exp(&minus;&lambda;<i>h</i>) và dữ liệu đầu vào thực tế 96 giờ từ Open-Meteo Forecast API:</p>

<table class="compact-table">
  <thead>
    <tr>
      <th style="width:10%">Tầm dự báo</th>
      <th style="width:26%">NSE trung bình (Min – Max)</th>
      <th style="width:13%">RMSE (m)</th>
      <th style="width:13%">MAE (m)</th>
      <th style="width:38%">Nhận định khoa học</th>
    </tr>
  </thead>
  <tbody>
    <tr><td class="ctr"><b>+1h</b></td><td class="ctr"><b>0,8311</b> (0,8183 – 0,8475)</td><td class="num">0,4819</td><td class="num">0,1883</td><td><b>Tốt</b> — Sai số đỉnh Đồng Trăng chỉ +0,01 m.</td></tr>
    <tr><td class="ctr">+3h</td><td class="ctr">0,5581 (0,5239 – 0,5876)</td><td class="num">0,7795</td><td class="num">0,4521</td><td><b>Trung bình</b> — Đỉnh lũ bắt đầu hụt.</td></tr>
    <tr><td class="ctr">+6h</td><td class="ctr">0,2808 (0,2206 – 0,3304)</td><td class="num">0,9948</td><td class="num">0,6682</td><td><b>Thấp</b> — Tín hiệu tự tương quan giảm nhanh.</td></tr>
    <tr><td class="ctr">+12h</td><td class="ctr">0,0164 (&minus;0,0388 – 0,0619)</td><td class="num">1,1639</td><td class="num">0,8392</td><td><b>Kém</b> — Tương đương dự báo theo trung bình.</td></tr>
    <tr><td class="ctr">+24h..+72h</td><td class="ctr">&minus;0,1102 đến &minus;0,1250</td><td class="num">1,23</td><td class="num">0,904</td><td><b>Chưa đạt</b> — Thiếu lịch xả hồ thực &amp; mưa QPF đo đạc nhiều năm.</td></tr>
  </tbody>
</table>

<h1>6. Kết quả Kiểm thử Tự động (21 Phân hệ) &amp; Kiểm định Ưu tiên</h1>
<p>Thực thi ngày 06/12/2026 trên Windows 11, CPU Intel Core Ultra 7 155U, RAM 31,3 GB, Node.js v24.22.1: <code>npm.cmd run lint</code> đạt <b>0 lỗi</b>; <code>npm.cmd run build</code> thành công trong <b>5,96 giây với 0 cảnh báo</b> (gói chính <code>index.js</code> 413,84 kB / <b>118,55 kB gzip</b>; <code>GeoAIWorkbenchModal</code> tải lười 82,31 kB gzip; <code>vendor-maplibre</code> 284,34 kB gzip); <code>npm.cmd run test:all</code> đạt <b>21/21 phân hệ PASSED (621 assertions)</b> trong 2,84 giây.</p>

<table class="compact-table">
  <thead>
    <tr>
      <th style="width:6%">STT</th>
      <th style="width:30%">Phân hệ chức năng</th>
      <th style="width:10%">KQ</th>
      <th style="width:54%">Chỉ số xác thực thực nghiệm chính</th>
    </tr>
  </thead>
  <tbody>
    <tr><td class="ctr">01</td><td>DEM Elevation &amp; Terrain-RGB</td><td class="ctr"><b>PASSED</b></td><td>362.781 điểm DEM (1,94 MB); sai số lượng tử &lt; 0,1 m; 5.000 mẫu đạt <b>0,00032 ms/truy vấn</b>.</td></tr>
    <tr><td class="ctr">02</td><td>Telemetry &amp; Mô phỏng Lũ</td><td class="ctr"><b>PASSED</b></td><td>32 điểm quan trắc (9 thủy văn, 10 hồ, 13 mưa); loại bỏ hoàn toàn <code>Math.random()</code>.</td></tr>
    <tr><td class="ctr">04</td><td>Trắc diện Sông &amp; Manning 1D</td><td class="ctr"><b>PASSED</b></td><td>5 mặt cắt đáy sông (Đồng Trăng, Ninh Hòa, Tân Mỹ, Vĩnh Phương...); tính đúng <i>A, P, R, Q</i>.</td></tr>
    <tr><td class="ctr">05</td><td>Mặt cắt Địa hình 3D Đa tuyến</td><td class="ctr"><b>PASSED</b></td><td>4 hành lang thoát lũ (108 km), lấy mẫu 50 điểm, phát hiện túi nước trũng, xuất CSV/JSON.</td></tr>
    <tr><td class="ctr">06</td><td>GeoAI Random Forest (60 cây)</td><td class="ctr"><b>PASSED</b></td><td>134.267 ô sạch; Test 61.037 ô Nam: F1 0,2236 &gt; Baseline 0,1843; suy luận <b>0,532 ms/lần</b>.</td></tr>
    <tr><td class="ctr">07</td><td>Trình tạo mã Google Earth Engine</td><td class="ctr"><b>PASSED</b></td><td>Sinh tự động 133 dòng JS cho GEE (Sentinel-1 SAR, Sentinel-2, NASADEM 30 m, RF).</td></tr>
    <tr><td class="ctr">08</td><td>Chiếu sáng Mặt trời &amp; Hillshade</td><td class="ctr"><b>PASSED</b></td><td>Tính Azimuth/Altitude tại (12°N, 109°E); thích ứng màu bóng theo 6 pha ngày – đêm.</td></tr>
    <tr><td class="ctr">09</td><td>Bản đồ Ngập Chu kỳ &amp; Sơ tán</td><td class="ctr"><b>PASSED</b></td><td>21 đa giác ngập RP10/50/100; 11 điểm trú ẩn (31.300 người); 7 hành lang thoát hiểm.</td></tr>
    <tr><td class="ctr">10</td><td>Bộ đệm Ngoại tuyến (Offline Cache)</td><td class="ctr"><b>PASSED</b></td><td>Kiểm thử IndexedDB / RAM Fallback: Ghi, Đọc, Xóa và hết hạn TTL đạt 100%.</td></tr>
    <tr><td class="ctr">11</td><td>Báo cáo Tình huống SitRep A4</td><td class="ctr"><b>PASSED</b></td><td>Tổng hợp tự động từ telemetry; định dạng in khổ A4 kèm tuyên bố miễn trừ an toàn.</td></tr>
    <tr><td class="ctr">12</td><td>Tìm kiếm Thông minh &amp; GPS Parser</td><td class="ctr"><b>PASSED</b></td><td>Nhận diện tọa độ đảo chiều Lat/Lon; tra cứu nhanh 15 vùng trọng điểm &amp; 10 hồ chứa.</td></tr>
    <tr><td class="ctr">13</td><td>Toàn vẹn Dữ liệu GeoJSON/JSON</td><td class="ctr"><b>PASSED</b></td><td>Xác thực 11 tệp không gian cốt lõi với 100% thực thể hợp lệ, không lỗi cấu trúc.</td></tr>
    <tr><td class="ctr">14</td><td>An toàn Kiểu &amp; Phân tầng 3-Tier</td><td class="ctr"><b>PASSED</b></td><td>Kiểm chứng cấu trúc 3 tầng, đủ 5 tệp Contracts <code>src/types/</code> và các dịch vụ lõi.</td></tr>
    <tr><td class="ctr">15</td><td>Dự báo Lũ Đa giai đoạn (+1..+24h)</td><td class="ctr"><b>PASSED</b></td><td>5 mốc dự báo, lưới mưa QPF, SCS-CN, đối chiếu kịch bản với lớp Sentinel-1 SAR.</td></tr>
    <tr><td class="ctr">16</td><td>Hazard Hotspots &amp; GEBCO 2026</td><td class="ctr"><b>PASSED</b></td><td>5 vịnh biển (944 điểm đo sâu); 20 POI xung yếu; cuốn trôi <i>v&times;h</i>; đánh giá trong 0,34 ms.</td></tr>
    <tr><td class="ctr">17</td><td>Dữ liệu Thực tế &amp; Replay Lũ Lịch sử</td><td class="ctr"><b>PASSED</b></td><td>Open-Meteo Live API, Sentinel-1 SAR 2017, chuỗi replay 72 giờ (Damrey 2017, Toraji 2018, Lũ 11/2025).</td></tr>
    <tr><td class="ctr">18</td><td>Bản đồ 3D WebGL &amp; Store</td><td class="ctr"><b>PASSED</b></td><td><code>useSyncExternalStore</code> + <code>AppErrorBoundary</code>, 9 controllers, <code>WaterSurface3DLayer</code>, 3 nền.</td></tr>
    <tr><td class="ctr">19</td><td>FVM River Editor Studio</td><td class="ctr"><b>PASSED</b></td><td>Bắt đáy thung lũng DEM 45 m, Catmull-Rom, Undo/Redo/Split, tẩy xóa &amp; nạp nóng WebGL.</td></tr>
    <tr><td class="ctr">20</td><td>AI 1D 12 Trạm, HAND 2D &amp; 4D Grid</td><td class="ctr"><b>PASSED</b></td><td>AI 1D 0,13 ms/12 trạm; HAND &le; 20 m (0,011 ms); tua 4D 0,009 ms; Priority-Flood 92 m; quét 8 hướng 0,51 ms.</td></tr>
    <tr><td class="ctr">21</td><td>Ranh giới Khánh Hòa &amp; Mask 3D</td><td class="ctr"><b>PASSED</b></td><td>Đủ 65 ĐVHC mới; giao thức <code>khanhhoa-dem://</code> phẳng hóa vùng ngoài (853 B); tắt sương mù.</td></tr>
  </tbody>
</table>

<h2>6.1. Tổng hợp Kiểm định Định lượng Ưu tiên (<code>run_priority_validation.py</code> — 06/12/2026)</h2>
<ul>
  <li><b>Sai số hạ mẫu DEM (5.000 điểm, <code>seed=2026</code>):</b> Lưới web (~247,4 m) so với FABDEM 30 m có sai số trung vị tuyệt đối <b>0,464 m</b>, MAE <b>5,165 m</b>, RMSE <b>10,324 m</b>, P95 <b>24,667 m</b> và cực đại <b>83,711 m</b> ở sườn núi dốc. 19/32 điểm trạm/hồ có cao độ lưu trữ lệch &gt; 15 m so với FABDEM 30 m.</li>
  <li><b>Kiểm toán trạm/hồ sau hiệu đính:</b> Sai lệch tọa độ <code>KH-TV-04</code> = <b>0 km</b>; đồng bộ bản sao = <b>3/3 (True)</b>; thiếu nguồn <code>source</code> = <b>0/32</b>; kiểm tra kỹ thuật 10/10 hồ chứa = <b>100% đạt</b>.</li>
  <li><b>Kiểm định IoU không gian thực (giao/hợp trên lưới ~92,8 m vs 4 đa giác Sentinel-1 SAR):</b> Kịch bản dự báo theo mốc đạt <b>23,59%–23,94%</b>; kịch bản chu kỳ lặp lại RP50/RP100 đạt <b>31,76%–31,77%</b>; Priority-Flood dâng đều +2,5 m đạt <b>9,40%</b> (minh bạch thấp hơn nhiều so với tỉ số diện tích khai báo sẵn 79,1%).</li>
</ul>

<h1>7. Liêm chính Khoa học, Giới hạn, An toàn &amp; Hướng Phát triển</h1>

<div class="two-col">
  <div class="box">
    <div class="box-title">Các gia cố kỹ thuật &amp; bảo mật đã hoàn tất</div>
    <ul>
      <li>Tách tệp <code>.env</code> khỏi lịch sử theo dõi Git và loại bỏ khóa hardcode fallback.</li>
      <li>Loại bỏ 100% <code>innerHTML</code> (chống XSS) và 100% <code>Math.random()</code> thực thi trong <code>src/</code>.</li>
      <li>Bổ sung <code>AppErrorBoundary</code>, chuẩn hóa <code>useSyncExternalStore</code>, loại sạch 7 cảnh báo Node externalize khi build.</li>
      <li>Dọn ~3,05 MB tệp ranh giới thô khỏi <code>public/data/</code> và nạp lười 7 hộp thoại nặng.</li>
    </ul>
  </div>
  <div class="box">
    <div class="box-title">Giới hạn ngoại sinh &amp; Hướng phát triển tiếp theo</div>
    <ul>
      <li><b>Địa hình:</b> Lưới 247,4 m mất chi tiết cống/kè/nhà dân và chưa có mốc VN2000/GNSS kiểm định ngoài thực địa &rarr; cần bổ sung DEM LiDAR/UAV cho đô thị trọng điểm.</li>
      <li><b>Học máy &amp; Thủy lực:</b> Thiếu chuỗi thực đo nhiều năm, lịch xả hồ thực tế và ảnh SAR đa sự kiện; SCS-CN/HAND bỏ qua thủy động lực không ổn định và triều – sóng.</li>
      <li><b>Vận hành thực tế:</b> Cần phát triển đầy đủ PWA/Service Worker ngoại tuyến, đo FPS trên đa thiết bị và triển khai khảo sát người dùng (SUS ẩn danh theo giao thức đã soạn).</li>
    </ul>
  </div>
</div>

<h2>Lệnh kiểm chứng và vận hành nhanh (Windows PowerShell)</h2>
<table>
  <tbody>
    <tr>
      <td style="width:36%; white-space:nowrap;"><code>npm.cmd run dev</code></td>
      <td>Khởi chạy máy chủ phát triển cục bộ Vite (cổng 3000) để trải nghiệm sa bàn 3D.</td>
    </tr>
    <tr>
      <td style="white-space:nowrap;"><code>npm.cmd run lint</code></td>
      <td>Kiểm tra an toàn kiểu tĩnh TypeScript nghiêm ngặt (<code>tsc --noEmit</code> — yêu cầu 0 lỗi).</td>
    </tr>
    <tr>
      <td style="white-space:nowrap;"><code>npm.cmd run build</code></td>
      <td>Đóng gói bản sản phẩm vào <code>dist/</code> (0 cảnh báo, gói chính 118,55 kB gzip).</td>
    </tr>
    <tr>
      <td style="white-space:nowrap;"><code>npm.cmd run test:all</code></td>
      <td>Chạy toàn bộ 21 phân hệ kiểm thử tự động (621 assertions, 100% PASSED).</td>
    </tr>
    <tr>
      <td style="white-space:nowrap;"><code>python scripts/run_priority_validation.py</code></td>
      <td>Tái lập kiểm định định lượng DEM, đồng bộ trạm/hồ và IoU không gian thực Sentinel-1 SAR.</td>
    </tr>
  </tbody>
</table>

<p class="small-note" style="margin-top:3pt; text-align:right;">
  Xác nhận đối chiếu từ mã nguồn và kết quả thực thi tại <code>d:\projects\FVM</code> — Ngày 06 tháng 12 năm 2026.
</p>

</body>
</html>
"""


def find_browser():
    for path in CHROME_CANDIDATES:
        if os.path.exists(path):
            return path
    return None


def build_reservoir_rows():
    res_path = os.path.join(ROOT_DIR, "public", "data", "reservoirs_unified.json")
    with open(res_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    rows = []
    for r in data["reservoirs"]:
        cap = f"{r['capacity_total_m3'] / 1e6:.2f}".replace(".", ",")
        dead = f"{float(r['water_level_dead_m']):.1f}".replace(".", ",")
        norm = f"{float(r['water_level_normal_m']):.1f}".replace(".", ",")
        flood = f"{float(r['water_level_flood_design_m']):.1f}".replace(".", ",")
        crest_val = f"{float(r['dam_crest_elevation_m']):.1f}".replace(".", ",")
        crest_cell = f"<b>{crest_val}</b>" if r["id"] == "KH-HO-03" else crest_val
        rows.append(
            f"<tr><td class='ctr'>{html.escape(r['id'])}</td>"
            f"<td>{html.escape(r['name'])}</td>"
            f"<td>{html.escape(r['district'])}</td>"
            f"<td class='num'>{cap}</td>"
            f"<td class='num'>{dead}</td>"
            f"<td class='num'>{norm}</td>"
            f"<td class='num'>{flood}</td>"
            f"<td class='num'>{crest_cell}</td></tr>"
        )
    return "\n    ".join(rows)


def main():
    rendered_html = HTML_CONTENT
    with open(HTML_OUT, "w", encoding="utf-8") as f:
        f.write(rendered_html)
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
