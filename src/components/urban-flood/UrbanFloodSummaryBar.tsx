/**
 * src/components/urban-flood/UrbanFloodSummaryBar.tsx
 * Thanh thống kê trực quan số lượng công trình theo 5 mức ngập trong khu vực đang xem
 */

import React from 'react';
import type { UrbanFloodZoneSummary } from '../../types/urbanFlood.types';

interface UrbanFloodSummaryBarProps {
  summary: UrbanFloodZoneSummary;
}

export const UrbanFloodSummaryBar: React.FC<UrbanFloodSummaryBarProps> = React.memo(({ summary }) => {
  const total = Math.max(1, summary.totalBuildings);
  const pct = (n: number) => `${((n / total) * 100).toFixed(1)}%`;

  return (
    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5 space-y-2">
      <div className="flex items-center justify-between text-[11px] gap-2">
        <span className="font-bold text-slate-200">
          Thống kê khu vực ({summary.totalBuildings.toLocaleString('vi-VN')} nhà)
        </span>
        <span className="font-mono text-rose-300 font-bold shrink-0">
          Ảnh hưởng: {summary.floodedCount.toLocaleString('vi-VN')}
        </span>
      </div>

      {/* Thanh tỷ lệ phân bố màu trực quan */}
      <div
        className="w-full h-2 rounded-full bg-slate-950 overflow-hidden flex border border-slate-800"
        aria-label={`Tỷ lệ nhà bị ngập: ${summary.floodedCount} trên ${summary.totalBuildings} công trình`}
      >
        {summary.safeCount > 0 && (
          <div style={{ width: pct(summary.safeCount) }} className="bg-slate-400/80 h-full" />
        )}
        {summary.yardCount > 0 && (
          <div style={{ width: pct(summary.yardCount) }} className="bg-yellow-400 h-full" />
        )}
        {summary.groundFloorCount > 0 && (
          <div style={{ width: pct(summary.groundFloorCount) }} className="bg-orange-400 h-full" />
        )}
        {summary.deepFirstFloorCount > 0 && (
          <div style={{ width: pct(summary.deepFirstFloorCount) }} className="bg-red-500 h-full" />
        )}
        {summary.roofCriticalCount > 0 && (
          <div style={{ width: pct(summary.roofCriticalCount) }} className="bg-purple-400 h-full" />
        )}
      </div>

      <div className="grid grid-cols-5 gap-1 text-center text-[10px]">
        <div className="rounded-lg bg-slate-950/90 p-1 border border-slate-800">
          <div className="w-2 h-2 rounded-full bg-slate-300 mx-auto mb-0.5" />
          <div className="font-mono font-bold text-white">{summary.safeCount}</div>
          <div className="text-[9px] text-slate-400">Khô</div>
        </div>
        <div className="rounded-lg bg-slate-950/90 p-1 border border-yellow-900/50">
          <div className="w-2 h-2 rounded-full bg-yellow-400 mx-auto mb-0.5" />
          <div className="font-mono font-bold text-yellow-300">{summary.yardCount}</div>
          <div className="text-[9px] text-slate-400">Sân</div>
        </div>
        <div className="rounded-lg bg-slate-950/90 p-1 border border-orange-900/50">
          <div className="w-2 h-2 rounded-full bg-orange-400 mx-auto mb-0.5" />
          <div className="font-mono font-bold text-orange-300">{summary.groundFloorCount}</div>
          <div className="text-[9px] text-slate-400">Trệt</div>
        </div>
        <div className="rounded-lg bg-slate-950/90 p-1 border border-red-900/50">
          <div className="w-2 h-2 rounded-full bg-red-500 mx-auto mb-0.5" />
          <div className="font-mono font-bold text-red-300">{summary.deepFirstFloorCount}</div>
          <div className="text-[9px] text-slate-400">Tầng 1</div>
        </div>
        <div className="rounded-lg bg-slate-950/90 p-1 border border-purple-900/50">
          <div className="w-2 h-2 rounded-full bg-purple-400 mx-auto mb-0.5" />
          <div className="font-mono font-bold text-purple-300">{summary.roofCriticalCount}</div>
          <div className="text-[9px] text-slate-400">Mái/T2</div>
        </div>
      </div>

      {summary.maxDepthM > 0.05 && (
        <div className="text-[10px] text-slate-400 flex items-center justify-between pt-0.5">
          <span>Điểm ngập sâu nhất vùng trũng:</span>
          <span className="font-mono font-bold text-amber-300">
            ~{summary.maxDepthM.toFixed(2)} m
          </span>
        </div>
      )}
    </div>
  );
});
