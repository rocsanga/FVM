/**
 * dem.types.ts
 * Giao ước dữ liệu Địa hình Số DEM & Dẫn xuất Địa hình FVM 3D
 * Khu vực: Khánh Hòa - Ninh Thuận (NASADEM 30m / Copernicus DEM GLO-30)
 */

export interface DemBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface DemDimensions {
  rows: number;
  cols: number;
  cellWidth: number;
  cellHeight: number;
  totalPoints: number;
}

export interface DemStats {
  minElevation: number;
  maxElevation: number;
  meanElevation: number;
  originalMin: number;
  originalMax: number;
  dsmMinElevation?: number;
  dsmMaxElevation?: number;
  dsmMeanElevation?: number;
  meanCanopyHeight?: number;
  maxCanopyHeight?: number;
}

export interface DistrictInfo {
  id: string;
  name: string;
  province: string;
  lon: number;
  lat: number;
  type: string;
  elevation: number;
  dsmElevation?: number;
  canopyHeight?: number;
  isCovered: boolean;
}

export interface LandmarkInfo {
  id: string;
  name: string;
  province: string;
  lon: number;
  lat: number;
  expected_type: string;
  elevation: number;
  dsmElevation?: number;
  canopyHeight?: number;
  isCovered: boolean;
}

export interface DemMetadata {
  title: string;
  version: string;
  source: string;
  generatedAt: string;
  downsampleFactor: number;
  originalResolutionMeters: number;
  gridResolutionMeters: number;
  encoding: string;
  elevationScale?: number;
  canopyScale?: number;
  dualDem?: {
    dtmSource: string;
    dsmSource: string;
    description: string;
  };
}

export interface DemGridPayload {
  metadata: DemMetadata;
  bounds: DemBounds;
  dimensions: DemDimensions;
  stats: DemStats;
  districts: DistrictInfo[];
  landmarks: LandmarkInfo[];
  elevationsBase64: string;
  dsmElevationsBase64?: string;
  chmElevationsBase64?: string;
}

export type DemSourceMode = 'dtm' | 'dsm' | 'canopy';

export interface ElevationLookupResult {
  elevation: number;
  dtmElevation?: number;
  dsmElevation?: number;
  canopyHeight?: number;
  roughnessManningN?: number;
  sourceMode?: DemSourceMode;
  isInside: boolean;
  row: number;
  col: number;
  interpolated: boolean;
  queryTimeMs: number;
}

export interface TerrainRGB {
  r: number;
  g: number;
  b: number;
}

export interface TransectSamplePoint {
  distance_m: number;
  elevation_m: number;
  lon: number;
  lat: number;
  water_depth_m?: number;
}

export interface HypsometricBand {
  id: string;
  name: string;
  min_elev: number;
  max_elev: number;
  color_hex: string;
  area_km2: number;
  area_pct: number;
}

export interface SlopeAspectResult {
  slopeDeg: number;
  aspectDeg: number;
  twi?: number;
}
