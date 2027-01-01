/**
 * src/components/urban-flood/HouseFloodInspectorCard.tsx
 * Thẻ kiểm tra ngập từng căn nhà cho người dân:
 * - Đồ họa mặt cắt tầng nhà SVG trực quan (hiển thị đúng số tầng, phần tôn nền, bóng người 1.65m & mực nước dâng)
 * - Bộ hiệu chỉnh nhanh: "Nền nhà cao hơn mặt đường (cm)" & "Nhà tôi mấy tầng"
 * - 3 điểm sơ tán kiên cố gần nhất kèm nút bay camera tới điểm sơ tán
 * - Thông báo an toàn SimulationSafetyDisclaimer
 */

import React from 'react';
import {
  Building2,
  MapPin,
  Minus,
  Phone,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  BUILDING_CATEGORY_LABELS_VI,
  FLOOD_SEVERITY_META,
  type EvacuationShelterOption,
  type HouseFloodEvaluation,
  type HouseUserAdjustment,
  type UrbanBuildingProperties,
} from '../../types/urbanFlood.types';
import { formatDistanceVi } from '../../services/urbanBuildingFloodService';
import { SimulationSafetyDisclaimer } from '../SimulationSafetyDisclaimer';

interface HouseFloodInspectorCardProps {
  building: UrbanBuildingProperties;
  evaluation: HouseFloodEvaluation;
  adjustment: HouseUserAdjustment;
  onChangeAdjustment: (next: HouseUserAdjustment) => void;
  onResetAdjustment: () => void;
  nearestShelters: EvacuationShelterOption[];
  onFlyToShelter?: (shelter: EvacuationShelterOption) => void;
  onClose: () => void;
}

