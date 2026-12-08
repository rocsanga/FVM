/**
 * SmartBadge3D.tsx
 * Giai đoạn 3 - Nhãn Thông Minh 3D (Smart 3D Badges)
 *
 * Bảng thông tin chi tiết nổi lên khi người dùng nhấp vào biểu tượng trạm/hồ đập.
 * Hiển thị: tên trạm, mực nước thực tế (m), % dung tích hồ, lưu lượng Q, cảnh báo.
 * Thiết kế Glassmorphism Dark Mode với hiệu ứng entrance animation.
 */

import React, { useEffect, useRef } from 'react';
import { HydrologyFeature, ALERT_COLORS } from './ElevatedSymbolsLayer';
import { DataStatusBadge } from './DataStatusBadge';
import {
  X,
  Droplets,
  TrendingUp,
  TrendingDown,
  Minus,
  Zap,
  AlertTriangle,
  CloudRain,
  Activity,
  Database,
  Sliders,
} from 'lucide-react';

// ── Props ──────────────────────────────────────────────────────────────────────

export interface SmartBadge3DProps {
  feature: HydrologyFeature | null;
  onClose: () => void;
  onOpenReservoirDetail?: (feature: HydrologyFeature) => void;
  timelineExpanded?: boolean;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function AlertBadge({ status }: { status: string }) {
  const labels: Record<string, { label: string; cls: string }> = {
    normal: { label: 'Dưới ngưỡng BĐ1', cls: 'bg-cyan-950/80 text-cyan-300 border-cyan-700' },
    alert1: { label: '⚡ Báo Động 1', cls: 'bg-yellow-950/80 text-yellow-300 border-yellow-700' },
    alert2: { label: '⚠ Báo Động 2', cls: 'bg-orange-950/80 text-orange-300 border-orange-700' },
    alert3: { label: '🚨 Báo Động 3', cls: 'bg-red-950/80 text-red-300 border-red-700 animate-pulse' },
  };
  const info = labels[status] ?? labels['normal'];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${info.cls}`}>
      {info.label}
    </span>
  );
}

function WaterLevelBar({ current, l1, l2, l3, label }: {
  current: number; l1: number; l2: number; l3: number; label: string;
}) {
  const pct = Math.min(100, (current / l3) * 100);
  let barColor = '#22d3ee';
  if (current >= l3) barColor = '#ef4444';
  else if (current >= l2) barColor = '#f97316';
  else if (current >= l1) barColor = '#facc15';

  return (
    <div>
      <div className="flex justify-between items-center mb-1">
        <span className="text-xs text-slate-400">{label}</span>
        <span className="text-xs font-mono font-bold" style={{ color: barColor }}>
          {current.toFixed(2)} m
        </span>
      </div>
      <div className="relative h-2.5 bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: `linear-gradient(90deg, #22d3ee, ${barColor})` }}
        />
        {/* Mốc BD1 */}
        <div
          className="absolute top-0 bottom-0 w-px bg-yellow-400/60"
          style={{ left: `${Math.min(100, (l1 / l3) * 100)}%` }}
        />
        {/* Mốc BD2 */}
        <div
          className="absolute top-0 bottom-0 w-px bg-orange-400/60"
          style={{ left: `${Math.min(100, (l2 / l3) * 100)}%` }}
        />
      </div>
      <div className="flex justify-between mt-0.5 text-[9px] text-slate-500 font-mono">
        <span>0m</span>
        <span className="text-yellow-500">BD1:{l1}m</span>
        <span className="text-orange-500">BD2:{l2}m</span>
        <span className="text-red-500">BD3:{l3}m</span>
      </div>
    </div>
  );
}

function CapacityBar({ pct }: { pct: number }) {
  let barColor = '#22d3ee';
  if (pct >= 95) barColor = '#ef4444';
  else if (pct >= 85) barColor = '#f97316';
  else if (pct >= 70) barColor = '#facc15';

  return (
    <div>
      <div className="flex justify-between items-center mb-1">
        <span className="text-xs text-slate-400">Dung Tích Hữu Ích</span>
        <span className="text-xs font-mono font-bold" style={{ color: barColor }}>
          {pct.toFixed(1)}%
        </span>
      </div>
      <div className="relative h-3 bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: `linear-gradient(90deg, #164e63, ${barColor})` }}
        />
        {/* Ngưỡng cảnh báo 85% */}
        <div className="absolute top-0 bottom-0 w-px bg-orange-400/50" style={{ left: '85%' }} />
        {/* Ngưỡng xả tràn 95% */}
        <div className="absolute top-0 bottom-0 w-px bg-red-400/50" style={{ left: '95%' }} />
      </div>
      <div className="flex justify-between mt-0.5 text-[9px] text-slate-500 font-mono">
        <span>0%</span>
        <span className="text-orange-500">Cảnh báo:85%</span>
        <span className="text-red-500">Xả tràn:95%</span>
      </div>
    </div>
  );
}

function TrendIcon({ trend }: { trend?: string }) {
  if (trend === 'up') return <TrendingUp className="w-3.5 h-3.5 text-red-400" />;
  if (trend === 'down') return <TrendingDown className="w-3.5 h-3.5 text-cyan-400" />;
  return <Minus className="w-3.5 h-3.5 text-slate-400" />;
}

// ── Component chính ────────────────────────────────────────────────────────────

export const SmartBadge3D: React.FC<SmartBadge3DProps> = ({
  feature,
  onClose,
  onOpenReservoirDetail,
  timelineExpanded = false,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);

  // Entrance animation
  useEffect(() => {
    if (!panelRef.current || !feature) return;
    const el = panelRef.current;
    el.style.opacity = '0';
    el.style.transform = 'translateY(12px) scale(0.97)';
    requestAnimationFrame(() => {
      el.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
      el.style.opacity = '1';
      el.style.transform = 'translateY(0) scale(1)';
    });
  }, [feature]);

  if (!feature) return null;

  const p = feature.properties;
  const accentColor = ALERT_COLORS[p.alert_status] ?? ALERT_COLORS['normal'];

  // ── Nội dung theo loại ────────────────────────────────────────────────────

  const renderStationContent = () => (
    <div className="space-y-3">
      {/* Mực nước */}
      {p.water_level_m !== undefined && (
        <WaterLevelBar
          current={p.water_level_m}
          l1={p.alert_level_1_m as number}
          l2={p.alert_level_2_m as number}
          l3={p.alert_level_3_m as number}
          label="Mực Nước (Mô phỏng giả lập)"
        />
      )}

      {/* Lưu lượng & Xu thế */}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-slate-900/60 rounded-xl p-2.5 border border-slate-800">
          <div className="flex items-center gap-1.5 mb-1">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-[10px] text-slate-400">Lưu Lượng (Mô phỏng giả lập)</span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-base font-black text-white font-mono">
              {p.flow_rate_m3s?.toFixed(1) ?? '---'}
            </span>
            <span className="text-[10px] text-slate-400">m³/s</span>
          </div>
        </div>
        <div className="bg-slate-900/60 rounded-xl p-2.5 border border-slate-800">
          <div className="flex items-center gap-1.5 mb-1">
            <TrendIcon trend={p.trend} />
            <span className="text-[10px] text-slate-400">Xu Thế</span>
          </div>
          <div className="text-sm font-bold text-white">
            {p.trend === 'up' ? 'Đang dâng' : p.trend === 'down' ? 'Đang rút' : 'Ổn định'}
          </div>
        </div>
      </div>

      {/* Lượng mưa */}
      <div className="bg-slate-900/60 rounded-xl p-2.5 border border-slate-800">
        <div className="flex items-center gap-1.5 mb-1.5">
          <CloudRain className="w-3.5 h-3.5 text-blue-400" />
          <span className="text-[10px] text-slate-400">Lượng Mưa Tích Lũy</span>
        </div>
        <div className="flex gap-4 text-xs font-mono">
          <span className="text-slate-400">1h: <span className="text-blue-300 font-bold">{p.rainfall_1h_mm?.toFixed(1) ?? '---'}</span>mm</span>
          <span className="text-slate-400">24h: <span className="text-blue-300 font-bold">{p.rainfall_24h_mm?.toFixed(1) ?? '---'}</span>mm</span>
        </div>
      </div>
    </div>
  );

  const renderReservoirContent = () => (
    <div className="space-y-3">
      {/* Thanh dung tích */}
      {p.capacity_current_pct !== undefined && (
        <CapacityBar pct={p.capacity_current_pct} />
      )}

      {/* Cao trình mực nước */}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-slate-900/60 rounded-xl p-2.5 border border-slate-800">
          <div className="text-[10px] text-slate-400 mb-0.5">Cao Trình (Mô phỏng giả lập)</div>
          <div className="flex items-baseline gap-1">
            <span className="text-base font-black text-white font-mono">
              {p.water_level_m?.toFixed(1) ?? '---'}
            </span>
            <span className="text-[10px] text-slate-400">m AMSL</span>
          </div>
        </div>
        <div className="bg-slate-900/60 rounded-xl p-2.5 border border-slate-800">
          <div className="text-[10px] text-slate-400 mb-0.5">Cao Trình Thiết Kế</div>
          <div className="flex items-baseline gap-1">
            <span className="text-base font-black text-slate-300 font-mono">
              {(p.water_level_design_m as number | undefined)?.toFixed(1) ?? '---'}
            </span>
            <span className="text-[10px] text-slate-400">m AMSL</span>
          </div>
        </div>
      </div>

      {/* Lưu lượng vào / xả */}
      <div className="bg-slate-900/60 rounded-xl p-2.5 border border-slate-800">
        <div className="flex items-center gap-1.5 mb-1.5">
          <Droplets className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-[10px] text-slate-400">Điều Tiết Dòng Chảy</span>
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs font-mono">
          <div>
            <span className="text-slate-500">Q về:</span>
            <span className="text-cyan-300 font-bold ml-1">{p.inflow_m3s?.toFixed(0) ?? '---'} m³/s</span>
          </div>
          <div>
            <span className="text-slate-500">Q xả:</span>
            <span className={`font-bold ml-1 ${p.spillway_open ? 'text-red-400' : 'text-emerald-400'}`}>
              {p.outflow_m3s?.toFixed(0) ?? '---'} m³/s
            </span>
          </div>
        </div>
      </div>

      {/* Trạng thái cửa xả */}
      {p.spillway_open !== undefined && (
        <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold ${
          p.spillway_open
            ? 'bg-red-950/60 border-red-700 text-red-300'
            : 'bg-emerald-950/60 border-emerald-800 text-emerald-300'
        }`}>
          <AlertTriangle className={`w-3.5 h-3.5 ${p.spillway_open ? 'animate-pulse' : ''}`} />
          {p.spillway_open ? '⚠ Cửa Xả Tràn ĐANG MỞ - Nguy Cơ Lũ Hạ Du!' : '✓ Cửa Xả Tràn Đang Đóng'}
        </div>
      )}

      {/* Dung tích thiết kế */}
      <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
        <Database className="w-3 h-3" />
        <span>Dung tích thiết kế: <span className="text-slate-400 font-mono">
          {p.capacity_total_m3 ? `${((p.capacity_total_m3 as number) / 1e6).toFixed(1)} triệu m³` : '---'}
        </span></span>
      </div>
    </div>
  );

  const renderHydropowerContent = () => (
    <div className="space-y-3">
      {p.capacity_current_pct !== undefined && (
        <CapacityBar pct={p.capacity_current_pct} />
      )}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-slate-900/60 rounded-xl p-2.5 border border-slate-800">
          <div className="flex items-center gap-1.5 mb-1">
            <Zap className="w-3.5 h-3.5 text-yellow-400" />
            <span className="text-[10px] text-slate-400">Công Suất</span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-lg font-black text-yellow-300 font-mono">
              {p.power_output_mw?.toFixed(0) ?? '---'}
            </span>
            <span className="text-[10px] text-slate-400">MW</span>
          </div>
        </div>
        <div className="bg-slate-900/60 rounded-xl p-2.5 border border-slate-800">
          <div className="text-[10px] text-slate-400 mb-0.5">Cao Trình Hồ</div>
          <div className="flex items-baseline gap-1">
            <span className="text-base font-black text-white font-mono">
              {p.water_level_m?.toFixed(1) ?? '---'}
            </span>
            <span className="text-[10px] text-slate-400">m</span>
          </div>
        </div>
      </div>
      <div className="bg-slate-900/60 rounded-xl p-2.5 border border-slate-800">
        <div className="flex items-center gap-1.5 mb-1.5">
          <Droplets className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-[10px] text-slate-400">Điều Tiết Liên Hồ</span>
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs font-mono">
          <div>
            <span className="text-slate-500">Q về:</span>
            <span className="text-cyan-300 font-bold ml-1">{p.inflow_m3s?.toFixed(0) ?? '---'} m³/s</span>
          </div>
          <div>
            <span className="text-slate-500">Q phát điện:</span>
            <span className="text-yellow-300 font-bold ml-1">{p.outflow_m3s?.toFixed(0) ?? '---'} m³/s</span>
          </div>
        </div>
      </div>
    </div>
  );

  const renderRainStationContent = () => {
    const categoryLabels: Record<string, string> = {
      light: 'Mưa nhỏ (<10mm)',
      moderate: 'Mưa vừa (10–50mm)',
      heavy: 'Mưa to (50–100mm)',
      very_heavy: 'Mưa rất to (100–200mm)',
      extreme: 'Mưa đặc biệt to (>200mm)',
    };
    const cat = (p.rainfall_category as string) ?? 'moderate';

    return (
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: '1 giờ', val: p.rainfall_1h_mm },
            { label: '3 giờ', val: p.rainfall_3h_mm },
            { label: '24 giờ', val: p.rainfall_24h_mm },
          ].map(({ label, val }) => (
            <div key={label} className="bg-slate-900/60 rounded-xl p-2.5 border border-slate-800 text-center">
              <div className="text-[10px] text-slate-400 mb-0.5">{label}</div>
              <div className="text-sm font-black text-blue-300 font-mono">{(val as number)?.toFixed(1) ?? '---'}</div>
              <div className="text-[9px] text-slate-500">mm</div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-blue-950/40 border border-blue-800 text-xs text-blue-300">
          <CloudRain className="w-3.5 h-3.5" />
          <span>{categoryLabels[cat] ?? cat}</span>
        </div>
        <div className="text-[10px] text-slate-500">
          Cao độ trạm đo: <span className="text-slate-400 font-mono">{p.elevation_m} m AMSL</span>
        </div>
      </div>
    );
  };

  const typeLabels: Record<string, string> = {
    hydrology_station: '💧 Trạm Thủy Văn',
    reservoir: '🏞 Hồ Chứa Nước',
    hydropower: '⚡ Thủy Điện',
    rain_station: '🌧 Trạm Đo Mưa',
  };


  const regionDisplay = p.region === 'Khanh Hoa' ? 'Khánh Hòa' : 'Ninh Thuận';

  return (
    <div
      ref={panelRef}
      className={`absolute ${timelineExpanded ? 'bottom-28' : 'bottom-16'} left-2.5 right-2.5 sm:right-auto sm:left-4 z-30 w-auto sm:w-80 max-h-[62dvh] overflow-y-auto pointer-events-auto transition-[bottom] duration-200`}
      style={{
        background: 'rgba(2,8,20,0.88)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: `1.5px solid ${accentColor}55`,
        borderRadius: '20px',
        boxShadow: `0 8px 32px rgba(0,0,0,0.5), 0 0 0 1px ${accentColor}22, 0 0 24px ${accentColor}18`,
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        className="px-4 pt-3.5 pb-3"
        style={{
          borderBottom: `1px solid ${accentColor}30`,
          background: `linear-gradient(135deg, ${accentColor}12, transparent)`,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            {/* Type tag */}
            <div className="text-[10px] text-slate-400 font-medium mb-0.5 flex items-center gap-2">
              <span>{typeLabels[p.type] ?? p.type}</span>
              <span className="text-slate-600">•</span>
              <span>{regionDisplay}</span>
            </div>
            {/* Tên đầy đủ */}
            <h3 className="text-sm font-extrabold text-white leading-tight truncate">
              {p.name_vi ?? p.name}
            </h3>
            {/* ID & District */}
            <div className="text-[10px] text-slate-500 mt-0.5 font-mono">{p.id}</div>
          </div>
          {/* Close button */}
          <button
            onClick={onClose}
            className="flex-shrink-0 p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            title="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Alert badge */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <AlertBadge status={p.alert_status} />
          <DataStatusBadge status={p.type === 'rain_station' ? 'model_forecast' : 'simulated'} />
          <span className="text-[10px] text-slate-500">
            Cao độ trạm: <span className="text-slate-300 font-mono">{p.elevation_m}m</span>
          </span>
          {p.coordinate_status === 'vi_tri_tham_khao' && (
            <span
              title={typeof p.coordinate_audit_cause === 'string' ? p.coordinate_audit_cause : 'Tọa độ ước lượng chưa hiệu chỉnh GNSS thực địa'}
              className="inline-flex items-center px-1.5 py-0.5 rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-300 text-[10px] font-medium"
            >
              Vị trí tham khảo
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="px-4 py-3">
        {p.type === 'hydrology_station' && renderStationContent()}
        {p.type === 'reservoir' && renderReservoirContent()}
        {p.type === 'hydropower' && renderHydropowerContent()}
        {p.type === 'rain_station' && renderRainStationContent()}
      </div>

      {/* Button mở mặt cắt đập nếu là hồ chứa hoặc thủy điện */}
      {onOpenReservoirDetail && (p.type === 'reservoir' || p.type === 'hydropower') && (
        <div className="px-4 pb-2">
          <button
            onClick={() => onOpenReservoirDetail(feature)}
            className="w-full py-2 px-3 rounded-xl bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-500/40 text-cyan-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition shadow-lg"
          >
            <Sliders className="w-3.5 h-3.5 text-cyan-400" />
            <span>Xem Mặt Cắt Kỹ Thuật Đập Nước</span>
          </button>
        </div>
      )}

      {/* Footer */}
      <div className="px-4 pb-3 flex items-center justify-between">
        <span className="text-[10px] text-slate-600 font-mono">
          Cập nhật: {new Date(p.last_updated as string).toLocaleTimeString('vi-VN', {
            hour: '2-digit', minute: '2-digit',
          })}
        </span>
        <div
          className="w-2 h-2 rounded-full animate-pulse"
          style={{ background: accentColor }}
        />
      </div>

      {/* Accent bottom line */}
      <div
        className="h-0.5 w-full"
        style={{
          background: `linear-gradient(90deg, transparent, ${accentColor}, transparent)`,
        }}
      />
    </div>
  );
};

export default SmartBadge3D;
