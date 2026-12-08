/**
 * RiverCrossSectionModal.tsx
 * Kế Hoạch Thủy Văn Mới Giai Đoạn 5 & 6 (KE_HOACH_THUY_VAN_MOI.md):
 * - Layer 5: Lòng dẫn & Đáy sông âm (River Bathymetry 3D)
 * - Biểu đồ SVG tương tác trực quan trắc ngang lòng sông tại các vị trí trọng điểm
 * - Tích hợp cao trình đáy sông âm, mực nước kiệt, báo động 1, 2, 3 và kịch bản lũ HEC-RAS RP10, RP50, RP100
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  Activity,
  Layers,
  Compass,
  ArrowDownCircle,
  ShieldAlert,
  Info
} from 'lucide-react';

export interface BathymetryStation {
  id: string;
  name: string;
  river_name: string;
  location: string;
  coords: [number, number];
  station_code: string;
  river_width_m: number;
  bank_left_ele_m: number;
  bank_right_ele_m: number;
  bed_min_ele_m: number;
  bridge_clearance_m: number;
  points: [number, number][]; // [distance_m, elevation_m]
  water_levels: {
    base_flow_dry_m: number;
    alarm_1_m: number;
    alarm_2_m: number;
    alarm_3_m: number;
    rp10_peak_m: number;
    rp50_peak_m: number;
    rp100_peak_m: number;
  };
  hydraulic_params: {
    max_velocity_ms: number;
    peak_discharge_m3s: number;
    manning_n: number;
  };
}

interface RiverCrossSectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedStationId?: string | null;
  onSelectStation?: (station: BathymetryStation) => void;
}

export const RiverCrossSectionModal: React.FC<RiverCrossSectionModalProps> = ({
  isOpen,
  onClose,
  selectedStationId,
  onSelectStation,
}) => {
  const [stations, setStations] = useState<BathymetryStation[]>([]);
  const [activeStationId, setActiveStationId] = useState<string>('cs_vinh_phuong');
  const [activeScenario, setActiveScenario] = useState<'base' | 'alarm3' | 'rp10' | 'rp50' | 'rp100'>('rp50');

  useEffect(() => {
    fetch('/data/hydro/khanhhoa_ninhthuan_river_bathymetry.json')
      .then((res) => res.json())
      .then((data) => {
        if (data && data.stations && data.stations.length > 0) {
          setStations(data.stations);
          if (selectedStationId && data.stations.some((s: BathymetryStation) => s.id === selectedStationId)) {
            setActiveStationId(selectedStationId);
          } else {
            setActiveStationId(data.stations[0].id);
          }
        }
      })
      .catch((err) => console.error('Lỗi tải bathymetry stations:', err));
  }, [selectedStationId]);

  if (!isOpen) return null;

  const currentStation = stations.find((s) => s.id === activeStationId) || stations[0];

  // Nếu chưa tải xong dữ liệu
  if (!currentStation) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md">
        <div className="p-6 rounded-2xl bg-slate-900 border border-cyan-800 text-white flex items-center gap-3">
          <Activity className="w-5 h-5 text-cyan-400 animate-spin" />
          <span>Đang tải mô hình hình học trắc ngang đáy sông...</span>
        </div>
      </div>
    );
  }

  // Chuẩn bị tính toán tọa độ SVG cho biểu đồ mặt cắt
  const pts = currentStation.points;
  const widthM = currentStation.river_width_m;
  const minEle = Math.min(...pts.map((p) => p[1]), currentStation.bed_min_ele_m) - 2;
  const maxEle = Math.max(
    ...pts.map((p) => p[1]),
    currentStation.bridge_clearance_m,
    currentStation.water_levels.rp100_peak_m
  ) + 2;

  const svgWidth = 640;
  const svgHeight = 280;
  const padX = 55;
  const padY = 35;

  const scaleX = (x: number) => padX + (x / widthM) * (svgWidth - 2 * padX);
  const scaleY = (y: number) => svgHeight - padY - ((y - minEle) / (maxEle - minEle)) * (svgHeight - 2 * padY);

  // Đường đa giác mặt đất / đáy sông
  const bedPath = pts.reduce((acc, p, idx) => {
    return `${acc} ${idx === 0 ? 'M' : 'L'} ${scaleX(p[0])} ${scaleY(p[1])}`;
  }, '');

  // Vùng khép kín nền đất đáy sông
  const bedAreaPath = `${bedPath} L ${scaleX(pts[pts.length - 1][0])} ${svgHeight - padY} L ${scaleX(pts[0][0])} ${svgHeight - padY} Z`;

  // Mực nước hiện hành theo kịch bản chọn
  let currentWaterLevel = currentStation.water_levels.rp50_peak_m;
  let levelLabel = 'Đỉnh Lũ Chu Kỳ 50 Năm (RP50)';
  let waterColor = '#0284c7';

  if (activeScenario === 'base') {
    currentWaterLevel = currentStation.water_levels.base_flow_dry_m;
    levelLabel = 'Mực Nước Mùa Kiệt (Base Flow)';
    waterColor = '#06b6d4';
  } else if (activeScenario === 'alarm3') {
    currentWaterLevel = currentStation.water_levels.alarm_3_m;
    levelLabel = 'Báo Động Cấp 3 (Khẩn Cấp)';
    waterColor = '#f59e0b';
  } else if (activeScenario === 'rp10') {
    currentWaterLevel = currentStation.water_levels.rp10_peak_m;
    levelLabel = 'Lũ Chu Kỳ 10 Năm (RP10)';
    waterColor = '#38bdf8';
  } else if (activeScenario === 'rp50') {
    currentWaterLevel = currentStation.water_levels.rp50_peak_m;
    levelLabel = 'Lũ Chu Kỳ 50 Năm (RP50)';
    waterColor = '#0284c7';
  } else if (activeScenario === 'rp100') {
    currentWaterLevel = currentStation.water_levels.rp100_peak_m;
    levelLabel = 'Lũ Lịch Sử 100 Năm (RP100)';
    waterColor = '#1e3a8a';
  }

  const waterY = scaleY(currentWaterLevel);
  const bridgeY = scaleY(currentStation.bridge_clearance_m);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 md:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="w-full max-w-4xl bg-slate-950/95 border border-cyan-500/40 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] text-white"
        style={{ backdropFilter: 'blur(24px)' }}
      >
        {/* Modal Header */}
        <div className="flex items-start sm:items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-4 border-b border-cyan-900/50 bg-gradient-to-r from-slate-900 via-cyan-950/40 to-slate-900">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-cyan-900/40 border border-cyan-500/50 text-cyan-400">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-wide">
                  Mặt Cắt Ngang Hình Học Lòng Sông & Đáy Sông Âm (Bathymetry 3D)
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-950 text-cyan-300 border border-cyan-700">
                  Layer 5 • HEC-RAS
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Lưu vực Sông Cái Nha Trang & Sông Dinh Phan Rang • Khảo sát thủy văn thực tế
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-2xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Station Selector Bar */}
        <div className="flex items-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 bg-slate-900/70 border-b border-slate-800 overflow-x-auto no-scrollbar">
          <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider shrink-0 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-cyan-400" /> Vị Trí Trắc Diện:
          </span>
          {stations.map((st) => (
            <button
              key={st.id}
              onClick={() => {
                setActiveStationId(st.id);
                if (onSelectStation) onSelectStation(st);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition whitespace-nowrap shrink-0 border ${
                activeStationId === st.id
                  ? 'bg-cyan-600 text-white border-cyan-400 shadow-md shadow-cyan-900/40'
                  : 'bg-slate-800/70 text-slate-300 border-slate-700/60 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {st.name.replace('Mặt cắt ', '')}
            </button>
          ))}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-5 sm:space-y-6">
          {/* Top Info Banner */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-cyan-900/40">
              <div className="text-[10px] text-slate-400 uppercase tracking-wide">Trục Sông / Vị Trí</div>
              <div className="text-sm font-bold text-cyan-200 mt-0.5 truncate">{currentStation.river_name}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">{currentStation.location}</div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-cyan-900/40">
              <div className="text-[10px] text-slate-400 uppercase tracking-wide">Bề Rộng / Đáy Thấp Nhất</div>
              <div className="text-sm font-bold text-amber-300 mt-0.5">
                {currentStation.river_width_m} m
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                Đáy âm: <span className="font-semibold text-rose-300">{currentStation.bed_min_ele_m} m AMSL</span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-cyan-900/40">
              <div className="text-[10px] text-slate-400 uppercase tracking-wide">Thủy Lực HEC-RAS 2D</div>
              <div className="text-sm font-bold text-emerald-300 mt-0.5">
                {currentStation.hydraulic_params.peak_discharge_m3s.toLocaleString()} m³/s
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Vmax = {currentStation.hydraulic_params.max_velocity_ms} m/s • n = {currentStation.hydraulic_params.manning_n}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-cyan-900/40">
              <div className="text-[10px] text-slate-400 uppercase tracking-wide">Tĩnh Không Cầu Vượt</div>
              <div className="text-sm font-bold text-indigo-300 mt-0.5">
                +{currentStation.bridge_clearance_m} m AMSL
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Bờ tả: +{currentStation.bank_left_ele_m}m | Bờ hữu: +{currentStation.bank_right_ele_m}m
              </div>
            </div>
          </div>

          {/* Interactive Scenario Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-slate-900/60 border border-slate-800">
            <span className="text-xs text-slate-300 font-semibold flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              Mô phỏng Mực Nước:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setActiveScenario('base')}
                className={`px-3 py-1 rounded-xl text-xs font-medium transition ${
                  activeScenario === 'base'
                    ? 'bg-cyan-500 text-slate-950 font-bold shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Mùa Kiệt ({currentStation.water_levels.base_flow_dry_m}m)
              </button>
              <button
                onClick={() => setActiveScenario('alarm3')}
                className={`px-3 py-1 rounded-xl text-xs font-medium transition ${
                  activeScenario === 'alarm3'
                    ? 'bg-amber-500 text-slate-950 font-bold shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Báo Động 3 ({currentStation.water_levels.alarm_3_m}m)
              </button>
              <button
                onClick={() => setActiveScenario('rp10')}
                className={`px-3 py-1 rounded-xl text-xs font-medium transition ${
                  activeScenario === 'rp10'
                    ? 'bg-sky-400 text-slate-950 font-bold shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Lũ RP10 ({currentStation.water_levels.rp10_peak_m}m)
              </button>
              <button
                onClick={() => setActiveScenario('rp50')}
                className={`px-3 py-1 rounded-xl text-xs font-medium transition ${
                  activeScenario === 'rp50'
                    ? 'bg-blue-600 text-white font-bold shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Lũ RP50 ({currentStation.water_levels.rp50_peak_m}m)
              </button>
              <button
                onClick={() => setActiveScenario('rp100')}
                className={`px-3 py-1 rounded-xl text-xs font-medium transition ${
                  activeScenario === 'rp100'
                    ? 'bg-indigo-700 text-white font-bold shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Lũ RP100 ({currentStation.water_levels.rp100_peak_m}m)
              </button>
            </div>
          </div>

          {/* SVG Cross-section Canvas */}
          <div className="p-4 rounded-3xl bg-slate-900 border border-cyan-900/50 relative overflow-hidden shadow-inner">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="font-semibold text-cyan-300 flex items-center gap-1.5">
                <ArrowDownCircle className="w-3.5 h-3.5 text-cyan-400" />
                Đồ thị Trắc Ngang Hình Học (Hệ cao độ Quốc gia Hải thức Hà Tiên / AMSL)
              </span>
              <span className="font-mono text-cyan-400">
                Hiện tại: <strong className="text-white">{levelLabel}</strong> ({currentWaterLevel}m)
              </span>
            </div>

            <div className="w-full flex justify-center overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full max-w-3xl h-auto select-none font-sans"
              >
                {/* Lưới tọa độ ngang */}
                {[minEle, (minEle + maxEle) / 2, maxEle].map((val, idx) => (
                  <g key={idx}>
                    <line
                      x1={padX}
                      y1={scaleY(val)}
                      x2={svgWidth - padX}
                      y2={scaleY(val)}
                      stroke="#1e293b"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    <text
                      x={padX - 8}
                      y={scaleY(val) + 4}
                      fill="#64748b"
                      fontSize="10"
                      textAnchor="end"
                      fontFamily="monospace"
                    >
                      {val.toFixed(1)}m
                    </text>
                  </g>
                ))}

                {/* Nền đất đáy sông (Bed fill) */}
                <path d={bedAreaPath} fill="#1e293b" opacity="0.85" />
                <path d={bedPath} fill="none" stroke="#94a3b8" strokeWidth="2.5" />

                {/* Mặt cắt nước mô phỏng */}
                <rect
                  x={scaleX(0)}
                  y={waterY}
                  width={scaleX(widthM) - scaleX(0)}
                  height={Math.max(0, svgHeight - padY - waterY)}
                  fill={waterColor}
                  opacity="0.55"
                />
                <line
                  x1={scaleX(0)}
                  y1={waterY}
                  x2={scaleX(widthM)}
                  y2={waterY}
                  stroke={waterColor}
                  strokeWidth="2.5"
                  strokeDasharray="6 3"
                />

                {/* Đường dầm cầu / Tĩnh không */}
                <line
                  x1={scaleX(0)}
                  y1={bridgeY}
                  x2={scaleX(widthM)}
                  y2={bridgeY}
                  stroke="#f43f5e"
                  strokeWidth="2"
                  strokeDasharray="3 3"
                />
                <text
                  x={scaleX(widthM / 2)}
                  y={bridgeY - 6}
                  fill="#fda4af"
                  fontSize="10"
                  textAnchor="middle"
                  fontWeight="bold"
                >
                  Tĩnh không sàn cầu (+{currentStation.bridge_clearance_m}m)
                </text>

                {/* Điểm đáy sâu nhất */}
                <circle
                  cx={scaleX(pts.find((p) => p[1] === currentStation.bed_min_ele_m)?.[0] || widthM / 2)}
                  cy={scaleY(currentStation.bed_min_ele_m)}
                  r="4"
                  fill="#f43f5e"
                />
                <text
                  x={scaleX(pts.find((p) => p[1] === currentStation.bed_min_ele_m)?.[0] || widthM / 2)}
                  y={scaleY(currentStation.bed_min_ele_m) + 14}
                  fill="#fca5a5"
                  fontSize="9.5"
                  textAnchor="middle"
                  fontFamily="monospace"
                >
                  Đáy sâu: {currentStation.bed_min_ele_m}m
                </text>

                {/* Chú thích Bờ tả & Bờ hữu */}
                <text x={scaleX(0) + 5} y={padY - 8} fill="#38bdf8" fontSize="10" fontWeight="bold">
                  BỜ TẢ (+{currentStation.bank_left_ele_m}m)
                </text>
                <text x={scaleX(widthM) - 5} y={padY - 8} fill="#38bdf8" fontSize="10" fontWeight="bold" textAnchor="end">
                  BỜ HỮU (+{currentStation.bank_right_ele_m}m)
                </text>
              </svg>
            </div>
          </div>

          {/* Bottom Alert Analysis */}
          <div className="p-4 rounded-2xl bg-cyan-950/40 border border-cyan-800/40 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-300 leading-relaxed">
              <span className="font-bold text-cyan-300">Đánh giá thoát lũ thủy lực HEC-RAS 2D:</span>{' '}
              {currentWaterLevel >= currentStation.bridge_clearance_m ? (
                <span className="text-rose-400 font-semibold">
                  Cảnh báo: Mực nước đỉnh lũ đã vượt qua sàn cầu (+{currentStation.bridge_clearance_m}m), nước ngập
                  tràn đê hai bờ và gây cô lập hoàn toàn hạ du!
                </span>
              ) : currentWaterLevel >= currentStation.water_levels.alarm_3_m ? (
                <span className="text-amber-300 font-semibold">
                  Mực nước chạm ngưỡng Báo động 3. Lưu tốc dòng chảy đạt {currentStation.hydraulic_params.max_velocity_ms} m/s,
                  bắt đầu ngập tràn các vùng trũng thấp ven sông.
                </span>
              ) : (
                <span className="text-emerald-300 font-semibold">
                  Lòng dẫn sông thoát lũ dưới ngưỡng tràn kịch bản, tĩnh không thông thuyền còn lại đạt{' '}
                  {(currentStation.bridge_clearance_m - currentWaterLevel).toFixed(1)} m.
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 bg-slate-900 border-t border-slate-800 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-cyan-400" />
            <span>Dữ liệu đo đạc thủy đạc kết hợp mô phỏng thủy lực HEC-RAS 2D Unsteady Flow</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-medium transition"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
