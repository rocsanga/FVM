import React from 'react';
import {
  Waves,
  X,
  Navigation,
  Activity,
  Layers,
  Info
} from 'lucide-react';
import { StrahlerRiverProperties, StrahlerFilterType } from './StrahlerRiverNetworkLayer';

interface StrahlerRiverControlsProps {
  visible: boolean;
  onToggleVisible: () => void;
  filterMode: StrahlerFilterType;
  onFilterChange: (mode: StrahlerFilterType) => void;
  selectedRiver: StrahlerRiverProperties | null;
  onCloseSelectedRiver: () => void;
  onFlyToRiver?: (river: StrahlerRiverProperties) => void;
  onClose: () => void;
}

export const StrahlerRiverControls: React.FC<StrahlerRiverControlsProps> = ({
  visible,
  onToggleVisible,
  filterMode,
  onFilterChange,
  selectedRiver,
  onCloseSelectedRiver,
  onFlyToRiver,
  onClose,
}) => {
  return (
    <div
      className="glass-panel p-4 rounded-3xl border-cyan-500/30 space-y-4 w-80 md:w-88 shadow-2xl text-white select-none animate-in fade-in slide-in-from-right-3 duration-200"
      style={{ background: 'rgba(2, 12, 27, 0.94)', backdropFilter: 'blur(20px)' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-cyan-900/60">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-cyan-950/90 border border-cyan-700/60 text-cyan-400">
            <Waves className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-cyan-200 uppercase tracking-wide">
              Mạng Thủy Hệ Strahler 3D
            </div>
            <div className="text-[10px] text-slate-400">
              QGIS + GRASS GIS r.stream.extract
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          title="Đóng bảng điều khiển"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Toggle Bật/Tắt Layer */}
      <div className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-900/80 border border-slate-800">
        <div className="flex items-center gap-2">
          <Layers className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-xs text-slate-200 font-medium">Lớp Tim Sông 3D</span>
        </div>
        <button
          onClick={onToggleVisible}
          className={`relative w-11 h-6 rounded-full transition-colors ${
            visible ? 'bg-cyan-600' : 'bg-slate-700'
          }`}
        >
          <div
            className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
              visible ? 'translate-x-5' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>

      {/* Bộ Lọc Theo Cấp Bậc Strahler Order (1 - 7) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span className="font-semibold flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            Phân Cấp Strahler Order:
          </span>
          <span className="text-[10px] font-mono text-cyan-400">Cấp 1 - 7</span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-xs">
          <button
            onClick={() => onFilterChange('all')}
            className={`px-2.5 py-2 rounded-xl text-left border transition ${
              filterMode === 'all'
                ? 'bg-cyan-950 border-cyan-400 text-white font-bold shadow-md shadow-cyan-950/50'
                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:border-slate-700'
            }`}
          >
            <div className="text-[11px] font-bold text-cyan-300">Tất Cả Mạng Sông</div>
            <div className="text-[9px] text-slate-400">18 nhánh (263 km)</div>
          </button>

          <button
            onClick={() => onFilterChange('major')}
            className={`px-2.5 py-2 rounded-xl text-left border transition ${
              filterMode === 'major'
                ? 'bg-cyan-950 border-cyan-400 text-white font-bold shadow-md shadow-cyan-950/50'
                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:border-slate-700'
            }`}
          >
            <div className="text-[11px] font-bold text-blue-300">Trục Sông Chính</div>
            <div className="text-[9px] text-slate-400">Strahler Cấp 5 - 7</div>
          </button>

          <button
            onClick={() => onFilterChange('medium')}
            className={`px-2.5 py-2 rounded-xl text-left border transition ${
              filterMode === 'medium'
                ? 'bg-cyan-950 border-cyan-400 text-white font-bold shadow-md shadow-cyan-950/50'
                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:border-slate-700'
            }`}
          >
            <div className="text-[11px] font-bold text-sky-300">Phụ Lưu Sông Nhánh</div>
            <div className="text-[9px] text-slate-400">Strahler Cấp 3 - 4</div>
          </button>

          <button
            onClick={() => onFilterChange('minor')}
            className={`px-2.5 py-2 rounded-xl text-left border transition ${
              filterMode === 'minor'
                ? 'bg-cyan-950 border-cyan-400 text-white font-bold shadow-md shadow-cyan-950/50'
                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:border-slate-700'
            }`}
          >
            <div className="text-[11px] font-bold text-cyan-200">Suối Rừng Đầu Nguồn</div>
            <div className="text-[9px] text-slate-400">Strahler Cấp 1 - 2</div>
          </button>
        </div>
      </div>

      {/* Thông Tin Nhánh Sông Được Chọn (Inspector Card) */}
      {selectedRiver ? (
        <div className="p-3 rounded-2xl bg-cyan-950/60 border border-cyan-500/40 space-y-2.5 animate-in fade-in duration-150">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-bold text-cyan-200">{selectedRiver.name}</div>
              <div className="text-[10px] text-slate-400">
                {selectedRiver.basin_name} • {selectedRiver.province}
              </div>
            </div>
            <button
              onClick={onCloseSelectedRiver}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Cấp Strahler:</span>
              <span className="font-bold text-cyan-400 font-mono">
                Cấp {selectedRiver.strahler} / 7
              </span>
            </div>

            <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Chiều dài:</span>
              <span className="font-bold text-emerald-400 font-mono">
                {selectedRiver.length_km} km
              </span>
            </div>

            <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Lưu lượng TB:</span>
              <span className="font-bold text-cyan-300 font-mono">
                {selectedRiver.dis_av_cms} m³/s
              </span>
            </div>

            <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Bề rộng lòng sông:</span>
              <span className="font-bold text-amber-300 font-mono">
                {selectedRiver.width_m} m
              </span>
            </div>

            <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800 col-span-2 flex justify-between items-center">
              <span className="text-[10px] text-slate-400">Cao độ đáy sông (Bathymetry):</span>
              <span className="font-bold text-sky-300 font-mono">
                {selectedRiver.bed_elevation_m} m
              </span>
            </div>
          </div>

          {onFlyToRiver && (
            <button
              onClick={() => onFlyToRiver(selectedRiver)}
              className="w-full py-1.5 px-3 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-xs font-bold text-white transition flex items-center justify-center gap-1.5 shadow-md shadow-cyan-950"
            >
              <Navigation className="w-3.5 h-3.5" />
              Bay 3D Tới Nhánh Sông Này
            </button>
          )}
        </div>
      ) : (
        <div className="p-2.5 rounded-2xl bg-slate-900/50 border border-slate-800/80 text-[11px] text-slate-400 flex items-center gap-2">
          <Info className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>Click vào bất kỳ nhánh sông nào trên bản đồ để xem chi tiết thủy văn và lòng dẫn.</span>
        </div>
      )}
    </div>
  );
};
