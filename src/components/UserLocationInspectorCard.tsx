/**
 * src/components/UserLocationInspectorCard.tsx
 * Thẻ Giám Sát Ngập Lụt Xung Quanh, Mưa & Gió Tại Vị Trí Người Dùng
 * Tầng Giao Diện Người Dùng (UI Presentation Layer)
 */

import React, { useState } from 'react';
import {
  LocateFixed,
  Navigation,
  Crosshair,
  CloudRain,
  Wind,
  Waves,
  Compass,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  EyeOff,
  PowerOff,
  RefreshCw,
} from 'lucide-react';
import { SimulationSafetyDisclaimer } from './SimulationSafetyDisclaimer';
import {
  ENABLE_USER_LOCATION_FEATURE,
  type InspectionRadiusMeters,
  type NearbyFloodSummary,
  type PointWeatherWindSummary,
  type UserLocationPoint,
  type UserLocationStatus,
} from '../types/location.types';

export interface UserLocationInspectorCardProps {
  location: UserLocationPoint | null;
  status: UserLocationStatus;
  errorMessage: string | null;
  radiusMeters: InspectionRadiusMeters;
  floodSummary: NearbyFloodSummary | null;
  weather: PointWeatherWindSummary | null;
  weatherLoading?: boolean;
  timelineHour: number;
  isPinningMode: boolean;
  isOpen: boolean;
  onClose: () => void;
  onDisableLocation: () => void;
  onChangeRadius: (radius: InspectionRadiusMeters) => void;
  onFlyToUser: () => void;
  onRequestGps: () => void;
  onTogglePinMode: () => void;
  onRefreshWeather: () => void;
  onFlyToStudyDomain: () => void;
}

const RADIUS_OPTIONS: InspectionRadiusMeters[] = [500, 1000, 3000];

function formatAccuracy(meters: number): string {
  if (meters >= 1000) {
    return `±${(meters / 1000).toFixed(1)} km`;
  }
  return `±${Math.round(meters)} m`;
}

