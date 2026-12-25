/**
 * src/components/PhysicalScenarioModal.tsx
 * Phân Hệ Mô Phỏng Kịch Bản Ngập Vật Lý & Dải Bất Định Đa Mô Hình (Giai đoạn 1–3)
 *
 * Chuỗi vật lý minh bạch:
 *   Mưa đa mô hình Open-Meteo (ECMWF / GFS / ICON)
 *   → SCS-CN → Muskingum → Manning 1D (Q–H) → BĐ1/BĐ2/BĐ3 & RP100 + HAND 92,8 m
 *
 * Nguyên tắc trung thực khoa học:
 *   - Đánh giá 3 tiêu chí sẵn sàng dự báo (hiện 0/3 → chỉ định danh "Mô phỏng kịch bản ngập").
 *   - Cửa sổ định lượng hợp lệ chỉ từ +1h đến +6h; > +6h khóa "Không đủ độ tin cậy".
 *   - Gắn nhãn nguồn dữ liệu (DataStatusBadge) trên mọi thông số mưa / thủy văn / xả hồ.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  CloudRain,
  Compass,
  Database,
  Droplets,
  Lock,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Upload,
  Waves,
  X,
  XCircle,
} from 'lucide-react';
import {
  MultiModelRainEnsemble,
  WeatherApiLoader,
} from '../data/loaders/weatherApiLoader';
import { ModalDialog } from './ui/ModalDialog';
import {
  ALERT_TIER_META,
  MAX_ALLOWED_SKILL_HORIZON_HOURS,
  MultiModelPhysicalScenarioBundle,
  physicalFloodSimulationService,
  SUB_BASIN_SPECS,
} from '../services/physicalFloodSimulationService';
import { DataStatusBadge } from './DataStatusBadge';
import { SimulationSafetyDisclaimer } from './SimulationSafetyDisclaimer';

interface PhysicalScenarioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFlyToCoordinates?: (coords: [number, number]) => void;
}

const STATION_COORDS: Record<string, [number, number]> = {
  'KH-TV-01': [108.8167, 12.2533],
  'KH-TV-02': [109.1167, 12.4883],
  'KH-TV-03': [109.0317, 12.2133],
  'KH-TV-04': [109.1400, 12.1783],
  'KH-TV-05': [109.0874, 12.1850],
  'KH-TV-06': [109.1006, 12.6517],
  'KH-TV-07': [109.2150, 12.6950],
  'NT-TV-01': [108.9750, 11.5767],
  'NT-TV-02': [108.8400, 11.8633],
  'NT-TV-03': [108.7067, 11.6317],
  'NT-TV-04': [109.0283, 11.5450],
  'NT-TV-05': [108.9167, 11.4500],
};

const HORIZONS = [1, 3, 6, 12, 24] as const;

export const PhysicalScenarioModal: React.FC<PhysicalScenarioModalProps> = ({
  isOpen,
  onClose,
  onFlyToCoordinates,
}) => {
  const [activeTab, setActiveTab] = useState<'physics' | 'evacuation' | 'hooks'>('physics');
  const [selectedHorizon, setSelectedHorizon] = useState<number>(6);
  const [regionFilter, setRegionFilter] = useState<'all' | 'Khánh Hòa' | 'Ninh Thuận'>('all');
  const [rainMultiplier, setRainMultiplier] = useState<number>(1.0);
  const [antecedentOverrideMm, setAntecedentOverrideMm] = useState<string>('');
  const [ensemble, setEnsemble] = useState<MultiModelRainEnsemble | null>(null);
  const [loadingEnsemble, setLoadingEnsemble] = useState<boolean>(false);

  // Tham số Tab 2: Sơ tán kịch bản (v × h >= 0.64 m²/s)
  const [customDepthM, setCustomDepthM] = useState<number>(0.75);
  const [customVelocityMps, setCustomVelocityMps] = useState<number>(0.95);

  // Tham số Tab 3: Hooks Giai đoạn 2–3
  const [csvText, setCsvText] = useState<string>('');
  const [observedT0Map, setObservedT0Map] = useState<Record<string, number>>({});
  const [reservoirSpillway, setReservoirSpillway] = useState<Record<string, number>>({
    'KH-HO-01': 0,
    'KH-HO-02': 0,
    'NT-HO-02': 0,
  });

  const loadWeatherEnsemble = async () => {
    setLoadingEnsemble(true);
    try {
      const data = await WeatherApiLoader.fetchMultiModelRainEnsemble(12.2388, 109.1967);
      setEnsemble(data);
    } finally {
      setLoadingEnsemble(false);
    }
  };

  useEffect(() => {
    if (isOpen && !ensemble) {
      void loadWeatherEnsemble();
    }
  }, [isOpen, ensemble]);

  const parsedAntecedent = useMemo(() => {
    const trimmed = antecedentOverrideMm.trim();
    if (!trimmed) return undefined;
    const val = Number(trimmed);
    return Number.isFinite(val) && val >= 0 ? val : undefined;
  }, [antecedentOverrideMm]);

  const bundle: MultiModelPhysicalScenarioBundle | null = useMemo(() => {
    if (!ensemble) return null;
    return physicalFloodSimulationService.runMultiModelUncertaintyScenario(ensemble, {
      rainMultiplier,
      antecedentRainOverrideMm: parsedAntecedent,
      observedT0StagesM: Object.keys(observedT0Map).length > 0 ? observedT0Map : undefined,
      reservoirSpillwayM3s: reservoirSpillway,
      horizonsHours: [...HORIZONS],
    });
  }, [ensemble, rainMultiplier, parsedAntecedent, observedT0Map, reservoirSpillway]);

  const customEvac = useMemo(
    () => physicalFloodSimulationService.evaluateEvacuationRule(customDepthM, customVelocityMps),
    [customDepthM, customVelocityMps]
  );

  const mlHookStatus = useMemo(
    () => physicalFloodSimulationService.applyResidualMLHook(4.0, 0.25, false),
    []
  );

  if (!isOpen) return null;

  const isSkillHorizon = selectedHorizon <= MAX_ALLOWED_SKILL_HORIZON_HOURS;
  const stationEnvelopes = bundle?.stationEnvelopesByHorizon[selectedHorizon] ?? [];
  const filteredEnvelopes = stationEnvelopes.filter(
    (s) => regionFilter === 'all' || s.province === regionFilter
  );
  const spatialBand = bundle?.spatialUncertaintyByHorizon[selectedHorizon];

  const handleParseObservedCSV = () => {
    const pts = physicalFloodSimulationService.parseObservedGaugeCSV(csvText);
    const map: Record<string, number> = {};
    for (const p of pts) {
      map[p.stationId] = p.waterLevelM;
    }
    setObservedT0Map(map);
  };

  const handleClearObserved = () => {
    setCsvText('');
    setObservedT0Map({});
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="physical-scenario-modal-title"
      className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-3xl bg-slate-900/97 border border-cyan-500/25 shadow-2xl overflow-hidden"
    >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 bg-gradient-to-r from-slate-900 via-cyan-950/40 to-slate-900 border-b border-white/10">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-300" aria-hidden="true">
                <Waves className="w-5 h-5" />
              </span>
              <h2 id="physical-scenario-modal-title" className="text-base sm:text-lg font-extrabold text-white tracking-tight">
                Mô Phỏng Kịch Bản Ngập Vật Lý &amp; Bất Định Đa Mô Hình
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/30">
                {bundle?.readiness.classificationLabel ?? 'Mô phỏng kịch bản ngập'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Chuỗi vật lý: Open-Meteo (ECMWF / GFS / ICON) → SCS-CN → Muskingum → Manning 1D (Q–H) → HAND 92,8 m. Chỉ tham khảo định lượng trong +1h..+6h.
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
          {/* Banner 3 tiêu chí sẵn sàng dự báo */}
          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-amber-500/30 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>
                  Trạng thái sẵn sàng dự báo ({bundle?.readiness.metCount ?? 0}/3 điều kiện đạt):{' '}
                  <span className="underline">Chưa đủ chuẩn phát hành dự báo chính thức</span>
                </span>
              </div>
              <button
                onClick={() => void loadWeatherEnsemble()}
                disabled={loadingEnsemble}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-600/25 hover:bg-cyan-600/40 border border-cyan-400/30 text-[11px] font-semibold text-cyan-200 transition disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingEnsemble ? 'animate-spin' : ''}`} />
                <span>Làm mới ECMWF / GFS / ICON</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {(bundle?.readiness.criteria ?? physicalFloodSimulationService.evaluateForecastReadiness().criteria).map((c) => (
                <div
                  key={c.id}
                  className={`p-2 rounded-xl border text-[11px] flex items-start gap-2 ${
                    c.met
                      ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200'
                      : 'bg-slate-900/90 border-white/10 text-slate-300'
                  }`}
                >
                  {c.met ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold text-white">{c.label}</div>
                    <div className="text-[10px] text-slate-400 leading-snug mt-0.5">{c.detail}</div>
                  </div>
                </div>
              ))}
            </div>

            <SimulationSafetyDisclaimer variant="compact" />
          </div>

          {/* Thanh điều hướng Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar flex items-center gap-1.5 p-1 rounded-2xl bg-slate-950 border border-white/10">
              <button
                onClick={() => setActiveTab('physics')}
                className={`px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeTab === 'physics'
                    ? 'bg-cyan-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Activity className="w-3.5 h-3.5 shrink-0" />
                <span>Chuỗi Vật Lý & Bất Định Đa Mô Hình</span>
              </button>
              <button
                onClick={() => setActiveTab('evacuation')}
                className={`px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeTab === 'evacuation'
                    ? 'bg-cyan-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Sơ Tán Kịch Bản (v×h ≥ 0,64)</span>
              </button>
              <button
                onClick={() => setActiveTab('hooks')}
                className={`px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeTab === 'hooks'
                    ? 'bg-cyan-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Database className="w-3.5 h-3.5 shrink-0" />
                <span>Khung Giai Đoạn 2–3 (Đồng Hóa & Lộ Trình)</span>
              </button>
            </div>

            {/* Bộ chọn hạn thời gian & lọc tỉnh */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-white/10">
                {HORIZONS.map((h) => {
                  const locked = h > MAX_ALLOWED_SKILL_HORIZON_HOURS;
                  const active = selectedHorizon === h;
                  return (
                    <button
                      key={h}
                      onClick={() => setSelectedHorizon(h)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold flex items-center gap-1 transition ${
                        active
                          ? locked
                            ? 'bg-rose-600/80 text-white'
                            : 'bg-cyan-600 text-white'
                          : locked
                          ? 'text-slate-500 hover:text-rose-300'
                          : 'text-slate-300 hover:text-white'
                      }`}
                      title={
                        locked
                          ? 'Hạn > +6h bị khóa: Không đủ độ tin cậy'
                          : `Hạn tham khảo ngắn hạn +${h}h`
                      }
                    >
                      {locked && <Lock className="w-3 h-3" />}
                      <span>+{h}h</span>
                    </button>
                  );
                })}
              </div>

              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value as 'all' | 'Khánh Hòa' | 'Ninh Thuận')}
                className="bg-slate-950 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
              >
                <option value="all">Toàn địa bàn (12 trạm)</option>
                <option value="Khánh Hòa">Khu vực Khánh Hòa (7 trạm)</option>
                <option value="Ninh Thuận">Khu vực Ninh Thuận (5 trạm)</option>
              </select>
            </div>
          </div>

          {/* TAB 1: CHUỖI VẬT LÝ & BẤT ĐỊNH ĐA MÔ HÌNH */}
          {activeTab === 'physics' && (
            <div className="space-y-4">
              {/* Thanh điều chỉnh tham số kịch bản mưa */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-950/70 border border-white/10">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                      Hệ số kịch bản mưa
                    </span>
                    <span className="font-mono font-bold text-cyan-300">{rainMultiplier.toFixed(1)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={3.0}
                    step={0.1}
                    value={rainMultiplier}
                    onChange={(e) => setRainMultiplier(Number(e.target.value))}
                    className="w-full accent-cyan-500"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>0.5× (Giảm)</span>
                    <span>1.0× (Nguyên bản API)</span>
                    <span>3.0× (Mưa cực đoan)</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                    <span>Mưa tiền đề 24h giả định (mm)</span>
                    <DataStatusBadge status={parsedAntecedent !== undefined ? 'simulated' : ensemble?.isOfflineFallback ? 'simulated' : 'model_forecast'} />
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    placeholder="Mặc định: tự lấy 24h trước từ API"
                    value={antecedentOverrideMm}
                    onChange={(e) => setAntecedentOverrideMm(e.target.value)}
                    className="w-full bg-slate-900 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                  <p className="text-[10px] text-slate-500">
                    Để trống = dùng mưa 24h quá khứ của từng mô hình; nhập số (vd 120) để thử đất ẩm bão hòa SCS-CN.
                  </p>
                </div>

                {/* Dải bất định diện tích ngập HAND 92,8 m */}
                <div className="p-2.5 rounded-xl bg-slate-900 border border-cyan-500/20 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-cyan-300">Dải Bất Định Vùng Ngập (+{selectedHorizon}h)</span>
                    <DataStatusBadge status="simulated" customLabel="HAND 92,8 m" />
                  </div>
                  {!isSkillHorizon ? (
                    <div className="text-xs font-bold text-rose-300 flex items-center gap-1.5 py-2">
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>Không đủ độ tin cậy (&gt; +6h)</span>
                    </div>
                  ) : spatialBand?.rasterLoaded && spatialBand.areaMinHa !== null ? (
                    <div className="space-y-0.5 py-1">
                      <div className="text-sm font-black font-mono text-white">
                        {spatialBand.areaMinHa} – {spatialBand.areaMaxHa} ha
                        <span className="text-[11px] font-normal text-slate-400 ml-1.5">
                          (trung vị {spatialBand.areaMedianHa} ha)
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Độ sâu cực đại: <span className="text-cyan-300 font-mono">{spatialBand.maxDepthMinM} – {spatialBand.maxDepthMaxM} m</span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-400 py-1.5">
                      Lưới HAND 92,8 m đang khởi tạo hoặc chưa nạp vào bộ nhớ WebGL.
                    </div>
                  )}
                </div>
              </div>

              {/* 3 thẻ mô hình mưa Open-Meteo */}
              {bundle && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {bundle.modelRuns.map((run) => (
                    <div
                      key={run.modelId}
                      className="p-3 rounded-2xl bg-slate-950/75 border border-white/10 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          <CloudRain className="w-4 h-4 text-sky-400" />
                          <span>{run.modelLabel}</span>
                        </div>
                        <DataStatusBadge
                          status={run.isOfflineFallback ? 'simulated' : 'model_forecast'}
                          customLabel={run.isOfflineFallback ? 'Dự phòng offline' : 'Dự báo mô hình'}
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-[11px]">
                        <div className="p-2 rounded-xl bg-slate-900">
                          <div className="text-[10px] text-slate-400">Mưa 6h tới</div>
                          <div className="font-mono font-bold text-sky-300">{run.next6hRainMm} mm</div>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-900">
                          <div className="text-[10px] text-slate-400">SCS-CN Q (CN78)</div>
                          <div className="font-mono font-bold text-cyan-300">{run.scscnRunoffMm} mm</div>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-900">
                          <div className="text-[10px] text-slate-400">Tỷ lệ dòng chảy</div>
                          <div className="font-mono font-bold text-emerald-300">{run.scscnRunoffRatioPct}%</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Cảnh báo khóa hạn > +6h */}
              {!isSkillHorizon && (
                <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-500/40 flex items-start gap-3">
                  <Lock className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h4 className="text-xs sm:text-sm font-bold text-rose-200">
                      Hạn +{selectedHorizon}h đã bị khóa định lượng: Không đủ độ tin cậy (&gt; +6h)
                    </h4>
                    <p className="text-xs text-rose-200/80 leading-relaxed">
                      Do chưa có chuỗi mực nước thực đo nhiều năm để hiệu chỉnh thông số Muskingum, Manning nhám lòng dẫn và kiểm định độc lập vượt Persistence, mọi hạn trên +6h không hiển thị giá trị mực nước định lượng nhằm tránh ngộ nhận độ chính xác. Vui lòng chọn mốc <strong>+1h</strong>, <strong>+3h</strong> hoặc <strong>+6h</strong>.
                    </p>
                  </div>
                </div>
              )}

              {/* Bảng 12 trạm: Min - Median - Max & BĐ1/BĐ2/BĐ3/RP100 */}
              {isSkillHorizon && (
                <div className="rounded-2xl border border-white/10 overflow-hidden bg-slate-950/60">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-900/90 text-slate-300 text-[11px] uppercase tracking-wider">
                        <tr>
                          <th className="px-3.5 py-2.5">Trạm Thủy Văn / Lưu Vực</th>
                          <th className="px-3 py-2.5">Nguồn</th>
                          <th className="px-3 py-2.5 text-right">Q Min–Max (m³/s)</th>
                          <th className="px-3 py-2.5 text-right">Mực Nước Min–Max (m)</th>
                          <th className="px-3 py-2.5 text-center">BĐ1 / BĐ2 / BĐ3 / RP100</th>
                          <th className="px-3 py-2.5">Cấp Kịch Bản Xấu Nhất</th>
                          <th className="px-3 py-2.5 text-right">Bản đồ 3D</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {filteredEnvelopes.map((st) => {
                          const tierMeta = ALERT_TIER_META[st.worstCaseTier];
                          const coords = STATION_COORDS[st.stationId];
                          return (
                            <tr key={st.stationId} className="hover:bg-slate-900/60 transition">
                              <td className="px-3.5 py-2.5">
                                <div className="font-bold text-white">{st.stationName}</div>
                                <div className="text-[10px] text-slate-400">
                                  {st.stationId} · {st.river}
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="flex flex-col gap-1 items-start">
                                  <DataStatusBadge status={st.rainProvenance} customLabel={st.rainProvenance === 'model_forecast' ? 'Mưa API' : 'Mưa giả lập'} />
                                  <DataStatusBadge status={st.hydroProvenance} customLabel="Mô phỏng vật lý" />
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono text-slate-200">
                                {st.dischargeMinM3s}–{st.dischargeMaxM3s}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono">
                                <span className="font-extrabold text-cyan-300">
                                  {st.stageMinM.toFixed(2)} – {st.stageMaxM.toFixed(2)} m
                                </span>
                                <div className="text-[10px] text-slate-400">
                                  Trung vị: {st.stageMedianM.toFixed(2)} m
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-center font-mono text-[11px] text-slate-300">
                                {st.alertLevel1M} / {st.alertLevel2M} / {st.alertLevel3M} /{' '}
                                <span className="text-fuchsia-300">{st.rp100StageM}</span>
                              </td>
                              <td className="px-3 py-2.5">
                                <span className={`inline-block px-2 py-0.5 rounded-lg border text-[11px] font-bold ${tierMeta.badgeClass}`}>
                                  {tierMeta.shortLabel}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                {coords && onFlyToCoordinates && (
                                  <button
                                    onClick={() => {
                                      onFlyToCoordinates(coords);
                                      onClose();
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-cyan-600/30 border border-white/10 text-[11px] text-cyan-300 transition"
                                  >
                                    <Compass className="w-3 h-3" />
                                    <span>Bay tới</span>
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SƠ TÁN KỊCH BẢN (v * h >= 0.64 m^2/s) */}
          {activeTab === 'evacuation' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-950/75 border border-amber-500/30 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Droplets className="w-4 h-4 text-amber-400" />
                    <h3 className="text-sm font-bold text-white">
                      Kiểm tra ngưỡng ổn định thủy lực kịch bản (v × h ≥ 0,64 m²/s) — {customEvac.contextLabel}
                    </h3>
                  </div>
                  <DataStatusBadge status="simulated" customLabel="Minh họa theo kịch bản" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">Độ sâu ngập kịch bản (h)</span>
                      <span className="font-mono font-bold text-cyan-300">{customDepthM.toFixed(2)} m</span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={2.5}
                      step={0.05}
                      value={customDepthM}
                      onChange={(e) => setCustomDepthM(Number(e.target.value))}
                      className="w-full accent-cyan-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">Vận tốc dòng chảy (v)</span>
                      <span className="font-mono font-bold text-cyan-300">{customVelocityMps.toFixed(2)} m/s</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={3.0}
                      step={0.05}
                      value={customVelocityMps}
                      onChange={(e) => setCustomVelocityMps(Number(e.target.value))}
                      className="w-full accent-cyan-500"
                    />
                  </div>

                  <div
                    className={`p-3 rounded-xl border ${
                      customEvac.severity === 'danger_evacuate'
                        ? 'bg-red-950/50 border-red-500/50 text-red-200'
                        : customEvac.severity === 'caution'
                        ? 'bg-amber-950/40 border-amber-500/40 text-amber-200'
                        : 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
                    }`}
                  >
                    <div className="text-[11px] uppercase font-bold tracking-wider">
                      Tích v × h = <span className="font-mono text-sm">{customEvac.specificDischargeM2s.toFixed(2)} m²/s</span>
                    </div>
                    <div className="text-xs font-semibold mt-1">{customEvac.actionLabel}</div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 overflow-hidden bg-slate-950/60">
                <div className="px-4 py-2.5 bg-slate-900 border-b border-white/10 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200">
                    Đánh giá v × h trong lòng dẫn theo mô phỏng kịch bản (mốc +{Math.min(selectedHorizon, 6)}h)
                  </span>
                  <span className="text-[11px] text-amber-300">Chỉ dùng minh họa ngưỡng thủy lực</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900/70 text-slate-400 text-[11px]">
                      <tr>
                        <th className="px-3.5 py-2">Trạm</th>
                        <th className="px-3 py-2 text-right">Độ sâu lòng dẫn h (m)</th>
                        <th className="px-3 py-2 text-right">Vận tốc Manning v (m/s)</th>
                        <th className="px-3 py-2 text-right">v × h (m²/s)</th>
                        <th className="px-3 py-2">Nhận định minh họa theo kịch bản</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {SUB_BASIN_SPECS.map((spec, idx) => {
                        const medianRun = bundle?.modelRuns[0]?.stations[idx];
                        const safeHr = Math.min(selectedHorizon, MAX_ALLOWED_SKILL_HORIZON_HOURS);
                        const hrObj =
                          medianRun?.horizons.find((h) => h.horizonHours === safeHr) ??
                          medianRun?.horizons[0];
                        const depthInChannel = Math.max(0.3, (hrObj?.simulatedStageM ?? 1.0) - spec.gaugeZeroOffsetM);
                        const vel = hrObj?.velocityMps ?? 0.6;
                        const ev = physicalFloodSimulationService.evaluateEvacuationRule(depthInChannel, vel);
                        return (
                          <tr key={spec.id} className="hover:bg-slate-900/50">
                            <td className="px-3.5 py-2 font-semibold text-white">{spec.name}</td>
                            <td className="px-3 py-2 text-right font-mono text-slate-300">{ev.depthM.toFixed(2)}</td>
                            <td className="px-3 py-2 text-right font-mono text-slate-300">{ev.velocityMps.toFixed(2)}</td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-cyan-300">
                              {ev.specificDischargeM2s.toFixed(2)}
                            </td>
                            <td className="px-3 py-2 text-[11px] text-slate-300">{ev.actionLabel}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: HOOK GIAI ĐOẠN 2–3 & LỘ TRÌNH 4 BƯỚC */}
          {activeTab === 'hooks' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Hook 1: Đồng hóa số liệu thực đo T0 */}
              <div className="p-4 rounded-2xl bg-slate-950/75 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                    <Upload className="w-4 h-4 text-emerald-400" />
                    <span>Giai đoạn 2: Đồng hóa mực nước thực đo tại T0 (CSV)</span>
                  </h3>
                  <DataStatusBadge
                    status={Object.keys(observedT0Map).length > 0 ? 'measured' : 'simulated'}
                    customLabel={
                      Object.keys(observedT0Map).length > 0
                        ? `Đã nạp ${Object.keys(observedT0Map).length} trạm`
                        : 'Chưa nạp CSV'
                    }
                  />
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Khi có số liệu đo thật từ trạm thủy văn, hệ thống tính độ lệch tại T0 và suy giảm dần theo hàm mũ vật lý <code className="text-cyan-300">exp(-t/4h)</code> (không tự bịa số đo). Định dạng từng dòng: <code className="text-slate-300">KH-TV-04,2026-11-15T06:00,4.15</code>.
                </p>
                <textarea
                  rows={4}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder={'station_id,timestamp,water_level_m\nKH-TV-04,2026-11-15T06:00,4.15'}
                  className="w-full rounded-xl bg-slate-900 border border-white/15 p-2.5 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleParseObservedCSV}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600/80 hover:bg-emerald-600 text-white text-xs font-bold transition"
                  >
                    Áp dụng đồng hóa T0
                  </button>
                  <button
                    onClick={handleClearObserved}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
                  >
                    Xóa số liệu nạp
                  </button>
                </div>
              </div>

              {/* Hook 2: Kịch bản xả tràn hồ chứa giả định */}
              <div className="p-4 rounded-2xl bg-slate-950/75 border border-orange-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-orange-400" />
                    <span>Giai đoạn 2: Xả tràn hồ chứa (Kịch bản giả định)</span>
                  </h3>
                  <DataStatusBadge status="simulated" customLabel="Giả định xả tràn" />
                </div>
                <p className="text-[11px] text-orange-200/85 bg-orange-950/35 border border-orange-500/30 rounded-xl p-2">
                  Cảnh báo: Chưa có quy trình vận hành liên hồ chính thức; thanh kéo chỉ phản ánh lưu lượng giả định cộng vào nhánh sông hạ lưu.
                </p>

                {[
                  { id: 'KH-HO-01', name: 'Hồ Đá Bàn → Trạm Đá Bàn / Ninh Hòa' },
                  { id: 'KH-HO-02', name: 'Hồ Suối Dầu → Trạm Suối Dầu / Diên Khánh' },
                  { id: 'NT-HO-02', name: 'Hồ Sông Than → Sông Lu (Phước Hà / Ba Tháp)' },
                ].map((res) => (
                  <div key={res.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">{res.name}</span>
                      <span className="font-mono font-bold text-orange-300">
                        +{reservoirSpillway[res.id] ?? 0} m³/s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={600}
                      step={25}
                      value={reservoirSpillway[res.id] ?? 0}
                      onChange={(e) =>
                        setReservoirSpillway((prev) => ({
                          ...prev,
                          [res.id]: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-orange-500"
                    />
                  </div>
                ))}
              </div>

              {/* Hook 3 & Lộ trình 4 bước */}
              <div className="lg:col-span-2 p-4 rounded-2xl bg-slate-950/75 border border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-bold text-white">
                    Giai đoạn 3 (Residual ML Hook) & Lộ Trình Đạt Chuẩn Dự Báo
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-800 text-slate-300 border border-white/10">
                    Residual ML: {mlHookStatus.applied ? 'ĐANG BẬT' : 'ĐANG TẮT'}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{mlHookStatus.reason}</p>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-1">
                  {[
                    {
                      step: 'Bước 1: Dữ liệu thực đo',
                      desc: 'Thu thập chuỗi mưa – mực nước thực đo theo giờ nhiều năm & cao độ mốc VN2000.',
                    },
                    {
                      step: 'Bước 2: Hiệu chỉnh tham số',
                      desc: 'Hiệu chỉnh CN, thông số Muskingum (K, X) và độ nhám Manning n theo từng nhánh sông.',
                    },
                    {
                      step: 'Bước 3: Kiểm định độc lập',
                      desc: 'So sánh với baseline Persistence trên các trận lũ chưa từng huấn luyện (NSE, RMSE, sai số cm).',
                    },
                    {
                      step: 'Bước 4: Đạt chuẩn dự báo',
                      desc: 'Chỉ sau Bước 1–3 mới kích hoạt hiệu chỉnh phần dư ML và bỏ giới hạn chỉ định "Mô phỏng kịch bản".',
                    },
                  ].map((item) => (
                    <div
                      key={item.step}
                      className="p-2.5 rounded-xl bg-slate-900 border border-cyan-500/20 space-y-1"
                    >
                      <div className="text-xs font-bold text-cyan-300">{item.step}</div>
                      <div className="text-[11px] text-slate-400 leading-snug">{item.desc}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
    </ModalDialog>
  );
};
