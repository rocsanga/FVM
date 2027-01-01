/**
 * src/services/urbanBuildingFloodService.ts
 * Dịch vụ tính toán độ sâu ngập theo từng công trình/nhà cửa, tổng hợp khu vực,
 * tìm kiếm công trình trong khu vực, tìm điểm sơ tán gần nhất và đọc mực nước FVM (Read-only).
 * Tách biệt hoàn toàn khỏi luồng ghi trạng thái của bản đồ địa hình chính.
 */

import {
  BUILDING_CATEGORY_LABELS_VI,
  FLOOD_SEVERITY_META,
  type EvacuationShelterOption,
  type FloodImpactSeverity,
  type HouseFloodEvaluation,
  type HouseUserAdjustment,
  type UrbanBuildingFeature,
  type UrbanBuildingProperties,
  type UrbanBuildingSearchHit,
  type UrbanBuildingsFeatureCollection,
  type UrbanFloodZoneSummary,
} from '../types/urbanFlood.types';
import { hydroFloodSpreadEngine } from './hydroFloodSpreadEngine';

const DEFAULT_FLOOR_HEIGHT_M = 3.3;

let cachedShelters: EvacuationShelterOption[] | null = null;

export function normalizeVietnameseSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function haversineDistanceMeters(
  lon1: number,
  lat1: number,
  lon2: number,
  lat2: number
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getBuildingCentroid(feature: UrbanBuildingFeature): [number, number] {
  const ring = feature.geometry?.coordinates?.[0];
  if (!ring || ring.length === 0) return [109.18, 12.24];
  const n =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1]
      ? ring.length - 1
      : ring.length;
  let sumLon = 0;
  let sumLat = 0;
  for (let i = 0; i < n; i++) {
    sumLon += ring[i][0];
    sumLat += ring[i][1];
  }
  return [sumLon / n, sumLat / n];
}

export function classifyFloodSeverity(depthM: number): FloodImpactSeverity {
  if (depthM <= 0.05) return 'safe';
  if (depthM <= 0.4) return 'yard';
  if (depthM <= 1.2) return 'ground_floor';
  if (depthM <= 2.8) return 'deep_first_floor';
  return 'roof_critical';
}

export function evaluateBuildingFlood(
  building: UrbanBuildingProperties,
  waterSurfaceElevM: number,
  adjustment?: HouseUserAdjustment
): HouseFloodEvaluation {
  const floorRaiseM = Math.max(0, (adjustment?.floorRaiseCm ?? 0) / 100);
  const levels = Math.max(1, adjustment?.customLevels ?? building.levels ?? 1);
  const floorHeightM =
    building.levels > 0 && building.height_m > 0
      ? Math.max(2.6, Math.min(5.5, building.height_m / building.levels))
      : DEFAULT_FLOOR_HEIGHT_M;
  const heightM =
    adjustment?.customLevels !== undefined
      ? Number((levels * DEFAULT_FLOOR_HEIGHT_M + 0.6).toFixed(1))
      : building.height_m;

  const groundElevM = building.ground_elev_m;
  const effectiveFloorElevM = Number((groundElevM + floorRaiseM).toFixed(2));
  const depthOutsideM = Math.max(0, Number((waterSurfaceElevM - groundElevM).toFixed(2)));
  const depthInsideHouseM = Math.max(0, Number((waterSurfaceElevM - effectiveFloorElevM).toFixed(2)));

  const severity = classifyFloodSeverity(
    depthInsideHouseM > 0 ? depthInsideHouseM : depthOutsideM > 0.05 ? Math.min(0.35, depthOutsideM) : 0
  );
  const floodedFloorsCount =
    depthInsideHouseM <= 0.05 ? 0 : Math.min(levels, depthInsideHouseM / floorHeightM);
  const floodedFloorRatio =
    depthInsideHouseM <= 0.05 ? 0 : Math.min(1, depthInsideHouseM / floorHeightM);

  const buildingName =
    building.name && building.name.trim().length > 0
      ? building.name.trim()
      : `${BUILDING_CATEGORY_LABELS_VI[building.category]} (${levels} tầng)`;

  let statusSummaryVi: string;
  let safetyAdviceVi: string;

  if (depthOutsideM <= 0.05) {
    statusSummaryVi = 'Khu vực chân nhà hiện khô ráo, mực nước còn thấp hơn nền đất.';
    safetyAdviceVi = 'Theo dõi diễn biến mưa lũ và bản tin cảnh báo từ cơ quan chức năng địa phương.';
  } else if (depthInsideHouseM <= 0.05) {
    statusSummaryVi = `Nước ngập ngoài sân/đường khoảng ${depthOutsideM.toFixed(2)} m, chưa tràn qua nền nhà (+${Math.round(floorRaiseM * 100)} cm).`;
    safetyAdviceVi = 'Chủ động kê cao đồ đạc tầng trệt, kiểm tra thoát nước sân và bao cát chắn cửa.';
  } else if (depthInsideHouseM <= 0.4) {
    statusSummaryVi = `Nước bắt đầu tràn vào nền nhà khoảng ${Math.round(depthInsideHouseM * 100)} cm (ngập mặt sàn tầng trệt).`;
    safetyAdviceVi = 'Ngắt các ổ cắm điện thấp, di chuyển đồ điện tử và phương tiện lên vị trí cao hơn.';
  } else if (depthInsideHouseM <= 1.2) {
    statusSummaryVi = `Nước ngập sâu khoảng ${depthInsideHouseM.toFixed(2)} m trong tầng trệt (~${Math.round(floodedFloorRatio * 100)}% chiều cao tầng 1).`;
    safetyAdviceVi = 'Ngắt cầu dao tổng tầng 1, không đi lại bằng xe máy qua vùng ngập, sẵn sàng sơ tán.';
  } else if (depthInsideHouseM <= 2.8) {
    statusSummaryVi =
      levels <= 1
        ? `Nguy hiểm: Nước dâng khoảng ${depthInsideHouseM.toFixed(2)} m, gần chạm trần nhà cấp 4.`
        : `Nước ngập sâu ${depthInsideHouseM.toFixed(2)} m (~${Math.round(floodedFloorRatio * 100)}% tầng 1). Cần di chuyển lên tầng 2.`;
    safetyAdviceVi =
      levels <= 1
        ? 'Sơ tán khẩn cấp đến nhà cao tầng hoặc điểm tránh trú an toàn gần nhất trước khi nước tiếp tục lên.'
        : 'Di chuyển toàn bộ người lên tầng 2 trở lên, mang theo đèn pin, nước uống và sạc dự phòng.';
  } else {
    statusSummaryVi =
      levels <= 1
        ? `Rất nguy hiểm: Nước dâng ${depthInsideHouseM.toFixed(2)} m, có nguy cơ ngập qua mái nhà 1 tầng.`
        : `Rất nguy hiểm: Nước dâng ${depthInsideHouseM.toFixed(2)} m (ước tính chạm/ngập tầng ${Math.min(levels, Math.floor(floodedFloorsCount) + 1)}).`;
    safetyAdviceVi = 'Tình huống khẩn cấp! Liên hệ lực lượng cứu hộ địa phương và sơ tán lên điểm cao an toàn ngay.';
  }

  return {
    buildingId: building.id,
    buildingName,
    category: building.category,
    levels,
    heightM,
    groundElevM,
    effectiveFloorElevM,
    waterSurfaceElevM: Number(waterSurfaceElevM.toFixed(2)),
    depthOutsideM,
    depthInsideHouseM,
    floodedFloorRatio: Number(floodedFloorRatio.toFixed(2)),
    floodedFloorsCount: Number(floodedFloorsCount.toFixed(2)),
    severity,
    severityLabelVi: FLOOD_SEVERITY_META[severity].labelVi,
    statusSummaryVi,
    safetyAdviceVi,
  };
}