export const UserLocationInspectorCard: React.FC<UserLocationInspectorCardProps> = React.memo(({
  location,
  status,
  errorMessage,
  radiusMeters,
  floodSummary,
  weather,
  weatherLoading = false,
  timelineHour,
  isPinningMode,
  isOpen,
  onClose,
  onDisableLocation,
  onChangeRadius,
  onFlyToUser,
  onRequestGps,
  onTogglePinMode,
  onRefreshWeather,
  onFlyToStudyDomain,
}) => {
  const [activeTab, setActiveTab] = useState<'flood' | 'weather'>('flood');
  const [isMinimized, setIsMinimized] = useState(false);

  if (!ENABLE_USER_LOCATION_FEATURE || !isOpen) return null;

  const isFloodedAtPoint = Boolean(floodSummary?.isInsideStudyDomain && floodSummary.atPoint.status !== 'dry');
  const hasNearbyFlood = Boolean(floodSummary?.isInsideStudyDomain && floodSummary.around.floodedCellsCount > 0);

  const headerDotColor = !location
    ? 'bg-slate-400'
    : !location.isInsideStudyDomain
      ? 'bg-violet-400'
      : isFloodedAtPoint
        ? 'bg-red-500 animate-pulse'
        : hasNearbyFlood
          ? 'bg-amber-400'
          : 'bg-sky-400';

  const sourceBadge =
    location?.source === 'gps'
      ? { text: 'GPS chính xác', cls: 'bg-emerald-950/90 text-emerald-300 border-emerald-700/60' }
      : { text: 'Điểm tự chọn', cls: 'bg-cyan-950/90 text-cyan-300 border-cyan-700/60' };
  const isCoarseDeviceFix = Boolean(location && location.source === 'gps' && location.accuracyMeters > 300);

  return (
    <div className="w-[340px] sm:w-[360px] glass-panel rounded-2xl border border-white/12 bg-slate-950/92 shadow-2xl text-slate-100 overflow-hidden pointer-events-auto select-none animate-in fade-in slide-in-from-left-2 duration-200">
      {/* Header */}
      <div className="p-3 border-b border-white/10 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${headerDotColor}`} />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-white truncate">Vị Trí Của Bạn</span>
                {location && (
                  <span className={`text-[9px] px-1.5 py-0.5 rounded-full border font-semibold ${sourceBadge.cls}`}>
                    {sourceBadge.text} {formatAccuracy(location.accuracyMeters)}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-400 truncate">
                {location
                  ? `${location.label} • ${location.lat.toFixed(4)}°N, ${location.lon.toFixed(4)}°E`
                  : status === 'locating'
                    ? 'Đang xác định vị trí truy cập...'
                    : 'Chưa xác định được vị trí truy cập'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setIsMinimized(!isMinimized)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title={isMinimized ? 'Mở rộng' : 'Thu gọn'}
            >
              {isMinimized ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-slate-800 transition"
              title="Thu ẩn bảng chi tiết (vẫn giữ dấu chấm vị trí)"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onDisableLocation}
              className="p-1 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-slate-800 transition"
              title="Tắt hẳn định vị & ẩn toàn bộ HUD vị trí"
            >
              <PowerOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Action Row */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            onClick={onFlyToUser}
            disabled={!location}
            className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-[11px] font-semibold transition shadow-sm"
            title="Bay camera 3D tới sát vị trí dấu chấm"
          >
            <Navigation className="w-3 h-3" />
            <span>Bay Tới Gần</span>
          </button>

          <button
            onClick={onRequestGps}
            disabled={status === 'locating'}
            className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl bg-slate-800 hover:bg-emerald-900/60 border border-slate-700 hover:border-emerald-500/50 text-emerald-300 text-[11px] font-semibold transition"
            title="Xin quyền định vị GPS chính xác của trình duyệt"
          >
            <LocateFixed className={`w-3 h-3 ${status === 'locating' ? 'animate-spin' : ''}`} />
            <span>GPS Thật</span>
          </button>

          <button
            onClick={onTogglePinMode}
            className={`flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl border text-[11px] font-semibold transition ${
              isPinningMode
                ? 'bg-amber-600/90 border-amber-400 text-white shadow-md'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
            }`}
            title="Chấm một điểm bất kỳ trên bản đồ 3D để kiểm tra"
          >
            <Crosshair className="w-3 h-3" />
            <span>{isPinningMode ? 'Đang Chấm' : 'Ghim Điểm'}</span>
          </button>
        </div>

        {isPinningMode && (
          <div className="px-2.5 py-1.5 rounded-xl bg-amber-950/70 border border-amber-600/40 text-[10px] text-amber-200">
            Hãy nhấp chuột vào bất kỳ vị trí nào trên bản đồ 3D để đặt dấu chấm kiểm tra.
          </div>
        )}

        {isCoarseDeviceFix && location && (
          <div className="px-2.5 py-1.5 rounded-xl bg-amber-950/60 border border-amber-600/40 text-[10px] text-amber-200">
            Thiết bị không có GPS phần cứng nên độ sai số hiện là {formatAccuracy(location.accuracyMeters)}. Bấm <strong>Ghim Điểm</strong> để đặt đúng 100% vị trí của bạn.
          </div>
        )}

        {errorMessage && (
          <div className="px-2.5 py-1.5 rounded-xl bg-rose-950/60 border border-rose-700/40 text-[10px] text-rose-200">
            {errorMessage}
          </div>
        )}
      </div>

      {!isMinimized && location && (
        <div className="p-3 space-y-2.5 max-h-[58vh] overflow-y-auto">
          {/* Tabs Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900/90 border border-white/5">
            <button
              onClick={() => setActiveTab('flood')}
              className={`py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition ${
                activeTab === 'flood'
                  ? 'bg-sky-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Waves className="w-3.5 h-3.5" />
              <span>Ngập Xung Quanh</span>
            </button>
            <button
              onClick={() => setActiveTab('weather')}
              className={`py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition ${
                activeTab === 'weather'
                  ? 'bg-cyan-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <CloudRain className="w-3.5 h-3.5" />
              <span>Mưa & Gió Tại Chỗ</span>
            </button>
          </div>

          {activeTab === 'flood' && (
            <div className="space-y-2.5">
              {!location.isInsideStudyDomain ? (
                <div className="p-3 rounded-xl bg-violet-950/50 border border-violet-600/40 space-y-2 text-xs">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-bold text-violet-200">Ngoài phạm vi mô phỏng thủy lực 3D</p>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        Lưới lũ Priority-Flood & DEM 3D hiện phủ khu vực <strong>Khánh Hòa – Ninh Thuận</strong>. Bạn vẫn xem được <strong>Mưa & Gió trực tiếp</strong> tại vị trí hiện tại ở tab bên cạnh.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={onFlyToStudyDomain}
                    className="w-full py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold transition"
                  >
                    Bay Về Vùng Mô Phỏng Khánh Hòa – Ninh Thuận
                  </button>
                </div>
              ) : (
                floodSummary && (
                  <>
                    {/* Radius & Timeline Banner */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-400">
                        Mốc mô phỏng:{' '}
                        <strong className="text-cyan-300 font-mono">
                          {timelineHour === 0 ? 'Hiện tại (T0)' : timelineHour > 0 ? `+${timelineHour}h` : `${timelineHour}h`}
                        </strong>
                      </span>
                      <div className="flex items-center gap-1 bg-slate-900 rounded-lg p-0.5 border border-slate-800">
                        {RADIUS_OPTIONS.map((r) => (
                          <button
                            key={r}
                            onClick={() => onChangeRadius(r)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold transition ${
                              radiusMeters === r
                                ? 'bg-cyan-600 text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {r >= 1000 ? `${r / 1000}km` : `${r}m`}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* At-point card */}
                    <div
                      className={`p-2.5 rounded-xl border ${
                        isFloodedAtPoint
                          ? 'bg-red-950/50 border-red-600/50'
                          : hasNearbyFlood
                            ? 'bg-amber-950/35 border-amber-600/40'
                            : 'bg-emerald-950/35 border-emerald-700/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {isFloodedAtPoint ? (
                            <AlertTriangle className="w-4 h-4 text-red-400" />
                          ) : (
                            <CheckCircle2 className={`w-4 h-4 ${hasNearbyFlood ? 'text-amber-400' : 'text-emerald-400'}`} />
                          )}
                          <span className="text-xs font-bold text-white">
                            {floodSummary.isOcean
                              ? 'Trên mặt biển'
                              : floodSummary.atPoint.seedType === 'river'
                                ? 'Trong lòng sông'
                                : floodSummary.atPoint.seedType === 'lake'
                                  ? 'Trong hồ / đầm phá'
                                  : isFloodedAtPoint
                                    ? `Đang ngập ${floodSummary.atPoint.depthM.toFixed(2)} m`
                                    : 'Tại điểm đứng: Chưa ngập (theo mô phỏng)'}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-300" title="Cao độ nội suy từ lưới FABDEM (làm tròn mét, có sai số hạ mẫu và geoid)">
                          DEM ~{Math.round(floodSummary.atPoint.demElevationM)} m (±)
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 mt-2 text-[10px]">
                        <div className="bg-slate-900/75 rounded-lg px-2 py-1 border border-white/5">
                          <span className="text-slate-400 block">
                            {isFloodedAtPoint ? 'Vận tốc dòng chảy' : 'Chênh lệch tới ngưỡng tràn mô phỏng'}
                          </span>
                          <span className="font-mono font-bold text-slate-100">
                            {isFloodedAtPoint
                              ? `${floodSummary.atPoint.flowVelocityMps.toFixed(2)} m/s`
                              : floodSummary.atPoint.spillThresholdRiseM >= 900
                                ? 'Không kết nối tràn'
                                : `+${floodSummary.atPoint.spillThresholdRiseM.toFixed(1)} m`}
                          </span>
                        </div>
                        <div className="bg-slate-900/75 rounded-lg px-2 py-1 border border-white/5">
                          <span className="text-slate-400 block">Mép ngập gần nhất</span>
                          <span className="font-mono font-bold text-cyan-300">
                            {floodSummary.around.nearestFloodDistanceM !== null
                              ? `${floodSummary.around.nearestFloodDistanceM} m (${floodSummary.around.nearestFloodDirectionVi})`
                              : `Khô sạch trong ${radiusMeters >= 1000 ? `${radiusMeters / 1000} km` : `${radiusMeters} m`}`}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2">
                        <SimulationSafetyDisclaimer variant="compact" />
                      </div>
                    </div>

                    {/* Area flood coverage bar */}
                    <div className="p-2.5 rounded-xl bg-slate-900/70 border border-white/5 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300">
                          Ngập trong bán kính {radiusMeters >= 1000 ? `${radiusMeters / 1000} km` : `${radiusMeters} m`}
                        </span>
                        <span className="font-mono font-bold text-sky-300">
                          {floodSummary.around.floodedPct}% ({floodSummary.around.floodedAreaHa} ha)
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            floodSummary.around.floodedPct >= 40
                              ? 'bg-red-500'
                              : floodSummary.around.floodedPct > 0
                                ? 'bg-amber-400'
                                : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(floodSummary.around.floodedPct, floodSummary.around.floodedPct > 0 ? 4 : 0))}%` }}
                        />
                      </div>
                      {floodSummary.around.maxDepthM > 0 && (
                        <div className="text-[10px] text-slate-400 flex justify-between">
                          <span>Ngập sâu nhất xung quanh: <strong className="text-amber-300 font-mono">{floodSummary.around.maxDepthM.toFixed(2)} m</strong></span>
                          <span>Trạm chính: <strong className="text-slate-300 font-mono">{floodSummary.around.nearestStationId}</strong></span>
                        </div>
                      )}
                    </div>

                    {/* 8-Direction Proximity Mini Grid */}
                    <div className="space-y-1">
                      <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                        Quét ngập theo 8 hướng xung quanh
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {floodSummary.around.sectors.map((sec) => {
                          const flooded = sec.floodedCells > 0;
                          return (
                            <div
                              key={sec.sector}
                              className={`px-1.5 py-1 rounded-lg border text-center ${
                                flooded
                                  ? 'bg-sky-950/60 border-sky-600/50 text-sky-200'
                                  : 'bg-slate-900/50 border-white/5 text-slate-500'
                              }`}
                            >
                              <div className="text-[9px] font-bold truncate">{sec.labelVi}</div>
                              <div className="text-[9px] font-mono">
                                {flooded && sec.minDistanceM !== null ? `${sec.minDistanceM}m` : 'Khô'}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )
              )}
            </div>
          )}

          {activeTab === 'weather' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300 font-medium">
                  {weather ? weather.weatherDescription : 'Đang nạp thời tiết tại vị trí...'}
                </span>
                <button
                  onClick={onRefreshWeather}
                  disabled={weatherLoading}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[10px] transition"
                >
                  <RefreshCw className={`w-3 h-3 ${weatherLoading ? 'animate-spin' : ''}`} />
                  <span>Làm mới</span>
                </button>
              </div>

              {weather && (
                <>
                  {/* Rain summary */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <div className="p-2 rounded-xl bg-slate-900/80 border border-white/5">
                      <span className="text-[9px] text-slate-400 block">Mưa 1h</span>
                      <span className="text-xs font-mono font-bold text-cyan-300">
                        {weather.precipitation1hMm.toFixed(1)} mm
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-900/80 border border-white/5">
                      <span className="text-[9px] text-slate-400 block">Mưa 24h qua</span>
                      <span className="text-xs font-mono font-bold text-sky-200">
                        {weather.accumulated24hMm.toFixed(1)} mm
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-900/80 border border-white/5">
                      <span className="text-[9px] text-slate-400 block">Dự báo 6h</span>
                      <span className="text-xs font-mono font-bold text-indigo-300">
                        {weather.forecast6hMm.toFixed(1)} mm
                      </span>
                    </div>
                  </div>

                  {/* Wind summary */}
                  <div className="p-2.5 rounded-xl bg-slate-900/80 border border-white/10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-cyan-950/80 border border-cyan-700/50 text-cyan-300">
                        <Wind className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">
                          Gió {weather.windSpeedKmh.toFixed(1)} km/h
                          <span className="text-[10px] font-normal text-slate-400 ml-1">
                            (Giật {weather.windGustsKmh.toFixed(1)} km/h)
                          </span>
                        </div>
                        <div className="text-[10px] text-cyan-300">
                          Cấp {weather.beaufortLevel} ({weather.beaufortLabelVi}) • Thổi từ {weather.windDirectionVi} ({weather.windDirectionDeg}°)
                        </div>
                      </div>
                    </div>
                    <Compass
                      className="w-5 h-5 text-sky-400 shrink-0 transition-transform duration-300"
                      style={{ transform: `rotate(${weather.windDirectionDeg}deg)` }}
                    />
                  </div>

                  {/* Temp & 12h mini bars */}
                  <div className="p-2 rounded-xl bg-slate-900/60 border border-white/5 space-y-1.5">
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Nhiệt độ: <strong className="text-slate-200">{weather.temperatureC}°C</strong> • Độ ẩm: <strong className="text-slate-200">{weather.humidityPct}%</strong></span>
                      <span className={weather.isLive ? 'text-emerald-400' : 'text-amber-400'}>
                        {weather.isLive ? `Live ${weather.fetchedAt}` : 'Dự phòng ngoại tuyến'}
                      </span>
                    </div>
                    {weather.hourlyNext12h.length > 0 && (
                      <div className="grid grid-cols-12 gap-0.5 items-end h-10 pt-1">
                        {weather.hourlyNext12h.slice(0, 12).map((h, i) => {
                          const barH = Math.max(12, Math.min(100, Math.round((h.rainMm / 15) * 100)));
                          const hourLabel = h.timeIso ? h.timeIso.slice(11, 13) : `${i}h`;
                          return (
                            <div
                              key={h.timeIso || i}
                              className="flex flex-col items-center gap-0.5"
                              title={`${hourLabel}h: Mưa ${h.rainMm} mm, Gió ${h.windSpeedKmh} km/h`}
                            >
                              <div className="w-full h-6 flex items-end justify-center">
                                <div
                                  className={`w-full rounded-t-sm ${h.rainMm > 0 ? 'bg-cyan-400' : 'bg-slate-700/70'}`}
                                  style={{ height: `${barH}%` }}
                                />
                              </div>
                              <span className="text-[8px] font-mono text-slate-500">{hourLabel}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
