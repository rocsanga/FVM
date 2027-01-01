import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import {
  Mountain,
  CheckCircle2,
  Compass,
  ShieldCheck,
  Activity,
  Waves,
  Radio,
  Building2,
} from 'lucide-react';
import { SimulationSafetyDisclaimer } from './components/SimulationSafetyDisclaimer';
import { ElevationService, DemGridPayload } from './data/repositories/DemRepository';
import { TerrainMapEngine } from './components/TerrainMapEngine';
import { TelemetryStreamService } from './data/repositories/HydrologyRepository';
import { appStore, useAppStore, type AppNavigationTab } from './store/useAppStore';
import { evaluateWarningStaleness } from './utils/warningStaleness';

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
const UrbanBuildingFloodPage = lazy(() =>
  import('./components/UrbanBuildingFloodPage').then((m) => ({ default: m.UrbanBuildingFloodPage }))
);

export default function App() {
  const [demData, setDemData] = useState<DemGridPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Đọc trạng thái tập trung từ useAppStore (Single Source of Truth)
  const currentAppTab = useAppStore((s) => s.activeTab);
  const activeReservoirModal = useAppStore((s) => s.selectedReservoir);
  const liveWarning = useAppStore((s) => s.liveWarning);

  // Chỉ mount HydrologyDashboard khi người dùng mở tab Giám Sát lần đầu (bảo toàn lazy-loading & tránh gọi API trùng lúc boot)
  const [hasVisitedHydrology, setHasVisitedHydrology] = useState(false);

  // Flight Coordinates State
  const [targetFlightCoords, setTargetFlightCoords] = useState<{ coords: [number, number]; name?: string } | null>(null);

  const handleSelectTab = (tab: AppNavigationTab) => {
    if (tab === 'hydrology' && !hasVisitedHydrology) {
      setHasVisitedHydrology(true);
    }
    appStore.setActiveTab(tab);
  };

  useEffect(() => {
    let active = true;
    const loadLiveWarning = () => {
      fetch('/data/warnings.json', { cache: 'no-cache' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && d && typeof d.overall_level === 'number') {
            appStore.setLiveWarning(d);
          }
        })
        .catch(() => {});
    };
    loadLiveWarning();
    return () => {
      active = false;
    };
  }, []);

  const handleOpenLiveWarnings = () => {
    appStore.requestOpenLiveWarnings();
  };

  useEffect(() => {
    async function loadData() {
      try {
        // Giải mã lưới DEM 123,7m trong Web Worker + Cache IndexedDB (0-copy Transferable)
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
    handleSelectTab('map3d');
  };

  // Tự động đồng bộ bản đồ chính khi chuyển từ River Studio quay về Bản Đồ 3D
  const prevAppTabRef = useRef<AppNavigationTab>(currentAppTab);
  useEffect(() => {
    if (currentAppTab === 'map3d' && prevAppTabRef.current === 'river_studio') {
      appStore.notifyRiverDataChanged();
    }
    prevAppTabRef.current = currentAppTab;
  }, [currentAppTab]);

  // Đánh giá độ tươi thực tế phía client cho bản tin ML-3 (tránh hiển thị xanh khi dữ liệu quá hạn > 6h)
  const warningFreshness = evaluateWarningStaleness(liveWarning);

  if (loading) {
    return (
      <div className="flex h-[100dvh] w-full items-center justify-center bg-slate-950 p-4" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-4 glass-panel p-6 sm:p-8 rounded-3xl max-w-md text-center">
          <div className="flex flex-col items-center gap-3">
            <picture>
              <source srcSet="/fvm-logo-dark.webp" type="image/webp" />
              <img
                src="/fvm-logo-dark.png"
                alt="Logo FVM 3D Khánh Hòa"
                width={64}
                height={64}
                className="w-16 h-16 rounded-2xl object-cover border border-cyan-400/30 shadow-lg shadow-cyan-500/20"
              />
            </picture>
            <div className="w-8 h-8 border-[3px] border-cyan-500 border-t-transparent rounded-full animate-spin" aria-hidden="true" />
          </div>
          <p className="text-cyan-300 font-medium tracking-wide text-sm sm:text-base">
            Đang khởi tạo 3D Terrain Engine, Biểu Tượng Nổi 3D &amp; Dữ Liệu Viễn Trắc Thủy Văn...
          </p>
          <span className="text-xs text-slate-400">Tỉnh Khánh Hòa (8.500+ km² • 32 Điểm Quan Trắc)</span>
        </div>
      </div>
    );
  }

  if (error || !demData) {
    return (
      <div className="flex h-[100dvh] w-full items-center justify-center bg-slate-950 p-4 sm:p-6" role="alert">
        <div className="glass-panel p-6 sm:p-8 rounded-3xl border-rose-500/30 max-w-lg text-center">
          <h2 className="text-xl font-bold text-rose-400 mb-2">Lỗi Nạp Dữ Liệu</h2>
          <p className="text-slate-300 text-sm mb-4">{error}</p>
          <button
            type="button"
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
    <div className="h-[100dvh] w-full overflow-hidden bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* ── Compact Single-Row Operational Header ── */}
      <header className="min-h-9 py-1 flex-shrink-0 glass-hud-fast border-b border-white/10 px-2 sm:px-3 flex flex-nowrap items-center justify-between gap-1.5 sm:gap-2 z-40 bg-slate-950/95 overflow-x-auto no-scrollbar select-none">
        {/* Left: Brand Identity */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="w-6 h-6 rounded-lg overflow-hidden border border-cyan-400/30 shadow-sm shadow-cyan-500/20 shrink-0 bg-[#083446]">
            <picture>
              <source srcSet="/fvm-logo-dark.webp" type="image/webp" />
              <img
                src="/fvm-logo-dark.png"
                alt="Logo FVM 3D"
                width={24}
                height={24}
                className="w-full h-full object-cover"
              />
            </picture>
          </div>
          <div className="flex items-center gap-1.5">
            <h1 className="text-[11px] sm:text-xs font-extrabold tracking-tight text-white flex items-center gap-1 whitespace-nowrap">
              <span>FVM 3D</span>
              <span className="text-cyan-400 font-semibold hidden sm:inline">SYSTEM</span>
            </h1>
            <span className="hidden lg:inline-flex px-1.5 py-0.5 text-[9.5px] font-bold rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-700/60 font-mono whitespace-nowrap">
              Khánh Hòa
            </span>
          </div>
        </div>

        {/* Center: Main Navigation Tab Switcher */}
        <nav
          aria-label="Điều hướng phân hệ chính"
          role="tablist"
          className="flex items-center p-0.5 rounded-lg bg-slate-900/90 border border-slate-800 shadow-inner shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={currentAppTab === 'map3d'}
            aria-controls="panel-map3d"
            onClick={() => handleSelectTab('map3d')}
            className={`px-2 sm:px-2.5 py-0.5 rounded-md text-[10.5px] sm:text-[11px] font-bold flex items-center gap-1 transition-all whitespace-nowrap shrink-0 ${
              currentAppTab === 'map3d'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm shadow-cyan-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Mountain className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Bản Đồ</span>
            <span className="hidden sm:inline">Bản Đồ 3D</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={currentAppTab === 'hydrology'}
            aria-controls="panel-hydrology"
            onClick={() => handleSelectTab('hydrology')}
            className={`px-2 sm:px-2.5 py-0.5 rounded-md text-[10.5px] sm:text-[11px] font-bold flex items-center gap-1 transition-all whitespace-nowrap shrink-0 ${
              currentAppTab === 'hydrology'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm shadow-cyan-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Activity className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Giám Sát</span>
            <span className="hidden sm:inline">Bảng Giám Sát</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={currentAppTab === 'river_studio'}
            aria-controls="panel-river-studio"
            onClick={() => handleSelectTab('river_studio')}
            className={`px-2 sm:px-2.5 py-0.5 rounded-md text-[10.5px] sm:text-[11px] font-bold flex items-center gap-1 transition-all whitespace-nowrap shrink-0 ${
              currentAppTab === 'river_studio'
                ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-sm shadow-sky-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Waves className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Studio</span>
            <span className="hidden sm:inline">River Studio</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={currentAppTab === 'urban_flood_3d'}
            aria-controls="panel-urban-flood-3d"
            onClick={() => handleSelectTab('urban_flood_3d')}
            title="Phân hệ độc lập: Bản đồ 3D mô hình nhà cửa theo khu vực cho người dân xem nước dâng đến đâu"
            className={`px-2 sm:px-2.5 py-0.5 rounded-md text-[10.5px] sm:text-[11px] font-bold flex items-center gap-1 transition-all whitespace-nowrap shrink-0 ${
              currentAppTab === 'urban_flood_3d'
                ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-sm shadow-amber-500/30'
                : 'text-amber-300/90 hover:text-white hover:bg-amber-950/50'
            }`}
          >
            <Building2 className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Nhà 3D</span>
            <span className="hidden sm:inline">Nhà 3D Ngập Lụt</span>
          </button>
        </nav>

        {/* Right: Compact Single-Row Operational Status Ticker */}
        <div className="flex items-center gap-1.5 text-[10px] shrink-0" aria-live="polite">
          {liveWarning && (
            <button
              type="button"
              onClick={handleOpenLiveWarnings}
              aria-label={
                warningFreshness.isStale
                  ? `Cảnh báo ML-3 dữ liệu cũ (${warningFreshness.ageLabelVi}). Nhấn để mở bảng chi tiết và làm mới.`
                  : `Trạng thái lũ ML-3 mức ${liveWarning.overall_level}, ${liveWarning.overall_label}. Nhấn để xem chi tiết.`
              }
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold transition hover:brightness-110 cursor-pointer whitespace-nowrap ${
                warningFreshness.isStale
                  ? 'bg-amber-950/70 border-amber-500/70 text-amber-200'
                  : liveWarning.overall_level >= 3
                    ? 'bg-red-950/70 border-red-500/70 text-red-200 animate-pulse'
                    : liveWarning.overall_level === 2
                      ? 'bg-orange-950/60 border-orange-500/60 text-orange-200'
                      : liveWarning.overall_level === 1
                        ? 'bg-yellow-950/50 border-yellow-500/60 text-yellow-200'
                        : 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300'
              }`}
              title={
                warningFreshness.isStale
                  ? `Cảnh báo ML-3 dùng dữ liệu cũ lúc ${liveWarning.updated_at_vn} (${warningFreshness.reasonVi || warningFreshness.ageLabelVi}). Nhấn để xem chi tiết & làm mới.`
                  : `Trạng thái lũ tự động ML-3 (${liveWarning.ml3_engine || 'lgbm_platt'}) cập nhật ${liveWarning.updated_at_vn} (${warningFreshness.ageLabelVi}). Nhấn để mở bảng chi tiết 4 lưu vực.`
              }
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: warningFreshness.isStale ? '#f59e0b' : liveWarning.overall_color }}
                aria-hidden="true"
              />
              <span className="sm:hidden font-mono">
                {warningFreshness.isStale ? 'ML-3 Cũ' : `ML-3 M${liveWarning.overall_level}`}
              </span>
              <span className="hidden sm:inline whitespace-nowrap">
                {warningFreshness.isStale
                  ? `ML-3: Cũ (${warningFreshness.ageLabelVi})`
                  : `ML-3: Mức ${liveWarning.overall_level} • ${liveWarning.overall_label}`}
              </span>
            </button>
          )}
          <div
            className="hidden xl:flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-900/80 border border-slate-800 text-[10px] text-slate-300 whitespace-nowrap"
            title="32 Trạm quan trắc (13 mưa Open-Meteo thực tế, 9 thủy văn & 10 hồ mô phỏng) • Tổng dung tích 558,91M m³ • FABDEM v1.2 • Sentinel-1"
          >
            <Radio className="w-2.5 h-2.5 text-cyan-400 shrink-0" aria-hidden="true" />
            <span>32 Trạm</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-indigo-300 font-medium">10 Hồ (558,9M m³)</span>
            <span className="hidden 2xl:inline text-slate-600" aria-hidden="true">·</span>
            <span className="hidden 2xl:inline-flex items-center gap-1 text-emerald-300">
              <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400 shrink-0" aria-hidden="true" />
              FABDEM • S1
            </span>
          </div>
          <div
            className="flex items-center gap-1 text-[10px] text-cyan-300 bg-cyan-950/50 px-1.5 py-0.5 rounded-md border border-cyan-800/60 font-mono whitespace-nowrap"
            title="Mưa & thời tiết cập nhật trực tuyến qua Open-Meteo API; mực nước sông và hồ chứa hiển thị theo mô hình mô phỏng cơ sở."
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
            <span className="hidden sm:inline">Mưa Live • Hồ Mô Phỏng</span>
            <span className="sm:hidden">Live</span>
          </div>
        </div>
      </header>

      {/* ── Main Viewport Area (100% Fullscreen, Zero Scroll Trap) ── */}
      <main id="main-viewport" className="flex-1 w-full h-full relative overflow-hidden">
        {/* VIEW 1: 3D MAP ENGINE (Duy trì gắn kết trong DOM để không unmount WebGL) */}
        <div
          id="panel-map3d"
          role="tabpanel"
          aria-hidden={currentAppTab !== 'map3d'}
          className={`absolute inset-0 w-full h-full transition-opacity duration-200 ${
            currentAppTab === 'map3d'
              ? 'opacity-100 z-10 pointer-events-auto'
              : 'opacity-0 z-0 pointer-events-none'
          }`}
        >
          <TerrainMapEngine
            targetCoordinates={targetFlightCoords}
            onOpenReservoirDetail={(res) => appStore.setSelectedReservoir(res)}
          />
        </div>

        {/* VIEW 2: HYDROLOGY UNIFIED DASHBOARD (Chỉ mount khi người dùng mở tab lần đầu để bảo toàn lazy-load) */}
        {(hasVisitedHydrology || currentAppTab === 'hydrology') && (
          <div
            id="panel-hydrology"
            role="tabpanel"
            aria-hidden={currentAppTab !== 'hydrology'}
            className={`absolute inset-0 w-full h-full overflow-y-auto overflow-x-hidden bg-slate-950/98 p-3 sm:p-6 transition-opacity duration-200 select-text ${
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
                  <div className="p-3 bg-cyan-950/50 border border-cyan-800/40 rounded-2xl" aria-hidden="true">
                    <Compass className="w-5 h-5 text-cyan-400" />
                  </div>
                </div>

                <div className="glass-panel p-4 rounded-2xl border-slate-800 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-400 font-medium">Trạm Thủy Văn &amp; Hồ Đập</p>
                    <h3 className="text-xl font-bold text-white mt-1">32 Điểm Đo</h3>
                    <p className="text-[11px] text-emerald-400 mt-0.5">13 Mưa Live • 9 Sông • 10 Hồ</p>
                  </div>
                  <div className="p-3 bg-emerald-950/50 border border-emerald-800/40 rounded-2xl" aria-hidden="true">
                    <Radio className="w-5 h-5 text-emerald-400" />
                  </div>
                </div>

                <div className="glass-panel p-4 rounded-2xl border-slate-800 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-400 font-medium">Tổng Dung Tích 10 Hồ</p>
                    <h3 className="text-xl font-bold text-white mt-1">558,9 Triệu m³</h3>
                    <p className="text-[11px] text-cyan-400 mt-0.5">Sông Than, Đá Bàn, Sông Sắt, Suối Dầu</p>
                  </div>
                  <div className="p-3 bg-indigo-950/50 border border-indigo-800/40 rounded-2xl" aria-hidden="true">
                    <Waves className="w-5 h-5 text-indigo-400" />
                  </div>
                </div>

                <div className="glass-panel p-4 rounded-2xl border-slate-800 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-400 font-medium">Đơn Vị Hành Chính</p>
                    <h3 className="text-xl font-bold text-white mt-1">65 ĐVHC Cấp Xã</h3>
                    <p className="text-[11px] text-emerald-400 mt-0.5">48 Xã • 16 Phường • 1 Đặc Khu</p>
                  </div>
                  <div className="p-3 bg-purple-950/50 border border-purple-800/40 rounded-2xl" aria-hidden="true">
                    <ShieldCheck className="w-5 h-5 text-purple-400" />
                  </div>
                </div>
              </div>

              {/* Bảng Giám Sát Chi Tiết */}
              <Suspense
                fallback={
                  <div className="glass-panel p-12 rounded-3xl flex items-center justify-center" role="status">
                    <div className="flex items-center gap-3 text-cyan-400">
                      <div className="w-5 h-5 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                      <span className="text-xs font-medium">Đang tải bảng giám sát thủy văn...</span>
                    </div>
                  </div>
                }
              >
                <HydrologyDashboard
                  onFlyToPoint={handleFlyTo}
                  onSelectReservoir={(res) => appStore.setSelectedReservoir(res)}
                />
              </Suspense>

              <SimulationSafetyDisclaimer variant="banner" className="mb-2" />
              <footer className="border-t border-slate-800/80 pt-4 pb-2 text-center text-xs text-slate-500 space-y-1">
                <div>
                  FVM 3D System • Hệ thống Bản Đồ 3D Thủy Văn &amp; Địa Hình Tỉnh Khánh Hòa (Phục vụ nghiên cứu &amp; giáo dục, không thay thế bản tin KTTV chính thức)
                </div>
                <div className="text-[11px] text-slate-500">
                  Nguồn dữ liệu &amp; bản quyền: FABDEM v1.2 (Hawker et al., 2022 — <span className="text-slate-400">CC BY-NC-SA 4.0</span>), NASADEM (NASA), GEBCO 2026, RiverATLAS/LakeATLAS, ESA Sentinel-1, Open-Meteo, Esri/EOX.
                </div>
              </footer>
            </div>
          </div>
        )}

        {/* VIEW 3: RIVER & WATERBODY STUDIO (Trang riêng biệt) */}
        {currentAppTab === 'river_studio' && (
          <div id="panel-river-studio" role="tabpanel" className="absolute inset-0 w-full h-full z-30">
            <Suspense
              fallback={
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950" role="status">
                  <div className="w-8 h-8 border-4 border-sky-500 border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                </div>
              }
            >
              <RiverEditorStudioPage onBack={() => handleSelectTab('map3d')} />
            </Suspense>
          </div>
        )}

        {/* VIEW 4: URBAN BUILDING 3D FLOOD VIEWER (Phân hệ độc lập cho người dân) */}
        {currentAppTab === 'urban_flood_3d' && (
          <div id="panel-urban-flood-3d" role="tabpanel" className="absolute inset-0 w-full h-full z-30">
            <Suspense
              fallback={
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950" role="status">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                    <span className="text-xs text-amber-300 font-medium">
                      Đang mở phân hệ độc lập Mô Hình Nhà 3D Ngập Lụt...
                    </span>
                  </div>
                </div>
              }
            >
              <UrbanBuildingFloodPage onBack={() => handleSelectTab('map3d')} />
            </Suspense>
          </div>
        )}
      </main>

      {/* Global Reservoir Technical Modal */}
      {activeReservoirModal && (
        <Suspense fallback={null}>
          <ReservoirDetailModal
            reservoir={activeReservoirModal}
            onClose={() => appStore.setSelectedReservoir(null)}
            onFlyTo={handleFlyTo}
          />
        </Suspense>
      )}
    </div>
  );
}
