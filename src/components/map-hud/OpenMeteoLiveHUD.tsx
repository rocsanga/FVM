/**
 * src/components/map-hud/OpenMeteoLiveHUD.tsx
 * Phân Hệ Khí Tượng Thời Gian Thực - Open-Meteo Live Weather & Rainfall HUD
 * Hiển thị số liệu khí tượng thực tế 100% không mô phỏng (Nhiệt độ, Độ ẩm, Gió, Mưa tích lũy)
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  CloudSun,
  CloudRain,
  Wind,
  Droplets,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Radio,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { WeatherApiLoader, RegionalLiveWeather } from '../../data/loaders/weatherApiLoader';
import { TelemetryStreamService } from '../../data/repositories/HydrologyRepository';

interface OpenMeteoLiveHUDProps {
  showRainGrid: boolean;
  onToggleRainGrid: () => void;
  onFlyToRegion?: () => void;
}

export const OpenMeteoLiveHUD: React.FC<OpenMeteoLiveHUDProps> = ({
  showRainGrid,
  onToggleRainGrid,
  onFlyToRegion,
}) => {
  const [weather, setWeather] = useState<RegionalLiveWeather | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const loadLiveWeather = useCallback(async (forceRefresh = false) => {
    try {
      if (forceRefresh) setIsRefreshing(true);
      else setLoading(true);

      const data = await WeatherApiLoader.fetchRegionalLiveWeather(
        12.25,
        109.19,
        'TP. Nha Trang & Khánh Hòa'
      );
      setWeather(data);

      // Đồng bộ đồng thời cho các trạm đo mưa của Telemetry Stream
      const telemetryService = TelemetryStreamService.getInstance();
      await telemetryService.syncWithRealWeatherApi();
    } catch (err) {
      console.warn('[OpenMeteoLiveHUD] Lỗi nạp thời tiết:', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadLiveWeather();
    // Tự động làm mới mỗi 10 phút để giữ số liệu thực tế cập nhật
    const timer = setInterval(() => {
      loadLiveWeather(true);
    }, 10 * 60 * 1000);
    return () => clearInterval(timer);
  }, [loadLiveWeather]);

  if (loading && !weather) {
    return (
      <div className="absolute top-16 left-4 z-30 pointer-events-auto">
        <div className="glass-panel px-3 py-2 rounded-2xl border-white/10 flex items-center gap-2 text-xs text-cyan-300 shadow-xl bg-slate-950/80 backdrop-blur-md">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
          <span>Đang kết nối Open-Meteo Live...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute top-16 left-4 z-30 pointer-events-auto max-w-sm">
      <div className="glass-panel rounded-2xl border-white/10 shadow-2xl overflow-hidden bg-slate-950/85 backdrop-blur-md text-slate-100 transition-all">
        {/* Header Compact Pill */}
        <div className="p-2.5 flex items-center justify-between gap-3 border-b border-white/5">
          <div
            className="flex items-center gap-2 cursor-pointer select-none group"
            onClick={onFlyToRegion}
            title="Nhấp để định vị trung tâm Khánh Hòa"
          >
            <div className="p-1.5 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 text-cyan-400 group-hover:scale-105 transition-transform">
              {weather && weather.precipitation_1h_mm > 0 ? (
                <CloudRain className="w-4 h-4 text-cyan-400 animate-bounce" />
              ) : (
                <CloudSun className="w-4 h-4 text-cyan-300" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-white tracking-wide">
                  {weather?.temperature_c.toFixed(1)}°C
                </span>
                <span className="text-[10px] text-slate-400">
                  (Cảm nhận {weather?.apparent_temperature_c.toFixed(1)}°C)
                </span>
              </div>
              <div className="flex items-center gap-1 text-[10px] text-cyan-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="truncate max-w-[150px] font-medium">
                  {weather?.weather_description || 'Thời tiết thực tế'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {/* Nút Làm Mới Live */}
            <button
              onClick={() => loadLiveWeather(true)}
              disabled={isRefreshing}
              className={`p-1.5 rounded-xl border border-slate-800 hover:bg-slate-800/80 text-slate-400 hover:text-cyan-300 transition ${
                isRefreshing ? 'animate-spin text-cyan-400' : ''
              }`}
              title="Cập nhật dữ liệu Open-Meteo thời gian thực mới nhất"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>

            {/* Nút Thu Gọn / Mở Rộng */}
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-1.5 rounded-xl border border-slate-800 hover:bg-slate-800/80 text-slate-400 hover:text-white transition"
              title={isExpanded ? 'Thu gọn' : 'Xem chi tiết khí tượng'}
            >
              {isExpanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Extended Weather Details */}
        {isExpanded && (
          <div className="p-3 space-y-3 bg-slate-900/40 text-xs">
            {/* Thông số khí quyển chi tiết */}
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800/80 flex flex-col items-center justify-center">
                <div className="flex items-center gap-1 text-slate-400 mb-0.5">
                  <Droplets className="w-3 h-3 text-cyan-400" />
                  <span>Độ ẩm</span>
                </div>
                <span className="font-bold text-white font-mono">
                  {weather?.relative_humidity_pct}%
                </span>
              </div>

              <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800/80 flex flex-col items-center justify-center">
                <div className="flex items-center gap-1 text-slate-400 mb-0.5">
                  <Wind className="w-3 h-3 text-indigo-400" />
                  <span>Tốc độ gió</span>
                </div>
                <span className="font-bold text-white font-mono">
                  {weather?.wind_speed_kmh} <span className="text-[9px] font-normal">km/h</span>
                </span>
              </div>

              <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800/80 flex flex-col items-center justify-center">
                <div className="flex items-center gap-1 text-slate-400 mb-0.5">
                  <CloudRain className="w-3 h-3 text-emerald-400" />
                  <span>Mưa 24h</span>
                </div>
                <span className="font-bold text-emerald-300 font-mono">
                  {weather?.accumulated_24h_mm} <span className="text-[9px] font-normal">mm</span>
                </span>
              </div>
            </div>

            {/* Dự báo 24h & Nguồn Dữ Liệu Thực Tế */}
            <div className="flex items-center justify-between text-[10px] px-2 py-1.5 rounded-xl bg-slate-950/80 border border-slate-800 text-slate-300">
              <span className="text-slate-400">Dự báo 24h tới:</span>
              <span className="font-bold text-cyan-300 font-mono">
                +{weather?.forecast_24h_mm} mm
              </span>
              <span className="text-slate-500">•</span>
              <span className="text-slate-400">Cập nhật:</span>
              <span className="font-mono text-slate-200">{weather?.fetchedAt}</span>
            </div>

            {/* Công tắc Bật/Tắt Lưới Mưa Thực Tế Không Gian */}
            <button
              onClick={onToggleRainGrid}
              className={`w-full py-1.5 px-3 rounded-xl font-medium text-xs flex items-center justify-center gap-2 transition ${
                showRainGrid
                  ? 'bg-cyan-500/20 border border-cyan-500/50 text-cyan-200'
                  : 'bg-slate-800/70 hover:bg-slate-800 border border-slate-700/80 text-slate-300'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              <span>{showRainGrid ? 'Ẩn Lưới Mưa Không Gian' : 'Hiện Lưới Mưa Trên Địa Hình 3D'}</span>
            </button>

            {/* Tag Xác Nhận Thực Tế */}
            <div className="flex items-center gap-1.5 text-[9px] text-emerald-400/90 justify-center">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              <span>100% Thực Tế • Trực Tiếp Open-Meteo API (Zero Key)</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
