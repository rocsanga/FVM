# HƯỚNG DẪN KIỂM THỬ VÀ ĐẢM BẢO CHẤT LƯỢNG HỆ THỐNG FVM 3D

## 1. Nguyên Tắc Kiểm Thử Bắt Buộc (Mandatory Test Rules)
- Trước khi xác nhận hoàn thành bất kỳ tính năng hoặc sửa lỗi nào liên quan đến logic dữ liệu, thuật toán thủy văn, hoặc giao diện người dùng, Agent **BẮT BUỘC** phải chạy bộ kiểm thử tự động:
  ```powershell
  npm.cmd run test:all
  ```
- Toàn bộ 14 phân hệ chức năng phải đạt trạng thái **100% PASSED** (0 lỗi).
- Kiểm tra kiểu dữ liệu với `npm.cmd run lint` phải hoàn thành với 0 lỗi cảnh báo.

## 2. Tiêu Chuẩn Hiệu Năng (Performance Benchmarks)
- **Độ trễ truy vấn độ cao DEM**: Phải luôn đạt $< 0.01\text{ ms/truy vấn}$ khi đo đạc trên 5.000 mẫu ngẫu nhiên.
- **Thời gian phản hồi suy luận GeoAI**: Phải $< 50\text{ ms}$ cho mỗi cặp tọa độ $[Lon, Lat]$.
- **Dung lượng tệp cấu trúc DEM**: `khanhhoa_ninhthuan_dem_grid.json` không được vượt quá $3.0\text{ MB}$.

## 3. Quản Lý Kỹ Năng & Agent Kiểm Thử
- Kỹ năng kiểm thử được đặt tại `.agents/skills/fvm-system-tester/SKILL.md`.
- Subagent kiểm thử chuyên trách là `fvm-qa-agent`.

