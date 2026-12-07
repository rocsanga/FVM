import React from 'react';

export type DataProvenanceStatus = 'measured' | 'model_forecast' | 'simulated';

const STATUS_META: Record<
  DataProvenanceStatus,
  { label: string; className: string; title: string }
> = {
  measured: {
    label: 'Dữ liệu đo',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    title: 'Số liệu đo đạc hoặc danh mục vị trí thực tế đã kiểm chứng',
  },
  model_forecast: {
    label: 'Dự báo mô hình',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    title: 'Đầu ra từ mô hình khí tượng số (Open-Meteo ECMWF/GFS/ICON)',
  },
  simulated: {
    label: 'Mô phỏng giả lập',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    title: 'Kết quả mô phỏng kịch bản hoặc tham số ước lượng chưa qua hiệu chỉnh thực đo',
  },
};

export interface DataStatusBadgeProps {
  status: DataProvenanceStatus;
  customLabel?: string;
  className?: string;
}

/** Nhãn minh bạch nguồn gốc dữ liệu gắn trực tiếp cạnh các chỉ số hiển thị. */
export const DataStatusBadge: React.FC<DataStatusBadgeProps> = ({
  status,
  customLabel,
  className = '',
}) => {
  const meta = STATUS_META[status];
  return (
    <span
      title={meta.title}
      className={`inline-flex items-center px-1.5 py-0.5 rounded-md border text-[10px] font-semibold tracking-tight whitespace-nowrap ${meta.className} ${className}`}
    >
      {customLabel ?? meta.label}
    </span>
  );
};
