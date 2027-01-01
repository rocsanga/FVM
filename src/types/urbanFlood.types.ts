/**
 * src/types/urbanFlood.types.ts
 * Giao ước kiểu dữ liệu cho phân hệ độc lập:
 * Bản Đồ 3D Mô Hình Nhà Cửa & Mực Nước Ngập Dân Sinh (FVM Urban Flood 3D)
 */

export type UrbanZoneId =
  | 'nha_trang'
  | 'dien_khanh'
  | 'ninh_hoa'
  | 'phan_rang'
  | 'cam_ranh'
  | 'van_ninh'
  | 'cam_lam'
  | 'ninh_phuoc';

export type UrbanBuildingCategory =
  | 'house'
  | 'apartments'
  | 'school'
  | 'hospital'
  | 'public'
  | 'commercial'
  | 'industrial'
  | 'other';

export type FloodImpactSeverity =
  | 'safe'
  | 'yard'
  | 'ground_floor'
  | 'deep_first_floor'
  | 'roof_critical';

export interface UrbanZoneScenarioPreset {
  id: string;
  label: string;
  shortLabel: string;
  /** Mực nước ngập giả định so với mực nước biển (WSE, mét) */
  waterElevationM: number;
  /** Mô tả trực giác cho người dân */
  description: string;
  /** Màu hiển thị badge kịch bản */
  accent: 'emerald' | 'yellow' | 'orange' | 'red' | 'purple';
}

export interface UrbanZoneMetadata {
  id: UrbanZoneId;
  name: string;
  subtitle: string;
  provinceArea: string;
  wardsSummary: string;
  riverSystem: string;
  floodProfileVi: string;
  /** [lon, lat] tâm khu vực */
  center: [number, number];
  /** [west, south, east, north] */
  bounds: [number, number, number, number];
  defaultZoom: number;
  defaultPitch: number;
  defaultBearing: number;
  /** Cao độ nền chuẩn hóa cục bộ (m) để dựng khối 3D chính xác tương đối */
  baseElevationM: number;
  minGroundElevM: number;
  maxGroundElevM: number;
  /** Ngưỡng mực nước tối đa cho phép kéo trên thanh trượt (WSE, m) */
  maxSliderWaterElevM: number;
  buildingCount: number;
  /** Đường dẫn file dữ liệu nén gzip theo khu vực */
  dataFile: string;
  /** Kích thước tệp nén (KB) */
  fileSizeKb: number;
  status: 'ready' | 'coming_soon';
  dataSource: string;
  scenarios: UrbanZoneScenarioPreset[];
}

export interface UrbanZonesManifest {
  version: number;
  generatedAt: string;
  description: string;
  zones: UrbanZoneMetadata[];
}

export interface UrbanBuildingProperties {
  id: string;
  name?: string;
  category: UrbanBuildingCategory;
  levels: number;
  height_m: number;
  /** Cao độ nền đất tự nhiên tại chân công trình theo FABDEM/DEM (m) */
  ground_elev_m: number;
  /** Cao độ tương đối so với sông gần nhất (HAND, m) */
  hand_m: number;
  area_m2: number;
  /** Chiều cao chân khối 3D tương đối so với baseElevationM của khu vực */
  base_rel_m?: number;
  /** Chiều cao đỉnh mái 3D tương đối so với baseElevationM của khu vực */
  top_rel_m?: number;
}

export interface UrbanBuildingFeature {
  type: 'Feature';
  id?: string | number;
  properties: UrbanBuildingProperties;
  geometry: {
    type: 'Polygon';
    coordinates: number[][][];
  };
}

export interface UrbanBuildingsFeatureCollection {
  type: 'FeatureCollection';
  zoneId?: UrbanZoneId;
  features: UrbanBuildingFeature[];
}

export interface HouseUserAdjustment {
  /** Độ cao nền nhà thực tế cao hơn mặt đất/đường (cm) */
  floorRaiseCm: number;
  /** Số tầng thực tế người dân tự chỉnh (nếu khác dữ liệu bản đồ mở) */
  customLevels?: number;
}

