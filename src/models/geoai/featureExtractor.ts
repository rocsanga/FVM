/**
 * src/models/geoai/featureExtractor.ts
 * Bộ Trích Xuất 4 Đặc Trưng Không Gian [DEM, Slope, RiverDist, Rain] FVM 3D
 * Tầng Mô Hình & Logic Nghiệp Vụ (Model / Logic Layer)
 */

import { ElevationService } from '../../data/repositories/DemRepository';
import type { GeoAIFeatureVector } from '../../types/geoai.types';

// Danh sách tọa độ trích mẫu các trục sông chính (Strahler >= 3)
const MAJOR_RIVER_ANCHORS: [number, number][] = [
  // Sông Cái Nha Trang
  [108.920, 12.280], [108.980, 12.270], [109.050, 12.260],
  [109.112, 12.247], [109.155, 12.285], [109.196, 12.250],
  // Sông Dinh Ninh Hòa
  [109.050, 12.520], [109.100, 12.510], [109.135, 12.502],
  [109.170, 12.490], [109.210, 12.480],
  // Sông Cái Phan Rang
  [108.750, 11.720], [108.820, 11.680], [108.900, 11.620],
  [108.995, 11.565], [109.040, 11.550],
  // Sông Lu
  [108.850, 11.480], [108.925, 11.455], [108.980, 11.420],
];

export class FeatureExtractor {
  /**
   * Trích xuất 4 vector đặc trưng thực tế từ tọa độ [lon, lat]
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

    // Tính độ dốc bề mặt địa hình Horn Slope gần đúng
    const delta = 0.0022; // ~ 246 mét
    const zN = demService.getElevationAt(lon, lat + delta).elevation;
    const zS = demService.getElevationAt(lon, lat - delta).elevation;
    const zE = demService.getElevationAt(lon + delta, lat).elevation;
    const zW = demService.getElevationAt(lon - delta, lat).elevation;

    const cellM = 246.0;
    const dz_dx = (zE - zW) / (2 * cellM);
    const dz_dy = (zN - zS) / (2 * cellM);
    const slopeRad = Math.atan(Math.sqrt(dz_dx * dz_dx + dz_dy * dz_dy));
    const slope_deg = Math.round(Math.min(60.0, Math.max(0.1, (slopeRad * 180) / Math.PI)) * 10) / 10;

    // Khoảng cách Euclide ngắn nhất đến trục sông chính
    let minDistanceM = Infinity;
    for (const [rLon, rLat] of MAJOR_RIVER_ANCHORS) {
      const dLon = (rLon - lon) * 111000 * Math.cos((lat * Math.PI) / 180);
      const dLat = (rLat - lat) * 111000;
      const dist = Math.sqrt(dLon * dLon + dLat * dLat);
      if (dist < minDistanceM) {
        minDistanceM = dist;
      }
    }
    const river_distance_m = Math.round(Math.min(15000, minDistanceM));

    // Lượng mưa tích lũy 24h
    let accumulated_rain_24h = rain24hOverride;
    if (accumulated_rain_24h === undefined) {
      // Phân bố lượng mưa bão Damrey 2017: Đồng bằng ven biển chịu mưa 260 - 380mm
      const isCoastPlain = lon >= 109.05 && lat >= 12.1 && lat <= 12.65;
      const baseRain = isCoastPlain ? 310.0 : 210.0;
      accumulated_rain_24h = Math.round(baseRain * rainMultiplier * 10) / 10;
    }

    return {
      elevation_m,
      slope_deg,
      river_distance_m,
      accumulated_rain_24h,
    };
  }
}
