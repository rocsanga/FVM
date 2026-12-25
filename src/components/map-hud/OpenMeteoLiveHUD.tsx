/**
 * src/components/map-hud/OpenMeteoLiveHUD.tsx
 * Phân Hệ Khí Tượng & Nguy Cơ Lũ Thời Gian Thực - Open-Meteo Live Regional HUD
 * Cung cấp số liệu khí tượng thực tế 100% riêng biệt cho từng khu vực:
 * Nha Trang, Ninh Hòa, Cam Ranh, Diên Khánh, Khánh Vĩnh, Phan Rang...
 * Thể hiện rõ: Có đang mưa không, Nhiệt độ, Mưa 1h, Mưa tích lũy 24h, và Cảnh báo lũ vùng.
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  CloudSun,
  CloudRain,
  Wind,
  Droplets,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  MapPin,
  AlertTriangle,
  Compass,
  ShieldCheck,
  Filter,
  Layers,
  ExternalLink,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  WeatherApiLoader,
  DistrictRegionalWeatherFlood,
  CoastalMarineTideBay,
  REGIONAL_AREAS_CONFIG,
} from '../../data/loaders/weatherApiLoader';
import { TelemetryStreamService } from '../../data/repositories/HydrologyRepository';

export interface OpenMeteoLiveHUDProps {
  showRainGrid?: boolean;
  onToggleRainGrid?: () => void;
  onFlyToRegion?: (coords?: [number, number], zoom?: number, pitch?: number, bearing?: number) => void;
  onSelectArea?: (areaId: string) => void;
  onFloodRiskDetected?: (hasRisk: boolean) => void;
  isHidden?: boolean;
  onToggleHidden?: (hidden: boolean) => void;
  hideTriggerButton?: boolean;
}

export const OpenMeteoLiveHUD: React.FC<OpenMeteoLiveHUDProps> = ({
  onFlyToRegion,
  onSelectArea,
  onFloodRiskDetected,
  isHidden: controlledHidden,
  onToggleHidden,
  hideTriggerButton = false,
}) => {
  const [regions, setRegions] = useState<DistrictRegionalWeatherFlood[]>([]);
  const [marineBays, setMarineBays] = useState<CoastalMarineTideBay[]>([]);
  const [selectedRegionId, setSelectedRegionId] = useState<string>('nha_trang');
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [internalHidden, setInternalHidden] = useState<boolean>(false);
  const [hudViewMode, setHudViewMode] = useState<'detail' | 'matrix'>('detail');
  const [matrixFilter, setMatrixFilter] = useState<'all' | 'kh' | 'nt' | 'raining' | 'alert'>('all');

  const isHidden = controlledHidden !== undefined ? controlledHidden : internalHidden;
  const setHidden = useCallback(
    (next: boolean) => {
      if (controlledHidden === undefined) {
        setInternalHidden(next);
      }
      onToggleHidden?.(next);
    },
    [controlledHidden, onToggleHidden]
  );

  const onFloodRiskDetectedRef = useRef(onFloodRiskDetected);
  onFloodRiskDetectedRef.current = onFloodRiskDetected;

  // Nạp toàn bộ dữ liệu khí tượng & lũ cho 11 khu vực
  const loadAllRegionalWeather = useCallback(async (forceRefresh = false) => {
    try {
      if (forceRefresh) setIsRefreshing(true);
      else setLoading(true);

      const telemetryService = TelemetryStreamService.getInstance();
      const simMode = telemetryService.getSimulationMode();
      const currentStations = telemetryService.getStations();

      const [data, marineData] = await Promise.all([
        WeatherApiLoader.fetchMultiRegionLiveWeather(
          simMode === 'live_weather' ? undefined : currentStations
        ),
        WeatherApiLoader.fetchCoastalMarineTide().catch(() => []),
      ]);
      setRegions(data);
      if (marineData.length > 0) setMarineBays(marineData);

      // Chỉ kích hoạt trạng thái cảnh báo lũ thực tế khi lượng mưa thực đo / dự báo Open-Meteo vượt ngưỡng
      const hasLiveRisk = data.some(
        (r) => r.accumulated_24h_mm >= 50 || r.precipitation_1h_mm >= 10
      );
      onFloodRiskDetectedRef.current?.(hasLiveRisk);

      // Chỉ đồng bộ lại trạm mưa khi người dùng bấm làm mới chủ động (tránh gọi trùng lúc khởi động với App.tsx)
      if (forceRefresh) {
        await telemetryService.syncWithRealWeatherApi();
      }
    } catch (err) {
      console.warn('[OpenMeteoLiveHUD] Lỗi nạp thời tiết đa vùng:', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAllRegionalWeather();
    // Tự động làm mới mỗi 10 phút để đảm bảo số liệu thời gian thực
    const timer = setInterval(() => {
      loadAllRegionalWeather(true);
    }, 10 * 60 * 1000);
    return () => clearInterval(timer);
  }, [loadAllRegionalWeather]);

  // Vùng hiện đang được chọn
  const activeRegion = useMemo(() => {
    const found = regions.find((r) => r.id === selectedRegionId);
    if (found) return found;
    return regions[0] || null;
  }, [regions, selectedRegionId]);

  // Dữ liệu triều cường Open-Meteo Marine gắn với vùng ven biển/cửa sông đang chọn
  const activeMarineBay = useMemo(() => {
    if (!activeRegion || marineBays.length === 0) return null;
    return marineBays.find((b) => b.region_ids.includes(activeRegion.id)) || null;
  }, [activeRegion, marineBays]);

  // Điều hướng camera tới vùng
  const handleFlyToCurrent = useCallback(() => {
    if (!activeRegion || !onFlyToRegion) return;
    onFlyToRegion(
      activeRegion.coordinates,
      activeRegion.camera.zoom,
      activeRegion.camera.pitch,
      activeRegion.camera.bearing
    );
  }, [activeRegion, onFlyToRegion]);

  const handleSelectAndFly = useCallback(
    (region: DistrictRegionalWeatherFlood) => {
      setSelectedRegionId(region.id);
      if (onSelectArea) onSelectArea(region.id);
      if (onFlyToRegion) {
        onFlyToRegion(
          region.coordinates,
          region.camera.zoom,
          region.camera.pitch,
          region.camera.bearing
        );
      }
    },
    [onFlyToRegion, onSelectArea]
  );

  // Danh sách lọc cho bảng ma trận so sánh
  const filteredMatrixRegions = useMemo(() => {
    return regions.filter((r) => {
      if (matrixFilter === 'kh') return r.province === 'Khánh Hòa';
      if (matrixFilter === 'nt') return r.province === 'Ninh Thuận';
      if (matrixFilter === 'raining') return r.isRaining;
      if (matrixFilter === 'alert') return r.floodRiskLevel !== 'safe';
      return true;
    });
  }, [regions, matrixFilter]);

  // Thống kê nhanh toàn vùng
  const regionalStats = useMemo(() => {
    const rainingCount = regions.filter((r) => r.isRaining).length;
    const alertCount = regions.filter((r) => r.floodRiskLevel !== 'safe').length;
    return { rainingCount, alertCount };
  }, [regions]);

  if (isHidden) {
    if (hideTriggerButton) {
      return null;
    }
    return (
      <div className="absolute top-[56px] sm:top-16 left-2.5 sm:left-4 z-20 pointer-events-auto select-none">
        <button
          onClick={() => setHidden(false)}
          className="glass-panel h-8 px-2.5 rounded-xl border border-white/12 hover:border-cyan-500/40 bg-slate-950/88 text-[11px] font-semibold text-slate-200 hover:text-cyan-300 shadow-lg flex items-center gap-1.5 transition"
          title="Hiện bảng Vùng & Khí tượng Open-Meteo"
        >
          {activeRegion?.isRaining ? (
            <CloudRain className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          ) : (
            <CloudSun className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          )}
          <span className="truncate max-w-[140px]">
            {activeRegion
              ? `${activeRegion.shortName} • ${activeRegion.temperature_c.toFixed(1)}°C`
              : 'Vùng Open-Meteo'}
          </span>
          <Eye className="w-3 h-3 text-slate-400 shrink-0" />
        </button>
      </div>
    );
  }

  if (loading && regions.length === 0) {
    return (
      <div className="absolute top-[56px] sm:top-16 left-2.5 right-14 sm:right-auto sm:left-4 z-30 pointer-events-auto max-w-md">
        <div className="glass-panel px-3 py-2 rounded-2xl border-white/10 flex items-center justify-between gap-2 text-xs text-cyan-300 shadow-xl bg-slate-950/80">
          <div className="flex items-center gap-2 min-w-0">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400 shrink-0" />
            <span className="truncate">Đang kết nối Open-Meteo 11 khu vực...</span>
          </div>
          <button
            onClick={() => setHidden(true)}
            className="p-1 rounded-lg border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white transition shrink-0"
            title="Ẩn bảng vùng Open-Meteo"
          >
            <EyeOff className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`absolute top-[56px] sm:top-16 left-2.5 sm:left-4 pointer-events-auto sm:w-full sm:max-w-md select-none ${
        isExpanded ? 'right-2.5 sm:right-auto z-40' : 'right-14 sm:right-auto z-30'
      }`}
    >
      <div className="glass-panel rounded-2xl border border-white/10 shadow-2xl overflow-hidden bg-slate-950/90 text-slate-100 transition-all">
        {/* ── 1. Compact Header Bar (Quick Area Switcher & Status) ─────── */}
        <div className="p-2 sm:p-2.5 space-y-1.5 sm:space-y-2 border-b border-white/5">
          {/* Hàng chọn vùng nhanh */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="min-w-0 flex-1 flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 shrink-0">
                <MapPin className="w-3 h-3 text-cyan-400" />
                Vùng:
              </span>
              {REGIONAL_AREAS_CONFIG.slice(0, 6).map((cfg) => {
                const isSelected = activeRegion?.id === cfg.id;
                const regData = regions.find((r) => r.id === cfg.id);
                return (
                  <button
                    key={cfg.id}
                    onClick={() => {
                      setSelectedRegionId(cfg.id);
                      if (onSelectArea) onSelectArea(cfg.id);
                    }}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition flex items-center gap-1 ${
                      isSelected
                        ? 'bg-cyan-600 text-white shadow-sm shadow-cyan-600/40'
                        : 'bg-slate-900/80 text-slate-300 hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    <span>{cfg.shortName}</span>
                    {regData?.isRaining && (
                      <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                    )}
                  </button>
                );
              })}

              {/* Dropdown danh sách đầy đủ tất cả vùng */}
              <select
                value={activeRegion?.id || 'nha_trang'}
                onChange={(e) => {
                  setSelectedRegionId(e.target.value);
                  if (onSelectArea) onSelectArea(e.target.value);
                }}
                className="bg-slate-900 text-slate-300 border border-slate-700 rounded-lg text-[11px] px-1.5 py-0.5 focus:outline-none focus:border-cyan-400"
              >
                <optgroup label="Tỉnh Khánh Hòa">
                  {REGIONAL_AREAS_CONFIG.filter((c) => c.province === 'Khánh Hòa').map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Tỉnh Ninh Thuận">
                  {REGIONAL_AREAS_CONFIG.filter((c) => c.province === 'Ninh Thuận').map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            {/* Các nút công cụ bên phải */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => loadAllRegionalWeather(true)}
                disabled={isRefreshing}
                className={`p-1.5 rounded-xl border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-cyan-300 transition ${
                  isRefreshing ? 'animate-spin text-cyan-400' : ''
                }`}
                title="Cập nhật trực tiếp số liệu từ Open-Meteo"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="p-1.5 rounded-xl border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white transition"
                title={isExpanded ? 'Thu gọn' : 'Xem chi tiết & So sánh'}
              >
                {isExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                onClick={() => {
                  setIsExpanded(false);
                  setHidden(true);
                }}
                className="p-1.5 rounded-xl border border-slate-800 hover:bg-rose-950/60 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 transition"
                title="Ẩn bảng vùng & API Open-Meteo"
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Hàng thông tin tóm lược của Vùng đang chọn */}
          {activeRegion && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-0.5">
              {/* Bên trái: Trạng thái mưa + Nhiệt độ */}
              <div
                className="flex items-center gap-2 sm:gap-2.5 cursor-pointer group min-w-0 flex-1 overflow-hidden"
                onClick={handleFlyToCurrent}
                title={`Nhấp để bay tới trung tâm ${activeRegion.name}`}
              >
                <div
                  className={`p-1.5 sm:p-2 rounded-xl border transition-transform group-hover:scale-105 shrink-0 ${
                    activeRegion.isRaining
                      ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-400'
                      : 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300'
                  }`}
                >
                  {activeRegion.isRaining ? (
                    <CloudRain className="w-4 h-4 animate-bounce" />
                  ) : (
                    <CloudSun className="w-4 h-4" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs sm:text-sm font-black text-white tracking-wide font-mono">
                      {activeRegion.temperature_c.toFixed(1)}°C
                    </span>
                    <span className="text-[10px] sm:text-[11px] text-slate-400 truncate">
                      (Cảm nhận {activeRegion.apparent_temperature_c.toFixed(1)}°C)
                    </span>
                  </div>

                  {/* THỂ HIỆN CÓ ĐANG MƯA KHÔNG (Rõ ràng bằng Badge) */}
                  <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                    {activeRegion.isRaining ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-[10px] font-bold whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
                        Đang Mưa ({activeRegion.precipitation_1h_mm} mm/h)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        Tạnh Ráo
                      </span>
                    )}

                    <span className="text-[10px] text-slate-400 truncate max-w-[140px]">
                      {activeRegion.weather_description}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bên phải: Cảnh báo Lũ của vùng + Nút bay tới */}
              <div className="flex items-center justify-between sm:flex-col sm:items-end gap-1.5 shrink-0 w-full sm:w-auto">
                {/* Badge Nguy Cơ Lũ Khu Vực */}
                <div
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border flex items-center gap-1 whitespace-nowrap ${
                    activeRegion.floodRiskLevel === 'alert3'
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/50 animate-pulse'
                      : activeRegion.floodRiskLevel === 'alert2'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                      : activeRegion.floodRiskLevel === 'alert1'
                      ? 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40'
                      : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  }`}
                  title={activeRegion.actionAdvice}
                >
                  {activeRegion.floodRiskLevel !== 'safe' ? (
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                  ) : (
                    <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />
                  )}
                  <span>{activeRegion.floodRiskText}</span>
                </div>

                {/* Nút Bay Tới */}
                <button
                  onClick={handleFlyToCurrent}
                  className="px-2 py-1 rounded-lg bg-sky-950/80 hover:bg-sky-900 border border-sky-700/60 text-sky-300 hover:text-white text-[10px] font-semibold flex items-center gap-1 transition whitespace-nowrap"
                  title={`Bay camera tới trung tâm ${activeRegion.name}`}
                >
                  <Compass className="w-3 h-3 shrink-0" />
                  <span className="sm:hidden">Bay Tới</span>
                  <span className="hidden sm:inline">Bay Tới {activeRegion.shortName}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ── 2. Expanded Detail / Comparative Matrix Panel ──────────── */}
        {isExpanded && activeRegion && (
          <div className="p-2.5 sm:p-3 space-y-3 bg-slate-900/50 text-xs max-h-[min(56dvh,460px)] overflow-y-auto">
            {/* View Mode Switcher Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setHudViewMode('detail')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 ${
                    hudViewMode === 'detail'
                      ? 'bg-cyan-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <MapPin className="w-3 h-3" />
                  <span>Chi Tiết {activeRegion.shortName}</span>
                </button>

                <button
                  onClick={() => setHudViewMode('matrix')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 ${
                    hudViewMode === 'matrix'
                      ? 'bg-cyan-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  <span>11 Khu Vực ({regions.length})</span>
                </button>
              </div>

              {/* Thống kê cảnh báo nhanh */}
              <div className="flex items-center gap-1.5 text-[10px]">
                {regionalStats.rainingCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    🌧️ {regionalStats.rainingCount} vùng mưa
                  </span>
                )}
                {regionalStats.alertCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                    ⚠️ {regionalStats.alertCount} cảnh báo lũ
                  </span>
                )}
              </div>
            </div>

            {/* TAB 1: CHI TIẾT VÙNG ĐANG CHỌN */}
            {hudViewMode === 'detail' && (
              <div className="space-y-3">
                {/* 4 Khối Chỉ Số Khí Tượng Cốt Lõi */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-800 flex flex-col items-center justify-center">
                    <span className="text-[10px] text-slate-400 mb-0.5">Trạng Thái</span>
                    <span
                      className={`font-bold font-mono text-[11px] ${
                        activeRegion.isRaining ? 'text-cyan-400' : 'text-emerald-400'
                      }`}
                    >
                      {activeRegion.isRaining ? 'Đang Mưa' : 'Tạnh Ráo'}
                    </span>
                  </div>

                  <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-800 flex flex-col items-center justify-center">
                    <div className="flex items-center gap-0.5 text-slate-400 mb-0.5">
                      <CloudRain className="w-3 h-3 text-cyan-400" />
                      <span className="text-[10px]">Mưa 1h</span>
                    </div>
                    <span className="font-bold text-white font-mono">
                      {activeRegion.precipitation_1h_mm} <span className="text-[9px] font-normal">mm</span>
                    </span>
                  </div>

                  <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-800 flex flex-col items-center justify-center">
                    <span className="text-[10px] text-slate-400 mb-0.5">Mưa 24h Qua</span>
                    <span className="font-bold text-emerald-300 font-mono">
                      {activeRegion.accumulated_24h_mm} <span className="text-[9px] font-normal">mm</span>
                    </span>
                  </div>

                  <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-800 flex flex-col items-center justify-center">
                    <span className="text-[10px] text-slate-400 mb-0.5">Dự Báo 24h</span>
                    <span className="font-bold text-cyan-300 font-mono">
                      +{activeRegion.forecast_24h_mm} <span className="text-[9px] font-normal">mm</span>
                    </span>
                  </div>
                </div>

                {/* Hàng Khí Quyển Phụ: Độ ẩm, Gió, Cảm nhận */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-2 text-[10px] bg-slate-950/50 p-2 rounded-xl border border-slate-800/80">
                  <div className="flex items-center gap-1.5 text-slate-300">
                    <Droplets className="w-3 h-3 text-cyan-400" />
                    <span>Độ ẩm: <strong>{activeRegion.relative_humidity_pct}%</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-300">
                    <Wind className="w-3 h-3 text-indigo-400" />
                    <span>Gió: <strong>{activeRegion.wind_speed_kmh} km/h</strong></span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-300">
                    <span>Cập nhật: <strong className="font-mono text-cyan-300">{activeRegion.fetchedAt}</strong></span>
                  </div>
                </div>

                {/* Triều cường & Mực nước biển Open-Meteo Marine (vùng cửa sông/ven biển) */}
                {activeMarineBay && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] bg-sky-950/40 px-2.5 py-2 rounded-xl border border-sky-700/40">
                    <div className="flex items-center gap-1.5 text-sky-200">
                      <span className="font-bold">🌊 Triều cường ({activeMarineBay.estuary}):</span>
                      <span className="font-mono text-cyan-300 font-bold">
                        MSL {activeMarineBay.current_sea_level_msl_m >= 0 ? '+' : ''}{activeMarineBay.current_sea_level_msl_m.toFixed(2)} m
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-300 font-mono">
                      <span>Đỉnh 72h: <strong className="text-amber-300">+{activeMarineBay.peak_72h_sea_level_msl_m.toFixed(2)} m</strong></span>
                      <span>Sóng: <strong className="text-sky-300">{activeMarineBay.peak_72h_wave_height_m.toFixed(1)} m</strong></span>
                    </div>
                  </div>
                )}

                {/* KHỐI ĐẶC THÙ: DỮ LIỆU LŨ & THỦY VĂN KHU VỰC NÀY */}
                <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                    <div className="flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                      <span className="font-bold text-white text-[11px] uppercase tracking-wide">
                        Giám Sát Thủy Văn & Lũ: {activeRegion.name}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400">
                      Thuộc {activeRegion.province}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="text-slate-400">Lưu vực sông ảnh hưởng:</span>
                      <span className="font-semibold text-slate-200 text-right">{activeRegion.relatedRiver}</span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="text-slate-400">Trạm quan trắc liên kết:</span>
                      <span className="font-mono text-cyan-300 font-medium text-right">
                        {activeRegion.relatedStationName}
                        {activeRegion.riverWaterLevel_m !== undefined && (
                          <span className="text-white ml-1 font-bold">
                            (H = {activeRegion.riverWaterLevel_m.toFixed(2)}m
                            {activeRegion.riverTrend === 'up' ? ' ↗' : activeRegion.riverTrend === 'down' ? ' ↘' : ' ➔'})
                          </span>
                        )}
                      </span>
                    </div>

                    {/* Vùng trũng rốn lũ nguy cơ ngập */}
                    <div className="pt-1">
                      <span className="text-slate-400 text-[10px] block mb-1">
                        Khu vực trũng thấp, rốn lũ xung yếu trong địa bàn:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {activeRegion.floodVulnerableAreas.map((area, idx) => (
                          <span
                            key={idx}
                            className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 text-[10px]"
                          >
                            • {area}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Khuyến cáo tác chiến */}
                    <div className="p-2 rounded-lg bg-slate-900/90 border border-amber-500/20 text-[10px] text-amber-200/90 leading-relaxed mt-1">
                      <strong>Khuyến cáo:</strong> {activeRegion.actionAdvice}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: BẢNG MA TRẬN TỔNG HỢP SO SÁNH TẤT CẢ 11 KHU VỰC */}
            {hudViewMode === 'matrix' && (
              <div className="space-y-2.5">
                {/* Bộ lọc ma trận */}
                <div className="flex flex-wrap items-center gap-1 text-[10px]">
                  <span className="text-slate-400 flex items-center gap-1 mr-1">
                    <Filter className="w-2.5 h-2.5" /> Lọc:
                  </span>
                  {[
                    { id: 'all', label: `Tất Cả (${regions.length})` },
                    { id: 'kh', label: 'Khánh Hòa' },
                    { id: 'nt', label: 'Ninh Thuận' },
                    { id: 'raining', label: 'Đang Mưa 🌧️' },
                    { id: 'alert', label: 'Cảnh Báo Lũ ⚠️' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setMatrixFilter(f.id as any)}
                      className={`px-2 py-0.5 rounded-md transition ${
                        matrixFilter === f.id
                          ? 'bg-cyan-600 text-white font-bold'
                          : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Danh sách thẻ từng vùng */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {filteredMatrixRegions.map((reg) => {
                    const isSelected = activeRegion?.id === reg.id;
                    return (
                      <div
                        key={reg.id}
                        onClick={() => handleSelectAndFly(reg)}
                        className={`p-2.5 rounded-xl border transition cursor-pointer ${
                          isSelected
                            ? 'bg-cyan-950/50 border-cyan-500/60 shadow-md shadow-cyan-950'
                            : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-white text-[11px] truncate">
                            {reg.name}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {reg.temperature_c.toFixed(1)}°C
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[10px] mb-1.5">
                          {reg.isRaining ? (
                            <span className="text-cyan-300 font-semibold flex items-center gap-1">
                              🌧️ Đang mưa ({reg.precipitation_1h_mm} mm)
                            </span>
                          ) : (
                            <span className="text-emerald-400 flex items-center gap-1">
                              ☀️ Tạnh ráo
                            </span>
                          )}
                          <span className="text-slate-400 font-mono">
                            24h: {reg.accumulated_24h_mm}mm
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[10px]">
                          <span
                            className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                              reg.floodRiskLevel === 'alert3'
                                ? 'bg-rose-500/20 text-rose-300'
                                : reg.floodRiskLevel === 'alert2'
                                ? 'bg-amber-500/20 text-amber-300'
                                : reg.floodRiskLevel === 'alert1'
                                ? 'bg-yellow-500/20 text-yellow-300'
                                : 'bg-emerald-500/10 text-emerald-300'
                            }`}
                          >
                            {reg.floodRiskText}
                          </span>

                          <span className="text-cyan-400 hover:underline flex items-center gap-0.5 text-[9px]">
                            Bay tới <Compass className="w-2.5 h-2.5" />
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Chân Trang HUD */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800 text-[9px] text-slate-400">
              <div className="flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                <span>100% Khí tượng thực tế Open-Meteo • 11 Khu vực độc lập</span>
              </div>
              <button
                onClick={handleFlyToCurrent}
                className="text-cyan-400 hover:text-cyan-300 underline font-medium flex items-center gap-0.5"
              >
                Định vị {activeRegion.shortName} <ExternalLink className="w-2.5 h-2.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
