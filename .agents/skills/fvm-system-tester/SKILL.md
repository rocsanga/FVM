---
name: fvm-system-tester
description: >-
  Chuyên dùng để kiểm thử, xác thực và đánh giá toàn diện tất cả các phân hệ chức năng
  của dự án FVM 3D (Bản đồ 3D Thủy văn, Địa hình & Mô phỏng ngập lụt liên tỉnh Khánh Hòa - Ninh Thuận).
  Kích hoạt khi người dùng yêu cầu: kiểm thử dự án, chạy test, nghiệm thu tính năng, benchmark độ trễ,
  kiểm tra GeoAI, kiểm tra thủy văn 6 tầng, kiểm tra hồ đập, kiểm tra dữ liệu GeoJSON, hoặc audit hệ thống.
---

# FVM 3D System Testing & QA Skill (Khánh Hòa - Ninh Thuận)

Kỹ năng này hướng dẫn quy trình kiểm thử tự động và thủ công toàn diện cho toàn bộ 14 phân hệ chức năng của hệ sinh thái **FVM 3D** theo đúng tài liệu thống kê tính năng `docs/THONG_KE_TOAN_BO_TINH_NANG_DU_AN.md`.

---

## 🚀 1. Lệnh Kiểm Thử Tức Thì (Quick Commands)

Mọi bài kiểm thử đã được tự động hóa hoàn toàn với kịch bản TypeScript đa luồng siêu tốc:

```powershell
# Chạy toàn bộ 14 phân hệ kiểm thử tự động (248+ assertions, ~0.06s)
npm.cmd run test:all

# Chạy kiểm thử chuyên sâu dịch vụ cao độ & Benchmark 10.000 mẫu
npm.cmd run test:elevation

# Kiểm tra an toàn kiểu dữ liệu TypeScript (Strict Type Checking)
npm.cmd run lint

# Kiểm tra đóng gói toàn diện bản Production (Vite Build)
npm.cmd run build
```

---

## 📋 2. Ma Trận 14 Phân Hệ Chức Năng Cần Kiểm Thử

Chi tiết tiêu chí nghiệm thu từng phân hệ được mô tả trong [references/test_matrix.md](./references/test_matrix.md):

| STT | Phân Hệ Nghiệp Vụ | Tệp Nguồn / Dịch Vụ | Tiêu Chí Kiểm Thử Cốt Lõi |
| :--- | :--- | :--- | :--- |
| **01** | **DEM 3D & Terrain-RGB** | `services/elevationService.ts` | 362.781 điểm đo; phủ kín 15/15 ĐVHC; sai số Terrain-RGB $< 0.1\text{m}$; độ trễ $< 0.01\text{ ms/query}$ |
| **02** | **Viễn Trắc Thủy Văn & Lũ** | `services/telemetryStreamService.ts` | 32 trạm đo; 4 cấp cảnh báo (normal, alert 1/2/3); Pub/Sub stream; Simulator lũ khẩn cấp |
| **03** | **Quản Lý 10 Hồ Đập** | `reservoirs_unified.json` | 10 hồ chứa lớn; tổng trữ lượng $> 390\text{ triệu m}^3$; cao trình MNDBT/MNL; điều tiết cửa xả tràn |
| **04** | **Trắc Diện Sông & Manning** | `RiverCrossSectionModal.tsx` | 5 trạm trắc diện; đáy sông âm; công thức Manning 1D: $Q = \frac{1}{n} A R^{2/3} S_0^{1/2}$ |
| **05** | **Mặt Cắt 3D & Lũ Tương Tác**| `InteractiveCrossSectionModal.tsx` | 4 hành lang thoát lũ (108 km); 50 điểm cao độ/tuyến; dâng mực nước lũ 0-50m; xuất CSV & JSON |
| **06** | **Trí Tuệ Nhân Tạo GeoAI** | `services/geoaiUnifiedService.ts` | Random Forest 500 cây; Accuracy 89.2%; AUC-ROC 0.924; cảnh báo ngập & sạt lở taluy dốc đứng |
| **07** | **Bộ Sinh Mã GEE** | `services/geeScriptGenerator.ts` | Sinh mã JavaScript cho Google Earth Engine; ROI liên tỉnh; Sentinel-1 SAR & Sentinel-2 MSI |
| **08** | **Chiếu Sáng Mặt Trời Realtime**| `services/solarLightingService.ts` | Góc Azimuth & Altitude (12°N, 109°E); 6 pha nhật trình (Bình minh $\rightarrow$ Hoàng hôn $\rightarrow$ Đêm trăng) |
| **09** | **HEC-RAS 2D & Sơ Tán** | `flood_depth_hecras.geojson` | Kịch bản lũ RP10, RP50, RP100; 4 cấp ngập; 10 trạm trú ẩn kiên cố & 6 tuyến đường sơ tán vượt lũ |
| **10** | **Bộ Đệm Ngoại Tuyến** | `services/offlineCacheService.ts` | IndexedDB `FVM_Spatial_Cache_v1` & In-Memory Fallback; Get/Set/Delete & TTL Expiration |
| **11** | **Báo Cáo Tác Chiến SitRep** | `EmergencySitRepModal.tsx` | Tự động tổng hợp trạm vượt lũ Báo Động 2/3, hồ xả lũ; định dạng in ấn khổ A4 chuyên nghiệp |
| **12** | **Smart Search & GPS Parser**| `SmartSearchBar.tsx` | Tra cứu 15 ĐVHC + 10 hồ đập; phân tích tọa độ GPS đảo ngược Lat/Lon, khoảng trắng, dấu phẩy |
| **13** | **Toàn Vẹn Dữ Liệu GeoJSON**| `public/data/**` | Thẩm định 11+ tệp GeoJSON/JSON; không lỗi cú pháp; tọa độ nằm trong Bounding Box liên tỉnh |
| **14** | **Kiểm Tra Build & Typings** | `tsconfig.json`, `package.json` | `tsc --noEmit` đạt 0 lỗi; `vite build` tạo bundle chuẩn tối ưu hóa production |

---

## 🔍 3. Hướng Dẫn Từng Bước Thực Thi Khi Có Yêu Cầu Test

Khi nhận được yêu cầu kiểm thử hệ thống:

1. **Bước 1: Chạy Full Test Suite**
   ```powershell
   npm.cmd run test:all
   ```
   - Xác nhận đầu ra: `14 / 14 phân hệ ĐẠT (PASSED)`.
   - Nếu có phân hệ nào báo lỗi, đọc chi tiết `🚨 LỖI:` để khoanh vùng tệp bị ảnh hưởng.

2. **Bước 2: Kiểm tra Static Analysis & Bundle**
   ```powershell
   npm.cmd run lint
   npm.cmd run build
   ```
   - Đảm bảo không có lỗi type typescript nào phát sinh.

3. **Bước 3: Tổng hợp báo cáo kiểm thử (Test Report Artifact)**
   - Tạo báo cáo có cấu trúc rõ ràng gồm:
     - Tỷ lệ hoàn thành (Success Rate): 100%
     - Số lượng assertions đã kiểm tra: 248+ assertions
     - Thời gian phản hồi trung bình (Latencies)
     - Khuyến nghị tối ưu hóa (nếu có).

