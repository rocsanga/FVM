/**
 * FloodRiskControls.tsx
 * Trung Tâm Chỉ Huy Tác Chiến Ngập Lụt & Giám Sát Hạ Tầng Thiết Yếu 3D
 * Tích hợp chuẩn mực theo 4 phân hệ hiện đại:
 * 1. Mô hình ngập nước tự nhiên bám sát lưu vực sông & địa hình đô thị (Hình 1 & 4)
 * 2. Phân hệ Giám sát Hạ tầng Thiết yếu bị uy hiếp kiểu GeoRED / FEMA (Hình 2)
 * 3. Trung tâm Chỉ huy Tác chiến 3D & Thẻ nổi Billboard Badges kiểu Tứ Xuyên (Hình 3)
 * 4. Kế hoạch di dời sơ tán & kết nối Dòng thời gian lũ tương lai Hydrograph (Hình 3 & 4)
 */

import React, { useState } from 'react';
import {
  ShieldAlert,
  Navigation,
  PhoneCall,
  Compass,
  X,
  ShieldCheck,
  GraduationCap,
  Hospital,
  AlertOctagon,
  Clock,
  FileText
} from 'lucide-react';
import { FloodScenario, FloodDepthClass, FloodZoneProperties } from './FloodHazardLayer';
import { EmergencyShelter, EvacuationRoute } from './EvacuationNetworkLayer';
import { FLOOD_BILLBOARD_DATA } from './FloodRiskBillboardLayer';
import { ENABLE_EVACUATION_ROUTE_FEATURE } from '../types/flood.types';
import { SimulationSafetyDisclaimer } from './SimulationSafetyDisclaimer';

interface CriticalPOIItem {
  id: string;
  name: string;
  category: 'hospital' | 'school' | 'severed_road';
  hazard_status: string;
  district: string;
  coords: [number, number];
  elevation_m: number;
  max_depth_m: number;
}

