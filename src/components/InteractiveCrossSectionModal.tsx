import React, { useState, useMemo } from 'react';
import {
  X,
  TrendingDown,
  Navigation,
  Download,
  Layers,
  Waves,
  Mountain,
  AlertTriangle
} from 'lucide-react';
import { ElevationService } from '../data/repositories/DemRepository';
import { ModalDialog } from './ui/ModalDialog';

interface CrossSectionPreset {
  id: string;
  name: string;
  description: string;
  startCoords: [number, number]; // [lon, lat]
  endCoords: [number, number];
  baseFloodElev: number; // Mực nước lũ cơ sở (m)
  centerCoords: [number, number];
}

const PRESET_SECTIONS: CrossSectionPreset[] = [
  {
    id: 'song_cai_nt',
    name: 'Trục thoát lũ Sông Cái Nha Trang',
    description: 'Từ thượng lưu Khánh Vĩnh qua Diên Khánh ra Cửa Bé Nha Trang (42 km)',
    startCoords: [108.8800, 12.2850],
    endCoords: [109.1980, 12.2420],
    baseFloodElev: 18.5,
    centerCoords: [109.0400, 12.2600]
  },
  {
    id: 'daban_ninhhoa',
    name: 'Lưu vực Hồ Đá Bàn → Phường Ninh Hòa',
    description: 'Vùng hạ du điều tiết xả lũ hồ Đá Bàn (Bắc Ninh Hòa) ra Phường Ninh Hòa và đầm Nha Phu (18 km)',
    startCoords: [109.1006, 12.6517],
    endCoords: [109.1800, 12.4900],
    baseFloodElev: 12.0,
    centerCoords: [109.1200, 12.5350]
  },
  {
    id: 'song_dinh_pr',
    name: 'Trục Sông Dinh (Khu vực Phan Rang)',
    description: 'Từ hồ Sông Sắt (Xã Bác Ái Đông) qua Đập Đô Vinh ra Vịnh Phan Rang (36 km)',
    startCoords: [108.8200, 11.7500],
    endCoords: [109.0250, 11.5500],
    baseFloodElev: 22.0,
    centerCoords: [108.9200, 11.6500]
  },
  {
    id: 'vinh_nhatrang_bathymetry',
    name: 'Mặt cắt ven biển Hòn Rùa - Vịnh Nha Trang',
    description: 'Từ chân đèo Lương Sơn qua dải san hô Hòn Rùa (12 km)',
    startCoords: [109.1850, 12.3300],
    endCoords: [109.2550, 12.2900],
    baseFloodElev: 3.5,
    centerCoords: [109.2200, 12.3100]
  }
];

interface InteractiveCrossSectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFlyToSection: (coords: [number, number]) => void;
}