export interface HouseFloodEvaluation {
  buildingId: string;
  buildingName: string;
  category: UrbanBuildingCategory;
  levels: number;
  heightM: number;
  groundElevM: number;
  effectiveFloorElevM: number;
  waterSurfaceElevM: number;
  depthOutsideM: number;
  depthInsideHouseM: number;
  floodedFloorRatio: number;
  floodedFloorsCount: number;
  severity: FloodImpactSeverity;
  severityLabelVi: string;
  statusSummaryVi: string;
  safetyAdviceVi: string;
}

export interface UrbanFloodZoneSummary {
  totalBuildings: number;
  safeCount: number;
  yardCount: number;
  groundFloorCount: number;
  deepFirstFloorCount: number;
  roofCriticalCount: number;
  floodedCount: number;
  maxDepthM: number;
}

export interface EvacuationShelterOption {
  id: string;
  name: string;
  address: string;
  district: string;
  safeElevationM: number;
  capacityPeople: number;
  contactPhone?: string;
  coords: [number, number];
  distanceMeters?: number;
}

export interface UrbanBuildingSearchHit {
  feature: UrbanBuildingFeature;
  centroid: [number, number];
  displayName: string;
  distanceMeters?: number;
}

export interface CitizenWaterMilestone {
  depthM: number;
  labelVi: string;
  shortVi: string;
  referenceVi: string;
  severity: FloodImpactSeverity;
}

export const CITIZEN_WATER_MILESTONES: readonly CitizenWaterMilestone[] = [
  {
    depthM: 0.2,
    labelVi: 'Ngập mặt đường',
    shortVi: '0,2 m',
    referenceVi: 'Ngập mắt cá chân / vỉa hè',
    severity: 'yard',
  },
  {
    depthM: 0.5,
    labelVi: 'Nửa bánh xe máy',
    shortVi: '0,5 m',
    referenceVi: 'Tràn sân, xe máy dễ chết máy',
    severity: 'ground_floor',
  },
  {
    depthM: 1.0,
    labelVi: 'Ngang thắt lưng',
    shortVi: '1,0 m',
    referenceVi: 'Ngập sâu phòng khách, hỏng đồ điện tầng trệt',
    severity: 'ground_floor',
  },
  {
    depthM: 1.7,
    labelVi: 'Quá đầu người',
    shortVi: '1,7 m',
    referenceVi: 'Nguy hiểm tính mạng, phải lên tầng 2 / gác lửng',
    severity: 'deep_first_floor',
  },
  {
    depthM: 3.2,
    labelVi: 'Chạm trần tầng 1',
    shortVi: '3,2 m',
    referenceVi: 'Ngập mái nhà cấp 4, cần sơ tán khẩn cấp',
    severity: 'roof_critical',
  },
] as const;

export const BUILDING_CATEGORY_LABELS_VI: Record<UrbanBuildingCategory, string> = {
  house: 'Nhà ở dân sinh',
  apartments: 'Chung cư / Nhà cao tầng',
  school: 'Trường học',
  hospital: 'Bệnh viện / Cơ sở y tế',
  public: 'Trụ sở / Công trình công cộng',
  commercial: 'Thương mại / Khách sạn',
  industrial: 'Nhà xưởng / Kho bãi',
  other: 'Công trình xây dựng',
};

export const FLOOD_SEVERITY_META: Record<
  FloodImpactSeverity,
  { labelVi: string; colorHex: string; badgeClass: string }
> = {
  safe: {
    labelVi: 'An toàn / Khô ráo',
    colorHex: '#cbd5e1',
    badgeClass: 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50',
  },
  yard: {
    labelVi: 'Ngập mặt đường / Sân',
    colorHex: '#facc15',
    badgeClass: 'bg-yellow-950/70 text-yellow-200 border-yellow-500/50',
  },
  ground_floor: {
    labelVi: 'Ngập tầng trệt',
    colorHex: '#fb923c',
    badgeClass: 'bg-orange-950/70 text-orange-200 border-orange-500/50',
  },
  deep_first_floor: {
    labelVi: 'Ngập sâu tầng 1',
    colorHex: '#ef4444',
    badgeClass: 'bg-red-950/80 text-red-200 border-red-500/60',
  },
  roof_critical: {
    labelVi: 'Ngập mái cấp 4 / Tầng 2',
    colorHex: '#c084fc',
    badgeClass: 'bg-purple-950/80 text-purple-200 border-purple-500/60',
  },
};
