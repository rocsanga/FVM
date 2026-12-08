import React from 'react';
import { ShieldAlert } from 'lucide-react';

export const SIMULATION_SAFETY_NOTICE =
  'Lưu ý: Kết quả mô phỏng chỉ phục vụ nghiên cứu, giáo dục và tham khảo trực quan; không thay thế bản tin thiên tai của cơ quan chức năng và không dùng làm kết luận an toàn cho cộng đồng hay quyết định sơ tán thực tế.';

export interface SimulationSafetyDisclaimerProps {
  variant?: 'compact' | 'banner';
  className?: string;
}

/**
 * Hiển thị cảnh báo giới hạn trách nhiệm nhằm bảo đảm không diễn giải
 * đầu ra mô phỏng thành kết luận an toàn cho cộng đồng.
 */
export const SimulationSafetyDisclaimer: React.FC<SimulationSafetyDisclaimerProps> = ({
  variant = 'compact',
  className = '',
}) => {
  if (variant === 'banner') {
    return (
      <div
        role="note"
        className={`flex items-start gap-2.5 p-3 rounded-xl bg-amber-950/45 border border-amber-500/45 text-amber-100 text-xs leading-relaxed print:bg-amber-50 print:text-black print:border-amber-600 ${className}`}
      >
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 print:text-amber-700" />
        <span>{SIMULATION_SAFETY_NOTICE}</span>
      </div>
    );
  }

  return (
    <div
      role="note"
      className={`flex items-start gap-1.5 px-2 py-1.5 rounded-lg bg-amber-950/35 border border-amber-500/30 text-[10px] text-amber-200/90 leading-snug ${className}`}
    >
      <ShieldAlert className="w-3 h-3 text-amber-400 shrink-0 mt-0.5" />
      <span>{SIMULATION_SAFETY_NOTICE}</span>
    </div>
  );
};
