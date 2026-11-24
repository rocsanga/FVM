/**
 * src/components/WindyForecastTimelineBar.tsx
 * Thanh Dòng Thời Gian Dự Báo Động Chuẩn Windy (Windy-Style Calendar & Forecast Timeline Player)
 * Phân hệ Thủy Văn & Sa Bàn 4D FVM 3D (Giai đoạn 2)
 *
 * Tính năng chính:
 * 1. Bố cục Dock mỏng sát đáy toàn chiều rộng (Full-width Dock), tông màu tối kính mờ (Dark Glassmorphism).
 * 2. Nút Play/Pause vòng tròn đỏ nổi bật phong cách Windy.
 * 3. Lưới ngày thực tế (Tue 24, Wed 25...) chia theo từng phân đoạn 3 giờ (00h, 03h, 06h, 09h, 12h, 15h, 18h, 21h).
 * 4. Thanh tiến trình Scrubber mượt mà kèm Thẻ ghim cam (Callout Tooltip) bám theo vị trí chuột khi hover/drag.
 * 5. Tự động hiển thị 2 trạng thái:
 *    - TĨNH (<= 0h hoặc +72h): Nước trong lòng dẫn tự nhiên, 0 ha ngập tràn.
 *    - ĐỘNG (+1h .. +48h): Lan tỏa ngập theo vi phân DEM & Vệ tinh, hiển thị mốc Báo động 1, 2, 3+.
 * 6. Tối ưu hiệu năng 60 FPS, không dùng hạt GPU nặng nề.
 */

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Satellite,
  Waves,
  X,
  AlertTriangle,
  Clock,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { aiTemporalFloodEngine, InstantaneousFloodState } from '../services/aiTemporalFloodEngine';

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
}