export const InteractiveCrossSectionModal: React.FC<InteractiveCrossSectionModalProps> = ({
  isOpen,
  onClose,
  onFlyToSection
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>('song_cai_nt');
  const [floodReturnPeriod, setFloodReturnPeriod] = useState<'RP10' | 'RP50' | 'RP100'>('RP50');
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const selectedPreset = useMemo(
    () => PRESET_SECTIONS.find((p) => p.id === selectedPresetId) || PRESET_SECTIONS[0],
    [selectedPresetId]
  );

  // Trích xuất profile cao độ từ ElevationService
  const profilePoints = useMemo(() => {
    const elevService = ElevationService.getInstance();
    return elevService.getElevationProfile(selectedPreset.startCoords, selectedPreset.endCoords, 65);
  }, [selectedPreset]);

  // Tính mực nước dâng theo chu kỳ lặp lũ
  const floodLevelDelta = useMemo(() => {
    switch (floodReturnPeriod) {
      case 'RP10': return 1.8;
      case 'RP50': return 3.4;
      case 'RP100': return 5.2;
    }
  }, [floodReturnPeriod]);

  const targetWaterElevation = selectedPreset.baseFloodElev + floodLevelDelta;

  // Thống kê Min/Max để scale đồ thị SVG
  const { minElev, maxElev, totalDist } = useMemo(() => {
    if (profilePoints.length === 0) return { minElev: 0, maxElev: 100, totalDist: 10 };
    let min = Infinity;
    let max = -Infinity;
    profilePoints.forEach((p) => {
      if (p.elevation < min) min = p.elevation;
      if (p.elevation > max) max = p.elevation;
    });
    // Đảm bảo đường mực nước lũ nằm trong biểu đồ
    max = Math.max(max, targetWaterElevation + 5);
    min = Math.min(min, 0);
    return {
      minElev: Math.floor(min),
      maxElev: Math.ceil(max) + 5,
      totalDist: profilePoints[profilePoints.length - 1].distanceKm
    };
  }, [profilePoints, targetWaterElevation]);

  // Tạo đường SVG Path
  const svgWidth = 720;
  const svgHeight = 260;
  const padding = { top: 25, right: 30, bottom: 40, left: 55 };
  const graphWidth = svgWidth - padding.left - padding.right;
  const graphHeight = svgHeight - padding.top - padding.bottom;

  const pointsSvgCoords = useMemo(() => {
    return profilePoints.map((p) => {
      const x = padding.left + (p.distanceKm / (totalDist || 1)) * graphWidth;
      const y = padding.top + (1 - (p.elevation - minElev) / (maxElev - minElev || 1)) * graphHeight;
      return { x, y, ...p };
    });
  }, [profilePoints, minElev, maxElev, totalDist, graphWidth, graphHeight, padding.left, padding.top]);

  const terrainPathD = useMemo(() => {
    if (pointsSvgCoords.length === 0) return '';
    const d = pointsSvgCoords.reduce((acc, pt, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)},${pt.y.toFixed(1)}`, '');
    // Đóng vùng dưới đáy đồ thị để tô gradient
    const bottomY = padding.top + graphHeight;
    const firstX = pointsSvgCoords[0].x;
    const lastX = pointsSvgCoords[pointsSvgCoords.length - 1].x;
    return `${d} L ${lastX},${bottomY} L ${firstX},${bottomY} Z`;
  }, [pointsSvgCoords, graphHeight, padding.top]);

  const waterY = useMemo(() => {
    const clampedElev = Math.max(minElev, Math.min(maxElev, targetWaterElevation));
    return padding.top + (1 - (clampedElev - minElev) / (maxElev - minElev || 1)) * graphHeight;
  }, [targetWaterElevation, minElev, maxElev, graphHeight, padding.top]);

  const handleExportCSV = () => {
    const header = 'KhoangCach_km,CaoDo_m,KinhDo,ViDo\n';
    const rows = profilePoints.map((p) => `${p.distanceKm},${p.elevation},${p.lon},${p.lat}`).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `MatCat_${selectedPreset.id}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!isOpen) return null;

  const hoveredPoint = hoverIndex !== null && pointsSvgCoords[hoverIndex] ? pointsSvgCoords[hoverIndex] : null;

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="cross-section-modal-title"
      className="glass-panel w-full max-w-4xl rounded-3xl border-cyan-500/30 bg-slate-950/97 p-3.5 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 text-white max-h-[92dvh] overflow-y-auto custom-scrollbar"
    >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-cyan-950 border border-cyan-700/60 text-cyan-400" aria-hidden="true">
              <TrendingDown className="w-5 h-5" />
            </div>
            <div>
              <h2 id="cross-section-modal-title" className="text-sm sm:text-base font-bold text-slate-100 flex flex-wrap items-center gap-2">
                <span>Mặt Cắt Địa Hình 3D &amp; Mô Phỏng Ngập Lụt Đột Phá</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 font-mono border border-cyan-700 whitespace-nowrap shrink-0">
                  Trắc Diện 3D
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Phân tích cao độ theo trắc diện dọc sông Cái, hồ chứa và đánh giá ngấn nước lũ dâng
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại mặt cắt địa hình 3D"
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Tuyến mẫu & Tần suất lũ */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              Chọn Trục Tuyến Khảo Sát Thủy Lực:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PRESET_SECTIONS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setSelectedPresetId(p.id);
                    setHoverIndex(null);
                  }}
                  className={`text-left p-2.5 rounded-xl border transition ${
                    selectedPresetId === p.id
                      ? 'bg-cyan-950/80 border-cyan-400 text-white shadow-lg shadow-cyan-950/50'
                      : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold text-cyan-200">{p.name}</div>
                  <div className="text-[10px] text-slate-400 line-clamp-1">{p.description}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Waves className="w-3.5 h-3.5 text-blue-400" />
              Kịch Bản Mực Nước Lũ (RP):
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['RP10', 'RP50', 'RP100'] as const).map((rp) => (
                <button
                  key={rp}
                  onClick={() => setFloodReturnPeriod(rp)}
                  className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition border ${
                    floodReturnPeriod === rp
                      ? 'bg-blue-600/90 text-white border-blue-400 shadow-md'
                      : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div>{rp}</div>
                  <div className="text-[9px] font-normal text-blue-200">
                    {rp === 'RP10' ? '+1.8m' : rp === 'RP50' ? '+3.4m' : '+5.2m'}
                  </div>
                </button>
              ))}
            </div>
            <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-[11px] text-slate-400">
              Cao trình nước lũ: <span className="font-mono text-cyan-300 font-bold">{targetWaterElevation.toFixed(1)} m</span>
            </div>
          </div>
        </div>

        {/* Đồ thị SVG Trắc diện cao độ */}
        <div className="relative rounded-2xl bg-slate-900/90 border border-slate-800 p-3 overflow-hidden">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1 px-2">
            <span className="flex items-center gap-1">
              <Mountain className="w-3.5 h-3.5 text-emerald-400" />
              Trục Cao Độ Địa Hình (DEM 30m Bilinear)
            </span>
            <span className="font-mono text-[11px]">Cự ly: {totalDist.toFixed(1)} km</span>
          </div>

          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-48 sm:h-64 overflow-hidden"
            onMouseLeave={() => setHoverIndex(null)}
          >
            <defs>
              <linearGradient id="terrainGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.45" />
                <stop offset="60%" stopColor="#0284c7" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#0f172a" stopOpacity="0.8" />
              </linearGradient>
            </defs>

            {/* Trục hoành & Trục tung */}
            <line x1={padding.left} y1={padding.top} x2={padding.left} y2={padding.top + graphHeight} stroke="#334155" strokeWidth="1" />
            <line x1={padding.left} y1={padding.top + graphHeight} x2={padding.left + graphWidth} y2={padding.top + graphHeight} stroke="#334155" strokeWidth="1" />

            {/* Mức chia cao độ (Y-Axis ticks) */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const elevVal = minElev + ratio * (maxElev - minElev);
              const y = padding.top + (1 - ratio) * graphHeight;
              return (
                <g key={ratio}>
                  <line x1={padding.left - 5} y1={y} x2={padding.left + graphWidth} y2={y} stroke="#1e293b" strokeDasharray="3 3" />
                  <text x={padding.left - 8} y={y + 3} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                    {Math.round(elevVal)}m
                  </text>
                </g>
              );
            })}

            {/* Mức chia khoảng cách (X-Axis ticks) */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const distVal = ratio * totalDist;
              const x = padding.left + ratio * graphWidth;
              return (
                <g key={ratio}>
                  <line x1={x} y1={padding.top + graphHeight} x2={x} y2={padding.top + graphHeight + 5} stroke="#334155" />
                  <text x={x} y={padding.top + graphHeight + 16} textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                    {distVal.toFixed(0)} km
                  </text>
                </g>
              );
            })}

            {/* Vùng địa hình */}
            <path d={terrainPathD} fill="url(#terrainGrad)" stroke="#10b981" strokeWidth="2.5" />

            {/* Đường mực nước lũ */}
            <line
              x1={padding.left}
              y1={waterY}
              x2={padding.left + graphWidth}
              y2={waterY}
              stroke="#38bdf8"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
            <text x={padding.left + graphWidth - 5} y={waterY - 5} textAnchor="end" fill="#38bdf8" fontSize="10" fontWeight="bold">
              Mực nước {floodReturnPeriod}: {targetWaterElevation.toFixed(1)}m
            </text>

            {/* Các điểm tương tác khi hover */}
            {pointsSvgCoords.map((p, idx) => (
              <circle
                key={idx}
                cx={p.x}
                cy={p.y}
                r={hoverIndex === idx ? 5 : 2.5}
                fill={hoverIndex === idx ? '#38bdf8' : '#10b981'}
                stroke="#ffffff"
                strokeWidth={hoverIndex === idx ? 2 : 0.5}
                className="cursor-pointer transition-all"
                onMouseEnter={() => setHoverIndex(idx)}
              />
            ))}

            {/* Đường gióng trục hover */}
            {hoveredPoint && (
              <g>
                <line
                  x1={hoveredPoint.x}
                  y1={padding.top}
                  x2={hoveredPoint.x}
                  y2={padding.top + graphHeight}
                  stroke="#38bdf8"
                  strokeWidth="1.5"
                  strokeDasharray="2 2"
                />
              </g>
            )}
          </svg>

          {/* Hover Tooltip Box */}
          {hoveredPoint && (
            <div
              className="absolute pointer-events-none glass-panel px-3 py-2 rounded-xl border-cyan-500/40 bg-slate-950/90 shadow-xl text-xs space-y-0.5"
              style={{
                left: Math.min(hoveredPoint.x + 10, svgWidth - 160),
                top: Math.max(hoveredPoint.y - 45, 10)
              }}
            >
              <div className="font-bold text-cyan-300">Cự ly: {hoveredPoint.distanceKm} km</div>
              <div className="text-slate-300">
                Cao độ địa hình: <span className="font-mono text-emerald-400 font-semibold">{hoveredPoint.elevation} m</span>
              </div>
              {hoveredPoint.elevation <= targetWaterElevation ? (
                <div className="text-amber-400 font-semibold flex items-center gap-1 text-[11px]">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  Ngập sâu: {(targetWaterElevation - hoveredPoint.elevation).toFixed(1)} m
                </div>
              ) : (
                <div className="text-slate-400 text-[10px]">
                  Cao hơn mực lũ: +{(hoveredPoint.elevation - targetWaterElevation).toFixed(1)} m
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="text-xs text-slate-400">
            {selectedPreset.name} • {profilePoints.length} điểm lấy mẫu cao độ
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCSV}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              Xuất File CSV
            </button>

            <button
              type="button"
              onClick={() => {
                onFlyToSection(selectedPreset.centerCoords);
                onClose();
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-xs font-bold text-white transition flex items-center gap-1.5 shadow-lg shadow-cyan-900/40"
            >
              <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
              Bay 3D Tới Tuyến Này
            </button>
          </div>
        </div>
    </ModalDialog>
  );
};

