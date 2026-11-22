/**
 * src/types/riverEditor.types.ts
 * Hệ thống định nghĩa kiểu dữ liệu cho Phân hệ Biên tập Sông Suối (FVM River Editor Studio)
 * Chuẩn hóa theo tài liệu thiết kế: docs/KE_HOACH_XAY_DUNG_CONG_CU_VE_VA_CHINH_SUA_SONG_SUOI.md
 */

export type RiverVertex = [number, number, number]; // [lon, lat, elevation_m]

export interface RiverFeatureProperties {
  hyriv_id: number;
  name: string;
  river_system: string;
  basin_name: string;
  province: string;
  strahler: number; // 1 to 5
  length_km: number;
  width_m: number;
  depth_m: number;
  dis_av_cms: number;
  dis_max_cms: number;
  slope_deg: number;
  is_custom_edited: boolean;
  edited_timestamp: string;
}

export interface CustomRiverFeature {
  type: 'Feature';
  properties: RiverFeatureProperties;
  geometry: {
    type: 'LineString';
    coordinates: RiverVertex[];
  };
}

export interface CustomRiverFeatureCollection {
  type: 'FeatureCollection';
  name: string;
  crs?: {
    type: string;
    properties: { name: string };
  };
  features: CustomRiverFeature[];
}

export type RiverEditorTool = 'draw' | 'draw_lake' | 'select' | 'eraser' | 'pick_existing';

export interface DeletedFeatureItem {
  id: string | number;
  name: string;
  type: 'river' | 'lake';
  deletedAt: string;
  originalFeature?: any;
}

export interface EditorHistoryStep {
  description: string;
  vertices: RiverVertex[];
  properties: RiverFeatureProperties;
}

export interface SnappingOptions {
  enabled: boolean;
  searchRadiusMeters: number; // typically 30 - 60m
  snapToTopology: boolean;
}

export interface SplineSmoothingOptions {
  enabled: boolean;
  resolutionFactor: number; // number of interpolated points per segment (e.g. 5 - 10)
  tension: number; // Catmull-Rom tension (default 0.5)
}

export type LakeVertex = [number, number, number]; // [lon, lat, elevation_m]

export interface LakeFeatureProperties {
  lake_id: number;
  name: string;
  lake_type: 'reservoir' | 'natural' | 'pond' | 'canal';
  basin_name: string;
  province: string;
  area_km2: number;
  perimeter_km: number;
  avg_depth_m: number;
  capacity_million_m3: number;
  is_custom_edited: boolean;
  edited_timestamp: string;
}

export interface CustomLakeFeature {
  type: 'Feature';
  properties: LakeFeatureProperties;
  geometry: {
    type: 'Polygon';
    coordinates: LakeVertex[][];
  };
}