interface DayColumn {
  dayLabel: string; // e.g. "Thứ Ba 24"
  dateNumber: number; // 24
  dayOfWeek: string; // "Tue"
  isWeekend: boolean;
  startHour: number; // e.g. -24
  slots: {
    hour: number;
    subLabel: string; // e.g. "03h"
    isPeak: boolean;
    isNow: boolean;
  }[];
}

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
  showVectors: _showVectors = true,
  onToggleVectors: _onToggleVectors,
  onOpenWhatIfModal,
}) => {
  const [hoverHour, setHoverHour] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const trackRef = useRef<HTMLDivElement | null>(null);

  // Sinh danh sách 4 ngày liên tục bao phủ khung 96 giờ (-24h .. +72h)
  const days: DayColumn[] = useMemo(() => {
    // Neo theo ngày thực tế bắt đầu kịch bản bão lũ (Tue 24)
    const baseDate = new Date(2026, 10, 24); // 24/11/2026 (Tuesday)
    const dayNamesEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    const result: DayColumn[] = [];
    const dayOffsets = [-1, 0, 1, 2, 3]; // 5 ngày bao phủ -24h đến +72h

    for (let i = 0; i < dayOffsets.length; i++) {
      const offset = dayOffsets[i];
      const d = new Date(baseDate);
      d.setDate(baseDate.getDate() + offset + 1); // Bắt đầu từ 24/11

      const dayIdx = d.getDay();
      const dateNum = d.getDate();
      const dayEn = dayNamesEn[dayIdx];
      const isWeekend = dayIdx === 0 || dayIdx === 6;

      const dayStartHour = offset * 24;
      const slots = [];

      for (let s = 0; s < 24; s += 3) {
        const slotHour = dayStartHour + s;
        if (slotHour >= -24 && slotHour <= 72) {
          slots.push({
            hour: slotHour,
            subLabel: `${s.toString().padStart(2, '0')}:00`,
            isPeak: slotHour === 24,
            isNow: slotHour === 0,
          });
        }
      }

      if (slots.length > 0) {
        result.push({
          dayLabel: `${dayEn} ${dateNum}`,
          dateNumber: dateNum,
          dayOfWeek: dayEn,
          isWeekend,
          startHour: dayStartHour,
          slots,
        });
      }
    }

    return result;
  }, []);

  // Vòng lặp phát animation thời gian mượt mà
  const currentHourRef = useRef(currentHour);
  currentHourRef.current = currentHour;

  useEffect(() => {
    if (!isPlaying) return;

    const intervalMs = playSpeed === 5 ? 250 : playSpeed === 2 ? 500 : 900;
    const timer = setInterval(() => {
      const cur = currentHourRef.current;
      const next = cur >= 72 ? -24 : Math.min(72, cur + (cur < 0 ? 6 : 3));
      onChangeHour(next);
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isPlaying, playSpeed, onChangeHour]);

  // Lấy trạng thái thủy văn tức thời từ AITemporalFloodEngine
  const activeHour = hoverHour !== null ? hoverHour : currentHour;
  const floodState: InstantaneousFloodState = useMemo(() => {
    return aiTemporalFloodEngine.getInstantaneousState(activeHour);
  }, [activeHour]);

  // Tính phần trăm vị trí trên trục thời gian (-24h .. +72h)
  const getPercentageForHour = useCallback((hour: number) => {
    const clamped = Math.max(-24, Math.min(72, hour));
    return ((clamped + 24) / 96) * 100;
  }, []);

  // Xử lý kéo / nhấp chuột trên thanh Scrubber
  const handlePointerInteraction = useCallback((clientX: number) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const rawHour = -24 + ratio * 96;
    // Bắt dính (Snap) theo bước 3 giờ
    const snappedHour = Math.round(rawHour / 3) * 3;
    const finalHour = Math.max(-24, Math.min(72, snappedHour));
    onChangeHour(finalHour);
  }, [onChangeHour]);

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    handlePointerInteraction(e.clientX);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const rawHour = -24 + ratio * 96;
    const snappedHour = Math.max(-24, Math.min(72, Math.round(rawHour / 3) * 3));
    setHoverHour(snappedHour);

    if (isDragging) {
      handlePointerInteraction(e.clientX);
    }
  };

  useEffect(() => {
    const handleGlobalMouseUp = () => {
      if (isDragging) setIsDragging(false);
    };
    window.addEventListener('mouseup', handleGlobalMouseUp);
    return () => window.removeEventListener('mouseup', handleGlobalMouseUp);
  }, [isDragging]);

  const activePercent = getPercentageForHour(activeHour);
  const currentPercent = getPercentageForHour(currentHour);

  // Chế độ Thu gọn: Capsule Mini-Player thông minh thực tế ở góc dưới bên trái
  if (isMinimized) {
    return (
      <div className="fixed bottom-3 left-4 z-40 select-none animate-in fade-in slide-in-from-bottom-2 duration-200 pointer-events-auto">
        <div className="glass-panel px-3 py-1.5 rounded-lg border border-slate-700/80 hover:border-sky-500/50 shadow-2xl flex items-center gap-2.5 backdrop-blur-md bg-slate-950/92">
          {/* Nút Play/Pause mini */}
          <button
            onClick={onTogglePlay}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-all shadow-md ${
              isPlaying
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 ring-2 ring-amber-400/40'
                : 'bg-red-600 hover:bg-red-500 text-white ring-2 ring-red-500/40'
            }`}
            title={isPlaying ? 'Tạm dừng mô phỏng (Phím cách)' : 'Bấm để phát dòng thời gian lũ'}
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current translate-x-0.5 text-white" />
            )}
          </button>

          {/* Nhãn Giờ & Lịch */}
          <div
            onClick={() => setIsMinimized(false)}
            className="flex items-center gap-1.5 cursor-pointer hover:text-sky-300 transition border-r border-slate-800 pr-2.5"
            title="Nhấp để mở rộng thanh thời gian"
          >
            <Clock className="w-3.5 h-3.5 text-sky-400" />
            <span className="font-mono font-bold text-xs text-white">
              {currentHour === 0 ? 'T0' : currentHour > 0 ? `+${currentHour}h` : `${currentHour}h`}
            </span>
            <span className="text-[11px] text-slate-400 font-medium hidden sm:inline">
              ({currentHour === 0 ? 'Hiện tại' : currentHour === 24 ? 'Đỉnh Lũ' : `${currentHour}h`})
            </span>
          </div>

          {/* Trạng thái Thủy văn Tĩnh / Động */}
          <div
            onClick={() => setIsMinimized(false)}
            className="flex items-center gap-1.5 cursor-pointer"
            title="Trạng thái thủy văn 2 pha"
          >
            <Waves className={`w-3.5 h-3.5 ${floodState.isStatic ? 'text-sky-400' : 'text-amber-400'}`} />
            <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide border ${
              floodState.isStatic
                ? 'bg-sky-950/70 text-sky-300 border-sky-700/50'
                : 'bg-amber-950/80 text-amber-300 border-amber-600/50 animate-pulse'
            }`}>
              {floodState.isStatic ? 'TĨNH (0 ha)' : `ĐỘNG (+${floodState.waterRise_m}m)`}
            </span>
            {!floodState.isStatic && floodState.inundatedArea_ha > 0 && (
              <span className="text-[11px] font-mono font-bold text-red-400 hidden md:inline">
                • {floodState.inundatedArea_ha} ha
              </span>
            )}
          </div>

          {/* Nút Mở What-If */}
          {onOpenWhatIfModal && (
            <button
              onClick={onOpenWhatIfModal}
              className="p-1 rounded bg-indigo-950/80 hover:bg-indigo-900 border border-indigo-500/50 text-indigo-300 text-xs transition"
              title="Mở Sa Bàn AI What-If"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            </button>
          )}

          {/* Nút Mở Rộng */}
          <button
            onClick={() => setIsMinimized(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition flex items-center gap-1"
            title="Mở rộng Thanh Dòng Thời Gian Windy 96h"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="text-[11px] font-medium hidden lg:inline">Mở Rộng</span>
          </button>

          {/* Nút Đóng */}
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800/80 transition ml-0.5"
            title="Đóng thanh thời gian"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // Chế độ Mở Rộng: Neo khu vực bên dưới góc trái, giới hạn bề rộng không đè ElevationHUD góc phải
  return (
    <div className="fixed bottom-3 left-4 z-40 select-none animate-in fade-in slide-in-from-bottom-2 duration-300 w-[860px] max-w-[calc(100vw-480px)] pointer-events-auto">
      <div
        className="glass-panel p-2.5 rounded-xl border border-sky-500/40 shadow-2xl text-white backdrop-blur-2xl"
        style={{
          background: 'rgba(5, 15, 30, 0.94)',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.8), 0 0 40px rgba(2, 132, 199, 0.28)',
        }}
      >
        {/* Hàng 1: Nút Play tròn + Thanh Timeline Lưới Ngày + Thẻ Ghim Cam */}
        <div className="flex items-center gap-3">
          {/* Nút Play/Pause vòng tròn đỏ nổi bật chuẩn phong cách Windy */}
          <div className="flex-shrink-0 flex items-center justify-center pl-1">
            <button
              onClick={onTogglePlay}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all transform hover:scale-105 active:scale-95 shadow-xl ${
                isPlaying
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 ring-4 ring-amber-400/40'
                  : 'bg-gradient-to-br from-red-600 via-rose-600 to-red-700 hover:from-red-500 hover:to-rose-500 text-white ring-4 ring-red-500/40 shadow-red-900/50'
              }`}
              title={isPlaying ? 'Tạm dừng mô phỏng (Phím cách)' : 'Bấm để phát dòng thời gian lũ'}
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current translate-x-0.5 text-white" />
              )}
            </button>
          </div>

          {/* Vùng Trục Thời Gian Lưới Ngày (Windy Track Grid) */}
          <div className="flex-1 relative pt-5 pb-1">
            {/* Thẻ Ghim Cam (Callout Pin / Indicator Tooltip) nổi trên Scrubber */}
            <div
              className="absolute top-0 -translate-x-1/2 pointer-events-none transition-all duration-75 z-20 flex flex-col items-center"
              style={{ left: `${activePercent}%` }}
            >
              {/* Thẻ thông tin */}
              <div className="px-2.5 py-1 rounded-md bg-amber-500 text-slate-950 font-mono font-bold text-[11px] shadow-lg flex items-center gap-1.5 whitespace-nowrap border border-amber-300">
                <span>{activeHour === 0 ? 'T0 (Hiện tại)' : activeHour > 0 ? `+${activeHour}h` : `${activeHour}h`}</span>
                <span className="w-1 h-1 rounded-full bg-slate-950" />
                <span>{floodState.isStatic ? 'Mực nước tĩnh' : `Dâng +${floodState.waterRise_m}m`}</span>
                {!floodState.isStatic && floodState.inundatedArea_ha > 0 && (
                  <span className="text-[10px] text-amber-950 font-extrabold hidden sm:inline">
                    ({floodState.inundatedArea_ha} ha)
                  </span>
                )}
              </div>
              {/* Mũi tên tam giác chỉ xuống */}
              <div className="w-0 h-0 border-x-4 border-x-transparent border-t-4 border-t-amber-500" />
            </div>

            {/* Thanh Tiến Trình Scrubber Track */}
            <div
              ref={trackRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setHoverHour(null)}
              className="relative w-full h-11 bg-slate-900/90 rounded-xl overflow-hidden cursor-pointer border border-slate-700/80 flex"
            >
              {/* Dải tiến trình đã qua (Progress Fill) */}
              <div
                className="absolute top-0 bottom-0 left-0 bg-sky-500/20 border-r-2 border-white pointer-events-none transition-all duration-100"
                style={{ width: `${currentPercent}%` }}
              />

              {/* Vạch chia các ngày & sub-ticks */}
              {days.map((day) => (
                <div
                  key={day.dayLabel}
                  className={`flex-1 border-r border-slate-700/60 relative flex flex-col justify-between py-1 px-1.5 ${
                    day.isWeekend ? 'bg-slate-800/30' : ''
                  }`}
                >
                  {/* Nhãn Ngày */}
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-300 leading-tight">
                    <span className={day.isWeekend ? 'text-amber-400' : 'text-sky-200'}>
                      {day.dayLabel}
                    </span>
                    {day.startHour <= 24 && day.startHour + 24 > 24 && (
                      <span className="px-1 py-0.2 rounded bg-red-950/80 text-red-400 border border-red-700 text-[8px] font-bold">
                        Đỉnh Lũ
                      </span>
                    )}
                  </div>

                  {/* Vạch chia 3 giờ (Sub-ticks) */}
                  <div className="flex items-end justify-between gap-0.5 pt-1">
                    {day.slots.map((slot) => {
                      const isActiveSlot = activeHour === slot.hour;
                      return (
                        <div
                          key={slot.hour}
                          className="flex-1 flex flex-col items-center group/tick py-0.5"
                          title={`Mốc ${slot.subLabel} (${slot.hour >= 0 ? `+${slot.hour}h` : `${slot.hour}h`})`}
                        >
                          <div
                            className={`w-full h-2 rounded-sm transition-all ${
                              isActiveSlot
                                ? 'bg-amber-400 h-3 scale-110'
                                : slot.isNow
                                ? 'bg-cyan-400 h-2.5'
                                : slot.isPeak
                                ? 'bg-red-500'
                                : 'bg-slate-700 hover:bg-slate-500'
                            }`}
                          />
                          <span className="text-[8px] font-mono text-slate-500 hidden lg:inline mt-0.5">
                            {slot.subLabel.slice(0, 2)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Hàng 2: Trạng Thái Thủy Văn + Cảnh Báo + Nút Điều Khiển Tác Chiến */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 mt-1 border-t border-sky-950/60 text-xs">
          {/* Trạng thái Thủy văn Tĩnh / Động */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700/80">
              <Waves className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-slate-400">Trạng thái:</span>
              <span
                className="font-bold font-mono"
                style={{ color: floodState.isStatic ? '#22c55e' : floodState.color }}
              >
                {floodState.isStatic ? 'TĨNH (Trong lòng dẫn)' : `ĐỘNG (+${floodState.waterRise_m}m)`}
              </span>
            </div>

            {/* Thông số Ngập tràn */}
            {!floodState.isStatic && floodState.inundatedArea_ha > 0 && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-950/70 border border-red-500/50 text-red-300 animate-pulse">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                <span>Ngập tràn:</span>
                <span className="font-bold font-mono text-white">{floodState.inundatedArea_ha.toLocaleString()} ha</span>
                {floodState.poiDangerCount > 0 && (
                  <span className="text-[10px] bg-red-600 text-white px-1.5 rounded font-extrabold ml-1">
                    {floodState.poiDangerCount} POI khẩn
                  </span>
                )}
              </div>
            )}

            <div className="hidden xl:flex items-center text-[11px] text-slate-400 italic">
              {floodState.status_vn}
            </div>
          </div>

          {/* Cụm công cụ bên phải: Tua Tốc độ, What-If, Vệ Tinh, Đóng */}
          <div className="flex items-center gap-2">
            {/* Nút Kích hoạt Modal What-If */}
            {onOpenWhatIfModal && (
              <button
                onClick={onOpenWhatIfModal}
                className="px-2.5 py-1 rounded-lg bg-indigo-950/80 hover:bg-indigo-900 border border-indigo-500/50 text-indigo-200 text-xs font-semibold flex items-center gap-1.5 transition shadow-md"
                title="Mở bảng điều khiển giả lập kịch bản bão lũ và xả hồ chứa"
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                <span>Sa Bàn What-If</span>
              </button>
            )}

            {/* Công tắc Đối chiếu Vệ tinh Radar Sentinel-1 SAR */}
            <button
              onClick={onToggleSatelliteCompare}
              className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition flex items-center gap-1.5 ${
                showSatelliteCompare
                  ? 'bg-purple-950/90 border-purple-400 text-purple-200 ring-2 ring-purple-500/30'
                  : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
              title="Bật/tắt đối chiếu vết lũ lịch sử vệ tinh Radar Sentinel-1 SAR"
            >
              <Satellite className="w-3.5 h-3.5 text-purple-400" />
              <span className="hidden sm:inline">Radar SAR</span>
            </button>

            {/* Về mốc T0 Hiện tại */}
            <button
              onClick={() => onChangeHour(0)}
              className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-slate-300 transition"
              title="Trở về thời điểm hiện tại (T0)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            {/* Bộ chọn tốc độ phát */}
            <div className="flex items-center bg-slate-900/90 border border-slate-700 rounded-lg p-0.5 text-[11px]">
              {([1, 2, 5] as const).map((spd) => (
                <button
                  key={spd}
                  onClick={() => onChangeSpeed(spd)}
                  className={`px-2 py-0.5 rounded font-medium transition ${
                    playSpeed === spd
                      ? 'bg-sky-600 text-white font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            {/* Nút Thu Gọn thành Capsule góc dưới trái */}
            <button
              onClick={() => setIsMinimized(true)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
              title="Thu gọn thành widget góc trái"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>

            {/* Nút Đóng */}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800/80 transition ml-0.5"
              title="Đóng thanh thời gian"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

export default WindyForecastTimelineBar;
