/**
 * src/components/GeoAIWorkbenchModal.tsx
 * Phân Hệ Trí Tuệ Địa Không Gian GeoAI Workbench FVM 3D
 * Hiển thị kết quả kiểm định độc lập theo không gian (Random Forest vs Baseline),
 * độ bất định Bootstrap 95% CI, suy luận rừng cây 60 cây & công cụ phụ trợ sinh mã GEE.
 */

import React, { useState, useEffect } from 'react';
import {
  Brain,
  BarChart3,
  Code2,
  Copy,
  Check,
  Download,
  AlertTriangle,
  Compass,
  MapPin,
  Sparkles,
  X,
  ShieldAlert,
  ExternalLink,
  Info,
  GitCommit,
  Trees,
} from 'lucide-react';
import { GeoAIUnifiedService, GeoAIPredictionResult } from '../models/geoai/geoaiUnifiedService';
import { FeatureExtractor } from '../models/geoai/featureExtractor';
import { RandomForestEvaluator } from '../models/geoai/randomForestEvaluator';
import { GEEScriptGenerator, GEEScriptOptions } from '../models/geoai/geeScriptGenerator';
import { safeCopyText } from '../utils/clipboard';
import { ModalDialog } from './ui/ModalDialog';

interface GeoAIWorkbenchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFlyToCoordinates?: (coords: [number, number]) => void;
}

