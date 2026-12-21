import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import {
  Mountain,
  CheckCircle2,
  Compass,
  ShieldCheck,
  Activity,
  Waves,
  Radio,
  CloudSun
} from 'lucide-react';
import { SimulationSafetyDisclaimer } from './components/SimulationSafetyDisclaimer';
import { ElevationService, DemGridPayload } from './data/repositories/DemRepository';
import { TerrainMapEngine } from './components/TerrainMapEngine';
import { TelemetryStreamService, ReservoirTelemetry } from './data/repositories/HydrologyRepository';

// Lazy loading các module phụ để tối ưu bundle ban đầu
const HydrologyDashboard = lazy(() =>
  import('./components/HydrologyDashboard').then((m) => ({ default: m.HydrologyDashboard }))
);
const ReservoirDetailModal = lazy(() =>
  import('./components/ReservoirDetailModal').then((m) => ({ default: m.ReservoirDetailModal }))
);
const RiverEditorStudioPage = lazy(() =>
  import('./components/RiverEditorStudioPage').then((m) => ({ default: m.RiverEditorStudioPage }))
);

export default function App() {
  const [demData, setDemData] = useState<DemGridPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // App Navigation Tabs: Chỉ giữ 2 tab nghiệp vụ chuẩn theo KE_HOACH_TRIEN_KHAI
  const [currentAppTab, setCurrentAppTab] = useState<'map3d' | 'hydrology' | 'river_studio'>('map3d');

  // Flight Coordinates State
  const [targetFlightCoords, setTargetFlightCoords] = useState<{ coords: [number, number]; name?: string } | null>(null);

  // Active Reservoir Modal State
  const [activeReservoirModal, setActiveReservoirModal] = useState<ReservoirTelemetry | null>(null);

  // Live ML-3 Flood Risk Snapshot (/data/warnings.json) hiển thị trực tiếp trên thanh đầu trang
  const [liveWarning, setLiveWarning] = useState<{
    overall_level: number;
    overall_label: string;
    overall_color: string;
    updated_at_vn: string;
    is_stale?: boolean;
    stale_reason?: string | null;
    ml3_engine?: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const loadLiveWarning = () => {
      fetch('/data/warnings.json')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && d && typeof d.overall_level === 'number') {
            setLiveWarning(d);
          }
        })
        .catch(() => {});
    };
    loadLiveWarning();

    const onWarningsUpdated = (evt: Event) => {
      const detail = (evt as CustomEvent).detail;
      if (detail && typeof detail.overall_level === 'number') {
        setLiveWarning(detail);
      } else {
        loadLiveWarning();
      }
    };
    window.addEventListener('fvm:warnings-updated', onWarningsUpdated);
    return () => {
      active = false;
      window.removeEventListener('fvm:warnings-updated', onWarningsUpdated);
    };
  }, []);

  const handleOpenLiveWarnings = () => {
    setCurrentAppTab('map3d');
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('fvm:open-live-warnings'));
    }, 30);
  };

  useEffect(() => {
    async function loadData() {
      try {
        // Giải mã lưới DEM 123,7m (2,34 MB) trong Web Worker + Cache IndexedDB (0-copy Transferable)
        const service = ElevationService.getInstance();
        const data = await service.loadGridViaWorker('/data/khanhhoa_ninhthuan_dem_grid.json');
        setDemData(data);

        // Initialize Telemetry Stream Service
        const telemetryService = TelemetryStreamService.getInstance();
        await telemetryService.initialize();

        setLoading(false);
      } catch (err: unknown) {
        console.error(err);
        setError(err instanceof Error ? err.message : 'Lỗi không xác định khi nạp dữ liệu');
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const handleFlyTo = (coords: [number, number], name?: string) => {
    setTargetFlightCoords({ coords, name });
    setCurrentAppTab('map3d');
  };

  // Tự động hot-reload bản đồ chính khi chuyển từ tab khác (đặc biệt là River Studio) quay về Bản Đồ 3D
  const prevAppTabRef = useRef<'map3d' | 'hydrology' | 'river_studio'>(currentAppTab);
  useEffect(() => {
    if (currentAppTab === 'map3d' && prevAppTabRef.current !== 'map3d') {
      window.dispatchEvent(new CustomEvent('fvm:apply-river-to-main', { detail: { force: true, timestamp: Date.now() } }));
    }
    prevAppTabRef.current = currentAppTab;
  }, [currentAppTab]);

  if (loading) {
    return (
      <div className="flex h-[100dvh] w-full items-center justify-center bg-slate-950 p-4">
        <div className="flex flex-col items-center gap-4 glass-panel p-6 sm:p-8 rounded-3xl max-w-md text-center">
          <div className="flex flex-col items-center gap-3">
            <img
              src="/fvm-logo-dark.png"
              alt="FVM 3D Logo"
              className="w-16 h-16 rounded-2xl object-cover border border-cyan-400/30 shadow-lg shadow-cyan-500/20"
            />
            <div className="w-8 h-8 border-[3px] border-cyan-500 border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-cyan-300 font-medium tracking-wide text-sm sm:text-base">
            Đang khởi tạo 3D Terrain Engine, Biểu Tượng Nổi 3D & Dữ Liệu Viễn Trắc Thủy Văn...
          </p>
          <span className="text-xs text-slate-400">Tỉnh Khánh Hòa (8.500+ km² • 32 Điểm Quan Trắc)</span>
        </div>
      </div>
    );
  }

  if (error || !demData) {
    return (
      <div className="flex h-[100dvh] w-full items-center justify-center bg-slate-950 p-4 sm:p-6">
        <div className="glass-panel p-6 sm:p-8 rounded-3xl border-rose-500/30 max-w-lg text-center">
          <h2 className="text-xl font-bold text-rose-400 mb-2">Lỗi Nạp Dữ Liệu</h2>
          <p className="text-slate-300 text-sm mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-500 rounded-xl text-sm font-medium transition"
          >
            Thử Lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      {/* ── Compact Operational Header (tự giãn nhẹ khi bật chữ lớn trợ năng) ── */}
      <header className="min-h-12 py-1 flex-shrink-0 glass-panel border-b border-white/10 px-2.5 sm:px-4 flex flex-wrap items-center justify-between gap-2 sm:gap-3 z-40 bg-slate-950/90 backdrop-blur-md">
        {/* Left: Brand Identity */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-xl overflow-hidden border border-cyan-400/30 shadow-md shadow-cyan-500/20 shrink-0 bg-[#083446]">
            <img
              src="/fvm-logo-dark.png"
              alt="FVM 3D Logo"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex items-center gap-2">
            <h1 className="text-xs sm:text-sm font-extrabold tracking-tight text-white flex items-center gap-1.5 whitespace-nowrap">
              <span>FVM 3D</span>
              <span className="text-cyan-400 font-semibold hidden sm:inline">SYSTEM</span>
            </h1>
            <span className="hidden md:inline-flex px-2 py-0.5 text-[10px] font-bold rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-700/60 font-mono">
              Tỉnh Khánh Hòa
            </span>
          </div>
        </div>

        {/* Center: Main Navigation Tab Switcher */}
        <div className="flex items-center p-0.5 sm:p-1 rounded-xl bg-slate-900/90 border border-slate-800 shadow-inner shrink-0">
          <button
            onClick={() => setCurrentAppTab('map3d')}
            className={`px-1.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-all whitespace-nowrap shrink-0 ${
              currentAppTab === 'map3d'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Mountain className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Bản Đồ</span>
            <span className="hidden sm:inline">Bản Đồ 3D</span>
          </button>

          <button
            onClick={() => setCurrentAppTab('hydrology')}
            className={`px-1.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-all whitespace-nowrap shrink-0 ${
              currentAppTab === 'hydrology'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Giám Sát</span>
            <span className="hidden sm:inline">Bảng Giám Sát</span>
          </button>

          <button
            onClick={() => setCurrentAppTab('river_studio')}
            className={`px-1.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-all whitespace-nowrap shrink-0 ${
              currentAppTab === 'river_studio'
                ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-md shadow-sky-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Waves className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Studio</span>
            <span className="hidden sm:inline">River Studio</span>
          </button>
        </div>

        {/* Right: Operational Status Ticker */}
        <div className="flex items-center gap-1.5 sm:gap-2 text-xs shrink-0">
          {liveWarning && (
            <button
              type="button"
              onClick={handleOpenLiveWarnings}
              className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition hover:brightness-110 cursor-pointer ${
                liveWarning.is_stale
                  ? 'bg-amber-950/60 border-amber-500/60 text-amber-300'
                  : liveWarning.overall_level >= 3
                    ? 'bg-red-950/70 border-red-500/70 text-red-200 animate-pulse'
                    : liveWarning.overall_level === 2
                      ? 'bg-orange-950/60 border-orange-500/60 text-orange-200'
                      : liveWarning.overall_level === 1
                        ? 'bg-yellow-950/50 border-yellow-500/60 text-yellow-200'
                        : 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300'
              }`}
              title={
                liveWarning.is_stale
                  ? `Cảnh báo ML-3 đang dùng dữ liệu cũ lúc ${liveWarning.updated_at_vn} (${liveWarning.stale_reason || 'API tạm gián đoạn'}). Nhấn để xem chi tiết & làm mới.`
                  : `Trạng thái lũ tự động ML-3 (${liveWarning.ml3_engine || 'lgbm_platt'}) cập nhật ${liveWarning.updated_at_vn}. Nhấn để mở bảng chi tiết 4 lưu vực.`
              }
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: liveWarning.is_stale ? '#f59e0b' : liveWarning.overall_color }}
              />
              <span className="sm:hidden font-mono">
                {liveWarning.is_stale ? 'ML-3 Cũ' : `ML-3 M${liveWarning.overall_level}`}
              </span>
              <span className="hidden sm:inline whitespace-nowrap">
                {liveWarning.is_stale
                  ? `ML-3: Dữ liệu cũ (${liveWarning.updated_at_vn.slice(0, 16)})`
                  : `ML-3: Mức ${liveWarning.overall_level} • ${liveWarning.overall_label}`}
              </span>
            </button>
          )}
          <div className="hidden 2xl:flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-800 text-[11px]">
              <Radio className="w-3 h-3 text-cyan-400" />
              <span className="text-slate-400">Quan trắc:</span>
              <span className="font-semibold text-slate-200">32 Trạm</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-800 text-[11px]">
              <Waves className="w-3 h-3 text-indigo-400" />
              <span className="text-slate-400">10 Hồ:</span>
              <span className="font-semibold text-indigo-300">568M m³</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-950/40 border border-cyan-800/50 text-[11px] text-cyan-300">
              <CloudSun className="w-3 h-3 text-cyan-400" />
              <span>Open-Meteo Live</span>
            </div>
            <div
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-950/40 border border-emerald-800/50 text-[11px] text-emerald-300"
              title="Dữ liệu nguồn: FABDEM v1.2 (CC BY-NC-SA 4.0), NASADEM, GEBCO 2026, RiverATLAS, Sentinel-1 (ESA Copernicus), Open-Meteo, Esri/Google/EOX. Chỉ phục vụ nghiên cứu & giáo dục."
            >
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              <span>FABDEM (CC BY-NC-SA) • Sentinel-1</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 bg-emerald-950/50 px-2 py-1 rounded-lg border border-emerald-800/60 font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="hidden sm:inline">Trực tiếp</span>
          </div>
        </div>
      </header>

      {/* ── Main Viewport Area (100% Fullscreen, Zero Scroll Trap) ── */}
      <main className="flex-1 w-full h-full relative overflow-hidden">
        {/* VIEW 1: 3D MAP ENGINE (Duy trì gắn kết trong DOM để không unmount WebGL) */}
        <div
          className={`absolute inset-0 w-full h-full transition-opacity duration-200 ${
            currentAppTab === 'map3d'
              ? 'opacity-100 z-10 pointer-events-auto'
              : 'opacity-0 z-0 pointer-events-none'
          }`}
        >
          <TerrainMapEngine
            targetCoordinates={targetFlightCoords}
            onOpenReservoirDetail={(res) => setActiveReservoirModal(res)}
          />
        </div>

        {/* VIEW 2: HYDROLOGY UNIFIED DASHBOARD */}
        <div
          className={`absolute inset-0 w-full h-full overflow-y-auto overflow-x-hidden bg-slate-950/95 backdrop-blur-xl p-3 sm:p-6 transition-opacity duration-200 ${
            currentAppTab === 'hydrology'
              ? 'opacity-100 z-20 pointer-events-auto'
              : 'opacity-0 z-0 pointer-events-none'
          }`}
        >
          <div className="max-w-7xl mx-auto space-y-4 sm:space-y-6">
            {/* KPI Summary Cards trong Tab Giám Sát */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="glass-panel p-4 rounded-2xl border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 font-medium">Phạm Vi Địa Lý</p>
                  <h3 className="text-xl font-bold text-white mt-1">8.500+ km²</h3>
                  <p className="text-[11px] text-cyan-400 mt-0.5">Hành lang ven biển 490+ km</p>
                </div>
                <div className="p-3 bg-cyan-950/50 border border-cyan-800/40 rounded-2xl">
                  <Compass className="w-5 h-5 text-cyan-400" />
                </div>
              </div>

              <div className="glass-panel p-4 rounded-2xl border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 font-medium">Trạm Thủy Văn & Hồ Đập</p>
                  <h3 className="text-xl font-bold text-white mt-1">32 Điểm Đo</h3>
                  <p className="text-[11px] text-emerald-400 mt-0.5">Biểu tượng nổi 3D & Thân neo cắm đất</p>
                </div>
                <div className="p-3 bg-emerald-950/50 border border-emerald-800/40 rounded-2xl">
                  <Radio className="w-5 h-5 text-emerald-400" />
                </div>
              </div>

              <div className="glass-panel p-4 rounded-2xl border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 font-medium">Tổng Trữ Lượng 10 Hồ</p>
                  <h3 className="text-xl font-bold text-white mt-1">568+ Triệu m³</h3>
                  <p className="text-[11px] text-cyan-400 mt-0.5">Sông Than, Sông Sắt, Đá Bàn, Suối Dầu</p>
                </div>
                <div className="p-3 bg-indigo-950/50 border border-indigo-800/40 rounded-2xl">
                  <Waves className="w-5 h-5 text-indigo-400" />
                </div>
              </div>

              <div className="glass-panel p-4 rounded-2xl border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 font-medium">Đơn Vị Hành Chính</p>
                  <h3 className="text-xl font-bold text-white mt-1">65 ĐVHC Cấp Xã</h3>
                  <p className="text-[11px] text-emerald-400 mt-0.5">48 Xã • 16 Phường • 1 Đặc Khu</p>
                </div>
                <div className="p-3 bg-purple-950/50 border border-purple-800/40 rounded-2xl">
                  <ShieldCheck className="w-5 h-5 text-purple-400" />
                </div>
              </div>
            </div>

            {/* Bảng Giám Sát Chi Tiết */}
            <Suspense fallback={
              <div className="glass-panel p-12 rounded-3xl flex items-center justify-center">
                <div className="flex items-center gap-3 text-cyan-400">
                  <div className="w-5 h-5 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs font-medium">Đang tải bảng giám sát thủy văn...</span>
                </div>
              </div>
            }>
              <HydrologyDashboard
                onFlyToPoint={handleFlyTo}
                onSelectReservoir={(res) => setActiveReservoirModal(res)}
              />
            </Suspense>

            <SimulationSafetyDisclaimer variant="banner" className="mb-2" />
            <footer className="border-t border-slate-800/80 pt-4 pb-2 text-center text-xs text-slate-500 space-y-1">
              <div>FVM 3D System • Hệ thống Bản Đồ 3D Thủy Văn &amp; Địa Hình Tỉnh Khánh Hòa (Phục vụ nghiên cứu &amp; giáo dục, không thay thế bản tin KTTV chính thức)</div>
              <div className="text-[11px] text-slate-500">
                Nguồn dữ liệu &amp; bản quyền: FABDEM v1.2 (Hawker et al., 2022 — <span className="text-slate-400">CC BY-NC-SA 4.0</span>), NASADEM (NASA), GEBCO 2026, RiverATLAS/LakeATLAS, ESA Sentinel-1, Open-Meteo, Esri/Google/EOX.
              </div>
            </footer>
          </div>
        </div>

        {/* VIEW 3: RIVER & WATERBODY STUDIO (Trang riêng biệt) */}
        {currentAppTab === 'river_studio' && (
          <Suspense fallback={<div className="absolute inset-0 flex items-center justify-center bg-slate-950"><div className="w-8 h-8 border-4 border-sky-500 border-t-transparent rounded-full animate-spin"/></div>}>
            <RiverEditorStudioPage onBack={() => setCurrentAppTab('map3d')} />
          </Suspense>
        )}
      </main>

      {/* Global Reservoir Technical Modal */}
      {activeReservoirModal && (
        <Suspense fallback={null}>
          <ReservoirDetailModal
            reservoir={activeReservoirModal}
            onClose={() => setActiveReservoirModal(null)}
            onFlyTo={handleFlyTo}
          />
        </Suspense>
      )}
    </div>
  );
}
