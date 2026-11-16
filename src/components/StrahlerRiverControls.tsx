/**
 * StrahlerRiverControls.tsx
 * Bộ Điều Khiển Hệ Thống Thủy Văn Chuyên Sâu 6 Tầng (KE_HOACH_THUY_VAN_MOI.md):
 * - Quản lý 6 Tầng: L2 (Tim sông 3D), L3 (Bờ sông), L4 (Mặt nước PBR), L5 (Bathymetry đáy sông), L6 (Độ sâu ngập HEC-RAS 2D)
 * - Tương tác trực quan, chuyển kịch bản ngập lũ RP10, RP50, RP100
 * - Mở Modal xem trắc ngang hình học lòng sông SVG
 */

import React, { useState } from 'react';
import {
  Waves,
  X,
  Navigation,
  Activity,
  Droplets,
  BarChart2,
  Maximize2,
  Clock
} from 'lucide-react';
import { StrahlerRiverProperties, StrahlerFilterType } from './Hydro3DEngineLayers';

export interface StrahlerRiverControlsProps {
  // L2: Tim sông
  visible: boolean;
  onToggleVisible: () => void;
  filterMode: StrahlerFilterType;
  onFilterChange: (mode: StrahlerFilterType) => void;
  // L3: Bờ sông & Đê kè
  showBanks?: boolean;
  onToggleBanks?: () => void;
  // L4: Mặt nước PBR
  showWaterSurface?: boolean;
  onToggleWaterSurface?: () => void;
  // L5: Bathymetry
  showBathymetry?: boolean;
  onToggleBathymetry?: () => void;
  showCoastalBathymetry?: boolean;
  onToggleCoastalBathymetry?: () => void;
  onOpenCrossSectionModal?: () => void;
  // L6: HEC-RAS Flood Depth
  showFloodDepth?: boolean;
  onToggleFloodDepth?: () => void;
  floodScenario?: 'all' | 'RP10' | 'RP50' | 'RP100';
  onFloodScenarioChange?: (sc: 'all' | 'RP10' | 'RP50' | 'RP100') => void;
  // Dòng thời gian tương lai
  onOpenTimeline?: () => void;
  // Thẻ thông tin
  selectedRiver: StrahlerRiverProperties | null;
  onCloseSelectedRiver: () => void;
  selectedFloodZone?: any | null;
  onCloseSelectedFloodZone?: () => void;
  onFlyToRiver?: (river: StrahlerRiverProperties) => void;
  onClose: () => void;
}

