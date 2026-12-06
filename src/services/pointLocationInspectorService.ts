/**
 * src/services/pointLocationInspectorService.ts
 * Dịch vụ Phân Tích Vị Trí Khi Người Dùng Nhấn Đúp Chuột Trên Bản Đồ 3D
 *
 * Cung cấp đầy đủ thông tin tại tọa độ [lon, lat]:
 * 1. Thuộc khu vực nào (ĐVHC cấp xã/phường/đặc khu trong 65 ĐVHC Tỉnh Khánh Hòa, ranh giới tỉnh, lưu vực)
 * 2. Nhiệt độ & Lượng mưa thời gian thực (qua WeatherApiLoader / Open-Meteo)
 * 3. Tình trạng ngập lụt hiện tại tại điểm & vùng lân cận (qua HydroFloodSpreadEngine + HEC-RAS hazard check)
 */

import khanhHoaSimplifiedData from '../data/khanhhoa_boundary_simplified.json';
import { DemRepository } from '../data/repositories/DemRepository';
import {
  REGIONAL_AREAS_CONFIG,
  WeatherApiLoader,
  type DistrictAreaConfig,
} from '../data/loaders/weatherApiLoader';
import { isInsideHydroDomain } from '../data/loaders/userLocationLoader';
import {
  hydroFloodSpreadEngine,
  type FloodScenarioParams,
} from './hydroFloodSpreadEngine';
import type { PointWeatherWindSummary } from '../types/location.types';

export interface AdminUnitFeature {
  properties: {
    id: string;
    name: string;
    type: 'ward' | 'commune' | 'special_zone' | string;
    type_label: string;
    province: string;
    former_units?: string;
    center_lon: number;
    center_lat: number;
  };
  geometry?: {
    type: string;
    coordinates: [number, number];
  };
}

export interface FloodHazardZoneFeature {
  properties: {
    id: string;
    name: string;
    return_period: number;
    depth_range_m: string;
    basin?: string;
  };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: any;
  };
}

export interface InspectedAreaInfo {
  isInsideKhanhHoa: boolean;
  isOcean: boolean;
  provinceName: string;
  adminUnitName: string;
  adminUnitType: string;
  formerUnits?: string;
  subRegionName: string;
  relatedRiver?: string;
  distanceToUnitCenterKm: number;
  displayAreaText: string;
}

export type PointFloodStatusCode =
  | 'flooded'
  | 'dry'
  | 'river'
  | 'lake'
  | 'ocean'
  | 'outside';

export interface InspectedFloodStatus {
  status: PointFloodStatusCode;
  isFlooded: boolean;
  statusLabel: string;
  detailText: string;
  depthM: number;
  demElevationM: number;
  wseM: number;
  flowVelocityMps: number;
  spillThresholdRiseM: number;
  nearestFloodDistanceM: number | null;
  nearestFloodDirectionVi: string | null;
  floodedNearbyPct: number;
  timelineHour: number;
  isSimulationActive: boolean;
  hazardZoneMatch: {
    name: string;
    returnPeriod: number;
    depthRangeM: string;
  } | null;
}

export interface PointInspectionData {
  lon: number;
  lat: number;
  elevationM: number | null;
  area: InspectedAreaInfo;
  flood: InspectedFloodStatus;
  weather: PointWeatherWindSummary | null;
  weatherLoading: boolean;
  inspectedAt: string;
}

const khanhHoaRings: number[][][] = khanhHoaSimplifiedData.coordinates as number[][][];

/**
 * Tính khoảng cách Haversine (km) giữa 2 tọa độ địa lý
 */
