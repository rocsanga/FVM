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
}

export interface DistrictInfo {
  id: string;
  name: string;
  province: string;
  lon: number;
  lat: number;
  type: string;
  elevation: number;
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
}

export interface DemGridPayload {
  metadata: DemMetadata;
  bounds: DemBounds;
  dimensions: DemDimensions;
  stats: DemStats;
  districts: DistrictInfo[];
  landmarks: LandmarkInfo[];
  elevationsBase64: string;
}

export interface ElevationLookupResult {
  elevation: number;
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
