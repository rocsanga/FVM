/**
 * RiverCorridor3DModal.tsx
 * Phân hệ Mặt Cắt 3D Lòng Sông & Hành Lang Thoát Lũ (Qgis2threejs Derived)
 * Trực quan hóa hình học không gian thật của lòng sông, cao trình đê bao hai bờ,
 * gầm tĩnh không cầu và các mực nước lũ dâng tương ứng theo cấp Báo Động 1-2-3 và Lịch Sử.
 */

import React, { useState, useEffect } from 'react';
import { Waves, AlertTriangle, MapPin } from 'lucide-react';

interface CorridorSection {
  station_km: number;
  location_name: string;
  coords: [number, number];
  riverbed_elev_m: number;
  bank_left_elev_m: number;
  bank_right_elev_m: number;
  bridge_deck_m: number | null;
  water_normal_m: number;
  water_alert1_m: number;
  water_alert2_m: number;
  water_alert3_m: number;
  water_historic_m: number;
  width_top_m: number;
}

interface RiverCorridor {
  id: string;
  name: string;
  length_km: number;
  river: string;
  province: string;
  sections: CorridorSection[];
}

interface RiverCorridor3DModalProps {
  onClose: () => void;
  onFlyToSection?: (coords: [number, number]) => void;
}

export const RiverCorridor3DModal: React.FC<RiverCorridor3DModalProps> = ({
  onClose,
  onFlyToSection,
}) => {
  const [corridors, setCorridors] = useState<RiverCorridor[]>([]);
  const [selectedCorridorId, setSelectedCorridorId] = useState<string>('corridor_cai_nt');
  const [selectedSectionIdx, setSelectedSectionIdx] = useState<number>(0);
  const [activeWaterLevel, setActiveWaterLevel] = useState<'normal' | 'alert1' | 'alert2' | 'alert3' | 'historic'>('alert3');

  useEffect(() => {
    fetch('/data/hydro/river_corridors_3d.json')
      .then((r) => r.json())
      .then((data) => {
        if (data.corridors) {
          setCorridors(data.corridors);
        }
      })
      .catch((err) => console.warn('Lỗi nạp mô hình mặt cắt 3D sông:', err));
  }, []);

  const activeCorridor = corridors.find((c) => c.id === selectedCorridorId) || corridors[0];
  const activeSection = activeCorridor?.sections[selectedSectionIdx] || activeCorridor?.sections[0];

  if (!activeSection) return null;

  // Lấy giá trị nước hiển thị
  const getCurrentWaterM = () => {
    switch (activeWaterLevel) {
      case 'normal':
        return activeSection.water_normal_m;
      case 'alert1':
        return activeSection.water_alert1_m;
      case 'alert2':
        return activeSection.water_alert2_m;
      case 'alert3':
        return activeSection.water_alert3_m;
      case 'historic':
        return activeSection.water_historic_m;
    }
  };

  const currentWaterElev = getCurrentWaterM();
  const maxBank = Math.max(activeSection.bank_left_elev_m, activeSection.bank_right_elev_m);
  const isOvertopping = currentWaterElev > maxBank;
  const clearanceRemaining = activeSection.bridge_deck_m ? activeSection.bridge_deck_m - currentWaterElev : null;

  // Vẽ hình học SVG trắc ngang
  const svgWidth = 640;
  const svgHeight = 240;
  const paddingX = 60;
  const paddingBottom = 40;
  const paddingTop = 40;

  const minElev = Math.min(activeSection.riverbed_elev_m, -5);
  const maxElev = Math.max(
    activeSection.bank_left_elev_m,
    activeSection.bank_right_elev_m,
    activeSection.bridge_deck_m || 0,
    activeSection.water_historic_m + 1.5
  );

  const scaleY = (elev: number) => {
    const range = maxElev - minElev;
    return svgHeight - paddingBottom - ((elev - minElev) / range) * (svgHeight - paddingTop - paddingBottom);
  };

  const leftBankX = paddingX;
  const leftBankY = scaleY(activeSection.bank_left_elev_m);
  const rightBankX = svgWidth - paddingX;
  const rightBankY = scaleY(activeSection.bank_right_elev_m);
  const bedX = svgWidth / 2;
  const bedY = scaleY(activeSection.riverbed_elev_m);
  const waterY = scaleY(currentWaterElev);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-cyan-500/40 rounded-3xl max-w-3xl w-full shadow-2xl p-6 text-slate-100 space-y-4 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-cyan-600/20 border border-cyan-500/40 text-cyan-400">
              <Waves className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>Mặt Cắt 3D Lòng Sông & Hành Lang Thoát Lũ</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800 font-mono">
                  Qgis2threejs
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Hình học mặt cắt ngang thực tế, mực nước ngập lũ và tĩnh không cầu
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white text-sm px-2.5 py-1 rounded-xl bg-slate-800"
          >
            ✕ Đóng
          </button>
        </div>

        {/* Corridor Switcher Buttons */}
        <div className="flex flex-wrap gap-2">
          {corridors.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setSelectedCorridorId(c.id);
                setSelectedSectionIdx(0);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                selectedCorridorId === c.id
                  ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30'
                  : 'bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Stations Along the Corridor */}
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-slate-400">Vị trí trắc dọc dọc theo dòng chảy:</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {activeCorridor.sections.map((sec, idx) => (
              <button
                key={idx}
                onClick={() => setSelectedSectionIdx(idx)}
                className={`p-2 rounded-xl border text-left text-xs transition ${
                  selectedSectionIdx === idx
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 shadow-md'
                    : 'bg-slate-800/60 border-slate-700/60 text-slate-400 hover:border-slate-500'
                }`}
              >
                <div className="font-bold truncate">{sec.location_name}</div>
                <div className="text-[10px] text-slate-400 font-mono">Km {sec.station_km.toFixed(1)} • Rộng {sec.width_top_m}m</div>
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Cross-Section SVG Diagram */}
        <div className="bg-slate-950 rounded-2xl p-4 border border-slate-800 relative">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-mono text-slate-400">
              Mặt cắt ngang: <strong className="text-white">{activeSection.location_name}</strong>
            </span>
            {onFlyToSection && (
              <button
                onClick={() => onFlyToSection(activeSection.coords)}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-cyan-600/20 text-cyan-300 border border-cyan-500/40 flex items-center gap-1 hover:bg-cyan-600/30"
              >
                <MapPin className="w-3 h-3" />
                <span>Bay đến điểm này</span>
              </button>
            )}
          </div>

          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-52">
            {/* Lưới tọa độ cao trình */}
            {[minElev, (minElev + maxElev) / 2, maxElev].map((elev, i) => {
              const y = scaleY(elev);
              return (
                <g key={i}>
                  <line x1={paddingX} y1={y} x2={svgWidth - paddingX} y2={y} stroke="#334155" strokeDasharray="3 3" />
                  <text x={paddingX - 8} y={y + 4} fill="#64748b" fontSize="10" textAnchor="end" fontFamily="monospace">
                    {elev.toFixed(1)}m
                  </text>
                </g>
              );
            })}

            {/* Đáy sông và bờ kè tự nhiên (Đất đai) */}
            <path
              d={`M ${leftBankX} ${leftBankY} Q ${(leftBankX + bedX) / 2} ${bedY + 10} ${bedX} ${bedY} Q ${(bedX + rightBankX) / 2} ${bedY + 10} ${rightBankX} ${rightBankY} L ${rightBankX} ${svgHeight - paddingBottom} L ${leftBankX} ${svgHeight - paddingBottom} Z`}
              fill="#1e293b"
              stroke="#475569"
              strokeWidth="2"
            />

            {/* Nước lũ dâng */}
            <path
              d={`M ${leftBankX + 25} ${waterY} Q ${bedX} ${waterY + 4} ${rightBankX - 25} ${waterY} L ${bedX + 15} ${bedY} L ${bedX - 15} ${bedY} Z`}
              fill={activeWaterLevel === 'historic' ? 'rgba(239, 68, 68, 0.55)' : 'rgba(6, 182, 212, 0.45)'}
              stroke={activeWaterLevel === 'historic' ? '#ef4444' : '#00f2fe'}
              strokeWidth="2"
            />

            {/* Đường mực nước ngang */}
            <line
              x1={leftBankX}
              y1={waterY}
              x2={rightBankX}
              y2={waterY}
              stroke={activeWaterLevel === 'historic' ? '#ef4444' : '#00f2fe'}
              strokeWidth="2"
              strokeDasharray="4 2"
            />
            <text x={bedX} y={waterY - 6} fill={activeWaterLevel === 'historic' ? '#ef4444' : '#00f2fe'} fontSize="11" textAnchor="middle" fontWeight="bold" fontFamily="monospace">
              Mực nước: +{currentWaterElev.toFixed(2)}m
            </text>

            {/* Cầu vượt sông (nếu có) */}
            {activeSection.bridge_deck_m && (
              <g>
                <line
                  x1={leftBankX - 10}
                  y1={scaleY(activeSection.bridge_deck_m)}
                  x2={rightBankX + 10}
                  y2={scaleY(activeSection.bridge_deck_m)}
                  stroke="#f59e0b"
                  strokeWidth="4"
                />
                <text x={svgWidth - paddingX + 15} y={scaleY(activeSection.bridge_deck_m) + 4} fill="#f59e0b" fontSize="10" fontFamily="monospace">
                  Mặt cầu +{activeSection.bridge_deck_m}m
                </text>
              </g>
            )}

            {/* Điểm đáy sông */}
            <circle cx={bedX} cy={bedY} r="4" fill="#38bdf8" />
            <text x={bedX} y={bedY + 16} fill="#94a3b8" fontSize="10" textAnchor="middle" fontFamily="monospace">
              Đáy: {activeSection.riverbed_elev_m.toFixed(1)}m
            </text>

            {/* Bờ trái & Bờ phải */}
            <text x={leftBankX} y={leftBankY - 8} fill="#94a3b8" fontSize="10" textAnchor="start">
              Bờ Tả: +{activeSection.bank_left_elev_m.toFixed(1)}m
            </text>
            <text x={rightBankX} y={rightBankY - 8} fill="#94a3b8" fontSize="10" textAnchor="end">
              Bờ Hữu: +{activeSection.bank_right_elev_m.toFixed(1)}m
            </text>
          </svg>
        </div>

        {/* Water Level Selector Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800">
          <span className="text-xs text-slate-400 font-semibold">Chọn kịch bản mực nước dâng:</span>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'normal', label: 'Bình thường', color: 'bg-cyan-600/30 text-cyan-300' },
              { id: 'alert1', label: 'Báo động 1', color: 'bg-yellow-600/30 text-yellow-300' },
              { id: 'alert2', label: 'Báo động 2', color: 'bg-orange-600/30 text-orange-300' },
              { id: 'alert3', label: 'Báo động 3', color: 'bg-red-600/30 text-red-300' },
              { id: 'historic', label: 'Lũ Lịch Sử', color: 'bg-rose-700/40 text-rose-200 border-rose-500 font-bold' },
            ].map((w) => (
              <button
                key={w.id}
                onClick={() => setActiveWaterLevel(w.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition border ${
                  activeWaterLevel === w.id
                    ? `${w.color} border-current shadow-md`
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>

        {/* Alerts & Analysis Footer */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className={`p-3 rounded-2xl border text-xs flex items-center gap-3 ${
            isOvertopping
              ? 'bg-red-950/60 border-red-700 text-red-200'
              : 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
          }`}>
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <div>
              <div className="font-bold">Trạng thái tràn bờ đê:</div>
              <span>{isOvertopping ? '🚨 CẢNH BÁO: Mực nước vượt cao trình đê bao, ngập sâu hạ du!' : '✓ Mực nước an toàn dưới cao trình đê bờ sông.'}</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-800/80 border border-slate-700 text-xs flex items-center justify-between">
            <div>
              <span className="text-slate-400 block text-[11px]">Tĩnh không gầm cầu còn lại:</span>
              <span className="text-base font-bold font-mono text-cyan-300">
                {clearanceRemaining !== null
                  ? clearanceRemaining > 0
                    ? `${clearanceRemaining.toFixed(2)} m`
                    : '🚨 ĐÃ NGẬP CHẠM DẦM CẦU'
                  : 'Không có cầu tại vị trí này'}
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-400 block text-[11px]">Bề rộng mặt nước:</span>
              <span className="text-sm font-bold font-mono text-white">{activeSection.width_top_m} m</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
