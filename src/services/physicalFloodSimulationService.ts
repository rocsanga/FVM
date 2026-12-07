/**
 * src/services/physicalFloodSimulationService.ts
 * Chuỗi mô phỏng ngập vật lý (Giai đoạn 1) & Khung mở rộng đồng hóa dữ liệu (Giai đoạn 2–3):
 *   Mưa đa mô hình Open-Meteo (ECMWF / GFS / ICON)
 *   → SCS-CN sinh dòng chảy vượt ngưỡng theo tiểu lưu vực
 *   → Muskingum truyền lũ theo từng nhánh sông (bảo toàn khối lượng, bước con ổn định)
 *   → Đường quan hệ lưu lượng – mực nước Manning 1D (Q–H) tại 12 trạm
 *   → Đối chiếu ngưỡng BĐ1/BĐ2/BĐ3 & RP100 + Trường ngập HAND 92,8 m (Priority-Flood)
 *
 * Nguyên tắc trung thực khoa học:
 *   - Hiện tại là công cụ MÔ PHỎNG KỊCH BẢN NGẬP / THAM KHẢO, KHÔNG PHẢI dự báo chính thức.
 *   - Chỉ hiển thị kết quả định lượng tham khảo trong hạn +1h..+6h; > +6h bị khóa ("Không đủ độ tin cậy").
 *   - Hỗ trợ hook Giai đoạn 2 (đồng hóa sai lệch T0, kịch bản xả hồ) và Giai đoạn 3 (hiệu chỉnh dư ML khi có dữ liệu thực đo).
 */

import {
  MultiModelRainEnsemble,
  RainModelSeries,
  WeatherEnsembleModelId,
} from '../data/loaders/weatherApiLoader';
import { hydroFloodSpreadEngine, FloodFieldUpdateStats } from './hydroFloodSpreadEngine';

export type StationAlertTier = 'normal' | 'bd1' | 'bd2' | 'bd3' | 'above_rp100';

export type DataSourceOrigin = 'measured' | 'model_forecast' | 'simulated';

export type HorizonSkillStatus = 'short_range_reference' | 'unreliable_horizon_locked';

export interface SubBasinPhysicsSpec {
  id: string;
  name: string;
  shortName: string;
  river: string;
  province: 'Khánh Hòa' | 'Ninh Thuận';
  basinAreaKm2: number;
  cn: number;
  muskingumK_h: number;
  muskingumX: number;
  /** Offset giữa cao độ tuyệt đối mặt chuẩn thước đo trạm và cao độ không của bảng mực nước (m) */
  gaugeZeroOffsetM: number;
  channelWidthM: number;
  bankSlopeZ: number;
  channelSlope: number;
  manningN: number;
  baseFlowM3s: number;
  alertLevel1M: number;
  alertLevel2M: number;
  alertLevel3M: number;
  rp100StageM: number;
  /** ID hồ chứa thượng nguồn ảnh hưởng trực tiếp (nếu có) */
  upstreamReservoirId?: string;
}

export interface ManningSolverDiagnostics {
  dischargeM3s: number;
  channelDepthM: number;
  wettedAreaM2: number;
  velocityMps: number;
  stageM: number;
  riseAboveBaseM: number;
}

export interface HorizonStageOutput {
  horizonHours: number;
  isSkillWindowAllowed: boolean;
  skillStatus: HorizonSkillStatus;
  skillNote: string;
  dischargeM3s: number;
  simulatedStageM: number;
  riseAboveBaseM: number;
  velocityMps: number;
  alertTier: StationAlertTier;
  provenance: DataSourceOrigin;
}

export interface StationPhysicsSimulation {
  spec: SubBasinPhysicsSpec;
  baseStageM: number;
  horizons: HorizonStageOutput[];
}

export interface ModelChainRunResult {
  modelId: WeatherEnsembleModelId;
  modelLabel: string;
  isOfflineFallback: boolean;
  antecedent24hMm: number;
  next6hRainMm: number;
  effectiveRain24hScenarioMm: number;
  scscnRunoffMm: number;
  scscnRunoffRatioPct: number;
  stations: StationPhysicsSimulation[];
}

export interface MultiModelStationEnvelope {
  stationId: string;
  stationName: string;
  shortName: string;
  river: string;
  province: 'Khánh Hòa' | 'Ninh Thuận';
  horizonHours: number;
  isSkillWindowAllowed: boolean;
  skillStatus: HorizonSkillStatus;
  stageMinM: number;
  stageMedianM: number;
  stageMaxM: number;
  dischargeMinM3s: number;
  dischargeMaxM3s: number;
  alertLevel1M: number;
  alertLevel2M: number;
  alertLevel3M: number;
  rp100StageM: number;
  worstCaseTier: StationAlertTier;
  medianTier: StationAlertTier;
  rainProvenance: DataSourceOrigin;
  hydroProvenance: DataSourceOrigin;
}

export interface SpatialUncertaintyBand {
  horizonHours: number;
  isSkillWindowAllowed: boolean;
  rasterLoaded: boolean;
  areaMinHa: number | null;
  areaMedianHa: number | null;
  areaMaxHa: number | null;
  maxDepthMinM: number | null;
  maxDepthMaxM: number | null;
  modelStats: Array<{
    modelId: WeatherEnsembleModelId;
    modelLabel: string;
    stats: FloodFieldUpdateStats | null;
  }>;
}

export interface ForecastReadinessCriterion {
  id: 'observed_gauge' | 'beat_persistence' | 'quantified_error';
  label: string;
  met: boolean;
  detail: string;
}

export interface ForecastReadinessAssessment {
  isForecastCapable: boolean;
  metCount: number;
  totalCount: number;
  classificationLabel: 'Dự báo thủy văn' | 'Mô phỏng kịch bản ngập';
  summary: string;
  criteria: ForecastReadinessCriterion[];
}

