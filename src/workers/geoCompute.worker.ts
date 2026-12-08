/**
 * src/workers/geoCompute.worker.ts
 * Web Worker cho tính toán thủy văn & học máy nặng ngoài luồng chính:
 * - Đánh giá lô mẫu Random Forest (60 cây)
 * - Chuỗi vật lý SCS-CN -> Muskingum -> Manning 1D đa mô hình
 */

import { RandomForestEvaluator } from '../models/geoai/randomForestEvaluator';
import {
  physicalFloodSimulationService,
  type PhysicalScenarioOptions,
} from '../services/physicalFloodSimulationService';
import type { MultiModelRainEnsemble } from '../data/loaders/weatherApiLoader';

type GeoWorkerRequest =
  | {
      id: number;
      task: 'rf_batch';
      samples: Array<[number, number, number, number]>;
    }
  | {
      id: number;
      task: 'manning_muskingum';
      ensemble: MultiModelRainEnsemble;
      options?: PhysicalScenarioOptions;
    };

self.onmessage = (ev: MessageEvent<GeoWorkerRequest>) => {
  const req = ev.data;
  try {
    if (req.task === 'rf_batch') {
      const rf = RandomForestEvaluator.getInstance();
      const results = req.samples.map((s) => rf.evaluate(s));
      (self as unknown as Worker).postMessage({ id: req.id, ok: true, results });
      return;
    }

    if (req.task === 'manning_muskingum') {
      const result = physicalFloodSimulationService.runMultiModelUncertaintyScenario(
        req.ensemble,
        req.options
      );
      (self as unknown as Worker).postMessage({ id: req.id, ok: true, result });
      return;
    }
  } catch (err: unknown) {
    (self as unknown as Worker).postMessage({
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
