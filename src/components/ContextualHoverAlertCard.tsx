import React from 'react';
import { AlertTriangle, Waves, ShieldAlert, Info } from 'lucide-react';

export interface HoverAlertData {
  type: 'hazard' | 'reservoir' | 'station' | 'sar' | 'glofas';
  title: string;
  subtitle?: string;
  severity: 'critical' | 'high' | 'moderate';
  metrics: Array<{ label: string; value: string | number; highlight?: boolean }>;
  warningMessage: string;
  screenPos: { x: number; y: number };
}

interface ContextualHoverAlertCardProps {
  data: HoverAlertData | null;
  containerWidth?: number;
  containerHeight?: number;
}

export const ContextualHoverAlertCard: React.FC<ContextualHoverAlertCardProps> = ({
  data,
  containerWidth = 1200,
  containerHeight = 840
}) => {
  if (!data) return null;

  // Tính toán vị trí hiển thị để không tràn khỏi mép màn hình
  const CARD_WIDTH = Math.min(290, Math.max(220, containerWidth - 24));
  const CARD_HEIGHT = 170;
  const OFFSET_X = 18;
  const OFFSET_Y = 18;

  let left = data.screenPos.x + OFFSET_X;
  let top = data.screenPos.y + OFFSET_Y;

  if (left + CARD_WIDTH > containerWidth - 20) {
    left = data.screenPos.x - CARD_WIDTH - OFFSET_X;
  }
  if (top + CARD_HEIGHT > containerHeight - 20) {
    top = data.screenPos.y - CARD_HEIGHT - OFFSET_Y;
  }

  // Đảm bảo không âm
  left = Math.max(12, left);
  top = Math.max(12, top);

  const isCritical = data.severity === 'critical';
  const isHigh = data.severity === 'high';

  const borderColor = isCritical
    ? 'border-red-500/80 shadow-red-950/50'
    : isHigh
      ? 'border-amber-500/80 shadow-amber-950/50'
      : 'border-sky-500/80 shadow-sky-950/50';

  const badgeBg = isCritical
    ? 'bg-red-950/90 text-red-200 border-red-700/80'
    : isHigh
      ? 'bg-amber-950/90 text-amber-200 border-amber-700/80'
      : 'bg-sky-950/90 text-sky-200 border-sky-700/80';

  const glowColor = isCritical
    ? 'from-red-950/95 via-slate-950/95 to-slate-900/95'
    : isHigh
      ? 'from-amber-950/95 via-slate-950/95 to-slate-900/95'
      : 'from-sky-950/95 via-slate-950/95 to-slate-900/95';

  return (
    <div
      className={`absolute z-40 w-[min(290px,calc(100vw-24px))] p-3.5 rounded-2xl border ${borderColor} bg-gradient-to-br ${glowColor} backdrop-blur-xl shadow-2xl pointer-events-none select-none transition-all duration-100 ease-out`}
      style={{
        left: `${left}px`,
        top: `${top}px`,
        transform: 'translate3d(0, 0, 0)'
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <div className={`p-1.5 rounded-xl border ${badgeBg}`}>
            {isCritical ? (
              <AlertTriangle className="w-4 h-4 text-red-400 animate-pulse" />
            ) : isHigh ? (
              <ShieldAlert className="w-4 h-4 text-amber-400" />
            ) : (
              <Waves className="w-4 h-4 text-sky-400" />
            )}
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 flex items-center gap-1">
              <span>Cảnh Báo Thủy Văn</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-mono border ${badgeBg}`}>
                {isCritical ? 'Khẩn Cấp' : isHigh ? 'Nguy Cơ Cao' : 'Theo Dõi'}
              </span>
            </div>
            <h4 className="text-xs font-bold text-white truncate max-w-[190px]">
              {data.title}
            </h4>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 gap-1.5 py-2">
        {data.metrics.map((m, idx) => (
          <div key={idx} className="bg-slate-900/80 border border-white/5 rounded-xl px-2 py-1">
            <span className="text-[9px] text-slate-400 block truncate">{m.label}</span>
            <span
              className={`text-xs font-mono font-bold truncate block ${
                m.highlight ? (isCritical ? 'text-red-300' : 'text-amber-300') : 'text-slate-100'
              }`}
            >
              {m.value}
            </span>
          </div>
        ))}
      </div>

      {/* Warning message footer */}
      <div className="pt-1.5 border-t border-white/10 flex items-start gap-1.5 text-[10px] text-slate-300">
        <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
        <p className="line-clamp-2 leading-relaxed text-slate-300">
          {data.warningMessage}
        </p>
      </div>
    </div>
  );
};
