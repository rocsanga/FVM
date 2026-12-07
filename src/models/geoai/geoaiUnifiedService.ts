/**
 * src/models/geoai/geoaiUnifiedService.ts
 * Phân hệ Trí tuệ Địa Không gian GeoAI Workbench FVM 3D
 * Tầng Mô Hình & Thuật Toán (Model / Logic Layer)
 * Nạp và suy luận trực tiếp mô hình Random Forest đã huấn luyện trên tập dữ liệu
 * FABDEM v1.2 + RiverATLAS + Sentinel-1 SAR (Damrey 2017), kiểm định phân tách không gian.
 */

import type {
  GeoAIFeatureWeights,
  GeoAIModelMetrics,
  RiskLevel,
  GeoAIPredictionResult,
  CalibrationPOI,
  ConfusionMatrixData,
} from '../../types/geoai.types';
import { FeatureExtractor } from './featureExtractor';
import { RandomForestEvaluator } from './randomForestEvaluator';
import trainedModelWeights from './trainedModelWeights.json';

export type {
  GeoAIFeatureWeights,
  GeoAIModelMetrics,
  RiskLevel,
  GeoAIPredictionResult,
};

// Danh sách các điểm tham chiếu địa danh phục vụ gắn nhãn vị trí gần nhất (KHÔNG dùng ghi đè xác suất ML)
const REGIONAL_REFERENCE_POIS: CalibrationPOI[] = [
  // Khánh Hòa
  { name: 'Phường Bắc Nha Trang (Vĩnh Phương - Sông Cái)', coords: [109.155, 12.285], baseElevation: 3.2, slope: 0.8, riverDist: 180, baseProbability: 86, region: 'Khanh Hoa' },
  { name: 'Xã Diên Khánh (Khu vực Diên An cũ)', coords: [109.112, 12.247], baseElevation: 5.4, slope: 1.1, riverDist: 220, baseProbability: 82, region: 'Khanh Hoa' },
  { name: 'Phường Ninh Hòa (Khu vực Ninh Hiệp cũ)', coords: [109.135, 12.502], baseElevation: 4.8, slope: 0.9, riverDist: 150, baseProbability: 81, region: 'Khanh Hoa' },
  { name: 'Xã Suối Dầu (Khu vực Suối Dầu)', coords: [109.145, 12.115], baseElevation: 12.0, slope: 2.2, riverDist: 340, baseProbability: 68, region: 'Khanh Hoa' },
  { name: 'Xã Nam Ninh Hòa (Đầm Nha Phu)', coords: [109.198, 12.385], baseElevation: 1.5, slope: 0.4, riverDist: 100, baseProbability: 88, region: 'Khanh Hoa' },

  // Ninh Thuận
  { name: 'Phường Phan Rang (Cầu Đạo Long)', coords: [108.995, 11.565], baseElevation: 4.5, slope: 0.7, riverDist: 120, baseProbability: 89, region: 'Ninh Thuan' },
  { name: 'Xã Thuận Nam (Khu vực Phước Nam cũ / Sông Lu)', coords: [108.925, 11.455], baseElevation: 6.8, slope: 1.2, riverDist: 210, baseProbability: 84, region: 'Ninh Thuan' },
  { name: 'Xã Ninh Hải (Vùng trũng Đầm Nại - Sông Cái)', coords: [109.055, 11.605], baseElevation: 2.8, slope: 0.5, riverDist: 190, baseProbability: 87, region: 'Ninh Thuan' },
  { name: 'Xã Ninh Phước (Khu vực Phước Dân cũ)', coords: [108.945, 11.515], baseElevation: 7.2, slope: 1.0, riverDist: 260, baseProbability: 79, region: 'Ninh Thuan' },

  // Vùng cao, đồi núi
  { name: 'Khối núi Hòn Bà (Đỉnh 1.578m)', coords: [108.950, 12.120], baseElevation: 1578, slope: 34.5, riverDist: 2800, baseProbability: 4, region: 'Khanh Hoa', isMountain: true },
  { name: 'Đèo Khánh Vĩnh / Hòn Giao (1.650m)', coords: [108.710, 12.180], baseElevation: 1650, slope: 38.0, riverDist: 3200, baseProbability: 3, region: 'Khanh Hoa', isMountain: true },
  { name: 'Đèo Ngoạn Mục / Sông Pha (Xã Lâm Sơn)', coords: [108.640, 11.830], baseElevation: 780, slope: 32.0, riverDist: 1500, baseProbability: 6, region: 'Ninh Thuan', isMountain: true },
  { name: 'VQG Phước Bình (Xã Bác Ái Tây)', coords: [108.662, 12.091], baseElevation: 1240, slope: 29.0, riverDist: 2100, baseProbability: 5, region: 'Ninh Thuan', isMountain: true },
  { name: 'Dãy Núi Chúa (Xã Vĩnh Hải)', coords: [109.133, 11.716], baseElevation: 1039, slope: 28.5, riverDist: 4100, baseProbability: 5, region: 'Ninh Thuan', isMountain: true },
];

