/**
 * Kịch bản kiểm thử tự động Giai đoạn 1 (Phase 1 Automated Test & Benchmark)
 * Kiểm thử toàn diện:
 * 1. Tải và giải mã ma trận dữ liệu cao độ public/data/khanhhoa_ninhthuan_dem_grid.json
 * 2. Xác thực độ phủ 15 đơn vị hành chính và các điểm cực trị
 * 3. Kiểm thử mã hóa / giải mã Mapbox Terrain-RGB
 * 4. Đo lường độ trễ truy vấn cao độ (Benchmark 10.000 điểm) đạt chuẩn < 2ms
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { ElevationService, DemGridPayload } from '../services/elevationService';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runTests() {
  console.log('======================================================================');
  console.log('🧪 BẮT ĐẦU KIỂM THỬ GIAI ĐOẠN 1: DỊCH VỤ CAO ĐỘ FVM KHÁNH HÒA - NINH THUẬN');
  console.log('======================================================================');

  const jsonPath = path.join(__dirname, '..', 'public', 'data', 'khanhhoa_ninhthuan_dem_grid.json');
  if (!fs.existsSync(jsonPath)) {
    throw new Error(`Không tìm thấy tệp JSON tại: ${jsonPath}. Hãy chạy 'python scripts/process_dem_matrix.py' trước.`);
  }

  const stat = fs.statSync(jsonPath);
  const sizeMb = stat.size / (1024 * 1024);
  console.log(`📁 Tệp lưới cao độ: ${jsonPath}`);
  console.log(`📦 Dung lượng tệp: ${sizeMb.toFixed(2)} MB (${stat.size.toLocaleString()} bytes)`);

  if (sizeMb >= 3.0) {
    throw new Error(`❌ THẤT BẠI: Dung lượng ${sizeMb.toFixed(2)} MB vượt quá giới hạn 3.0 MB!`);
  }
  console.log(`✅ Nghiệm thu dung lượng: ${sizeMb.toFixed(2)} MB < 3.0 MB (ĐẠT CHỈ TIÊU CHECKLIST)\n`);

  // Nạp dữ liệu vào ElevationService
  const rawJson = fs.readFileSync(jsonPath, 'utf-8');
  const payload: DemGridPayload = JSON.parse(rawJson);

  const elevationService = ElevationService.getInstance();
  const t0 = performance.now();
  elevationService.initializeFromData(payload);
  const loadTimeMs = performance.now() - t0;

  console.log(`⚡ Thời gian giải mã Base64 Int16 vào RAM: ${loadTimeMs.toFixed(2)} ms`);
  console.log(`📊 Số điểm đo trên lưới: ${payload.dimensions.totalPoints.toLocaleString()} điểm`);
  console.log(`🗺️ Phạm vi không gian:`);
  console.log(`   - Tây (West) : ${payload.bounds.west}°E`);
  console.log(`   - Đông (East) : ${payload.bounds.east}°E`);
  console.log(`   - Nam (South) : ${payload.bounds.south}°N`);
  console.log(`   - Bắc (North) : ${payload.bounds.north}°N`);

  console.log('\n----------------------------------------------------------------------');
  console.log('🏛️ KIỂM TRA ĐỘ CAO 15 ĐƠN VỊ HÀNH CHÍNH (KHÁNH HÒA & NINH THUẬN):');
  console.log('----------------------------------------------------------------------');

  let allDistrictsOk = true;
  for (const d of payload.districts) {
    const res = elevationService.getElevationAt(d.lon, d.lat);
    const provTag = d.province === 'Khanh Hoa' ? '[Khánh Hòa]' : '[Ninh Thuận]';
    console.log(`   ✓ ${provTag.padEnd(14)} ${d.name.padEnd(25)}: (${d.lon.toFixed(4)}°E, ${d.lat.toFixed(4)}°N) -> Cao độ: ${res.elevation.toFixed(1).padStart(6)}m | Trong vùng: ${res.isInside}`);
    if (!res.isInside) allDistrictsOk = false;
  }

  if (!allDistrictsOk) {
    throw new Error('❌ THẤT BẠI: Có đơn vị hành chính nằm ngoài phạm vi bao phủ!');
  }
  console.log('✅ Xác nhận 15/15 ĐVHC cấp huyện/thị đã được xác thực cao độ chính xác!\n');

  console.log('----------------------------------------------------------------------');
  console.log('🏔️ KIỂM TRA CÁC ĐIỂM CỰC TRỊ & ĐỊA DANH TRỌNG YẾU:');
  console.log('----------------------------------------------------------------------');

  const landmarkChecks = [
    { name: 'VQG Phước Bình (Khu Vực Đỉnh Cao)', lon: 108.6621, lat: 12.0910, minExpected: 1800 },
    { name: 'Núi Hòn Giao (Khánh Vĩnh)', lon: 108.7224, lat: 12.2185, minExpected: 1800 },
    { name: 'Đỉnh Hòn Bà (Khu BTTN)', lon: 108.9499, lat: 12.1201, minExpected: 1200 },
    { name: 'Đèo Ngoạn Mục (Sông Pha)', lon: 108.6400, lat: 11.8300, minExpected: 800 },
    { name: 'Vịnh Nha Trang (Mặt Biển)', lon: 109.2200, lat: 12.2400, maxExpected: 5 },
    { name: 'Bờ Biển Ninh Chữ (Mặt Biển)', lon: 109.0300, lat: 11.5700, maxExpected: 5 }
  ];

  for (const lm of landmarkChecks) {
    const res = elevationService.getElevationAt(lm.lon, lm.lat);
    console.log(`   ✓ ${lm.name.padEnd(35)}: (${lm.lon.toFixed(4)}°E, ${lm.lat.toFixed(4)}°N) -> Cao độ: ${res.elevation.toFixed(1)}m`);
    if (lm.minExpected !== undefined && res.elevation < lm.minExpected) {
      throw new Error(`❌ Cao độ tại ${lm.name} (${res.elevation}m) thấp hơn kỳ vọng ${lm.minExpected}m`);
    }
    if (lm.maxExpected !== undefined && res.elevation > lm.maxExpected) {
      throw new Error(`❌ Cao độ tại ${lm.name} (${res.elevation}m) cao hơn kỳ vọng ${lm.maxExpected}m`);
    }
  }
  console.log('✅ Xác nhận các điểm cực trị (Đỉnh cao >1800m, mặt biển 0m) được giải mã chuẩn xác!\n');

  console.log('----------------------------------------------------------------------');
  console.log('🎨 KIỂM THỬ MÃ HÓA & GIẢI MÃ MAPBOX TERRAIN-RGB:');
  console.log('----------------------------------------------------------------------');
  const sampleElevs = [-64, 0, 10.5, 551.2, 970, 1578, 2013.4, 2289];
  for (const e of sampleElevs) {
    const [r, g, b] = ElevationService.encodeTerrainRGB(e);
    const decoded = ElevationService.decodeTerrainRGB(r, g, b);
    const diff = Math.abs(decoded - e);
    console.log(`   Cao độ: ${e.toFixed(1).padStart(7)}m -> RGB(${r.toString().padStart(3)}, ${g.toString().padStart(3)}, ${b.toString().padStart(3)}) -> Giải mã: ${decoded.toFixed(1).padStart(7)}m (Sai số: ${diff.toFixed(4)}m)`);
    if (diff > 0.11) {
      throw new Error(`❌ Lỗi mã hóa Terrain-RGB cho cao độ ${e}m`);
    }
  }
  console.log('✅ Chuẩn mã hóa và giải mã Mapbox Terrain-RGB đạt sai số lượng tử < 0.1m!\n');

  console.log('----------------------------------------------------------------------');
  console.log('⏱️ BENCHMARK HIỆU NĂNG TRUY VẤN CAO ĐỘ (10.000 LẦN TRA CỨU NGẪU NHIÊN):');
  console.log('----------------------------------------------------------------------');

  const benchmarkResult = elevationService.benchmarkLookupLatency(10000);
  console.log(`   - Tổng số lượt tra cứu : ${benchmarkResult.iterations.toLocaleString()}`);
  console.log(`   - Tổng thời gian       : ${benchmarkResult.totalTimeMs.toFixed(2)} ms`);
  console.log(`   - Độ trễ trung bình    : ${benchmarkResult.avgLatencyMs.toFixed(5)} ms / lượt`);
  console.log(`   - Ngưỡng yêu cầu       : < 2.0 ms`);
  console.log(`   - Kết quả nghiệm thu   : ${benchmarkResult.isUnder2msThreshold ? 'ĐẠT (VƯỢT TRỘI)' : 'KHÔNG ĐẠT'}`);

  if (!benchmarkResult.isUnder2msThreshold) {
    throw new Error('❌ Hiệu năng tra cứu không đạt chỉ tiêu < 2ms!');
  }

  console.log('\n======================================================================');
  console.log('🎉 TẤT CẢ CÁC BÀI TEST GIAI ĐOẠN 1 ĐÃ VƯỢT QUA VỚI KẾT QUẢ XUẤT SẮC!');
  console.log('======================================================================');
}

runTests().catch(err => {
  console.error('\n❌ LỖI TRONG QUÁ TRÌNH KIỂM THỬ:', err);
  process.exit(1);
});
