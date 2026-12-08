/**
 * HydrologyDashboard.tsx
 * Giai đoạn 4 - Bảng Điều Khiển Giám Sát Thủy Văn, Khí Tượng & Hồ Đập Liên Tỉnh
 *
 * Trung tâm chỉ huy quan trắc lưu vực sông Cái Nha Trang, sông Dinh Ninh Hòa,
 * sông Cái Phan Rang, sông Lu và toàn bộ 10 hồ thủy lợi, thủy điện trọng yếu.
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Activity,
  Waves,
  CloudRain,
  Database,
  Compass,
  AlertTriangle,
  Play,
  Flame,
  RotateCcw,
  Search,
  Sliders,
  RefreshCw,
  Cpu,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  MapPin,
  CloudSun,
} from 'lucide-react';
import { DataStatusBadge } from './DataStatusBadge';
import {
  TelemetryStreamService,
  HydrologyStationTelemetry,
  ReservoirTelemetry,
  RainStationTelemetry,
  TelemetrySummary
} from '../data/repositories/HydrologyRepository';
import {
  WeatherApiLoader,
  DistrictRegionalWeatherFlood,
} from '../data/loaders/weatherApiLoader';
import { ENABLE_FLOOD_SIMULATION_FEATURE } from '../types/flood.types';

export interface HydrologyDashboardProps {
  onFlyToPoint?: (coords: [number, number], name: string) => void;
  onSelectReservoir?: (reservoir: ReservoirTelemetry) => void;
  onOpenStationModal?: (station: HydrologyStationTelemetry) => void;
}

export const HydrologyDashboard: React.FC<HydrologyDashboardProps> = ({
  onFlyToPoint,
  onSelectReservoir,
}) => {
  const telemetryService = TelemetryStreamService.getInstance();

  const [stations, setStations] = useState<HydrologyStationTelemetry[]>([]);
  const [reservoirs, setReservoirs] = useState<ReservoirTelemetry[]>([]);
  const [rainStations, setRainStations] = useState<RainStationTelemetry[]>([]);
  const [summary, setSummary] = useState<TelemetrySummary | null>(null);
  const [regionalWeather, setRegionalWeather] = useState<DistrictRegionalWeatherFlood[]>([]);

  // Filters & Tabs
  const [activeTab, setActiveTab] = useState<'all' | 'stations' | 'reservoirs' | 'rain' | 'regional'>('all');
  const [regionFilter, setRegionFilter] = useState<'all' | 'Khanh Hoa' | 'Ninh Thuan'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'alert' | 'normal'>('all');
  const [isSyncingWeather, setIsSyncingWeather] = useState(false);
  const [showOperatorPanel, setShowOperatorPanel] = useState(false);

  // Kéo dữ liệu thực tế từ Open-Meteo API
  const handleSyncWeather = async () => {
    try {
      setIsSyncingWeather(true);
      await telemetryService.syncWithRealWeatherApi();
      const regData = await WeatherApiLoader.fetchMultiRegionLiveWeather(telemetryService.getStations());
      setRegionalWeather(regData);
    } catch (e) {
      console.warn('Lỗi đồng bộ Open-Meteo:', e);
    } finally {
      setIsSyncingWeather(false);
    }
  };

  // Khởi tạo & subscribe stream
  useEffect(() => {
    telemetryService.initialize();

    // Nạp dữ liệu khí tượng & lũ đa vùng Open-Meteo
    WeatherApiLoader.fetchMultiRegionLiveWeather(telemetryService.getStations())
      .then((data) => setRegionalWeather(data))
      .catch((err) => console.warn('Lỗi nạp thời tiết vùng ban đầu:', err));

    const unsubscribe = telemetryService.subscribe((data) => {
      setStations(data.stations);
      setReservoirs(data.reservoirs);
      setRainStations(data.rainStations);
      setSummary(data.summary);
    });

    return () => {
      unsubscribe();
    };
  }, [telemetryService]);

  // Bộ lọc dữ liệu tối ưu với useCallback & useMemo
  const filterByCommon = useCallback(<T extends { name: string; district: string; region: string; alert_status: string }>(
    items: T[]
  ) => {
    const q = searchQuery.toLowerCase().trim();
    return items.filter((item) => {
      const matchRegion = regionFilter === 'all' || item.region === regionFilter;
      const matchSearch =
        q === '' ||
        item.name.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q);
      const matchStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'alert'
          ? item.alert_status !== 'normal'
          : item.alert_status === 'normal';
      return matchRegion && matchSearch && matchStatus;
    });
  }, [regionFilter, searchQuery, statusFilter]);

  const filteredStations = useMemo(() => filterByCommon(stations), [filterByCommon, stations]);
  const filteredReservoirs = useMemo(() => filterByCommon(reservoirs), [filterByCommon, reservoirs]);
  const filteredRain = useMemo(() => filterByCommon(rainStations), [filterByCommon, rainStations]);

  const filteredRegional = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return regionalWeather.filter((r) => {
      const matchRegion =
        regionFilter === 'all' ||
        (regionFilter === 'Khanh Hoa' && r.province === 'Khánh Hòa') ||
        (regionFilter === 'Ninh Thuan' && r.province === 'Ninh Thuận');
      const matchSearch =
        q === '' ||
        r.name.toLowerCase().includes(q) ||
        r.shortName.toLowerCase().includes(q) ||
        r.relatedRiver.toLowerCase().includes(q) ||
        r.floodVulnerableAreas.some((a) => a.toLowerCase().includes(q));
      const matchStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'alert'
          ? r.floodRiskLevel !== 'safe' || r.isRaining
          : r.floodRiskLevel === 'safe' && !r.isRaining;
      return matchRegion && matchSearch && matchStatus;
    });
  }, [regionalWeather, regionFilter, searchQuery, statusFilter]);

  const getAlertBadge = (status: string) => {
    switch (status) {
      case 'alert3':
        return {
          label: '🚨 Báo Động 3',
          cls: 'bg-red-950/80 text-red-300 border-red-700 animate-pulse font-bold',
        };
      case 'alert2':
        return {
          label: '⚠ Báo Động 2',
          cls: 'bg-orange-950/80 text-orange-300 border-orange-700 font-bold',
        };
      case 'alert1':
        return {
          label: '⚡ Báo Động 1',
          cls: 'bg-yellow-950/80 text-yellow-300 border-yellow-700 font-medium',
        };
      default:
        return {
          label: 'Dưới ngưỡng BĐ1',
          cls: 'bg-cyan-950/80 text-cyan-300 border-cyan-800 font-medium',
        };
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Control Bar: Chế độ Thực Tế & Công Cụ Điều Hành AI ─────────────────── */}
      <div className="glass-panel p-3 sm:p-4 rounded-3xl border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="p-2 sm:p-2.5 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/20 shrink-0">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-base font-bold text-white tracking-wide">
                  Bảng Giám Sát Thủy Văn Liên Tỉnh Thời Gian Thực
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                  Mưa Open-Meteo Live • Sông/Hồ Mô phỏng giả lập
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                  Open-Meteo API (0 Key)
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Tổng hợp mưa Open-Meteo (13 điểm) cùng thông số khởi tạo &amp; mô phỏng giả lập cho 9 trạm thủy văn và 10 hồ đập
              </p>
            </div>
          </div>

          {/* User Live Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Nút Đồng Bộ Khí Tượng Open-Meteo Live */}
            <button
              onClick={handleSyncWeather}
              disabled={isSyncingWeather}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                isSyncingWeather
                  ? 'bg-cyan-600/30 text-cyan-200 border border-cyan-500/40'
                  : 'bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 shadow-md shadow-cyan-950'
              }`}
              title="Kéo dữ liệu mưa và thời tiết thực tế từ Open-Meteo API về cập nhật cho 13 trạm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingWeather ? 'animate-spin text-cyan-400' : 'text-cyan-400'}`} />
              <span>{isSyncingWeather ? 'Đang Kéo Dữ Liệu Live...' : 'Đồng Bộ Open-Meteo Live'}</span>
            </button>

            {/* Toggle Live Stream Status */}
            <button
              onClick={() => telemetryService.toggleLiveStream()}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                summary?.isLiveStreaming
                  ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 shadow-lg shadow-emerald-950'
                  : 'bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300'
              }`}
              title="Bật/Tắt chu trình cập nhật dao động thủy văn tự động"
            >
              {summary?.isLiveStreaming ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Dòng Mô Phỏng Đang Chạy</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-slate-400" />
                  <span>Bật Luồng Tự Động</span>
                </>
              )}
            </button>

            {/* Nút Chế Độ Điều Hành & AI (Operator Mode) - Ẩn khi tắt tính năng giả lập báo lũ */}
            {ENABLE_FLOOD_SIMULATION_FEATURE && (
              <button
                onClick={() => setShowOperatorPanel(!showOperatorPanel)}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition ${
                  showOperatorPanel
                    ? 'bg-purple-950/80 border-purple-500 text-purple-200 shadow-lg shadow-purple-950'
                    : 'bg-slate-900/90 hover:bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
                title="Khu vực dành riêng cho Người Điều Hành Web & Huấn Luyện AI (Machine Learning)"
              >
                <Cpu className="w-3.5 h-3.5 text-purple-400" />
                <span>Điều Hành & AI</span>
                {showOperatorPanel ? <ChevronUp className="w-3 h-3 text-purple-300" /> : <ChevronDown className="w-3 h-3 text-slate-400" />}
              </button>
            )}
          </div>
        </div>

        {/* ── BẢNG ĐIỀU HÀNH VÀ HUẤN LUYỆN AI (DÀNH CHO NGƯỜI ĐIỀU HÀNH WEB & HỌC MÁY) ── */}
        {ENABLE_FLOOD_SIMULATION_FEATURE && showOperatorPanel && (
          <div className="p-3.5 rounded-2xl bg-purple-950/30 border border-purple-800/50 space-y-3 animate-fadeIn">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-900/40 pb-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-purple-400" />
                <span className="text-xs font-bold text-purple-200 tracking-wide">
                  Bảng Điều Hành Tác Chiến & Mô Phỏng Huấn Luyện AI (Operator & ML Workbench)
                </span>
              </div>
              <span className="text-[10px] text-purple-300 bg-purple-900/50 px-2 py-0.5 rounded-full border border-purple-700/50">
                Chỉ dành cho Người Điều Hành & Nghiên Cứu
              </span>
            </div>

            <p className="text-[11px] text-purple-300/80 leading-relaxed">
              Khu vực mô phỏng các kịch bản thủy văn cực đoan để kiểm thử áp lực đập tràn, phục vụ huấn luyện mô hình học máy GeoAI Random Forest (500 cây quyết định) và diễn tập ứng phó thiên tai có kiểm soát.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {/* Mô phỏng lũ cực đoan */}
              <button
                onClick={() => telemetryService.triggerEmergencyFloodSimulation()}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                  summary?.isSimulatingFlood
                    ? 'bg-red-600 text-white shadow-lg shadow-red-600/40 animate-pulse'
                    : 'bg-red-950/70 hover:bg-red-900 border border-red-700/60 text-red-300'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>Kích Hoạt Mô Phỏng Lũ Cực Đoan (Stress Test)</span>
              </button>

              {/* Phát lại bão lũ lịch sử Damrey 2017 */}
              <button
                onClick={() => telemetryService.applyHistoricalReplay(32, 'damrey_2017')}
                className="px-3 py-1.5 rounded-xl bg-indigo-950/70 hover:bg-indigo-900 border border-indigo-700/60 text-indigo-300 text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <Database className="w-3.5 h-3.5" />
                <span>Nạp Dữ Liệu Lũ Lịch Sử Damrey 2017 (Tập Train AI)</span>
              </button>

              {/* Khôi phục trạng thái chuẩn */}
              <button
                onClick={async () => {
                  await telemetryService.resetToNormalBaseline();
                  await telemetryService.syncWithRealWeatherApi();
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition ml-auto"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                <span>Khôi Phục Về Dữ Liệu Thực Tế</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── KPI Summary Cards ───────────────────────────────────────────── */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {/* Card 1: Cảnh báo nguy cấp */}
          <div className="glass-panel p-4 rounded-2xl border-white/5 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Cấp Báo Động Lũ</span>
              <AlertTriangle className="w-4 h-4 text-orange-400" />
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-black text-red-400 font-mono">
                {summary.alertCounts.alert3}
              </span>
              <span className="text-xs text-red-300 font-semibold">BĐ3</span>
              <span className="text-slate-600">/</span>
              <span className="text-lg font-bold text-orange-400 font-mono">
                {summary.alertCounts.alert2}
              </span>
              <span className="text-xs text-orange-300 font-semibold">BĐ2</span>
              <span className="text-slate-600">/</span>
              <span className="text-base font-bold text-yellow-400 font-mono">
                {summary.alertCounts.alert1}
              </span>
              <span className="text-xs text-yellow-300 font-semibold">BĐ1</span>
            </div>
            <p className="text-[11px] text-cyan-400">
              {summary.alertCounts.normal} điểm dưới ngưỡng BĐ1 (Mô phỏng giả lập)
            </p>
          </div>

          {/* Card 2: Dung tích trữ hồ chứa */}
          <div className="glass-panel p-4 rounded-2xl border-white/5 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Dung Tích Hồ Chứa</span>
              <Database className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-black text-white font-mono">
                {summary.avgCapacityPct}%
              </span>
              <span className="text-xs text-cyan-300 font-medium">trung bình</span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono">
              {(summary.currentReservoirWaterM3 / 1e6).toFixed(1)} / {(summary.totalReservoirCapacityM3 / 1e6).toFixed(1)} triệu m³
            </p>
          </div>

          {/* Card 3: Lưu lượng xả lũ qua tràn */}
          <div className="glass-panel p-4 rounded-2xl border-white/5 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Tổng Xả Tràn Các Hồ</span>
              <Waves className="w-4 h-4 text-orange-400" />
            </div>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-black text-orange-300 font-mono">
                {summary.totalSpillwayDischargeM3s.toLocaleString()}
              </span>
              <span className="text-xs text-slate-400 font-semibold">m³/s</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Dòng chảy hạ du: <strong className="text-slate-200 font-mono">{summary.totalRiverFlowM3s.toLocaleString()} m³/s</strong>
            </p>
          </div>

          {/* Card 4: Điểm mưa lớn nhất */}
          <div className="glass-panel p-4 rounded-2xl border-white/5 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Mưa 24h Lớn Nhất</span>
              <CloudRain className="w-4 h-4 text-blue-400" />
            </div>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-2xl font-black text-white font-mono">
                {summary.maxRainfall24hStation.amount_mm}
              </span>
              <span className="text-xs text-cyan-400 font-semibold">mm</span>
            </div>
            <p className="text-[11px] text-slate-300 truncate">
              {summary.maxRainfall24hStation.name} (Khánh Hòa)
            </p>
          </div>
        </div>
      )}

      {/* ── Filters & Search Toolbar ────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* Category Tabs */}
        <div className="w-full lg:w-auto max-w-full overflow-x-auto no-scrollbar glass-panel p-1.5 rounded-2xl border-white/10 flex items-center gap-1">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              activeTab === 'all'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Tất Cả ({stations.length + reservoirs.length + rainStations.length + regionalWeather.length})
          </button>
          <button
            onClick={() => setActiveTab('regional')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              activeTab === 'regional'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>Từng Khu Vực ({regionalWeather.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('stations')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              activeTab === 'stations'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span>Trạm Thủy Văn ({stations.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('reservoirs')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              activeTab === 'reservoirs'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Database className="w-3.5 h-3.5 shrink-0" />
            <span>Hồ Chứa & Đập ({reservoirs.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('rain')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
              activeTab === 'rain'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <CloudRain className="w-3.5 h-3.5 shrink-0" />
            <span>Trạm Đo Mưa ({rainStations.length})</span>
          </button>
        </div>

        {/* Region & Status Filters & Search */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          {/* Region Filter */}
          <div className="max-w-full overflow-x-auto no-scrollbar glass-panel p-1 rounded-xl border-white/10 flex items-center gap-1">
            {(['all', 'Khanh Hoa', 'Ninh Thuan'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRegionFilter(r)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  regionFilter === r
                    ? 'bg-slate-800 text-cyan-300 font-bold border border-cyan-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {r === 'all' ? 'Toàn Tỉnh Hợp Nhất' : r === 'Khanh Hoa' ? 'Phía Bắc (KH)' : 'Phía Nam (NT)'}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'alert' | 'normal')}
            className="w-full sm:w-auto bg-slate-900 border border-slate-700 text-slate-300 text-xs rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-cyan-500"
          >
            <option value="all">Mọi Cấp Cảnh Báo</option>
            <option value="alert">Chỉ Điểm Có Báo Động (BĐ 1-3)</option>
            <option value="normal">Điểm Dưới BĐ1 (Tham khảo)</option>
          </select>

          {/* Search Input */}
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Tìm theo tên trạm, huyện..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 w-full"
            />
          </div>
        </div>
      </div>

      {/* ── Content Sections ────────────────────────────────────────────── */}

      {/* 0. Khí Tượng & Nguy Cơ Lũ Từng Khu Vực (Nha Trang, Ninh Hòa, Cam Ranh, Diên Khánh, Phan Rang...) */}
      {(activeTab === 'all' || activeTab === 'regional') && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-cyan-400 shrink-0" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Khí Tượng & Nguy Cơ Lũ Từng Khu Vực ({filteredRegional.length} địa bàn)
              </h3>
            </div>
            <span className="text-xs text-slate-400">
              Open-Meteo Trực Tiếp • Thể Hiện Có Mưa / Tạnh Ráo & Báo Động Lũ Riêng Biệt
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredRegional.map((reg) => (
              <div
                key={reg.id}
                className="glass-panel p-4 rounded-2xl border-white/5 space-y-3 hover:border-cyan-500/30 transition group"
              >
                {/* Header thẻ: Tên khu vực, tỉnh, nhiệt độ */}
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                      <h4 className="font-bold text-white text-sm group-hover:text-cyan-300 transition">
                        {reg.name}
                      </h4>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {reg.province} • {reg.relatedRiver}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="text-base font-black text-white font-mono">
                      {reg.temperature_c.toFixed(1)}°C
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      (Cảm nhận {reg.apparent_temperature_c.toFixed(1)}°C)
                    </span>
                  </div>
                </div>

                {/* THỂ HIỆN CÓ ĐANG MƯA KHÔNG (Rõ ràng trực quan) */}
                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className={`p-1.5 rounded-lg ${
                        reg.isRaining
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      {reg.isRaining ? (
                        <CloudRain className="w-4 h-4 animate-bounce" />
                      ) : (
                        <CloudSun className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <span
                        className={`text-xs font-bold block ${
                          reg.isRaining ? 'text-cyan-300' : 'text-emerald-400'
                        }`}
                      >
                        {reg.isRaining ? `Đang Mưa (${reg.precipitation_1h_mm} mm/h)` : 'Tạnh Ráo (Không mưa)'}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {reg.weather_description}
                      </span>
                    </div>
                  </div>

                  <div className="text-right text-[11px] flex flex-col items-end gap-0.5">
                    <DataStatusBadge status={reg.isLive ? 'model_forecast' : 'simulated'} />
                    <span className="text-slate-400 block text-[10px]">Tích lũy 24h</span>
                    <span className="font-mono font-bold text-white">
                      {reg.accumulated_24h_mm} mm
                    </span>
                  </div>
                </div>

                {/* THỂ HIỆN CẢNH BÁO LŨ TỪNG KHU VỰC */}
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Nguy cơ lũ vùng:</span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        reg.floodRiskLevel === 'alert3'
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                          : reg.floodRiskLevel === 'alert2'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : reg.floodRiskLevel === 'alert1'
                          ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/30'
                          : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                      }`}
                    >
                      {reg.floodRiskText}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Trạm thủy văn:</span>
                    <span className="text-slate-200 font-medium">
                      {reg.relatedStationName}
                      {reg.riverWaterLevel_m !== undefined && (
                        <span className="font-mono text-cyan-300 ml-1">
                          ({reg.riverWaterLevel_m.toFixed(2)}m • Mô phỏng giả lập)
                        </span>
                      )}
                    </span>
                  </div>

                  {/* Vùng trũng dễ ngập lụt */}
                  <div className="text-[10px] text-slate-400 line-clamp-1">
                    <strong className="text-slate-300">Rốn lũ:</strong> {reg.floodVulnerableAreas.slice(0, 3).join(', ')}...
                  </div>
                </div>

                {/* Footer thẻ: Nút bay tới sa bàn 3D */}
                {onFlyToPoint && (
                  <button
                    onClick={() => onFlyToPoint(reg.coordinates, reg.name)}
                    className="w-full py-1.5 px-3 rounded-xl bg-slate-900/90 hover:bg-cyan-600/30 border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <Compass className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Bay Tới Khu Vực Này Trên Bản Đồ 3D</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 1. Trạm Thủy Văn */}
      {(activeTab === 'all' || activeTab === 'stations') && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400 shrink-0" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Mạng Lưới Trạm Quan Trắc Thủy Văn ({filteredStations.length} trạm)
              </h3>
            </div>
            <span className="text-xs text-slate-400">Sông Cái Nha Trang • Sông Dinh Ninh Hòa • Sông Cái Phan Rang • Sông Lu</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredStations.map((st) => {
              const alert = getAlertBadge(st.alert_status);
              const maxLvl = st.alert_level_3_m;
              const waterPct = Math.min(100, (st.water_level_m / maxLvl) * 100);

              return (
                <div
                  key={st.id}
                  className="glass-panel p-5 rounded-2xl border-white/5 hover:border-cyan-500/30 transition group flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-base font-bold text-white group-hover:text-cyan-300 transition">
                          {st.name}
                        </h4>
                        <p className="text-xs text-slate-400">
                          {st.river} • {st.district} ({st.province})
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] border ${alert.cls}`}>
                          {alert.label}
                        </span>
                        <DataStatusBadge status="simulated" />
                      </div>
                    </div>

                    {/* Mực nước lớn & thanh đo */}
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs text-slate-400">Mực nước (Mô phỏng giả lập):</span>
                        <div className="flex items-baseline gap-1 font-mono">
                          <span className="text-xl font-black text-white">
                            {st.water_level_m.toFixed(2)}
                          </span>
                          <span className="text-xs text-slate-400">m</span>
                          <span className="text-xs font-bold ml-1">
                            {st.trend === 'up' ? (
                              <span className="text-red-400">↑ Tăng</span>
                            ) : st.trend === 'down' ? (
                              <span className="text-emerald-400">↓ Giảm</span>
                            ) : (
                              <span className="text-slate-400">→ Ổn định</span>
                            )}
                          </span>
                        </div>
                      </div>

                      {/* Thanh tiến độ mực nước so với 3 cấp Báo động */}
                      <div className="relative h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${waterPct}%`,
                            background:
                              st.alert_status === 'alert3'
                                ? '#ef4444'
                                : st.alert_status === 'alert2'
                                ? '#f97316'
                                : st.alert_status === 'alert1'
                                ? '#facc15'
                                : '#22d3ee',
                          }}
                        />
                      </div>

                      <div className="flex justify-between text-[9px] text-slate-500 font-mono">
                        <span>0m</span>
                        <span className="text-yellow-500">BĐ1: {st.alert_level_1_m}m</span>
                        <span className="text-orange-500">BĐ2: {st.alert_level_2_m}m</span>
                        <span className="text-red-500">BĐ3: {st.alert_level_3_m}m</span>
                      </div>
                    </div>

                    {/* Lưu lượng dòng chảy & Lượng mưa */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                        <span className="text-[10px] text-slate-500 block">Lưu Lượng Dòng Chảy (Mô phỏng giả lập)</span>
                        <span className="font-mono font-bold text-slate-200">
                          {st.flow_rate_m3s} m³/s
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                        <span className="text-[10px] text-slate-500 block">Mưa Tích Lũy 24h</span>
                        <span className="font-mono font-bold text-cyan-300">
                          {st.rainfall_24h_mm} mm
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">
                      Cập nhật: {st.lastUpdated}
                    </span>
                    {onFlyToPoint && (
                      <button
                        onClick={() => onFlyToPoint(st.coordinates, st.name)}
                        className="px-2.5 py-1 rounded-lg bg-cyan-950 hover:bg-cyan-900 border border-cyan-800/50 text-cyan-300 text-xs font-semibold flex items-center gap-1 transition"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Bay 3D</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Hồ Chứa Thủy Lợi & Thủy Điện */}
      {(activeTab === 'all' || activeTab === 'reservoirs') && (
        <section className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-400 shrink-0" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Hệ Thống 10 Hồ Thủy Lợi & Thủy Điện Trọng Điểm ({filteredReservoirs.length} công trình)
              </h3>
            </div>
            <span className="text-xs text-slate-400">Theo dõi dung tích &amp; mô phỏng điều tiết lũ hạ du (chưa kết nối SCADA thực tế)</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredReservoirs.map((res) => {
              const alert = getAlertBadge(res.alert_status);
              const isHydro = res.type === 'hydropower';

              return (
                <div
                  key={res.id}
                  className="glass-panel p-5 rounded-2xl border-white/5 hover:border-emerald-500/30 transition group flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-base font-bold text-white group-hover:text-emerald-300 transition">
                            {res.name}
                          </h4>
                          {isHydro && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                              Thủy điện
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400">
                          {res.district} • {res.province} (Lưu vực: {res.river})
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] border ${alert.cls}`}>
                          {alert.label}
                        </span>
                        <DataStatusBadge status="simulated" />
                      </div>
                    </div>

                    {/* Dung tích & % nước */}
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5">
                      <div className="flex justify-between items-baseline text-xs">
                        <span className="text-slate-400">Tỷ lệ dung tích hồ:</span>
                        <span className="font-mono font-black text-cyan-300 text-lg">
                          {res.capacity_current_pct.toFixed(1)}%
                        </span>
                      </div>

                      <div className="relative h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.min(100, res.capacity_current_pct)}%`,
                            background:
                              res.capacity_current_pct >= 90
                                ? '#ef4444'
                                : res.capacity_current_pct >= 80
                                ? '#f97316'
                                : res.capacity_current_pct >= 65
                                ? '#facc15'
                                : '#22d3ee',
                          }}
                        />
                      </div>

                      <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                        <span>Chứa: {(res.capacity_current_m3 / 1e6).toFixed(1)} tr m³</span>
                        <span>Toàn bộ: {(res.capacity_total_m3 / 1e6).toFixed(1)} tr m³</span>
                      </div>
                    </div>

                    {/* Lưu lượng về / Xả tràn */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                        <span className="text-[10px] text-slate-500 block">Lưu Lượng Về (Giả lập)</span>
                        <span className="font-mono font-bold text-emerald-400">
                          {res.inflow_m3s} m³/s
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                        <span className="text-[10px] text-slate-500 block">Xả Qua Tràn (Giả lập)</span>
                        <span className="font-mono font-bold text-orange-400">
                          {res.outflow_m3s} m³/s
                        </span>
                      </div>
                    </div>

                    {/* Trạng thái cửa xả */}
                    <div className="flex items-center justify-between text-xs px-2 py-1 rounded-lg bg-slate-950/60 border border-slate-800">
                      <span className="text-slate-400">Cửa van xả lũ:</span>
                      <span className="font-semibold text-slate-200">
                        {res.spillway_open ? (
                          <span className="text-red-400 font-bold">
                            🚨 Mở {res.spillway_gates_open}/{res.spillway_gates_total} cửa
                          </span>
                        ) : (
                          <span className="text-cyan-400">Đang đóng ({res.spillway_gates_total} cửa sẵn sàng)</span>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Actions: Xem mặt cắt đập & Bay 3D */}
                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                    {onSelectReservoir && (
                      <button
                        onClick={() => onSelectReservoir(res)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 transition"
                      >
                        <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Mặt Cắt Đập</span>
                      </button>
                    )}

                    {onFlyToPoint && (
                      <button
                        onClick={() => onFlyToPoint(res.coordinates, res.name)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-950 hover:bg-emerald-900 border border-emerald-800/50 text-emerald-300 text-xs font-semibold flex items-center gap-1 transition"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Bay 3D</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Mạng Lưới Trạm Đo Mưa */}
      {(activeTab === 'all' || activeTab === 'rain') && (
        <section className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-2">
              <CloudRain className="w-4 h-4 text-blue-400 shrink-0" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Mạng Lưới 13 Trạm Đo Mưa Tự Động Toàn Vùng ({filteredRain.length} trạm)
              </h3>
            </div>
            <span className="text-xs text-slate-400">Cảnh báo mưa cực đoan & lũ quét vùng cao</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {filteredRain.map((rn) => {
              const alert = getAlertBadge(rn.alert_status);

              return (
                <div
                  key={rn.id}
                  className="glass-panel p-4 rounded-2xl border-white/5 hover:border-blue-500/30 transition group flex flex-col justify-between space-y-2.5"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-1">
                      <div>
                        <h4 className="text-sm font-bold text-white group-hover:text-cyan-300 transition">
                          {rn.name}
                        </h4>
                        <span className="text-[11px] text-slate-400">
                          {rn.district} (+{rn.elevation_m}m)
                        </span>
                      </div>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] border ${alert.cls} shrink-0`}>
                        {alert.label}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400">Mưa 24 giờ:</span>
                        <span className="font-mono font-bold text-white">
                          {rn.rainfall_24h_mm} mm
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400">Cường độ 1h:</span>
                        <span className="font-mono font-bold text-cyan-300">
                          {rn.rainfall_1h_mm} mm/h
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                    <span className="text-[9px] text-slate-500 truncate max-w-[120px]">
                      {rn.description}
                    </span>
                    {onFlyToPoint && (
                      <button
                        onClick={() => onFlyToPoint(rn.coordinates, rn.name)}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold flex items-center gap-1 transition"
                      >
                        <Compass className="w-3 h-3 text-cyan-400" />
                        <span>3D</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
