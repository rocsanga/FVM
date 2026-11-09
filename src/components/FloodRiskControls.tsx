/**
 * FloodRiskControls.tsx
 * Bảng Điều Khiển Phân Vùng Rủi Ro Ngập Lụt & Tuyến Sơ Tán Khẩn Cấp (Giai đoạn 6)
 */

import React, { useState } from 'react';
import {
  ShieldAlert,
  Navigation,
  PhoneCall,
  Compass,
  X,
  AlertTriangle,
  ShieldCheck
} from 'lucide-react';
import { FloodScenario, FloodDepthClass, FloodZoneProperties } from './FloodHazardLayer';
import { EmergencyShelter, EvacuationRoute } from './EvacuationNetworkLayer';

interface FloodRiskControlsProps {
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
}) => {
  const [activeTab, setActiveTab] = useState<'scenarios' | 'shelters'>('scenarios');

  // Danh mục điểm sơ tán nhanh
  const QUICK_SHELTERS = [
    { name: 'ĐH Nha Trang (Đồi Lasan)', coords: [109.202, 12.268] as [number, number], cap: 4500, elev: 42, dist: 'TP. Nha Trang' },
    { name: 'UBND Huyện Diên Khánh', coords: [109.095, 12.258] as [number, number], cap: 2200, elev: 24.5, dist: 'Diên Khánh' },
    { name: 'Đồi Ninh Hiệp (TT Văn Hóa)', coords: [109.125, 12.512] as [number, number], cap: 3000, elev: 28, dist: 'Ninh Hòa' },
    { name: 'Nhà Thi Đấu Tỉnh Ninh Thuận', coords: [108.992, 11.575] as [number, number], cap: 5000, elev: 22, dist: 'Phan Rang' },
    { name: 'CĐ Sư Phạm Ninh Thuận', coords: [108.975, 11.595] as [number, number], cap: 3200, elev: 35, dist: 'Phan Rang' },
    { name: 'UBND Huyện Ninh Hải', coords: [109.035, 11.605] as [number, number], cap: 2000, elev: 26.5, dist: 'Ninh Hải' },
  ];

  return (
    <>
      {/* ── CARD CHI TIẾT ĐIỂM TRÚ ẨN (KHI CLICK SHELTER) ── */}
      {selectedShelter && (
        <div className="absolute bottom-20 left-4 z-30 max-w-sm w-full bg-slate-900/95 backdrop-blur-md border border-emerald-500/60 rounded-3xl p-4 shadow-2xl text-slate-100 space-y-3 animate-in fade-in slide-in-from-left duration-200">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider block">
                  Điểm Trú Ẩn An Toàn Khẩn Cấp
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
                <span className="text-[10px] text-slate-400 block">AMSL (An toàn)</span>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-400">Địa chỉ:</span>
                <span className="text-slate-200 font-medium text-right">{selectedShelter.address}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Địa bàn:</span>
                <span className="text-cyan-300 font-semibold">{selectedShelter.district} ({selectedShelter.province === 'Khanh Hoa' ? 'Khánh Hòa' : 'Ninh Thuận'})</span>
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
        </div>
      )}

      {/* ── CARD CHI TIẾT VÙNG NGẬP (KHI CLICK VÙNG NGẬP) ── */}
      {selectedZone && (
        <div className="absolute bottom-20 left-4 z-30 max-w-sm w-full bg-slate-900/95 backdrop-blur-md border border-amber-500/60 rounded-3xl p-4 shadow-2xl text-slate-100 space-y-3 animate-in fade-in slide-in-from-left duration-200">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-400">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider block">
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
                <span className="text-sm font-bold font-mono text-amber-300">{selectedZone.depth_range_m}</span>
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

            <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-800/40 text-[11px] text-amber-200/90 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Yêu cầu các hộ dân ven sông chủ động di chuyển tài sản lên cao và theo dõi các tuyến sơ tán khẩn cấp kết nối đến điểm trú ẩn an toàn gần nhất.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ── CARD CHI TIẾT TUYẾN ĐƯỜNG SƠ TÁN ── */}
      {selectedRoute && (
        <div className="absolute bottom-20 left-4 z-30 max-w-sm w-full bg-slate-900/95 backdrop-blur-md border border-cyan-500/60 rounded-3xl p-4 shadow-2xl text-slate-100 space-y-3 animate-in fade-in slide-in-from-left duration-200">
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
              <span className="text-slate-400">Điểm đến an toàn:</span>
              <span className="text-emerald-300 font-semibold">{selectedRoute.destination}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800">
              <span className="text-slate-400">Cự ly sơ tán:</span>
              <span className="font-mono text-cyan-300 font-bold">{selectedRoute.distance_km} km</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800">
              <span className="text-slate-400">Chênh lệch cao độ:</span>
              <span className="font-mono text-amber-300">{selectedRoute.elevation_profile}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-400">Độ ưu tiên:</span>
              <span className="px-2 py-0.5 rounded bg-red-950 text-red-300 font-bold font-mono text-[10px] border border-red-700">
                {selectedRoute.priority}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ── FLOATING PANEL ĐIỀU KHIỂN CHÍNH (GIAI ĐOẠN 6) ── */}
      <div className="absolute top-20 left-4 z-20 w-80 sm:w-88 bg-slate-950/95 backdrop-blur-md border border-cyan-500/40 rounded-3xl p-4 shadow-2xl text-slate-100 space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-br from-cyan-500/20 to-emerald-500/20 border border-cyan-500/40">
              <ShieldAlert className="w-4 h-4 text-cyan-300" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-xs font-bold text-white tracking-wide uppercase">
                  Rủi Ro Ngập & Tuyến Sơ Tán
                </h3>
                <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-700 font-mono">
                  Giai Đoạn 6
                </span>
              </div>
              <p className="text-[10px] text-slate-400">Phân vùng chu kỳ 10y - 50y - 100y & Trú ẩn</p>
            </div>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
              title="Đóng bảng phân vùng ngập"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* 2 Switch Chính: Bật/Tắt Lớp Ngập & Tuyến Sơ Tán */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onToggleFloodHazard}
            className={`py-2 px-3 rounded-2xl text-xs font-semibold border flex items-center justify-center gap-2 transition ${
              showFloodHazard
                ? 'bg-amber-600/30 border-amber-400 text-amber-200 shadow-md shadow-amber-950'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
            <span>Vùng Ngập ({showFloodHazard ? 'Bật' : 'Tắt'})</span>
          </button>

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
        </div>

        {/* Tab chuyển đổi kịch bản / danh sách điểm trú ẩn */}
        <div className="flex border-b border-slate-800 text-xs">
          <button
            onClick={() => setActiveTab('scenarios')}
            className={`flex-1 py-1.5 text-center font-medium border-b-2 transition ${
              activeTab === 'scenarios'
                ? 'border-cyan-400 text-cyan-300 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Kịch Bản Chu Kỳ Lũ
          </button>
          <button
            onClick={() => setActiveTab('shelters')}
            className={`flex-1 py-1.5 text-center font-medium border-b-2 transition ${
              activeTab === 'shelters'
                ? 'border-cyan-400 text-cyan-300 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Điểm Trú Ẩn ({QUICK_SHELTERS.length})
          </button>
        </div>

        {/* TAB 1: KỊCH BẢN CHU KỲ LŨ */}
        {activeTab === 'scenarios' && (
          <div className="space-y-3 pt-1">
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
                  <span className="text-[9px] text-slate-400">Nguy hiểm</span>
                </button>
              </div>
            </div>

            {/* Bảng Chú Giải Màu Sắc (Legend) */}
            <div className="p-2.5 rounded-2xl bg-slate-900/90 border border-slate-800/80 space-y-1.5 text-[10px]">
              <span className="font-bold text-slate-300 block uppercase tracking-wider text-[9px]">
                Chú Giải Bản Đồ (Map Legend):
              </span>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-sky-400 inline-block border border-sky-300" />
                  <span>Chu kỳ 10 năm (P = 10%)</span>
                </div>
                <span className="text-slate-400">Ven sông, đầm</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-orange-500 inline-block border border-orange-400" />
                  <span>Chu kỳ 50 năm (P = 2%)</span>
                </div>
                <span className="text-slate-400">Ngập diện rộng</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-red-600 inline-block border border-red-400" />
                  <span>Chu kỳ 100 năm (P = 1%)</span>
                </div>
                <span className="text-slate-400">Đại hồng thủy</span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                <div className="flex items-center gap-1.5">
                  <span className="w-4 h-1 rounded bg-emerald-400 inline-block" />
                  <span>Tuyến sơ tán an toàn</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block border border-white" />
                  <span>Điểm trú ẩn</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DANH SÁCH ĐIỂM TRÚ ẨN KHẨN CẤP */}
        {activeTab === 'shelters' && (
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {QUICK_SHELTERS.map((s) => (
              <div
                key={s.name}
                className="p-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-emerald-500/50 flex items-center justify-between text-xs transition group"
              >
                <div>
                  <h5 className="font-semibold text-slate-200 group-hover:text-emerald-300 transition">{s.name}</h5>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span>{s.dist}</span>
                    <span>•</span>
                    <span className="font-mono text-emerald-400">+{s.elev}m AMSL</span>
                    <span>•</span>
                    <span className="font-mono text-cyan-300">{s.cap} người</span>
                  </div>
                </div>

                {onFlyToCoordinates && (
                  <button
                    onClick={() => onFlyToCoordinates(s.coords, 14)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-emerald-600 text-slate-300 hover:text-white transition"
                    title="Bay 3D đến điểm này"
                  >
                    <Compass className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

      </div>
    </>
  );
};
