"""
Script tich hop du lieu dia hinh Bare-Earth FABDEM v1.2 (30m) tinh Khanh Hoa - Ninh Thuan
Nguon: University of Bristol (Hawker et al., 2021)
Trich xuat tu goi zip: N10E100-N20E110_FABDEM_V1-2.zip

Cac buoc thuc hien:
1. Doc 4 manh GeoTIFF: N11E108, N11E109, N12E108, N12E109
2. Ghep (mosaic) thanh luoi lien tuc 7200 x 7200 pixel
3. Cat (crop) chuan xac theo Bounding Box Khanh Hoa - Ninh Thuan (5585 dong x 4145 cot)
4. Sao luu output_be.tif cu (NASADEM) sang data/output_be.nasadem_backup.tif
5. Ghi de data/output_be.tif bang du lieu FABDEM Bare-Earth 30m (GeoTIFF EPSG:4326, LZW)
6. Chay quy trinh dong goi JSON public/data/khanhhoa_ninhthuan_dem_grid.json
"""

import os
import sys
import io
import shutil
import zipfile
import numpy as np
import tifffile
from scipy.ndimage import map_coordinates

# UTF-8 stdout
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(PROJECT_ROOT, 'data')
OUTPUT_TIFF = os.path.join(DATA_DIR, 'output_be.tif')
BACKUP_TIFF = os.path.join(DATA_DIR, 'output_be.nasadem_backup.tif')

ZIP_CANDIDATES = [
    r'D:\projects\N10E100-N20E110_FABDEM_V1-2.zip',
    os.path.expanduser(r'~\Downloads\N10E100-N20E110_FABDEM_V1-2.zip'),
    r'C:\Users\Hoang Anh\Downloads\N10E100-N20E110_FABDEM_V1-2.zip'
]

def find_zip_path():
    for p in ZIP_CANDIDATES:
        if os.path.exists(p):
            return p
    raise FileNotFoundError(f"Khong tim thay tap tin FABDEM zip tai: {ZIP_CANDIDATES}")

