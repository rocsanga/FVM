/**
 * hydrology.types.ts
 * Giao ước dữ liệu Thủy văn, Mạng lưới Sông ngòi & Hồ đập FVM 3D
 * Khu vực: Khánh Hòa - Ninh Thuận (Lưu vực Sông Cái Nha Trang, Sông Dinh Ninh Hòa, Sông Cái Phan Rang)
 */

export interface HydrologyFeatureProperties {
  id: string;
  name: string;
  name_vi?: string;
  shortName: string;
  type: 'hydrology_station' | 'reservoir' | 'hydropower' | 'rain_station';
  region: 'Khanh Hoa' | 'Ninh Thuan';
  elevation_m: number;
  alert_status: 'normal' | 'alert1' | 'alert2' | 'alert3';
  water_level_m?: number;
  capacity_current_pct?: number;
  flow_rate_m3s?: number;
  inflow_m3s?: number;
  outflow_m3s?: number;
  spillway_open?: boolean;
  power_output_mw?: number;
  rainfall_1h_mm?: number;
  rainfall_24h_mm?: number;
  trend?: 'up' | 'down' | 'stable';
  color_hex: string;
  icon: string;
  [key: string]: unknown;
}

export interface HydrologyFeature {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number];
  };
  properties: HydrologyFeatureProperties;
}

export interface HydrologyFeatureCollection {
  type: 'FeatureCollection';
  features: HydrologyFeature[];
}

export interface HydrologyStationTelemetry {
  id: string;
  name: string;
  shortName: string;
  river: string;
  riverBasin: string;
  district: string;
  province: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  coordinates: [number, number];
  elevation_m: number;
  water_level_m: number;
  alert_level_1_m: number;
  alert_level_2_m: number;
  alert_level_3_m: number;
  historical_flood_max_m: number;
  historical_flood_year: number;
  flow_rate_m3s: number;
  flow_rate_design_m3s: number;
  flow_velocity_mps: number;
  trend: 'up' | 'down' | 'stable';
  alert_status: 'normal' | 'alert1' | 'alert2' | 'alert3';
  last_updated: string;
  [key: string]: unknown;
}

export interface ReservoirTelemetry {
  id: string;
  name: string;
  shortName: string;
  river: string;
  district: string;
  province: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  coordinates: [number, number];
  dam_crest_elevation_m: number;
  full_supply_level_m: number;
  dead_storage_level_m: number;
  current_water_level_m: number;
  design_capacity_million_m3: number;
  current_storage_million_m3: number;
  capacity_pct: number;
  inflow_m3s: number;
  outflow_m3s: number;
  spillway_gates_total: number;
  spillway_gates_open: number;
  spillway_open: boolean;
  power_output_mw?: number;
  status: 'normal' | 'rising' | 'discharging' | 'critical';
  last_updated: string;
  [key: string]: unknown;
}

export interface RainStationTelemetry {
  id: string;
  name: string;
  district: string;
  province: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  coordinates: [number, number];
  elevation_m: number;
  rainfall_1h_mm: number;
  rainfall_3h_mm: number;
  rainfall_6h_mm: number;
  rainfall_12h_mm: number;
  rainfall_24h_mm: number;
  alert_status: 'normal' | 'heavy' | 'very_heavy' | 'extreme';
  last_updated: string;
  [key: string]: unknown;
}

export interface FloodSituationReport {
  generatedAt: string;
  overallStatus: 'normal' | 'watch' | 'warning' | 'emergency';
  alertCounts: {
    normal: number;
    alert1: number;
    alert2: number;
    alert3: number;
  };
  criticalStations: HydrologyStationTelemetry[];
  dischargingReservoirs: ReservoirTelemetry[];
  maxRainStation: RainStationTelemetry | null;
  totalInflowM3s: number;
  totalOutflowM3s: number;
  totalStorageMillionM3: number;
  avgCapacityPct: number;
}

export interface TelemetryFilterOptions {
  region?: 'all' | 'Khanh Hoa' | 'Ninh Thuan';
  type?: 'all' | 'hydrology_station' | 'reservoir' | 'rain_station';
  alertStatus?: 'all' | 'normal' | 'alert1' | 'alert2' | 'alert3';
  basin?: string;
}

export type TelemetrySubscriber = (data: {
  stations: HydrologyStationTelemetry[];
  reservoirs: ReservoirTelemetry[];
  rainStations: RainStationTelemetry[];
  report: FloodSituationReport;
}) => void;

export interface BathymetryPoint {
  station_distance_m: number;
  bed_elevation_m: number;
}

export interface RiverBathymetryProfile {
  station_id: string;
  station_name: string;
  river_name: string;
  province: string;
  coordinates: [number, number];
  manning_n: number;
  bed_slope: number;
  danger_water_level_m: number;
  cross_section: BathymetryPoint[];
}

export interface SolarPosition {
  azimuth: number;
  altitude: number;
  isDaylight: boolean;
  timeLabel: string;
}

export interface DynamicHillshadeLighting {
  illuminationDirection: number;
  exaggeration: number;
  shadowColor: string;
  highlightColor: string;
  timeDescription: string;
}
