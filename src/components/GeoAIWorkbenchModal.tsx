/**
 * src/components/GeoAIWorkbenchModal.tsx
 * Phân Hệ Trí Tuệ Địa Không Gian GeoAI Workbench FVM 3D
 * Hiển thị Ma Trận Đánh Giá Thực Nghiệm, Cây Quyết Định & Sinh Mã GEE
 */

import React, { useState } from 'react';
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
} from 'lucide-react';
import { GeoAIUnifiedService, GeoAIPredictionResult } from '../models/geoai/geoaiUnifiedService';
import { DecisionTreeEvaluator } from '../models/geoai/decisionTreeEvaluator';
import { GEEScriptGenerator, GEEScriptOptions } from '../models/geoai/geeScriptGenerator';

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
  const [activeTab, setActiveTab] = useState<'model' | 'predict' | 'gee'>('model');
  const [selectedCoord, setSelectedCoord] = useState<{ lon: number; lat: number }>({ lon: 109.155, lat: 12.285 }); // Vĩnh Phương
  const [rainMultiplier, setRainMultiplier] = useState<number>(1.2);
  const [prediction, setPrediction] = useState<GeoAIPredictionResult | null>(() => {
    return GeoAIUnifiedService.getInstance().predictCoordinates(109.155, 12.285, 1.2);
  });
  const [copied, setCopied] = useState(false);

  // Cấu hình GEE Script Options
  const [geeOptions, setGeeOptions] = useState<GEEScriptOptions>(GEEScriptGenerator.DEFAULT_OPTIONS);

  if (!isOpen) return null;

  const geoaiService = GeoAIUnifiedService.getInstance();
  const metrics = geoaiService.getModelMetrics();
  const cm = geoaiService.getConfusionMatrix();

  const handlePredict = (lon: number, lat: number, mult: number) => {
    setSelectedCoord({ lon, lat });
    const res = geoaiService.predictCoordinates(lon, lat, mult);
    setPrediction(res);
  };

  const treeEval = DecisionTreeEvaluator.getInstance().evaluate([
    prediction ? prediction.elevation_m : 5,
    prediction ? prediction.slope_degrees : 1,
    prediction ? prediction.river_distance_m : 200,
    prediction ? prediction.rainfall_chirps_24h_mm : 300,
  ]);

  const handleCopyGEE = () => {
    const script = GEEScriptGenerator.generateScript(geeOptions);
    navigator.clipboard.writeText(script);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
    { name: 'Phường Phan Rang - Cầu Đạo Long', lon: 108.995, lat: 11.565, tag: 'Trọng yếu' },
    { name: 'Xã Thuận Nam (Khu vực Phước Nam cũ / Sông Lu)', lon: 108.925, lat: 11.455, tag: 'Trũng lũ' },
    { name: 'Khối núi Hòn Bà (Đỉnh 1.578m)', lon: 108.950, lat: 12.120, tag: 'Núi dốc' },
    { name: 'Đèo Ngoạn Mục / Sông Pha (Xã Lâm Sơn)', lon: 108.640, lat: 11.830, tag: 'Đèo cao' },
    { name: 'VQG Phước Bình (Xã Bác Ái Tây)', lon: 108.662, lat: 12.091, tag: 'Rừng cao' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-slate-900/95 border border-cyan-500/40 rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl text-slate-100 overflow-hidden">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border border-cyan-400/40 rounded-2xl">
              <Brain className="w-6 h-6 text-cyan-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-wide">
                  Phân Hệ Trí Tuệ Địa Không Gian GeoAI Workbench
                </h2>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-700/60 font-semibold">
                  Scikit-Learn ML
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Decision Tree &amp; Random Forest • Đối chứng thực nghiệm Sentinel-1 SAR bão Damrey 2017
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-slate-800 px-4 sm:px-6 bg-slate-950/40 gap-2">
          <button
            onClick={() => setActiveTab('model')}
            className={`py-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 transition ${
              activeTab === 'model'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Mô Hình &amp; Ma Trận Đánh Giá</span>
          </button>
          <button
            onClick={() => setActiveTab('predict')}
            className={`py-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 transition ${
              activeTab === 'predict'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>Dự Báo &amp; Cây Phân Nhánh</span>
          </button>
          <button
            onClick={() => setActiveTab('gee')}
            className={`py-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 transition ${
              activeTab === 'gee'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Code2 className="w-4 h-4" />
            <span>Sinh Mã Script GEE (Code Editor)</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
          
          {/* TAB 1: METRICS & MODEL ARCHITECTURE */}
          {activeTab === 'model' && (
            <div className="space-y-5">
              {/* Card Metrics Key Performance Indicators */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 bg-slate-800/60 border border-slate-700/80 rounded-2xl">
                  <span className="text-[11px] text-slate-400 block mb-1">Độ chính xác (Accuracy)</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl sm:text-2xl font-bold font-mono text-cyan-300">{metrics.overallAccuracy}%</span>
                    <span className="text-[10px] text-emerald-400 font-semibold">▲ Đạt chuẩn</span>
                  </div>
                  <span className="text-[10px] text-slate-500 block mt-1">Kiểm thử độc lập 400 mẫu</span>
                </div>

                <div className="p-3.5 bg-slate-800/60 border border-slate-700/80 rounded-2xl">
                  <span className="text-[11px] text-slate-400 block mb-1">Diện tích AUC-ROC</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl sm:text-2xl font-bold font-mono text-amber-300">{metrics.aucRoc}</span>
                    <span className="text-[10px] text-emerald-400 font-semibold">Tối ưu</span>
                  </div>
                  <span className="text-[10px] text-slate-500 block mt-1">Đường cong ROC lý tưởng</span>
                </div>

                <div className="p-3.5 bg-slate-800/60 border border-slate-700/80 rounded-2xl">
                  <span className="text-[11px] text-slate-400 block mb-1">Điểm F1-Score</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl sm:text-2xl font-bold font-mono text-purple-300">{metrics.f1Score}</span>
                    <span className="text-[10px] text-purple-400 font-semibold">Cân bằng</span>
                  </div>
                  <span className="text-[10px] text-slate-500 block mt-1">Precision {metrics.precision}% / Recall {metrics.recall}%</span>
                </div>

                <div className="p-3.5 bg-slate-800/60 border border-slate-700/80 rounded-2xl">
                  <span className="text-[11px] text-slate-400 block mb-1">Quy mô Mẫu Huấn Luyện</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-300">{metrics.trainingSamples}</span>
                    <span className="text-[10px] text-slate-400 font-normal">mẫu</span>
                  </div>
                  <span className="text-[10px] text-slate-500 block mt-1">20% Test ({metrics.validationSamples} mẫu)</span>
                </div>
              </div>

              {/* Ma Trận Nhầm Lẫn Thực Nghiệm (Confusion Matrix) */}
              <div className="p-4 bg-slate-800/40 border border-slate-700/60 rounded-2xl space-y-3">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-cyan-400" />
                  <span>Ma Trận Nhầm Lẫn Thực Nghiệm (Confusion Matrix - 400 Mẫu Test Độc Lập)</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-center border-collapse">
                      <thead>
                        <tr>
                          <th className="p-2 border border-slate-700 bg-slate-900/80 text-slate-400">Thực tế \ Dự báo</th>
                          <th className="p-2 border border-slate-700 bg-emerald-950/40 text-emerald-300">Dự báo NGẬP</th>
                          <th className="p-2 border border-slate-700 bg-slate-950 text-slate-300">Dự báo AN TOÀN</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="p-2 border border-slate-700 bg-emerald-950/40 text-emerald-300 font-semibold">Thực tế NGẬP (SAR)</td>
                          <td className="p-3 border border-slate-700 bg-emerald-900/30 text-emerald-400 font-mono font-bold text-base">
                            TP = {cm.truePositive}
                            <span className="text-[10px] block font-normal text-slate-400">Đúng thực tế</span>
                          </td>
                          <td className="p-3 border border-slate-700 bg-rose-950/30 text-rose-400 font-mono font-bold text-base">
                            FN = {cm.falseNegative}
                            <span className="text-[10px] block font-normal text-slate-400">Bỏ sót ngập</span>
                          </td>
                        </tr>
                        <tr>
                          <td className="p-2 border border-slate-700 bg-slate-950 text-slate-300 font-semibold">Thực tế AN TOÀN</td>
                          <td className="p-3 border border-slate-700 bg-amber-950/30 text-amber-400 font-mono font-bold text-base">
                            FP = {cm.falsePositive}
                            <span className="text-[10px] block font-normal text-slate-400">Báo động nhầm</span>
                          </td>
                          <td className="p-3 border border-slate-700 bg-slate-900/60 text-cyan-300 font-mono font-bold text-base">
                            TN = {cm.trueNegative}
                            <span className="text-[10px] block font-normal text-slate-400">Đúng an toàn</span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="p-3.5 bg-slate-900/80 rounded-xl border border-slate-800 text-xs space-y-2 text-slate-300">
                    <span className="font-semibold text-cyan-300 block">Đánh Giá Khoa Học ViSEF:</span>
                    <p className="text-[11px] leading-relaxed text-slate-400">
                      Mô hình đạt tỷ lệ độ nhạy (Recall) **{metrics.recall}%** ({cm.truePositive}/{cm.truePositive + cm.falseNegative} vùng ngập thực tế được phát hiện) và độ chuẩn xác (Precision) **{metrics.precision}%**, đảm bảo hạn chế tối đa báo động nhầm và không bỏ sót các điểm ngập nguy cấp.
                    </p>
                  </div>
                </div>
              </div>

              {/* Tầm quan trọng của các đặc trưng (Feature Importance) */}
              <div className="p-4 bg-slate-800/40 border border-slate-700/60 rounded-2xl space-y-3">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-cyan-400" />
                  <span>Xếp Hạng Tầm Quan Trọng Đặc Trưng (Feature Importance - Gini Impurity)</span>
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

              {/* Thông tin mô hình huấn luyện */}
              <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl text-xs space-y-2 text-slate-300 leading-relaxed">
                <div className="flex items-center gap-2 text-cyan-300 font-semibold">
                  <Sparkles className="w-4 h-4" />
                  <span>Cơ sở Huấn Luyện Chuỗi Lũ Lịch Sử Tỉnh Khánh Hòa</span>
                </div>
                <p>
                  Mô hình GeoAI được huấn luyện thực nghiệm trên tập 2.000 điểm mẫu phân tầng phủ khắp &gt;8.500 km² tỉnh Khánh Hòa và Ninh Thuận. Dữ liệu đối chứng mặt đất trích xuất từ cặp ảnh radar khẩu độ tổng hợp **Copernicus Sentinel-1 SAR** (5/11/2017) đợt bão số 12 (Damrey), kết hợp cùng cao độ tuyệt đối NASADEM 30m và mạng sông chính RiverATLAS.
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: INTERACTIVE PREDICTOR */}
          {activeTab === 'predict' && (
            <div className="space-y-5">
              {/* Preset buttons */}
              <div>
                <label className="text-xs text-slate-400 font-medium block mb-2">
                  Chọn Điểm Hiệu Chuẩn Trọng Yếu Tại Tỉnh Khánh Hòa:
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

              {/* Tùy chỉnh tọa độ thủ công & lượng mưa giả định */}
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
                    Hệ số Mưa Giả Định: <span className="text-cyan-300 font-bold font-mono">x{rainMultiplier}</span>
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

              {/* Kết quả suy luận thời gian thực */}
              {prediction && (
                <div className="p-4 bg-slate-950/90 border border-cyan-500/40 rounded-2xl space-y-4 shadow-xl">
                  {/* Header kết quả */}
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
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-white">
                            Xác Suất Ngập Lụt: <span className="font-mono text-cyan-300 text-base">{prediction.flood_probability_pct}%</span>
                          </h4>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            prediction.risk_level === 'very_high'
                              ? 'bg-red-950 text-red-300 border border-red-700'
                              : prediction.risk_level === 'high'
                                ? 'bg-amber-950 text-amber-300 border border-amber-700'
                                : 'bg-emerald-950 text-emerald-300 border border-emerald-700'
                          }`}>
                            Rủi Ro {prediction.risk_level === 'very_high' ? 'Rất Cao' : prediction.risk_level === 'high' ? 'Cao' : prediction.risk_level === 'moderate' ? 'Trung Bình' : 'Thấp'}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {prediction.nearest_poi} ({prediction.region === 'Khanh Hoa' ? 'Tỉnh Khánh Hòa' : 'Tỉnh Ninh Thuận'})
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded-lg">
                        Suy luận: {prediction.response_time_ms} ms (&lt; 0.5ms)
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

                  {/* 4 Chỉ số không gian tức thời */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-sans">Cao độ NASADEM</span>
                      <span className="font-bold text-cyan-300">{prediction.elevation_m} m</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-sans">Độ dốc địa hình</span>
                      <span className="font-bold text-amber-300">{prediction.slope_degrees}°</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-sans">Cự ly đến sông</span>
                      <span className="font-bold text-emerald-300">{prediction.river_distance_m} m</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-sans">Mưa tích lũy 24h</span>
                      <span className="font-bold text-purple-300">{prediction.rainfall_chirps_24h_mm} mm</span>
                    </div>
                  </div>

                  {/* Cây Phân Nhánh Ra Quyết Định Thực Tế */}
                  <div className="p-3.5 bg-slate-900/90 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs text-cyan-300 font-semibold">
                      <GitCommit className="w-3.5 h-3.5" />
                      <span>Các Bước Phân Nhánh Cây Quyết Định (Decision Tree Path):</span>
                    </div>
                    <div className="space-y-1.5 pt-1">
                      {treeEval.path.map((step, sIdx) => (
                        <div key={sIdx} className="flex items-center gap-2 text-[11px] font-mono text-slate-300">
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

                  {/* Nhận định chuyên môn */}
                  <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 text-xs text-slate-300 leading-relaxed">
                    <div className="flex items-center gap-1.5 text-cyan-300 font-semibold mb-1">
                      <Info className="w-3.5 h-3.5" />
                      <span>Nhận Định Địa Không Gian:</span>
                    </div>
                    <p>{prediction.expert_assessment}</p>
                  </div>

                  {/* Cảnh báo sạt lở nếu có */}
                  {prediction.landslide_risk_alert && (
                    <div className="p-3 bg-amber-950/60 border border-amber-600/60 rounded-xl text-xs text-amber-200 flex items-start gap-2 animate-pulse">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold block">CẢNH BÁO NGUY CƠ SẠT LỞ TALUY (LANDSLIDE HAZARD):</span>
                        <span>Độ dốc sườn núi &gt; 22° và mưa tích lũy 24h &gt; 140mm có nguy cơ gây đứt gãy mái dốc, lũ quét hẻm vực.</span>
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
                  <label className="text-[10px] text-slate-400 block mb-1">Số lượng cây RF:</label>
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

              {/* Code viewer box */}
              <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 font-mono text-[11px] leading-relaxed">
                <div className="flex items-center justify-between px-4 py-2 bg-slate-900/90 border-b border-slate-800">
                  <span className="text-slate-400 text-xs font-sans font-semibold flex items-center gap-1.5">
                    <Code2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Google Earth Engine JavaScript Script (500 Trees)</span>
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

              {/* Hướng dẫn chạy trên GEE Code Editor */}
              <div className="p-3 bg-slate-900/70 border border-slate-800 rounded-xl text-xs text-slate-300 flex items-center justify-between">
                <span>Dán đoạn mã trên trực tiếp vào Google Earth Engine Code Editor để chạy tính toán trên hạ tầng đám mây Google.</span>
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

        </div>

        {/* Footer */}
        <div className="p-3 sm:p-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Mô hình GeoAI Machine Learning sẵn sàng cho toàn Tỉnh Khánh Hòa</span>
          </div>
          <button
            onClick={onClose}
            className="py-1.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold transition"
          >
            Đóng
          </button>
        </div>

      </div>
    </div>
  );
};