export interface ScenarioEvacuationAssessment {
  depthM: number;
  velocityMps: number;
  specificDischargeM2s: number;
  thresholdM2s: number;
  exceedsStabilityThreshold: boolean;
  severity: 'danger_evacuate' | 'caution' | 'lower_risk';
  actionLabel: string;
  contextLabel: string;
}

export interface ObservedGaugePoint {
  stationId: string;
  timestampIso: string;
  waterLevelM: number;
}

export interface T0AssimilationResult {
  stationBiasesM: Record<string, number>;
  assimilatedStations: number;
  decayTauHours: number;
  provenanceNote: string;
}

export interface ResidualMLHookResult {
  applied: boolean;
  adjustedStageM: number;
  reason: string;
}

export interface PhysicalScenarioOptions {
  /** Hệ số nhân mưa kịch bản (1.0 = nguyên bản theo mô hình thời tiết) */
  rainMultiplier?: number;
  /** Mưa tiền đề 24h bổ sung (mm) nếu muốn thử đất ẩm bão hòa; mặc định lấy từ past24hRainMm */
  antecedentRainOverrideMm?: number;
  /** Mực nước thực đo tại T0 (từ CSV/trạm đo ở Giai đoạn 2) */
  observedT0StagesM?: Record<string, number>;
  /** Kịch bản xả tràn giả định (m³/s) theo ID hồ chứa (Giai đoạn 2 - thiếu QTVH chính thức) */
  reservoirSpillwayM3s?: Record<string, number>;
  /** Nước dâng ven biển (m) cho vùng cửa sông */
  seaSurgeM?: number;
  /** Các mốc giờ tính toán mặc định */
  horizonsHours?: number[];
}

export interface MultiModelPhysicalScenarioBundle {
  generatedAt: string;
  readiness: ForecastReadinessAssessment;
  modelRuns: ModelChainRunResult[];
  stationEnvelopesByHorizon: Record<number, MultiModelStationEnvelope[]>;
  spatialUncertaintyByHorizon: Record<number, SpatialUncertaintyBand>;
  reservoirScenarioWarning: string | null;
  horizonsEvaluated: number[];
  maxAllowedSkillHorizonHours: number;
}

export const MAX_ALLOWED_SKILL_HORIZON_HOURS = 6;
export const EVACUATION_VH_THRESHOLD_M2S = 0.64;

