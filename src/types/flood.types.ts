/**
 * flood.types.ts
 * Giao ước dữ liệu Mô hình Ngập Lụt, Vùng Rủi Ro, Điểm Ngập Nguy Hiểm & Mạng Lưới Sơ Tán FVM 3D
 * Khu vực: Khánh Hòa - Ninh Thuận
 */

/**
 * Cờ bật/tắt tính năng Tuyến Đường Sơ Tán trên bản đồ và giao diện.
 * Tạm thời ẩn theo yêu cầu.
 */
export const ENABLE_EVACUATION_ROUTE_FEATURE = false;

/**
 * Cờ bật/tắt tính năng Giả Lập Báo Lũ & Mô Phỏng Kịch Bản Bão Lũ (What-If, Thử Lũ AI, Bảng Điều Hành Stress Test) trên trang web.
 * Tạm thời ẩn theo yêu cầu.
 */
export const ENABLE_FLOOD_SIMULATION_FEATURE = false;

/**
 * Cờ bật/tắt bảng điều khiển Mạng Sông & Thủy Văn 6 Tầng và thao tác mở khi nhấp vào sông.
 * Tạm thời ẩn theo yêu cầu.
 */
export const ENABLE_HYDRO_6_LAYERS_FEATURE = false;

export type ForecastStageId = 'T+1h' | 'T+3h' | 'T+6h' | 'T+12h' | 'T+24h';

export interface ForecastStageMetadata {
  stage_id: ForecastStageId;
  hour: number;
  name_vn: string;
  river_rise_m: number;
  discharge_surge_pct: number;
  summary: string;
}

export interface InundationZoneFeature {
  id: string;
  stage: ForecastStageId;
  hour: number;
  stage_name_vn: string;
  zone_name: string;
  basin: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  depth_m: number;
  depth_class: 'shallow' | 'moderate' | 'deep' | 'extreme';
  depth_description: string;
  color: string;
  risk_level: 'low' | 'moderate' | 'high' | 'critical';
  inundated_area_km2: number;
  inundated_area_ha: number;
  affected_pop: number;
  affected_households: number;
  flow_velocity_mps: number;
  flow_direction_deg: number;
  t_start: string;
  t_drain: string;
  river_rise_m: number;
  discharge_surge_pct: number;
  coordinates: [number, number][][];
}

export interface RainfallGridCell {
  grid_id: string;
  center: [number, number];
  terrain_type: string;
  cn_curve_number: number;
  rainfall_accum_mm: {
    h1: number;
    h3: number;
    h6: number;
    h12: number;
    h24: number;
  };
  rainfall_rate_mmh: number;
  rain_alert_level: string;
  runoff_depth_24h_mm: number;
  surge_delta_q_m3s: number;
  color: string;
  bounds: [number, number][][];
}

export interface CriticalInfrastructurePOI {
  id: string;
  name: string;
  category: 'school' | 'hospital' | 'severed_road';
  elevation_m: number;
  flood_stage_submerged: string;
  max_depth_m: number;
  hazard_status: string;
  district: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  coords: [number, number];
  color: string;
}

export interface SafeShelterVerified {
  id: string;
  name: string;
  shelter_type: string;
  safe_elevation_m: number;
  capacity_people: number;
  contact_phone: string;
  address: string;
  district: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  supplies_ready: string;
  safe_route_from: string;
  coords: [number, number];
  color: string;
}

export interface ReservoirSurgeAlert {
  id: string;
  name: string;
  river: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  capacity_total_mcm: number;
  capacity_current_pct: number;
  inflow_baseline_m3s: number;
  inflow_surge_m3s: number;
  spillway_action: string;
  alert_level: 'safe' | 'warning' | 'emergency';
}

export interface SatelliteComparisonMetrics {
  satellite_source: string;
  sensor: string;
  observed_extent_km2: number;
  predicted_extent_km2: number;
  intersection_over_union_pct: number; // IoU
  spatial_concordance_pct: number;
  false_alarm_rate_pct?: number;
  missed_detection_rate_pct?: number;
  assessment?: string;
  notes?: string;
}

export interface NearestShelterResult {
  shelter: SafeShelterVerified;
  distance_km: number;
  estimated_walk_min: number;
  estimated_vehicle_min: number;
  is_safe_above_flood: boolean;
  evacuation_advice: string;
}

export interface ForecastSitRepSummary {
  active_stage: ForecastStageId;
  hour: number;
  flooded_area_km2: number;
  affected_population: number;
  affected_households: number;
  peak_water_depth_m: number;
  critical_facilities_flooded: number;
  severed_roads_count: number;
  active_reservoirs_discharging: number;
  high_risk_districts: string[];
  rainfall_max_station: {
    grid_id: string;
    rate_mmh: number;
    accum_24h_mm: number;
  };
  generated_at: string;
}

export interface StageFeatureCollection {
  type: 'FeatureCollection';
  stage_metadata: ForecastStageMetadata;
  summary: {
    total_flooded_area_km2: number;
    total_affected_population: number;
    total_affected_households: number;
    peak_depth_m: number;
    severed_road_count: number;
    active_reservoir_discharges: number;
  };
  features: Array<{
    type: 'Feature';
    geometry: {
      type: 'Polygon';
      coordinates: [number, number][][];
    };
    properties: InundationZoneFeature;
  }>;
}

export type HazardAlertLevel = 'SAFE_GREEN' | 'ATTENTION_YELLOW' | 'WARNING_ORANGE' | 'CRITICAL_RED';

export interface NearestSafeHavenInfo {
  id: string;
  name: string;
  shelter_type: string;
  distance_km: number;
  safe_elevation_m: number;
  contact_phone?: string;
  supplies_ready?: string;
  route_coords: [number, number][];
}

export interface EvaluatedHotspotPOI {
  id: string;
  name: string;
  category: string;
  coords: [number, number];
  base_elevation_m: number;
  current_depth_m: number;
  flow_velocity_mps: number;
  hazard_index: number;
  water_rise_rate_mh: number;
  alert_level: HazardAlertLevel;
  is_red_alert: boolean;
  trigger_reason: string;
  district: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  affected_households: number;
  affected_people: number;
  nearest_safe_haven: NearestSafeHavenInfo;
}

export interface HotspotEvaluationSummary {
  total_pois: number;
  red_alert_count: number;
  warning_orange_count: number;
  attention_yellow_count: number;
  safe_green_count: number;
  total_affected_households: number;
  total_affected_people: number;
  peak_water_depth_m: number;
  evaluated_at: string;
  hotspots: EvaluatedHotspotPOI[];
}

export interface FloodZone {
  id: string;
  name: string;
  return_period: string;
  return_period_years: number;
  depth_range: [number, number];
  area_km2: number;
  risk_level: string;
  description: string;
  [key: string]: unknown;
}

export interface EvacuationShelter {
  id: string;
  name: string;
  district: string;
  province: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  coordinates: [number, number];
  elevation_m: number;
  capacity_people: number;
  is_safe_haven: boolean;
  contact_phone: string;
  address: string;
  [key: string]: unknown;
}

export type FloodScenario = 'all' | 10 | 50 | 100;
export type FloodDepthClass = 'all' | 'low' | 'medium' | 'high' | 'extreme';

export interface FloodZoneProperties {
  id: string;
  name: string;
  return_period: number;
  probability_pct: number;
  depth_class: string;
  depth_range_m: string;
  inundated_area_km2: number;
  affected_population: number;
  basin: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  color: string;
  [key: string]: unknown;
}
