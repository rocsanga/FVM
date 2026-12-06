/**
 * scripts/benchmark_device_latency.ts
 * Đo lường độ trễ thực nghiệm trên thiết bị cụ thể (min / mean / p50 / p95 / p99 / max)
 * cho các tác vụ cốt lõi của FVM 3D và ghi ra reports/device_latency_benchmark.json.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { DemRepository, DemGridPayload } from '../src/data/repositories/DemRepository';
import { DecisionTreeEvaluator } from '../src/models/geoai/decisionTreeEvaluator';
import { aiFloodInferenceService } from '../src/services/aiFloodInferenceService';
import { handFloodInterpolator } from '../src/services/handFloodInterpolator';
import { hydroFloodSpreadEngine } from '../src/services/hydroFloodSpreadEngine';
import { pointLocationInspectorService } from '../src/services/pointLocationInspectorService';

interface DistributionStats {
  samples: number;
  total_ms: number;
  mean_ms: number;
  min_ms: number;
  p50_ms: number;
  p95_ms: number;
  p99_ms: number;
  max_ms: number;
}

function summarize(times: number[]): DistributionStats {
  const sorted = [...times].sort((a, b) => a - b);
  const n = sorted.length;
  const total = sorted.reduce((acc, v) => acc + v, 0);
  const q = (p: number) => sorted[Math.min(n - 1, Math.floor(p * (n - 1)))];
  return {
    samples: n,
    total_ms: Number(total.toFixed(3)),
    mean_ms: Number((total / n).toFixed(6)),
    min_ms: Number(sorted[0].toFixed(6)),
    p50_ms: Number(q(0.5).toFixed(6)),
    p95_ms: Number(q(0.95).toFixed(6)),
    p99_ms: Number(q(0.99).toFixed(6)),
    max_ms: Number(sorted[n - 1].toFixed(6)),
  };
}

// Deterministic LCG PRNG so benchmark coordinates are reproducible
function makeRng(seed = 20261206) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

async function main() {
  const root = process.cwd();
  const demPath = path.join(root, 'public', 'data', 'khanhhoa_ninhthuan_dem_grid.json');
  const rng = makeRng();

  const tRead0 = performance.now();
  const rawDem = fs.readFileSync(demPath, 'utf-8');
  const demPayload: DemGridPayload = JSON.parse(rawDem);
  const jsonReadParseMs = performance.now() - tRead0;

  const demRepo = DemRepository.getInstance();
  const tInit0 = performance.now();
  demRepo.initializeFromData(demPayload);
  const demDecodeInitMs = performance.now() - tInit0;

  const bounds = demPayload.bounds;
  const coords5k: Array<[number, number]> = Array.from({ length: 5000 }, () => [
    bounds.west + 0.01 + rng() * (bounds.east - bounds.west - 0.02),
    bounds.south + 0.01 + rng() * (bounds.north - bounds.south - 0.02),
  ]);

  // Warmup DEM
  for (let i = 0; i < 500; i++) {
    demRepo.getElevationAt(coords5k[i][0], coords5k[i][1]);
  }

  // Individual + batch measurement for DEM
  const demSamples: number[] = new Array(5000);
  const tDemBatch0 = performance.now();
  for (let i = 0; i < 5000; i++) {
    const t0 = performance.now();
    demRepo.getElevationAt(coords5k[i][0], coords5k[i][1]);
    demSamples[i] = performance.now() - t0;
  }
  const demBatchTotalMs = performance.now() - tDemBatch0;

  // Batch pure loop without per-call performance.now() overhead
  const tDemPure0 = performance.now();
  let elevSink = 0;
  for (let i = 0; i < 5000; i++) {
    elevSink += demRepo.getElevationAt(coords5k[i][0], coords5k[i][1]).elevation;
  }
  const demPure5kTotalMs = performance.now() - tDemPure0;

  // GeoAI Decision Tree (5000 samples)
  const dtEval = DecisionTreeEvaluator.getInstance();
  for (let i = 0; i < 200; i++) {
    dtEval.evaluate([3 + (i % 50), 1.5, 120, 240]);
  }
  const dtSamples: number[] = new Array(5000);
  for (let i = 0; i < 5000; i++) {
    const elev = (i % 200) * 0.5;
    const slope = (i % 25) * 0.4;
    const dist = 20 + (i % 1500);
    const rain = 50 + (i % 350);
    const t0 = performance.now();
    dtEval.evaluate([elev, slope, dist, rain]);
    dtSamples[i] = performance.now() - t0;
  }

  // AI 1D 12-station inference (1000 samples)
  for (let i = 0; i < 50; i++) {
    aiFloodInferenceService.inferCustomScenario(1.0 + (i % 10) * 0.1);
  }
  const aiSamples: number[] = new Array(1000);
  for (let i = 0; i < 1000; i++) {
    const mult = 0.8 + (i % 15) * 0.1;
    const t0 = performance.now();
    aiFloodInferenceService.inferCustomScenario(mult);
    aiSamples[i] = performance.now() - t0;
  }

  // HAND 2D point interpolation (1000 samples)
  const testWaterLevels = { 'KH-TV-01': 11.8, 'KH-TV-03': 6.4, 'KH-TV-04': 5.5, 'NT-TV-01': 4.7 };
  for (let i = 0; i < 50; i++) {
    handFloodInterpolator.computeFloodDepthAtPoint(coords5k[i], testWaterLevels);
  }
  const handSamples: number[] = new Array(1000);
  for (let i = 0; i < 1000; i++) {
    const t0 = performance.now();
    handFloodInterpolator.computeFloodDepthAtPoint(coords5k[i], testWaterLevels);
    handSamples[i] = performance.now() - t0;
  }

  // HydroFloodSpreadEngine (~92.8m binary)
  const tHydroLoad0 = performance.now();
  await hydroFloodSpreadEngine.ensureLoaded();
  const hydroLoadMs = performance.now() - tHydroLoad0;

  const hydroFieldSamples: number[] = [];
  for (let i = 0; i < 10; i++) {
    const hr = (i % 5) * 6 + 6;
    const t0 = performance.now();
    hydroFloodSpreadEngine.updateFloodField(hr, { rainfallMultiplier: 1.0 + i * 0.05, hasFlood: true });
    hydroFieldSamples.push(performance.now() - t0);
  }
  hydroFloodSpreadEngine.updateFloodField(24, { rainfallMultiplier: 1.0, hasFlood: true });

  const hydroPointSamples: number[] = new Array(2000);
  for (let i = 0; i < 2000; i++) {
    const t0 = performance.now();
    hydroFloodSpreadEngine.evaluatePoint(coords5k[i][0], coords5k[i][1], 24, { rainfallMultiplier: 1.0, hasFlood: true });
    hydroPointSamples[i] = performance.now() - t0;
  }

  const nearbySamples: number[] = new Array(200);
  for (let i = 0; i < 200; i++) {
    const t0 = performance.now();
    hydroFloodSpreadEngine.scanFloodAroundPoint(109.1522, 12.2824, 1000, 24, { rainfallMultiplier: 1.0, hasFlood: true });
    nearbySamples[i] = performance.now() - t0;
  }

  // PointLocationInspectorService synchronous snapshot (500 samples)
  const inspectSamples: number[] = new Array(500);
  for (let i = 0; i < 500; i++) {
    const t0 = performance.now();
    pointLocationInspectorService.buildSynchronousSnapshot(coords5k[i][0], coords5k[i][1], 24, { hasFlood: true });
    inspectSamples[i] = performance.now() - t0;
  }

  const cpus = os.cpus();
  const out = {
    measured_at: new Date().toISOString(),
    device: {
      os_platform: os.platform(),
      os_release: os.release(),
      arch: os.arch(),
      cpu_model: cpus[0]?.model ?? 'unknown',
      logical_cores: cpus.length,
      total_ram_gb: Number((os.totalmem() / (1024 ** 3)).toFixed(2)),
      node_version: process.version,
      measurement_clock: 'Node.js performance.now() (CLI headless, không đo WebGL GPU frame time trên trình duyệt)',
    },
    cold_load_ms: {
      dem_json_read_parse_ms: Number(jsonReadParseMs.toFixed(2)),
      dem_base64_decode_init_ms: Number(demDecodeInitMs.toFixed(2)),
      hydro_raster_92m_gunzip_init_ms: Number(hydroLoadMs.toFixed(2)),
    },
    dem_pure_5000_batch: {
      total_ms: Number(demPure5kTotalMs.toFixed(4)),
      mean_ms_per_query: Number((demPure5kTotalMs / 5000).toFixed(6)),
      sink_checksum: Number(elevSink.toFixed(2)),
    },
    distributions: {
      dem_lookup_per_call_5000: summarize(demSamples),
      dem_lookup_batch_with_timer_total_ms: Number(demBatchTotalMs.toFixed(3)),
      geoai_decision_tree_5000: summarize(dtSamples),
      ai_1d_12stations_1000: summarize(aiSamples),
      hand_point_1000: summarize(handSamples),
      hydro_field_update_92m_10: summarize(hydroFieldSamples),
      hydro_point_eval_2000: summarize(hydroPointSamples),
      nearby_flood_scan_1km_200: summarize(nearbySamples),
      point_inspector_snapshot_500: summarize(inspectSamples),
    },
  };

  const outPath = path.join(root, 'reports', 'device_latency_benchmark.json');
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2), 'utf-8');
  console.log('Saved device benchmark to:', outPath);
  console.log(JSON.stringify(out, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