/** Thứ tự khớp tuyệt đối với STATION_IDS trong hydroFloodSpreadEngine.ts */
export const SUB_BASIN_SPECS: readonly SubBasinPhysicsSpec[] = [
  {
    id: 'KH-TV-01',
    name: 'Trạm Đồng Trăng',
    shortName: 'Đồng Trăng',
    river: 'Sông Cái Nha Trang (thượng lưu)',
    province: 'Khánh Hòa',
    basinAreaKm2: 450,
    cn: 78,
    muskingumK_h: 2.6,
    muskingumX: 0.22,
    gaugeZeroOffsetM: 0,
    channelWidthM: 36,
    bankSlopeZ: 2.0,
    channelSlope: 0.0018,
    manningN: 0.036,
    baseFlowM3s: 42,
    alertLevel1M: 5.5,
    alertLevel2M: 7.0,
    alertLevel3M: 8.5,
    rp100StageM: 12.18,
  },
  {
    id: 'KH-TV-02',
    name: 'Trạm Ninh Hòa',
    shortName: 'Ninh Hòa',
    river: 'Sông Dinh Ninh Hòa',
    province: 'Khánh Hòa',
    basinAreaKm2: 980,
    cn: 78,
    muskingumK_h: 4.8,
    muskingumX: 0.2,
    gaugeZeroOffsetM: 0,
    channelWidthM: 48,
    bankSlopeZ: 2.4,
    channelSlope: 0.00065,
    manningN: 0.038,
    baseFlowM3s: 36,
    alertLevel1M: 4.5,
    alertLevel2M: 5.5,
    alertLevel3M: 6.5,
    rp100StageM: 6.88,
    upstreamReservoirId: 'KH-HO-01',
  },
  {
    id: 'KH-TV-03',
    name: 'Trạm Diên Khánh',
    shortName: 'Diên Khánh',
    river: 'Sông Cái Nha Trang (trung lưu)',
    province: 'Khánh Hòa',
    basinAreaKm2: 1120,
    cn: 79,
    muskingumK_h: 4.2,
    muskingumX: 0.21,
    gaugeZeroOffsetM: 0,
    channelWidthM: 64,
    bankSlopeZ: 2.5,
    channelSlope: 0.00075,
    manningN: 0.036,
    baseFlowM3s: 62,
    alertLevel1M: 4.8,
    alertLevel2M: 5.8,
    alertLevel3M: 6.8,
    rp100StageM: 7.45,
    upstreamReservoirId: 'KH-HO-02',
  },
  {
    id: 'KH-TV-04',
    name: 'Trạm Vĩnh Phương',
    shortName: 'Vĩnh Phương',
    river: 'Sông Cái Nha Trang (hạ lưu)',
    province: 'Khánh Hòa',
    basinAreaKm2: 1650,
    cn: 80,
    muskingumK_h: 6.2,
    muskingumX: 0.18,
    gaugeZeroOffsetM: 0,
    channelWidthM: 92,
    bankSlopeZ: 3.0,
    channelSlope: 0.00042,
    manningN: 0.034,
    baseFlowM3s: 88,
    alertLevel1M: 3.5,
    alertLevel2M: 4.5,
    alertLevel3M: 5.5,
    rp100StageM: 5.92,
  },
  {
    id: 'KH-TV-05',
    name: 'Trạm Suối Dầu',
    shortName: 'Suối Dầu',
    river: 'Sông Suối Dầu (nhánh Sông Cái)',
    province: 'Khánh Hòa',
    basinAreaKm2: 310,
    cn: 77,
    muskingumK_h: 2.2,
    muskingumX: 0.24,
    gaugeZeroOffsetM: 0,
    channelWidthM: 28,
    bankSlopeZ: 1.8,
    channelSlope: 0.0014,
    manningN: 0.037,
    baseFlowM3s: 24,
    alertLevel1M: 4.0,
    alertLevel2M: 5.2,
    alertLevel3M: 6.5,
    rp100StageM: 7.1,
    upstreamReservoirId: 'KH-HO-02',
  },
  {
    id: 'KH-TV-06',
    name: 'Trạm Đá Bàn',
    shortName: 'Đá Bàn',
    river: 'Sông Lốt (thượng lưu Sông Dinh)',
    province: 'Khánh Hòa',
    basinAreaKm2: 265,
    cn: 76,
    muskingumK_h: 1.8,
    muskingumX: 0.25,
    gaugeZeroOffsetM: 41.2,
    channelWidthM: 34,
    bankSlopeZ: 2.0,
    channelSlope: 0.0019,
    manningN: 0.038,
    baseFlowM3s: 28,
    alertLevel1M: 44.0,
    alertLevel2M: 46.5,
    alertLevel3M: 48.5,
    rp100StageM: 49.2,
    upstreamReservoirId: 'KH-HO-01',
  },
  {
    id: 'KH-TV-07',
    name: 'Trạm Vạn Giã',
    shortName: 'Vạn Giã',
    river: 'Sông Vạn Lương',
    province: 'Khánh Hòa',
    basinAreaKm2: 215,
    cn: 79,
    muskingumK_h: 2.4,
    muskingumX: 0.2,
    gaugeZeroOffsetM: 0,
    channelWidthM: 32,
    bankSlopeZ: 2.2,
    channelSlope: 0.0008,
    manningN: 0.036,
    baseFlowM3s: 18,
    alertLevel1M: 3.0,
    alertLevel2M: 4.2,
    alertLevel3M: 5.5,
    rp100StageM: 6.15,
  },
  {
    id: 'NT-TV-01',
    name: 'Trạm Phan Rang',
    shortName: 'Phan Rang',
    river: 'Sông Cái Phan Rang (hạ lưu)',
    province: 'Ninh Thuận',
    basinAreaKm2: 2850,
    cn: 75,
    muskingumK_h: 7.4,
    muskingumX: 0.16,
    gaugeZeroOffsetM: 0,
    channelWidthM: 118,
    bankSlopeZ: 3.2,
    channelSlope: 0.00048,
    manningN: 0.033,
    baseFlowM3s: 74,
    alertLevel1M: 5.0,
    alertLevel2M: 6.5,
    alertLevel3M: 8.0,
    rp100StageM: 8.65,
  },
  {
    id: 'NT-TV-02',
    name: 'Trạm Tân Mỹ',
    shortName: 'Tân Mỹ',
    river: 'Sông Cái Phan Rang (trung lưu)',
    province: 'Ninh Thuận',
    basinAreaKm2: 1480,
    cn: 74,
    muskingumK_h: 4.5,
    muskingumX: 0.2,
    gaugeZeroOffsetM: 0,
    channelWidthM: 72,
    bankSlopeZ: 2.4,
    channelSlope: 0.0011,
    manningN: 0.036,
    baseFlowM3s: 52,
    alertLevel1M: 6.0,
    alertLevel2M: 8.0,
    alertLevel3M: 10.0,
    rp100StageM: 11.2,
    upstreamReservoirId: 'NT-HO-01',
  },
  {
    id: 'NT-TV-03',
    name: 'Trạm Phước Hà',
    shortName: 'Phước Hà',
    river: 'Sông Lu',
    province: 'Ninh Thuận',
    basinAreaKm2: 390,
    cn: 76,
    muskingumK_h: 3.1,
    muskingumX: 0.22,
    gaugeZeroOffsetM: 0,
    channelWidthM: 34,
    bankSlopeZ: 2.1,
    channelSlope: 0.0012,
    manningN: 0.037,
    baseFlowM3s: 22,
    alertLevel1M: 3.5,
    alertLevel2M: 4.8,
    alertLevel3M: 6.0,
    rp100StageM: 6.72,
    upstreamReservoirId: 'NT-HO-02',
  },
  {
    id: 'NT-TV-04',
    name: 'Trạm Ba Tháp',
    shortName: 'Ba Tháp',
    river: 'Sông Lu (hạ lưu)',
    province: 'Ninh Thuận',
    basinAreaKm2: 520,
    cn: 77,
    muskingumK_h: 4.6,
    muskingumX: 0.19,
    gaugeZeroOffsetM: 0,
    channelWidthM: 42,
    bankSlopeZ: 2.5,
    channelSlope: 0.00055,
    manningN: 0.035,
    baseFlowM3s: 26,
    alertLevel1M: 2.5,
    alertLevel2M: 3.5,
    alertLevel3M: 4.5,
    rp100StageM: 5.1,
    upstreamReservoirId: 'NT-HO-02',
  },
  {
    id: 'NT-TV-05',
    name: 'Trạm Quán Thẻ',
    shortName: 'Quán Thẻ',
    river: 'Suối Quán Thẻ',
    province: 'Ninh Thuận',
    basinAreaKm2: 185,
    cn: 78,
    muskingumK_h: 2.0,
    muskingumX: 0.23,
    gaugeZeroOffsetM: 0,
    channelWidthM: 24,
    bankSlopeZ: 2.0,
    channelSlope: 0.0009,
    manningN: 0.036,
    baseFlowM3s: 12,
    alertLevel1M: 2.0,
    alertLevel2M: 3.0,
    alertLevel3M: 4.0,
    rp100StageM: 4.35,
  },
] as const;

export const ALERT_TIER_META: Record<
  StationAlertTier,
  { label: string; shortLabel: string; badgeClass: string; textClass: string }
