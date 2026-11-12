/**
 * FutureTimelineBar.tsx
 * Thanh Công Cụ Dòng Thời Gian Lũ Tương Lai Thu Gọn (Collapsible Future Timeline Bar)
 * Phục vụ phân hệ Thủy văn 3D FVM:
 * - Tua thời gian tương lai T0 -> +72h (3 ngày tới)
 * - Tự động mô phỏng mực nước sông dâng lên (tăng lên), đạt đỉnh lũ, tràn vào khu dân cư và rút cạn (giảm đi)
 * - Nút Play/Pause, tua tốc độ 1x, 2x, 5x
 * - Công tắc Đối chiếu Vệ tinh Radar Sentinel-1 SAR & MNDWI
 * - Biểu đồ thủy văn Hydrograph mini
 */

import React, { useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Clock,
  Waves,
  Satellite,
  AlertTriangle,
  X,
  Gauge
} from 'lucide-react';

export interface TimelineDataPoint {
  hour: number;
  label: string;
  stage: string;
  discharge_m3s: number;
  water_rise_m: number;
  is_overflow: boolean;
  affected_pop: number;
  inundated_ha: number;
  status_vn: string;
  color: string;
}

export const TIMELINE_STAGES: TimelineDataPoint[] = [
  {
    hour: 0,
    label: 'T0 (Hiện Tại)',
    stage: 'Lưu lượng bình thường',
    discharge_m3s: 1088,
    water_rise_m: 0.0,
    is_overflow: false,
    affected_pop: 0,
    inundated_ha: 0,
    status_vn: 'Nước chảy an toàn trong lòng sông khuyết sâu',
    color: '#38bdf8'
  },
  {
    hour: 3,
    label: '+3h',
    stage: 'Mưa to thượng nguồn',
    discharge_m3s: 1380,
    water_rise_m: 0.8,
    is_overflow: false,
    affected_pop: 1200,
    inundated_ha: 95,
    status_vn: 'Mực nước dâng nhanh trong lòng sông',
    color: '#0ea5e9'
  },
  {
    hour: 6,
    label: '+6h',
    stage: 'Đầy lòng dẫn (BĐ 1)',
    discharge_m3s: 1840,
    water_rise_m: 1.6,
    is_overflow: false,
    affected_pop: 4800,
    inundated_ha: 260,
    status_vn: 'Mép nước chạm đỉnh gờ bờ kè, đầy lòng dẫn',
    color: '#eab308'
  },
  {
    hour: 12,
    label: '+12h',
    stage: 'Bắt đầu tràn đê (BĐ 2)',
    discharge_m3s: 2420,
    water_rise_m: 2.7,
    is_overflow: true,
    affected_pop: 24500,
    inundated_ha: 680,
    status_vn: 'Nước tràn đê Diên Khánh & bãi bồi Vĩnh Phương',
    color: '#f97316'
  },
  {
    hour: 24,
    label: '+24h',
    stage: 'Đỉnh lũ lịch sử (BĐ 3+)',
    discharge_m3s: 3250,
    water_rise_m: 4.2,
    is_overflow: true,
    affected_pop: 142600,
    inundated_ha: 2150,
    status_vn: 'Lũ tràn sâu vào khu dân cư Vĩnh Phương, Chợ Đầm, Phan Rang',
    color: '#ef4444'
  },
  {
    hour: 36,
    label: '+36h',
    stage: 'Lũ duy trì cao',
    discharge_m3s: 2780,
    water_rise_m: 3.3,
    is_overflow: true,
    affected_pop: 118000,
    inundated_ha: 1720,
    status_vn: 'Lũ đạt ngưỡng bão hòa, nước bắt đầu đứng dòng',
    color: '#ea580c'
  },
  {
    hour: 48,
    label: '+48h',
    stage: 'Nước rút dần (BĐ 2)',
    discharge_m3s: 1950,
    water_rise_m: 1.9,
    is_overflow: true,
    affected_pop: 48200,
    inundated_ha: 840,
    status_vn: 'Nước rút khỏi các tuyến đường cao, còn ngập vùng rốn trũng',
    color: '#ca8a04'
  },
  {
    hour: 72,
    label: '+72h',
    stage: 'Hạ lưu thông suốt (An Toàn)',
    discharge_m3s: 1150,
    water_rise_m: 0.3,
    is_overflow: false,
    affected_pop: 0,
    inundated_ha: 0,
    status_vn: 'Nước rút hoàn toàn trở về lòng sông khuyết sâu',
    color: '#22c55e'
  }
];