const HouseCrossSectionSvg: React.FC<{
  levels: number;
  floorRaiseCm: number;
  depthOutsideM: number;
  depthInsideHouseM: number;
  severity: HouseFloodEvaluation['severity'];
}> = ({ levels, floorRaiseCm, depthOutsideM, depthInsideHouseM, severity }) => {
  const visibleLevels = Math.min(Math.max(1, levels), 5);
  const floorHeightM = 3.3;
  const plinthM = Math.max(0, floorRaiseCm / 100);
  const maxVisualM = Math.max(visibleLevels * floorHeightM + plinthM + 1.8, depthOutsideM + 1.2, 5.2);

  const svgW = 260;
  const svgH = 148;
  const groundY = 132;
  const topPad = 14;
  const usableH = groundY - topPad;
  const pxPerM = usableH / maxVisualM;

  const houseX = 76;
  const houseW = 108;
  const plinthH = Math.min(24, plinthM * pxPerM);
  const floorPx = floorHeightM * pxPerM;
  const houseBodyH = visibleLevels * floorPx;
  const houseFloorBaseY = groundY - plinthH;
  const houseTopY = houseFloorBaseY - houseBodyH;

  const waterClampedM = Math.min(maxVisualM - 0.3, Math.max(0, depthOutsideM));
  const waterY = groundY - waterClampedM * pxPerM;
  const personH = 1.65 * pxPerM;
  const personBaseY = houseFloorBaseY;

  const waterFill =
    severity === 'roof_critical'
      ? '#a855f7'
      : severity === 'deep_first_floor'
        ? '#ef4444'
        : severity === 'ground_floor'
          ? '#f97316'
          : '#0ea5e9';

  return (
    <div className="rounded-xl bg-slate-900/95 border border-slate-800 p-2">
      <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1 px-1">
        <span className="font-semibold text-slate-300">Mặt cắt trực quan mực nước theo tầng nhà</span>
        <span className="font-mono text-sky-300">
          Trong nhà: {depthInsideHouseM > 0.05 ? `${depthInsideHouseM.toFixed(2)} m` : 'Khô ráo'}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-36 rounded-lg bg-slate-950/90"
        role="img"
        aria-label={`Mặt cắt nhà ${levels} tầng, nước ngoài đường sâu ${depthOutsideM.toFixed(2)} mét, trong nhà sâu ${depthInsideHouseM.toFixed(2)} mét`}
      >
        {/* Đường mặt đất / mặt đường */}
        <rect x={0} y={groundY} width={svgW} height={svgH - groundY} fill="#1e293b" />
        <line x1={0} y1={groundY} x2={svgW} y2={groundY} stroke="#64748b" strokeWidth={1.5} />

        {/* Phần nền tôn nhà (floorRaiseCm) */}
        {plinthH > 0.5 && (
          <rect
            x={houseX - 4}
            y={houseFloorBaseY}
            width={houseW + 8}
            height={plinthH}
            fill="#475569"
            stroke="#94a3b8"
            strokeWidth={0.8}
          />
        )}

        {/* Thân ngôi nhà theo số tầng */}
        <rect
          x={houseX}
          y={houseTopY}
          width={houseW}
          height={houseBodyH}
          fill="#1e293b"
          stroke="#cbd5e1"
          strokeWidth={1.4}
          rx={1.5}
        />

        {/* Mái nhà (mái dốc cho nhà 1-2 tầng, sân thượng cho nhà cao tầng) */}
        {visibleLevels <= 2 ? (
          <polygon
            points={`${houseX - 7},${houseTopY} ${houseX + houseW / 2},${Math.max(4, houseTopY - 14)} ${houseX + houseW + 7},${houseTopY}`}
            fill="#7c2d12"
            stroke="#fdba74"
            strokeWidth={1}
          />
        ) : (
          <rect
            x={houseX - 3}
            y={Math.max(4, houseTopY - 5)}
            width={houseW + 6}
            height={5}
            fill="#334155"
            stroke="#cbd5e1"
            strokeWidth={0.9}
          />
        )}

        {/* Vạch ngăn tầng + cửa sổ + nhãn T1..Tn */}
        {Array.from({ length: visibleLevels }).map((_, idx) => {
          const floorNum = idx + 1;
          const floorBottomY = houseFloorBaseY - idx * floorPx;
          const floorTopY = floorBottomY - floorPx;
          const winH = Math.min(10, Math.max(4, floorPx * 0.36));
          const winY = floorTopY + (floorPx - winH) * 0.45;
          return (
            <g key={floorNum}>
              {idx > 0 && (
                <line
                  x1={houseX}
                  y1={floorBottomY}
                  x2={houseX + houseW}
                  y2={floorBottomY}
                  stroke="#94a3b8"
                  strokeWidth={1}
                  strokeDasharray="3 2"
                />
              )}
              {floorNum === 1 ? (
                <>
                  {/* Cửa chính tầng 1 */}
                  <rect
                    x={houseX + 12}
                    y={floorBottomY - Math.min(floorPx * 0.72, 18)}
                    width={14}
                    height={Math.min(floorPx * 0.72, 18)}
                    fill="#38bdf8"
                    fillOpacity={0.22}
                    stroke="#94a3b8"
                    strokeWidth={0.9}
                  />
                  {/* Cửa sổ tầng 1 */}
                  <rect
                    x={houseX + 76}
                    y={winY}
                    width={18}
                    height={winH}
                    fill="#38bdf8"
                    fillOpacity={0.22}
                    stroke="#94a3b8"
                    strokeWidth={0.8}
                  />
                </>
              ) : (
                <>
                  <rect
                    x={houseX + 14}
                    y={winY}
                    width={22}
                    height={winH}
                    fill="#38bdf8"
                    fillOpacity={0.2}
                    stroke="#94a3b8"
                    strokeWidth={0.8}
                  />
                  <rect
                    x={houseX + 72}
                    y={winY}
                    width={22}
                    height={winH}
                    fill="#38bdf8"
                    fillOpacity={0.2}
                    stroke="#94a3b8"
                    strokeWidth={0.8}
                  />
                </>
              )}
              <text
                x={houseX + houseW + 6}
                y={floorBottomY - floorPx * 0.35}
                fill="#94a3b8"
                fontSize="8.5"
                fontFamily="monospace"
              >
                T{floorNum}
              </text>
            </g>
          );
        })}

        {levels > 5 && (
          <text
            x={houseX + houseW / 2}
            y={Math.max(11, houseTopY - 7)}
            textAnchor="middle"
            fill="#cbd5e1"
            fontSize="8"
            fontFamily="monospace"
          >
            ({levels} tầng)
          </text>
        )}

        {/* Bóng người trưởng thành (1.65m) đứng trên sàn tầng 1 làm thước đối chiếu */}
        <g opacity={0.9}>
          <circle
            cx={houseX + 52}
            cy={personBaseY - personH + Math.max(2, personH * 0.14)}
            r={Math.max(1.8, Math.min(3.5, personH * 0.14))}
            fill="#fde68a"
          />
          <line
            x1={houseX + 52}
            y1={personBaseY - personH + Math.max(4, personH * 0.28)}
            x2={houseX + 52}
            y2={personBaseY}
            stroke="#fde68a"
            strokeWidth={2}
            strokeLinecap="round"
          />
        </g>

        {/* Cột nước dâng thực tế phủ ngang ngôi nhà */}
        {depthOutsideM > 0.05 && (
          <g>
            <rect
              x={0}
              y={waterY}
              width={svgW}
              height={Math.max(2, groundY - waterY)}
              fill={waterFill}
              fillOpacity={0.42}
            />
            <line
              x1={0}
              y1={waterY}
              x2={svgW}
              y2={waterY}
              stroke="#7dd3fc"
              strokeWidth={1.6}
              strokeDasharray="5 2"
            />
            <rect x={4} y={Math.max(4, waterY - 13)} width={64} height={12} rx={3} fill="#0f172a" fillOpacity={0.9} />
            <text
              x={8}
              y={Math.max(13, waterY - 4)}
              fill="#7dd3fc"
              fontSize="8.5"
              fontWeight="bold"
              fontFamily="monospace"
            >
              Nước +{depthOutsideM.toFixed(2)}m
            </text>
          </g>
        )}

        {/* Chú thích mặt đường & người 1.65m */}
        <text x={6} y={svgH - 4} fill="#94a3b8" fontSize="8" fontFamily="sans-serif">
          Mặt đường/Đất
        </text>
        <text x={svgW - 6} y={svgH - 4} textAnchor="end" fill="#fde68a" fontSize="8" fontFamily="sans-serif">
          Người ~1,65m
        </text>
      </svg>
    </div>
  );
};