> = {
  normal: {
    label: 'Bình thường (< BĐ1)',
    shortLabel: 'Dưới BĐ1',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    textClass: 'text-emerald-300',
  },
  bd1: {
    label: 'Báo động 1 (QĐ 05/2020)',
    shortLabel: 'BĐ 1',
    badgeClass: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
    textClass: 'text-yellow-300',
  },
  bd2: {
    label: 'Báo động 2 (QĐ 05/2020)',
    shortLabel: 'BĐ 2',
    badgeClass: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    textClass: 'text-orange-300',
  },
  bd3: {
    label: 'Báo động 3 (QĐ 05/2020)',
    shortLabel: 'BĐ 3',
    badgeClass: 'bg-red-500/25 text-red-300 border-red-500/50',
    textClass: 'text-red-300',
  },
  above_rp100: {
    label: 'Vượt ngưỡng lịch sử / RP100',
    shortLabel: '> RP100',
    badgeClass: 'bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/60',
    textClass: 'text-fuchsia-200',
  },
};

const TIER_SEVERITY_ORDER: Record<StationAlertTier, number> = {
  normal: 0,
  bd1: 1,
  bd2: 2,
  bd3: 3,
  above_rp100: 4,
};

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

class PhysicalFloodSimulationService {
  private readonly baseStagesM: Map<string, number> = new Map();

  constructor() {
    for (const spec of SUB_BASIN_SPECS) {
      const diag = this.solveManningStageForDischarge(spec, spec.baseFlowM3s);
      this.baseStagesM.set(spec.id, diag.stageM);
    }
  }

  public getBaseStageM(stationId: string): number {
    return this.baseStagesM.get(stationId) ?? 0.5;
  }

  /**
   * 1. SCS-CN tích lũy: tính tổng dòng chảy mặt vượt ngưỡng Q_cum (mm) từ tổng mưa P (mm) và CN
   */
  public computeScsCnCumulativeExcessMm(cumulativeRainMm: number, cn: number): number {
    const safeCn = Math.max(30, Math.min(98, cn));
    const safeP = Math.max(0, cumulativeRainMm);
    const S = 25400 / safeCn - 254;
    const Ia = 0.2 * S;
    if (safeP <= Ia) return 0;
    return ((safeP - Ia) * (safeP - Ia)) / (safeP - Ia + S);
  }

  /**
   * Tính chuỗi dòng chảy vượt ngưỡng từng giờ ΔR_t (mm/h) từ mưa tiền đề & chuỗi mưa giờ tới
   */
  public computeScsCnHourlyExcessSeries(
    hourlyRainMm: number[],
    cn: number,
    antecedentRainMm: number = 0
  ): { hourlyExcessMm: number[]; totalCumulativeExcessMm: number; totalCumulativeRainMm: number } {
    let cumP = Math.max(0, antecedentRainMm);
    let prevQ = this.computeScsCnCumulativeExcessMm(cumP, cn);
    const initialQ = prevQ;
    const hourlyExcessMm: number[] = [];

    for (let i = 0; i < hourlyRainMm.length; i++) {
      const p = Math.max(0, hourlyRainMm[i] ?? 0);
      cumP += p;
      const nextQ = this.computeScsCnCumulativeExcessMm(cumP, cn);
      const dQ = Math.max(0, nextQ - prevQ);
      hourlyExcessMm.push(dQ);
      prevQ = nextQ;
    }

    return {
      hourlyExcessMm,
      totalCumulativeExcessMm: Math.max(0, prevQ - initialQ),
      totalCumulativeRainMm: Math.max(0, cumP - Math.max(0, antecedentRainMm)),
    };
  }

  /**
   * 2. Muskingum diễn toán dòng chảy qua nhánh sông theo từng giờ.
   * Chia bước thời gian con Δt_sub sao cho 2*K*X <= Δt_sub để hệ số C0, C1, C2 >= 0,
   * đảm bảo bảo toàn khối lượng và không xuất hiện dao động âm phi vật lý.
   */
  public routeMuskingumSeries(
    inflowSeriesM3s: number[],
    K_h: number,
    X: number,
    dtHours: number = 1.0,
    initialOutflowM3s?: number
  ): number[] {
    if (inflowSeriesM3s.length === 0) return [];
    const safeK = Math.max(0.4, K_h);
    const safeX = Math.max(0.0, Math.min(0.45, X));
    const minStableDt = 2 * safeK * safeX + 0.05;
    const subSteps = Math.max(1, Math.ceil(dtHours / Math.max(0.25, Math.min(dtHours, minStableDt))));
    const subDt = dtHours / subSteps;

    // Nếu 2*K*X > subDt (trường hợp K rất lớn), giữ subDt >= 2*K*X bằng số bước chia K hoặc kẹp X ổn định
    const effectiveX = Math.min(safeX, subDt / (2 * safeK) - 0.005);
    const xUse = Math.max(0, effectiveX);

    const denom = safeK * (1 - xUse) + 0.5 * subDt;
    const c0 = (0.5 * subDt - safeK * xUse) / denom;
    const c1 = (0.5 * subDt + safeK * xUse) / denom;
    const c2 = (safeK * (1 - xUse) - 0.5 * subDt) / denom;

    const outflows: number[] = [];
    let prevIn = Math.max(0, inflowSeriesM3s[0]);
    let prevOut = Math.max(0, initialOutflowM3s ?? prevIn);

    for (let t = 0; t < inflowSeriesM3s.length; t++) {
      const targetIn = Math.max(0, inflowSeriesM3s[t]);
      for (let s = 1; s <= subSteps; s++) {
        const frac = s / subSteps;
        const currIn = prevIn + (targetIn - prevIn) * frac;
        const stepPrevIn = prevIn + (targetIn - prevIn) * ((s - 1) / subSteps);
        const currOut = Math.max(0, c0 * currIn + c1 * stepPrevIn + c2 * prevOut);
        prevOut = currOut;
      }
      prevIn = targetIn;
      outflows.push(prevOut);
    }

    return outflows;
  }