export function summarizeZoneFloodImpact(
  collection: UrbanBuildingsFeatureCollection | null,
  waterSurfaceElevM: number
): UrbanFloodZoneSummary {
  if (!collection || collection.features.length === 0) {
    return {
      totalBuildings: 0,
      safeCount: 0,
      yardCount: 0,
      groundFloorCount: 0,
      deepFirstFloorCount: 0,
      roofCriticalCount: 0,
      floodedCount: 0,
      maxDepthM: 0,
    };
  }

  let safeCount = 0;
  let yardCount = 0;
  let groundFloorCount = 0;
  let deepFirstFloorCount = 0;
  let roofCriticalCount = 0;
  let maxDepthM = 0;

  for (let i = 0; i < collection.features.length; i++) {
    const elev = collection.features[i].properties.ground_elev_m;
    const depth = Math.max(0, waterSurfaceElevM - elev);
    if (depth > maxDepthM) maxDepthM = depth;
    const sev = classifyFloodSeverity(depth);
    if (sev === 'safe') safeCount++;
    else if (sev === 'yard') yardCount++;
    else if (sev === 'ground_floor') groundFloorCount++;
    else if (sev === 'deep_first_floor') deepFirstFloorCount++;
    else roofCriticalCount++;
  }

  const totalBuildings = collection.features.length;
  return {
    totalBuildings,
    safeCount,
    yardCount,
    groundFloorCount,
    deepFirstFloorCount,
    roofCriticalCount,
    floodedCount: totalBuildings - safeCount,
    maxDepthM: Number(maxDepthM.toFixed(2)),
  };
}

export function searchBuildingsInZone(
  collection: UrbanBuildingsFeatureCollection | null,
  rawQuery: string,
  limit = 8
): UrbanBuildingSearchHit[] {
  if (!collection || collection.features.length === 0) return [];
  const q = normalizeVietnameseSearch(rawQuery);
  if (q.length < 2) return [];

  const matches: Array<{ score: number; hit: UrbanBuildingSearchHit }> = [];

  for (let i = 0; i < collection.features.length; i++) {
    const feat = collection.features[i];
    const p = feat.properties;
    const catLabel = BUILDING_CATEGORY_LABELS_VI[p.category] || 'Công trình';
    const rawName = p.name?.trim() || '';
    const normName = normalizeVietnameseSearch(rawName);
    const normCat = normalizeVietnameseSearch(catLabel);

    let score = -1;
    if (normName && normName.startsWith(q)) {
      score = 100;
    } else if (normName && normName.includes(q)) {
      score = 80;
    } else if (normCat.includes(q)) {
      score = rawName ? 55 : 35;
    }

    if (score > 0) {
      if (p.category === 'hospital' || p.category === 'school' || p.category === 'public') {
        score += 10;
      }
      matches.push({
        score,
        hit: {
          feature: feat,
          centroid: getBuildingCentroid(feat),
          displayName: rawName || `${catLabel} (${p.levels} tầng)`,
        },
      });
    }
  }

  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, limit).map((m) => m.hit);
}

