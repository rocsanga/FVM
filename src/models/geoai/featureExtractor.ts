/**
 * src/models/geoai/featureExtractor.ts
 * Bộ Trích Xuất Đặc Trưng Không Gian [DEM, Slope, RiverDist, HAND, Rain_IDW] FVM 3D
 * Đồng bộ 100% công thức toán học và lưới sông Strahler >= 3 với scripts/train_geoai_model.py
 */

import { ElevationService } from '../../data/repositories/DemRepository';
import type { GeoAIFeatureVector } from '../../types/geoai.types';
import riverAnchorsData from './riverAnchorsStrahler3.json';

// 1.171 đỉnh mạng sông chính (RiverATLAS Strahler >= 3) kèm cao độ DEM đồng bộ với Python
const RIVER_ANCHORS: number[][] = (riverAnchorsData as { anchors: number[][] }).anchors;

// 5 trạm đo mưa lịch sử bão Damrey 2017 dùng cho nội suy IDW ngữ cảnh khí tượng
const DAMREY_RAIN_STATIONS: [number, number, number][] = [
  [108.9499, 12.1201, 385.0], // Hòn Bà
  [108.8033, 12.2767, 420.0], // Khánh Vĩnh
  [109.1167, 12.4883, 330.0], // Ninh Hòa
  [109.1967, 12.2388, 285.0], // Nha Trang
  [108.9750, 11.5650, 195.0], // Phan Rang
];

export class FeatureExtractor {
  /**
   * Trích xuất vector đặc trưng không gian từ tọa độ [lon, lat]
   * Công thức đồng bộ hoàn toàn với quy trình huấn luyện Python:
   * - elevation_m: FABDEM v1.2 Bare-Earth DTM (nội suy song tuyến tính)
   * - slope_deg: Toán tử Horn 3x3 (cell size 247.4m)
   * - river_distance_m: Khoảng cách phẳng đến đỉnh sông RiverATLAS Strahler >= 3 (tối đa 15.000m)
   * - hand_relative_m: Cao độ tương đối so với mực sông Strahler >= 3 gần nhất
   * - accumulated_rain_24h: Mưa 24h IDW ngữ cảnh bão Damrey 2017 (nhân hệ số kịch bản)
   */
  public static extractFeatures(
    lon: number,
    lat: number,
    rainMultiplier = 1.0,
    rain24hOverride?: number
  ): GeoAIFeatureVector {
    const demService = ElevationService.getInstance();
    const elevResult = demService.getElevationAt(lon, lat);
    const elevation_m = Math.round(elevResult.elevation * 10) / 10;

    // Độ dốc bề mặt theo toán tử Horn 3x3 (bước lưới 0.002222222° ~ 247.4m)
    const dLonGrid = 0.002222222;
    const dLatGrid = 0.002222222;
    const cellM = 247.4;

    const za = demService.getElevationAt(lon - dLonGrid, lat + dLatGrid).elevation;
    const zb = demService.getElevationAt(lon, lat + dLatGrid).elevation;
    const zc = demService.getElevationAt(lon + dLonGrid, lat + dLatGrid).elevation;
    const zd = demService.getElevationAt(lon - dLonGrid, lat).elevation;
    const zf = demService.getElevationAt(lon + dLonGrid, lat).elevation;
    const zg = demService.getElevationAt(lon - dLonGrid, lat - dLatGrid).elevation;
    const zh = demService.getElevationAt(lon, lat - dLatGrid).elevation;
    const zi = demService.getElevationAt(lon + dLonGrid, lat - dLatGrid).elevation;

    const dz_dx = ((zc + 2 * zf + zi) - (za + 2 * zd + zg)) / (8 * cellM);
    const dz_dy = ((zg + 2 * zh + zi) - (za + 2 * zb + zc)) / (8 * cellM);
    const slopeRad = Math.atan(Math.sqrt(dz_dx * dz_dx + dz_dy * dz_dy));
    const slope_deg = Math.round(Math.min(60.0, Math.max(0.1, (slopeRad * 180) / Math.PI)) * 100) / 100;

    // Khoảng cách ngắn nhất & cao độ tương đối HAND đến đỉnh sông Strahler >= 3
    const cosLat = Math.cos((lat * Math.PI) / 180);
    let minDistSq = Infinity;
    let nearestRiverElev = elevation_m;

    for (let i = 0; i < RIVER_ANCHORS.length; i++) {
      const anchor = RIVER_ANCHORS[i];
      const dLon = (anchor[0] - lon) * 111000 * cosLat;
      const dLat = (anchor[1] - lat) * 111000;
      const dSq = dLon * dLon + dLat * dLat;
      if (dSq < minDistSq) {
        minDistSq = dSq;
        nearestRiverElev = anchor[2];
      }
    }

    const river_distance_m = Math.round(Math.min(15000, Math.sqrt(minDistSq)) * 10) / 10;
    const hand_relative_m = Math.round(Math.max(0.0, elevation_m - nearestRiverElev) * 100) / 100;

    // Lượng mưa tích lũy 24h nội suy IDW từ 5 trạm lịch sử Damrey 2017 (ngữ cảnh)
    let accumulated_rain_24h = rain24hOverride;
    if (accumulated_rain_24h === undefined) {
      let wSum = 0;
      let valSum = 0;
      for (const [sLon, sLat, sRain] of DAMREY_RAIN_STATIONS) {
        const d2 = (sLon - lon) * (sLon - lon) + (sLat - lat) * (sLat - lat) + 1e-6;
        const w = 1.0 / d2;
        wSum += w;
        valSum += w * sRain;
      }
      const baseRain = valSum / wSum;
      accumulated_rain_24h = Math.round(baseRain * rainMultiplier * 10) / 10;
    }

    return {
      elevation_m,
      slope_deg,
      river_distance_m,
      hand_relative_m,
      accumulated_rain_24h,
    };
  }
}