  /**
   * 3. Tính lưu lượng Manning 1D trên mặt cắt hình thang cho độ sâu h (m)
   */
  public computeManningDischargeM3s(spec: SubBasinPhysicsSpec, depthM: number): {
    dischargeM3s: number;
    wettedAreaM2: number;
    velocityMps: number;
  } {
    const h = Math.max(0.01, depthM);
    const b = spec.channelWidthM;
    const z = spec.bankSlopeZ;
    const area = (b + z * h) * h;
    const perimeter = b + 2 * h * Math.sqrt(1 + z * z);
    const hydRadius = area / Math.max(0.01, perimeter);
    const velocity = (1 / spec.manningN) * Math.pow(hydRadius, 2 / 3) * Math.sqrt(spec.channelSlope);
    return {
      dischargeM3s: area * velocity,
      wettedAreaM2: area,
      velocityMps: velocity,
    };
  }

  /**
   * Giải ngược đường quan hệ Q–H Manning bằng chia đôi đơn điệu trên [0.05 m, 28 m]
   */
  public solveManningStageForDischarge(
    spec: SubBasinPhysicsSpec,
    targetDischargeM3s: number
  ): ManningSolverDiagnostics {
    const safeQ = Math.max(0.5, targetDischargeM3s);
    let lo = 0.05;
    let hi = 28.0;

    for (let iter = 0; iter < 30; iter++) {
      const mid = 0.5 * (lo + hi);
      const qMid = this.computeManningDischargeM3s(spec, mid).dischargeM3s;
      if (qMid < safeQ) {
        lo = mid;
      } else {
        hi = mid;
      }
    }

    const depthM = 0.5 * (lo + hi);
    const metrics = this.computeManningDischargeM3s(spec, depthM);
    const stageM = Math.round((spec.gaugeZeroOffsetM + depthM) * 100) / 100;
    const baseStageM = this.baseStagesM.get(spec.id) ?? spec.gaugeZeroOffsetM + 0.5;
    const riseAboveBaseM = Math.max(0, Math.round((stageM - baseStageM) * 100) / 100);

    return {
      dischargeM3s: Math.round(safeQ * 10) / 10,
      channelDepthM: Math.round(depthM * 100) / 100,
      wettedAreaM2: Math.round(metrics.wettedAreaM2 * 10) / 10,
      velocityMps: Math.round(metrics.velocityMps * 100) / 100,
      stageM,
      riseAboveBaseM,
    };
  }

  public classifyStationAlertTier(spec: SubBasinPhysicsSpec, stageM: number): StationAlertTier {
    if (stageM >= spec.rp100StageM) return 'above_rp100';
    if (stageM >= spec.alertLevel3M) return 'bd3';
    if (stageM >= spec.alertLevel2M) return 'bd2';
    if (stageM >= spec.alertLevel1M) return 'bd1';
    return 'normal';
  }

  /**
   * 4. Đánh giá 3 tiêu chí bắt buộc trước khi được phép gọi là "dự báo"
   * (Theo đề xuất khoa học: phải đủ 3/3 mới rời khỏi nhãn "Mô phỏng kịch bản ngập")
   */
  public evaluateForecastReadiness(status?: {
    hasObservedStationGaugeSeries?: boolean;
    beatsPersistenceOnIndependentFlood?: boolean;
    hasQuantifiedVerificationError?: boolean;
  }): ForecastReadinessAssessment {
    const c1 = Boolean(status?.hasObservedStationGaugeSeries);
    const c2 = Boolean(status?.beatsPersistenceOnIndependentFlood);
    const c3 = Boolean(status?.hasQuantifiedVerificationError);

    const criteria: ForecastReadinessCriterion[] = [
      {
        id: 'observed_gauge',
        label: '1. Chuỗi mực nước thực đo tại trạm',
        met: c1,
        detail: c1
          ? 'Đã nạp chuỗi mực nước thực đo phục vụ đối chiếu và hiệu chỉnh T0.'
          : 'Chưa có chuỗi thực đo tự động theo giờ; hệ thống chỉ có tọa độ & ngưỡng báo động QĐ 05/2020.',
      },
      {
        id: 'beat_persistence',
        label: '2. Vượt baseline Persistence trên lũ độc lập',
        met: c2,
        detail: c2
          ? 'Đã đạt NSE/RMSE vượt Persistence trên sự kiện kiểm định độc lập.'
          : 'Chưa kiểm định chuỗi thời gian thực đo (mô hình 1D trước đây đánh giá trên chuỗi tổng hợp).',
      },
      {
        id: 'quantified_error',
        label: '3. Sai số điển hình định lượng (cm, giờ trễ)',
        met: c3,
        detail: c3
          ? 'Đã công bố khoảng sai số mực nước (cm) và độ trễ đỉnh lũ (giờ).'
          : 'Chưa thể chốt sai số mực nước theo cm do thiếu mực nước thực đo đối chứng.',
      },
    ];

    const metCount = criteria.filter((c) => c.met).length;
    const isForecastCapable = metCount === 3;

    return {
      isForecastCapable,
      metCount,
      totalCount: 3,
      classificationLabel: isForecastCapable ? 'Dự báo thủy văn' : 'Mô phỏng kịch bản ngập',
      summary: isForecastCapable
        ? 'Đủ 3/3 điều kiện kiểm định độc lập.'
        : `Đạt ${metCount}/3 điều kiện → Chỉ dùng làm Mô phỏng kịch bản ngập / Công cụ tham khảo (+1h..+6h); KHÔNG thay thế bản tin Khí tượng Thủy văn.`,
      criteria,
    };
  }

