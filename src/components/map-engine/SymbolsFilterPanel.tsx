/**
 * src/components/map-engine/SymbolsFilterPanel.tsx
 * Bảng điều khiển Biểu tượng nổi 3D & Thân neo thủy văn (WCAG 2.1 AA, 0 backdrop-blur)
 */

import React from 'react';
import { Filter, Radio, X } from 'lucide-react';
import type { HydrologyFeatureCollection } from '../ElevatedSymbolsLayer';

export interface SymbolsFilterPanelProps {
  showSymbolsLayer: boolean;
  onToggleSymbolsLayer: () => void;
  showAnchorStems: boolean;
  onToggleAnchorStems: () => void;
  symbolRegionFilter: 'all' | 'Khanh Hoa' | 'Ninh Thuan';
  onChangeRegionFilter: (region: 'all' | 'Khanh Hoa' | 'Ninh Thuan') => void;
  hydroGeojson: HydrologyFeatureCollection | null;
  onClose: () => void;
}

export const SymbolsFilterPanel: React.FC<SymbolsFilterPanelProps> = React.memo(({
  showSymbolsLayer,
  onToggleSymbolsLayer,
  showAnchorStems,
  onToggleAnchorStems,
  symbolRegionFilter,
  onChangeRegionFilter,
  hydroGeojson,
  onClose,
}) => {
  return (
    <div className="absolute top-[56px] sm:top-16 left-2.5 right-12 sm:left-auto sm:right-16 z-30 flex justify-end pointer-events-none animate-in fade-in slide-in-from-right-3 duration-200">
      <div
        role="region"
        aria-label="Điều khiển biểu tượng trạm thủy văn và hồ chứa"
        className="pointer-events-auto glass-hud-fast p-4 rounded-2xl border border-emerald-500/30 space-y-3 w-full max-w-[18rem] sm:w-64 max-h-[calc(100dvh-10rem)] overflow-y-auto shadow-2xl shadow-emerald-900/30"
        style={{ background: 'rgba(2, 15, 10, 0.96)' }}
      >
        <div className="flex items-center justify-between pb-1 border-b border-emerald-900/60">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-900/60 border border-emerald-700/60" aria-hidden="true">
              <Radio className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div>
              <div className="text-xs font-bold text-emerald-300">Biểu Tượng Thủy Văn</div>
              <div className="text-[10px] text-slate-400">Anchor Stems &amp; Cảnh Báo</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng biểu tượng thủy văn"
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            title="Đóng"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-300">Biểu Tượng Nổi 3D</span>
          <button
            type="button"
            role="switch"
            aria-checked={showSymbolsLayer}
            aria-label="Bật hoặc tắt biểu tượng nổi 3D"
            onClick={onToggleSymbolsLayer}
            className={`relative w-10 h-5 rounded-full transition-colors ${showSymbolsLayer ? 'bg-emerald-600' : 'bg-slate-700'}`}
          >
            <div
              className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                showSymbolsLayer ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-300">Thân Neo Phát Sáng</span>
          <button
            type="button"
            role="switch"
            aria-checked={showAnchorStems}
            aria-label="Bật hoặc tắt thân neo phát sáng 3D"
            onClick={onToggleAnchorStems}
            className={`relative w-10 h-5 rounded-full transition-colors ${showAnchorStems ? 'bg-cyan-600' : 'bg-slate-700'}`}
          >
            <div
              className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                showAnchorStems ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Filter className="w-3 h-3" aria-hidden="true" />
            <span>Lọc Theo Khu Vực</span>
          </div>
          <div className="grid grid-cols-3 gap-1" role="group" aria-label="Lọc trạm theo khu vực">
            {(['all', 'Khanh Hoa', 'Ninh Thuan'] as const).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={symbolRegionFilter === r}
                onClick={() => onChangeRegionFilter(r)}
                className={`px-1.5 py-1 rounded-lg text-[10px] font-medium transition ${
                  symbolRegionFilter === r
                    ? 'bg-emerald-600/80 text-white border border-emerald-500'
                    : 'text-slate-400 border border-slate-700 hover:border-slate-500'
                }`}
              >
                {r === 'all' ? 'Toàn Tỉnh' : r === 'Khanh Hoa' ? 'Phía Bắc' : 'Phía Nam'}
              </button>
            ))}
          </div>
        </div>

        {hydroGeojson && (
          <div className="pt-1 border-t border-slate-800 space-y-1">
            {[
              { key: 'alert3', label: 'Báo Động 3', color: 'text-red-400' },
              { key: 'alert2', label: 'Báo Động 2', color: 'text-orange-400' },
              { key: 'alert1', label: 'Báo Động 1', color: 'text-yellow-400' },
              { key: 'normal', label: 'Dưới BĐ1 (Mô phỏng)', color: 'text-cyan-400' },
            ].map(({ key, label, color }) => {
              const count = hydroGeojson.features.filter((f) => f.properties.alert_status === key).length;
              if (count === 0) return null;
              return (
                <div key={key} className="flex justify-between text-[10px]">
                  <span className={color}>{label}</span>
                  <span className="font-mono text-slate-300">{count} điểm</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});