export interface FutureTimelineBarProps {
  currentHour: number;
  onChangeHour: (hour: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  playSpeed: 1 | 2 | 5;
  onChangeSpeed: (speed: 1 | 2 | 5) => void;
  showSatelliteCompare: boolean;
  onToggleSatelliteCompare: () => void;
  onClose: () => void;
}

export const FutureTimelineBar: React.FC<FutureTimelineBarProps> = ({
  currentHour,
  onChangeHour,
  isPlaying,
  onTogglePlay,
  playSpeed,
  onChangeSpeed,
  showSatelliteCompare,
  onToggleSatelliteCompare,
  onClose
}) => {
  // Tìm mốc gần nhất hoặc nội suy
  const currentStage = TIMELINE_STAGES.reduce((prev, curr) => {
    return Math.abs(curr.hour - currentHour) < Math.abs(prev.hour - currentHour) ? curr : prev;
  });

  // Vòng lặp animation tự động khi đang Play
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const currentHourRef = useRef(currentHour);
  currentHourRef.current = currentHour;

  useEffect(() => {
    if (!isPlaying) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    const intervalMs = playSpeed === 5 ? 300 : playSpeed === 2 ? 600 : 1000;
    timerRef.current = setInterval(() => {
      const cur = currentHourRef.current;
      const next = cur >= 72 ? 0 : Math.min(72, cur + 3);
      onChangeHour(next);
    }, intervalMs);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, playSpeed, onChangeHour]);

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-11/12 max-w-4xl select-none animate-in fade-in slide-in-from-bottom-5 duration-300">
      <div
        className="glass-panel p-4 rounded-3xl border border-sky-500/40 shadow-2xl text-white backdrop-blur-2xl"
        style={{
          background: 'rgba(3, 15, 30, 0.94)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 35px rgba(2, 132, 199, 0.25)'
        }}
      >
        {/* Header hàng trên: Tiêu đề + Trạng thái dâng/hạ nước + Nút đóng */}
        <div className="flex items-center justify-between pb-3 border-b border-sky-900/60 text-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-sky-950/80 border border-sky-500/40 text-sky-400">
              <Clock className="w-4 h-4 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sky-100 uppercase tracking-wide">
                  Dòng Thời Gian Lũ Tương Lai
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                  Dự Báo T0 → +72h
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Mô phỏng mực nước sông Cái &amp; sông Dinh tăng/giảm theo giờ
              </div>
            </div>
          </div>

          {/* Badge thông số nước hiện tại */}
          <div className="hidden sm:flex items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700">
              <Waves className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-slate-400">Dâng nước:</span>
              <span className="font-bold" style={{ color: currentStage.color }}>
                {currentStage.water_rise_m > 0 ? `+${currentStage.water_rise_m}m` : 'Bình thường'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700">
              <Gauge className="w-3.5 h-3.5 text-sky-400" />
              <span className="text-slate-400">Lưu lượng:</span>
              <span className="font-bold text-sky-200">
                {currentStage.discharge_m3s.toLocaleString()} m³/s
              </span>
            </div>

            {currentStage.is_overflow && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-950/80 border border-red-500/50 text-red-300 animate-pulse">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                <span className="font-bold text-[11px]">Tràn đê khu dân cư</span>
              </div>
            )}
          </div>

          {/* Nút đóng */}
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            title="Thu gọn thanh thời gian"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Thanh trượt thời gian & Trực quan hóa */}
        <div className="py-3 space-y-2">
          {/* Timeline Slider Track */}
          <div className="relative pt-1 pb-1">
            <input
              type="range"
              min="0"
              max="72"
              step="3"
              value={currentHour}
              onChange={(e) => onChangeHour(parseInt(e.target.value, 10))}
              className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-400 hover:accent-cyan-300 transition"
            />