export function haversineDistanceKm(
  lon1: number,
  lat1: number,
  lon2: number,
  lat2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Kiểm tra điểm có nằm bên trong một vòng đa giác (Ray-Casting)
 */
export function isPointInRing(lon: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isPointInPolygonCoords(lon: number, lat: number, rings: number[][][]): boolean {
  if (!rings || rings.length === 0) return false;
  if (!isPointInRing(lon, lat, rings[0])) return false;
  for (let i = 1; i < rings.length; i++) {
    if (isPointInRing(lon, lat, rings[i])) return false;
  }
  return true;
}

/**
 * Kiểm tra tọa độ [lon, lat] có thuộc lãnh thổ đất liền / đảo của Tỉnh Khánh Hòa mới hay không
 */
export function isPointInKhanhHoaBoundary(lon: number, lat: number): boolean {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return false;

  // Đặc khu Trường Sa (ngoài vùng bounding box đất liền)
  if (haversineDistanceKm(lon, lat, 111.9167, 8.6417) <= 180) {
    return true;
  }

  for (let i = 0; i < khanhHoaRings.length; i++) {
    if (isPointInRing(lon, lat, khanhHoaRings[i])) {
      return true;
    }
  }
  return false;
}

class PointLocationInspectorService {
  private static instance: PointLocationInspectorService | null = null;

  private adminUnits: AdminUnitFeature[] = [];
  private adminUnitsLoaded = false;
  private adminUnitsPromise: Promise<void> | null = null;

  private hazardZones: FloodHazardZoneFeature[] = [];
  private hazardZonesLoaded = false;
  private hazardZonesPromise: Promise<void> | null = null;

  public static getInstance(): PointLocationInspectorService {
    if (!PointLocationInspectorService.instance) {
      PointLocationInspectorService.instance = new PointLocationInspectorService();
    }
    return PointLocationInspectorService.instance;
  }

  public setAdminUnits(units: AdminUnitFeature[]): void {
    this.adminUnits = units;
    this.adminUnitsLoaded = true;
  }

  public setHazardZones(zones: FloodHazardZoneFeature[]): void {
    this.hazardZones = zones;
    this.hazardZonesLoaded = true;
  }

  /**
   * Nạp danh sách 65 ĐVHC cấp xã/phường/đặc khu Tỉnh Khánh Hòa
   */
  public async ensureAdminUnitsLoaded(): Promise<void> {
    if (this.adminUnitsLoaded) return;
    if (this.adminUnitsPromise) return this.adminUnitsPromise;

    this.adminUnitsPromise = (async () => {
      try {
        if (typeof window === 'undefined') {
          const nodeFs = 'fs';
          const nodePath = 'path';
          const fs = await import(/* @vite-ignore */ nodeFs);
          const path = await import(/* @vite-ignore */ nodePath);
          const filePath = path.resolve(process.cwd(), 'public/data/khanhhoa_districts.geojson');
          if (fs.existsSync(filePath)) {
            const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
            if (Array.isArray(raw?.features)) {
              this.adminUnits = raw.features;
            }
          }
          this.adminUnitsLoaded = true;
          return;
        }

        const res = await fetch('/data/khanhhoa_districts.geojson');
        if (res.ok) {
          const raw = await res.json();
          if (Array.isArray(raw?.features)) {
            this.adminUnits = raw.features;
          }
        }
        this.adminUnitsLoaded = true;
      } catch (err) {
        console.warn('[PointLocationInspector] Không thể nạp khanhhoa_districts.geojson:', err);
      } finally {
        this.adminUnitsPromise = null;
      }
    })();

    return this.adminUnitsPromise;
  }

  /**
   * Nạp các đa giác phân vùng nguy cơ ngập HEC-RAS (tham chiếu quy hoạch)
   */
  public async ensureHazardZonesLoaded(): Promise<void> {
    if (this.hazardZonesLoaded) return;
    if (this.hazardZonesPromise) return this.hazardZonesPromise;

    this.hazardZonesPromise = (async () => {
      try {
        if (typeof window === 'undefined') {
          const nodeFs = 'fs';
          const nodePath = 'path';
          const fs = await import(/* @vite-ignore */ nodeFs);
          const path = await import(/* @vite-ignore */ nodePath);
          const filePath = path.resolve(process.cwd(), 'public/data/flood_zones_unified.json');
          if (fs.existsSync(filePath)) {
            const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
            if (Array.isArray(raw?.features)) {
              this.hazardZones = raw.features;
            }
          }
          this.hazardZonesLoaded = true;
          return;
        }

        const res = await fetch('/data/flood_zones_unified.json');
        if (res.ok) {
          const raw = await res.json();
          if (Array.isArray(raw?.features)) {
            this.hazardZones = raw.features;
          }
        }
        this.hazardZonesLoaded = true;
      } catch (err) {
        console.warn('[PointLocationInspector] Không thể nạp flood_zones_unified.json:', err);
      } finally {
        this.hazardZonesPromise = null;
      }
    })();

    return this.hazardZonesPromise;
  }

  private findNearestSubRegion(lon: number, lat: number): { region: DistrictAreaConfig; distKm: number } {
    let bestRegion = REGIONAL_AREAS_CONFIG[0];
    let bestDist = Infinity;

    for (const cfg of REGIONAL_AREAS_CONFIG) {
      const d = haversineDistanceKm(lon, lat, cfg.coordinates[0], cfg.coordinates[1]);
      if (d < bestDist) {
        bestDist = d;
        bestRegion = cfg;
      }
    }

    return { region: bestRegion, distKm: bestDist };
  }

  private findNearestAdminUnit(
    lon: number,
    lat: number
  ): { unit: AdminUnitFeature['properties'] | null; distKm: number } {
    if (this.adminUnits.length === 0) {
      return { unit: null, distKm: Infinity };
    }

    let best = this.adminUnits[0].properties;
    let bestDist = Infinity;

    for (const feat of this.adminUnits) {
      const p = feat.properties;
      const uLon = p.center_lon ?? feat.geometry?.coordinates?.[0];
      const uLat = p.center_lat ?? feat.geometry?.coordinates?.[1];
      if (!Number.isFinite(uLon) || !Number.isFinite(uLat)) continue;
      const d = haversineDistanceKm(lon, lat, uLon, uLat);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }

    return { unit: best, distKm: bestDist };
  }

  private findMatchingHazardZone(
    lon: number,
    lat: number
  ): InspectedFloodStatus['hazardZoneMatch'] {
    for (const z of this.hazardZones) {
      const geom = z.geometry;
      if (!geom) continue;
      let hit = false;
      if (geom.type === 'Polygon') {
        hit = isPointInPolygonCoords(lon, lat, geom.coordinates);
      } else if (geom.type === 'MultiPolygon') {
        hit = (geom.coordinates as number[][][][]).some((poly) =>
          isPointInPolygonCoords(lon, lat, poly)
        );
      }
      if (hit) {
        return {
          name: z.properties.name,
          returnPeriod: z.properties.return_period,
          depthRangeM: z.properties.depth_range_m,
        };
      }
    }
    return null;
  }

  /**
   * Xác định vị trí thuộc khu vực hành chính & địa lý nào
   */
  public resolveAreaForPoint(
    lon: number,
    lat: number,
    options?: { isOceanHint?: boolean; elevationM?: number | null }
  ): InspectedAreaInfo {
    const insideProvince = isPointInKhanhHoaBoundary(lon, lat);
    const { region, distKm: regionDistKm } = this.findNearestSubRegion(lon, lat);
    const { unit, distKm: unitDistKm } = this.findNearestAdminUnit(lon, lat);

    const adminUnitName = unit?.name || region.name;
    const adminUnitType = unit?.type_label || 'Khu vực';
    const distanceToUnitCenterKm =
      Math.round((Number.isFinite(unitDistKm) ? unitDistKm : regionDistKm) * 10) / 10;

    // Kiểm tra xem điểm có nằm trên vùng biển khơi (ngoài đường bờ biển Khánh Hòa) hay không
    const looksLikeOffshoreEastSea =
      !insideProvince &&
      (options?.isOceanHint === true ||
        ((options?.elevationM === null ||
          options?.elevationM === undefined ||
          options.elevationM <= 0) &&
          lon >= 108.85 &&
          lon <= 112.5 &&
          lat >= 8.0 &&
          lat <= 13.0));

    if (insideProvince) {
      return {
        isInsideKhanhHoa: true,
        isOcean: false,
        provinceName: 'Tỉnh Khánh Hòa',
        adminUnitName,
        adminUnitType,
        formerUnits: unit?.former_units,
        subRegionName: region.name,
        relatedRiver: region.relatedRiver,
        distanceToUnitCenterKm,
        displayAreaText: `${adminUnitName}, Tỉnh Khánh Hòa`,
      };
    }

    if (looksLikeOffshoreEastSea) {
      return {
        isInsideKhanhHoa: false,
        isOcean: true,
        provinceName: 'Biển Đông (Ngoài khơi Khánh Hòa)',
        adminUnitName,
        adminUnitType,
        formerUnits: unit?.former_units,
        subRegionName: region.name,
        relatedRiver: region.relatedRiver,
        distanceToUnitCenterKm,
        displayAreaText: `Vùng biển Đông (ngoài khơi ${adminUnitName})`,
      };
    }

    return {
      isInsideKhanhHoa: false,
      isOcean: false,
      provinceName: 'Ngoài ranh giới Tỉnh Khánh Hòa',
      adminUnitName,
      adminUnitType,
      formerUnits: unit?.former_units,
      subRegionName: region.name,
      relatedRiver: region.relatedRiver,
      distanceToUnitCenterKm,
      displayAreaText: `Ngoài phạm vi Tỉnh Khánh Hòa (cách ${adminUnitName} ~${distanceToUnitCenterKm} km)`,
    };
  }

  /**
   * Đánh giá tình trạng ngập lụt hiện tại tại tọa độ [lon, lat]
   */
  public evaluateFloodStatusAtPoint(
    lon: number,
    lat: number,
    timelineHour: number = 0,
    whatIfScenario: FloodScenarioParams = {}
  ): InspectedFloodStatus {
    const isSimulationActive =
      whatIfScenario.hasFlood === true && timelineHour > 0 && timelineHour < 72;
    const hazardZoneMatch = this.findMatchingHazardZone(lon, lat);

    const demRepo = DemRepository.getInstance();
    const demRes = demRepo.getIsLoaded() ? demRepo.getElevationAt(lon, lat) : null;
    const fallbackDemElev = demRes?.isInside ? demRes.dtmElevation ?? demRes.elevation : 0;

    if (!isInsideHydroDomain(lon, lat)) {
      return {
        status: 'outside',
        isFlooded: false,
        statusLabel: 'Ngoài vùng mô phỏng thủy lực 3D',
        detailText:
          'Điểm nằm ngoài lưới thủy lực Priority-Flood Khánh Hòa – Ninh Thuận.',
        depthM: 0,
        demElevationM: fallbackDemElev,
        wseM: fallbackDemElev,
        flowVelocityMps: 0,
        spillThresholdRiseM: 999,
        nearestFloodDistanceM: null,
        nearestFloodDirectionVi: null,
        floodedNearbyPct: 0,
        timelineHour,
        isSimulationActive,
        hazardZoneMatch,
      };
    }

    if (!hydroFloodSpreadEngine.isLoaded()) {
      return {
        status: 'dry',
        isFlooded: false,
        statusLabel: 'Đang kiểm tra lưới ngập...',
        detailText: 'Lưới thủy lực Priority-Flood đang được nạp vào bộ nhớ.',
        depthM: 0,
        demElevationM: fallbackDemElev,
        wseM: fallbackDemElev,
        flowVelocityMps: 0,
        spillThresholdRiseM: 999,
        nearestFloodDistanceM: null,
        nearestFloodDirectionVi: null,
        floodedNearbyPct: 0,
        timelineHour,
        isSimulationActive,
        hazardZoneMatch,
      };
    }

    const pt = hydroFloodSpreadEngine.evaluatePoint(lon, lat, timelineHour, whatIfScenario);
    const around = hydroFloodSpreadEngine.scanFloodAroundPoint(
      lon,
      lat,
      1000,
      timelineHour,
      whatIfScenario
    );

    if (!pt || !pt.isInside) {
      return {
        status: 'outside',
        isFlooded: false,
        statusLabel: 'Ngoài vùng mô phỏng thủy lực 3D',
        detailText: 'Điểm nằm ngoài lưới thủy lực 3D.',
        depthM: 0,
        demElevationM: fallbackDemElev,
        wseM: fallbackDemElev,
        flowVelocityMps: 0,
        spillThresholdRiseM: 999,
        nearestFloodDistanceM: null,
        nearestFloodDirectionVi: null,
        floodedNearbyPct: 0,
        timelineHour,
        isSimulationActive,
        hazardZoneMatch,
      };
    }

    if (pt.isOcean || pt.seedType === 'ocean') {
      return {
        status: 'ocean',
        isFlooded: false,
        statusLabel: 'Trên mặt biển',
        detailText: 'Vị trí nằm trên vùng mặt nước biển, không thuộc đất liền.',
        depthM: 0,
        demElevationM: pt.demElevation_m,
        wseM: 0,
        flowVelocityMps: 0,
        spillThresholdRiseM: 0,
        nearestFloodDistanceM: around.around.nearestFloodDistanceM,
        nearestFloodDirectionVi: around.around.nearestFloodDirectionVi,
        floodedNearbyPct: around.around.floodedPct,
        timelineHour,
        isSimulationActive,
        hazardZoneMatch,
      };
    }

    if (pt.seedType === 'river') {
      return {
        status: 'river',
        isFlooded: false,
        statusLabel: 'Trong lòng sông / kênh dẫn',
        detailText: `Vị trí nằm trong lòng dòng chảy tự nhiên (mực nước sâu ~${pt.depth_m.toFixed(2)} m).`,
        depthM: pt.depth_m,
        demElevationM: pt.demElevation_m,
        wseM: pt.wse_m,
        flowVelocityMps: pt.flowVelocity_mps,
        spillThresholdRiseM: 0,
        nearestFloodDistanceM: around.around.nearestFloodDistanceM,
        nearestFloodDirectionVi: around.around.nearestFloodDirectionVi,
        floodedNearbyPct: around.around.floodedPct,
        timelineHour,
        isSimulationActive,
        hazardZoneMatch,
      };
    }

    if (pt.seedType === 'lake') {
      return {
        status: 'lake',
        isFlooded: false,
        statusLabel: 'Trong lòng hồ / đầm phá',
        detailText: `Vị trí nằm trong vùng chứa nước hồ/đầm (độ sâu ~${pt.depth_m.toFixed(2)} m).`,
        depthM: pt.depth_m,
        demElevationM: pt.demElevation_m,
        wseM: pt.wse_m,
        flowVelocityMps: pt.flowVelocity_mps,
        spillThresholdRiseM: 0,
        nearestFloodDistanceM: around.around.nearestFloodDistanceM,
        nearestFloodDirectionVi: around.around.nearestFloodDirectionVi,
        floodedNearbyPct: around.around.floodedPct,
        timelineHour,
        isSimulationActive,
        hazardZoneMatch,
      };
    }

    if (pt.isFlooded && pt.depth_m > 0.02) {
      const severity =
        pt.depth_m >= 1.5
          ? 'Ngập sâu nghiêm trọng'
          : pt.depth_m >= 0.5
            ? 'Ngập trung bình'
            : 'Ngập nông';
      return {
        status: 'flooded',
        isFlooded: true,
        statusLabel: `Đang ngập ${pt.depth_m.toFixed(2)} m`,
        detailText: `${severity} • Mực nước +${pt.wse_m.toFixed(1)} m, vận tốc dòng chảy ${pt.flowVelocity_mps.toFixed(2)} m/s.`,
        depthM: pt.depth_m,
        demElevationM: pt.demElevation_m,
        wseM: pt.wse_m,
        flowVelocityMps: pt.flowVelocity_mps,
        spillThresholdRiseM: pt.spillThresholdRise_m,
        nearestFloodDistanceM: 0,
        nearestFloodDirectionVi: null,
        floodedNearbyPct: around.around.floodedPct,
        timelineHour,
        isSimulationActive,
        hazardZoneMatch,
      };
    }

    // Không ngập theo kịch bản mô phỏng hiện tại
    const nearbyHint =
      around.around.floodedCellsCount > 0 && around.around.nearestFloodDistanceM !== null
        ? `Lưu ý mô phỏng: có vùng ngập cách ${around.around.nearestFloodDistanceM} m về hướng ${around.around.nearestFloodDirectionVi}.`
        : pt.spillThresholdRise_m < 900
          ? `Không ngập theo mô phỏng • Ngưỡng tràn ước tính: cần nước sông dâng thêm +${pt.spillThresholdRise_m.toFixed(1)} m.`
          : 'Không ngập theo mô phỏng • Địa hình cao / không kết nối tràn lũ trên lưới.';

    return {
      status: 'dry',
      isFlooded: false,
      statusLabel: 'Không ngập (theo mô phỏng)',
      detailText: nearbyHint,
      depthM: 0,
      demElevationM: pt.demElevation_m,
      wseM: pt.wse_m,
      flowVelocityMps: 0,
      spillThresholdRiseM: pt.spillThresholdRise_m,
      nearestFloodDistanceM: around.around.nearestFloodDistanceM,
      nearestFloodDirectionVi: around.around.nearestFloodDirectionVi,
      floodedNearbyPct: around.around.floodedPct,
      timelineHour,
      isSimulationActive,
      hazardZoneMatch,
    };
  }

  /**
   * Tổng hợp tức thời thông tin địa lý + tình trạng ngập (chưa bao gồm API thời tiết async)
   */
  public buildSynchronousSnapshot(
    lon: number,
    lat: number,
    timelineHour: number = 0,
    whatIfScenario: FloodScenarioParams = {}
  ): Omit<PointInspectionData, 'weather' | 'weatherLoading'> {
    const roundedLon = Math.round(lon * 100000) / 100000;
    const roundedLat = Math.round(lat * 100000) / 100000;

    const demRepo = DemRepository.getInstance();
    const demRes = demRepo.getIsLoaded() ? demRepo.getElevationAt(roundedLon, roundedLat) : null;
    const elevationM = demRes && demRes.isInside ? demRes.dtmElevation ?? demRes.elevation : null;

    const flood = this.evaluateFloodStatusAtPoint(
      roundedLon,
      roundedLat,
      timelineHour,
      whatIfScenario
    );

    const area = this.resolveAreaForPoint(roundedLon, roundedLat, {
      isOceanHint: flood.status === 'ocean',
      elevationM: elevationM ?? flood.demElevationM,
    });

    return {
      lon: roundedLon,
      lat: roundedLat,
      elevationM: elevationM ?? (flood.demElevationM !== 0 ? flood.demElevationM : null),
      area,
      flood,
      inspectedAt: new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  }

  /**
   * Tải dữ liệu thời tiết (nhiệt độ, lượng mưa, gió) tại tọa độ [lat, lon]
   */
  public async fetchPointWeather(lat: number, lon: number): Promise<PointWeatherWindSummary> {
    return WeatherApiLoader.fetchPointRainWind(lat, lon);
  }
}

export const pointLocationInspectorService = PointLocationInspectorService.getInstance();
export { PointLocationInspectorService };
