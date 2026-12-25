/**
 * DynamicFloodForecastModal.tsx
 * Bảng Điều Khiển Trung Tâm Dự Báo Lũ Lụt & Ngập Úng Theo Từng Giai Đoạn FVM 3D
 * Khu vực: Khánh Hòa - Ninh Thuận (8.500+ km2)
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Waves,
  Clock,
  CloudRain,
  AlertTriangle,
  ShieldCheck,
  FileText,
  X,
  Compass,
  Satellite,
  Check,
  Activity,
  Layers,
  RefreshCw
} from 'lucide-react';
import { SimulationSafetyDisclaimer, SIMULATION_SAFETY_NOTICE } from './SimulationSafetyDisclaimer';
import { safeCopyText } from '../utils/clipboard';
import { ModalDialog } from './ui/ModalDialog';
import { appStore } from '../store/useAppStore';
import { evaluateWarningStaleness } from '../utils/warningStaleness';
import {
  floodForecastingService,
  ForecastStageId,
  NearestShelterResult,
  ForecastSitRepSummary,
  ReservoirSurgeAlert,
  SatelliteComparisonMetrics
} from '../models/hydrology/floodForecastingService';

export type ForecastModalTab = 'timeline' | 'rainfall' | 'glofas_hand' | 'auto_history' | 'infra' | 'shelters' | 'satellite' | 'sitrep';

export interface DynamicFloodForecastModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentHour: number;
  onSelectHour: (hour: number) => void;
  onFlyToCoords?: (coords: [number, number]) => void;
  activePlanarWseM?: number;
  initialTab?: ForecastModalTab;
  refreshNonce?: number;
  onApplyPlanarScenario?: (params: {
    planarWaterLevel_m?: number;
    handCrossCheckRise_m?: number;
    enforceConnectivity?: boolean;
    coastalTideOffset_m?: number;
  }) => void;
}

export const DynamicFloodForecastModal: React.FC<DynamicFloodForecastModalProps> = ({
  isOpen,
  onClose,
  currentHour,
  onSelectHour,
  onFlyToCoords,
  activePlanarWseM,
  initialTab,
  refreshNonce,
  onApplyPlanarScenario,
}) => {
  const [activeTab, setActiveTab] = useState<ForecastModalTab>(initialTab ?? 'timeline');
  const [testCoords, setTestCoords] = useState<string>('109.155, 12.285'); // Mặc định Vĩnh Phương
  const [nearestResult, setNearestResult] = useState<NearestShelterResult | null>(null);
  const [copiedSitrep, setCopiedSitrep] = useState<boolean>(false);
  const [glofasData, setGlofasData] = useState<any>(null);
  const [crossCheckData, setCrossCheckData] = useState<any>(null);
  const [warningsLive, setWarningsLive] = useState<any>(null);
  const [warningsHistory, setWarningsHistory] = useState<any>(null);
  const [s1MultiEvent, setS1MultiEvent] = useState<any>(null);
  const [isRefreshingWarnings, setIsRefreshingWarnings] = useState<boolean>(false);
  const [lastManualRefreshText, setLastManualRefreshText] = useState<string | null>(null);
  const [selectedRiverId, setSelectedRiverId] = useState<string>('song_cai_ha_luu');
  const [showAgreementOverlay, setShowAgreementOverlay] = useState<boolean>(false);
  const [planarSliderWse, setPlanarSliderWse] = useState<number>(activePlanarWseM ?? 5.5);
  const [planarEnforceConn, setPlanarEnforceConn] = useState<boolean>(true);
  const [planarIncludeTide, setPlanarIncludeTide] = useState<boolean>(true);

  const refreshWarningsData = useCallback(async (forceBustCache = false) => {
    setIsRefreshingWarnings(true);
    const qs = forceBustCache ? `?t=${Date.now()}` : '';
    const fetchOpts: RequestInit | undefined = forceBustCache ? { cache: 'no-store' } : undefined;
    try {
      const [wRes, hRes] = await Promise.all([
        fetch(`/data/warnings.json${qs}`, fetchOpts).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`/data/warnings_history.json${qs}`, fetchOpts).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      if (wRes) {
        setWarningsLive(wRes);
        appStore.setLiveWarning(wRes);
      }
      if (hRes) setWarningsHistory(hRes);
      if (forceBustCache) {
        const now = new Date();
        setLastManualRefreshText(
          now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        );
      }
    } finally {
      setIsRefreshingWarnings(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen || !refreshNonce) return;
    setActiveTab('auto_history');
    void refreshWarningsData(true);
  }, [isOpen, refreshNonce, refreshWarningsData]);

  useEffect(() => {
    if (!isOpen) return;
    if (activeTab === 'glofas_hand') {
      if (!glofasData) {
        fetch('/data/hydro/glofas_return_periods.json')
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => d && setGlofasData(d))
          .catch(() => {});
      }
      if (!crossCheckData) {
        fetch('/data/hydro/planar_vs_hand_crosscheck.json')
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => d && setCrossCheckData(d))
          .catch(() => {});
      }
    }
    if ((activeTab === 'auto_history' || activeTab === 'rainfall') && (!warningsLive || !warningsHistory)) {
      void refreshWarningsData(false);
    }
    if (activeTab === 'satellite' && !s1MultiEvent) {
      fetch('/data/flood/sentinel1_multi_event_summary.json')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d && setS1MultiEvent(d))
        .catch(() => {});
    }
  }, [isOpen, activeTab, glofasData, crossCheckData, warningsLive, warningsHistory, s1MultiEvent, refreshWarningsData]);

  const handleToggleAgreementLayer = () => {
    const next = !showAgreementOverlay;
    setShowAgreementOverlay(next);
    appStore.setPlanarHandOverlayVisible(next);
  };

  if (!isOpen) return null;

  const stages = floodForecastingService.getTimelineStages();
  const currentStageId: ForecastStageId =
    currentHour <= 1 ? 'T+1h' : currentHour <= 3 ? 'T+3h' : currentHour <= 6 ? 'T+6h' : currentHour <= 12 ? 'T+12h' : 'T+24h';

  const riskData = floodForecastingService.getCriticalInfrastructureAtRisk(currentHour);
  const sitrep: ForecastSitRepSummary = floodForecastingService.generateForecastSitRep(currentStageId);
  const reservoirAlerts: ReservoirSurgeAlert[] = floodForecastingService.getReservoirInflowAlerts(currentHour);
  const satMetrics: SatelliteComparisonMetrics = floodForecastingService.getSatelliteComparisonMetrics(currentHour);

  const handleFindShelter = () => {
    try {
      const parts = testCoords.split(',').map((p) => parseFloat(p.trim()));
      if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
        const res = floodForecastingService.findNearestSafeHaven([parts[0], parts[1]]);
        setNearestResult(res);
      }
    } catch (e) {
      console.warn('Lỗi phân tích tọa độ:', e);
    }
  };

  const liveStaleness = warningsLive ? evaluateWarningStaleness(warningsLive) : null;

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="forecast-modal-title"
      className="w-full max-w-5xl max-h-[92dvh] flex flex-col rounded-3xl border border-sky-500/40 shadow-2xl text-white overflow-hidden"
    >
      <div
        className="w-full h-full flex flex-col overflow-hidden"
        style={{
          background: 'rgba(5, 18, 38, 0.97)',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.9), 0 0 40px rgba(2, 132, 199, 0.25)',
        }}
      >
        {/* Modal Header */}
        <div className="shrink-0 flex items-start sm:items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-4 border-b border-sky-900/60 bg-sky-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-sky-500/20 border border-sky-400/40 text-sky-400" aria-hidden="true">
              <Waves className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="forecast-modal-title" className="text-base font-bold text-sky-100 tracking-wide uppercase">
                  Dự Báo Lũ Lụt &amp; Đánh Giá Tác Động Rủi Ro Đa Tầng
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/20 text-sky-300 border border-sky-400/30">
                  Tỉnh Khánh Hòa (Liên Lưu Vực)
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Mô hình Hybrid AI 12 Trạm + Thủy lực HAND &amp; SCS-CN • Khung thời gian 96h (-24h .. +72h)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng điều khiển dự báo lũ"
            className="p-2 rounded-2xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Cảnh báo dữ liệu ML-3 quá hạn (Client-side Staleness Detection) */}
        {liveStaleness?.isStale && (
          <div
            role="status"
            aria-live="polite"
            className="shrink-0 px-4 sm:px-6 py-2 bg-amber-950/70 border-b border-amber-500/40 text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
              <span>
                <strong>Bản tin tự động ML-3 đã cũ:</strong> {liveStaleness.reasonVi || liveStaleness.ageLabelVi}. Nhấn làm mới để kiểm tra bản tin mới nhất.
              </span>
            </span>
            <button
              type="button"
              onClick={() => void refreshWarningsData(true)}
              disabled={isRefreshingWarnings}
              className="px-2.5 py-1 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white text-[11px] font-semibold flex items-center gap-1 transition"
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshingWarnings ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Kiểm tra lại</span>
            </button>
          </div>
        )}

        {/* Tab Navigation */}
        <div role="tablist" aria-label="Các phân hệ dự báo lũ" className="shrink-0 flex border-b border-sky-900/60 bg-slate-950/80 px-3 sm:px-6 gap-2 text-xs font-semibold select-none overflow-x-auto no-scrollbar">
          {[
            { id: 'timeline', label: 'Diễn Tiến 96h (-24h..+72h)', icon: Clock },
            { id: 'rainfall', label: 'Lượng Mưa & Hồ Chứa SCS-CN', icon: CloudRain },
            { id: 'glofas_hand', label: 'GloFAS (p25–p75) & Dâng phẳng–HAND', icon: Activity },
            { id: 'auto_history', label: 'Nhật Ký Tự Động 3h (ML-3)', icon: Clock },
            { id: 'infra', label: 'Hạ Tầng Nguy Cấp & Chia Cắt', icon: AlertTriangle, badge: riskData.schools.length + riskData.severed_roads.length },
            { id: 'shelters', label: 'Tìm Điểm Sơ Tán Tham Khảo', icon: ShieldCheck },
            { id: 'satellite', label: 'Đối Chiếu Vệ Tinh Sentinel-1 SAR', icon: Satellite },
            { id: 'sitrep', label: 'Báo Cáo Tác Chiến SitRep', icon: FileText },
          ].map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`flex items-center gap-2 py-3 px-3.5 border-b-2 transition whitespace-nowrap ${
                  isActive
                    ? 'border-sky-400 text-sky-300 bg-sky-950/40'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
                {t.badge !== undefined && t.badge > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-red-500/30 text-red-300 border border-red-500/40">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-5 sm:space-y-6 text-sm">
          <SimulationSafetyDisclaimer variant="banner" />
          {/* TAB 1: DIỄN TIẾN 5 MỐC */}
          {activeTab === 'timeline' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {stages.map((st) => {
                  const isSelected = st.stage_id === currentStageId;
                  return (
                    <div
                      key={st.stage_id}
                      onClick={() => onSelectHour(st.hour)}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition flex flex-col justify-between ${
                        isSelected
                          ? 'bg-sky-950/80 border-sky-400 shadow-lg shadow-sky-900/40'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="font-bold text-sky-300">{st.stage_id}</span>
                          <span className="text-[11px] text-slate-400">+{st.hour} Giờ</span>
                        </div>
                        <div className="text-xs font-semibold text-slate-200 line-clamp-2">
                          {st.name_vn}
                        </div>
                      </div>
                      <div className="mt-3 pt-2 border-t border-slate-800 text-[11px] space-y-1">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Mực nước:</span>
                          <span className="font-bold text-sky-400">+{st.river_rise_m}m</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Xả hồ:</span>
                          <span className="font-bold text-amber-400">+{st.discharge_surge_pct}%</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Thông tin chi tiết mốc được chọn */}
              <div className="p-4 rounded-2xl bg-sky-950/50 border border-sky-900/60 flex flex-col md:flex-row gap-6">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                      Mốc Hiện Tại: {sitrep.stage_id}
                    </span>
                    <span className="text-xs text-slate-400">{sitrep.river_level_status}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-[11px] text-slate-400">Diện tích ngập</div>
                      <div className="text-base font-bold text-sky-300">{sitrep.total_inundated_area_km2} km²</div>
                      <div className="text-[10px] text-slate-500">{sitrep.total_inundated_area_ha} ha</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-[11px] text-slate-400">Hộ dân ảnh hưởng</div>
                      <div className="text-base font-bold text-amber-400">{sitrep.total_affected_households.toLocaleString()}</div>
                      <div className="text-[10px] text-slate-500">{sitrep.total_affected_population.toLocaleString()} người</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-[11px] text-slate-400">Độ sâu cực đại</div>
                      <div className="text-base font-bold text-red-400">{sitrep.max_water_depth_m} m</div>
                      <div className="text-[10px] text-slate-500">Tại rốn trũng Vĩnh Phương</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-[11px] text-slate-400">Đường bị chia cắt</div>
                      <div className="text-base font-bold text-red-400">{sitrep.severed_roads_count} tuyến</div>
                      <div className="text-[10px] text-slate-500">Cấm lưu thông</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: LƯỢNG MƯA & SCS-CN */}
          {activeTab === 'rainfall' && (() => {
            const stageRainMm =
              currentHour <= 1 ? 35 : currentHour <= 3 ? 75 : currentHour <= 6 ? 120 : currentHour <= 12 ? 165 : 190;
            const scsMountain = floodForecastingService.calculateSCSCNRunoff(stageRainMm, 78);
            const scsUrban = floodForecastingService.calculateSCSCNRunoff(stageRainMm, 88);
            const totalInflowSurgeM3s = Math.round(
              reservoirAlerts.reduce((acc, r) => acc + Math.max(0, r.inflow_surge_m3s - r.inflow_baseline_m3s), 0)
            );
            const liveMaxRain24h = warningsLive?.basins?.length
              ? Math.max(...warningsLive.basins.map((b: any) => Number(b.metrics?.rain_next_24h_mm ?? 0)))
              : null;

            return (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-sky-950/40 border border-sky-900/60 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sky-200 text-sm mb-1">Mô Hình Mưa - Sinh Dòng Chảy Mặt SCS Runoff Curve Number ({sitrep.stage_id})</h3>
                  <p className="text-xs text-slate-400">
                    Công thức thủy văn chuẩn: <code className="text-sky-300">Q = (P - 0.2S)² / (P + 0.8S)</code> với{' '}
                    <code className="text-sky-300">S = 25400/CN - 254</code>. Tính động theo mưa kịch bản mốc <strong>{sitrep.stage_id}</strong> (P = {stageRainMm} mm).
                  </p>
                </div>
                {liveMaxRain24h !== null && (
                  <span className="px-2.5 py-1 rounded-full bg-cyan-950/80 border border-cyan-700/60 text-[11px] text-cyan-300 font-mono">
                    Thực tế Open-Meteo 24h max: {liveMaxRain24h.toFixed(1)} mm
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-slate-300">Thượng Nguồn Đồi Núi (Khánh Vĩnh)</div>
                  <div className="text-xs text-slate-400">Lớp phủ rừng dốc • CN = 78, P = {stageRainMm} mm</div>
                  <div className="text-2xl font-bold text-sky-400">{scsMountain.runoff_ratio_pct.toFixed(1)}%</div>
                  <div className="text-[11px] text-slate-500">Tỷ lệ sinh dòng chảy mặt (Q = {scsMountain.runoff_mm.toFixed(1)} mm)</div>
                </div>
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-slate-300">Đồng Bằng &amp; Đô Thị (Nha Trang, Phan Rang)</div>
                  <div className="text-xs text-slate-400">Bê tông hóa cao • CN = 88, P = {stageRainMm} mm</div>
                  <div className="text-2xl font-bold text-amber-400">{scsUrban.runoff_ratio_pct.toFixed(1)}%</div>
                  <div className="text-[11px] text-slate-500">Tỷ lệ sinh dòng chảy mặt (Q = {scsUrban.runoff_mm.toFixed(1)} mm)</div>
                </div>
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-slate-300">Gia Tăng Lưu Lượng Đổ Về Hồ (ΔQ)</div>
                  <div className="text-xs text-slate-400">Tổng {reservoirAlerts.length} hồ trọng yếu (Mốc {sitrep.stage_id})</div>
                  <div className="text-2xl font-bold text-red-400">+{totalInflowSurgeM3s.toLocaleString()} m³/s</div>
                  <div className="text-[11px] text-slate-500">
                    {currentHour >= 12 ? 'Cảnh báo mở tràn xả lũ khẩn cấp' : currentHour >= 6 ? 'Chủ động hạ mực nước đón lũ' : 'Theo dõi lưu lượng về hồ'}
                  </div>
                </div>
              </div>

              {/* Bảng Cảnh Báo Lưu Lượng Nước Dồn Về Hồ Chứa (REQ-PRC-04) */}
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-sky-300">Cảnh Báo Lưu Lượng Nước Đổ Về Hồ Chứa Thủy Lợi (Mốc: {sitrep.stage_id})</span>
                  <span className="text-[11px] text-slate-400">Điều tiết theo quy trình liên hồ chứa</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] text-left">
                    <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800 font-semibold">
                      <tr>
                        <th className="py-2 px-3">Hồ Chứa</th>
                        <th className="py-2 px-3">Lưu Vực</th>
                        <th className="py-2 px-3">Dung Tích</th>
                        <th className="py-2 px-3">% Hiện Tại</th>
                        <th className="py-2 px-3">Q về Dự Báo</th>
                        <th className="py-2 px-3">Phương Án Điều Tiết</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {reservoirAlerts.map((res) => (
                        <tr key={res.id} className="hover:bg-sky-950/20 transition">
                          <td className="py-2.5 px-3 font-bold text-slate-200">{res.name}</td>
                          <td className="py-2.5 px-3 text-slate-400">{res.river}</td>
                          <td className="py-2.5 px-3 text-slate-300">{res.capacity_total_mcm}M m³</td>
                          <td className="py-2.5 px-3 font-semibold" style={{ color: res.capacity_current_pct > 85 ? '#ef4444' : res.capacity_current_pct > 75 ? '#f97316' : '#38bdf8' }}>
                            {res.capacity_current_pct}%
                          </td>
                          <td className="py-2.5 px-3 font-bold text-amber-300">+{res.inflow_surge_m3s} m³/s</td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              res.alert_level === 'emergency'
                                ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                                : res.alert_level === 'warning'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            }`}>
                              {res.spillway_action}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            );
          })()}

          {/* TAB 3: HẠ TẦNG NGUY CẤP & CHIA CẮT */}
          {activeTab === 'infra' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Danh mục trường học, bệnh viện &amp; tuyến giao thông nằm trong vùng ngập dự kiến:</span>
                <span className="font-bold text-sky-300">Tại mốc thời gian: {sitrep.stage_id}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Trường học */}
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sky-300 text-xs">Trường Học Trong Vùng Nguy Hiểm</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/20 text-amber-300">
                      {riskData.schools.length} cơ sở
                    </span>
                  </div>
                  <div className="space-y-2">
                    {riskData.schools.map((s) => (
                      <div key={s.id} className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs flex justify-between items-center">
                        <div>
                          <div className="font-semibold text-slate-200">{s.name}</div>
                          <div className="text-[11px] text-slate-400">{s.district} • Độ sâu: <span className="text-red-400 font-bold">{s.max_depth_m}m</span></div>
                        </div>
                        {onFlyToCoords && (
                          <button
                            onClick={() => onFlyToCoords(s.coords)}
                            className="p-1.5 rounded-lg bg-sky-900/60 hover:bg-sky-800 text-sky-300"
                            title="Bay đến vị trí"
                          >
                            <Compass className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tuyến đường bị chia cắt */}
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-red-400 text-xs">Tuyến Đường Bị Chia Cắt (Cấm Xe)</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-red-500/20 text-red-300">
                      {riskData.severed_roads.length} đoạn
                    </span>
                  </div>
                  <div className="space-y-2">
                    {riskData.severed_roads.map((r) => (
                      <div key={r.id} className="p-2.5 rounded-xl bg-red-950/30 border border-red-900/50 text-xs flex justify-between items-center">
                        <div>
                          <div className="font-semibold text-red-200">{r.name}</div>
                          <div className="text-[11px] text-slate-400">{r.hazard_status} (Độ sâu: {r.max_depth_m}m)</div>
                        </div>
                        {onFlyToCoords && (
                          <button
                            onClick={() => onFlyToCoords(r.coords)}
                            className="p-1.5 rounded-lg bg-red-900/60 hover:bg-red-800 text-red-300"
                            title="Bay đến vị trí chia cắt"
                          >
                            <Compass className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ĐIỂM SƠ TÁN & TÌM NƠI AN TOÀN */}
          {activeTab === 'shelters' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-900/60 space-y-3">
                <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs uppercase">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Thuật Toán Tìm Điểm Trú Ẩn Tham Khảo Gần Nhất (A* Evacuation Router)</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={testCoords}
                    onChange={(e) => setTestCoords(e.target.value)}
                    placeholder="Nhập tọa độ [lon, lat] ví dụ: 109.155, 12.285"
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                  <button
                    onClick={handleFindShelter}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white transition flex items-center justify-center gap-2"
                  >
                    <Compass className="w-4 h-4" />
                    <span>Tìm Nơi Trú Ẩn Gần Nhất</span>
                  </button>
                </div>
              </div>

              {nearestResult && (
                <div className="p-4 rounded-2xl bg-slate-900/90 border border-emerald-500/40 space-y-3 animate-in fade-in duration-200">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-xs text-emerald-400 font-bold uppercase tracking-wider">Điểm Trú Ẩn Đề Xuất</div>
                      <div className="text-base font-bold text-white">{nearestResult.shelter.name}</div>
                      <div className="text-xs text-slate-400">{nearestResult.shelter.address}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-base font-bold text-emerald-300">{nearestResult.distance_km} km</div>
                      <div className="text-[11px] text-slate-400">Khoảng cách đường chim bay</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-2">
                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <span className="text-slate-400">Cao trình tham khảo:</span>
                      <div className="font-bold text-emerald-400">{nearestResult.shelter.safe_elevation_m}m AMSL</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <span className="text-slate-400">Sức chứa:</span>
                      <div className="font-bold text-sky-400">{nearestResult.shelter.capacity_people.toLocaleString()} người</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <span className="text-slate-400">Thời gian đi bộ:</span>
                      <div className="font-bold text-amber-400">~{nearestResult.estimated_walk_min} phút</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <span className="text-slate-400">Điện thoại khẩn:</span>
                      <div className="font-bold text-slate-200">{nearestResult.shelter.contact_phone}</div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-900/50 text-xs text-emerald-200">
                    💡 <strong>Chỉ dẫn tham khảo theo mô hình:</strong> {nearestResult.evacuation_advice} (Chỉ dùng tham khảo nghiên cứu, luôn tuân theo lệnh sơ tán của chính quyền địa phương.)
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: BÁO CÁO SITREP */}
          {activeTab === 'sitrep' && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 font-mono text-xs space-y-3">
                <div className="text-center font-bold text-sky-300 border-b border-slate-800 pb-2">
                  BÁO CÁO TÁC CHIẾN TÌNH HÌNH LŨ LỤT (EMERGENCY SITREP SUMMARY)
                  <br />
                  <span className="text-[10px] text-slate-400 font-normal">Hệ Thống Mô Phỏng 3D FVM • Khánh Hòa - Ninh Thuận</span>
                </div>
                <div className="space-y-1 text-slate-300">
                  <div>• Mốc dự báo thời gian : <strong>{sitrep.stage_id} (+{sitrep.hour}h)</strong></div>
                  <div>• Tổng diện tích ngập : <strong>{sitrep.total_inundated_area_km2} km² ({sitrep.total_inundated_area_ha} ha)</strong></div>
                  <div>• Số hộ dân chịu tác động : <strong>{sitrep.total_affected_households.toLocaleString()} hộ ({sitrep.total_affected_population.toLocaleString()} người)</strong></div>
                  <div>• Độ sâu ngập tối đa : <strong>{sitrep.max_water_depth_m} mét</strong></div>
                  <div>• Tuyến đường bị chia cắt : <strong>{sitrep.severed_roads_count} tuyến (Bắc Nam &amp; Tỉnh lộ)</strong></div>
                  <div>• Cơ sở giáo dục/y tế nguy cấp: <strong>{sitrep.schools_submerged_count + sitrep.hospitals_at_risk_count} cơ sở</strong></div>
                  <div>• Diễn biến thủy văn : <strong>{sitrep.river_level_status}</strong></div>
                </div>

                <div className="flex gap-2 justify-end pt-3 border-t border-slate-800">
                  <button
                    onClick={() => {
                      const text = `BÁO CÁO MÔ PHỎNG TÌNH HUỐNG LŨ LỤT (FVM 3D - THAM KHẢO)
Mốc mô phỏng: ${sitrep.stage_id} (+${sitrep.hour}h)
Diện tích ngập: ${sitrep.total_inundated_area_km2} km² (${sitrep.total_inundated_area_ha} ha)
Hộ dân ảnh hưởng: ${sitrep.total_affected_households.toLocaleString()} hộ (${sitrep.total_affected_population.toLocaleString()} người)
Độ sâu cực đại: ${sitrep.max_water_depth_m}m
Đường bị chia cắt: ${sitrep.severed_roads_count} tuyến
Cơ sở giáo dục/y tế nguy cấp: ${sitrep.schools_submerged_count + sitrep.hospitals_at_risk_count} cơ sở
Thủy văn: ${sitrep.river_level_status}
${SIMULATION_SAFETY_NOTICE}`;
                      void safeCopyText(text).then((ok) => {
                        if (ok) {
                          setCopiedSitrep(true);
                          setTimeout(() => setCopiedSitrep(false), 2000);
                        }
                      });
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
                  >
                    {copiedSitrep ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <FileText className="w-3.5 h-3.5" />}
                    <span>{copiedSitrep ? 'Đã Sao Chép!' : 'Sao Chép Báo Cáo'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB MỚI (GIAI ĐOẠN 2): GLOFAS P25-P75 & ĐỐI CHỨNG DÂNG PHẲNG (CHÍNH) VS HAND */}
          {activeTab === 'glofas_hand' && (
            <div className="space-y-5">
              {/* Khối 1: Biểu đồ Lưu lượng GloFAS 30 ngày kèm Dải bất định p25–p75 & Chu kỳ lặp 1984–2026 */}
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-sky-800/60 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-sky-300 uppercase flex items-center gap-1.5">
                      <Activity className="w-4 h-4" />
                      <span>Lưu lượng GloFAS 5 km — Dải bất định (p25–p75) & Ngưỡng Chu kỳ lặp 1984–2026</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Lưu lượng mô phỏng từ Copernicus GloFAS v4 (không phải số liệu đo thực). Ngưỡng chu kỳ lặp tính bằng phân phối cực trị Gumbel 43 năm.
                    </p>
                  </div>
                  <select
                    value={selectedRiverId}
                    onChange={(e) => setSelectedRiverId(e.target.value)}
                    className="bg-slate-950 border border-sky-700/60 rounded-xl px-3 py-1.5 text-xs text-sky-100"
                  >
                    {(glofasData?.rivers || []).map((rv: any) => (
                      <option key={rv.id} value={rv.id}>
                        {rv.name}
                      </option>
                    ))}
                  </select>
                </div>

                {(() => {
                  const rv = (glofasData?.rivers || []).find((r: any) => r.id === selectedRiverId) || glofasData?.rivers?.[0];
                  if (!rv) {
                    return <div className="text-xs text-slate-400 py-4">Đang nạp chuỗi GloFAS 1984–2026 & ensemble p25–p75...</div>;
                  }
                  const ens = rv.ensemble_37d;
                  const times: string[] = ens?.time || [];
                  const p25: number[] = (ens?.p25 || []).map((v: any) => Number(v ?? 0));
                  const p75: number[] = (ens?.p75 || []).map((v: any) => Number(v ?? 0));
                  const med: number[] = (ens?.median || []).map((v: any) => Number(v ?? 0));
                  const mean: number[] = (ens?.mean || []).map((v: any) => Number(v ?? 0));
                  const rp = rv.return_periods_gumbel_m3s || {};
                  const yMax = Math.max(10, ...p75, ...mean, Number(rp.RP2 ?? 0) * 0.35);
                  const W = 680;
                  const H = 175;
                  const padL = 44;
                  const padR = 14;
                  const padT = 14;
                  const padB = 26;
                  const plotW = W - padL - padR;
                  const plotH = H - padT - padB;
                  const xAt = (i: number) => padL + (i / Math.max(1, times.length - 1)) * plotW;
                  const yAt = (v: number) => padT + plotH - Math.min(1, Math.max(0, v / yMax)) * plotH;

                  const bandPath =
                    times.length > 1
                      ? `M ${p75.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' L ')} L ${p25
                          .slice()
                          .reverse()
                          .map((v, ri) => `${xAt(times.length - 1 - ri).toFixed(1)},${yAt(v).toFixed(1)}`)
                          .join(' L ')} Z`
                      : '';
                  const medPath = med.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
                  const meanPath = mean.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');

                  return (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                        <div className="p-2 rounded-xl bg-slate-950/70 border border-slate-800">
                          <div className="text-[10px] text-slate-400">Chu kỳ 2 năm (RP2)</div>
                          <div className="font-mono font-bold text-amber-300">{rp.RP2} m³/s</div>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-950/70 border border-slate-800">
                          <div className="text-[10px] text-slate-400">Chu kỳ 5 năm (RP5)</div>
                          <div className="font-mono font-bold text-orange-400">{rp.RP5} m³/s</div>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-950/70 border border-slate-800">
                          <div className="text-[10px] text-slate-400">Chu kỳ 20 năm (RP20)</div>
                          <div className="font-mono font-bold text-rose-400">{rp.RP20} m³/s</div>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-950/70 border border-slate-800">
                          <div className="text-[10px] text-slate-400">Đỉnh 30 ngày (p50 / p75)</div>
                          <div className="font-mono font-bold text-cyan-300">
                            {rv.forecast_summary?.peak_median_30d_m3s} / {rv.forecast_summary?.peak_p75_30d_m3s}
                          </div>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-950/70 border border-slate-800">
                          <div className="text-[10px] text-slate-400">Max lịch sử 1984–2026</div>
                          <div className="font-mono font-bold text-white">{rv.historical_max_m3s} m³/s</div>
                        </div>
                      </div>

                      <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-2 overflow-x-auto">
                        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[520px] h-44">
                          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                            const y = padT + plotH * (1 - f);
                            return (
                              <g key={f}>
                                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#1e293b" strokeWidth="1" />
                                <text x={padL - 6} y={y + 3} textAnchor="end" fill="#94a3b8" fontSize="9">
                                  {(yMax * f).toFixed(0)}
                                </text>
                              </g>
                            );
                          })}
                          {bandPath && <path d={bandPath} fill="rgba(56, 189, 248, 0.28)" />}
                          {meanPath && <path d={meanPath} fill="none" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="4 3" />}
                          {medPath && <path d={medPath} fill="none" stroke="#38bdf8" strokeWidth="2.2" />}
                          {times.map((t, i) =>
                            i % 7 === 0 || i === times.length - 1 ? (
                              <text key={t} x={xAt(i)} y={H - 6} textAnchor="middle" fill="#94a3b8" fontSize="9">
                                {t.slice(5)}
                              </text>
                            ) : null
                          )}
                        </svg>
                        <div className="flex flex-wrap items-center gap-4 text-[10px] text-slate-400 px-2 pt-1">
                          <span className="flex items-center gap-1.5">
                            <span className="w-3 h-2.5 rounded-sm bg-sky-400/35 border border-sky-400/60 inline-block" />
                            Dải bất định p25–p75 (Ensemble)
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="w-3 h-0.5 bg-sky-400 inline-block" />
                            Trung vị (Median)
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="w-3 h-0.5 border-t border-dashed border-slate-400 inline-block" />
                            Trung bình (Mean)
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Khối 2: 4 Kịch bản chuẩn hóa & Đối chứng Đúng/Sai Dâng phẳng (Chính) vs HAND */}
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-emerald-800/50 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-emerald-300 uppercase flex items-center gap-1.5">
                      <Layers className="w-4 h-4" />
                      <span>4 Kịch bản chuẩn hóa & Đối chứng Đúng/Sai: Dâng phẳng (Chính) ↔ HAND</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Hiệu chuẩn trên ảnh vệ tinh Sentinel-1 SAR (Damrey 2017, đã loại trừ 128,87 km² mặt nước thường trực JRC).
                    </p>
                  </div>
                  <button
                    onClick={handleToggleAgreementLayer}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      showAgreementOverlay
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-slate-950 border-emerald-700/60 text-emerald-300 hover:bg-emerald-950/60'
                    }`}
                  >
                    {showAgreementOverlay ? '✓ Đang bật Bản đồ Sai khác 3 trạng thái trên 3D' : 'Bật Bản đồ Sai khác 3 trạng thái trên 3D'}
                  </button>
                </div>

                {/* Bộ điều khiển Dâng phẳng trực tiếp lên sa bàn 3D */}
                {onApplyPlanarScenario && (
                  <div className="p-3 rounded-xl bg-slate-950/80 border border-sky-700/40 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-sky-200">
                        Điều khiển Dâng phẳng (Chính) trực tiếp trên Sa bàn 3D:
                        <strong className="ml-1.5 font-mono text-cyan-300">WSE = {planarSliderWse.toFixed(1)} m</strong>
                      </span>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={planarEnforceConn}
                            onChange={(e) => {
                              const next = e.target.checked;
                              setPlanarEnforceConn(next);
                              onApplyPlanarScenario({
                                planarWaterLevel_m: planarSliderWse,
                                enforceConnectivity: next,
                                coastalTideOffset_m: planarIncludeTide ? (crossCheckData?.meta?.coastal_tide_offset_used_m ?? 0.56) : 0,
                              });
                            }}
                          />
                          <span>Lọc nối thông 2-Pass</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={planarIncludeTide}
                            onChange={(e) => {
                              const next = e.target.checked;
                              setPlanarIncludeTide(next);
                              onApplyPlanarScenario({
                                planarWaterLevel_m: planarSliderWse,
                                enforceConnectivity: planarEnforceConn,
                                coastalTideOffset_m: next ? (crossCheckData?.meta?.coastal_tide_offset_used_m ?? 0.56) : 0,
                              });
                            }}
                          />
                          <span>+ Triều Marine</span>
                        </label>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={1.0}
                        max={12.0}
                        step={0.2}
                        value={planarSliderWse}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setPlanarSliderWse(val);
                          onApplyPlanarScenario({
                            planarWaterLevel_m: val,
                            handCrossCheckRise_m: Number(Math.max(1.0, val * 0.63).toFixed(1)),
                            enforceConnectivity: planarEnforceConn,
                            coastalTideOffset_m: planarIncludeTide ? (crossCheckData?.meta?.coastal_tide_offset_used_m ?? 0.56) : 0,
                          });
                        }}
                        className="flex-1 accent-cyan-400"
                      />
                      <button
                        onClick={() =>
                          onApplyPlanarScenario({
                            planarWaterLevel_m: undefined,
                            handCrossCheckRise_m: undefined,
                            coastalTideOffset_m: 0,
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300"
                        title="Trở về chế độ thủy lực theo giờ lũ"
                      >
                        Đặt lại
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(crossCheckData?.standardized_scenarios || []).map((sc: any) => (
                        <button
                          key={sc.id}
                          onClick={() => {
                            setPlanarSliderWse(sc.planar_wse_m);
                            onApplyPlanarScenario({
                              planarWaterLevel_m: sc.planar_wse_m,
                              handCrossCheckRise_m: sc.hand_ref_h_m,
                              enforceConnectivity: planarEnforceConn,
                              coastalTideOffset_m: planarIncludeTide ? (sc.coastal_tide_offset_m ?? 0.56) : 0,
                            });
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                            Math.abs(planarSliderWse - sc.planar_wse_m) < 0.05
                              ? 'bg-cyan-600 border-cyan-400 text-white'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-500/60'
                          }`}
                        >
                          Áp dụng {sc.id} (WSE {sc.planar_wse_m} m)
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {crossCheckData?.damrey_2017_calibration_summary && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                    <div className="p-3 rounded-xl bg-sky-950/50 border border-sky-600/50">
                      <div className="text-[10px] text-sky-300 font-bold uppercase">1. Dâng phẳng + Nối thông [CHÍNH]</div>
                      <div className="font-mono text-base font-extrabold text-white mt-0.5">
                        F1 = {crossCheckData.damrey_2017_calibration_summary.planar_connected_primary.f1} · IoU = {crossCheckData.damrey_2017_calibration_summary.planar_connected_primary.iou}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        WSE hiệu chuẩn = {crossCheckData.damrey_2017_calibration_summary.planar_connected_primary.wse_m} m (+ Triều Marine)
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-700">
                      <div className="text-[10px] text-slate-300 font-bold uppercase">2. Dâng phẳng thuần (Chưa lọc nối thông)</div>
                      <div className="font-mono text-base font-extrabold text-slate-200 mt-0.5">
                        F1 = {crossCheckData.damrey_2017_calibration_summary.planar_raw.f1} · IoU = {crossCheckData.damrey_2017_calibration_summary.planar_raw.iou}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Dễ phát sinh ngập ảo tại hố trũng cô lập
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-purple-950/40 border border-purple-700/50">
                      <div className="text-[10px] text-purple-300 font-bold uppercase">3. HAND thuần [ĐỐI CHỨNG ĐÚNG/SAI]</div>
                      <div className="font-mono text-base font-extrabold text-purple-200 mt-0.5">
                        F1 = {crossCheckData.damrey_2017_calibration_summary.hand_reference.f1} · IoU = {crossCheckData.damrey_2017_calibration_summary.hand_reference.iou}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        h = {crossCheckData.damrey_2017_calibration_summary.hand_reference.h_ref_m} m • Bắt tốt vùng dốc thượng lưu
                      </div>
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto rounded-xl border border-slate-800">
                  <table className="w-full text-[11px] text-left">
                    <thead className="bg-slate-950 text-slate-400 uppercase text-[10px]">
                      <tr>
                        <th className="px-3 py-2">Kịch bản chuẩn</th>
                        <th className="px-2.5 py-2 font-mono">Q / Q_RP5</th>
                        <th className="px-2.5 py-2 font-mono">WSE chính</th>
                        <th className="px-2.5 py-2 font-mono text-emerald-300">Đồng thuận</th>
                        <th className="px-2.5 py-2 font-mono text-amber-300">Chỉ Dâng phẳng (FP)</th>
                        <th className="px-2.5 py-2 font-mono text-purple-300">Chỉ HAND dốc (FN)</th>
                        <th className="px-2.5 py-2 font-mono">IoU đồng bằng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 bg-slate-950/40">
                      {(crossCheckData?.standardized_scenarios || []).map((sc: any) => (
                        <tr key={sc.id} className="hover:bg-slate-900/60">
                          <td className="px-3 py-2 font-semibold text-slate-200">{sc.label}</td>
                          <td className="px-2.5 py-2 font-mono text-sky-300">{sc.q_ratio_to_rp5}×</td>
                          <td className="px-2.5 py-2 font-mono text-white">{sc.planar_wse_m} m</td>
                          <td className="px-2.5 py-2 font-mono text-emerald-300">{sc.three_state_breakdown.state_1_agree_flooded_km2} km²</td>
                          <td className="px-2.5 py-2 font-mono text-amber-300">{sc.three_state_breakdown.state_2_planar_only_fp_risk_km2} km²</td>
                          <td className="px-2.5 py-2 font-mono text-purple-300">{sc.three_state_breakdown.state_3_hand_only_fn_slope_km2} km²</td>
                          <td className="px-2.5 py-2 font-mono text-cyan-300">{sc.planar_vs_hand_coastal_lowland.iou}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB GIAI ĐOẠN 4: NHẬT KÝ CẬP NHẬT TỰ ĐỘNG 3 GIỜ (GITHUB ACTIONS + ML-3 + HYSTERESIS) */}
          {activeTab === 'auto_history' && (
            <div className="space-y-4 text-xs">
              {!warningsLive ? (
                <div className="text-slate-400 py-8 text-center">Đang nạp dữ liệu trạng thái tự động 3 giờ (/data/warnings.json)...</div>
              ) : (
                <>
                  <div className="p-4 rounded-2xl bg-slate-900/80 border border-sky-800/60 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-sky-300 uppercase">
                          Vận hành tự động mỗi 3 giờ (GitHub Actions + {warningsLive.ml3_engine === 'lgbm_platt' ? 'ML-3 LightGBM 160 cây & Platt Sigmoid' : 'ML-3 Hiệu chuẩn'} + Chống nhấp nháy)
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {warningsLive.hysteresis_policy}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void refreshWarningsData(true)}
                          disabled={isRefreshingWarnings}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-[11px] font-bold transition disabled:opacity-60"
                          title="Làm mới dữ liệu cảnh báo ngay (Phím tắt: Ctrl + Shift + ~)"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingWarnings ? 'animate-spin' : ''}`} />
                          <span>{isRefreshingWarnings ? 'Đang làm mới...' : 'Làm mới (Ctrl+Shift+~)'}</span>
                        </button>
                        {warningsLive.is_stale && (
                          <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold">
                            Dữ liệu cũ lúc {warningsLive.updated_at_vn}
                          </span>
                        )}
                        <span
                          className="px-3 py-1 rounded-full text-[11px] font-bold border"
                          style={{
                            borderColor: warningsLive.overall_color,
                            color: warningsLive.overall_color,
                            backgroundColor: 'rgba(15, 23, 42, 0.8)',
                          }}
                        >
                          Mức {warningsLive.overall_level} • {warningsLive.overall_label}
                        </span>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Cập nhật gần nhất: <strong className="font-mono text-cyan-300">{warningsLive.updated_at_vn}</strong> • Chu kỳ: mỗi {warningsLive.cadence_hours} giờ
                      {warningsLive.ml3_engine && (
                        <span className="ml-2 text-indigo-300 font-mono">• Engine: {warningsLive.ml3_engine}</span>
                      )}
                      {lastManualRefreshText && (
                        <span className="ml-2 text-emerald-300">• Đã nạp mới lúc {lastManualRefreshText}</span>
                      )}
                    </div>
                    {warningsLive.is_stale && (
                      <div className="p-2.5 rounded-xl bg-amber-950/60 border border-amber-500/50 text-amber-200 text-[11px] flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <strong>Cảnh báo dữ liệu cũ (Stale Fallback):</strong> Lần cập nhật gần nhất gặp lỗi API (
                          <code className="text-amber-100">{warningsLive.stale_reason || 'Không rõ nguyên nhân'}</code>). Đang giữ nguyên bản ghi hợp lệ lúc{' '}
                          <strong>{warningsLive.updated_at_vn}</strong>.
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 4 Lưu vực theo 4 mức chuẩn + Dâng phẳng + Đối chứng HAND */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(warningsLive.basins || []).map((b: any) => (
                      <div key={b.id} className="p-3.5 rounded-2xl bg-slate-950/75 border border-slate-800 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-bold text-slate-100">{b.name}</div>
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 border"
                            style={{ borderColor: b.color, color: b.color }}
                          >
                            Mức {b.warning_level} • {b.warning_label}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-slate-900/70 p-2 rounded-xl">
                          <div>Xác suất ML-3 (72h): <strong className="text-cyan-300">{b.ml3_flood_prob_72h_pct}%</strong></div>
                          <div>Mưa 24h / 72h: <strong className="text-sky-300">{b.metrics.rain_next_24h_mm} / {b.metrics.rain_next_72h_mm} mm</strong></div>
                          <div>GloFAS p25–p75: <strong className="text-indigo-300">{b.metrics.glofas_p25_72h_m3s}–{b.metrics.glofas_p75_72h_m3s} m³/s</strong></div>
                          <div>Dâng phẳng / Triều: <strong className="text-emerald-300">{b.planar_flood_scenario.planar_wse_m}m (+{b.planar_flood_scenario.marine_tide_peak_m}m)</strong></div>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span>Hysteresis: <strong className="text-slate-300">{b.hysteresis_status}</strong></span>
                          <span>Đồng thuận HAND: <strong className="text-emerald-300">{b.planar_flood_scenario.hand_crosscheck_agreement_pct}%</strong></span>
                        </div>
                        <p className="text-[11px] text-slate-300">{b.advice_vi}</p>
                      </div>
                    ))}
                  </div>

                  {/* Bảng Lịch sử chạy tự động */}
                  <div className="p-4 rounded-2xl bg-slate-950/75 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-200 uppercase text-[11px]">
                        Lịch sử cập nhật định kỳ ({warningsHistory?.meta?.total_runs_recorded ?? 0} chu kỳ đã ghi nhận)
                      </span>
                      <span className="text-[10px] text-slate-400">Tệp nguồn: /data/warnings_history.json</span>
                    </div>
                    <div className="overflow-x-auto rounded-xl border border-slate-800 max-h-56 overflow-y-auto">
                      <table className="w-full text-[11px] text-left">
                        <thead className="bg-slate-900 text-slate-400 text-[10px] uppercase sticky top-0">
                          <tr>
                            <th className="px-3 py-1.5">Thời điểm (VN)</th>
                            <th className="px-2.5 py-1.5">Mức toàn tỉnh</th>
                            <th className="px-2.5 py-1.5 font-mono">Max Xác suất ML-3</th>
                            <th className="px-2.5 py-1.5 font-mono">Max Mưa 24h</th>
                            <th className="px-2.5 py-1.5 font-mono">Max Q / Q_RP5</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/80">
                          {[...(warningsHistory?.runs || [])].reverse().slice(0, 30).map((run: any) => (
                            <tr key={run.slot_vn} className="hover:bg-slate-900/50">
                              <td className="px-3 py-1.5 font-mono text-slate-200">{run.timestamp_vn}</td>
                              <td className="px-2.5 py-1.5 font-semibold text-emerald-300">Mức {run.overall_level} ({run.overall_label})</td>
                              <td className="px-2.5 py-1.5 font-mono text-cyan-300">{run.max_prob_72h_pct}%</td>
                              <td className="px-2.5 py-1.5 font-mono text-sky-300">{run.max_rain_24h_mm} mm</td>
                              <td className="px-2.5 py-1.5 font-mono text-indigo-300">{run.max_glofas_ratio_rp5}×</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 6: ĐỐI CHIẾU VỆ TINH SENTINEL-1 SAR (REQ-EXT-04) */}
          {activeTab === 'satellite' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-cyan-950/40 border border-cyan-900/60 space-y-1">
                <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs uppercase">
                  <Satellite className="w-4 h-4" />
                  <span>Kho Vết Lũ Vệ Tinh Radar Sentinel-1 RTC 10 m (8 Trận Lũ Lịch Sử 2016–2025)</span>
                </div>
                <p className="text-xs text-slate-400">
                  Dữ liệu thực đo từ Microsoft Planetary Computer STAC (ESA Copernicus Sentinel-1 IW GRD Radiometrically Terrain Corrected, phân giải gốc 10 m, đã loại nước thường trực JRC ≥ 50%).
                </p>
              </div>

              {s1MultiEvent?.meta && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-cyan-800/50">
                      <div className="text-[11px] text-slate-400">Số trận lũ Sentinel-1 RTC</div>
                      <div className="text-lg font-bold text-cyan-300">{s1MultiEvent.meta.events_processed} trận</div>
                      <div className="text-[10px] text-slate-500">Giai đoạn 2016–2025</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-[11px] text-slate-400">Tổng vùng từng ngập (Union)</div>
                      <div className="text-lg font-bold text-sky-400">{s1MultiEvent.meta.union_any_flood_km2} km²</div>
                      <div className="text-[10px] text-slate-500">Đã lọc JRC ≥ 50% &amp; dốc</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-[11px] text-slate-400">Ngập lặp lại ≥ 2 trận</div>
                      <div className="text-lg font-bold text-amber-300">{s1MultiEvent.meta.recurrent_ge2_flood_km2} km²</div>
                      <div className="text-[10px] text-slate-500">Vùng trũng rủi ro cao mãn tính</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-[11px] text-slate-400">Độ phân giải gốc</div>
                      <div className="text-lg font-bold text-emerald-400">10 m RTC</div>
                      <div className="text-[10px] text-slate-500">Khớp lưới 92,8 m toàn tỉnh</div>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-cyan-300">Chi Tiết 8 Trận Lũ Lịch Sử Khánh Hòa (Sentinel-1 RTC 10 m)</span>
                      <span className="text-[10px] text-slate-400 font-mono">/data/flood/sentinel1_multi_event_summary.json</span>
                    </div>
                    <div className="overflow-x-auto rounded-xl border border-slate-800">
                      <table className="w-full text-[11px] text-left">
                        <thead className="bg-slate-950 text-slate-400 text-[10px] uppercase">
                          <tr>
                            <th className="px-2.5 py-2">Mã trận</th>
                            <th className="px-2.5 py-2">Sự kiện</th>
                            <th className="px-2 py-2 font-mono">Đỉnh lũ</th>
                            <th className="px-2 py-2 font-mono">Ảnh SAR</th>
                            <th className="px-2 py-2 font-mono">Quỹ đạo</th>
                            <th className="px-2 py-2 font-mono text-cyan-300">Ngập SAR (km²)</th>
                            <th className="px-2 py-2 font-mono">10 m Nha Trang</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/80 bg-slate-950/40">
                          {(s1MultiEvent.events || []).map((ev: any) => (
                            <tr key={ev.event_id} className="hover:bg-slate-900/60">
                              <td className="px-2.5 py-1.5 font-mono font-bold text-sky-300 whitespace-nowrap">{ev.event_id}</td>
                              <td className="px-2.5 py-1.5 text-slate-200">{ev.name}</td>
                              <td className="px-2 py-1.5 font-mono text-slate-300 whitespace-nowrap">{ev.peak_date}</td>
                              <td className="px-2 py-1.5 font-mono text-slate-400 whitespace-nowrap">{ev.sar_flood_date}</td>
                              <td className="px-2 py-1.5 font-mono text-slate-400">O{ev.relative_orbit}</td>
                              <td className="px-2 py-1.5 font-mono font-bold text-cyan-300">{ev.flooded_area_km2} km²</td>
                              <td className="px-2 py-1.5 font-mono">
                                {ev.raw_10m_nhatrang?.exported ? (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px]">
                                    GeoTIFF 10m ({ev.raw_10m_nhatrang.raw_water_change_km2} km²)
                                  </span>
                                ) : (
                                  <span className="text-slate-500">Toàn tỉnh 90m</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}

              <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-200">Đối Chiếu Sơ Bộ Kịch Bản Mô Phỏng (+{sitrep.hour}h) với Vết Lũ Damrey 2017</span>
                  <span className="text-[10px] text-amber-300 font-mono">Tham chiếu sơ bộ • IoU hình học thực đo: ~23,9%</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                    <span className="text-slate-400 block">Mô phỏng (+{sitrep.hour}h)</span>
                    <strong className="font-mono text-sky-400">{satMetrics.predicted_extent_km2} km²</strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                    <span className="text-slate-400 block">Tỷ số diện tích min/max</span>
                    <strong className="font-mono text-amber-300">{satMetrics.intersection_over_union_pct}%</strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                    <span className="text-slate-400 block">Báo động giả (FAR)</span>
                    <strong className="font-mono text-slate-200">{satMetrics.false_alarm_rate_pct}%</strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                    <span className="text-slate-400 block">Bỏ sót (MDR)</span>
                    <strong className="font-mono text-slate-200">{satMetrics.missed_detection_rate_pct}%</strong>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-cyan-950/30 border border-cyan-900/50 text-cyan-200 text-[11px]">
                  📡 <strong>Ghi chú khoa học:</strong> Chỉ số kiểm định hình học pixel-by-pixel độc lập (F1, IoU, ROC-AUC, PR-AUC) trên 8 trận Sentinel-1 RTC 10 m được trình bày chi tiết tại <strong>GeoAI Workbench → Tab Bộ 3 ML</strong>.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-sky-900/60 bg-sky-950/40 text-xs text-slate-400">
          <div>Lưới DEM 123,7 m • Lưới thủy lực HAND 92,8 m • Mô phỏng tham khảo</div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-bold text-white transition"
          >
            Đóng Bảng Điều Khiển
          </button>
        </div>
      </div>
    </ModalDialog>
  );
};