export class GeoAIUnifiedService {
  private static instance: GeoAIUnifiedService | null = null;
  private forestEvaluator: RandomForestEvaluator;

  private constructor() {
    this.forestEvaluator = RandomForestEvaluator.getInstance();
  }

  public static getInstance(): GeoAIUnifiedService {
    if (!GeoAIUnifiedService.instance) {
      GeoAIUnifiedService.instance = new GeoAIUnifiedService();
    }
    return GeoAIUnifiedService.instance;
  }

  public getModelMetrics(): GeoAIModelMetrics {
    const rawMetrics = (trainedModelWeights as any).metrics;
    return {
      totalTrees: rawMetrics.totalTrees,
      decisionThreshold: rawMetrics.decisionThreshold,
      overallAccuracy: rawMetrics.overallAccuracy,
      aucRoc: rawMetrics.aucRoc,
      prAuc: rawMetrics.prAuc,
      f1Score: rawMetrics.f1Score,
      precision: rawMetrics.precision,
      recall: rawMetrics.recall,
      brierScore: rawMetrics.brierScore,
      trainingSamples: rawMetrics.trainingSamples,
      validationSamples: rawMetrics.validationSamples,
      testSamples: rawMetrics.testSamples,
      uncertainty95CI: rawMetrics.uncertainty95CI,
      validationMetrics: rawMetrics.validationMetrics,
      baselineComparison: rawMetrics.baselineComparison,
      featureWeights: rawMetrics.featureWeights,
    };
  }

  public getConfusionMatrix(): ConfusionMatrixData {
    return (trainedModelWeights as any).metrics.confusionMatrix;
  }

  public getExperimentMetadata(): Record<string, any> {
    return (trainedModelWeights as any).metadata || {};
  }

