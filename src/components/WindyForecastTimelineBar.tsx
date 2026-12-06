/**
 * src/components/WindyForecastTimelineBar.tsx
 * Thanh Dòng Thời Gian Dự Báo Thủy Văn 96h Phong Cách Map-Native (Gọn Nhẹ, Tinh Tế)
 * Phân hệ Thủy Văn & Sa Bàn 4D FVM 3D
 */

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Satellite,
  X,
  Minimize2,
  Maximize2,
  Clock,
} from 'lucide-react';
import { aiTemporalFloodEngine, InstantaneousFloodState } from '../services/aiTemporalFloodEngine';
import type { FloodScenarioParams } from '../services/hydroFloodSpreadEngine';
import { ENABLE_FLOOD_SIMULATION_FEATURE } from '../types/flood.types';

export interface WindyForecastTimelineBarProps {
  currentHour: number;
  onChangeHour: (hour: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  playSpeed: 1 | 2 | 5;
  onChangeSpeed: (speed: 1 | 2 | 5) => void;
  showSatelliteCompare: boolean;
  onToggleSatelliteCompare: () => void;
  onClose: () => void;
  showVectors?: boolean;
  onToggleVectors?: () => void;
  showRainGrid?: boolean;
  onToggleRainGrid?: () => void;
  showInfra?: boolean;
  onToggleInfra?: () => void;
  onOpenForecastModal?: () => void;
  onOpenWhatIfModal?: () => void;
  showElevationHUD?: boolean;
  onMinimizedChange?: (minimized: boolean) => void;
  scenarioParams?: FloodScenarioParams;
  onToggleFloodMode?: () => void;
}

interface DaySegment {
  key: string;
  dayLabel: string;
  startHour: number;
  endHour: number;
  isWeekend: boolean;
  hasNow: boolean;
  hasPeak: boolean;
}

const TOTAL_HOURS = 96; // -24h .. +72h = 4 ngày x 24h
const MIN_HOUR = -24;
const MAX_HOUR = 72;

const formatHourLabel = (hour: number): string => {
  const rounded = Math.round(hour * 10) / 10;
  if (Math.abs(rounded) < 0.05) return 'T0';
  return rounded > 0 ? `+${rounded}h` : `${rounded}h`;
};

const getTodayBaseDate = (): Date => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
};

const formatDateTimeLabel = (hour: number): string => {
  const baseMs = getTodayBaseDate().getTime(); // T0 = Hôm nay 00:00 (ví dụ: 30/11)
  const d = new Date(baseMs + hour * 3600 * 1000);
  const dayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const hh = d.getHours().toString().padStart(2, '0');
  return `${dayNames[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1} · ${hh}:00`;
};

