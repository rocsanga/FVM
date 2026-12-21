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
  type PlanarVsHandCrossCheckResult,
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

export type PointTerrainZoneType =
  | 'mountain'
  | 'river'
  | 'ocean'
  | 'lake'
  | 'land';

export type PointFloodDecisionCategory =
  | 'flooded'
  | 'dry'
  | 'unfloodable'
  | 'water_body';

export type PointFloodStatusCode =
  | 'flooded'
  | 'dry'
  | 'unfloodable'
  | 'river'
  | 'lake'
  | 'ocean'
  | 'outside';

export interface PointInspectionHints {
  mapHitZone?: 'river' | 'lake' | 'ocean' | null;
  waterBodyName?: string | null;
}

export interface InspectedFloodStatus {
  status: PointFloodStatusCode;
  zoneType: PointTerrainZoneType;
  zoneLabel: string;
  decisionCategory: PointFloodDecisionCategory;
  decisionLabel: string;
  waterBodyName?: string | null;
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
  planarHandCrossCheck?: PlanarVsHandCrossCheckResult | null;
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

interface RingBBox {
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
}

function computeRingBBox(ring: number[][]): RingBBox {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const lon = ring[i][0];
    const lat = ring[i][1];
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return { minLon, minLat, maxLon, maxLat };
}

function computeGeometryBBox(type: string, coordinates: any): RingBBox {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  const expand = (ring: number[][]) => {
    for (let i = 0; i < ring.length; i++) {
      const lon = ring[i][0];
      const lat = ring[i][1];
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  };
  if (type === 'Polygon' && Array.isArray(coordinates?.[0])) {
    expand(coordinates[0]);
  } else if (type === 'MultiPolygon' && Array.isArray(coordinates)) {
    for (const poly of coordinates) {
      if (Array.isArray(poly?.[0])) expand(poly[0]);
    }
  }
  return { minLon, minLat, maxLon, maxLat };
}

const khanhHoaRingsWithBBox = khanhHoaRings.map((ring) => ({
  ring,
  ...computeRingBBox(ring),
}));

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
  if (lat < 10.8 && haversineDistanceKm(lon, lat, 111.9167, 8.6417) <= 180) {
    return true;
  }

  for (let i = 0; i < khanhHoaRingsWithBBox.length; i++) {
    const entry = khanhHoaRingsWithBBox[i];
    if (
      lon < entry.minLon ||
      lon > entry.maxLon ||
      lat < entry.minLat ||
      lat > entry.maxLat
    ) {
      continue;
    }
    if (isPointInRing(lon, lat, entry.ring)) {
      return true;
    }
  }
  return false;
}

interface WaterBodyPolygonFeature {
  properties: {
    id?: string;
    name?: string;
    water_body_type?: string;
  };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: any;
  };
}

class PointLocationInspectorService {
  private static instance: PointLocationInspectorService | null = null;

  private adminUnits: AdminUnitFeature[] = [];
  private adminUnitsLoaded = false;
  private adminUnitsPromise: Promise<void> | null = null;

  private hazardZones: Array<FloodHazardZoneFeature & { _bbox?: RingBBox }> = [];
  private hazardZonesLoaded = false;
  private hazardZonesPromise: Promise<void> | null = null;

  private waterBodies: Array<WaterBodyPolygonFeature & { _bbox?: RingBBox }> = [];
  private waterBodiesLoaded = false;
  private waterBodiesPromise: Promise<void> | null = null;

