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

export interface BootstrapMetricCI {
  mean: number;
  std: number;
  ci95_low: number;
  ci95_high: number;
}

export interface ConfusionMatrixData {
  truePositive: number;
  falsePositive: number;
  trueNegative: number;
  falseNegative: number;
}

export interface ModelEvalSnapshot {
  threshold: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  roc_auc: number;
  pr_auc: number;
  brier_score: number;
  confusion_matrix: {
    true_positive: number;
    false_positive: number;
    true_negative: number;
    false_negative: number;
  };
}

export interface GeoAIModelMetrics {
  totalTrees: number;
  decisionThreshold: number;
  overallAccuracy: number;
  aucRoc: number;
  prAuc: number;
  f1Score: number;
  precision: number;
  recall: number;
  brierScore: number;
  trainingSamples: number;
  validationSamples: number;
  testSamples: number;
  uncertainty95CI?: Record<string, BootstrapMetricCI>;
  validationMetrics?: ModelEvalSnapshot;
  baselineComparison?: {
    modelName: string;
    hyperparameters: Record<string, unknown>;
    validation: ModelEvalSnapshot;
    test: ModelEvalSnapshot;
    uncertainty95CI: Record<string, BootstrapMetricCI>;
  };
  featureWeights: GeoAIFeatureWeights[];
}

export interface GeoAIPredictionResult {
  coordinates: [number, number]; // [lon, lat]
  elevation_m: number;
  slope_degrees: number;
  twi_index: number;
  river_distance_m: number;
  hand_relative_m: number;
  mndwi_water_index: number;
  rainfall_chirps_24h_mm: number;
  flood_probability_pct: number; // 0 - 100 (Mean probability across all RF trees)
  rf_uncertainty_std_pct: number; // Standard deviation across RF trees
  rf_trees_voting_flood: number;
  rf_total_trees: number;
  decision_threshold_pct: number;
  model_inundation_positive: boolean;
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
  hand_relative_m: number;
  accumulated_rain_24h: number;
}

export interface DecisionNodeJSON {
  feature_index?: number;
  feature_name?: string;
  threshold?: number;
  left?: DecisionNodeJSON;
  right?: DecisionNodeJSON;
  value?: [number, number]; // [không ngập, ngập]
  probability?: number;
}

export interface CompactTreeNode {
  f?: number; // feature_index
  t?: number; // threshold
  l?: CompactTreeNode; // left (<=)
  r?: CompactTreeNode; // right (>)
  v?: [number, number]; // leaf class counts [non-flooded, flooded]
  p?: number; // leaf positive probability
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
