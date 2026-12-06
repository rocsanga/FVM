/**
 * src/models/geoai/randomForestEvaluator.ts
 * Bộ Duyệt Rừng Ngẫu Nhiên (Random Forest Ensemble Evaluator) Thuần TypeScript FVM 3D
 * Nạp và suy luận đồng thời toàn bộ N cây quyết định đã huấn luyện từ Scikit-Learn.
 * Tính xác suất trung bình, độ lệch chuẩn bất định giữa các cây (ensemble uncertainty)
 * và số cây bỏ phiếu ngập theo ngưỡng tối ưu trên tập Validation.
 */

import type { CompactTreeNode, RiskLevel } from '../../types/geoai.types';
import modelData from './trainedModelWeights.json';
import { DecisionTreeEvaluator, type EvaluationStep } from './decisionTreeEvaluator';

export interface RandomForestEvaluationResult {
  probability: number; // 0.0 - 1.0 (Trung bình xác suất qua toàn bộ N cây)
  probabilityPct: number; // 0.0% - 100.0%
  uncertaintyStdPct: number; // Độ lệch chuẩn xác suất giữa các cây (%)
  treesVotingFlood: number;
  totalTrees: number;
  decisionThresholdPct: number;
  inundationStatus: boolean; // probability >= decisionThreshold
  riskLevel: RiskLevel;
  sampleTreePath: EvaluationStep[];
  inferenceTimeMs: number;
}

export class RandomForestEvaluator {
  private static instance: RandomForestEvaluator | null = null;
  private trees: CompactTreeNode[];
  private decisionThreshold: number;
  private featureNames: string[];

  private constructor() {
    const rfPayload = (modelData as any).randomForest;
    this.trees = Array.isArray(rfPayload?.trees) ? (rfPayload.trees as CompactTreeNode[]) : [];
    this.decisionThreshold =
      typeof rfPayload?.decisionThreshold === 'number'
        ? rfPayload.decisionThreshold
        : ((modelData as any).metrics?.decisionThreshold ?? 0.5);
    this.featureNames = Array.isArray(rfPayload?.featureNames)
      ? rfPayload.featureNames
      : ['elevation_m', 'slope_deg', 'river_distance_m', 'hand_relative_m'];
  }

  public static getInstance(): RandomForestEvaluator {
    if (!RandomForestEvaluator.instance) {
      RandomForestEvaluator.instance = new RandomForestEvaluator();
    }
    return RandomForestEvaluator.instance;
  }

  public isModelLoaded(): boolean {
    return this.trees.length > 0 && Boolean(this.trees[0].l || this.trees[0].p !== undefined);
  }

  public getTreeCount(): number {
    return this.trees.length;
  }

  public getDecisionThreshold(): number {
    return this.decisionThreshold;
  }

  public getFeatureNames(): string[] {
    return [...this.featureNames];
  }

  private evaluateSingleTree(root: CompactTreeNode, features: [number, number, number, number]): number {
    let curr: CompactTreeNode = root;
    while (curr.l && curr.r && curr.t !== undefined && curr.f !== undefined) {
      curr = features[curr.f] <= curr.t ? curr.l : curr.r;
    }
    if (curr.p !== undefined) {
      return curr.p;
    }
    const v = curr.v || [1, 0];
    const total = v[0] + v[1];
    return total > 0 ? v[1] / total : 0;
  }

  /**
   * Đánh giá vector 4 đặc trưng [elevation_m, slope_deg, river_distance_m, hand_relative_m]
   * qua toàn bộ các cây trong Random Forest đã huấn luyện.
   */
  public evaluate(features: [number, number, number, number]): RandomForestEvaluationResult {
    const t0 = performance.now();
    const nTrees = this.trees.length;

    let sumProb = 0;
    let sumSqProb = 0;
    let votesFlood = 0;

    for (let i = 0; i < nTrees; i++) {
      const p = this.evaluateSingleTree(this.trees[i], features);
      sumProb += p;
      sumSqProb += p * p;
      if (p >= 0.5) {
        votesFlood++;
      }
    }

    const meanProb = nTrees > 0 ? sumProb / nTrees : 0;
    const variance = nTrees > 0 ? Math.max(0, sumSqProb / nTrees - meanProb * meanProb) : 0;
    const stdProb = Math.sqrt(variance);

    const probabilityPct = Math.round(meanProb * 1000) / 10;
    const uncertaintyStdPct = Math.round(stdProb * 1000) / 10;
    const decisionThresholdPct = Math.round(this.decisionThreshold * 1000) / 10;
    const inundationStatus = meanProb >= this.decisionThreshold;

    let riskLevel: RiskLevel = 'low';
    if (meanProb >= Math.max(0.65, this.decisionThreshold + 0.1)) {
      riskLevel = 'very_high';
    } else if (inundationStatus) {
      riskLevel = 'high';
    } else if (meanProb >= Math.max(0.2, this.decisionThreshold * 0.45)) {
      riskLevel = 'moderate';
    }

    const sampleTreePath = DecisionTreeEvaluator.getInstance().evaluate(features).path;
    const inferenceTimeMs = performance.now() - t0;

    return {
      probability: meanProb,
      probabilityPct,
      uncertaintyStdPct,
      treesVotingFlood: votesFlood,
      totalTrees: nTrees,
      decisionThresholdPct,
      inundationStatus,
      riskLevel,
      sampleTreePath,
      inferenceTimeMs,
    };
  }
}