export const GeoAIWorkbenchModal: React.FC<GeoAIWorkbenchModalProps> = ({
  isOpen,
  onClose,
  onFlyToCoordinates,
}) => {
  const [activeTab, setActiveTab] = useState<'model' | 'ml_suite' | 'predict' | 'gee'>('model');
  const [mlSuite, setMlSuite] = useState<any>(null);
  const [selectedReplayId, setSelectedReplayId] = useState<string>('KH-2025-11');

  useEffect(() => {
    if (!isOpen || activeTab !== 'ml_suite' || mlSuite) return;
    fetch('/data/ml/phase3_ml_suite_summary.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setMlSuite(d))
      .catch(() => {});
  }, [isOpen, activeTab, mlSuite]);
  const [selectedCoord, setSelectedCoord] = useState<{ lon: number; lat: number }>({ lon: 109.155, lat: 12.285 });
  const [rainMultiplier, setRainMultiplier] = useState<number>(1.0);
  const [prediction, setPrediction] = useState<GeoAIPredictionResult | null>(() => {
    return GeoAIUnifiedService.getInstance().predictCoordinates(109.155, 12.285, 1.0);
  });
  const [copied, setCopied] = useState(false);
  const [geeOptions, setGeeOptions] = useState<GEEScriptOptions>(GEEScriptGenerator.DEFAULT_OPTIONS);

  if (!isOpen) return null;

  const geoaiService = GeoAIUnifiedService.getInstance();
  const metrics = geoaiService.getModelMetrics();
  const cm = geoaiService.getConfusionMatrix();
  const meta = geoaiService.getExperimentMetadata();
  const ci = metrics.uncertainty95CI;
  const baseline = metrics.baselineComparison;

  const handlePredict = (lon: number, lat: number, mult: number) => {
    setSelectedCoord({ lon, lat });
    const res = geoaiService.predictCoordinates(lon, lat, mult);
    setPrediction(res);
  };

  const currentFeatures = FeatureExtractor.extractFeatures(selectedCoord.lon, selectedCoord.lat, rainMultiplier);
  const rfEval = RandomForestEvaluator.getInstance().evaluate([
    currentFeatures.elevation_m,
    currentFeatures.slope_deg,
    currentFeatures.river_distance_m,
    currentFeatures.hand_relative_m,
  ]);

  const handleCopyGEE = () => {
    const script = GEEScriptGenerator.generateScript(geeOptions);
    void safeCopyText(script).then((ok) => {
      if (ok) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    });
  };

  const handleDownloadGEE = () => {
    const script = GEEScriptGenerator.generateScript(geeOptions);
    const blob = new Blob([script], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GEE_Flood_RandomForest_${geeOptions.startDate}_${geeOptions.endDate}.js`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const PRESET_LOCATIONS = [
    { name: 'Phường Bắc Nha Trang (Vĩnh Phương - Sông Cái)', lon: 109.155, lat: 12.285, tag: 'Trũng lũ' },
    { name: 'Xã Diên Khánh (Khu vực Diên An cũ)', lon: 109.112, lat: 12.247, tag: 'Trũng lũ' },
    { name: 'Phường Ninh Hòa (Khu vực Ninh Hiệp cũ)', lon: 109.135, lat: 12.502, tag: 'Sông Dinh' },
    { name: 'Phường Phan Rang - Cầu Đạo Long', lon: 108.995, lat: 11.565, tag: 'Test Độc Lập' },
    { name: 'Xã Thuận Nam (Khu vực Phước Nam cũ / Sông Lu)', lon: 108.925, lat: 11.455, tag: 'Test Độc Lập' },
    { name: 'Khối núi Hòn Bà (Đỉnh 1.578m)', lon: 108.950, lat: 12.120, tag: 'Núi dốc' },
    { name: 'Đèo Khánh Vĩnh / Hòn Giao (1.650m)', lon: 108.710, lat: 12.180, tag: 'Núi cao' },
    { name: 'VQG Phước Bình (Xã Bác Ái Tây)', lon: 108.662, lat: 12.091, tag: 'Rừng cao' },
  ];

  const formatCi = (key: string, scalePct: boolean = false) => {
    const entry = ci?.[key];
    if (!entry) return '';
    if (scalePct) {
      return `95% CI: ${(entry.ci95_low * 100).toFixed(1)}–${(entry.ci95_high * 100).toFixed(1)}%`;
    }
    return `95% CI: ${entry.ci95_low.toFixed(3)}–${entry.ci95_high.toFixed(3)}`;
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="geoai-modal-title"
      className="bg-slate-900/97 border border-cyan-500/40 rounded-3xl max-w-4xl w-full max-h-[92dvh] flex flex-col shadow-2xl text-slate-100 overflow-hidden"
    >
        {/* Header */}
        <div className="shrink-0 p-3.5 sm:p-5 border-b border-slate-800 flex items-start sm:items-center justify-between gap-2">
          <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="p-2 sm:p-2.5 bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border border-cyan-400/40 rounded-2xl shrink-0" aria-hidden="true">
              <Brain className="w-5 h-5 sm:w-6 sm:h-6 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="geoai-modal-title" className="text-sm sm:text-lg font-bold text-white tracking-wide">
                  Phân Hệ Trí Tuệ Địa Không Gian GeoAI Workbench
                </h2>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-700/60 font-semibold">
                  GeoAI RF ({metrics.totalTrees} Cây) + Bộ 3 ML v0_2
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400">
                Tab 1: RF cục bộ (Damrey 2017, suy luận điểm trực tiếp) • Tab 2: Bộ 3 ML v0_1/v0_2 (8 trận Sentinel-1 RTC 10 m + GFS thật + Platt Sigmoid)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại GeoAI Workbench"
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Tab Selector */}
        <div role="tablist" aria-label="Các phân hệ GeoAI" className="shrink-0 flex border-b border-slate-800 px-3 sm:px-6 bg-slate-950/40 gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('model')}
            className={`py-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 transition whitespace-nowrap ${
              activeTab === 'model'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>RF Cục Bộ (Damrey 2017)</span>
          </button>
          <button
            onClick={() => setActiveTab('ml_suite')}
            className={`py-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 transition whitespace-nowrap ${
              activeTab === 'ml_suite'
                ? 'border-purple-400 text-purple-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Bộ 3 ML v0_2 (8 Trận S1 &amp; Platt)</span>
          </button>
          <button
            onClick={() => setActiveTab('predict')}
            className={`py-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 transition whitespace-nowrap ${
              activeTab === 'predict'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>Suy Luận Rừng Cây ({metrics.totalTrees} Cây)</span>
          </button>
          <button
            onClick={() => setActiveTab('gee')}
            className={`py-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 transition whitespace-nowrap ${
              activeTab === 'gee'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Code2 className="w-4 h-4" />
            <span>Sinh Mã GEE (Hướng Phụ Trợ)</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">

          {/* TAB 1: METRICS, BASELINE & UNCERTAINTY */}
          {activeTab === 'model' && (
            <div className="space-y-5">
              {/* Minh bạch khoa học về mất cân bằng lớp (Class Imbalance) & Precision */}
              <div className="p-3.5 rounded-2xl bg-amber-950/35 border border-amber-500/35 text-xs text-amber-100/95 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">
                  <strong>Minh bạch kiểm định độc lập không gian (Class Imbalance):</strong> Do diện tích ngập thực tế chỉ chiếm tỉ lệ rất nhỏ (~0,7% trên 61.037 ô kiểm thử phía Nam), mô hình đạt khả năng xếp hạng rất cao (<strong>ROC-AUC = {metrics.aucRoc.toFixed(3)}</strong>) nhưng độ chính xác điểm dương tính còn khiêm tốn (<strong>Precision = {metrics.precision}%</strong>, <strong>F1 = {metrics.f1Score.toFixed(3)}</strong>, tỷ lệ dương tính giả cao). Kết quả suy luận chỉ dùng tham khảo định hướng khoanh vùng, cần đối chứng với lớp thủy lực HAND và bản tin KTTV chính thức.
                </p>
              </div>
              {/* KPI Cards on Independent Test Set */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 bg-slate-800/60 border border-slate-700/80 rounded-2xl">
                  <span className="text-[11px] text-slate-400 block mb-1">F1-Score (Test Độc Lập)</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl sm:text-2xl font-bold font-mono text-purple-300">{metrics.f1Score.toFixed(3)}</span>
                    <span className="text-[10px] text-emerald-400 font-semibold">Ngưỡng {metrics.decisionThreshold}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-1">{formatCi('f1')}</span>
                </div>

                <div className="p-3.5 bg-slate-800/60 border border-slate-700/80 rounded-2xl">
                  <span className="text-[11px] text-slate-400 block mb-1">Precision / Recall (Test)</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-lg sm:text-xl font-bold font-mono text-cyan-300">
                      {metrics.precision}% / {metrics.recall}%
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-1">
                    P {formatCi('precision', true)}
                  </span>
                </div>

                <div className="p-3.5 bg-slate-800/60 border border-slate-700/80 rounded-2xl">
                  <span className="text-[11px] text-slate-400 block mb-1">ROC-AUC / PR-AUC</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-lg sm:text-xl font-bold font-mono text-amber-300">
                      {metrics.aucRoc.toFixed(3)} / {metrics.prAuc.toFixed(3)}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-1">{formatCi('roc_auc')}</span>
                </div>

                <div className="p-3.5 bg-slate-800/60 border border-slate-700/80 rounded-2xl">
                  <span className="text-[11px] text-slate-400 block mb-1">Phân Chia Không Gian</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-lg sm:text-xl font-bold font-mono text-emerald-300">
                      {(metrics.testSamples || 0).toLocaleString()}
                    </span>
                    <span className="text-[10px] text-slate-400">ô Test</span>
                  </div>
                  <span className="text-[10px] text-slate-400 block mt-1">
                    Train {metrics.trainingSamples.toLocaleString()} | Val {metrics.validationSamples.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Baseline vs Random Forest Comparison */}
              {baseline && (
                <div className="p-4 bg-slate-800/40 border border-slate-700/60 rounded-2xl space-y-3">
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <Trees className="w-4 h-4 text-cyan-400" />
                    <span>So Sánh Với Mô Hình Tham Chiếu (Baseline vs Random Forest)</span>
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px] text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-900/80 text-slate-400">
                          <th className="p-2 border border-slate-700">Mô hình</th>
                          <th className="p-2 border border-slate-700">Val F1</th>
                          <th className="p-2 border border-slate-700">Test Precision</th>
                          <th className="p-2 border border-slate-700">Test Recall</th>
                          <th className="p-2 border border-slate-700">Test F1 [95% CI]</th>
                          <th className="p-2 border border-slate-700">Test PR-AUC</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="text-slate-400">
                          <td className="p-2 border border-slate-700">Luật đơn biến Cao độ (-elevation)</td>
                          <td className="p-2 border border-slate-700 font-mono">—</td>
                          <td className="p-2 border border-slate-700 font-mono">11,88% (≤4m)</td>
                          <td className="p-2 border border-slate-700 font-mono">65,31% (≤4m)</td>
                          <td className="p-2 border border-slate-700 font-mono">0.2010 (≤4m)</td>
                          <td className="p-2 border border-slate-700 font-mono">0.0972</td>
                        </tr>
                        <tr className="text-slate-400">
                          <td className="p-2 border border-slate-700">Luật đơn biến HAND ước lượng (-hand)</td>
                          <td className="p-2 border border-slate-700 font-mono">—</td>
                          <td className="p-2 border border-slate-700 font-mono">2,78% (≤1m)</td>
                          <td className="p-2 border border-slate-700 font-mono">48,33% (≤1m)</td>
                          <td className="p-2 border border-slate-700 font-mono">0.0530 (≤1m)</td>
                          <td className="p-2 border border-slate-700 font-mono">0.0285</td>
                        </tr>
                        <tr className="text-slate-300">
                          <td className="p-2 border border-slate-700 font-semibold">{baseline.modelName}</td>
                          <td className="p-2 border border-slate-700 font-mono">{baseline.validation.f1.toFixed(4)}</td>
                          <td className="p-2 border border-slate-700 font-mono">{(baseline.test.precision * 100).toFixed(2)}%</td>
                          <td className="p-2 border border-slate-700 font-mono">{(baseline.test.recall * 100).toFixed(2)}%</td>
                          <td className="p-2 border border-slate-700 font-mono">
                            {baseline.test.f1.toFixed(4)} [{baseline.uncertainty95CI?.f1?.ci95_low.toFixed(3)}–{baseline.uncertainty95CI?.f1?.ci95_high.toFixed(3)}]
                          </td>
                          <td className="p-2 border border-slate-700 font-mono">{baseline.test.pr_auc.toFixed(4)}</td>
                        </tr>
                        <tr className="bg-cyan-950/20 text-cyan-200 font-semibold">
                          <td className="p-2 border border-slate-700">Random Forest ({metrics.totalTrees} cây)</td>
                          <td className="p-2 border border-slate-700 font-mono">{metrics.validationMetrics?.f1.toFixed(4) ?? '—'}</td>
                          <td className="p-2 border border-slate-700 font-mono">{metrics.precision}%</td>
                          <td className="p-2 border border-slate-700 font-mono">{metrics.recall}%</td>
                          <td className="p-2 border border-slate-700 font-mono">
                            {metrics.f1Score.toFixed(4)} [{ci?.f1?.ci95_low.toFixed(3)}–{ci?.f1?.ci95_high.toFixed(3)}]
                          </td>
                          <td className="p-2 border border-slate-700 font-mono">{metrics.prAuc.toFixed(4)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Confusion Matrix */}
              <div className="p-4 bg-slate-800/40 border border-slate-700/60 rounded-2xl space-y-3">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-cyan-400" />
                  <span>Ma Trận Nhầm Lẫn Trên Tập Test Độc Lập (Phía Nam • {(metrics.testSamples || 0).toLocaleString()} Ô Lưới)</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-center border-collapse">
                      <thead>
                        <tr>
                          <th className="p-2 border border-slate-700 bg-slate-900/80 text-slate-400">Thực tế \ Dự báo</th>
                          <th className="p-2 border border-slate-700 bg-emerald-950/40 text-emerald-300">Dự báo NGẬP</th>
                          <th className="p-2 border border-slate-700 bg-slate-950 text-slate-300">Dự báo KHÔNG NGẬP</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="p-2 border border-slate-700 bg-emerald-950/40 text-emerald-300 font-semibold">Thực tế NGẬP (SAR)</td>
                          <td className="p-3 border border-slate-700 bg-emerald-900/30 text-emerald-400 font-mono font-bold text-base">
                            TP = {cm.truePositive.toLocaleString()}
                            <span className="text-[10px] block font-normal text-slate-400">Phát hiện đúng</span>
                          </td>
                          <td className="p-3 border border-slate-700 bg-rose-950/30 text-rose-400 font-mono font-bold text-base">
                            FN = {cm.falseNegative.toLocaleString()}
                            <span className="text-[10px] block font-normal text-slate-400">Bỏ sót ngập</span>
                          </td>
                        </tr>
                        <tr>
                          <td className="p-2 border border-slate-700 bg-slate-950 text-slate-300 font-semibold">Ngoài đa giác SAR</td>
                          <td className="p-3 border border-slate-700 bg-amber-950/30 text-amber-400 font-mono font-bold text-base">
                            FP = {cm.falsePositive.toLocaleString()}
                            <span className="text-[10px] block font-normal text-slate-400">Cảnh báo dương giả</span>
                          </td>
                          <td className="p-3 border border-slate-700 bg-slate-900/60 text-cyan-300 font-mono font-bold text-base">
                            TN = {cm.trueNegative.toLocaleString()}
                            <span className="text-[10px] block font-normal text-slate-400">Đúng không ngập</span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="p-3.5 bg-slate-900/80 rounded-xl border border-slate-800 text-xs space-y-2 text-slate-300">
                    <span className="font-semibold text-cyan-300 block">Diễn Giải Trung Thực &amp; Giới Hạn Kiểm Định:</span>
                    <p className="text-[11px] leading-relaxed text-slate-400">
                      Tập Test độc lập tại lưu vực Sông Cái Phan Rang (0,68% ô dương tính) hoàn toàn tách biệt về không gian so với tập Train (Sông Cái Nha Trang) và Val (Sông Dinh Ninh Hòa). Do nhãn gốc lưu trong GeoJSON là 4 đa giác vùng trọng điểm (chưa phủ mặt nạ pixel toàn vùng ven biển Ninh Thuận), tỷ lệ Precision đạt {metrics.precision}% và Recall đạt {metrics.recall}%, vượt mô hình tham chiếu Logistic Regression (F1 {metrics.f1Score.toFixed(3)} so với {baseline?.test.f1.toFixed(3) ?? '—'}).
                    </p>
                  </div>
                </div>
              </div>

              {/* Feature Importance */}
              <div className="p-4 bg-slate-800/40 border border-slate-700/60 rounded-2xl space-y-3">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-cyan-400" />
                  <span>Tầm Quan Trọng Đặc Trưng Trong Rừng Cây (Gini Importance)</span>
                </h4>

                <div className="space-y-3 pt-1">
                  {metrics.featureWeights.map((feat) => (
                    <div key={feat.feature} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-slate-200">{feat.feature}</span>
                        <span className="font-mono font-bold text-cyan-300">{feat.weight}%</span>
                      </div>
                      <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(4, feat.weight)}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-400">
                        <span>{feat.description}</span>
                        <span className="font-mono text-slate-500">{feat.source}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Reproducibility Metadata: Hyperparameters, Versions & Audit */}
              <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl text-xs space-y-2 text-slate-300 leading-relaxed">
                <div className="flex items-center gap-2 text-cyan-300 font-semibold">
                  <Sparkles className="w-4 h-4" />
                  <span>Hồ Sơ Tái Lập Thực Nghiệm (Hyperparameters, Versions &amp; Audit)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono text-slate-400">
                  <div>• Split: {meta.spatial_split || 'Central (Train) / North (Val) / South (Test)'}</div>
                  <div>• Missing Audit: 0 missing / 134.267 ô lưới đất liền</div>
                  <div>
                    • RF Params: trees={meta.hyperparameters?.n_estimators}, depth={meta.hyperparameters?.max_depth}, min_leaf={meta.hyperparameters?.min_samples_leaf}, max_feat={meta.hyperparameters?.max_features}
                  </div>
                  <div>
                    • Versions: Python {meta.versions?.python}, sklearn {meta.versions?.scikit_learn}, numpy {meta.versions?.numpy}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: INTERACTIVE RANDOM FOREST PREDICTOR */}
          {activeTab === 'predict' && (
            <div className="space-y-5">
              <div>
                <label className="text-xs text-slate-400 font-medium block mb-2">
                  Chọn Vị Trí Khảo Sát Tại Lưu Vực Khánh Hòa - Ninh Thuận:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_LOCATIONS.map((loc) => (
                    <button
                      key={loc.name}
                      onClick={() => handlePredict(loc.lon, loc.lat, rainMultiplier)}
                      className={`py-1.5 px-2.5 rounded-xl text-xs border transition flex items-center gap-1.5 ${
                        selectedCoord.lon === loc.lon && selectedCoord.lat === loc.lat
                          ? 'bg-cyan-600 border-cyan-400 text-white font-semibold'
                          : 'bg-slate-800/80 border-slate-700/80 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <MapPin className="w-3 h-3 text-cyan-400" />
                      <span>{loc.name}</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-900/80 text-cyan-300 font-mono">
                        {loc.tag}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Coordinates & Context Rain Slider */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-slate-800/50 border border-slate-700/60 rounded-2xl">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Kinh độ (Longitude °E):</label>
                  <input
                    type="number"
                    step="0.001"
                    value={selectedCoord.lon}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setSelectedCoord((prev) => ({ ...prev, lon: val }));
                      handlePredict(val, selectedCoord.lat, rainMultiplier);
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-cyan-300 font-mono focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Vĩ độ (Latitude °N):</label>
                  <input
                    type="number"
                    step="0.001"
                    value={selectedCoord.lat}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setSelectedCoord((prev) => ({ ...prev, lat: val }));
                      handlePredict(selectedCoord.lon, val, rainMultiplier);
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-cyan-300 font-mono focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    Hệ số Mưa Ngữ Cảnh (Cảnh báo sạt lở): <span className="text-cyan-300 font-bold font-mono">x{rainMultiplier}</span>
                  </label>
                  <input
                    type="range"
                    min="0.5"
                    max="2.5"
                    step="0.1"
                    value={rainMultiplier}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setRainMultiplier(val);
                      handlePredict(selectedCoord.lon, selectedCoord.lat, val);
                    }}
                    className="w-full accent-cyan-400 cursor-pointer h-2 bg-slate-900 rounded-lg mt-2"
                  />
                </div>
              </div>

              {/* Prediction Result */}
              {prediction && (
                <div className="p-4 bg-slate-950/90 border border-cyan-500/40 rounded-2xl space-y-4 shadow-xl">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                    <div className="flex items-center gap-2">
                      <div className={`p-2 rounded-xl border ${
                        prediction.risk_level === 'very_high'
                          ? 'bg-red-500/20 border-red-500/60 text-red-400'
                          : prediction.risk_level === 'high'
                            ? 'bg-amber-500/20 border-amber-500/60 text-amber-400'
                            : 'bg-emerald-500/20 border-emerald-500/60 text-emerald-400'
                      }`}>
                        <ShieldAlert className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-bold text-white">
                            Mức Nguy Cơ Tương Đối RF: <span className="font-mono text-cyan-300 text-base">{prediction.flood_probability_pct}%</span>
                            <span className="text-xs font-mono text-slate-400 ml-1">± {prediction.rf_uncertainty_std_pct}%</span>
                          </h4>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            prediction.model_inundation_positive
                              ? 'bg-red-950 text-red-300 border border-red-700'
                              : prediction.risk_level === 'moderate'
                                ? 'bg-amber-950 text-amber-300 border border-amber-700'
                                : 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                          }`}>
                            {prediction.model_inundation_positive ? 'Dấu hiệu ngập (mô hình)' : 'Chưa có dấu hiệu (không đảm bảo an toàn)'} (Ngưỡng {prediction.decision_threshold_pct}%)
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {prediction.rf_trees_voting_flood}/{prediction.rf_total_trees} cây bỏ phiếu • Chỉ số nguy cơ tương đối (chưa hiệu chuẩn xác suất thực tế) • Gần nhất: {prediction.nearest_poi}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded-lg">
                        Suy luận {prediction.rf_total_trees} cây: {prediction.response_time_ms} ms
                      </span>
                      {onFlyToCoordinates && (
                        <button
                          onClick={() => {
                            onFlyToCoordinates(prediction.coordinates);
                            onClose();
                          }}
                          className="py-1 px-2.5 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/60 border border-cyan-500/50 text-[11px] font-semibold text-cyan-300 flex items-center gap-1 transition"
                        >
                          <Compass className="w-3.5 h-3.5" />
                          <span>Bay 3D đến vị trí</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 4 Features used by RF + Contextual Rain */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs font-mono">
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-sans">Cao độ FABDEM</span>
                      <span className="font-bold text-cyan-300">{prediction.elevation_m} m</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-sans">Độ dốc Horn 3x3</span>
                      <span className="font-bold text-amber-300">{prediction.slope_degrees}°</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-sans">Cự ly sông (≥3)</span>
                      <span className="font-bold text-emerald-300">{prediction.river_distance_m} m</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-sans">HAND tương đối</span>
                      <span className="font-bold text-indigo-300">{prediction.hand_relative_m} m</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-sans">Mưa IDW ngữ cảnh</span>
                      <span className="font-bold text-purple-300">{prediction.rainfall_chirps_24h_mm} mm</span>
                    </div>
                  </div>

                  {/* Sample Tree #1 Path */}
                  <div className="p-3.5 bg-slate-900/90 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs text-cyan-300 font-semibold">
                      <GitCommit className="w-3.5 h-3.5" />
                      <span>Minh Họa Đường Rẽ Nhánh Cây Mẫu #1 / {prediction.rf_total_trees} Cây Trong Rừng:</span>
                    </div>
                    <div className="space-y-1.5 pt-1">
                      {rfEval.sampleTreePath.map((step, sIdx) => (
                        <div key={sIdx} className="flex items-center gap-2 text-[11px] font-mono text-slate-300 flex-wrap">
                          <span className="text-slate-500 font-bold">Node {sIdx + 1}:</span>
                          <span className="text-cyan-400 font-semibold">{step.featureName}</span>
                          <span className="text-slate-400">({step.actualValue})</span>
                          <span className="text-amber-400 font-bold">{step.comparison}</span>
                          <span className="text-slate-300">{step.threshold}</span>
                          <span className="text-slate-500">➜</span>
                          <span className="px-1.5 py-0.2 rounded bg-slate-800 text-emerald-400 text-[10px]">
                            Nhánh {step.branchTaken === 'left' ? 'Trái (≤)' : 'Phải (>)'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 text-xs text-slate-300 leading-relaxed">
                    <div className="flex items-center gap-1.5 text-cyan-300 font-semibold mb-1">
                      <Info className="w-3.5 h-3.5" />
                      <span>Diễn Giải Suy Luận Random Forest (Không Pha Trộn Trọng Số Hiệu Chuẩn POI):</span>
                    </div>
                    <p>{prediction.expert_assessment}</p>
                  </div>

                  {prediction.landslide_risk_alert && (
                    <div className="p-3 bg-amber-950/60 border border-amber-600/60 rounded-xl text-xs text-amber-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold block">CẢNH BÁO PHỤ SẠT LỞ TALUY (QUY TẮC ĐỒI DỐC &amp; MƯA NGỮ CẢNH):</span>
                        <span>Cao độ &gt; 350m, độ dốc &gt; 8° và mưa ngữ cảnh 24h &gt; 140mm có nguy cơ gây sạt lở mái dốc. (Lưu ý: đây là quy tắc cảnh báo phụ tách biệt với mô hình Random Forest ngập).</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: GEE SCRIPT GENERATOR */}
          {activeTab === 'gee' && (
            <div className="space-y-4">
              <div className="p-3.5 bg-amber-950/40 border border-amber-600/40 rounded-2xl text-xs text-amber-200 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">Phân Tách Phạm Vi Khoa Học:</span>
                  <span>
                    Công cụ sinh mã Google Earth Engine dưới đây là một hướng xử lý viễn thám đám mây phụ trợ (tách riêng),{' '}
                    <strong>không phải bằng chứng đã huấn luyện hay kiểm định</strong> cho mô hình GeoAI cục bộ. Quá trình huấn luyện và kiểm định độc lập mô hình Random Forest được thực hiện và lưu vết đầy đủ trong{' '}
                    <code className="text-amber-100">scripts/train_geoai_model.py</code> và <code className="text-amber-100">data/ml/</code>.
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 bg-slate-800/40 border border-slate-700/60 rounded-2xl text-xs">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Từ ngày (Start Date):</label>
                  <input
                    type="date"
                    value={geeOptions.startDate}
                    onChange={(e) => setGeeOptions({ ...geeOptions, startDate: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-slate-200 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Đến ngày (End Date):</label>
                  <input
                    type="date"
                    value={geeOptions.endDate}
                    onChange={(e) => setGeeOptions({ ...geeOptions, endDate: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-slate-200 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Số cây smileRandomForest:</label>
                  <input
                    type="number"
                    value={geeOptions.numberOfTrees}
                    onChange={(e) => setGeeOptions({ ...geeOptions, numberOfTrees: parseInt(e.target.value) || 500 })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-slate-200 focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Ngưỡng SAR dB:</label>
                  <input
                    type="number"
                    step="0.5"
                    value={geeOptions.sarThresholdDb}
                    onChange={(e) => setGeeOptions({ ...geeOptions, sarThresholdDb: parseFloat(e.target.value) || -16.5 })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-slate-200 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 font-mono text-[11px] leading-relaxed">
                <div className="flex items-center justify-between px-4 py-2 bg-slate-900/90 border-b border-slate-800">
                  <span className="text-slate-400 text-xs font-sans font-semibold flex items-center gap-1.5">
                    <Code2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Google Earth Engine JavaScript Script ({geeOptions.numberOfTrees} Trees)</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopyGEE}
                      className="py-1 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-sans font-semibold flex items-center gap-1.5 transition"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Đã sao chép!' : 'Sao chép mã'}</span>
                    </button>
                    <button
                      onClick={handleDownloadGEE}
                      className="py-1 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-sans font-semibold flex items-center gap-1.5 transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Tải file .js</span>
                    </button>
                  </div>
                </div>

                <div className="p-4 max-h-72 overflow-y-auto text-cyan-100/90 whitespace-pre">
                  {GEEScriptGenerator.generateScript(geeOptions)}
                </div>
              </div>

              <div className="p-3 bg-slate-900/70 border border-slate-800 rounded-xl text-xs text-slate-300 flex items-center justify-between">
                <span>Dán đoạn mã trên vào Google Earth Engine Code Editor để chạy thử nghiệm tách riêng trên nền tảng GEE.</span>
                <a
                  href="https://code.earthengine.google.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg text-cyan-300 font-semibold flex items-center gap-1 shrink-0 ml-3 transition"
                >
                  <span>Mở GEE Code Editor</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}

          {/* TAB MỚI (GIAI ĐOẠN 3): BỘ 3 MÔ HÌNH ML-1, ML-2 (SHAP), ML-3 (ISOTONIC & REPLAY) */}
          {activeTab === 'ml_suite' && (
            <div className="space-y-5 text-xs">
              {!mlSuite ? (
                <div className="text-slate-400 py-8 text-center">Đang nạp kết quả kiểm chứng Bộ 3 mô hình ML-1, ML-2, ML-3...</div>
              ) : (
                <>
                  {/* ML-1: Hiệu chỉnh mưa LightGBM Quantile */}
                  <div className="p-4 rounded-2xl bg-slate-950/75 border border-cyan-800/50 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-cyan-300 uppercase">ML-1: Hiệu chỉnh dự báo mưa (LightGBM Quantile α=0.5 / 0.9)</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold">
                        {mlSuite.ml1_rain_calibration.honest_decision}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300">{mlSuite.ml1_rain_calibration.honest_decision_vi}</p>
                    <div className="overflow-x-auto rounded-xl border border-slate-800">
                      <table className="w-full text-[11px] text-left">
                        <thead className="bg-slate-900 text-slate-400 text-[10px] uppercase">
                          <tr>
                            <th className="px-3 py-2">Mô hình (Test 2025–2026: {mlSuite.ml1_rain_calibration.test_samples} ngày)</th>
                            <th className="px-2.5 py-2 font-mono">MAE (mm)</th>
                            <th className="px-2.5 py-2 font-mono">Bias (mm)</th>
                            <th className="px-2.5 py-2 font-mono">POD &gt;50mm</th>
                            <th className="px-2.5 py-2 font-mono">FAR &gt;50mm</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/80">
                          {mlSuite.ml1_rain_calibration.results.map((r: any) => (
                            <tr key={r.model} className="hover:bg-slate-900/50">
                              <td className="px-3 py-1.5 font-medium text-slate-200">{r.model}</td>
                              <td className="px-2.5 py-1.5 font-mono text-cyan-300">{r.mae_mm}</td>
                              <td className="px-2.5 py-1.5 font-mono text-slate-300">{r.bias_mm}</td>
                              <td className="px-2.5 py-1.5 font-mono text-emerald-300">{r.heavy_50mm.pod}</td>
                              <td className="px-2.5 py-1.5 font-mono text-amber-300">{r.heavy_50mm.far}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* ML-2: So sánh 4 phương pháp & Exact TreeSHAP */}
                  <div className="p-4 rounded-2xl bg-slate-950/75 border border-purple-800/50 space-y-3">
                    <div className="font-bold text-purple-300 uppercase">
                      ML-2: Nguy cơ ngập không gian — 4 Phương pháp (Spatial Block CV + lọc JRC) &amp; Exact TreeSHAP
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <div className="overflow-x-auto rounded-xl border border-slate-800">
                        <table className="w-full text-[11px] text-left">
                          <thead className="bg-slate-900 text-slate-400 text-[10px] uppercase">
                            <tr>
                              <th className="px-2.5 py-2">Phương pháp</th>
                              <th className="px-2 py-2 font-mono">F1</th>
                              <th className="px-2 py-2 font-mono">IoU</th>
                              <th className="px-2 py-2 font-mono">ROC-AUC</th>
                              <th className="px-2 py-2 font-mono">PR-AUC</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/80">
                            {mlSuite.ml2_spatial_susceptibility.comparison_all_land.map((c: any) => (
                              <tr key={c.method} className="hover:bg-slate-900/50">
                                <td className="px-2.5 py-1.5 text-slate-200 font-medium">{c.method}</td>
                                <td className="px-2 py-1.5 font-mono text-cyan-300">{c.f1}</td>
                                <td className="px-2 py-1.5 font-mono text-emerald-300">{c.iou}</td>
                                <td className="px-2 py-1.5 font-mono text-white">{c.roc_auc}</td>
                                <td className="px-2 py-1.5 font-mono text-purple-300">{c.pr_auc}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
                        <div className="text-[10px] font-bold text-purple-300 uppercase">Xếp hạng Exact TreeSHAP (Yếu tố gây ngập)</div>
                        {mlSuite.ml2_spatial_susceptibility.exact_treeshap_ranking.slice(0, 6).map((s: any) => (
                          <div key={s.feature} className="space-y-0.5">
                            <div className="flex justify-between text-[10px]">
                              <span className="text-slate-300">{s.label_vi}</span>
                              <span className="font-mono text-purple-300 font-bold">{s.share_pct}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                              <div className="h-full bg-purple-500 rounded-full" style={{ width: `${Math.min(100, s.share_pct * 1.5)}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* ML-3: Cảnh báo 24/48/72h + Isotonic + LOEO + Replay 2021–2025 */}
                  <div className="p-4 rounded-2xl bg-slate-950/75 border border-emerald-800/50 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-emerald-300 uppercase">
                        ML-3: Cảnh báo lũ 24/48/72h (LightGBM + Platt Sigmoid / Isotonic) • LOEO {mlSuite.ml3_temporal_warning.loeo_strong_events.detected_events}/{mlSuite.ml3_temporal_warning.loeo_strong_events.total_events} trận (Báo trước TB {mlSuite.ml3_temporal_warning.loeo_strong_events.average_lead_time_hours}h)
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-slate-800">
                      <table className="w-full text-[11px] text-left">
                        <thead className="bg-slate-900 text-slate-400 text-[10px] uppercase">
                          <tr>
                            <th className="px-2.5 py-2">So sánh Baseline (2024–2026, 72h)</th>
                            <th className="px-2 py-2 font-mono">POD (Yếu)</th>
                            <th className="px-2 py-2 font-mono">FAR (Yếu)</th>
                            <th className="px-2 py-2 font-mono">CSI (Yếu)</th>
                            <th className="px-2 py-2 font-mono">POD (Mạnh)</th>
                            <th className="px-2 py-2 font-mono">Brier</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/80">
                          {mlSuite.ml3_temporal_warning.baseline_comparison_72h.map((b: any) => (
                            <tr key={b.model} className="hover:bg-slate-900/50">
                              <td className="px-2.5 py-1.5 text-slate-200 font-medium">{b.model}</td>
                              <td className="px-2 py-1.5 font-mono text-emerald-300">{b.weak_2024_2026.pod}</td>
                              <td className="px-2 py-1.5 font-mono text-amber-300">{b.weak_2024_2026.far}</td>
                              <td className="px-2 py-1.5 font-mono text-cyan-300">{b.weak_2024_2026.csi}</td>
                              <td className="px-2 py-1.5 font-mono text-rose-300">{b.strong_2024_2026.pod}</td>
                              <td className="px-2 py-1.5 font-mono text-slate-300">{b.brier_weak ?? '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Kịch bản Phát lại (Historical Replay từ dự báo cũ thật 2021+) */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-sky-300">Kịch bản Phát lại (Replay) bằng Dự báo cũ Open-Meteo thật (2021+):</span>
                        <div className="flex gap-1.5">
                          {(mlSuite.ml3_temporal_warning.historical_replays_2021_plus || []).map((rp: any) => (
                            <button
                              key={rp.event_id}
                              onClick={() => setSelectedReplayId(rp.event_id)}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition ${
                                selectedReplayId === rp.event_id
                                  ? 'bg-sky-600 border-sky-400 text-white'
                                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-sky-500/60'
                              }`}
                            >
                              {rp.event_id}
                            </button>
                          ))}
                        </div>
                      </div>
                      {(() => {
                        const rp =
                          (mlSuite.ml3_temporal_warning.historical_replays_2021_plus || []).find((x: any) => x.event_id === selectedReplayId) ||
                          mlSuite.ml3_temporal_warning.historical_replays_2021_plus?.[0];
                        if (!rp) return null;
                        return (
                          <div className="overflow-x-auto rounded-xl border border-slate-800">
                            <table className="w-full text-[11px] text-left">
                              <thead className="bg-slate-900 text-slate-400 text-[10px] uppercase">
                                <tr>
                                  <th className="px-2.5 py-1.5">Ngày</th>
                                  <th className="px-2 py-1.5 font-mono">Trước đỉnh</th>
                                  <th className="px-2 py-1.5 font-mono">Mưa DB 24h</th>
                                  <th className="px-2 py-1.5 font-mono">Q / Q_RP5</th>
                                  <th className="px-2 py-1.5 font-mono">Xác suất ML-3</th>
                                  <th className="px-2.5 py-1.5">Mức cảnh báo</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800/80">
                                {rp.timeline.map((row: any) => (
                                  <tr key={row.date} className="hover:bg-slate-900/50">
                                    <td className="px-2.5 py-1.5 font-mono text-slate-200">{row.date}</td>
                                    <td className="px-2 py-1.5 font-mono text-slate-400">{row.hours_before_peak > 0 ? `-${row.hours_before_peak}h` : row.hours_before_peak === 0 ? 'ĐỈNH' : `+${Math.abs(row.hours_before_peak)}h`}</td>
                                    <td className="px-2 py-1.5 font-mono text-sky-300">{row.forecast_rain_24h_mm} mm</td>
                                    <td className="px-2 py-1.5 font-mono text-cyan-300">{row.q_glofas_ratio_rp5}×</td>
                                    <td className="px-2 py-1.5 font-mono font-bold text-white">{row.flood_prob_pct}%</td>
                                    <td className="px-2.5 py-1.5">
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                          row.warning_level === 3
                                            ? 'bg-rose-600/30 text-rose-300 border border-rose-500/50'
                                            : row.warning_level === 2
                                              ? 'bg-orange-600/30 text-orange-300 border border-orange-500/50'
                                              : row.warning_level === 1
                                                ? 'bg-yellow-600/25 text-yellow-300 border border-yellow-500/40'
                                                : 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                                        }`}
                                      >
                                        {row.warning_label}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-3 sm:p-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
            <span>Đã nạp thực tế Random Forest ({metrics.totalTrees} cây) • Kiểm định phân tách không gian</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="py-1.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold transition"
          >
            Đóng
          </button>
        </div>

    </ModalDialog>
  );
};