export const HouseFloodInspectorCard: React.FC<HouseFloodInspectorCardProps> = ({
  building,
  evaluation,
  adjustment,
  onChangeAdjustment,
  onResetAdjustment,
  nearestShelters,
  onFlyToShelter,
  onClose,
}) => {
  const effectiveLevels = adjustment.customLevels ?? building.levels;
  const isModified =
    adjustment.floorRaiseCm !== 0 ||
    (adjustment.customLevels !== undefined && adjustment.customLevels !== building.levels);

  return (
    <div
      role="region"
      aria-label="Thẻ kiểm tra ngập chi tiết từng căn nhà"
      className="pointer-events-auto w-full sm:w-[22.5rem] max-h-[75dvh] sm:max-h-[calc(100dvh-7.5rem)] overflow-y-auto rounded-2xl bg-slate-950/95 border border-cyan-500/45 shadow-2xl p-3.5 space-y-3"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span
            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${
              FLOOD_SEVERITY_META[evaluation.severity].badgeClass
            }`}
          >
            {evaluation.severityLabelVi}
          </span>
          <h3 className="text-sm font-extrabold text-white mt-1 truncate" title={evaluation.buildingName}>
            {evaluation.buildingName}
          </h3>
          <p className="text-[11px] text-slate-400 flex items-center gap-1">
            <Building2 className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
            <span>
              {BUILDING_CATEGORY_LABELS_VI[building.category]} • {evaluation.levels} tầng (~
              {evaluation.heightM} m)
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thẻ kiểm tra ngôi nhà"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* SVG House Cross-Section */}
      <HouseCrossSectionSvg
        levels={evaluation.levels}
        floorRaiseCm={adjustment.floorRaiseCm}
        depthOutsideM={evaluation.depthOutsideM}
        depthInsideHouseM={evaluation.depthInsideHouseM}
        severity={evaluation.severity}
      />

      {/* Key Metrics */}
      <div className="grid grid-cols-3 gap-1.5 text-center">
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-2">
          <div className="text-[10px] text-slate-400">Nền đất DEM</div>
          <div className="text-xs font-mono font-bold text-white">
            {evaluation.groundElevM.toFixed(1)} m
          </div>
        </div>
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-2">
          <div className="text-[10px] text-slate-400">Ngập ngoài sân</div>
          <div className="text-xs font-mono font-bold text-sky-300">
            {evaluation.depthOutsideM.toFixed(2)} m
          </div>
        </div>
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-2">
          <div className="text-[10px] text-slate-400">Ngập trong nhà</div>
          <div className="text-xs font-mono font-bold text-amber-300">
            {evaluation.depthInsideHouseM.toFixed(2)} m
          </div>
        </div>
      </div>

      {/* Household Calibration Panel */}
      <div className="rounded-xl bg-slate-900/90 border border-amber-500/25 p-2.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hiệu chỉnh nhà thực tế của tôi</span>
          </span>
          {isModified && (
            <button
              type="button"
              onClick={onResetAdjustment}
              className="text-[10px] text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Mặc định</span>
            </button>
          )}
        </div>

        {/* Floor Raise Slider */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <label htmlFor="house-floor-raise" className="text-slate-300">
              Nền nhà cao hơn mặt đường
            </label>
            <span className="font-mono font-bold text-cyan-300">+{adjustment.floorRaiseCm} cm</span>
          </div>
          <input
            id="house-floor-raise"
            type="range"
            min={0}
            max={150}
            step={10}
            value={adjustment.floorRaiseCm}
            onChange={(e) =>
              onChangeAdjustment({ ...adjustment, floorRaiseCm: Number(e.target.value) })
            }
            className="w-full accent-amber-400 cursor-pointer"
          />
          <div className="flex justify-between text-[9.5px] text-slate-500 font-mono">
            <span>0 cm (Bằng đường)</span>
            <span>+50 cm</span>
            <span>+150 cm (Nền cao)</span>
          </div>
        </div>

        {/* Custom Levels Stepper */}
        <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-800/80">
          <span className="text-slate-300">Số tầng nhà thực tế</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onChangeAdjustment({
                  ...adjustment,
                  customLevels: Math.max(1, effectiveLevels - 1),
                })
              }
              aria-label="Giảm số tầng nhà"
              className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <span className="font-mono font-bold text-white w-12 text-center">
              {effectiveLevels} tầng
            </span>
            <button
              type="button"
              onClick={() =>
                onChangeAdjustment({
                  ...adjustment,
                  customLevels: Math.min(15, effectiveLevels + 1),
                })
              }
              aria-label="Tăng số tầng nhà"
              className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Status & Safety Advice */}
      <div className="space-y-1.5">
        <p className="text-xs text-slate-100 leading-relaxed font-medium">
          {evaluation.statusSummaryVi}
        </p>
        <p className="text-[11px] text-cyan-200/90 bg-cyan-950/45 border border-cyan-800/45 rounded-xl p-2.5 leading-relaxed">
          {evaluation.safetyAdviceVi}
        </p>
      </div>

      {/* Nearest Verified Evacuation Shelters */}
      {nearestShelters.length > 0 && (
        <div className="space-y-1.5 pt-1 border-t border-slate-800">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Điểm sơ tán an toàn gần nhất</span>
          </div>
          <div className="space-y-1.5">
            {nearestShelters.map((sh) => (
              <div
                key={sh.id}
                className="rounded-xl bg-slate-900/80 border border-emerald-900/50 p-2 flex items-start justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[11px] font-bold text-emerald-200 truncate" title={sh.name}>
                    {sh.name}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate" title={sh.address}>
                    {formatDistanceVi(sh.distanceMeters)} • Nền cao {sh.safeElevationM}m •{' '}
                    {sh.capacityPeople.toLocaleString('vi-VN')} người
                  </div>
                  {sh.contactPhone && (
                    <div className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Phone className="w-2.5 h-2.5 text-emerald-400" aria-hidden="true" />
                      <span>{sh.contactPhone}</span>
                    </div>
                  )}
                </div>
                {onFlyToShelter && (
                  <button
                    type="button"
                    onClick={() => onFlyToShelter(sh)}
                    title="Xem hướng điểm sơ tán trên bản đồ"
                    className="px-2 py-1 rounded-lg bg-emerald-950/90 hover:bg-emerald-700 border border-emerald-600/50 text-emerald-200 hover:text-white text-[10px] font-bold shrink-0 flex items-center gap-1 transition cursor-pointer"
                  >
                    <MapPin className="w-3 h-3" aria-hidden="true" />
                    <span>Xem</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <SimulationSafetyDisclaimer variant="compact" />
    </div>
  );
};