            {/* Các điểm mốc thời gian */}
            <div className="flex justify-between items-center text-[10px] text-slate-400 mt-2 px-1">
              {TIMELINE_STAGES.map((pt) => {
                const isActive = currentHour === pt.hour;
                return (
                  <button
                    key={pt.hour}
                    onClick={() => onChangeHour(pt.hour)}
                    className={`flex flex-col items-center transition-all ${
                      isActive
                        ? 'text-sky-200 font-bold scale-110'
                        : 'hover:text-slate-200'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full mb-1 transition-all ${
                        isActive
                          ? 'ring-4 ring-sky-500/50 scale-125'
                          : 'bg-slate-600'
                      }`}
                      style={{ backgroundColor: isActive ? pt.color : undefined }}
                    />
                    <span>{pt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Hàng điều khiển nút Play/Pause + Tua Tốc Độ + Đối chiếu vệ tinh + Thông báo tác động */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sky-900/40 text-xs">
          {/* Controls: Play, Reset, Speed */}
          <div className="flex items-center gap-2">
            <button
              onClick={onTogglePlay}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold transition shadow-lg ${
                isPlaying
                  ? 'bg-amber-600 hover:bg-amber-500 text-white'
                  : 'bg-sky-600 hover:bg-sky-500 text-white'
              }`}
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  <span>Tạm Dừng</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Mô Phỏng ({currentHour}h)</span>
                </>
              )}
            </button>

            <button
              onClick={() => onChangeHour(0)}
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition"
              title="Về hiện tại (T0)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            {/* Bộ chọn tốc độ */}
            <div className="flex items-center bg-slate-900/80 border border-slate-700 rounded-xl p-0.5 text-[11px]">
              {([1, 2, 5] as const).map((spd) => (
                <button
                  key={spd}
                  onClick={() => onChangeSpeed(spd)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition ${
                    playSpeed === spd
                      ? 'bg-sky-600 text-white font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          {/* Nút bật/tắt chế độ đối chiếu Vệ tinh Sentinel-1 SAR */}
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleSatelliteCompare}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition ${
                showSatelliteCompare
                  ? 'bg-cyan-950/90 border-cyan-400 text-cyan-200 shadow-[0_0_15px_rgba(6,182,212,0.35)]'
                  : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
              title="So sánh với dữ liệu viễn thám Radar Sentinel-1 SAR thực tế"
            >
              <Satellite className={`w-3.5 h-3.5 ${showSatelliteCompare ? 'text-cyan-400' : ''}`} />
              <span>Đối Chiếu Vệ Tinh Sentinel-1 SAR</span>
              {showSatelliteCompare && (
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
              )}
            </button>
          </div>

          {/* Dải thông báo tác động khu dân cư */}
          <div className="flex items-center gap-2 text-[11px] text-slate-300 bg-slate-900/60 px-3 py-1.5 rounded-xl border border-slate-800">
            <span className="font-semibold text-sky-300">Tình trạng:</span>
            <span style={{ color: currentStage.color }} className="font-bold">
              {currentStage.status_vn}
            </span>
            {currentStage.affected_pop > 0 && (
              <span className="text-slate-400 hidden md:inline">
                • Dân cư ảnh hưởng: <strong className="text-amber-300">{currentStage.affected_pop.toLocaleString()}</strong> người
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