export const WindyForecastTimelineBar: React.FC<WindyForecastTimelineBarProps> = React.memo(({
  currentHour,
  onChangeHour,
  isPlaying,
  onTogglePlay,
  playSpeed,
  onChangeSpeed,
  showSatelliteCompare,
  onToggleSatelliteCompare,
  onClose,
  onOpenWhatIfModal,
  showElevationHUD = true,
  onMinimizedChange,
  scenarioParams,
  onToggleFloodMode,
}) => {
  const [hoverHour, setHoverHour] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const isFloodActive = scenarioParams?.hasFlood ?? false;

  const updateMinimized = useCallback((next: boolean) => {
    setIsMinimized(next);
    onMinimizedChange?.(next);
  }, [onMinimizedChange]);

  useEffect(() => {
    return () => {
      onMinimizedChange?.(false);
    };
  }, [onMinimizedChange]);

  // 4 phân đoạn ngày đều nhau (mỗi cột đúng 24 giờ = 25% chiều rộng trục)
  // Phản ánh thực tế: Hôm nay (30/11), tiếp đó là 1/12 và 2/12 (cùng ngày hôm qua 29/11 tại -24h)
  const daySegments: DaySegment[] = useMemo(() => {
    const t0Date = getTodayBaseDate();
    const dayNamesVi = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

    return [-1, 0, 1, 2].map((dayOffset) => {
      const d = new Date(t0Date);
      d.setDate(t0Date.getDate() + dayOffset);
      const dayIdx = d.getDay();
      const startHour = dayOffset * 24;
      const endHour = startHour + 24;

      return {
        key: `${dayOffset}`,
        dayLabel: `${dayNamesVi[dayIdx]} ${d.getDate()}/${d.getMonth() + 1}`,
        startHour,
        endHour,
        isWeekend: dayIdx === 0 || dayIdx === 6,
        hasNow: startHour === 0,
        hasPeak: isFloodActive && startHour === 24,
      };
    });
  }, [isFloodActive]);

  // Vòng lặp phát animation thời gian mượt mà theo tốc độ 1x / 2x / 5x
  const currentHourRef = useRef(currentHour);
  currentHourRef.current = currentHour;

  useEffect(() => {
    if (!isPlaying) return;

    // Tua bước mượt 0.25h/0.5h/1h để nước lũ dâng dần từ rốn trũng và lan tỏa liên tục từ sông/hồ
    const stepHours = playSpeed === 5 ? 1.0 : playSpeed === 2 ? 0.5 : 0.25;
    const intervalMs = playSpeed === 5 ? 85 : playSpeed === 2 ? 100 : 120;
    const timer = setInterval(() => {
      const cur = currentHourRef.current;
      const next = cur >= MAX_HOUR ? MIN_HOUR : Math.min(MAX_HOUR, Math.round((cur + stepHours) * 100) / 100);
      onChangeHour(next);
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isPlaying, playSpeed, onChangeHour]);

  const activeGrid = useMemo(() => {
    return aiTemporalFloodEngine.generateTemporalGrid(
      scenarioParams?.rainfallMultiplier ?? 1.0,
      scenarioParams?.reservoirAdjustments ?? {},
      scenarioParams?.externalBias_m ?? 0.0,
      scenarioParams?.hasFlood ?? false
    );
  }, [scenarioParams]);

  const displayHour = hoverHour !== null ? hoverHour : currentHour;
  const floodState: InstantaneousFloodState = useMemo(() => {
    return aiTemporalFloodEngine.getInstantaneousState(displayHour, activeGrid);
  }, [displayHour, activeGrid]);

  const committedState: InstantaneousFloodState = useMemo(() => {
    return aiTemporalFloodEngine.getInstantaneousState(currentHour, activeGrid);
  }, [currentHour, activeGrid]);

  const getPercentageForHour = useCallback((hour: number) => {
    const clamped = Math.max(MIN_HOUR, Math.min(MAX_HOUR, hour));
    return ((clamped - MIN_HOUR) / TOTAL_HOURS) * 100;
  }, []);

  const getSnappedHourFromClientX = useCallback((clientX: number): number | null => {
    if (!trackRef.current) return null;
    const rect = trackRef.current.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const rawHour = MIN_HOUR + ratio * TOTAL_HOURS;
    const snapped = Math.round(rawHour);
    return Math.max(MIN_HOUR, Math.min(MAX_HOUR, snapped));
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    setIsDragging(true);
    const snapped = getSnappedHourFromClientX(e.clientX);
    if (snapped !== null) {
      setHoverHour(snapped);
      onChangeHour(snapped);
    }
  };

  const handlePointerMoveLocal = (e: React.PointerEvent) => {
    const snapped = getSnappedHourFromClientX(e.clientX);
    if (snapped !== null) {
      setHoverHour(snapped);
    }
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleGlobalMove = (e: PointerEvent) => {
      const snapped = getSnappedHourFromClientX(e.clientX);
      if (snapped !== null) {
        setHoverHour(snapped);
        onChangeHour(snapped);
      }
    };

    const handleGlobalUp = () => {
      setIsDragging(false);
    };

    window.addEventListener('pointermove', handleGlobalMove);
    window.addEventListener('pointerup', handleGlobalUp);
    window.addEventListener('pointercancel', handleGlobalUp);
    return () => {
      window.removeEventListener('pointermove', handleGlobalMove);
      window.removeEventListener('pointerup', handleGlobalUp);
      window.removeEventListener('pointercancel', handleGlobalUp);
    };
  }, [isDragging, getSnappedHourFromClientX, onChangeHour]);

  const currentPercent = getPercentageForHour(currentHour);
  const hoverPercent = hoverHour !== null ? getPercentageForHour(hoverHour) : null;
  const showPreviewTooltip = hoverHour !== null || isDragging;

  // Chế độ Thu Gọn: Capsule cùng chiều cao h-9 (36px) đồng bộ với ElevationHUD
  if (isMinimized) {
    return (
      <div className="absolute bottom-3 left-4 z-30 select-none pointer-events-auto animate-in fade-in slide-in-from-bottom-1 duration-200">
        <div className="glass-panel h-9 px-2.5 rounded-lg border border-white/12 hover:border-cyan-500/40 shadow-lg flex items-center gap-2 bg-slate-950/88">
          <button
            onClick={onTogglePlay}
            className={`w-6 h-6 rounded-full flex items-center justify-center transition ${
              isPlaying
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
            }`}
            title={isPlaying ? 'Tạm dừng dòng thời gian thực tế' : 'Phát diễn biến thủy văn 96h'}
          >
            {isPlaying ? (
              <Pause className="w-3 h-3 fill-current" />
            ) : (
              <Play className="w-3 h-3 fill-current translate-x-[0.5px]" />
            )}
          </button>

          <button
            onClick={() => updateMinimized(false)}
            className="flex items-center gap-1.5 text-left hover:text-cyan-300 transition pr-2 border-r border-white/10"
            title="Mở rộng thanh dòng thời gian 96h"
          >
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span className="font-mono font-bold text-xs text-white tabular-nums">
              {formatHourLabel(currentHour)}
            </span>
          </button>

          <button
            onClick={() => updateMinimized(false)}
            className="flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap"
            title={committedState.status_vn}
          >
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: committedState.isStatic ? '#34d399' : committedState.color }}
            />
            <span className="font-mono tabular-nums text-slate-200">
              {committedState.isStatic ? 'Bình thường' : `+${committedState.waterRise_m.toFixed(2)}m`}
            </span>
            {!committedState.isStatic && committedState.inundatedArea_ha > 0 && (
              <span className="text-[11px] font-mono text-slate-400 hidden sm:inline tabular-nums">
                · {committedState.inundatedArea_ha.toLocaleString()} ha
              </span>
            )}
          </button>

          <div className="h-4 w-px bg-white/10" />

          <button
            onClick={() => updateMinimized(false)}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition"
            title="Mở rộng"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-rose-400 hover:bg-white/10 transition"
            title="Đóng"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // Giới hạn bề rộng động để không bao giờ chạm ElevationHUD (góc dưới phải) hay CameraCluster
  const responsiveWidthClass = showElevationHUD
    ? 'bottom-14 left-3 right-[4.5rem] lg:right-auto lg:bottom-3 lg:left-4 lg:w-[650px] lg:max-w-[calc(100%-540px)]'
    : 'bottom-14 left-3 right-[4.5rem] lg:right-auto lg:bottom-3 lg:left-4 lg:w-[680px] lg:max-w-[calc(100%-210px)]';

  return (
    <div
      className={`absolute z-30 select-none pointer-events-auto animate-in fade-in slide-in-from-bottom-2 duration-200 ${responsiveWidthClass}`}
    >
      <div className="glass-panel px-3 py-2 rounded-xl border border-white/12 bg-slate-950/88 shadow-[0_8px_30px_rgba(0,0,0,0.55)] text-slate-100">
        {/* Hàng 1: Nút Play/Pause gọn + Thanh Scrubber 96h chính xác từng giờ */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={onTogglePlay}
            className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center transition-all border border-white/20 shadow-sm active:scale-95 ${
              isPlaying
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
            }`}
            title={isPlaying ? 'Tạm dừng dòng thời gian thực tế' : 'Phát diễn biến thủy văn 96h'}
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current translate-x-[0.5px]" />
            )}
          </button>

          {/* Trục thời gian 4 ngày (96h: -24h .. +72h) */}
          <div
            ref={trackRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMoveLocal}
            onPointerLeave={() => {
              if (!isDragging) setHoverHour(null);
            }}
            className="flex-1 min-w-0 relative cursor-pointer touch-none pt-1"
          >
            {/* Tooltip mảnh gọn nổi phía trên chỉ xuất hiện khi hover hoặc kéo */}
            {showPreviewTooltip && (
              <div
                className="absolute -top-8 -translate-x-1/2 pointer-events-none z-20 flex flex-col items-center"
                style={{
                  left: `clamp(72px, ${hoverPercent ?? currentPercent}%, calc(100% - 72px))`,
                }}
              >
                <div className="px-2 py-0.5 rounded-md bg-slate-900/95 border border-white/15 text-slate-100 font-mono text-[10px] shadow-lg flex items-center gap-1.5 whitespace-nowrap backdrop-blur-md">
                  <span className="font-bold text-cyan-300">{formatHourLabel(displayHour)}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-300 hidden sm:inline">{formatDateTimeLabel(displayHour)}</span>
                  <span className="text-slate-500 hidden sm:inline">·</span>
                  <span
                    className="font-semibold"
                    style={{ color: floodState.isStatic ? '#34d399' : floodState.color }}
                  >
                    {floodState.isStatic ? 'Bình thường' : `+${floodState.waterRise_m.toFixed(2)}m`}
                  </span>
                </div>
              </div>
            )}

            {/* Thanh Rail Tiến Trình */}
            <div className="relative h-2.5 flex items-center">
              <div className="w-full h-1.5 rounded-full bg-slate-800/90 border border-white/5 relative overflow-hidden">
                {/* Lớp nền cường độ lũ nhẹ dọc trục */}
                <div
                  className="absolute inset-0 opacity-30 pointer-events-none"
                  style={{
                    background: isFloodActive
                      ? 'linear-gradient(90deg, rgba(100,116,139,0.25) 0%, rgba(56,189,248,0.45) 25%, rgba(245,158,11,0.65) 40%, rgba(239,68,68,0.85) 50%, rgba(245,158,11,0.5) 70%, rgba(34,197,94,0.35) 100%)'
                      : 'linear-gradient(90deg, rgba(100,116,139,0.2) 0%, rgba(56,189,248,0.3) 50%, rgba(34,197,94,0.35) 100%)',
                  }}
                />
                {/* Dải tiến trình đã qua */}
                <div
                  className="absolute inset-y-0 left-0 rounded-full pointer-events-none transition-[width] duration-75"
                  style={{
                    width: `${currentPercent}%`,
                    background: !isFloodActive
                      ? 'linear-gradient(90deg, #0ea5e9 0%, #10b981 100%)'
                      : currentHour > 0 && currentHour < 72
                        ? 'linear-gradient(90deg, #38bdf8 0%, #f59e0b 100%)'
                        : 'linear-gradient(90deg, #0ea5e9 0%, #38bdf8 100%)',
                  }}
                />
              </div>

              {/* Mốc T0 (25%) */}
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-0.5 h-3 bg-cyan-400/80 rounded-full pointer-events-none"
                style={{ left: '25%' }}
                title="T0 (Hiện tại)"
              />

              {/* Mốc Đỉnh Lũ +24h (50%) chỉ hiển thị khi có lũ */}
              {isFloodActive && (
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-rose-400 ring-1 ring-slate-950 pointer-events-none"
                  style={{ left: '50%' }}
                  title="Đỉnh lũ dự báo (+24h)"
                />
              )}

              {/* Con trỏ hover mờ */}
              {hoverPercent !== null && hoverHour !== currentHour && (
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-white/45 pointer-events-none"
                  style={{ left: `${hoverPercent}%` }}
                />
              )}

              {/* Núm kéo chính (Scrubber Thumb) */}
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-white ring-2 ring-cyan-400 shadow-[0_0_8px_rgba(56,189,248,0.7)] pointer-events-none transition-[left] duration-75"
                style={{ left: `${currentPercent}%` }}
              />
            </div>

            {/* Lưới 4 Ngày Đều Nhau (25% / ngày, không bao giờ bị cắt chữ) */}
            <div className="grid grid-cols-4 pt-1 select-none">
              {daySegments.map((day, idx) => {
                const isActiveDay =
                  currentHour >= day.startHour &&
                  (idx === daySegments.length - 1
                    ? currentHour <= day.endHour
                    : currentHour < day.endHour);

                return (
                  <div
                    key={day.key}
                    className={`border-r border-white/8 last:border-r-0 px-1.5 flex flex-col gap-0.5 ${
                      day.isWeekend ? 'bg-white/[0.015]' : ''
                    }`}
                  >
                    {/* Vạch chia giờ thoáng (00, 06, 12, 18) */}
                    <div className="flex items-center justify-between text-[9px] font-mono text-slate-500 leading-none">
                      <span>00</span>
                      <span className="hidden sm:inline text-slate-600">06</span>
                      <span>12</span>
                      <span className="hidden sm:inline text-slate-600">18</span>
                      {idx === daySegments.length - 1 && (
                        <span className="text-slate-500">+72</span>
                      )}
                    </div>

                    {/* Nhãn ngày gọn */}
                    <div className="flex items-center justify-between gap-1 text-[10px] leading-tight">
                      <span
                        className={`truncate font-medium ${
                          isActiveDay
                            ? 'text-cyan-300 font-semibold'
                            : 'text-slate-400'
                        }`}
                      >
                        {day.dayLabel}
                      </span>
                      {day.hasNow && (
                        <span className="text-[9px] font-mono text-cyan-400/90 shrink-0">
                          T0
                        </span>
                      )}
                      {day.hasPeak && (
                        <span className="text-[9px] font-medium text-rose-400/90 shrink-0 hidden sm:inline">
                          Đỉnh
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Hàng 2: Thông số thủy văn gọn trên 1 dòng & Cụm điều khiển */}
        <div className="flex items-center justify-between gap-2 pt-1.5 mt-1.5 border-t border-white/8">
          {/* Trái: Thời gian & Trạng thái Thủy văn */}
          <div
            className="flex items-center gap-1.5 min-w-0 overflow-hidden"
            title={floodState.status_vn}
          >
            <span className="px-1.5 py-0.5 rounded bg-white/8 border border-white/10 font-mono font-bold text-[11px] text-cyan-300 tabular-nums shrink-0">
              {formatHourLabel(displayHour)}
            </span>

            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/8 text-[11px] min-w-0">
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: floodState.isStatic ? '#34d399' : floodState.color }}
              />
              <span className="font-mono font-semibold tabular-nums whitespace-nowrap text-slate-100">
                {floodState.isStatic
                  ? 'Bình thường (0 ha)'
                  : `Dâng +${floodState.waterRise_m.toFixed(2)}m`}
              </span>
              {!floodState.isStatic && floodState.inundatedArea_ha > 0 && (
                <span className="text-slate-400 font-mono tabular-nums whitespace-nowrap hidden sm:inline">
                  · {floodState.inundatedArea_ha.toLocaleString()} ha
                </span>
              )}
            </div>

            {!floodState.isStatic && floodState.poiDangerCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[10px] font-semibold whitespace-nowrap shrink-0 hidden xl:inline-flex">
                {floodState.poiDangerCount} POI
              </span>
            )}

            {/* Chế độ Thực tế / Mô phỏng Lũ AI */}
            {!isFloodActive ? (
              <div className="flex items-center gap-1 shrink-0">
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-semibold whitespace-nowrap hidden lg:inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Thực tế: Không có lũ
                </span>
                {ENABLE_FLOOD_SIMULATION_FEATURE && onToggleFloodMode && (
                  <button
                    onClick={onToggleFloodMode}
                    className="h-6 px-2 rounded-md bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 text-[10px] font-medium flex items-center gap-1 transition"
                    title="Mô phỏng bão lũ theo tính toán của AI"
                  >
                    <Sparkles className="w-3 h-3 text-indigo-400" />
                    <span>Thử Lũ AI</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1 shrink-0">
                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-semibold whitespace-nowrap hidden lg:inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                  {ENABLE_FLOOD_SIMULATION_FEATURE ? 'Mô phỏng Lũ AI' : 'Cảnh báo Thực tế (Open-Meteo)'}
                </span>
                {ENABLE_FLOOD_SIMULATION_FEATURE && onToggleFloodMode && (
                  <button
                    onClick={onToggleFloodMode}
                    className="h-6 px-2 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[10px] font-medium flex items-center gap-1 transition"
                    title="Trở về trạng thái thực tế không có lũ (như ban đầu)"
                  >
                    <RotateCcw className="w-2.5 h-2.5 text-emerald-400" />
                    <span>Về Thực Tế</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Phải: Nút chức năng đồng bộ hệ thống HUD */}
          <div className="flex items-center gap-1 shrink-0">
            {ENABLE_FLOOD_SIMULATION_FEATURE && onOpenWhatIfModal && (
              <button
                onClick={onOpenWhatIfModal}
                className="h-6 px-2 rounded-md bg-white/[0.05] hover:bg-indigo-500/20 border border-white/10 hover:border-indigo-400/40 text-slate-200 text-[11px] font-medium flex items-center gap-1 transition"
                title="Mở Sa Bàn AI What-If"
              >
                <Sparkles className="w-3 h-3 text-indigo-400" />
                <span className="hidden xl:inline">What-If</span>
              </button>
            )}

            <button
              onClick={onToggleSatelliteCompare}
              className={`h-6 px-2 rounded-md border text-[11px] font-medium transition flex items-center gap-1 ${
                showSatelliteCompare
                  ? 'bg-purple-500/20 border-purple-400/50 text-purple-200'
                  : 'bg-white/[0.05] hover:bg-white/10 border-white/10 text-slate-300'
              }`}
              title="Bật/tắt đối chiếu Radar Sentinel-1 SAR"
            >
              <Satellite className="w-3 h-3 text-purple-400" />
              <span className="hidden xl:inline">SAR</span>
            </button>

            <button
              onClick={() => onChangeHour(0)}
              className="w-6 h-6 rounded-md bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-300 flex items-center justify-center transition"
              title="Về thời điểm hiện tại (T0)"
            >
              <RotateCcw className="w-3 h-3" />
            </button>

            <div className="flex items-center h-6 bg-slate-900/90 border border-white/10 rounded-md p-0.5 text-[10px]">
              {([1, 2, 5] as const).map((spd) => (
                <button
                  key={spd}
                  onClick={() => onChangeSpeed(spd)}
                  className={`px-1.5 h-full rounded transition font-mono ${
                    playSpeed === spd
                      ? 'bg-cyan-500/25 text-cyan-200 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            <button
              onClick={() => updateMinimized(true)}
              className="w-6 h-6 rounded-md text-slate-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition"
              title="Thu gọn thành thanh mini"
            >
              <Minimize2 className="w-3 h-3" />
            </button>

            <button
              onClick={onClose}
              className="w-6 h-6 rounded-md text-slate-400 hover:text-rose-400 hover:bg-white/10 flex items-center justify-center transition"
              title="Đóng dòng thời gian"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

export default WindyForecastTimelineBar;