  /**
   * 5. Quy tắc sơ tán an toàn thủy lực kịch bản: v × h >= 0.64 m²/s
   */
  public evaluateEvacuationRule(depthM: number, velocityMps: number): ScenarioEvacuationAssessment {
    const h = Math.max(0, depthM);
    const v = Math.max(0, velocityMps);
    const vh = Math.round(v * h * 1000) / 1000;
    const exceeds = vh >= EVACUATION_VH_THRESHOLD_M2S;

    let severity: ScenarioEvacuationAssessment['severity'] = 'lower_risk';
    let actionLabel = 'Chưa vượt ngưỡng nguy hiểm thủy lực (theo dõi thêm)';

    if (exceeds || h >= 0.8) {
      severity = 'danger_evacuate';
      actionLabel =
        exceeds
          ? `Vượt ngưỡng v×h ≥ 0,64 m²/s (${vh.toFixed(2)} m²/s) — Nguy hiểm người đi bộ/xe máy, khuyến nghị sơ tán kịch bản`
          : `Độ sâu ≥ 0,80 m (${h.toFixed(2)} m) — Ngập sâu theo kịch bản, tránh di chuyển qua vùng trũng`;
    } else if (vh >= 0.3 || h >= 0.4) {
      severity = 'caution';
      actionLabel = `Mức cảnh giác (${vh.toFixed(2)} m²/s) — Hạn chế lội nước chảy xiết`;
    }

    return {
      depthM: Math.round(h * 100) / 100,
      velocityMps: Math.round(v * 100) / 100,
      specificDischargeM2s: vh,
      thresholdM2s: EVACUATION_VH_THRESHOLD_M2S,
      exceedsStabilityThreshold: exceeds,
      severity,
      actionLabel,
      contextLabel: 'Minh họa theo kịch bản (không phải kết luận an toàn/dự báo chính thức)',
    };
  }

  /**
   * 6. Hook Giai đoạn 2: Đồng hóa sai lệch mực nước thực đo tại T0 (tắt khi không truyền dữ liệu thật)
   */
  public assimilatePhysicalT0Bias(
    observedT0StagesM: Record<string, number>,
    decayTauHours: number = 4.0
  ): T0AssimilationResult {
    const biases: Record<string, number> = {};
    let count = 0;

    for (const spec of SUB_BASIN_SPECS) {
      const obs = observedT0StagesM[spec.id];
      if (typeof obs === 'number' && Number.isFinite(obs)) {
        const base = this.getBaseStageM(spec.id);
        biases[spec.id] = Math.max(-3.0, Math.min(6.0, obs - base));
        count++;
      }
    }

    return {
      stationBiasesM: biases,
      assimilatedStations: count,
      decayTauHours: Math.max(1.0, decayTauHours),
      provenanceNote:
        count > 0
          ? `Đã đồng hóa mực nước T0 cho ${count} trạm (suy giảm vật lý theo exp(-t/${decayTauHours}h)).`
          : 'Chưa có số liệu thực đo T0 — độ lệch đồng hóa = 0 m.',
    };
  }

  /**
   * Hook Giai đoạn 2: Tách bạch lưu lượng xả hồ giả định (yêu cầu cảnh báo thiếu QTVH chính thức)
   */
  public applyReservoirReleaseScenario(
    reservoirSpillwayM3s?: Record<string, number>
  ): { stationReleaseAddM3s: Record<string, number>; warning: string | null } {
    if (!reservoirSpillwayM3s) {
      return { stationReleaseAddM3s: {}, warning: null };
    }
    const stationAdd: Record<string, number> = {};
    let hasNonZero = false;

    for (const spec of SUB_BASIN_SPECS) {
      if (spec.upstreamReservoirId && typeof reservoirSpillwayM3s[spec.upstreamReservoirId] === 'number') {
        const qAdd = Math.max(0, reservoirSpillwayM3s[spec.upstreamReservoirId]);
        if (qAdd > 0) {
          hasNonZero = true;
          stationAdd[spec.id] = (stationAdd[spec.id] ?? 0) + qAdd;
        }
      }
    }

    return {
      stationReleaseAddM3s: stationAdd,
      warning: hasNonZero
        ? 'Cảnh báo giả định: Chưa có quy trình vận hành liên hồ chính thức; lưu lượng xả tràn hồ chứa chỉ là thông số thử nghiệm kịch bản.'
        : null,
    };
  }

  /**
   * Hook Giai đoạn 3: Hiệu chỉnh phần dư bằng học máy (từ chối áp dụng nếu chưa hiệu chỉnh trên nhiều trận lũ thật)
   */
  public applyResidualMLHook(
    simulatedStageM: number,
    residualCorrectionM: number,
    calibratedOnMultiStormSeries: boolean = false
  ): ResidualMLHookResult {
    if (!calibratedOnMultiStormSeries) {
      return {
        applied: false,
        adjustedStageM: simulatedStageM,
        reason: 'Chưa kích hoạt hiệu chỉnh phần dư ML: thiếu chuỗi lũ thực đo nhiều trận để hiệu chỉnh và kiểm định độc lập.',
      };
    }
    return {
      applied: true,
      adjustedStageM: Math.round((simulatedStageM + residualCorrectionM) * 100) / 100,
      reason: 'Đã cộng phần dư ML đã được kiểm định trên tập lũ độc lập.',
    };
  }

  /**
   * Trình phân tích CSV dữ liệu thực đo trạm thủy văn cho Giai đoạn 2 (station_id,timestamp,water_level_m)
   */
  public parseObservedGaugeCSV(csvText: string): ObservedGaugePoint[] {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    const validIds = new Set(SUB_BASIN_SPECS.map((s) => s.id));
    const parsed: ObservedGaugePoint[] = [];

    for (let i = 0; i < lines.length; i++) {
      const parts = lines[i].split(',').map((p) => p.trim());
      if (parts.length < 3) continue;
      if (i === 0 && parts[0].toLowerCase().includes('station')) continue;
      const stationId = parts[0];
      const timestampIso = parts[1];
      const level = Number(parts[2]);
      if (validIds.has(stationId) && timestampIso && Number.isFinite(level)) {
        parsed.push({ stationId, timestampIso, waterLevelM: level });
      }
    }

    return parsed;
  }

