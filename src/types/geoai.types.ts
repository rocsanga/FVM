/**
 * geoai.types.ts
 * Giao ước dữ liệu Trí tuệ Địa Không gian (GeoAI Machine Learning Engine) FVM 3D
 * Khu vực: Khánh Hòa - Ninh Thuận
 */

export type RiskLevel = 'very_high' | 'high' | 'moderate' | 'low';

export interface GeoAIFeatureWeights {
  feature: string;
  weight: number;
  description: string;
  source: string;
}

export interface GeoAIModelMetrics {
  totalTrees: number;
  overallAccuracy: number; // 89.2%
  aucRoc: number; // 0.924
  f1Score: number; // 0.887
  precision: number; // 0.879
  recall: number; // 0.895
  trainingSamples: number;
  validationSamples: number;
  featureWeights: GeoAIFeatureWeights[];
}

export interface GeoAIPredictionResult {
  coordinates: [number, number]; // [lon, lat]
  elevation_m: number;
  slope_degrees: number;
  twi_index: number;
  river_distance_m: number;
  mndwi_water_index: number;
  rainfall_chirps_24h_mm: number;
  flood_probability_pct: number; // 0 - 100
  risk_level: RiskLevel;
  nearest_poi: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  landslide_risk_alert: boolean;
  expert_assessment: string;
  response_time_ms: number;
}

export interface GeoAIFeatureVector {
  elevation_m: number;
  slope_deg: number;
  river_distance_m: number;
  accumulated_rain_24h: number;
}

export interface DecisionNodeJSON {
  feature_index?: number; // 0: elev, 1: slope, 2: river_dist, 3: rain
  threshold?: number;
  left?: DecisionNodeJSON;
  right?: DecisionNodeJSON;
  value?: [number, number]; // [không ngập, ngập]
  probability?: number;
}

export interface GEEScriptOptions {
  startDate: string;
  endDate: string;
  numberOfTrees: number;
  polarization: 'VV' | 'VH' | 'BOTH';
  includeDEM: boolean;
  includeSentinel2: boolean;
  sarThresholdDb: number;
}

export interface CalibrationPOI {
  name: string;
  coords: [number, number];
  baseElevation: number;
  slope: number;
  riverDist: number;
  baseProbability: number;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  isMountain?: boolean;
}

export interface ConfusionMatrixData {
  truePositive: number;
  falsePositive: number;
  trueNegative: number;
  falseNegative: number;
}
