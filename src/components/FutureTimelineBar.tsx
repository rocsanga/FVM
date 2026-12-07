/**
 * FutureTimelineBar.tsx
 * Thanh Công Cụ Dòng Thời Gian Lũ Tương Lai Thu Gọn (Collapsible Future Timeline Bar)
 * Phục vụ phân hệ Thủy văn 3D FVM:
 * - Tua thời gian tương lai T0 -> +72h (3 ngày tới)
 * - Tự động mô phỏng mực nước sông dâng lên (tăng lên), đạt đỉnh lũ, tràn vào khu dân cư và rút cạn (giảm đi)
 * - Nút Play/Pause, tua tốc độ 1x, 2x, 5x
 * - Công tắc Đối chiếu Vệ tinh Radar Sentinel-1 SAR & MNDWI
 * - Biểu đồ thủy văn Hydrograph mini
 */

import React from 'react';
import { WindyForecastTimelineBar } from './WindyForecastTimelineBar';
import type { FloodScenarioParams } from '../services/hydroFloodSpreadEngine';

export { WindyForecastTimelineBar };

export interface TimelineDataPoint {
  hour: number;
  label: string;
  stage: string;
  phase?: 'past' | 'now' | 'future';
  discharge_m3s: number;
  water_rise_m: number;
  is_overflow: boolean;
  affected_pop: number;
  inundated_ha: number;
  status_vn: string;
  color: string;
}

