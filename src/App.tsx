import { useState, useEffect, lazy, Suspense } from 'react';
import {
  Mountain,
  CheckCircle2,
  Compass,
  Cpu,
  ShieldCheck,
  Globe2,
  Activity,
  Waves,
  Radio
} from 'lucide-react';
import { ElevationService, DemGridPayload } from '../services/elevationService';
import { TerrainMapEngine } from './components/TerrainMapEngine';
import { TelemetryStreamService, ReservoirTelemetry } from '../services/telemetryStreamService';

// Lazy loading các module phụ để tối ưu bundle ban đầu
const HydrologyDashboard = lazy(() =>
  import('./components/HydrologyDashboard').then((m) => ({ default: m.HydrologyDashboard }))
);
const ReservoirDetailModal = lazy(() =>
  import('./components/ReservoirDetailModal').then((m) => ({ default: m.ReservoirDetailModal }))
);

export default function App() {
  const [demData, setDemData] = useState<DemGridPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // App Navigation Tabs: Chỉ giữ 2 tab nghiệp vụ chuẩn theo KE_HOACH_TRIEN_KHAI
  const [currentAppTab, setCurrentAppTab] = useState<'map3d' | 'hydrology'>('map3d');

  // Flight Coordinates State
  const [targetFlightCoords, setTargetFlightCoords] = useState<{ coords: [number, number]; name?: string } | null>(null);

  // Active Reservoir Modal State
  const [activeReservoirModal, setActiveReservoirModal] = useState<ReservoirTelemetry | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const response = await fetch('/data/khanhhoa_ninhthuan_dem_grid.json');
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: Không thể tải lưới dữ liệu DEM`);
        }
        const data: DemGridPayload = await response.json();
        setDemData(data);

        // Initialize Elevation Service
        const service = ElevationService.getInstance();
        service.initializeFromData(data);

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
    window.scrollTo({ top: 120, behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950">
        <div className="flex flex-col items-center gap-4 glass-panel p-8 rounded-3xl">
          <div className="w-12 h-12 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-cyan-300 font-medium tracking-wide">
            Đang khởi tạo 3D Terrain Engine, Biểu Tượng Nổi 3D & Dữ Liệu Viễn Trắc Thủy Văn...
          </p>
          <span className="text-xs text-slate-400">Khánh Hòa & Ninh Thuận (8.500+ km² • 32 Điểm Quan Trắc)</span>
        </div>
      </div>
    );
  }

  if (error || !demData) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950 p-6">
        <div className="glass-panel p-8 rounded-3xl border-rose-500/30 max-w-lg text-center">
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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Header */}
      <header className="glass-panel sticky top-0 z-50 border-b border-white/10 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-600 rounded-2xl shadow-lg shadow-cyan-500/20">
            <Globe2 className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-white">
                FVM 3D SYSTEM
              </h1>
              <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                Thủy Văn 6 Trụ Cột: HydroSHEDS • OSM • GEBCO • Sentinel-1 • GloFAS
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Hệ Thống Bản Đồ 3D Thủy Văn & Địa Hình Thực Tế Toàn Vùng Khánh Hòa - Ninh Thuận (Hợp Nhất)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700/60 text-xs">
            <Radio className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-slate-400">Thủy văn:</span>
            <span className="font-semibold text-slate-200">Mạng Sông + 6 Lưu Vực</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700/60 text-xs">
            <Cpu className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-slate-400">Dự báo:</span>
            <span className="font-semibold text-emerald-300">GloFAS 10 Ngày (CDS)</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-xs text-cyan-300 font-medium">
            <CheckCircle2 className="w-4 h-4 text-cyan-400" />
            <span>Radar Sentinel-1 SAR</span>
          </div>
        </div>
      </header>

      {/* Main Navigation Tabs */}
      <nav className="glass-panel border-b border-white/5 px-6 py-2 sticky top-[73px] z-40 bg-slate-950/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentAppTab('map3d')}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                currentAppTab === 'map3d'
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/20'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Mountain className="w-4 h-4" />
              <span>Bản Đồ 3D Thủy Văn & Địa Hình</span>
              <span className="px-1.5 py-0.2 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-700 text-[10px]">
                3D WebGL
              </span>
            </button>

            <button
              onClick={() => setCurrentAppTab('hydrology')}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                currentAppTab === 'hydrology'
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/20'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Bảng Giám Sát Thủy Văn Liên Tỉnh</span>
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-700 text-[10px]">
                Live Stream
              </span>
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Thời gian thực: Đồng bộ dữ liệu thủy văn liên tục</span>
          </div>
        </div>
      </nav>

      {/* Main Content Dashboard */}
      <main className="flex-1 p-6 space-y-6 max-w-7xl w-full mx-auto">
        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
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
              <h3 className="text-xl font-bold text-white mt-1">398+ Triệu m³</h3>
              <p className="text-[11px] text-cyan-400 mt-0.5">Sông Than, Sông Sắt, Đá Bàn, Đa Nhim</p>
            </div>
            <div className="p-3 bg-indigo-950/50 border border-indigo-800/40 rounded-2xl">
              <Waves className="w-5 h-5 text-indigo-400" />
            </div>
          </div>

          <div className="glass-panel p-4 rounded-2xl border-slate-800 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 font-medium">Đơn Vị Hành Chính</p>
              <h3 className="text-xl font-bold text-white mt-1">15 / 15 ĐVHC</h3>
              <p className="text-[11px] text-emerald-400 mt-0.5">8 Khánh Hòa + 7 Ninh Thuận</p>
            </div>
            <div className="p-3 bg-purple-950/50 border border-purple-800/40 rounded-2xl">
              <ShieldCheck className="w-5 h-5 text-purple-400" />
            </div>
          </div>
        </div>

        {/* TAB 1: 3D TERRAIN MAP ENGINE (Centerpiece) */}
        {currentAppTab === 'map3d' && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Mountain className="w-5 h-5 text-cyan-400" />
                <h2 className="text-base font-bold text-white">Khung Bản Đồ 3D Terrain Engine & Thân Neo Thủy Văn</h2>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Thân neo 3D cắm mặt đất • Biểu tượng nổi chống khuất lấp ở góc nghiêng lớn</span>
              </div>
            </div>

            {/* Component Bản đồ 3D */}
            <TerrainMapEngine
              targetCoordinates={targetFlightCoords}
              onOpenReservoirDetail={(res) => setActiveReservoirModal(res)}
            />
          </section>
        )}

        {/* TAB 2: HYDROLOGY UNIFIED DASHBOARD */}
        {currentAppTab === 'hydrology' && (
          <section className="space-y-4">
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
          </section>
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

      {/* Footer */}
      <footer className="border-t border-slate-800/80 px-6 py-4 text-center text-xs text-slate-500">
        FVM 3D System • Hệ thống Bản Đồ 3D Thủy Văn & Địa Hình Khánh Hòa - Ninh Thuận (Mở Rộng) • Nghiệm Thu Hoàn Thành Giai Đoạn 3 & 4
      </footer>
    </div>
  );
}