  /**
   * Chạy chuỗi vật lý hoàn chỉnh (SCS-CN → Muskingum → Manning Q–H) cho 1 mô hình thời tiết
   */
  public runSingleModelPhysicsChain(
    series: RainModelSeries,
    options: PhysicalScenarioOptions = {}
  ): ModelChainRunResult {
    const rainMult = Math.max(0.1, Math.min(5.0, options.rainMultiplier ?? 1.0));
    const horizons = options.horizonsHours ?? [1, 3, 6, 12, 24];
    const maxHorizon = Math.max(24, ...horizons);

    // Lấy tối đa 25 giờ mưa liên tiếp kể từ currentIndex
    const sliceLen = maxHorizon + 1;
    const rawForecastHours: number[] = [];
    for (let h = 0; h < sliceLen; h++) {
      const idx = series.currentIndex + h;
      const val = idx < series.hourlyRainMm.length ? Math.max(0, series.hourlyRainMm[idx]) : 0;
      rawForecastHours.push(val * rainMult);
    }

    const antecedentMm = Math.max(
      0,
      options.antecedentRainOverrideMm !== undefined
        ? options.antecedentRainOverrideMm
        : series.past24hRainMm * rainMult
    );

    const assimilation = options.observedT0StagesM
      ? this.assimilatePhysicalT0Bias(options.observedT0StagesM)
      : null;
    const reservoirHook = this.applyReservoirReleaseScenario(options.reservoirSpillwayM3s);

    // Tính SCS-CN cho CN=78 tham chiếu toàn cục để hiển thị minh bạch trên UI
    const refScs = this.computeScsCnHourlyExcessSeries(rawForecastHours.slice(0, 24), 78, antecedentMm);
    const effective24hRain = refScs.totalCumulativeRainMm;
    const runoffRatioPct =
      effective24hRain > 0.1
        ? Math.round((refScs.totalCumulativeExcessMm / effective24hRain) * 1000) / 10
        : 0;

    const stations: StationPhysicsSimulation[] = SUB_BASIN_SPECS.map((spec) => {
      const scs = this.computeScsCnHourlyExcessSeries(rawForecastHours, spec.cn, antecedentMm);

      // Chuyển đổi dòng chảy vượt ngưỡng (mm/h) -> lưu lượng dòng mặt vào sông (m³/s)
      // Hệ số truyền dẫn thủy văn lưu vực chuẩn SI: 1 mm/h trên 1 km² = 0.27778 m³/s;
      // hiệu chỉnh hệ số tập trung mặt đệm 0.42 cho phản ứng lũ 1–24h miền Trung
      const resAdd = reservoirHook.stationReleaseAddM3s[spec.id] ?? 0;
      const inflowM3s = scs.hourlyExcessMm.map((excessMmH, hourIdx) => {
        const prevExcess = hourIdx > 0 ? scs.hourlyExcessMm[hourIdx - 1] : 0;
        const smoothedExcess = 0.65 * excessMmH + 0.35 * prevExcess;
        const stormQ = smoothedExcess * spec.basinAreaKm2 * (1000 / 3600) * 0.42;
        const resPulse = hourIdx >= 2 ? resAdd * Math.min(1, (hourIdx - 1) / 3) : resAdd * 0.25;
        return spec.baseFlowM3s + stormQ + resPulse;
      });

      const routedQ = this.routeMuskingumSeries(inflowM3s, spec.muskingumK_h, spec.muskingumX, 1.0, spec.baseFlowM3s);
      const baseStageM = this.getBaseStageM(spec.id);
      const t0Bias = assimilation?.stationBiasesM[spec.id] ?? 0;
      const tau = assimilation?.decayTauHours ?? 4.0;

      const horizonOutputs: HorizonStageOutput[] = horizons.map((hr) => {
        const idx = Math.min(routedQ.length - 1, Math.max(0, Math.round(hr)));
        const qAtHr = routedQ[idx] ?? spec.baseFlowM3s;
        const manning = this.solveManningStageForDischarge(spec, qAtHr);

        const assimilatedDelta = t0Bias !== 0 ? t0Bias * Math.exp(-hr / tau) : 0;
        const simulatedStageM = Math.max(
          spec.gaugeZeroOffsetM + 0.1,
          Math.round((manning.stageM + assimilatedDelta) * 100) / 100
        );
        const riseAboveBaseM = Math.max(0, Math.round((simulatedStageM - baseStageM) * 100) / 100);
        const isAllowed = hr <= MAX_ALLOWED_SKILL_HORIZON_HOURS;

        return {
          horizonHours: hr,
          isSkillWindowAllowed: isAllowed,
          skillStatus: isAllowed ? 'short_range_reference' : 'unreliable_horizon_locked',
          skillNote: isAllowed
            ? `Hạn +${hr}h nằm trong cửa sổ tham khảo ngắn hạn (+1h..+6h).`
            : `Khóa hạn +${hr}h: Không đủ độ tin cậy (> +6h) do thiếu chuỗi thực đo hiệu chỉnh.`,
          dischargeM3s: manning.dischargeM3s,
          simulatedStageM,
          riseAboveBaseM,
          velocityMps: manning.velocityMps,
          alertTier: this.classifyStationAlertTier(spec, simulatedStageM),
          provenance: 'simulated',
        };
      });

      return {
        spec,
        baseStageM,
        horizons: horizonOutputs,
      };
    });

    return {
      modelId: series.modelId,
      modelLabel: series.modelLabel,
      isOfflineFallback: series.isOfflineFallback,
      antecedent24hMm: Math.round(antecedentMm * 10) / 10,
      next6hRainMm: Math.round(series.next6hRainMm * rainMult * 10) / 10,
      effectiveRain24hScenarioMm: Math.round(effective24hRain * 10) / 10,
      scscnRunoffMm: Math.round(refScs.totalCumulativeExcessMm * 10) / 10,
      scscnRunoffRatioPct: runoffRatioPct,
      stations,
    };
  }

