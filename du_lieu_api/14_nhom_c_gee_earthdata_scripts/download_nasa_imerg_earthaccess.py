#!/usr/bin/env python3
"""
Tải dữ liệu mưa vệ tinh NASA GPM IMERG Final v07 (GPM_3IMERGDF) cho Khánh Hòa.
Yêu cầu:
  1. Tạo tài khoản miễn phí tại https://urs.earthdata.nasa.gov/
  2. Cài đặt: pip install earthaccess
  3. Chạy: python du_lieu_api/14_nhom_c_gee_earthdata_scripts/download_nasa_imerg_earthaccess.py
"""

from pathlib import Path
import sys


def main() -> int:
    try:
        import earthaccess
    except ImportError:
        print("Chưa cài thư viện earthaccess. Chạy: pip install earthaccess")
        return 1

    out_dir = Path(__file__).resolve().parent / "imerg_downloads"
    out_dir.mkdir(parents=True, exist_ok=True)

    # Đăng nhập tương tác hoặc dùng biến môi trường EARTHDATA_USERNAME / EARTHDATA_PASSWORD
    earthaccess.login()

    # Khung tọa độ Khánh Hòa (tây, nam, đông, bắc)
    bbox = (108.55, 11.30, 109.50, 12.90)
    results = earthaccess.search_data(
        short_name="GPM_3IMERGDF",
        version="07",
        temporal=("2021-01-01", "2025-12-31"),
        bounding_box=bbox,
    )
    print(f"Tìm thấy {len(results)} tệp GPM_3IMERGDF v07. Đang tải vào {out_dir}...")
    earthaccess.download(results, str(out_dir))
    print("Hoàn tất tải NASA GPM IMERG Final!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