const CRITICAL_POIS: CriticalPOIItem[] = [
  // Y tế
  { id: 'poi_med_01', name: 'Trạm Y Tế Xã Vĩnh Phương', category: 'hospital', hazard_status: 'Nguy cơ ngập thiết bị - Cần di dời', district: 'TP. Nha Trang', coords: [109.148, 12.286], elevation_m: 4.1, max_depth_m: 1.2 },
  { id: 'poi_med_02', name: 'Trạm Y Tế Xã Diên An', category: 'hospital', hazard_status: 'Cô lập đường vào trạm xá', district: 'Diên Khánh', coords: [109.110, 12.249], elevation_m: 6.2, max_depth_m: 0.9 },
  { id: 'poi_med_03', name: 'Bệnh Viện Đa Khoa KV Ninh Sơn', category: 'hospital', hazard_status: 'Vị trí cao ráo (tham khảo) - Trực cấp cứu lũ lụt', district: 'Ninh Sơn', coords: [108.820, 11.750], elevation_m: 38.0, max_depth_m: 0.0 },
  { id: 'poi_med_04', name: 'Trạm Y Tế Phường Đạo Long', category: 'hospital', hazard_status: 'Ngập sân và phòng khám ngoại trú', district: 'TP. Phan Rang', coords: [108.990, 11.568], elevation_m: 3.5, max_depth_m: 0.85 },

  // Trường học
  { id: 'poi_sch_01', name: 'Trường Tiểu học Vĩnh Phương 1', category: 'school', hazard_status: 'Ngập sâu - Báo động khẩn', district: 'TP. Nha Trang', coords: [109.152, 12.282], elevation_m: 3.8, max_depth_m: 1.45 },
  { id: 'poi_sch_02', name: 'Trường THCS Trần Đại Nghĩa (Diên An)', category: 'school', hazard_status: 'Ngập tầng trệt - Cho học sinh nghỉ', district: 'Diên Khánh', coords: [109.115, 12.245], elevation_m: 5.4, max_depth_m: 1.1 },
  { id: 'poi_sch_03', name: 'Trường THPT Trần Hưng Đạo (TX. Ninh Hòa)', category: 'school', hazard_status: 'Ngập sân trường & đường vào', district: 'TX. Ninh Hòa', coords: [109.132, 12.505], elevation_m: 4.8, max_depth_m: 0.75 },
  { id: 'poi_sch_04', name: 'Trường THCS Đạo Long (TP. Phan Rang)', category: 'school', hazard_status: 'Ngập sâu ven Sông Cái', district: 'TP. Phan Rang', coords: [108.985, 11.562], elevation_m: 3.2, max_depth_m: 1.3 },
  { id: 'poi_sch_05', name: 'Trường Tiểu học Phước Nam', category: 'school', hazard_status: 'Ngập cục bộ ven Sông Lu', district: 'Ninh Phước', coords: [108.922, 11.452], elevation_m: 7.5, max_depth_m: 0.6 },

  // Tuyến đường chia cắt
  { id: 'poi_rd_01', name: 'Đoạn QL1A qua Xã Vĩnh Phương (Cầu Bến Gỗ)', category: 'severed_road', hazard_status: 'Giao thông Bắc - Nam chia cắt - Cấm xe', district: 'TP. Nha Trang', coords: [109.160, 12.278], elevation_m: 3.6, max_depth_m: 0.8 },
  { id: 'poi_rd_02', name: 'Tỉnh lộ 2 (Đoạn Cầu Vĩnh Trung - Diên An)', category: 'severed_road', hazard_status: 'Ngập sâu > 1m - Xe máy ô tô không qua được', district: 'Diên Khánh', coords: [109.120, 12.250], elevation_m: 4.9, max_depth_m: 1.15 },
  { id: 'poi_rd_03', name: 'Đường sắt Bắc Nam (Khu gian Lương Sơn - Nha Trang)', category: 'severed_road', hazard_status: 'Nước mấp mé tà vẹt - Phong tỏa tàu hỏa', district: 'TP. Nha Trang', coords: [109.168, 12.290], elevation_m: 5.1, max_depth_m: 0.5 },
  { id: 'poi_rd_04', name: 'Cầu Đạo Long 1 (QL1A Cũ Phan Rang)', category: 'severed_road', hazard_status: 'Nước lũ xiết qua mố cầu - Cấm lưu thông', district: 'TP. Phan Rang', coords: [108.995, 11.565], elevation_m: 3.4, max_depth_m: 1.2 },
  { id: 'poi_rd_05', name: 'Tỉnh lộ 705 (Phước Nam đi Phước Dân)', category: 'severed_road', hazard_status: 'Ngập ngầm tràn Sông Lu', district: 'Ninh Phước', coords: [108.935, 11.470], elevation_m: 6.8, max_depth_m: 0.7 },
];

export interface FloodRiskControlsProps {
  showFloodHazard: boolean;
  onToggleFloodHazard: () => void;
  showEvacNetwork: boolean;
  onToggleEvacNetwork: () => void;
  scenario: FloodScenario;
  onScenarioChange: (s: FloodScenario) => void;
  depthClass: FloodDepthClass;
  onDepthClassChange: (d: FloodDepthClass) => void;
  selectedZone: FloodZoneProperties | null;
  onCloseZone: () => void;
  selectedShelter: EmergencyShelter | null;
  selectedShelterCoords: [number, number] | null;
  onCloseShelter: () => void;
  selectedRoute: EvacuationRoute | null;
  onCloseRoute: () => void;
  onFlyToCoordinates?: (coords: [number, number], zoom?: number) => void;
  onClose?: () => void;
  // Tính năng Mới (Hình 2, 3, 4)
  showBillboards?: boolean;
  onToggleBillboards?: () => void;
  onOpenTimeline?: () => void;
  onOpenSitRep?: () => void;
  timelineExpanded?: boolean;
}

