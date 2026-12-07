import React from 'react';
import { Mountain, X } from 'lucide-react';

interface TerrainExaggerationControlsProps {
  currentExaggeration: number;
  onExaggerationChange: (val: number) => void;
  onClose?: () => void;
}

export const EXAGGERATION_PRESETS = [
  {
    level: 1.0,
    label: 'x1.0',
    title: 'Tỷ Lệ Thực 1:1',
    description: 'Quan sát tỷ lệ hình học thực địa toàn bộ vùng liên tỉnh sau sáp nhập.'
  },
  {
    level: 1.5,
    label: 'x1.5',
    title: 'Mặc Định Khuyến Nghị',
    description: 'Làm nổi bật thềm thung lũng sông Cái Nha Trang và sông Cái Phan Rang.'
  },
  {
    level: 2.0,
    label: 'x2.0',
    title: 'Sườn Dốc & Lòng Chảo',
    description: 'Nhấn mạnh dốc thoát lũ, các hồ thủy lợi lòng chảo (Hồ Đá Bàn, Hồ Sông Than).'
  },
  {
    level: 3.0,
    label: 'x3.0',
    title: 'Hẻm Vực Dốc Đứng',
    description: 'Phân tích chuyên sâu địa hình đèo dốc hiểm trở (Khánh Vĩnh, Đèo Ngoạn Mục, vách đá Núi Chúa).'
  }
];

export const TerrainExaggerationControls: React.FC<TerrainExaggerationControlsProps> = ({
  currentExaggeration,
  onExaggerationChange,
  onClose
}) => {
  return (
    <div className="glass-panel p-3.5 rounded-2xl border-white/10 space-y-3 w-full max-w-[20rem] sm:w-72 max-h-[calc(100dvh-10rem)] overflow-y-auto shadow-2xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Mountain className="w-4 h-4 text-cyan-400" />
          <span className="text-xs font-bold text-white uppercase tracking-wider">
            Phóng Đại Địa Hình 3D
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800">
            x{currentExaggeration.toFixed(1)}
          </span>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
              title="Đóng bảng phóng đại"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Preset Buttons */}
      <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-900/90 rounded-xl border border-slate-800">
        {EXAGGERATION_PRESETS.map((p) => {
          const isActive = Math.abs(currentExaggeration - p.level) < 0.05;
          return (
            <button
              key={p.level}
              onClick={() => onExaggerationChange(p.level)}
              className={`py-1.5 text-xs font-mono font-bold rounded-lg transition-all duration-200 ${
                isActive
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/30 scale-105'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/80'
              }`}
              title={p.title}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Smooth Slider */}
      <div className="space-y-1">
        <div className="flex justify-between text-[11px] text-slate-400">
          <span>Tinh chỉnh mượt:</span>
          <span className="font-mono text-cyan-400 font-semibold">{currentExaggeration.toFixed(2)}x</span>
        </div>
        <input
          type="range"
          min={0.5}
          max={4.0}
          step={0.1}
          value={currentExaggeration}
          onChange={(e) => onExaggerationChange(parseFloat(e.target.value))}
          className="w-full accent-cyan-400 bg-slate-800 h-1.5 rounded-lg cursor-pointer"
        />
      </div>

      {/* Dynamic Active Description */}
      <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 text-[11px] text-slate-300 leading-relaxed">
        <span className="font-semibold text-cyan-300 block mb-0.5">
          {EXAGGERATION_PRESETS.find(p => Math.abs(currentExaggeration - p.level) < 0.25)?.title || 'Mức tùy chỉnh tự do'}:
        </span>
        {EXAGGERATION_PRESETS.find(p => Math.abs(currentExaggeration - p.level) < 0.25)?.description || 'Điều chỉnh tỷ lệ phóng đại địa hình theo nhu cầu phân tích địa chất & thủy văn.'}
      </div>
    </div>
  );
};
