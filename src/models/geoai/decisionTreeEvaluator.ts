/**
 * src/models/geoai/decisionTreeEvaluator.ts
 * Bộ Duyệt Cây Quyết Định (Decision Tree Evaluator - Cây #1 đại diện trong Random Forest)
 * Phục vụ trực quan hóa đường rẽ nhánh cây mẫu trên GeoAI Workbench UI.
 */

import type { DecisionNodeJSON, RiskLevel } from '../../types/geoai.types';
import modelData from './trainedModelWeights.json';

export interface EvaluationStep {
  featureIndex: number;
  featureName: string;
  threshold: number;
  actualValue: number;
  comparison: '<=' | '>';
  branchTaken: 'left' | 'right';
}

export interface TreeEvaluationResult {
  probability: number; // 0.0 - 1.0
  probabilityPct: number; // 0.0% - 100.0%
  inundationStatus: boolean;
  riskLevel: RiskLevel;
  path: EvaluationStep[];
  leafValue: [number, number]; // [Số mẫu không ngập, Số mẫu ngập]
  inferenceTimeMs: number;
}

export class DecisionTreeEvaluator {
  private static instance: DecisionTreeEvaluator | null = null;
  private rootNode: DecisionNodeJSON;
  private featureNames: string[];
  private decisionThreshold: number;

  private constructor() {
    this.rootNode = (modelData as any).decisionTree as DecisionNodeJSON;
    this.featureNames = (modelData as any).metadata?.feature_names || [
      'elevation_m',
      'slope_deg',
      'river_distance_m',
      'hand_relative_m',
    ];
    this.decisionThreshold = (modelData as any).metrics?.decisionThreshold ?? 0.5;
  }

  public static getInstance(): DecisionTreeEvaluator {
    if (!DecisionTreeEvaluator.instance) {
      DecisionTreeEvaluator.instance = new DecisionTreeEvaluator();
    }
    return DecisionTreeEvaluator.instance;
  }

  /**
   * Đánh giá 4 vector đặc trưng [elevation_m, slope_deg, river_distance_m, hand_relative_m] qua cây mẫu #1
   */
  public evaluate(features: [number, number, number, number]): TreeEvaluationResult {
    const t0 = performance.now();
    const path: EvaluationStep[] = [];

    let curr: DecisionNodeJSON = this.rootNode;

    while (curr.left && curr.right && curr.threshold !== undefined && curr.feature_index !== undefined) {
      const idx = curr.feature_index;
      const threshold = curr.threshold;
      const actualVal = features[idx];
      const isLeft = actualVal <= threshold;

      path.push({
        featureIndex: idx,
        featureName: this.featureNames[idx] || `feature_${idx}`,
        threshold,
        actualValue: actualVal,
        comparison: isLeft ? '<=' : '>',
        branchTaken: isLeft ? 'left' : 'right',
      });

      curr = isLeft ? curr.left : curr.right;
    }

    const leafValue: [number, number] = curr.value || [1, 0];
    const probability =
      curr.probability !== undefined
        ? curr.probability
        : leafValue[1] / (leafValue[0] + leafValue[1] || 1);
    const probabilityPct = Math.round(probability * 1000) / 10;
    const inundationStatus = probability >= this.decisionThreshold;

    let riskLevel: RiskLevel = 'low';
    if (probability >= Math.max(0.65, this.decisionThreshold + 0.1)) riskLevel = 'very_high';
    else if (inundationStatus) riskLevel = 'high';
    else if (probability >= Math.max(0.2, this.decisionThreshold * 0.45)) riskLevel = 'moderate';

    const inferenceTimeMs = performance.now() - t0;

    return {
      probability,
      probabilityPct,
      inundationStatus,
      riskLevel,
      path,
      leafValue,
      inferenceTimeMs,
    };
  }

  public getTreeStructure(): DecisionNodeJSON {
    return this.rootNode;
  }

  public isModelLoaded(): boolean {
    return Boolean(this.rootNode && (this.rootNode.left || this.rootNode.value));
  }
}