export const TIMELINE_STAGES: TimelineDataPoint[] = [
  {
    hour: -24,
    label: '-24h',
    stage: 'Mưa diện rộng bắt đầu (Quá khứ)',
    phase: 'past',
    discharge_m3s: 620,
    water_rise_m: -0.35,
    is_overflow: false,
    affected_pop: 0,
    inundated_ha: 0,
    status_vn: 'Mưa rào xuất hiện tại thượng nguồn Khánh Vĩnh, Đa Nhim. Đất bắt đầu tích ẩm.',
    color: '#64748b'
  },
  {
    hour: -12,
    label: '-12h',
    stage: 'Đất bão hòa & Nước suối dâng',
    phase: 'past',
    discharge_m3s: 820,
    water_rise_m: -0.1,
    is_overflow: false,
    affected_pop: 0,
    inundated_ha: 0,
    status_vn: 'Lượng mưa tích lũy 12h đạt 65mm, dòng chảy mặt hình thành, suối nhánh dồn nước.',
    color: '#94a3b8'
  },
  {
    hour: -3,
    label: '-3h',
    stage: 'Lũ cận kề lòng dẫn',
    phase: 'past',
    discharge_m3s: 980,
    water_rise_m: 0.1,
    is_overflow: false,
    affected_pop: 0,
    inundated_ha: 0,
    status_vn: 'Quan trắc 12 trạm ghi nhận lưu lượng tăng nhanh, chuẩn bị vượt mức cơ sở.',
    color: '#0284c7'
  },
  {
    hour: 0,
    label: 'T0 (Hiện Tại)',
    stage: 'Lưu lượng bình thường & Đồng hóa',
    phase: 'now',
    discharge_m3s: 1088,
    water_rise_m: 0.0,
    is_overflow: false,
    affected_pop: 0,
    inundated_ha: 0,
    status_vn: 'Thời điểm hiện tại - Đồng hóa số liệu quan trắc trạm cảm biến & hiệu chỉnh dự báo',
    color: '#38bdf8'
  },
  {
    hour: 1,
    label: '+1h',
    stage: 'Nghẽn tiêu thoát đô thị',
    phase: 'future',
    discharge_m3s: 1220,
    water_rise_m: 0.35,
    is_overflow: false,
    affected_pop: 450,
    inundated_ha: 35,
    status_vn: 'Nước dâng nhanh tại các điểm trũng đô thị Nha Trang, Phan Rang',
    color: '#38bdf8'
  },
  {
    hour: 3,
    label: '+3h',
    stage: 'Mưa to thượng nguồn',
    phase: 'future',
    discharge_m3s: 1380,
    water_rise_m: 0.85,
    is_overflow: false,
    affected_pop: 1200,
    inundated_ha: 95,
    status_vn: 'Dòng lũ suối nhánh Khánh Vĩnh, Bác Ái đổ dồn về sông chính',
    color: '#0ea5e9'
  },
  {
    hour: 6,
    label: '+6h',
    stage: 'Đầy lòng dẫn (BĐ 1)',
    phase: 'future',
    discharge_m3s: 1840,
    water_rise_m: 1.65,
    is_overflow: false,
    affected_pop: 4800,
    inundated_ha: 260,
    status_vn: 'Mép nước chạm đỉnh gờ bờ kè, đầy lòng dẫn, ngập ngầm tràn',
    color: '#eab308'
  },
  {
    hour: 12,
    label: '+12h',
    stage: 'Bắt đầu tràn đê (BĐ 2)',
    phase: 'future',
    discharge_m3s: 2420,
    water_rise_m: 2.75,
    is_overflow: true,
    affected_pop: 24500,
    inundated_ha: 680,
    status_vn: 'Nước tràn đê Diên Khánh & bãi bồi Vĩnh Phương, chia cắt đường',
    color: '#f97316'
  },
  {
    hour: 24,
    label: '+24h',
    stage: 'Đỉnh lũ lịch sử (BĐ 3+)',
    phase: 'future',
    discharge_m3s: 3250,
    water_rise_m: 4.20,
    is_overflow: true,
    affected_pop: 142600,
    inundated_ha: 2150,
    status_vn: 'Đỉnh lũ toàn diện kết hợp triều cường vùng cửa biển',
    color: '#ef4444'
  },
  {
    hour: 36,
    label: '+36h',
    stage: 'Lũ duy trì cao (Xả hồ)',
    phase: 'future',
    discharge_m3s: 2780,
    water_rise_m: 3.3,
    is_overflow: true,
    affected_pop: 118000,
    inundated_ha: 1720,
    status_vn: 'Lũ đạt ngưỡng bão hòa, hồ Đá Bàn & Suối Dầu xả tràn',
    color: '#ea580c'
  },
  {
    hour: 48,
    label: '+48h',
    stage: 'Nước rút dần (BĐ 2)',
    phase: 'future',
    discharge_m3s: 1950,
    water_rise_m: 1.9,
    is_overflow: true,
    affected_pop: 48200,
    inundated_ha: 840,
    status_vn: 'Nước rút khỏi các tuyến đường cao, còn ngập vùng rốn trũng',
    color: '#ca8a04'
  },
  {
    hour: 72,
    label: '+72h',
    stage: 'Nước rút về lòng dẫn (mô phỏng)',
    phase: 'future',
    discharge_m3s: 1150,
    water_rise_m: 0.3,
    is_overflow: false,
    affected_pop: 0,
    inundated_ha: 0,
    status_vn: 'Nước rút hoàn toàn trở về lòng sông khuyết sâu',
    color: '#22c55e'
  }
];

export interface FutureTimelineBarProps {
  currentHour: number;
  onChangeHour: (hour: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  playSpeed: 1 | 2 | 5;
  onChangeSpeed: (speed: 1 | 2 | 5) => void;
  showSatelliteCompare: boolean;
  onToggleSatelliteCompare: () => void;
  onClose: () => void;
  // Mở rộng Sprint 2
  showVectors?: boolean;
  onToggleVectors?: () => void;
  showRainGrid?: boolean;
  onToggleRainGrid?: () => void;
  showInfra?: boolean;
  onToggleInfra?: () => void;
  onOpenForecastModal?: () => void;
  onOpenWhatIfModal?: () => void;
  showElevationHUD?: boolean;
  onMinimizedChange?: (minimized: boolean) => void;
  scenarioParams?: FloodScenarioParams;
  onToggleFloodMode?: () => void;
}

export const FutureTimelineBar: React.FC<FutureTimelineBarProps> = (props) => {
  return <WindyForecastTimelineBar {...props} />;
};

export default FutureTimelineBar;