def main():
    print("=" * 75)
    print("🌍 FVM 3D SYSTEM: TÍCH HỢP DỮ LIỆU ĐỊA HÌNH SỐ BARE-EARTH FABDEM V1.2 (30M)")
    print("=" * 75)

    zip_path = find_zip_path()
    print(f"📦 Đang sử dụng tệp lưu trữ FABDEM: {zip_path} ({os.path.getsize(zip_path)/1024/1024:.2f} MB)")

    # 1. Sao lưu tệp GeoTIFF cũ nếu chưa có bản sao lưu
    if os.path.exists(OUTPUT_TIFF) and not os.path.exists(BACKUP_TIFF):
        print(f"💾 Đang tạo bản sao lưu NASADEM cũ sang: {BACKUP_TIFF}")
        shutil.copy2(OUTPUT_TIFF, BACKUP_TIFF)
        print("   ✓ Sao lưu hoàn tất.")

    # 2. Đọc 4 mảnh GeoTIFF FABDEM
    print("\n📂 Đang nạp và ghép 4 mảnh FABDEM v1.2 (Khánh Hòa & Ninh Thuận)...")
    tile_names = [
        'N12E108_FABDEM_V1-2.tif',
        'N12E109_FABDEM_V1-2.tif',
        'N11E108_FABDEM_V1-2.tif',
        'N11E109_FABDEM_V1-2.tif'
    ]

    with zipfile.ZipFile(zip_path, 'r') as z:
        print("   - Đang đọc N12E108 (Bắc - Tây)...")
        t_n12e108 = tifffile.imread(io.BytesIO(z.open('N12E108_FABDEM_V1-2.tif').read()))
        print("   - Đang đọc N12E109 (Bắc - Đông)...")
        t_n12e109 = tifffile.imread(io.BytesIO(z.open('N12E109_FABDEM_V1-2.tif').read()))
        print("   - Đang đọc N11E108 (Nam - Tây)...")
        t_n11e108 = tifffile.imread(io.BytesIO(z.open('N11E108_FABDEM_V1-2.tif').read()))
        print("   - Đang đọc N11E109 (Nam - Đông)...")
        t_n11e109 = tifffile.imread(io.BytesIO(z.open('N11E109_FABDEM_V1-2.tif').read()))

    top_row = np.hstack([t_n12e108, t_n12e109])
    bot_row = np.hstack([t_n11e108, t_n11e109])
    mosaic = np.vstack([top_row, bot_row])
    print(f"   ✓ Ghép ma trận hoàn chỉnh: {mosaic.shape[1]} cột x {mosaic.shape[0]} dòng ({mosaic.size:,} điểm đo)")

    # 3. Cắt theo Bounding Box chuẩn của hệ thống FVM
    # West: 108.51736111114928, North: 12.850416666660273
    # Rows: 5585, Cols: 4145
    print("\n✂️  Đang cắt ma trận theo phạm vi không gian chuẩn Khánh Hòa - Ninh Thuận...")
    r_coords = np.linspace(538.5, 538.5 + 5584, 5585, dtype=np.float32)[:, None]
    c_coords = np.linspace(1862.5, 1862.5 + 4144, 4145, dtype=np.float32)[None, :]
    r_mesh = np.broadcast_to(r_coords, (5585, 4145))
    c_mesh = np.broadcast_to(c_coords, (5585, 4145))

    cropped_float = map_coordinates(mosaic, [r_mesh, c_mesh], order=1)
    # Khử nhiễu biển: mặt biển trong FABDEM được chuẩn hóa về 0 hoặc các giá trị trũng nhỏ
    cropped_int16 = np.round(cropped_float).astype(np.int16)

    min_val = int(np.min(cropped_int16))
    max_val = int(np.max(cropped_int16))
    mean_val = float(np.mean(cropped_int16))
    print(f"   ✓ Kích thước ma trận cắt: {cropped_int16.shape[1]} cột x {cropped_int16.shape[0]} dòng")
    print(f"   ✓ Thống kê cao độ trần (Bare-Earth DTM):")
    print(f"      - Cực tiểu (Min): {min_val} m")
    print(f"      - Cực đại  (Max): {max_val} m")
    print(f"      - Trung bình (Mean): {mean_val:.2f} m")

    # 4. Ghi GeoTIFF chuẩn EPSG:4326 với thẻ tag địa lý nguyên bản
    extratags = [
        (33550, 'd', 3, (0.0002777777777778147, 0.0002777777777778147, 0.0), False),
        (33922, 'd', 6, (0.0, 0.0, 0.0, 108.51736111114928, 12.850416666660273, 0.0), False),
        (34735, 'H', 32, (1, 1, 0, 7, 1024, 0, 1, 2, 1025, 0, 1, 1, 2048, 0, 1, 4326, 2049, 34737, 7, 0, 2054, 0, 1, 9102, 2057, 34736, 1, 1, 2059, 34736, 1, 0), False),
        (34736, 'd', 2, (298.257223563, 6378137.0), False),
        (34737, 's', 7, 'WGS 84|', False),
    ]

    print(f"\n💾 Đang ghi GeoTIFF chuẩn LZW vào: {OUTPUT_TIFF}...")
    tifffile.imwrite(OUTPUT_TIFF, cropped_int16, compression='lzw', extratags=extratags)
    out_mb = os.path.getsize(OUTPUT_TIFF) / (1024 * 1024)
    print(f"   ✓ Đã ghi tệp thành công ({out_mb:.2f} MB).")

    print("\n" + "=" * 75)
    print("✅ ĐÃ HOÀN TẤT BƯỚC 1: NHẬP VÀ XỬ LÝ DỮ LIỆU FABDEM V1.2 THÀNH CÔNG!")
    print("=" * 75)

if __name__ == "__main__":
    main()