  /**
   * Suy luận thuần túy bằng mô hình Random Forest đã huấn luyện tại tọa độ [lon, lat].
   * Không pha trộn trọng số hiệu chuẩn cứng từ POI vào xác suất dự báo của mô hình.
   */
  public predictCoordinates(lon: number, lat: number, rainMultiplier: number = 1.0): GeoAIPredictionResult {
    const startTime = performance.now();

    const region: 'Khanh Hoa' | 'Ninh Thuan' = lat < 11.85 ? 'Ninh Thuan' : 'Khanh Hoa';

    let minDistance = Infinity;
    let closestPOI = REGIONAL_REFERENCE_POIS[0];
    for (const poi of REGIONAL_REFERENCE_POIS) {
      const dLon = lon - poi.coords[0];
      const dLat = lat - poi.coords[1];
      const dist = Math.sqrt(dLon * dLon + dLat * dLat);
      if (dist < minDistance) {
        minDistance = dist;
        closestPOI = poi;
      }
    }
    const distanceKm = minDistance * 111.0;

    // Trích xuất vector đặc trưng đồng bộ 100% với pipeline Python
    const features = FeatureExtractor.extractFeatures(lon, lat, rainMultiplier);
    const elevation = features.elevation_m;
    const slope = features.slope_deg;
    const riverDist = features.river_distance_m;
    const handRelative = features.hand_relative_m;
    const currentRainfall = features.accumulated_rain_24h;

    const radSlope = Math.max(0.01, (slope * Math.PI) / 180);
    const twi = parseFloat((Math.log(Math.max(10, 1000 - elevation * 0.4) / Math.tan(radSlope))).toFixed(2));
    const mndwi = parseFloat((elevation < 10 ? 0.35 : elevation < 50 ? -0.15 : -0.52).toFixed(2));

    // Suy luận qua toàn bộ 60 cây trong Random Forest (KHÔNG ghi đè bằng baseProbability của POI)
    const rfResult = this.forestEvaluator.evaluate([
      elevation,
      slope,
      riverDist,
      handRelative,
    ]);

    const probability = rfResult.probabilityPct;

    // Quy tắc phụ tách biệt: cảnh báo sạt lở vùng đồi dốc khi mưa ngữ cảnh lớn (không phải đầu ra của RF ngập)
    const landslideRiskAlert =
      (elevation > 350 && slope > 8.0 && currentRainfall > 140) ||
      (Boolean(closestPOI.isMountain) && currentRainfall > 140);

    let expertAssessment = '';
    if (landslideRiskAlert) {
      expertAssessment = `Vùng đồi dốc cao (~${Math.round(elevation)}m, độ dốc ${slope.toFixed(1)}°). Mô hình Rừng ngẫu nhiên trả về điểm nguy cơ tương đối là ${probability}% (±${rfResult.uncertaintyStdPct}%, chưa hiệu chuẩn xác suất thực tế; ${rfResult.treesVotingFlood}/${rfResult.totalTrees} cây). Quy tắc phụ cảnh báo nguy cơ sạt lở taluy khi mưa ngữ cảnh đạt ${currentRainfall}mm.`;
    } else if (rfResult.inundationStatus) {
      expertAssessment = `Random Forest (${rfResult.totalTrees} cây) phân loại DƯƠNG TÍNH NGẬP: điểm nguy cơ tương đối ${probability}% ± ${rfResult.uncertaintyStdPct}% (vượt ngưỡng quyết định ${rfResult.decisionThresholdPct}%, chưa hiệu chuẩn xác suất; ${rfResult.treesVotingFlood}/${rfResult.totalTrees} cây bỏ phiếu ngập). Cao độ ~${Math.round(elevation)}m, HAND ~${Math.round(handRelative)}m, cự ly sông ${Math.round(riverDist)}m.`;
    } else if (rfResult.riskLevel === 'moderate') {
      expertAssessment = `Random Forest (${rfResult.totalTrees} cây) ghi nhận mức nguy cơ tương đối TRUNG BÌNH (${probability}% ± ${rfResult.uncertaintyStdPct}%, dưới ngưỡng ${rfResult.decisionThresholdPct}%, chưa hiệu chuẩn xác suất). Cao độ ~${Math.round(elevation)}m, HAND ~${Math.round(handRelative)}m, cự ly sông ${Math.round(riverDist)}m.`;
    } else {
      expertAssessment = `Chưa có dấu hiệu ngập theo mô hình Random Forest (${rfResult.totalTrees} cây, điểm nguy cơ tương đối ${probability}% ± ${rfResult.uncertaintyStdPct}%, ${rfResult.treesVotingFlood}/${rfResult.totalTrees} cây bỏ phiếu; không đảm bảo an toàn thực tế). Địa hình ~${Math.round(elevation)}m, HAND ~${Math.round(handRelative)}m, cự ly sông ${Math.round(riverDist)}m.`;
    }

    const responseTime = Math.max(0.01, Math.round((performance.now() - startTime) * 100) / 100);

    return {
      coordinates: [parseFloat(lon.toFixed(4)), parseFloat(lat.toFixed(4))],
      elevation_m: Math.round(elevation * 10) / 10,
      slope_degrees: parseFloat(slope.toFixed(2)),
      twi_index: twi,
      river_distance_m: Math.round(riverDist),
      hand_relative_m: handRelative,
      mndwi_water_index: mndwi,
      rainfall_chirps_24h_mm: currentRainfall,
      flood_probability_pct: probability,
      rf_uncertainty_std_pct: rfResult.uncertaintyStdPct,
      rf_trees_voting_flood: rfResult.treesVotingFlood,
      rf_total_trees: rfResult.totalTrees,
      decision_threshold_pct: rfResult.decisionThresholdPct,
      model_inundation_positive: rfResult.inundationStatus,
      risk_level: rfResult.riskLevel,
      nearest_poi: `${closestPOI.name} (~${distanceKm < 1 ? '<1' : distanceKm.toFixed(1)} km)`,
      region,
      landslide_risk_alert: landslideRiskAlert,
      expert_assessment: expertAssessment,
      response_time_ms: responseTime,
    };
  }
}
