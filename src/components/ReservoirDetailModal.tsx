/**
 * ReservoirDetailModal.tsx
 * Giai đoạn 4 - Hộp Thoại Giám Sát Chi Tiết Hồ Chứa Thủy Lợi & Thủy Điện
 *
 * Hiển thị mặt cắt cao trình đập nước (Cross-section SVG Diagram),
 * % dung tích hữu ích, lưu lượng về/xả lũ, trạng thái cửa van xả
 * và quy trình vận hành liên hồ chứa Tỉnh Khánh Hòa.
 */

import React from 'react';
import {
  X,
  Database,
  ArrowDownRight,
  ArrowUpRight,
  ShieldCheck,
  Zap,
  MapPin,
  Building2,
  Compass,
  Layers,
  CheckCircle2,
  AlertOctagon
} from 'lucide-react';
import { ReservoirTelemetry } from '../data/repositories/HydrologyRepository';
import { ModalDialog } from './ui/ModalDialog';

export interface ReservoirDetailModalProps {
  reservoir: ReservoirTelemetry | null;
  onClose: () => void;
  onFlyTo?: (coordinates: [number, number], name: string) => void;
}

export const ReservoirDetailModal: React.FC<ReservoirDetailModalProps> = ({
  reservoir,
  onClose,
  onFlyTo,
}) => {
  if (!reservoir) return null;

  const r = reservoir;
  const isHydropower = r.type === 'hydropower';

  // Tính toán tỷ lệ phần trăm cao trình nước
  const deadLvl = r.water_level_dead_m;
  const floodLvl = r.water_level_flood_design_m;
  const range = floodLvl - deadLvl;
  const currentPctOfRange = Math.min(
    100,
    Math.max(0, ((r.water_level_m - deadLvl) / (range || 1)) * 100)
  );

  // Cảnh báo màu sắc
  const statusColors: Record<string, { bg: string; border: string; text: string; label: string }> = {
    normal: {
      bg: 'bg-cyan-950/80',
      border: 'border-cyan-500/40',
      text: 'text-cyan-300',
      label: 'Dưới ngưỡng xả - Tích nước bình thường (tham khảo)',
    },
    alert1: {
      bg: 'bg-yellow-950/80',
      border: 'border-yellow-500/40',
      text: 'text-yellow-300',
      label: 'Báo Động 1 - Chuẩn Bị Điều Tiết',
    },
    alert2: {
      bg: 'bg-orange-950/80',
      border: 'border-orange-500/40',
      text: 'text-orange-300',
      label: 'Báo Động 2 - Đang Xả Lũ Cắt Đỉnh',
    },
    alert3: {
      bg: 'bg-red-950/80',
      border: 'border-red-500/40',
      text: 'text-red-300',
      label: 'Báo Động 3 - XẢ TRÀN KHẨN CẤP',
    },
  };

  const currentStatus = statusColors[r.alert_status] ?? statusColors['normal'];

  return (
    <ModalDialog
      isOpen={Boolean(reservoir)}
      onClose={onClose}
      ariaLabelledBy="reservoir-modal-title"
      className="glass-panel w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-3xl border border-white/10 shadow-2xl space-y-5 sm:space-y-6 p-4 sm:p-8"
    >
      <div
        className="space-y-5 sm:space-y-6"
        style={{
          background: 'radial-gradient(ellipse at top, rgba(15,30,55,0.92), rgba(2,8,20,0.97))',
        }}
      >
        {/* Header Modal */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-3">
              <div
                className={`p-2.5 rounded-2xl ${
                  isHydropower
                    ? 'bg-amber-500/20 border border-amber-500/40 text-amber-300'
                    : 'bg-cyan-500/20 border border-cyan-500/40 text-cyan-300'
                }`}
              >
                {isHydropower ? <Zap className="w-6 h-6" /> : <Database className="w-6 h-6" />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 id="reservoir-modal-title" className="text-xl sm:text-2xl font-black text-white tracking-tight">
                    {r.name}
                  </h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${currentStatus.bg} ${currentStatus.border} ${currentStatus.text}`}
                  >
                    {currentStatus.label}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 mt-1">
                  <span className="flex items-center gap-1 text-slate-300 font-medium">
                    <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                    {r.district}, {r.province}
                  </span>
                  <span>•</span>
                  <span>Lưu vực: <strong className="text-slate-200">{r.river}</strong></span>
                  <span>•</span>
                  <span>Cao trình đập: <strong className="text-cyan-300">+{r.elevation_m}m AMSL</strong></span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onFlyTo && (
              <button
                onClick={() => {
                  onFlyTo(r.coordinates, r.name);
                  onClose();
                }}
                className="px-3.5 py-2 rounded-xl bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-500/40 text-cyan-200 text-xs font-semibold flex items-center gap-1.5 transition"
                title="Bay đến vị trí đập hồ này trên bản đồ 3D"
              >
                <Compass className="w-4 h-4 text-cyan-400" />
                <span>Bay 3D</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label={`Đóng chi tiết hồ chứa ${r.name}`}
              className="p-2 rounded-xl bg-slate-800/60 hover:bg-slate-700 text-slate-400 hover:text-white transition"
              title="Đóng hộp thoại"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 4 Cards Thông số Vận Hành Thời Gian Thực */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          {/* Card 1: Dung tích hiện tại */}
          <div className="glass-panel p-4 rounded-2xl border-white/5 space-y-1">
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">
              Dung Tích Hồ
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-cyan-300 font-mono">
                {r.capacity_current_pct.toFixed(1)}%
              </span>
            </div>
            <div className="text-[11px] text-slate-400 font-mono">
              {(r.capacity_current_m3 / 1e6).toFixed(2)} / {(r.capacity_total_m3 / 1e6).toFixed(1)} tr m³
            </div>
          </div>

          {/* Card 2: Mực nước hồ */}
          <div className="glass-panel p-4 rounded-2xl border-white/5 space-y-1">
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">
              Mực Nước Hồ (Mô phỏng giả lập)
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-white font-mono">
                {r.water_level_m.toFixed(2)}
              </span>
              <span className="text-xs text-slate-400 font-semibold">m</span>
            </div>
            <div className="text-[11px] text-emerald-400 font-mono">
              MNDBT: {r.water_level_normal_m.toFixed(1)}m
            </div>
          </div>

          {/* Card 3: Lưu lượng về / xả */}
          <div className="glass-panel p-4 rounded-2xl border-white/5 space-y-1">
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">
              Lưu Lượng Dòng Chảy (Giả lập)
            </span>
            <div className="flex items-center gap-3">
              <div>
                <div className="flex items-center gap-1 text-[11px] text-slate-400">
                  <ArrowDownRight className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Q về:</span>
                </div>
                <span className="text-base font-bold text-emerald-300 font-mono">
                  {r.inflow_m3s.toFixed(1)}
                </span>
                <span className="text-[10px] text-slate-500 ml-0.5">m³/s</span>
              </div>
              <div className="h-6 w-px bg-slate-800" />
              <div>
                <div className="flex items-center gap-1 text-[11px] text-slate-400">
                  <ArrowUpRight className="w-3.5 h-3.5 text-orange-400" />
                  <span>Q xả:</span>
                </div>
                <span className="text-base font-bold text-orange-300 font-mono">
                  {r.outflow_m3s.toFixed(1)}
                </span>
                <span className="text-[10px] text-slate-500 ml-0.5">m³/s</span>
              </div>
            </div>
          </div>

          {/* Card 4: Cửa xả lũ / Công suất điện */}
          <div className="glass-panel p-4 rounded-2xl border-white/5 space-y-1">
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block">
              {isHydropower ? 'Phát Điện / Cửa Xả' : 'Trạng Thái Cửa Xả'}
            </span>
            {isHydropower ? (
              <div>
                <div className="flex items-baseline gap-1">
                  <span className="text-xl font-black text-amber-300 font-mono">
                    {r.power_output_mw?.toFixed(1)}
                  </span>
                  <span className="text-xs text-slate-400">/ {r.power_design_mw} MW</span>
                </div>
                <span className="text-[10px] text-emerald-400">Tổ máy hòa lưới ổn định</span>
              </div>
            ) : (
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-xl font-black text-white font-mono">
                    {r.spillway_gates_open} / {r.spillway_gates_total}
                  </span>
                  <span className="text-xs text-slate-400">cửa mở</span>
                </div>
                <span
                  className={`text-[10px] font-bold ${
                    r.spillway_open ? 'text-red-400' : 'text-cyan-400'
                  }`}
                >
                  {r.spillway_open ? '🚨 Đang Xả Lũ Tràn' : '✓ Cửa Xả Đang Đóng'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Sơ đồ mặt cắt kỹ thuật đập nước (Cross-section Diagram SVG) */}
        <div className="glass-panel p-5 sm:p-6 rounded-3xl border border-white/5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-white tracking-wide">
                Mặt Cắt Cao Trình Thủy Lực Đập & Dung Tích Nước (Cross-Section Profile)
              </h3>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">
              Độ chênh cao: +{(r.water_level_m - r.water_level_dead_m).toFixed(1)}m trên MNC
            </span>
          </div>

          {/* SVG Diagram */}
          <div className="w-full bg-slate-900/90 rounded-2xl p-4 border border-slate-800 relative overflow-hidden">
            <svg viewBox="0 0 760 220" className="w-full h-44 sm:h-52">
              <defs>
                <linearGradient id="waterGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.85" />
                  <stop offset="60%" stopColor="#0284c7" stopOpacity="0.75" />
                  <stop offset="100%" stopColor="#034e7b" stopOpacity="0.9" />
                </linearGradient>
                <linearGradient id="damGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#334155" />
                  <stop offset="50%" stopColor="#475569" />
                  <stop offset="100%" stopColor="#1e293b" />
                </linearGradient>
                <pattern id="diagonalHatch" width="10" height="10" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                  <line x1="0" y1="0" x2="0" y2="10" stroke="#64748b" strokeWidth="1" strokeOpacity="0.4" />
                </pattern>
              </defs>

              {/* Lòng hồ & Đáy hồ */}
              <polygon points="40,190 320,190 320,170 40,170" fill="url(#diagonalHatch)" />
              <line x1="40" y1="190" x2="720" y2="190" stroke="#475569" strokeWidth="2" strokeDasharray="4,4" />
              <text x="50" y="206" fill="#64748b" fontSize="10" fontFamily="monospace">
                Đáy hồ tự nhiên: +{r.water_level_dead_m - 8}m
              </text>

              {/* Khối thân đập bên phải */}
              {/* Thân đập hình thang: Đỉnh đập tại x=480..540, y=30; Chân thượng lưu x=320, y=190; Chân hạ lưu x=680, y=190 */}
              <polygon points="320,190 480,30 540,30 680,190" fill="url(#damGrad)" stroke="#64748b" strokeWidth="2" />
              <text x="495" y="22" fill="#cbd5e1" fontSize="11" fontWeight="bold">
                Đỉnh Đập (+{r.water_level_flood_design_m + 3.5}m)
              </text>

              {/* Nước lòng hồ (thượng lưu đập) */}
              {/* Chiều cao nước tính theo currentPctOfRange */}
              {(() => {
                const waterY = 190 - (currentPctOfRange / 100) * 140; // min 190 (đáy), max 50 (lũ)
                return (
                  <>
                    <path
                      d={`M 40,${waterY} Q 180,${waterY - 3} 320 + ${(190 - waterY) * 1.14},${waterY} L 320,190 L 40,190 Z`}
                      fill="url(#waterGrad)"
                    />
                    {/* Đường gợn sóng mặt nước */}
                    <line
                      x1="40"
                      y1={waterY}
                      x2={320 + (190 - waterY) * 1.14}
                      y2={waterY}
                      stroke="#67e8f9"
                      strokeWidth="2.5"
                    />
                    {/* Nhãn mực nước hiện tại */}
                    <g transform={`translate(160, ${Math.max(35, waterY - 12)})`}>
                      <rect x="-8" y="-12" width="165" height="20" rx="6" fill="#021a2e" stroke="#22d3ee" strokeWidth="1.2" />
                      <text x="4" y="2" fill="#38bdf8" fontSize="11" fontWeight="bold" fontFamily="monospace">
                        MN Hiện Tại: {r.water_level_m.toFixed(2)}m
                      </text>
                    </g>
                  </>
                );
              })()}

              {/* Đường Mực nước chết (MNC) */}
              <line x1="40" y1="160" x2="350" y2="160" stroke="#f43f5e" strokeWidth="1.5" strokeDasharray="5,3" />
              <text x="45" y="155" fill="#fb7185" fontSize="10" fontFamily="monospace">
                MNC: {r.water_level_dead_m.toFixed(1)}m (Vùng dung tích chết)
              </text>

              {/* Đường Mực nước dâng bình thường (MNDBT) */}
              <line x1="40" y1="70" x2="445" y2="70" stroke="#facc15" strokeWidth="1.5" strokeDasharray="5,3" />
              <text x="45" y="65" fill="#fde047" fontSize="10" fontFamily="monospace">
                MNDBT: {r.water_level_normal_m.toFixed(1)}m
              </text>

              {/* Đường Mực nước lũ thiết kế */}
              <line x1="40" y1="46" x2="467" y2="46" stroke="#ef4444" strokeWidth="1.5" strokeDasharray="4,2" />
              <text x="45" y="42" fill="#fca5a5" fontSize="10" fontFamily="monospace">
                MN Lũ Thiết Kế: {r.water_level_flood_design_m.toFixed(1)}m
              </text>

              {/* Mũi tên lưu lượng về */}
              <path d="M 60,95 L 120,95" stroke="#34d399" strokeWidth="3" markerEnd="url(#arrow)" />
              <text x="60" y="88" fill="#34d399" fontSize="10" fontWeight="bold">
                Q về: {r.inflow_m3s} m³/s
              </text>

              {/* Mũi tên xả tràn hạ du */}
              <path d="M 570,120 L 650,150" stroke="#fb923c" strokeWidth="3" />
              <text x="590" y="112" fill="#fb923c" fontSize="10" fontWeight="bold">
                Q xả: {r.outflow_m3s} m³/s
              </text>
            </svg>
          </div>
        </div>

        {/* Chi tiết kỹ thuật & Quy trình vận hành */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {/* Cột 1: Thông số công trình đập */}
          <div className="glass-panel p-4 rounded-2xl border-white/5 space-y-2.5">
            <div className="flex items-center gap-2 pb-1.5 border-b border-white/10 text-slate-300 font-bold">
              <Building2 className="w-4 h-4 text-cyan-400" />
              <span>Hồ Sơ Kỹ Thuật Đập</span>
            </div>
            <div className="space-y-1.5 text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">Chiều cao đập lớn nhất:</span>
                <span className="font-mono font-bold text-white">{r.dam_height_m} m</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Chiều dài đỉnh đập:</span>
                <span className="font-mono font-bold text-white">{r.dam_length_m} m</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Loại hình tràn xả lũ:</span>
                <span className="font-medium text-slate-200 text-right">{r.spillway_type}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Năm hoàn thành đưa vào vận hành:</span>
                <span className="font-mono font-bold text-slate-200">{r.year_built}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Diện tích tưới tiêu thiết kế:</span>
                <span className="font-mono font-bold text-cyan-300">
                  {r.irrigation_area_ha ? `${r.irrigation_area_ha.toLocaleString()} ha` : 'Cấp điện & cắt lũ'}
                </span>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-800">
                <span className="text-slate-400">Đơn vị quản lý khai thác:</span>
                <span className="font-medium text-slate-300 text-right">{r.operator}</span>
              </div>
            </div>
          </div>

          {/* Cột 2: Quy trình vận hành liên hồ chứa & Cảnh báo an toàn */}
          <div className="glass-panel p-4 rounded-2xl border-white/5 space-y-2.5">
            <div className="flex items-center gap-2 pb-1.5 border-b border-white/10 text-slate-300 font-bold">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Quy Trình Vận Hành & Khuyến Nghị</span>
            </div>
            <div className="space-y-2 text-slate-300">
              <p className="text-[11px] leading-relaxed text-slate-300">
                {r.description}
              </p>

              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold text-[11px]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Quy trình vận hành liên hồ (QĐ 149/QĐ-TTg):</span>
                </div>
                <p className="text-[10px] text-slate-400 leading-normal">
                  {r.capacity_current_pct >= 90
                    ? 'Dung tích hồ vượt 90%. Yêu cầu xả duy trì đón lũ, thông báo trước 4 giờ cho Ban Chỉ huy PCTT hạ du thị xã / huyện trước khi tăng lưu lượng xả qua tràn.'
                    : r.capacity_current_pct >= 80
                    ? 'Mực nước tiệm cận MNDBT. Duy trì theo dõi lượng mưa thượng lưu, sẵn sàng mở cửa xả sâu điều tiết phòng lũ ổn định công trình.'
                    : 'Dung tích trong ngưỡng vận hành mùa kiệt (mô phỏng giả lập). Ưu tiên tích nước phát điện và phục vụ sản xuất vụ Đông Xuân, kết hợp cấp nước sinh hoạt.'}
                </p>
              </div>

              {r.spillway_open && (
                <div className="p-2.5 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 flex items-center gap-2 text-[11px]">
                  <AlertOctagon className="w-4 h-4 text-red-400 shrink-0" />
                  <span>
                    Hồ đang xả lũ qua {r.spillway_gates_open}/{r.spillway_gates_total} cửa tràn với Q = {r.outflow_m3s} m³/s! Vùng hạ du chú ý ngập lụt.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex justify-end gap-3 pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
          >
            Đóng
          </button>
        </div>
      </div>
    </ModalDialog>
  );
};