  public isAllDataLoaded(): boolean {
    return this.adminUnitsLoaded && this.hazardZonesLoaded && this.waterBodiesLoaded;
  }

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
    this.hazardZones = zones.map((z) => ({
      ...z,
      _bbox: z.geometry ? computeGeometryBBox(z.geometry.type, z.geometry.coordinates) : undefined,
    }));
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
              this.setHazardZones(raw.features);
            }
          }
          this.hazardZonesLoaded = true;
          return;
        }

        const res = await fetch('/data/flood_zones_unified.json');
        if (res.ok) {
          const raw = await res.json();
          if (Array.isArray(raw?.features)) {
            this.setHazardZones(raw.features);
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

  /**
   * Nạp các đa giác mặt nước hồ, đầm phá và vịnh ven bờ (khanhhoa_ninhthuan_water_surface_poly.geojson + hồ tùy biến River Studio)
   */
  public async ensureWaterBodiesLoaded(): Promise<void> {
    if (this.waterBodiesLoaded) return;
    if (this.waterBodiesPromise) return this.waterBodiesPromise;

    this.waterBodiesPromise = (async () => {
      try {
        const mergeWaterBodies = (baseFeatures: WaterBodyPolygonFeature[], catalog: any) => {
          const deletedIds = new Set<string>();
          const deletedNames = new Set<string>();
          if (Array.isArray(catalog?.deleted)) {
            for (const d of catalog.deleted) {
              if (d?.id !== undefined && d?.id !== null) deletedIds.add(String(d.id));
              if (d?.name) deletedNames.add(String(d.name));
            }
          }
          if (Array.isArray(catalog?.purgedIds)) {
            for (const pid of catalog.purgedIds) {
              if (pid !== undefined && pid !== null) deletedIds.add(String(pid));
            }
          }

          const filteredBase = baseFeatures.filter((wb) => {
            const id = wb.properties?.id;
            const name = wb.properties?.name;
            if (id && deletedIds.has(String(id))) return false;
            if (name && deletedNames.has(String(name))) return false;
            return true;
          });

          const customLakes: WaterBodyPolygonFeature[] = [];
          if (Array.isArray(catalog?.lakes)) {
            for (const l of catalog.lakes) {
              const lid = l?.properties?.lake_id;
              if (
                lid !== undefined &&
                (deletedIds.has(String(lid)) || deletedIds.has(`custom_lake_${lid}`))
              ) {
                continue;
              }
              if (l?.geometry?.type === 'Polygon' || l?.geometry?.type === 'MultiPolygon') {
                customLakes.push({
                  properties: {
                    id: lid !== undefined ? `custom_lake_${lid}` : undefined,
                    name: l.properties?.name,
                    water_body_type:
                      l.properties?.lake_type === 'reservoir'
                        ? 'Hồ Chứa Thủy Lợi'
                        : 'Hồ Tự Nhiên',
                  },
                  geometry: l.geometry,
                });
              }
            }
          }

          return [...filteredBase, ...customLakes].map((wb) => ({
            ...wb,
            _bbox: wb.geometry ? computeGeometryBBox(wb.geometry.type, wb.geometry.coordinates) : undefined,
          }));
        };

        if (typeof window === 'undefined') {
          const nodeFs = 'fs';
          const nodePath = 'path';
          const fs = await import(/* @vite-ignore */ nodeFs);
          const path = await import(/* @vite-ignore */ nodePath);
          const filePath = path.resolve(
            process.cwd(),
            'public/data/hydro/khanhhoa_ninhthuan_water_surface_poly.geojson'
          );
          const catalogPath = path.resolve(
            process.cwd(),
            'public/data/hydro/river_studio_custom_catalog.json'
          );
          let baseFeats: WaterBodyPolygonFeature[] = [];
          let catalog: any = null;
          if (fs.existsSync(filePath)) {
            const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
            if (Array.isArray(raw?.features)) {
              baseFeats = raw.features;
            }
          }
          if (fs.existsSync(catalogPath)) {
            try {
              catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf-8'));
            } catch {
              catalog = null;
            }
          }
          this.waterBodies = mergeWaterBodies(baseFeats, catalog);
          this.waterBodiesLoaded = true;
          return;
        }

        const [res, catRes] = await Promise.all([
          fetch('/data/hydro/khanhhoa_ninhthuan_water_surface_poly.geojson'),
          fetch('/data/hydro/river_studio_custom_catalog.json').catch(() => null),
        ]);
        let baseFeats: WaterBodyPolygonFeature[] = [];
        let catalog: any = null;
        if (res.ok) {
          const raw = await res.json();
          if (Array.isArray(raw?.features)) {
            baseFeats = raw.features;
          }
        }
        if (catRes && catRes.ok) {
          try {
            catalog = await catRes.json();
          } catch {
            catalog = null;
          }
        }
        this.waterBodies = mergeWaterBodies(baseFeats, catalog);
        this.waterBodiesLoaded = true;
      } catch (err) {
        console.warn('[PointLocationInspector] Không thể nạp khanhhoa_ninhthuan_water_surface_poly.geojson:', err);
      } finally {
        this.waterBodiesPromise = null;
      }
    })();

    return this.waterBodiesPromise;
  }

  private findMatchingWaterBody(
    lon: number,
    lat: number
  ): { kind: 'ocean' | 'lake' | 'river'; name: string } | null {
    for (const wb of this.waterBodies) {
      const bb = wb._bbox;
      if (bb && (lon < bb.minLon || lon > bb.maxLon || lat < bb.minLat || lat > bb.maxLat)) {
        continue;
      }
      const geom = wb.geometry;
      if (!geom) continue;
      let hit = false;
      if (geom.type === 'Polygon') {
        hit = isPointInPolygonCoords(lon, lat, geom.coordinates);
      } else if (geom.type === 'MultiPolygon') {
        hit = (geom.coordinates as number[][][][]).some((poly) =>
          isPointInPolygonCoords(lon, lat, poly)
        );
      }
      if (!hit) continue;

      const name = wb.properties?.name || 'Mặt nước nội địa';
      const typeText = `${wb.properties?.water_body_type || ''} ${name}`.toLowerCase();
      if (typeText.includes('vịnh') && !typeText.includes('đầm')) {
        return { kind: 'ocean', name };
      }
      if (typeText.includes('sông') && !typeText.includes('hồ')) {
        return { kind: 'river', name };
      }
      return { kind: 'lake', name };
    }
    return null;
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
      const bb = z._bbox;
      if (bb && (lon < bb.minLon || lon > bb.maxLon || lat < bb.minLat || lat > bb.maxLat)) {
        continue;
      }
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
   * Khởi tạo cấu trúc kết quả trạng thái vị trí chuẩn hóa
   */
  private buildFloodResult(params: {
    status: PointFloodStatusCode;
    zoneType: PointTerrainZoneType;
    zoneLabel: string;
    decisionCategory: PointFloodDecisionCategory;
    decisionLabel: string;
    waterBodyName?: string | null;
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
    hazardZoneMatch: InspectedFloodStatus['hazardZoneMatch'];
    planarHandCrossCheck?: PlanarVsHandCrossCheckResult | null;
  }): InspectedFloodStatus {
    return params;
  }

  /**
   * Đánh giá loại vùng địa hình (Núi, Sông, Biển, Hồ, Đất) và quyết định ngập lụt tại [lon, lat]
   */
  public evaluateFloodStatusAtPoint(
    lon: number,
    lat: number,
    timelineHour: number = 0,
    whatIfScenario: FloodScenarioParams = {},
    hints?: PointInspectionHints
  ): InspectedFloodStatus {
    const isSimulationActive =
      whatIfScenario.hasFlood === true && timelineHour > 0 && timelineHour < 72;
    const hazardZoneMatch = this.findMatchingHazardZone(lon, lat);
    const waterMatch = this.findMatchingWaterBody(lon, lat);

    const demRepo = DemRepository.getInstance();
    const demRes = demRepo.getIsLoaded() ? demRepo.getElevationAt(lon, lat) : null;
    const fallbackDemElev = demRes?.isInside ? demRes.dtmElevation ?? demRes.elevation : 0;

    // 1. Nếu nằm ngoài phạm vi lưới thủy lực 3D
    if (!isInsideHydroDomain(lon, lat)) {
      const insideProvince = isPointInKhanhHoaBoundary(lon, lat);
      const isOffshoreSea =
        hints?.mapHitZone === 'ocean' ||
        waterMatch?.kind === 'ocean' ||
        (!insideProvince &&
          ((lon > 109.47 && lat >= 7.0 && lat <= 15.0) ||
            (lon >= 108.95 && lat < 11.306 && lat >= 7.0) ||
            (demRes?.isInside && fallbackDemElev <= 0)));

      if (isOffshoreSea) {
        return this.buildFloodResult({
          status: 'ocean',
          zoneType: 'ocean',
          zoneLabel: 'Vùng biển',
          decisionCategory: 'water_body',
          decisionLabel: 'Vùng nước',
          waterBodyName: hints?.waterBodyName || waterMatch?.name || 'Biển Đông',
          isFlooded: false,
          statusLabel: 'Vùng nước • Trên mặt biển',
          detailText:
            'Vị trí thuộc vùng biển khơi (Biển Đông), là vùng nước mở nên không đánh giá ngập đất liền.',
          depthM: 0,
          demElevationM: fallbackDemElev,
          wseM: 0,
          flowVelocityMps: 0,
          spillThresholdRiseM: 0,
          nearestFloodDistanceM: null,
          nearestFloodDirectionVi: null,
          floodedNearbyPct: 0,
          timelineHour,
          isSimulationActive,
          hazardZoneMatch,
        });
      }

      if (demRes?.isInside && fallbackDemElev >= 100) {
        return this.buildFloodResult({
          status: 'unfloodable',
          zoneType: 'mountain',
          zoneLabel: 'Vùng núi',
          decisionCategory: 'unfloodable',
          decisionLabel: 'Không thể ngập',
          isFlooded: false,
          statusLabel: 'Vùng núi • Không thể ngập',
          detailText: `Địa hình núi cao (~${Math.round(fallbackDemElev)} m), vượt xa mực nước lũ sông và triều cường — không thể ngập.`,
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
        });
      }

      return this.buildFloodResult({
        status: 'outside',
        zoneType: 'land',
        zoneLabel: 'Vùng đất',
        decisionCategory: 'dry',
        decisionLabel: 'Ngoài vùng mô phỏng',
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
      });
    }

    // 2. Fallback khi lưới thủy lực 92m chưa nạp xong
    if (!hydroFloodSpreadEngine.isLoaded()) {
      if (hints?.mapHitZone === 'ocean' || waterMatch?.kind === 'ocean') {
        return this.buildFloodResult({
          status: 'ocean',
          zoneType: 'ocean',
          zoneLabel: 'Vùng biển',
          decisionCategory: 'water_body',
          decisionLabel: 'Vùng nước',
          waterBodyName: hints?.waterBodyName || waterMatch?.name || 'Biển Đông',
          isFlooded: false,
          statusLabel: 'Vùng nước • Trên mặt biển',
          detailText: 'Vị trí nằm trên mặt nước biển, không thuộc đất liền.',
          depthM: 0,
          demElevationM: fallbackDemElev,
          wseM: 0,
          flowVelocityMps: 0,
          spillThresholdRiseM: 0,
          nearestFloodDistanceM: null,
          nearestFloodDirectionVi: null,
          floodedNearbyPct: 0,
          timelineHour,
          isSimulationActive,
          hazardZoneMatch,
        });
      }
      if (hints?.mapHitZone === 'lake' || waterMatch?.kind === 'lake') {
        const lakeName = hints?.waterBodyName || waterMatch?.name;
        return this.buildFloodResult({
          status: 'lake',
          zoneType: 'lake',
          zoneLabel: 'Vùng hồ',
          decisionCategory: 'water_body',
          decisionLabel: 'Vùng nước',
          waterBodyName: lakeName,
          isFlooded: false,
          statusLabel: 'Vùng nước • Trong lòng hồ / đầm phá',
          detailText: lakeName
            ? `Vị trí nằm trong vùng mặt nước ${lakeName}.`
            : 'Vị trí nằm trong lòng hồ / đầm phá.',
          depthM: 0,
          demElevationM: fallbackDemElev,
          wseM: fallbackDemElev,
          flowVelocityMps: 0,
          spillThresholdRiseM: 0,
          nearestFloodDistanceM: null,
          nearestFloodDirectionVi: null,
          floodedNearbyPct: 0,
          timelineHour,
          isSimulationActive,
          hazardZoneMatch,
        });
      }
      if (hints?.mapHitZone === 'river' || waterMatch?.kind === 'river') {
        const riverName = hints?.waterBodyName || waterMatch?.name;
        return this.buildFloodResult({
          status: 'river',
          zoneType: 'river',
          zoneLabel: 'Vùng sông',
          decisionCategory: 'water_body',
          decisionLabel: 'Vùng nước',
          waterBodyName: riverName,
          isFlooded: false,
          statusLabel: 'Vùng nước • Trong lòng sông / suối',
          detailText: riverName
            ? `Vị trí nằm trong lòng dòng chảy ${riverName}.`
            : 'Vị trí nằm trong lòng dòng chảy sông / suối tự nhiên.',
          depthM: 0,
          demElevationM: fallbackDemElev,
          wseM: fallbackDemElev,
          flowVelocityMps: 0,
          spillThresholdRiseM: 0,
          nearestFloodDistanceM: null,
          nearestFloodDirectionVi: null,
          floodedNearbyPct: 0,
          timelineHour,
          isSimulationActive,
          hazardZoneMatch,
        });
      }
      if (fallbackDemElev >= 100) {
        return this.buildFloodResult({
          status: 'unfloodable',
          zoneType: 'mountain',
          zoneLabel: 'Vùng núi',
          decisionCategory: 'unfloodable',
          decisionLabel: 'Không thể ngập',
          isFlooded: false,
          statusLabel: 'Vùng núi • Không thể ngập',
          detailText: `Địa hình núi cao (~${Math.round(fallbackDemElev)} m), không thể ngập do lũ lụt sông/biển.`,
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
        });
      }
      return this.buildFloodResult({
        status: 'dry',
        zoneType: 'land',
        zoneLabel: 'Vùng đất',
        decisionCategory: 'dry',
        decisionLabel: 'Không ngập',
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
      });
    }

    const pt = hydroFloodSpreadEngine.evaluatePoint(lon, lat, timelineHour, whatIfScenario);
    const isStaticBaseline =
      !isSimulationActive &&
      (whatIfScenario.hasFlood === false || timelineHour <= 0 || timelineHour >= 72);
    const around = isStaticBaseline
      ? {
          around: {
            floodedPct: 0,
            floodedCellsCount: 0,
            nearestFloodDistanceM: null as number | null,
            nearestFloodDirectionVi: null as string | null,
          },
        }
      : hydroFloodSpreadEngine.scanFloodAroundPoint(
          lon,
          lat,
          1000,
          timelineHour,
          whatIfScenario
        );

    if (!pt || !pt.isInside) {
      return this.buildFloodResult({
        status: 'outside',
        zoneType: 'land',
        zoneLabel: 'Vùng đất',
        decisionCategory: 'dry',
        decisionLabel: 'Ngoài vùng mô phỏng',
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
      });
    }

    // 3. Xác định các VÙNG NƯỚC trước (Biển -> Hồ -> Sông)
    const isOceanZone =
      waterMatch?.kind === 'ocean' ||
      hints?.mapHitZone === 'ocean' ||
      ((pt.isOcean || pt.seedType === 'ocean') &&
        hints?.mapHitZone !== 'river' &&
        hints?.mapHitZone !== 'lake');

    if (isOceanZone) {
      const seaName = hints?.waterBodyName || waterMatch?.name || 'Biển Đông';
      return this.buildFloodResult({
        status: 'ocean',
        zoneType: 'ocean',
        zoneLabel: 'Vùng biển',
        decisionCategory: 'water_body',
        decisionLabel: 'Vùng nước',
        waterBodyName: seaName,
        isFlooded: false,
        statusLabel: 'Vùng nước • Trên mặt biển',
        detailText: `Vị trí thuộc mặt nước biển (${seaName}), không phải đất liền nên phân loại là Vùng nước.`,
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
      });
    }

    const isLakeZone =
      pt.seedType === 'lake' ||
      waterMatch?.kind === 'lake' ||
      hints?.mapHitZone === 'lake';

    if (isLakeZone) {
      const lakeName = hints?.waterBodyName || waterMatch?.name;
      return this.buildFloodResult({
        status: 'lake',
        zoneType: 'lake',
        zoneLabel: 'Vùng hồ',
        decisionCategory: 'water_body',
        decisionLabel: 'Vùng nước',
        waterBodyName: lakeName,
        isFlooded: false,
        statusLabel: 'Vùng nước • Trong lòng hồ / đầm phá',
        detailText: lakeName
          ? `Vị trí nằm trong vùng chứa nước ${lakeName} (độ sâu mô phỏng ~${pt.depth_m.toFixed(2)} m) — thuộc Vùng nước.`
          : `Vị trí nằm trong lòng hồ / đầm chứa nước (độ sâu ~${pt.depth_m.toFixed(2)} m) — thuộc Vùng nước.`,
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
      });
    }

    const isRiverZone =
      pt.seedType === 'river' ||
      waterMatch?.kind === 'river' ||
      hints?.mapHitZone === 'river';

    if (isRiverZone) {
      const riverName = hints?.waterBodyName || waterMatch?.name;
      return this.buildFloodResult({
        status: 'river',
        zoneType: 'river',
        zoneLabel: 'Vùng sông',
        decisionCategory: 'water_body',
        decisionLabel: 'Vùng nước',
        waterBodyName: riverName,
        isFlooded: false,
        statusLabel: 'Vùng nước • Trong lòng sông / kênh dẫn',
        detailText: riverName
          ? `Vị trí nằm trong lòng dòng chảy ${riverName} (mực nước sâu ~${pt.depth_m.toFixed(2)} m) — thuộc Vùng nước.`
          : `Vị trí nằm trong lòng dòng chảy tự nhiên (mực nước sâu ~${pt.depth_m.toFixed(2)} m) — thuộc Vùng nước.`,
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
      });
    }

    const planarHandCrossCheck = hydroFloodSpreadEngine.evaluatePlanarVsHandPoint(
      lon,
      lat,
      timelineHour > 0 ? timelineHour : 24,
      whatIfScenario
    );

    // 4. Kiểm tra vùng ĐẤT đang ngập
    if (pt.isFlooded && pt.depth_m > 0.02) {
      const severity =
        pt.depth_m >= 1.5
          ? 'Ngập sâu nghiêm trọng'
          : pt.depth_m >= 0.5
            ? 'Ngập trung bình'
            : 'Ngập nông';
      return this.buildFloodResult({
        status: 'flooded',
        zoneType: 'land',
        zoneLabel: 'Vùng đất',
        decisionCategory: 'flooded',
        decisionLabel: 'Ngập',
        isFlooded: true,
        statusLabel: `Đang ngập ${pt.depth_m.toFixed(2)} m`,
        detailText: `${severity} • Vùng đất trũng có kết nối tràn lũ, mực nước +${pt.wse_m.toFixed(1)} m, vận tốc dòng chảy ${pt.flowVelocity_mps.toFixed(2)} m/s.`,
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
        planarHandCrossCheck,
      });
    }

    // 5. Kiểm tra VÙNG NÚI -> KHÔNG THỂ NGẬP (địa hình cao không thể ngập bởi lũ sông/biển)
    const effectiveElev = demRes && demRes.isInside ? fallbackDemElev : pt.demElevation_m;
    const isMountainTerrain =
      effectiveElev >= 100 ||
      (effectiveElev >= 80 && !pt.isHydrologicallyConnected);

    if (isMountainTerrain) {
      return this.buildFloodResult({
        status: 'unfloodable',
        zoneType: 'mountain',
        zoneLabel: 'Vùng núi',
        decisionCategory: 'unfloodable',
        decisionLabel: 'Không thể ngập',
        isFlooded: false,
        statusLabel: 'Vùng núi • Không thể ngập',
        detailText: `Địa hình núi cao (~${Math.round(effectiveElev)} m), tách biệt khỏi hành lang thoát lũ (+16 m) và triều cường — không thể ngập lụt.`,
        depthM: 0,
        demElevationM: pt.demElevation_m,
        wseM: pt.demElevation_m,
        flowVelocityMps: 0,
        spillThresholdRiseM: 999,
        nearestFloodDistanceM: around.around.nearestFloodDistanceM,
        nearestFloodDirectionVi: around.around.nearestFloodDirectionVi,
        floodedNearbyPct: around.around.floodedPct,
        timelineHour,
        isSimulationActive,
        hazardZoneMatch,
      });
    }

    // 6. VÙNG ĐẤT không ngập theo kịch bản hiện tại
    const nearbyHint =
      around.around.floodedCellsCount > 0 && around.around.nearestFloodDistanceM !== null
        ? `Vùng đất hiện không ngập • Lưu ý mô phỏng: có vùng ngập cách ${around.around.nearestFloodDistanceM} m về hướng ${around.around.nearestFloodDirectionVi}.`
        : pt.spillThresholdRise_m < 900
          ? `Vùng đất hiện không ngập • Ngưỡng tràn ước tính: cần nước sông dâng thêm +${pt.spillThresholdRise_m.toFixed(1)} m.`
          : 'Vùng đất không ngập • Cao độ địa hình vượt ngưỡng tràn lũ (+16 m) trên lưới thủy lực.';

    return this.buildFloodResult({
      status: 'dry',
      zoneType: 'land',
      zoneLabel: 'Vùng đất',
      decisionCategory: 'dry',
      decisionLabel: 'Không ngập',
      isFlooded: false,
      statusLabel: 'Vùng đất • Không ngập',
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
      planarHandCrossCheck,
    });
  }

  /**
   * Tổng hợp tức thời thông tin địa lý + tình trạng ngập (chưa bao gồm API thời tiết async)
   */
  public buildSynchronousSnapshot(
    lon: number,
    lat: number,
    timelineHour: number = 0,
    whatIfScenario: FloodScenarioParams = {},
    hints?: PointInspectionHints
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
      whatIfScenario,
      hints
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