export const StrahlerRiverControls: React.FC<StrahlerRiverControlsProps> = ({
  visible,
  onToggleVisible,
  filterMode,
  onFilterChange,
  showBanks = true,
  onToggleBanks,
  showWaterSurface = true,
  onToggleWaterSurface,
  showBathymetry = true,
  onToggleBathymetry,
  showCoastalBathymetry = true,
  onToggleCoastalBathymetry,
  onOpenCrossSectionModal,
  showFloodDepth = true,
  onToggleFloodDepth,
  floodScenario = 'all',
  onFloodScenarioChange,
  selectedRiver,
  onCloseSelectedRiver,
  selectedFloodZone,
  onCloseSelectedFloodZone,
  onFlyToRiver,
  onOpenTimeline,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'network' | 'flood' | 'bathymetry'>('network');

  return (
    <div
      className="glass-panel p-4 rounded-3xl border-cyan-500/30 space-y-4 w-84 md:w-92 shadow-2xl text-white select-none animate-in fade-in slide-in-from-right-3 duration-200"
      style={{ background: 'rgba(2, 12, 27, 0.95)', backdropFilter: 'blur(22px)' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-cyan-900/60">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-cyan-950/90 border border-cyan-700/60 text-cyan-400">
            <Waves className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-cyan-200 uppercase tracking-wide">
              Thủy Văn Chuyên Sâu 3D
            </div>
            <div className="text-[10px] text-slate-400">
              QGIS • GRASS GIS • HEC-RAS 2D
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

      {/* Tabs Chuyển Tác Vụ */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-900/90 border border-slate-800 text-[11px] font-medium">
        <button
          onClick={() => setActiveTab('network')}
          className={`py-1.5 px-2 rounded-xl transition text-center ${
            activeTab === 'network'
              ? 'bg-cyan-600 text-white font-bold shadow'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Mạng Sông
        </button>
        <button
          onClick={() => setActiveTab('flood')}
          className={`py-1.5 px-2 rounded-xl transition text-center ${
            activeTab === 'flood'
              ? 'bg-cyan-600 text-white font-bold shadow'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Ngập HEC-RAS
        </button>
        <button
          onClick={() => setActiveTab('bathymetry')}
          className={`py-1.5 px-2 rounded-xl transition text-center ${
            activeTab === 'bathymetry'
              ? 'bg-cyan-600 text-white font-bold shadow'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Trắc Ngang Đáy
        </button>
      </div>

      {/* TAB 1: MẠNG SÔNG & BỜ SÔNG (L2, L3, L4) */}
      {activeTab === 'network' && (
        <div className="space-y-3 animate-in fade-in duration-150">
          {/* Toggles 3 Lớp Mạng Thủy Hệ */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-xs">
              <span className="flex items-center gap-1.5 text-slate-200">
                <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
                Layer 2: Tim Sông 3D (Strahler)
              </span>
              <button
                onClick={onToggleVisible}
                className={`text-[10px] px-2 py-0.5 rounded-lg font-bold transition ${
                  visible ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {visible ? 'BẬT' : 'TẮT'}
              </button>
            </div>

            {onToggleBanks && (
              <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-xs">
                <span className="flex items-center gap-1.5 text-slate-200">
                  <span className="w-2 h-2 rounded-full bg-sky-300"></span>
                  Layer 3: Bờ Sông & Đê Kè
                </span>
                <button
                  onClick={onToggleBanks}
                  className={`text-[10px] px-2 py-0.5 rounded-lg font-bold transition ${
                    showBanks ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {showBanks ? 'BẬT' : 'TẮT'}
                </button>
              </div>
            )}

            {onToggleWaterSurface && (
              <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-xs">
                <span className="flex items-center gap-1.5 text-slate-200">
                  <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                  Layer 4: Mặt Nước 3D & Hồ Đập
                </span>
                <button
                  onClick={onToggleWaterSurface}
                  className={`text-[10px] px-2 py-0.5 rounded-lg font-bold transition ${
                    showWaterSurface ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {showWaterSurface ? 'BẬT' : 'TẮT'}
                </button>
              </div>
            )}

            {onOpenTimeline && (
              <button
                onClick={onOpenTimeline}
                className="w-full mt-1.5 py-2 px-3 rounded-xl bg-gradient-to-r from-sky-600/90 to-cyan-600/90 hover:from-sky-500 hover:to-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-2 border border-sky-400/40 shadow-lg transition"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Mở Dòng Thời Gian Lũ (+72h)</span>
              </button>
            )}
          </div>

          {/* Phân cấp Strahler */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span className="font-semibold flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-cyan-400" /> Phân Cấp Strahler Order:
              </span>
              <span className="text-[10px] font-mono text-cyan-400">1 - 7</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-xs">
              <button
                onClick={() => onFilterChange('all')}
                className={`px-2 py-1.5 rounded-xl text-left border transition ${
                  filterMode === 'all'
                    ? 'bg-cyan-950 border-cyan-400 text-white font-bold'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400'
                }`}
              >
                <div className="text-[11px] font-bold text-cyan-300">Tất Cả Mạng Sông</div>
                <div className="text-[9px] text-slate-400">Toàn bộ 34 tuyến</div>
              </button>

              <button
                onClick={() => onFilterChange('major')}
                className={`px-2 py-1.5 rounded-xl text-left border transition ${
                  filterMode === 'major'
                    ? 'bg-cyan-950 border-cyan-400 text-white font-bold'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400'
                }`}
              >
                <div className="text-[11px] font-bold text-blue-300">Trục Sông Chính</div>
                <div className="text-[9px] text-slate-400">Strahler Cấp 5 - 7</div>
              </button>

              <button
                onClick={() => onFilterChange('medium')}
                className={`px-2 py-1.5 rounded-xl text-left border transition ${
                  filterMode === 'medium'
                    ? 'bg-cyan-950 border-cyan-400 text-white font-bold'
                    : 'bg-slate-900/70 border-slate-800 text-slate-400'
                }`}
              >
                <div className="text-[11px] font-bold text-sky-300">Phụ Lưu Sông Nhánh</div>
                <div className="text-[9px] text-slate-400">Strahler Cấp 3 - 4</div>
              </button>

              <button
                onClick={() => onFilterChange('anabranches')}
                className={`px-2 py-1.5 rounded-xl text-left border transition ${
                  filterMode === 'anabranches'
                    ? 'bg-amber-950/80 border-amber-400 text-amber-200 font-bold'
                    : 'bg-slate-900/70 border-slate-800 text-amber-400/80'
                }`}
              >
                <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                  <span>Phân Lưu Thoát Lũ</span>
                </div>
                <div className="text-[9px] text-amber-400/70">S.Tắc, Quán Trường, S.Lu</div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: NGẬP LỤT HEC-RAS 2D (L6) */}
      {activeTab === 'flood' && (
        <div className="space-y-3 animate-in fade-in duration-150">
          <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-xs">
            <span className="flex items-center gap-1.5 text-slate-200 font-semibold">
              <Droplets className="w-3.5 h-3.5 text-cyan-400" />
              Layer 6: Độ Sâu Ngập HEC-RAS
            </span>
            {onToggleFloodDepth && (
              <button
                onClick={onToggleFloodDepth}
                className={`text-[10px] px-2 py-0.5 rounded-lg font-bold transition ${
                  showFloodDepth ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {showFloodDepth ? 'BẬT' : 'TẮT'}
              </button>
            )}
          </div>

          {/* Kịch bản chu kỳ ngập RP */}
          <div className="space-y-1.5">
            <div className="text-xs text-slate-300 font-semibold flex items-center justify-between">
              <span>Kịch Bản Chu Kỳ Lũ:</span>
              <span className="text-[10px] text-cyan-400 font-mono">Unsteady 2D</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {(['all', 'RP10', 'RP50', 'RP100'] as const).map((sc) => (
                <button
                  key={sc}
                  onClick={() => onFloodScenarioChange && onFloodScenarioChange(sc)}
                  className={`p-2 rounded-xl border text-left transition ${
                    floodScenario === sc
                      ? 'bg-cyan-950 border-cyan-400 text-white font-bold'
                      : 'bg-slate-900/70 border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="font-bold text-cyan-200">
                    {sc === 'all'
                      ? 'Tất Cả Kịch Bản'
                      : sc === 'RP10'
                      ? 'Chu kỳ 10 Năm'
                      : sc === 'RP50'
                      ? 'Chu kỳ 50 Năm'
                      : 'Lũ Lịch Sử 100N'}
                  </div>
                  <div className="text-[9px] text-slate-400">
                    {sc === 'all'
                      ? 'Đa chu kỳ'
                      : sc === 'RP10'
                      ? '0.3 - 0.8m'
                      : sc === 'RP50'
                      ? '1.0 - 2.2m'
                      : '> 2.5 - 3.8m'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Chú giải độ sâu ngập */}
          <div className="p-2.5 rounded-2xl bg-slate-900/60 border border-slate-800 text-[10px] space-y-1">
            <div className="text-slate-400 font-semibold uppercase tracking-wider">
              Thang Màu Độ Sâu Ngập HEC-RAS:
            </div>
            <div className="grid grid-cols-2 gap-1 text-slate-300">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#38bdf8]"></span>
                <span>&lt; 0.8m (Nông)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0284c7]"></span>
                <span>0.8 - 2.0m (Sâu)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1e3a8a]"></span>
                <span>&gt; 2.0m (Khẩn cấp)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#f43f5e]"></span>
                <span>Vỡ đập / Báo động 3</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TRẮC DIỆN ĐÁY SÔNG & BATHYMETRY (L5) */}
      {activeTab === 'bathymetry' && (
        <div className="space-y-3 animate-in fade-in duration-150">
          <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-xs">
            <span className="flex items-center gap-1.5 text-slate-200 font-semibold">
              <BarChart2 className="w-3.5 h-3.5 text-rose-400" />
              Layer 5: Trạm Trắc Diện Đáy Sông
            </span>
            {onToggleBathymetry && (
              <button
                onClick={onToggleBathymetry}
                className={`text-[10px] px-2 py-0.5 rounded-lg font-bold transition ${
                  showBathymetry ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {showBathymetry ? 'BẬT' : 'TẮT'}
              </button>
            )}
          </div>

          <div className="p-3 rounded-2xl bg-cyan-950/40 border border-cyan-800/40 text-xs text-slate-300 leading-relaxed">
            <p className="font-semibold text-cyan-200 mb-1">Mô Hình Đáy Sông Âm (Bathymetry):</p>
            Hiển thị 5 trạm thủy đạc trắc ngang then chốt dọc Sông Cái Nha Trang & Sông Dinh Phan Rang với
            độ sâu đáy âm dưới mực nước biển.
          </div>

          {onToggleCoastalBathymetry && (
            <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-xs">
              <span className="flex items-center gap-1.5 text-slate-200 font-semibold">
                <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                Đo Sâu Vịnh & Cửa Biển (GEBCO)
              </span>
              <button
                onClick={onToggleCoastalBathymetry}
                className={`text-[10px] px-2 py-0.5 rounded-lg font-bold transition ${
                  showCoastalBathymetry ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {showCoastalBathymetry ? 'BẬT' : 'TẮT'}
              </button>
            </div>
          )}

          {onOpenCrossSectionModal && (
            <button
              onClick={onOpenCrossSectionModal}
              className="w-full py-2.5 px-3 rounded-2xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-xs font-bold text-white transition flex items-center justify-center gap-2 shadow-lg shadow-rose-950"
            >
              <Maximize2 className="w-4 h-4" />
              Mở Biểu Đồ Trắc Ngang Lòng Sông SVG
            </button>
          )}
        </div>
      )}

      {/* THẺ THÔNG TIN NHÁNH SÔNG (KHI CLICK TRÊN BẢN ĐỒ) */}
      {selectedRiver && (
        <div className="p-3 rounded-2xl bg-cyan-950/70 border border-cyan-500/50 space-y-2.5 animate-in fade-in duration-150">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-bold text-cyan-200">{selectedRiver.name}</div>
              <div className="text-[10px] text-slate-400">
                {selectedRiver.basin_name} • {selectedRiver.province}
              </div>
              <div className="flex items-center gap-1.5 mt-1">
                {selectedRiver.is_anabranch_or_canal ? (
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-950/90 border border-amber-500 text-amber-300">
                    PHÂN LƯU THOÁT LŨ
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-cyan-950/90 border border-cyan-600 text-cyan-300">
                    TRỤC SÔNG TỰ NHIÊN
                  </span>
                )}
                {selectedRiver.points_count && (
                  <span className="px-1.5 py-0.5 rounded-md text-[9px] font-mono bg-slate-900 border border-slate-700 text-slate-300">
                    {selectedRiver.points_count} điểm uốn
                  </span>
                )}
                <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-emerald-950/80 border border-emerald-500/50 text-emerald-300">
                  DEM 30m Thalweg
                </span>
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
              <span className="font-bold text-cyan-400 font-mono">Cấp {selectedRiver.strahler} / 7</span>
            </div>
            <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Chiều dài:</span>
              <span className="font-bold text-emerald-400 font-mono">{selectedRiver.length_km} km</span>
            </div>
            <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Bề rộng lòng sông W:</span>
              <span className="font-bold text-amber-300 font-mono">{selectedRiver.width_m} m</span>
            </div>
            <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Độ sâu dòng chảy D:</span>
              <span className="font-bold text-sky-300 font-mono">{selectedRiver.depth_m} m</span>
            </div>
            <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Cao độ đáy lòng dẫn (DEM):</span>
              <span className="font-bold text-rose-300 font-mono">
                {selectedRiver.bed_elevation_m} m
                {selectedRiver.elevation_drop_m !== undefined && (
                  <span className="text-[9px] text-slate-400 font-normal ml-1">
                    (ΔH {selectedRiver.elevation_drop_m}m)
                  </span>
                )}
              </span>
            </div>
            <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Lưu lượng trung bình Q:</span>
              <span className="font-bold text-cyan-300 font-mono">{selectedRiver.dis_av_cms} m³/s</span>
            </div>
          </div>

          {/* Biểu đồ Mini Trắc Ngang Lòng Dẫn SVG Trực Quan */}
          <div className="p-2 rounded-xl bg-slate-950/90 border border-cyan-900/60 text-[10px] space-y-1">
            <div className="flex items-center justify-between text-slate-400 font-semibold">
              <span>Mặt Cắt Ngang Giả Lập (W={selectedRiver.width_m}m × D={selectedRiver.depth_m}m):</span>
              <span className="text-cyan-300 font-mono">Đáy: {selectedRiver.bed_elevation_m}m</span>
            </div>
            <svg viewBox="0 0 200 42" className="w-full h-10 rounded-lg bg-slate-900/60 overflow-hidden">
              <polygon points="10,6 35,34 165,34 190,6 190,40 10,40" fill="#451a03" opacity="0.6" />
              <polygon points="25,18 35,34 165,34 175,18" fill="#0284c7" opacity="0.75" />
              <line x1="20" y1="18" x2="180" y2="18" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 2" />
              <text x="100" y="28" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="bold">
                Lớp nước {selectedRiver.depth_m}m
              </text>
            </svg>
          </div>

          {onFlyToRiver && (
            <button
              onClick={() => onFlyToRiver(selectedRiver)}
              className="w-full py-1.5 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-bold text-white transition flex items-center justify-center gap-1.5 shadow"
            >
              <Navigation className="w-3.5 h-3.5" />
              Bay 3D Tới Nhánh Sông
            </button>
          )}
        </div>
      )}

      {/* THẺ THÔNG TIN VÙNG NGẬP HEC-RAS (KHI CLICK TRÊN BẢN ĐỒ) */}
      {selectedFloodZone && (
        <div className="p-3 rounded-2xl bg-blue-950/70 border border-blue-500/50 space-y-2 animate-in fade-in duration-150">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-bold text-blue-200">{selectedFloodZone.zone_name}</div>
              <div className="text-[10px] text-slate-400">
                {selectedFloodZone.district} • {selectedFloodZone.province}
              </div>
            </div>
            {onCloseSelectedFloodZone && (
              <button
                onClick={onCloseSelectedFloodZone}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Kịch bản lũ:</span>
              <span className="font-bold text-cyan-300">{selectedFloodZone.scenario}</span>
            </div>
            <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Độ sâu trung bình:</span>
              <span className="font-bold text-rose-300 font-mono">{selectedFloodZone.water_depth_mean_m} m</span>
            </div>
            <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Dân cư ảnh hưởng:</span>
              <span className="font-bold text-amber-300 font-mono">
                {Number(selectedFloodZone.affected_people).toLocaleString()} người
              </span>
            </div>
            <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800">
              <span className="text-[10px] text-slate-400 block">Mức độ sơ tán:</span>
              <span className="font-bold text-rose-400">{selectedFloodZone.evacuation_priority}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
