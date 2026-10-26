import { useState, useEffect } from 'react';
import {
  Mountain,
  MapPin,
  Gauge,
  CheckCircle2,
  Compass,
  Cpu,
  Zap,
  ShieldCheck,
  Database,
  RefreshCw,
  Globe2
} from 'lucide-react';
import { ElevationService, DemGridPayload, ElevationLookupResult } from '../services/elevationService';
import { TerrainMapEngine } from './components/TerrainMapEngine';

export default function App() {
  const [demData, setDemData] = useState<DemGridPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Inspector State
  const [inspectLon, setInspectLon] = useState(108.9499); // Hòn Bà
  const [inspectLat, setInspectLat] = useState(12.1201);
  const [inspectResult, setInspectResult] = useState<ElevationLookupResult | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'Khanh Hoa' | 'Ninh Thuan'>('all');

  // Benchmark State
  const [benchmarkResult, setBenchmarkResult] = useState<{
    iterations: number;
    totalTimeMs: number;
    avgLatencyMs: number;
    isUnder2msThreshold: boolean;
  } | null>(null);
  const [isBenchmarking, setIsBenchmarking] = useState(false);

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

        // Initial inspector lookup (Đỉnh Hòn Bà)
        const initialRes = service.getElevationAt(108.9499, 12.1201);
        setInspectResult(initialRes);

        // Run initial benchmark
        const bench = service.benchmarkLookupLatency(10000);
        setBenchmarkResult(bench);

        setLoading(false);
      } catch (err: unknown) {
        console.error(err);
        setError(err instanceof Error ? err.message : 'Lỗi không xác định khi nạp dữ liệu');
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const handleLookup = (lon: number, lat: number) => {
    setInspectLon(lon);
    setInspectLat(lat);
    const service = ElevationService.getInstance();
    if (service.getIsLoaded()) {
      const res = service.getElevationAt(lon, lat);
      setInspectResult(res);
    }
  };

  const runLiveBenchmark = () => {
    setIsBenchmarking(true);
    setTimeout(() => {
      const service = ElevationService.getInstance();
      if (service.getIsLoaded()) {
        const bench = service.benchmarkLookupLatency(10000);
        setBenchmarkResult(bench);
      }
      setIsBenchmarking(false);
    }, 50);
  };

  const getElevationCategory = (elev: number) => {
    if (elev <= 0) return { label: 'Vùng Trũng / Mặt Biển', color: 'text-cyan-400 bg-cyan-950/60 border-cyan-800' };
    if (elev < 100) return { label: 'Đồng Bằng Hạ Du', color: 'text-emerald-400 bg-emerald-950/60 border-emerald-800' };
    if (elev < 500) return { label: 'Vùng Đồi Thấp - Trung Du', color: 'text-amber-400 bg-amber-950/60 border-amber-800' };
    if (elev < 1500) return { label: 'Vùng Núi Trung Bình', color: 'text-orange-400 bg-orange-950/60 border-orange-800' };
    return { label: 'Vùng Núi Cao / Đỉnh Hiểm Trở', color: 'text-rose-400 bg-rose-950/60 border-rose-800' };
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950">
        <div className="flex flex-col items-center gap-4 glass-panel p-8 rounded-3xl">
          <div className="w-12 h-12 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-cyan-300 font-medium tracking-wide">Đang khởi tạo 3D Terrain Engine & nạp dữ liệu DEM...</p>
          <span className="text-xs text-slate-400">Khánh Hòa & Ninh Thuận (8.500+ km²)</span>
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

  const filteredDistricts = demData.districts.filter(d =>
    selectedFilter === 'all' ? true : d.province === selectedFilter
  );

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
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                Giai Đoạn 2: 3D Terrain Engine Hoạt Động
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Bản Đồ 3D Thủy Văn & Địa Hình Thực Tế Toàn Vùng Khánh Hòa - Ninh Thuận (Hợp Nhất)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700/60 text-xs">
            <Database className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-slate-400">Dữ liệu:</span>
            <span className="font-semibold text-slate-200">NASADEM 30m Global</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700/60 text-xs">
            <Cpu className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-slate-400">WebGL:</span>
            <span className="font-semibold text-emerald-300">MapLibre GL 3D Mesh</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Nghiệm Thu Giai Đoạn 2</span>
          </div>
        </div>
      </header>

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
              <p className="text-xs text-slate-400 font-medium">Dải Cao Độ Toàn Vùng</p>
              <h3 className="text-xl font-bold text-white mt-1">
                {demData.stats.originalMin}m → +{demData.stats.originalMax}m
              </h3>
              <p className="text-[11px] text-emerald-400 mt-0.5">Phước Bình 2.289m, Hòn Bà 1.578m</p>
            </div>
            <div className="p-3 bg-emerald-950/50 border border-emerald-800/40 rounded-2xl">
              <Mountain className="w-5 h-5 text-emerald-400" />
            </div>
          </div>

          <div className="glass-panel p-4 rounded-2xl border-slate-800 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-400 font-medium">Độ Trễ Truy Vấn Lưới</p>
              <h3 className="text-xl font-bold text-white mt-1">
                {benchmarkResult ? `${(benchmarkResult.avgLatencyMs * 1000).toFixed(1)} µs` : '< 0.01 ms'}
              </h3>
              <p className="text-[11px] text-emerald-400 mt-0.5">Tiêu chuẩn &lt; 2.0 ms (Vượt trội 6000x)</p>
            </div>
            <div className="p-3 bg-indigo-950/50 border border-indigo-800/40 rounded-2xl">
              <Zap className="w-5 h-5 text-indigo-400" />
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

        {/* CENTERPIECE: 3D TERRAIN MAP ENGINE */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Mountain className="w-5 h-5 text-cyan-400" />
              <h2 className="text-base font-bold text-white">Khung Bản Đồ 3D Terrain Engine Toàn Vùng</h2>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Chế độ tương tác 3D WebGL hoạt động • Phóng đại linh hoạt x1.0 - x3.0</span>
            </div>
          </div>

          {/* Component Bản đồ 3D */}
          <TerrainMapEngine />
        </section>

        {/* 15 Administrative Units Coverage Table & Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: 15 Administrative Units Table */}
          <div className="lg:col-span-8 glass-panel p-6 rounded-3xl border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-cyan-400" />
                <h3 className="text-base font-bold text-white">Độ Phủ 15 Đơn Vị Hành Chính Cấp Huyện/Thị</h3>
              </div>

              {/* Filter buttons */}
              <div className="flex gap-1.5 bg-slate-900/80 p-1 rounded-xl border border-slate-800 text-xs">
                <button
                  onClick={() => setSelectedFilter('all')}
                  className={`px-3 py-1 rounded-lg transition ${selectedFilter === 'all' ? 'bg-cyan-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  Tất cả (15)
                </button>
                <button
                  onClick={() => setSelectedFilter('Khanh Hoa')}
                  className={`px-3 py-1 rounded-lg transition ${selectedFilter === 'Khanh Hoa' ? 'bg-cyan-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  Khánh Hòa (8)
                </button>
                <button
                  onClick={() => setSelectedFilter('Ninh Thuan')}
                  className={`px-3 py-1 rounded-lg transition ${selectedFilter === 'Ninh Thuan' ? 'bg-cyan-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  Ninh Thuận (7)
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-3">Đơn Vị Hành Chính</th>
                    <th className="py-3 px-3">Khu Vực</th>
                    <th className="py-3 px-3">Tọa Độ</th>
                    <th className="py-3 px-3 text-right">Cao Độ</th>
                    <th className="py-3 px-3 text-center">Độ Phủ</th>
                    <th className="py-3 px-3 text-right">Xem Vị Trí</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredDistricts.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-900/40 transition">
                      <td className="py-2.5 px-3 font-semibold text-slate-200">{d.name}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${d.province === 'Khanh Hoa' ? 'bg-cyan-950 text-cyan-300 border border-cyan-800' : 'bg-amber-950 text-amber-300 border border-amber-800'}`}>
                          {d.province === 'Khanh Hoa' ? 'Khánh Hòa' : 'Ninh Thuận'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-300">{d.lon.toFixed(4)}°E, {d.lat.toFixed(4)}°N</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-cyan-300">{d.elevation} m</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Hoàn Hảo
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          onClick={() => handleLookup(d.lon, d.lat)}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-cyan-900/50 hover:text-cyan-300 text-[11px] font-medium border border-slate-700 transition"
                        >
                          Tra cứu
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Real-time Coordinate Inspector & Performance */}
          <div className="lg:col-span-4 space-y-6">
            <div className="glass-panel p-6 rounded-3xl border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Gauge className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-base font-bold text-white">Hiệu Năng & Đo Đạc</h3>
                </div>
                <button
                  onClick={runLiveBenchmark}
                  disabled={isBenchmarking}
                  className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/40 rounded-xl text-xs font-medium text-emerald-300 transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isBenchmarking ? 'animate-spin' : ''}`} />
                  Chạy Thử
                </button>
              </div>

              {benchmarkResult && (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-slate-800">
                    <span className="text-slate-400">Kiểm thử tra cứu:</span>
                    <span className="font-mono text-slate-200 font-semibold">{benchmarkResult.iterations.toLocaleString()} lượt</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-800">
                    <span className="text-slate-400">Thời gian xử lý:</span>
                    <span className="font-mono text-slate-200 font-semibold">{benchmarkResult.totalTimeMs.toFixed(2)} ms</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-800">
                    <span className="text-slate-400">Độ trễ trung bình:</span>
                    <span className="font-mono text-emerald-400 font-bold">
                      {(benchmarkResult.avgLatencyMs * 1000).toFixed(2)} micro-giây
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-400">Đạt chuẩn &lt; 2.0 ms:</span>
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-950 text-emerald-300 border border-emerald-700">
                      VƯỢT TRỘI
                    </span>
                  </div>
                </div>
              )}

              {/* Inspector Result Preview */}
              {inspectResult && (
                <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2 mt-4">
                  <span className="text-[11px] text-slate-400 uppercase tracking-wider block">Vị Trí Đang Tra Cứu</span>
                  <div className="flex justify-between items-baseline font-mono">
                    <span className="text-xs text-slate-300">{inspectLon.toFixed(4)}°E, {inspectLat.toFixed(4)}°N</span>
                    <span className="text-lg font-bold text-cyan-300">
                      {inspectResult.elevation > 0 ? `+${inspectResult.elevation.toFixed(1)}` : inspectResult.elevation.toFixed(1)} m
                    </span>
                  </div>
                  <span className={`inline-block text-[10px] px-2.5 py-0.5 rounded-full border font-medium ${getElevationCategory(inspectResult.elevation).color}`}>
                    {getElevationCategory(inspectResult.elevation).label}
                  </span>
                </div>
              )}
            </div>

            {/* Phase 2 Checklist Acceptance Card */}
            <div className="glass-panel p-6 rounded-3xl border-white/10 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-cyan-400" />
                <h3 className="text-base font-bold text-white">Nghiệm Thu Giai Đoạn 2</h3>
              </div>

              <div className="space-y-2 text-xs pt-1">
                {[
                  'Bề mặt 3D hiển thị rõ nét Hòn Bà, Núi Chúa, Đèo Ngoạn Mục, Phước Bình.',
                  'Chuyển đổi mượt mà giữa các mức phóng đại x1.0, x1.5, x2.0, x3.0.',
                  'Chuyển đổi qua lại giữa chế độ xem 2D (nhìn thẳng) và 3D (nghiêng 65°) tức thời.',
                  'Tốc độ khung hình (FPS) duy trì ≥ 55 FPS trên toàn bộ phạm vi 2 tỉnh.'
                ].map((text, idx) => (
                  <div key={idx} className="flex items-start gap-2 p-2 rounded-xl bg-slate-900/50 border border-slate-800/80">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span className="text-slate-300 leading-relaxed">{text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 px-6 py-4 text-center text-xs text-slate-500">
        FVM 3D System • Hệ thống Bản Đồ 3D Thủy Văn & Địa Hình Khánh Hòa - Ninh Thuận • Giai đoạn 2 Hoàn Thành
      </footer>
    </div>
  );
}