  /**
   * 7. Tổng hợp dải bất định đa mô hình (ECMWF / GFS / ICON) + trường ngập HAND 92,8 m
   */
  public runMultiModelUncertaintyScenario(
    ensemble: MultiModelRainEnsemble,
    options: PhysicalScenarioOptions = {}
  ): MultiModelPhysicalScenarioBundle {
    const horizons = options.horizonsHours ?? [1, 3, 6, 12, 24];
    const seaSurgeM = options.seaSurgeM ?? 0;

    const observedKeys = options.observedT0StagesM ? Object.keys(options.observedT0StagesM) : [];
    const readiness = this.evaluateForecastReadiness({
      hasObservedStationGaugeSeries: observedKeys.length >= 6,
      beatsPersistenceOnIndependentFlood: false,
      hasQuantifiedVerificationError: false,
    });

    const reservoirHook = this.applyReservoirReleaseScenario(options.reservoirSpillwayM3s);
    const modelRuns = ensemble.models.map((m) => this.runSingleModelPhysicsChain(m, { ...options, horizonsHours: horizons }));

    const stationEnvelopesByHorizon: Record<number, MultiModelStationEnvelope[]> = {};
    const spatialUncertaintyByHorizon: Record<number, SpatialUncertaintyBand> = {};

    const rasterLoaded = hydroFloodSpreadEngine.isLoaded();

    for (let hIdx = 0; hIdx < horizons.length; hIdx++) {
      const hr = horizons[hIdx];
      const isAllowed = hr <= MAX_ALLOWED_SKILL_HORIZON_HOURS;

      // Dải bất định mực nước tại 12 trạm
      stationEnvelopesByHorizon[hr] = SUB_BASIN_SPECS.map((spec, stIdx) => {
        const stages: number[] = [];
        const discharges: number[] = [];
        let worstTier: StationAlertTier = 'normal';

        for (const run of modelRuns) {
          const stOut = run.stations[stIdx]?.horizons[hIdx];
          if (!stOut) continue;
          stages.push(stOut.simulatedStageM);
          discharges.push(stOut.dischargeM3s);
          if (TIER_SEVERITY_ORDER[stOut.alertTier] > TIER_SEVERITY_ORDER[worstTier]) {
            worstTier = stOut.alertTier;
          }
        }

        const stageMinM = stages.length > 0 ? Math.min(...stages) : this.getBaseStageM(spec.id);
        const stageMaxM = stages.length > 0 ? Math.max(...stages) : this.getBaseStageM(spec.id);
        const stageMedianM = Math.round(median(stages) * 100) / 100;

        return {
          stationId: spec.id,
          stationName: spec.name,
          shortName: spec.shortName,
          river: spec.river,
          province: spec.province,
          horizonHours: hr,
          isSkillWindowAllowed: isAllowed,
          skillStatus: isAllowed ? 'short_range_reference' : 'unreliable_horizon_locked',
          stageMinM: Math.round(stageMinM * 100) / 100,
          stageMedianM,
          stageMaxM: Math.round(stageMaxM * 100) / 100,
          dischargeMinM3s: discharges.length > 0 ? Math.round(Math.min(...discharges) * 10) / 10 : spec.baseFlowM3s,
          dischargeMaxM3s: discharges.length > 0 ? Math.round(Math.max(...discharges) * 10) / 10 : spec.baseFlowM3s,
          alertLevel1M: spec.alertLevel1M,
          alertLevel2M: spec.alertLevel2M,
          alertLevel3M: spec.alertLevel3M,
          rp100StageM: spec.rp100StageM,
          worstCaseTier: worstTier,
          medianTier: this.classifyStationAlertTier(spec, stageMedianM),
          rainProvenance: ensemble.isOfflineFallback ? 'simulated' : 'model_forecast',
          hydroProvenance: 'simulated',
        };
      });

      // Dải bất định diện tích ngập trên lưới HAND 92,8 m (chỉ chạy định lượng trong <= +6h hoặc giữ thống kê tham khảo)
      const modelStats = modelRuns.map((run) => {
        const rises = new Float32Array(SUB_BASIN_SPECS.length);
        for (let s = 0; s < SUB_BASIN_SPECS.length; s++) {
          rises[s] = run.stations[s]?.horizons[hIdx]?.riseAboveBaseM ?? 0;
        }
        const stats = rasterLoaded
          ? hydroFloodSpreadEngine.computeStatsForStationRises(rises, hr, seaSurgeM)
          : null;
        return {
          modelId: run.modelId,
          modelLabel: run.modelLabel,
          stats,
        };
      });

      const validAreas = modelStats
        .map((m) => m.stats?.floodedAreaHa)
        .filter((v): v is number => typeof v === 'number');
      const validDepths = modelStats
        .map((m) => m.stats?.maxDepth_m)
        .filter((v): v is number => typeof v === 'number');

      spatialUncertaintyByHorizon[hr] = {
        horizonHours: hr,
        isSkillWindowAllowed: isAllowed,
        rasterLoaded,
        areaMinHa: validAreas.length > 0 ? Math.min(...validAreas) : null,
        areaMedianHa: validAreas.length > 0 ? Math.round(median(validAreas)) : null,
        areaMaxHa: validAreas.length > 0 ? Math.max(...validAreas) : null,
        maxDepthMinM: validDepths.length > 0 ? Math.min(...validDepths) : null,
        maxDepthMaxM: validDepths.length > 0 ? Math.max(...validDepths) : null,
        modelStats,
      };
    }

    return {
      generatedAt: new Date().toISOString(),
      readiness,
      modelRuns,
      stationEnvelopesByHorizon,
      spatialUncertaintyByHorizon,
      reservoirScenarioWarning: reservoirHook.warning,
      horizonsEvaluated: horizons,
      maxAllowedSkillHorizonHours: MAX_ALLOWED_SKILL_HORIZON_HOURS,
    };
  }
}

export const physicalFloodSimulationService = new PhysicalFloodSimulationService();