export function findNearestBuildingToPoint(
  collection: UrbanBuildingsFeatureCollection | null,
  lon: number,
  lat: number,
  maxDistanceMeters = 450
): UrbanBuildingSearchHit | null {
  if (!collection || collection.features.length === 0) return null;
  let bestFeature: UrbanBuildingFeature | null = null;
  let bestCentroid: [number, number] = [lon, lat];
  let bestDist = Infinity;

  for (let i = 0; i < collection.features.length; i++) {
    const feat = collection.features[i];
    const c = getBuildingCentroid(feat);
    const d = haversineDistanceMeters(lon, lat, c[0], c[1]);
    if (d < bestDist) {
      bestDist = d;
      bestFeature = feat;
      bestCentroid = c;
    }
  }

  if (!bestFeature || bestDist > maxDistanceMeters) {
    return null;
  }

  const p = bestFeature.properties;
  return {
    feature: bestFeature,
    centroid: bestCentroid,
    displayName: p.name?.trim() || `${BUILDING_CATEGORY_LABELS_VI[p.category]} (${p.levels} tầng)`,
    distanceMeters: Math.round(bestDist),
  };
}

export async function loadEvacuationShelters(): Promise<EvacuationShelterOption[]> {
  if (cachedShelters) return cachedShelters;

  const urls = ['/data/evacuation_points_unified.json', '/data/evacuation_shelters_verified.json'];
  for (const url of urls) {
    try {
      const resp = await fetch(url);
      if (!resp.ok) continue;
      const geo = (await resp.json()) as {
        features?: Array<{
          geometry?: { type?: string; coordinates?: number[] };
          properties?: Record<string, unknown>;
        }>;
      };
      const features = geo.features || [];
      const shelters: EvacuationShelterOption[] = [];
      for (const f of features) {
        if (f.geometry?.type !== 'Point' || !Array.isArray(f.geometry.coordinates)) continue;
        const p = f.properties || {};
        if (p.feature_type && p.feature_type !== 'shelter') continue;
        const [lon, lat] = f.geometry.coordinates;
        if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
        shelters.push({
          id: String(p.id ?? `shelter_${shelters.length + 1}`),
          name: String(p.name ?? 'Điểm sơ tán an toàn'),
          address: String(p.address ?? p.district ?? 'Khánh Hòa'),
          district: String(p.district ?? ''),
          safeElevationM: Number(p.elevation_safe_m ?? p.safe_elevation_m ?? 20),
          capacityPeople: Number(p.capacity_people ?? 1000),
          contactPhone: typeof p.contact_phone === 'string' ? p.contact_phone : undefined,
          coords: [lon, lat],
        });
      }
      if (shelters.length > 0) {
        cachedShelters = shelters;
        return shelters;
      }
    } catch {
      // Thử nguồn dự phòng tiếp theo
    }
  }

  return [];
}

export function findNearestEvacuationShelters(
  lon: number,
  lat: number,
  shelters: readonly EvacuationShelterOption[],
  limit = 3
): EvacuationShelterOption[] {
  return shelters
    .map((s) => ({
      ...s,
      distanceMeters: Math.round(haversineDistanceMeters(lon, lat, s.coords[0], s.coords[1])),
    }))
    .sort((a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity))
    .slice(0, limit);
}

/**
 * Đọc mực nước (WSE) từ động cơ thủy lực chính của FVM ở chế độ CHỈ ĐỌC (Read-only)
 * Không kích hoạt tải lại hay ghi đè trạng thái của bản đồ chính.
 */
export function sampleHydroEngineWaterElevation(
  lon: number,
  lat: number,
  timelineHour = 12
): { available: boolean; wseM: number | null; depthM: number | null } {
  if (!hydroFloodSpreadEngine.isLoaded()) {
    return { available: false, wseM: null, depthM: null };
  }
  const sample = hydroFloodSpreadEngine.evaluatePoint(lon, lat, timelineHour, {
    rainfallMultiplier: 1.4,
    hasFlood: true,
  });
  if (!sample || !sample.isInside || !Number.isFinite(sample.wse_m)) {
    return { available: false, wseM: null, depthM: null };
  }
  return {
    available: true,
    wseM: Number(sample.wse_m.toFixed(1)),
    depthM: Number(sample.depth_m.toFixed(2)),
  };
}

export function formatDistanceVi(meters?: number): string {
  if (meters === undefined || !Number.isFinite(meters)) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}
