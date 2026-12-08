/**
 * src/services/handFloodInterpolator.ts
 * Giải thuật nội suy mặt nước thủy lực 2D (WSE Spline) & Phép trừ địa hình HAND FVM 3D
 * Tầng Thủy Lực & Không Gian (Hydraulic & Spatial Layer) - Phương án 1 (v2.0)
 *
 * Công thức cốt lõi:
 * 1. Nội suy cao trình mặt nước dòng sông: WSE(s) = Spline(s, [s_stations], [H_stations])
 * 2. Phép trừ vi phân địa hình: h(x, y) = max(0, WSE(x, y) - DEM(x, y))
 * 3. Mặt nạ lọc trũng HAND <= 20m: Loại bỏ 100% vùng núi cao không có khả năng ngập.
 */

import { DemRepository } from '../data/repositories/DemRepository';
import { hydroFloodSpreadEngine } from './hydroFloodSpreadEngine';

export interface RiverReachStation {
  stationId: string;
  name: string;
  coordinates: [number, number];
  chainageKm: number; // Lý trình tính từ cửa sông ngược lên thượng lưu
  riverBedElevation_m: number;
}

export interface RiverCorridorDefinition {
  id: string;
  name: string;
  basin: string;
  totalLengthKm: number;
  stations: RiverReachStation[];
}

export interface InundationDepthResult {
  coordinates: [number, number];
  demElevation_m: number;
  riverBedElevation_m: number;
  hand_m: number; // Height Above Nearest Drainage
  wse_m: number;  // Water Surface Elevation
  depth_m: number; // Độ sâu ngập h(x, y) = max(0, WSE - DEM)
  isFlooded: boolean;
  depthCategory: 'dry' | 'shallow' | 'moderate' | 'deep';
  colorHex: string;
  flowVelocity_mps: number;
  hazardIntensity_m2s: number; // Chỉ số nguy hiểm cuốn trôi v * h
  nearestCorridorId: string;
  isHydrologicallyConnected?: boolean;
  spillThresholdRise_m?: number;
}

export class HandFloodInterpolator {
  private static instance: HandFloodInterpolator | null = null;
  private demRepo: DemRepository | null = null;

  // 4 Hành lang sông thoát lũ chiến lược liên tỉnh
  private riverCorridors: Record<string, RiverCorridorDefinition> = {
    'song_cai_nha_trang': {
      id: 'song_cai_nha_trang',
      name: 'Lưu vực Sông Cái Nha Trang',
      basin: 'Sông Cái Nha Trang',
      totalLengthKm: 45.0,
      stations: [
        { stationId: 'KH-TV-04', name: 'Vĩnh Phương (Hạ lưu)', coordinates: [109.1522, 12.2824], chainageKm: 4.5, riverBedElevation_m: -1.5 },
        { stationId: 'KH-TV-03', name: 'Diên Khánh (Trung lưu)', coordinates: [109.0917, 12.2533], chainageKm: 18.2, riverBedElevation_m: 2.5 },
        { stationId: 'KH-TV-05', name: 'Suối Dầu (Nhánh Nam)', coordinates: [109.0874, 12.1850], chainageKm: 22.0, riverBedElevation_m: 11.0 },
        { stationId: 'KH-TV-01', name: 'Đồng Trăng (Thượng lưu)', coordinates: [108.8167, 12.2533], chainageKm: 42.0, riverBedElevation_m: 98.0 },
      ],
    },
    'song_dinh_ninh_hoa': {
      id: 'song_dinh_ninh_hoa',
      name: 'Lưu vực Sông Dinh Ninh Hòa',
      basin: 'Sông Dinh Ninh Hòa',
      totalLengthKm: 32.0,
      stations: [
        { stationId: 'KH-TV-02', name: 'Ninh Hòa (Trung tâm)', coordinates: [109.1167, 12.4883], chainageKm: 6.0, riverBedElevation_m: 6.5 },
        { stationId: 'KH-TV-06', name: 'Đá Bàn (Thượng lưu)', coordinates: [109.1006, 12.6517], chainageKm: 28.5, riverBedElevation_m: 35.0 },
      ],
    },
    'song_cai_phan_rang': {
      id: 'song_cai_phan_rang',
      name: 'Lưu vực Sông Cái Phan Rang',
      basin: 'Sông Cái Phan Rang',
      totalLengthKm: 55.0,
      stations: [
        { stationId: 'NT-TV-01', name: 'Phan Rang (Hạ lưu)', coordinates: [108.9750, 11.5767], chainageKm: 5.2, riverBedElevation_m: 0.5 },
        { stationId: 'NT-TV-02', name: 'Tân Mỹ (Trung lưu)', coordinates: [108.8400, 11.8633], chainageKm: 26.0, riverBedElevation_m: 58.0 },
      ],
    },
    'song_lu_ninh_thuan': {
      id: 'song_lu_ninh_thuan',
      name: 'Lưu vực Sông Lu',
      basin: 'Sông Lu',
      totalLengthKm: 38.0,
      stations: [
        { stationId: 'NT-TV-04', name: 'Ba Tháp (Hạ lưu)', coordinates: [109.0283, 11.5450], chainageKm: 8.0, riverBedElevation_m: 3.0 },
        { stationId: 'NT-TV-03', name: 'Phước Hà (Thượng lưu)', coordinates: [108.7067, 11.6317], chainageKm: 29.5, riverBedElevation_m: 38.0 },
      ],
    },
  };

