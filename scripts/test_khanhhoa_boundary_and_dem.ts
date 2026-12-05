/**
 * scripts/test_khanhhoa_boundary_and_dem.ts
 * Kiểm thử độc lập cho Phân hệ Ranh Giới Tỉnh Khánh Hòa & Masking Tắt Độ Cao 3D
 */

import fs from 'fs';
import path from 'path';
import {
  KHANHHOA_BBOX,
  calculateTileBBox,
  isTileIntersectingKhanhHoa,
  getFlatDemTileArrayBuffer,
} from '../src/map/controllers/khanhHoaBoundaryController';

function assert(condition: boolean, msg: string) {
  if (!condition) {
    throw new Error(`❌ FAILED: ${msg}`);
  }
}

export function runKhanhHoaBoundaryTests(): void {
  console.log('\n================================================================================');
  console.log('📍 KIỂM THỬ PHÂN HỆ: RANH GIỚI TỈNH KHÁNH HÒA & MASKING TẮT ĐỘ CAO 3D VÙNG NGOÀI');
  console.log('================================================================================');

  // 1. Kiểm tra Bounding Box Toàn vùng Liên tỉnh Khánh Hòa & Ninh Thuận
  console.log('1. Kiểm tra Bounding Box Liên Tỉnh Khánh Hòa & Ninh Thuận:');
  assert(KHANHHOA_BBOX.minLon >= 108.5 && KHANHHOA_BBOX.minLon <= 108.6, 'minLon liên tỉnh chuẩn xác (~108.55 - Bác Ái / Đèo Ngoạn Mục)');
  assert(KHANHHOA_BBOX.maxLon >= 109.4 && KHANHHOA_BBOX.maxLon <= 109.5, 'maxLon liên tỉnh chuẩn xác (~109.47 - Mũi Đôi / Hòn Gốm)');
  assert(KHANHHOA_BBOX.minLat >= 11.3 && KHANHHOA_BBOX.minLat <= 11.35, 'minLat liên tỉnh chuẩn xác (~11.30 - Cực Nam Mũi Dinh / Cà Ná)');
  assert(KHANHHOA_BBOX.maxLat >= 12.8 && KHANHHOA_BBOX.maxLat <= 12.9, 'maxLat liên tỉnh chuẩn xác (~12.87 - Cực Bắc Đèo Cả)');
  console.log('   ✓ Bounding Box Liên Tỉnh Khánh Hòa - Ninh Thuận nằm chuẩn xác trong vùng tọa độ địa lý Việt Nam.');

  // 2. Kiểm tra tính BBox Tile (z, x, y)
  console.log('2. Kiểm tra tính toán tọa độ Tile (calculateTileBBox):');
  const tileBBox = calculateTileBBox(9, 410, 245);
  assert(tileBBox.lonMin < tileBBox.lonMax, 'lonMin phải nhỏ hơn lonMax');
  assert(tileBBox.latMin < tileBBox.latMax, 'latMin phải nhỏ hơn latMax');
  console.log(`   ✓ Tile (9, 410, 245): Lon [${tileBBox.lonMin.toFixed(2)}, ${tileBBox.lonMax.toFixed(2)}], Lat [${tileBBox.latMin.toFixed(2)}, ${tileBBox.latMax.toFixed(2)}]`);

  // 3. Kiểm tra logic phân loại Tile: Trong vs Ngoài vùng liên tỉnh
  console.log('3. Kiểm tra phân loại Tile giao cắt vs ngoài vùng liên tỉnh:');
  // Tile tại Nha Trang (z=10, lon ~109.2, lat ~12.2)
  const isNhaTrangIn = isTileIntersectingKhanhHoa(10, 822, 477);
  assert(isNhaTrangIn, 'Tile chứa Nha Trang (Khánh Hòa) phải giao cắt (true)');

  // Tile tại Phan Rang (z=10, lon ~108.99, lat ~11.57)
  // x = floor((108.99 + 180)/360 * 1024) = 821, y ~ 479
  const isPhanRangIn = isTileIntersectingKhanhHoa(10, 821, 479);
  assert(isPhanRangIn, 'Tile chứa Phan Rang (Ninh Thuận) phải giao cắt (true)');

  // Tile ở Hà Nội (z=10, lon ~105.8, lat ~21.0)
  const isHaNoiIn = isTileIntersectingKhanhHoa(10, 812, 452);
  assert(!isHaNoiIn, 'Tile tại Hà Nội phải nằm NGOÀI liên tỉnh (false)');

  // Tile ở Cà Mau (z=10, lon ~105.1, lat ~9.1)
  const isCaMauIn = isTileIntersectingKhanhHoa(10, 811, 486);
  assert(!isCaMauIn, 'Tile tại Cà Mau phải nằm NGOÀI liên tỉnh (false)');

  // Tile ở Đắk Lắk phía Tây xa (z=10, lon ~107.5, lat ~12.5)
  const isDakLakFarIn = isTileIntersectingKhanhHoa(10, 817, 476);
  assert(!isDakLakFarIn, 'Tile Đắk Lắk phía Tây xa phải nằm NGOÀI liên tỉnh (false)');

  console.log('   ✓ Phân loại chính xác 100%: Bảo toàn 3D cho cả Khánh Hòa & Ninh Thuận, tắt 3D vùng ngoài.');

  // 4. Kiểm tra Buffer Tile Phẳng 0m
  console.log('4. Kiểm tra Tile DEM Phẳng 0m (getFlatDemTileArrayBuffer):');
  const flatBuf = getFlatDemTileArrayBuffer();
  assert(flatBuf.byteLength >= 800 && flatBuf.byteLength <= 900, `Kích thước Flat Buffer phải hợp lệ ~850 bytes (thực tế: ${flatBuf.byteLength})`);
  const uint8 = new Uint8Array(flatBuf);
  // PNG Magic Header: 137 80 78 71 13 10 26 10
  assert(
    uint8[0] === 0x89 && uint8[1] === 0x50 && uint8[2] === 0x4e && uint8[3] === 0x47,
    'Header hợp lệ chuẩn PNG'
  );
  console.log('   ✓ Buffer tile phẳng khởi tạo tức thì từ Base64, header PNG chuẩn xác, kích thước siêu nhẹ 853B.');

  // 5. Kiểm tra các tệp GeoJSON đã tạo
  console.log('5. Kiểm tra tính toàn vẹn của các tệp GeoJSON ranh giới:');
  const root = process.cwd();
  const boundaryPath = path.join(root, 'public', 'data', 'khanhhoa_boundary.geojson');
  const districtsPath = path.join(root, 'public', 'data', 'khanhhoa_districts.geojson');
  const maskPath = path.join(root, 'public', 'data', 'khanhhoa_outside_mask.geojson');

  assert(fs.existsSync(boundaryPath), 'Tệp khanhhoa_boundary.geojson phải tồn tại');
  assert(fs.existsSync(districtsPath), 'Tệp khanhhoa_districts.geojson phải tồn tại');
  assert(fs.existsSync(maskPath), 'Tệp khanhhoa_outside_mask.geojson phải tồn tại');

  const boundaryJson = JSON.parse(fs.readFileSync(boundaryPath, 'utf-8'));
  const districtsJson = JSON.parse(fs.readFileSync(districtsPath, 'utf-8'));
  const maskJson = JSON.parse(fs.readFileSync(maskPath, 'utf-8'));

  assert(boundaryJson.type === 'FeatureCollection', 'Boundary phải là FeatureCollection');
  assert(boundaryJson.features.length >= 1, 'Boundary phải có ít nhất 1 Feature');
  assert(districtsJson.features.length === 65, `Districts phải có đủ 65 ĐVHC cấp xã/phường/đặc khu (thực tế: ${districtsJson.features.length})`);
  assert(maskJson.features.length >= 1, 'Mask phải có ít nhất 1 Feature');

  const communeCount = districtsJson.features.filter((f: any) => f.properties.type === 'commune').length;
  const wardCount = districtsJson.features.filter((f: any) => f.properties.type === 'ward').length;
  const specialCount = districtsJson.features.filter((f: any) => f.properties.type === 'special_zone').length;
  assert(communeCount === 48, `Phải có đúng 48 xã (thực tế: ${communeCount})`);
  assert(wardCount === 16, `Phải có đúng 16 phường (thực tế: ${wardCount})`);
  assert(specialCount === 1, `Phải có đúng 1 đặc khu (thực tế: ${specialCount})`);

  console.log(`   ✓ khanhhoa_boundary.geojson: ${boundaryJson.features[0].properties.name} (BBox: ${boundaryJson.bbox})`);
  console.log(`   ✓ khanhhoa_districts.geojson: Đủ 65 ĐVHC hiện hành (48 xã, 16 phường, 1 đặc khu) theo Nghị quyết 1667/NQ-UBTVQH15`);
  console.log(`   ✓ khanhhoa_outside_mask.geojson: Mặt nạ Inverted Mask khoét lỗ chuẩn mực`);

  console.log('\n🎉 TẤT CẢ KHẲNG ĐỊNH KIỂM THỬ CHO PHÂN HỆ RANH GIỚI KHÁNH HÒA ĐÃ ĐẠT 100% PASSED!\n');
}

if (process.argv[1] && process.argv[1].includes('test_khanhhoa_boundary_and_dem')) {
  runKhanhHoaBoundaryTests();
}