export const FloodRiskControls: React.FC<FloodRiskControlsProps> = ({
  showFloodHazard,
  onToggleFloodHazard,
  showEvacNetwork,
  onToggleEvacNetwork,
  scenario,
  onScenarioChange,
  depthClass,
  onDepthClassChange,
  selectedZone,
  onCloseZone,
  selectedShelter,
  selectedShelterCoords,
  onCloseShelter,
  selectedRoute,
  onCloseRoute,
  onFlyToCoordinates,
  onClose,
  showBillboards = true,
  onToggleBillboards,
  onOpenTimeline,
  onOpenSitRep,
  timelineExpanded = false,
}) => {
  const [activeTab, setActiveTab] = useState<'command' | 'infrastructure' | 'scenarios' | 'shelters'>('command');
  const [infraCategoryFilter, setInfraCategoryFilter] = useState<'all' | 'hospital' | 'school' | 'severed_road'>('all');

  // Danh mục điểm sơ tán nhanh
  const QUICK_SHELTERS = [
    { name: 'ĐH Nha Trang (Đồi Lasan)', coords: [109.20082, 12.26818] as [number, number], cap: 4500, elev: 42, dist: 'TP. Nha Trang' },
    { name: 'Nhà Thi Đấu Thể Thao Khánh Hòa', coords: [109.19285, 12.25332] as [number, number], cap: 4000, elev: 12.5, dist: 'TP. Nha Trang' },
    { name: 'UBND Xã Diên Khánh', coords: [109.09524, 12.25838] as [number, number], cap: 2200, elev: 24.5, dist: 'Huyện Diên Khánh' },
    { name: 'Đồi Ninh Hiệp (TT Văn Hóa)', coords: [109.12548, 12.51232] as [number, number], cap: 3000, elev: 28, dist: 'TX. Ninh Hòa' },
    { name: 'Nhà Thi Đấu Thể Thao Phan Rang', coords: [109.00982, 11.57214] as [number, number], cap: 5000, elev: 22, dist: 'TP. Phan Rang - Tháp Chàm' },
    { name: 'CĐ Sư Phạm (Đồi Đô Vinh)', coords: [108.97524, 11.59542] as [number, number], cap: 3200, elev: 35, dist: 'TP. Phan Rang - Tháp Chàm' },
    { name: 'UBND Xã Ninh Hải', coords: [109.03542, 11.60524] as [number, number], cap: 2000, elev: 26.5, dist: 'Huyện Ninh Hải' },
  ];

  const filteredInfras = CRITICAL_POIS.filter((p) => {
    if (infraCategoryFilter === 'all') return true;
    return p.category === infraCategoryFilter;
  });

  return (
    <>
      {/* ── CARD CHI TIẾT ĐIỂM TRÚ ẨN (KHI CLICK SHELTER) ── */}
      {selectedShelter && (
        <div className={`fixed ${timelineExpanded ? 'bottom-28' : 'bottom-16'} left-2.5 right-2.5 sm:right-auto sm:left-4 z-50 sm:max-w-sm w-auto sm:w-full max-h-[62dvh] overflow-y-auto bg-slate-900/95 backdrop-blur-md border border-emerald-500/60 rounded-3xl p-4 shadow-2xl text-slate-100 space-y-3 animate-in fade-in slide-in-from-left duration-200`}>
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-amber-300 font-bold uppercase tracking-wider block">
                  Điểm Trú Ẩn Tham Khảo (Mô Hình)
                </span>
                <h4 className="text-xs font-bold text-white truncate">{selectedShelter.name}</h4>
              </div>
            </div>
            <button
              onClick={onCloseShelter}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2 text-xs">
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/60">
                <span className="text-[10px] text-slate-400 block">Sức Chứa Tiếp Nhận</span>
                <span className="text-base font-bold font-mono text-emerald-300">
                  {selectedShelter.capacity_people.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-400 block">người</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/60">
                <span className="text-[10px] text-slate-400 block">Cao Trình Tuyệt Đối</span>
                <span className="text-base font-bold font-mono text-cyan-300">
                  +{selectedShelter.elevation_safe_m}m
                </span>
                <span className="text-[10px] text-slate-400 block">AMSL (Tham khảo)</span>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-400">Địa chỉ:</span>
                <span className="text-slate-200 font-medium text-right">{selectedShelter.address}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Địa bàn:</span>
                <span className="text-cyan-300 font-semibold">{selectedShelter.district} (Khánh Hòa)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Trang bị:</span>
                <span className="text-emerald-300 font-medium text-right">{selectedShelter.supplies}</span>
              </div>
            </div>

            {/* Hotline gọi khẩn cấp */}
            <div className="flex items-center justify-between p-2.5 bg-emerald-950/60 border border-emerald-600/60 rounded-xl">
              <div className="flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-emerald-400 animate-bounce" />
                <div>
                  <span className="text-[10px] text-slate-400 block">Đường Dây Nóng Cứu Hộ:</span>
                  <span className="font-mono font-bold text-white text-xs">{selectedShelter.contact_phone}</span>
                </div>
              </div>
              <a
                href={`tel:${selectedShelter.contact_phone}`}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition"
              >
                Gọi Ngay
              </a>
            </div>
          </div>

          {selectedShelterCoords && onFlyToCoordinates && (
            <button
              onClick={() => onFlyToCoordinates(selectedShelterCoords, 14)}
              className="w-full py-2 rounded-xl bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/50 text-xs font-semibold text-emerald-300 flex items-center justify-center gap-1.5 transition"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Bay 3D Đến Điểm Trú Ẩn Này</span>
            </button>
          )}
          <SimulationSafetyDisclaimer variant="compact" />
        </div>
      )}

      {/* ── CARD CHI TIẾT VÙNG NGẬP (KHI CLICK VÙNG NGẬP) ── */}
      {selectedZone && (
        <div className={`fixed ${timelineExpanded ? 'bottom-28' : 'bottom-16'} left-2.5 right-2.5 sm:right-auto sm:left-4 z-50 sm:max-w-sm w-auto sm:w-full max-h-[62dvh] overflow-y-auto bg-slate-900/95 backdrop-blur-md border border-cyan-500/60 rounded-3xl p-4 shadow-2xl text-slate-100 space-y-3 animate-in fade-in slide-in-from-left duration-200`}>
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-400">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-cyan-400 font-bold uppercase tracking-wider block">
                  Phân Vùng Ngập Chu Kỳ {selectedZone.return_period} Năm (P={selectedZone.probability_pct}%)
                </span>
                <h4 className="text-xs font-bold text-white truncate">{selectedZone.name}</h4>
              </div>
            </div>
            <button
              onClick={onCloseZone}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2 text-xs">
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/60">
                <span className="text-[10px] text-slate-400 block">Độ Sâu Ngập</span>
                <span className="text-sm font-bold font-mono text-cyan-300">{selectedZone.depth_range_m}</span>
                <span className="text-[10px] text-slate-400 block">Cấp {selectedZone.depth_class}</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/60">
                <span className="text-[10px] text-slate-400 block">Diện Tích Ngập</span>
                <span className="text-sm font-bold font-mono text-cyan-300">{selectedZone.inundated_area_km2} km²</span>
                <span className="text-[10px] text-slate-400 block">Lưu vực {selectedZone.basin}</span>
              </div>
            </div>

            <div className="p-2.5 bg-slate-950/60 rounded-xl border border-slate-800 flex justify-between items-center text-xs">
              <span className="text-slate-400">Dân số vùng ảnh hưởng:</span>
              <span className="font-mono font-bold text-red-400">{selectedZone.affected_population.toLocaleString()} người</span>
            </div>
          </div>
        </div>
      )}

      {/* ── CARD CHI TIẾT TUYẾN ĐƯỜNG SƠ TÁN ── */}
      {ENABLE_EVACUATION_ROUTE_FEATURE && selectedRoute && (
        <div className={`fixed ${timelineExpanded ? 'bottom-28' : 'bottom-16'} left-2.5 right-2.5 sm:right-auto sm:left-4 z-50 sm:max-w-sm w-auto sm:w-full max-h-[62dvh] overflow-y-auto bg-slate-900/95 backdrop-blur-md border border-cyan-500/60 rounded-3xl p-4 shadow-2xl text-slate-100 space-y-3 animate-in fade-in slide-in-from-left duration-200`}>
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Navigation className="w-5 h-5 text-cyan-400" />
              <h4 className="text-xs font-bold text-white truncate">{selectedRoute.name}</h4>
            </div>
            <button
              onClick={onCloseRoute}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-800">
              <span className="text-slate-400">Điểm xuất phát:</span>
              <span className="text-slate-200 font-medium">{selectedRoute.origin}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800">
              <span className="text-slate-400">Điểm đến tham khảo:</span>
              <span className="text-emerald-300 font-semibold">{selectedRoute.destination}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800">
              <span className="text-slate-400">Cự ly sơ tán:</span>
              <span className="font-mono text-cyan-300 font-bold">{selectedRoute.distance_km} km</span>
            </div>
          </div>
        </div>
      )}

      {/* ── FLOATING PANEL ĐIỀU KHIỂN CHÍNH (GIAI ĐOẠN MỚI: CHỈ HUY TÁC CHIẾN 3D) ── */}
      <div className="relative w-full max-w-[24rem] sm:w-96 max-h-[calc(100dvh-10.5rem)] flex flex-col bg-slate-950/95 backdrop-blur-xl border border-cyan-500/50 rounded-3xl p-3.5 sm:p-4 shadow-2xl text-slate-100 space-y-3 select-none">
        {/* Header Tác Chiến */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-br from-cyan-500/25 to-blue-600/30 border border-cyan-400/50 shadow-md shadow-cyan-500/20">
              <ShieldAlert className="w-4 h-4 text-cyan-300" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-xs font-bold text-white tracking-wide uppercase">
                  Chỉ Huy Ngập Lụt & Hạ Tầng
                </h3>
                <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-600 font-mono font-bold animate-pulse">
                  3D TÁC CHIẾN
                </span>
              </div>
              <p className="text-[10px] text-slate-400">Hệ thống giám sát theo chuẩn GeoRED & Tứ Xuyên</p>
            </div>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
              title="Đóng bảng chỉ huy"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* 4 Tabs Điều Hành Chuyên Nghiệp */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-900/90 border border-slate-800 text-[10px] font-medium">
          <button
            onClick={() => setActiveTab('command')}
            className={`py-1.5 rounded-xl transition text-center ${
              activeTab === 'command'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Chỉ Huy 3D
          </button>
          <button
            onClick={() => setActiveTab('infrastructure')}
            className={`py-1.5 rounded-xl transition text-center ${
              activeTab === 'infrastructure'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Hạ Tầng ({CRITICAL_POIS.length})
          </button>
          <button
            onClick={() => setActiveTab('scenarios')}
            className={`py-1.5 rounded-xl transition text-center ${
              activeTab === 'scenarios'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Vùng Ngập
          </button>
          <button
            onClick={() => setActiveTab('shelters')}
            className={`py-1.5 rounded-xl transition text-center ${
              activeTab === 'shelters'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Trú Ẩn ({QUICK_SHELTERS.length})
          </button>
        </div>

        {/* Nội dung có thanh cuộn tinh tế */}
        <div className="overflow-y-auto pr-1 space-y-3 flex-1 scrollbar-thin scrollbar-thumb-slate-800">
          {/* ════════ TAB 1: CHỈ HUY TÁC CHIẾN 3D (HÌNH 3 TỨ XUYÊN) ════════ */}
          {activeTab === 'command' && (
            <div className="space-y-3 animate-in fade-in duration-150">
              {/* Thẻ KPI Chỉ Huy Tác Chiến */}
              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="p-2.5 rounded-2xl bg-slate-900/90 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-medium">Diện Tích Ngập Toàn Tỉnh</span>
                  <span className="text-base font-extrabold text-cyan-300 font-mono">45.86 km²</span>
                  <span className="text-[9px] text-cyan-500 block">6 Vùng trọng điểm</span>
                </div>
                <div className="p-2.5 rounded-2xl bg-slate-900/90 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-medium">Dân Số Vùng Nguy Hiểm</span>
                  <span className="text-base font-extrabold text-rose-400 font-mono">57.900</span>
                  <span className="text-[9px] text-rose-500 block">Cần sẵn sàng sơ tán</span>
                </div>
              </div>

              {/* 3 Chỉ số phụ */}
              <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800/80">
                  <span className="text-slate-400 block">Hạ tầng uy hiếp</span>
                  <span className="font-bold text-amber-300 font-mono text-xs">14 Điểm</span>
                </div>
                <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800/80">
                  <span className="text-slate-400 block">Giao thông cắt</span>
                  <span className="font-bold text-rose-400 font-mono text-xs">5 Tuyến</span>
                </div>
                <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800/80">
                  <span className="text-slate-400 block">Sức chứa tham khảo</span>
                  <span className="font-bold text-emerald-300 font-mono text-xs">27.300</span>
                </div>
              </div>

              {/* Switch bật/tắt Thẻ Nổi 3D Billboard */}
              <div className="p-2 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                  <span className="text-slate-200 font-semibold">Thẻ Nổi 3D Billboard</span>
                </div>
                {onToggleBillboards && (
                  <button
                    onClick={onToggleBillboards}
                    className={`px-3 py-1 rounded-xl text-[10px] font-bold transition ${
                      showBillboards ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {showBillboards ? 'ĐANG BẬT' : 'ĐÃ TẮT'}
                  </button>
                )}
              </div>

              {/* Danh sách 6 Vùng ngập trọng điểm (Click FlyTo) */}
              <div className="space-y-1.5">
                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex justify-between">
                  <span>6 Rốn Lũ & Cửa Sông Trọng Điểm:</span>
                  <span className="text-cyan-400">Click để Bay 3D</span>
                </div>
                <div className="space-y-1">
                  {FLOOD_BILLBOARD_DATA.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => onFlyToCoordinates && onFlyToCoordinates(item.coords, 13.8)}
                      className="p-2 rounded-xl bg-slate-900/60 hover:bg-slate-850 border border-slate-800/80 hover:border-cyan-500/50 cursor-pointer transition flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span>{item.name}</span>
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
                            +{item.depth_m}m
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {item.area_km2} km² • {item.affected_pop.toLocaleString()} dân ({item.river_basin})
                        </div>
                      </div>
                      <Compass className="w-4 h-4 text-cyan-400 opacity-60 hover:opacity-100" />
                    </div>
                  ))}
                </div>
              </div>

              {/* 2 Phím Chức Năng Tác Chiến */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                {onOpenTimeline && (
                  <button
                    onClick={onOpenTimeline}
                    className="py-2 px-3 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-cyan-950 transition"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Timeline Lũ (+24h)</span>
                  </button>
                )}
                {onOpenSitRep && (
                  <button
                    onClick={onOpenSitRep}
                    className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                  >
                    <FileText className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Báo Cáo SitRep</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ════════ TAB 2: HẠ TẦNG THIẾT YẾU BỊ NGUY CẤP (HÌNH 2 GEORED) ════════ */}
          {activeTab === 'infrastructure' && (
            <div className="space-y-3 animate-in fade-in duration-150">
              {/* Lọc loại hạ tầng */}
              <div className="grid grid-cols-4 gap-1 text-[10px]">
                <button
                  onClick={() => setInfraCategoryFilter('all')}
                  className={`p-1.5 rounded-lg border font-semibold transition ${
                    infraCategoryFilter === 'all'
                      ? 'bg-cyan-600 text-white border-cyan-400'
                      : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}
                >
                  Tất cả ({CRITICAL_POIS.length})
                </button>
                <button
                  onClick={() => setInfraCategoryFilter('hospital')}
                  className={`p-1.5 rounded-lg border font-semibold flex items-center justify-center gap-1 transition ${
                    infraCategoryFilter === 'hospital'
                      ? 'bg-rose-600 text-white border-rose-400'
                      : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}
                >
                  <Hospital className="w-3 h-3 text-rose-400" />
                  <span>Y tế (4)</span>
                </button>
                <button
                  onClick={() => setInfraCategoryFilter('school')}
                  className={`p-1.5 rounded-lg border font-semibold flex items-center justify-center gap-1 transition ${
                    infraCategoryFilter === 'school'
                      ? 'bg-blue-600 text-white border-blue-400'
                      : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}
                >
                  <GraduationCap className="w-3 h-3 text-blue-400" />
                  <span>Trường (5)</span>
                </button>
                <button
                  onClick={() => setInfraCategoryFilter('severed_road')}
                  className={`p-1.5 rounded-lg border font-semibold flex items-center justify-center gap-1 transition ${
                    infraCategoryFilter === 'severed_road'
                      ? 'bg-amber-600 text-white border-amber-400'
                      : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}
                >
                  <AlertOctagon className="w-3 h-3 text-amber-400" />
                  <span>Đường (5)</span>
                </button>
              </div>

              {/* Danh sách cơ sở hạ tầng thiết yếu */}
              <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1 scrollbar-thin">
                {filteredInfras.map((poi) => {
                  const icon =
                    poi.category === 'hospital' ? (
                      <Hospital className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    ) : poi.category === 'school' ? (
                      <GraduationCap className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertOctagon className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    );

                  const badgeColor =
                    poi.category === 'hospital'
                      ? 'border-rose-500/40 bg-rose-950/40 text-rose-300'
                      : poi.category === 'school'
                      ? 'border-blue-500/40 bg-blue-950/40 text-blue-300'
                      : 'border-amber-500/40 bg-amber-950/40 text-amber-300';

                  return (
                    <div
                      key={poi.id}
                      onClick={() => onFlyToCoordinates && onFlyToCoordinates(poi.coords, 14.2)}
                      className="p-2.5 rounded-2xl bg-slate-900/80 hover:bg-slate-850 border border-slate-800 hover:border-cyan-500/50 cursor-pointer transition space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          {icon}
                          <div>
                            <h4 className="text-xs font-bold text-white leading-tight">{poi.name}</h4>
                            <span className="text-[10px] text-slate-400">{poi.district}</span>
                          </div>
                        </div>
                        <Compass className="w-4 h-4 text-cyan-400 opacity-60 shrink-0 mt-0.5" />
                      </div>

                      <div className="flex items-center justify-between text-[10px] pt-1 border-t border-slate-800/60">
                        <span className={`px-2 py-0.5 rounded-md border font-semibold text-[9px] ${badgeColor}`}>
                          {poi.hazard_status}
                        </span>
                        <span className="font-mono text-cyan-300 font-bold">
                          Ngập: +{poi.max_depth_m}m
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ════════ TAB 3: KỊCH BẢN CHU KỲ LŨ (HÌNH 1 & 4) ════════ */}
          {activeTab === 'scenarios' && (
            <div className="space-y-3 pt-1">
              {/* Switch Chính: Bật/Tắt Lớp Ngập (& Tuyến Sơ Tán khi được bật) */}
              <div className={`grid ${ENABLE_EVACUATION_ROUTE_FEATURE ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
                <button
                  onClick={onToggleFloodHazard}
                  className={`py-2 px-3 rounded-2xl text-xs font-semibold border flex items-center justify-center gap-2 transition ${
                    showFloodHazard
                      ? 'bg-cyan-600/30 border-cyan-400 text-cyan-200 shadow-md shadow-cyan-950'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Vùng Ngập ({showFloodHazard ? 'Bật' : 'Tắt'})</span>
                </button>

                {ENABLE_EVACUATION_ROUTE_FEATURE && (
                  <button
                    onClick={onToggleEvacNetwork}
                    className={`py-2 px-3 rounded-2xl text-xs font-semibold border flex items-center justify-center gap-2 transition ${
                      showEvacNetwork
                        ? 'bg-emerald-600/30 border-emerald-400 text-emerald-200 shadow-md shadow-emerald-950'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <Navigation className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Tuyến Sơ Tán ({showEvacNetwork ? 'Bật' : 'Tắt'})</span>
                  </button>
                )}
              </div>

              {/* Lựa chọn Kịch bản chu kỳ */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-medium block">
                  Chọn Chu Kỳ Lặp Lũ (Return Period):
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {(['all', 10, 50, 100] as const).map((sc) => (
                    <button
                      key={sc}
                      onClick={() => onScenarioChange(sc)}
                      className={`py-1.5 rounded-xl text-[11px] font-semibold border transition ${
                        scenario === sc
                          ? sc === 100
                            ? 'bg-red-600/40 border-red-400 text-red-200 font-bold shadow'
                            : sc === 50
                              ? 'bg-orange-600/40 border-orange-400 text-orange-200 font-bold shadow'
                              : sc === 10
                                ? 'bg-sky-600/40 border-sky-400 text-sky-200 font-bold shadow'
                                : 'bg-cyan-600/40 border-cyan-400 text-cyan-200 font-bold shadow'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      {sc === 'all' ? 'Tất cả' : `${sc} Năm`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Lọc theo Cấp Độ Sâu */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-medium block">
                  Phân Loại Mức Độ Ngập (Water Depth):
                </label>
                <div className="grid grid-cols-3 gap-1 text-[10px]">
                  <button
                    onClick={() => onDepthClassChange(depthClass === 'low' ? 'all' : 'low')}
                    className={`p-1.5 rounded-lg border text-center transition ${
                      depthClass === 'low'
                        ? 'bg-sky-500/30 border-sky-400 text-sky-200 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <span className="block font-bold">&lt; 0.5m</span>
                    <span className="text-[9px] text-slate-400">Ngập nhẹ</span>
                  </button>

                  <button
                    onClick={() => onDepthClassChange(depthClass === 'medium' ? 'all' : 'medium')}
                    className={`p-1.5 rounded-lg border text-center transition ${
                      depthClass === 'medium'
                        ? 'bg-amber-500/30 border-amber-400 text-amber-200 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <span className="block font-bold">0.5 - 1.5m</span>
                    <span className="text-[9px] text-slate-400">Trung bình</span>
                  </button>

                  <button
                    onClick={() => onDepthClassChange(depthClass === 'high' ? 'all' : 'high')}
                    className={`p-1.5 rounded-lg border text-center transition ${
                      depthClass === 'high'
                        ? 'bg-red-500/30 border-red-400 text-red-200 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <span className="block font-bold">&gt; 1.5m</span>
                    <span className="text-[9px] text-slate-400">Khẩn cấp</span>
                  </button>
                </div>
              </div>

              {/* Chú giải gradient nước ngập */}
              <div className="p-2.5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-1.5 text-[10px]">
                <span className="text-slate-400 font-semibold block uppercase tracking-wider">
                  Thang Màu Ngập Nước Tự Nhiên (Topobathy):
                </span>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#38bdf8]" />
                      <span>Xanh lơ (&lt; 0.5m)</span>
                    </span>
                    <span className="text-slate-400">Ngập nhẹ bãi tràn</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#0284c7]" />
                      <span>Xanh lam (0.5 - 1.5m)</span>
                    </span>
                    <span className="text-slate-400">Ngập sâu chia cắt</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#1e3a8a]" />
                      <span>Xanh thẫm (&gt; 1.5m)</span>
                    </span>
                    <span className="text-slate-400">Vùng nguy hiểm khẩn cấp</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ════════ TAB 4: ĐIỂM TRÚ ẨN AN TOÀN & SƠ TÁN ════════ */}
          {activeTab === 'shelters' && (
            <div className="space-y-2 pt-1 animate-in fade-in duration-150">
              <span className="text-[10px] text-slate-400 font-medium block">
                Danh sách {QUICK_SHELTERS.length} Điểm Trú Ẩn Cao Ráo Tiếp Nhận Sơ Tán:
              </span>
              <div className="space-y-1.5">
                {QUICK_SHELTERS.map((s, idx) => (
                  <div
                    key={idx}
                    className="p-2 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-emerald-500/50 transition flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{s.name}</span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {s.dist} • Cao độ +{s.elev}m
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-mono text-emerald-300 font-bold block">
                        {s.cap.toLocaleString()}
                      </span>
                      <span className="text-[9px] text-slate-500">chỗ</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