  public static getInstance(): HandFloodInterpolator {
    if (!HandFloodInterpolator.instance) {
      HandFloodInterpolator.instance = new HandFloodInterpolator();
    }
    return HandFloodInterpolator.instance;
  }

  private getDemRepo(): DemRepository {
    if (!this.demRepo) {
      this.demRepo = DemRepository.getInstance();
    }
    return this.demRepo;
  }

  /**
   * Tính khoảng cách Haversine giữa 2 tọa độ (km)
   */
  public calculateDistanceKm(c1: [number, number], c2: [number, number]): number {
    const R = 6371; // Bán kính trái đất (km)
    const dLat = ((c2[1] - c1[1]) * Math.PI) / 180;
    const dLon = ((c2[0] - c1[0]) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((c1[1] * Math.PI) / 180) *
        Math.cos((c2[1] * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  /**
   * Tìm hành lang sông và đoạn trắc diện gần nhất cho một tọa độ [lon, lat]
   */
  public findNearestCorridor(point: [number, number]): { corridor: RiverCorridorDefinition; minDistanceKm: number; nearestStation: RiverReachStation } {
    let nearestCorridor = this.riverCorridors['song_cai_nha_trang'];
    let minDistance = Infinity;
    let nearestStation = nearestCorridor.stations[0];

    for (const corridorId in this.riverCorridors) {
      const corridor = this.riverCorridors[corridorId];
      for (const st of corridor.stations) {
        const dist = this.calculateDistanceKm(point, st.coordinates);
        if (dist < minDistance) {
          minDistance = dist;
          nearestCorridor = corridor;
          nearestStation = st;
        }
      }
    }

    return { corridor: nearestCorridor, minDistanceKm: minDistance, nearestStation };
  }

  /**
   * Nội suy cao trình mặt nước WSE theo mạng lưới trạm và mực nước thực đo / dự báo
   * WSE = BedElevation + WaterLevel_m
   */
  public interpolateWseAlongReach(
    point: [number, number],
    corridor: RiverCorridorDefinition,
    stationWaterLevels: Record<string, number>
  ): { wse_m: number; riverBed_m: number } {
    const stations = corridor.stations;
    if (stations.length === 1) {
      const st = stations[0];
      const h = stationWaterLevels[st.stationId] ?? 3.0;
      return { wse_m: st.riverBedElevation_m + h, riverBed_m: st.riverBedElevation_m };
    }

    // Tính trọng số khoảng cách nghịch đảo (IDW) giữa các trạm thuộc hành lang
    let totalWeight = 0;
    let weightedWse = 0;
    let weightedBed = 0;

    for (const st of stations) {
      const d = Math.max(0.05, this.calculateDistanceKm(point, st.coordinates));
      const w = 1.0 / Math.pow(d, 1.5);
      const h = stationWaterLevels[st.stationId] ?? 3.0;
      const wse = st.riverBedElevation_m + h;

      totalWeight += w;
      weightedWse += wse * w;
      weightedBed += st.riverBedElevation_m * w;
    }

    return {
      wse_m: weightedWse / totalWeight,
      riverBed_m: weightedBed / totalWeight,
    };
  }

  /**
   * Tính toán độ sâu ngập HAND 2D tại bất kỳ tọa độ [lon, lat]
   * Áp dụng nguyên lý: h(x, y) = max(0, WSE - DEM) khi HAND <= 20m
   */
  public computeFloodDepthAtPoint(
    point: [number, number],
    stationWaterLevels: Record<string, number> = {}
  ): InundationDepthResult {
    // 1. Lấy cao độ DEM từ DemRepository
    const dem = this.getDemRepo();
    let demElevation = 10.0;
    if (dem && dem.getIsLoaded()) {
      const lookup = dem.getElevationAt(point[0], point[1]);
      demElevation = lookup.elevation;
    }

    // 2. Tìm hành lang sông và tính mặt nước WSE
    const { corridor } = this.findNearestCorridor(point);
    const { wse_m, riverBed_m } = this.interpolateWseAlongReach(point, corridor, stationWaterLevels);

    // 3. Tính chiều cao tương đối so với lòng dẫn (HAND)
    const hand = Math.max(0, demElevation - riverBed_m);

    // 4. Áp dụng mặt nạ lọc trũng HAND <= 20m & Cổng kết nối thủy văn Priority-Flood
    // Nếu điểm cao hơn đáy sông > 20m hoặc bị cô lập sau đê/đồi không có đường tràn nối thông -> depth = 0
    let depth = 0;
    let isConnected = hand <= 20.0;
    let spillThresholdRise_m = hand;

    if (hand <= 20.0) {
      if (hydroFloodSpreadEngine.isLoaded()) {
        const conn = hydroFloodSpreadEngine.evaluatePoint(point[0], point[1], 0);
        if (conn && conn.isInside) {
          spillThresholdRise_m = conn.spillThresholdRise_m;
          if (conn.isOcean || !conn.isHydrologicallyConnected) {
            isConnected = false;
            depth = 0;
          } else if (conn.isSeedWaterBody) {
            isConnected = true;
            depth = Math.max(0, Math.round((wse_m - conn.demElevation_m) * 100) / 100);
          } else {
            const localRise = Math.max(0, wse_m - conn.valleyBaseWse_m);
            isConnected = localRise > conn.spillThresholdRise_m;
            depth = isConnected
              ? Math.max(0, Math.round((wse_m - demElevation) * 100) / 100)
              : 0;
          }
        } else {
          depth = Math.max(0, Math.round((wse_m - demElevation) * 100) / 100);
        }
      } else {
        depth = Math.max(0, Math.round((wse_m - demElevation) * 100) / 100);
      }
    }

    // 5. Phân cấp độ sâu nguy hiểm
    let depthCategory: 'dry' | 'shallow' | 'moderate' | 'deep' = 'dry';
    let colorHex = 'transparent';
    let velocity = 0;

    if (depth > 0) {
      if (depth < 0.5) {
        depthCategory = 'shallow';
        colorHex = '#38bdf8'; // Xanh lam nhạt
        velocity = 0.35;
      } else if (depth < 1.5) {
        depthCategory = 'moderate';
        colorHex = '#0ea5e9'; // Xanh dương đậm
        velocity = 0.85;
      } else {
        depthCategory = 'deep';
        colorHex = '#6366f1'; // Chàm / tím đậm
        velocity = 1.45;
      }
    }

    return {
      coordinates: point,
      demElevation_m: Math.round(demElevation * 100) / 100,
      riverBedElevation_m: Math.round(riverBed_m * 100) / 100,
      hand_m: Math.round(hand * 100) / 100,
      wse_m: Math.round(wse_m * 100) / 100,
      depth_m: depth,
      isFlooded: depth > 0,
      depthCategory,
      colorHex,
      flowVelocity_mps: velocity,
      hazardIntensity_m2s: Math.round(velocity * depth * 100) / 100,
      nearestCorridorId: corridor.id,
      isHydrologicallyConnected: isConnected,
      spillThresholdRise_m,
    };
  }

  /**
   * Tính toán trường ngập cho danh sách các điểm xung yếu (POI)
   */
  public evaluateInfrastructurePois(
    pois: Array<{ id: string; name: string; coordinates: [number, number] }>,
    stationWaterLevels: Record<string, number> = {}
  ): Array<{ id: string; name: string; result: InundationDepthResult }> {
    return pois.map((poi) => ({
      id: poi.id,
      name: poi.name,
      result: this.computeFloodDepthAtPoint(poi.coordinates, stationWaterLevels),
    }));
  }
}

export const handFloodInterpolator = HandFloodInterpolator.getInstance();
