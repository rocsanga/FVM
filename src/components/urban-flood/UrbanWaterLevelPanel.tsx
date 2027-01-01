/**
 * src/components/urban-flood/UrbanWaterLevelPanel.tsx
 * Bảng điều khiển mực nước dâng dân sinh:
 * - Thanh trượt mực nước mượt + Play/Pause diễn tiến nước dâng theo thời gian thực
 * - Các mốc kịch bản nhanh (Khô ráo, BĐ I/II/III, Lũ lịch sử) & đồng bộ Read-Only từ mô hình FVM
 * - Thước quy đổi trực quan theo chiều cao người & phương tiện
 * - Thu gọn gọn gàng trên màn hình điện thoại (Responsive Mobile)
 */

import React from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  Waves,
} from 'lucide-react';
import {
  CITIZEN_WATER_MILESTONES,
  type UrbanFloodZoneSummary,
  type UrbanZoneMetadata,
} from '../../types/urbanFlood.types';
import { UrbanFloodSummaryBar } from './UrbanFloodSummaryBar';
import { SimulationSafetyDisclaimer } from '../SimulationSafetyDisclaimer';

interface UrbanWaterLevelPanelProps {
  zone: UrbanZoneMetadata;
  waterElevationM: number;
  onChangeWaterElevation: (nextWseM: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onResetDry: () => void;
  summary: UrbanFloodZoneSummary;
  hydroSyncWseM: number | null;
  onApplyHydroSync?: () => void;
  collapsedOnMobile: boolean;
  onToggleCollapsedOnMobile: () => void;
}

export const UrbanWaterLevelPanel: React.FC<UrbanWaterLevelPanelProps> = ({
  zone,
  waterElevationM,
  onChangeWaterElevation,
  isPlaying,
  onTogglePlay,
  onResetDry,
  summary,
  hydroSyncWseM,
  onApplyHydroSync,
  collapsedOnMobile,
  onToggleCollapsedOnMobile,
}) => {
  const minSlider = Math.max(0, Number((zone.baseElevationM - 0.5).toFixed(1)));
  const maxSlider = zone.maxSliderWaterElevM;
  const relativeRiseM = Math.max(0, Number((waterElevationM - zone.baseElevationM).toFixed(2)));

  return (
    <aside
      aria-label="Điều khiển mực nước dâng mô hình nhà 3D"
      className="pointer-events-auto w-full sm:w-80 rounded-2xl bg-slate-950/94 border border-white/15 shadow-2xl p-3 sm:p-3.5 space-y-2.5 sm:space-y-3 max-h-[72dvh] sm:max-h-[calc(100dvh-7.5rem)] overflow-y-auto"
    >
      {/* Header row with mobile collapse trigger */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
            Khu vực đang xem
          </div>
          <h2 className="text-sm font-extrabold text-white truncate">{zone.name}</h2>
          <p className="text-[11px] text-slate-400 truncate hidden sm:block">{zone.subtitle}</p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="px-2 py-0.5 rounded-lg bg-cyan-950/80 border border-cyan-700/50 text-cyan-300 font-mono text-[11px] font-bold">
            WSE {waterElevationM.toFixed(1)} m
          </span>
          <button
            type="button"
            onClick={onToggleCollapsedOnMobile}
            aria-label={collapsedOnMobile ? 'Mở rộng bảng điều khiển mực nước' : 'Thu gọn bảng điều khiển mực nước'}
            aria-expanded={!collapsedOnMobile}
            className="sm:hidden p-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            {collapsedOnMobile ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Water Level Slider + Play/Pause (always visible even when collapsed on mobile) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs gap-2">
          <span className="font-semibold text-slate-200 flex items-center gap-1.5">
            <Waves className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <span>Mực nước dâng</span>
          </span>
          <span className="font-mono text-amber-300 font-bold text-[11px]">
            +{relativeRiseM.toFixed(1)} m vùng trũng
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Tạm dừng mô phỏng nước dâng' : 'Chạy mô phỏng nước dâng dần'}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 transition cursor-pointer ${
              isPlaying
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-sky-600 hover:bg-sky-500 text-white'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dừng</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dâng dần</span>
              </>
            )}
          </button>

          <input
            type="range"
            aria-label="Điều chỉnh cao trình mực nước dâng theo mét"
            min={minSlider}
            max={maxSlider}
            step={0.1}
            value={waterElevationM}
            onChange={(e) => onChangeWaterElevation(Number(e.target.value))}
            className="flex-1 accent-sky-400 cursor-pointer"
          />

          <button
            type="button"
            onClick={onResetDry}
            title="Đặt lại về mức khô ráo"
            aria-label="Đặt lại mực nước về mức khô ráo"
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex justify-between text-[10px] text-slate-400 font-mono">
          <span>{minSlider.toFixed(1)} m (Khô)</span>
          <span>{maxSlider.toFixed(1)} m (Cực đoan)</span>
        </div>
      </div>

      {/* Collapsible Body on Mobile */}
      <div className={`${collapsedOnMobile ? 'hidden sm:block' : 'block'} space-y-3`}>
        {/* Quick Scenarios */}
        {zone.scenarios.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Mốc kịch bản nhanh ({zone.name})
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {zone.scenarios.map((sc) => {
                const isSelected = Math.abs(waterElevationM - sc.waterElevationM) < 0.06;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => onChangeWaterElevation(sc.waterElevationM)}
                    title={sc.description}
                    className={`px-2 py-1.5 rounded-lg text-[10.5px] font-bold border transition cursor-pointer ${
                      isSelected
                        ? 'bg-sky-600 text-white border-sky-400 shadow-md shadow-sky-600/30'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    <div>{sc.shortLabel}</div>
                    <div className="text-[9.5px] font-mono opacity-80">
                      {sc.waterElevationM.toFixed(1)}m
                    </div>
                  </button>
                );
              })}

              {hydroSyncWseM !== null && onApplyHydroSync && (
                <button
                  type="button"
                  onClick={onApplyHydroSync}
                  title="Đọc mực nước từ mô hình thủy lực FVM 3D tại khu vực này (chỉ đọc)"
                  className="px-2 py-1.5 rounded-lg text-[10.5px] font-bold border bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-200 border-emerald-600/50 transition cursor-pointer"
                >
                  <div className="flex items-center justify-center gap-1">
                    <Activity className="w-3 h-3" aria-hidden="true" />
                    <span>FVM Live</span>
                  </div>
                  <div className="text-[9.5px] font-mono opacity-90">{hydroSyncWseM.toFixed(1)}m</div>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Live Summary Bar */}
        <UrbanFloodSummaryBar summary={summary} />

        {/* Citizen Reference Gauge with Active Highlight */}
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Thước quy đổi trực quan theo nhà
          </div>
          <div className="space-y-1">
            {CITIZEN_WATER_MILESTONES.map((m) => {
              const reached = relativeRiseM >= m.depthM;
              return (
                <div
                  key={m.shortVi}
                  className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-[10.5px] transition ${
                    reached
                      ? 'bg-sky-950/65 border border-sky-700/50 text-sky-100'
                      : 'text-slate-400'
                  }`}
                >
                  <span
                    className={`font-mono font-bold w-11 shrink-0 ${
                      reached ? 'text-amber-300' : 'text-slate-500'
                    }`}
                  >
                    {m.shortVi}
                  </span>
                  <span className="truncate flex-1" title={m.referenceVi}>
                    {m.labelVi}
                  </span>
                  {reached && (
                    <span className="text-[9px] font-bold text-amber-300 shrink-0">Đã chạm</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="pt-1 border-t border-slate-800 text-[10.5px] text-amber-200/90">
          💡 Nhấp trực tiếp vào bất kỳ ngôi nhà 3D nào để xem mặt cắt tầng nhà, tự chỉnh nền nhà và
          tìm điểm sơ tán gần nhất.
        </div>

        <SimulationSafetyDisclaimer variant="compact" />
      </div>
    </aside>
  );
};
