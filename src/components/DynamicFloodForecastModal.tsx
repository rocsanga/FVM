/**
 * DynamicFloodForecastModal.tsx
 * Bảng Điều Khiển Trung Tâm Dự Báo Lũ Lụt & Ngập Úng Theo Từng Giai Đoạn FVM 3D
 * Khu vực: Khánh Hòa - Ninh Thuận (8.500+ km2)
 */

import React, { useState } from 'react';
import {
  Waves,
  Clock,
  CloudRain,
  AlertTriangle,
  ShieldCheck,
  FileText,
  X,
  Compass,
  Satellite,
  Printer,
  Check
} from 'lucide-react';
import { SimulationSafetyDisclaimer, SIMULATION_SAFETY_NOTICE } from './SimulationSafetyDisclaimer';
import {
  floodForecastingService,
  ForecastStageId,
  NearestShelterResult,
  ForecastSitRepSummary,
  ReservoirSurgeAlert,
  SatelliteComparisonMetrics
} from '../models/hydrology/floodForecastingService';

export interface DynamicFloodForecastModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentHour: number;
  onSelectHour: (hour: number) => void;
  onFlyToCoords?: (coords: [number, number]) => void;
}

export const DynamicFloodForecastModal: React.FC<DynamicFloodForecastModalProps> = ({
  isOpen,
  onClose,
  currentHour,
  onSelectHour,
  onFlyToCoords,
}) => {
  const [activeTab, setActiveTab] = useState<'timeline' | 'rainfall' | 'infra' | 'shelters' | 'satellite' | 'sitrep'>('timeline');
  const [testCoords, setTestCoords] = useState<string>('109.155, 12.285'); // Mặc định Vĩnh Phương
  const [nearestResult, setNearestResult] = useState<NearestShelterResult | null>(null);
  const [copiedSitrep, setCopiedSitrep] = useState<boolean>(false);

  if (!isOpen) return null;

  const stages = floodForecastingService.getTimelineStages();
  const currentStageId: ForecastStageId =
    currentHour <= 1 ? 'T+1h' : currentHour <= 3 ? 'T+3h' : currentHour <= 6 ? 'T+6h' : currentHour <= 12 ? 'T+12h' : 'T+24h';

  const riskData = floodForecastingService.getCriticalInfrastructureAtRisk(currentHour);
  const sitrep: ForecastSitRepSummary = floodForecastingService.generateForecastSitRep(currentStageId);
  const reservoirAlerts: ReservoirSurgeAlert[] = floodForecastingService.getReservoirInflowAlerts(currentHour);
  const satMetrics: SatelliteComparisonMetrics = floodForecastingService.getSatelliteComparisonMetrics(currentHour);

  const handleFindShelter = () => {
    try {
      const parts = testCoords.split(',').map((p) => parseFloat(p.trim()));
      if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
        const res = floodForecastingService.findNearestSafeHaven([parts[0], parts[1]]);
        setNearestResult(res);
      }
    } catch (e) {
      console.warn('Lỗi phân tích tọa độ:', e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="w-full max-w-5xl max-h-[92dvh] flex flex-col rounded-3xl border border-sky-500/40 shadow-2xl text-white overflow-hidden"
        style={{
          background: 'rgba(5, 18, 38, 0.96)',
          boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.9), 0 0 40px rgba(2, 132, 199, 0.25)',
        }}
      >
        {/* Modal Header */}
        <div className="shrink-0 flex items-start sm:items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-4 border-b border-sky-900/60 bg-sky-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-sky-500/20 border border-sky-400/40 text-sky-400">
              <Waves className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-sky-100 tracking-wide uppercase">
                  Dự Báo Lũ Lụt &amp; Đánh Giá Tác Động Rủi Ro Đa Tầng
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/20 text-sky-300 border border-sky-400/30">
                  Lưu vực Khánh Hòa - Ninh Thuận
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Mô hình Hybrid AI 12 Trạm + Thủy lực HAND &amp; SCS-CN • Khung thời gian 96h (-24h .. +72h)
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-2xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="shrink-0 flex border-b border-sky-900/60 bg-slate-950/80 px-3 sm:px-6 gap-2 text-xs font-semibold select-none overflow-x-auto no-scrollbar">
          {[
            { id: 'timeline', label: 'Diễn Tiến 96h (-24h..+72h)', icon: Clock },
            { id: 'rainfall', label: 'Lượng Mưa & Hồ Chứa SCS-CN', icon: CloudRain },
            { id: 'infra', label: 'Hạ Tầng Nguy Cấp & Chia Cắt', icon: AlertTriangle, badge: riskData.schools.length + riskData.severed_roads.length },
            { id: 'shelters', label: 'Tìm Điểm Sơ Tán Tham Khảo', icon: ShieldCheck },
            { id: 'satellite', label: 'Đối Chiếu Vệ Tinh Sentinel-1 SAR', icon: Satellite },
            { id: 'sitrep', label: 'Báo Cáo Tác Chiến SitRep', icon: FileText },
          ].map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`flex items-center gap-2 py-3 px-3.5 border-b-2 transition whitespace-nowrap ${
                  isActive
                    ? 'border-sky-400 text-sky-300 bg-sky-950/40'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
                {t.badge !== undefined && t.badge > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-red-500/30 text-red-300 border border-red-500/40">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-5 sm:space-y-6 text-sm">
          <SimulationSafetyDisclaimer variant="banner" />
          {/* TAB 1: DIỄN TIẾN 5 MỐC */}
          {activeTab === 'timeline' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {stages.map((st) => {
                  const isSelected = st.stage_id === currentStageId;
                  return (
                    <div
                      key={st.stage_id}
                      onClick={() => onSelectHour(st.hour)}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition flex flex-col justify-between ${
                        isSelected
                          ? 'bg-sky-950/80 border-sky-400 shadow-lg shadow-sky-900/40'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="font-bold text-sky-300">{st.stage_id}</span>
                          <span className="text-[11px] text-slate-400">+{st.hour} Giờ</span>
                        </div>
                        <div className="text-xs font-semibold text-slate-200 line-clamp-2">
                          {st.name_vn}
                        </div>
                      </div>
                      <div className="mt-3 pt-2 border-t border-slate-800 text-[11px] space-y-1">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Mực nước:</span>
                          <span className="font-bold text-sky-400">+{st.river_rise_m}m</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Xả hồ:</span>
                          <span className="font-bold text-amber-400">+{st.discharge_surge_pct}%</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Thông tin chi tiết mốc được chọn */}
              <div className="p-4 rounded-2xl bg-sky-950/50 border border-sky-900/60 flex flex-col md:flex-row gap-6">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                      Mốc Hiện Tại: {sitrep.stage_id}
                    </span>
                    <span className="text-xs text-slate-400">{sitrep.river_level_status}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-[11px] text-slate-400">Diện tích ngập</div>
                      <div className="text-base font-bold text-sky-300">{sitrep.total_inundated_area_km2} km²</div>
                      <div className="text-[10px] text-slate-500">{sitrep.total_inundated_area_ha} ha</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-[11px] text-slate-400">Hộ dân ảnh hưởng</div>
                      <div className="text-base font-bold text-amber-400">{sitrep.total_affected_households.toLocaleString()}</div>
                      <div className="text-[10px] text-slate-500">{sitrep.total_affected_population.toLocaleString()} người</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-[11px] text-slate-400">Độ sâu cực đại</div>
                      <div className="text-base font-bold text-red-400">{sitrep.max_water_depth_m} m</div>
                      <div className="text-[10px] text-slate-500">Tại rốn trũng Vĩnh Phương</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                      <div className="text-[11px] text-slate-400">Đường bị chia cắt</div>
                      <div className="text-base font-bold text-red-400">{sitrep.severed_roads_count} tuyến</div>
                      <div className="text-[10px] text-slate-500">Cấm lưu thông</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: LƯỢNG MƯA & SCS-CN */}
          {activeTab === 'rainfall' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-sky-950/40 border border-sky-900/60">
                <h3 className="font-bold text-sky-200 text-sm mb-1">Mô Hình Mưa - Sinh Dòng Chảy Mặt SCS Runoff Curve Number</h3>
                <p className="text-xs text-slate-400">
                  Công thức thủy văn chuẩn: <code className="text-sky-300">Q = (P - 0.2S)² / (P + 0.8S)</code> với{' '}
                  <code className="text-sky-300">S = 25400/CN - 254</code>. Tính toán trực tiếp lượng dòng chảy sinh ra khi mưa dồn dập đổ về hệ thống sông và 18 hồ chứa.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-slate-300">Thượng Nguồn Đồi Núi (Khánh Vĩnh)</div>
                  <div className="text-xs text-slate-400">Lớp phủ rừng dốc • CN = 78, P = 190 mm</div>
                  <div className="text-2xl font-bold text-sky-400">65.7%</div>
                  <div className="text-[11px] text-slate-500">Tỷ lệ sinh dòng chảy mặt (Q = 124,8 mm)</div>
                </div>
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-slate-300">Đồng Bằng &amp; Đô Thị (Nha Trang, Phan Rang)</div>
                  <div className="text-xs text-slate-400">Bê tông hóa cao • CN = 88, P = 190 mm</div>
                  <div className="text-2xl font-bold text-amber-400">81.0%</div>
                  <div className="text-[11px] text-slate-500">Tỷ lệ sinh dòng chảy mặt (Q = 154,0 mm)</div>
                </div>
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-slate-300">Gia Tăng Lưu Lượng Đổ Về Hồ (ΔQ)</div>
                  <div className="text-xs text-slate-400">Tổng 18 hồ thủy lợi</div>
                  <div className="text-2xl font-bold text-red-400">+1,240 m³/s</div>
                  <div className="text-[11px] text-slate-500">Cảnh báo mở tràn xả lũ khẩn cấp</div>
                </div>
              </div>

              {/* Bảng Cảnh Báo Lưu Lượng Nước Dồn Về Hồ Chứa (REQ-PRC-04) */}
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-sky-300">Cảnh Báo Lưu Lượng Nước Đổ Về Hồ Chứa Thủy Lợi (Mốc: {sitrep.stage_id})</span>
                  <span className="text-[11px] text-slate-400">Điều tiết theo quy trình liên hồ chứa</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] text-left">
                    <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800 font-semibold">
                      <tr>
                        <th className="py-2 px-3">Hồ Chứa</th>
                        <th className="py-2 px-3">Lưu Vực</th>
                        <th className="py-2 px-3">Dung Tích</th>
                        <th className="py-2 px-3">% Hiện Tại</th>
                        <th className="py-2 px-3">Q về Dự Báo</th>
                        <th className="py-2 px-3">Phương Án Điều Tiết</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {reservoirAlerts.map((res) => (
                        <tr key={res.id} className="hover:bg-sky-950/20 transition">
                          <td className="py-2.5 px-3 font-bold text-slate-200">{res.name}</td>
                          <td className="py-2.5 px-3 text-slate-400">{res.river}</td>
                          <td className="py-2.5 px-3 text-slate-300">{res.capacity_total_mcm}M m³</td>
                          <td className="py-2.5 px-3 font-semibold" style={{ color: res.capacity_current_pct > 85 ? '#ef4444' : res.capacity_current_pct > 75 ? '#f97316' : '#38bdf8' }}>
                            {res.capacity_current_pct}%
                          </td>
                          <td className="py-2.5 px-3 font-bold text-amber-300">+{res.inflow_surge_m3s} m³/s</td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              res.alert_level === 'emergency'
                                ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                                : res.alert_level === 'warning'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            }`}>
                              {res.spillway_action}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: HẠ TẦNG NGUY CẤP & CHIA CẮT */}
          {activeTab === 'infra' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Danh mục trường học, bệnh viện &amp; tuyến giao thông nằm trong vùng ngập dự kiến:</span>
                <span className="font-bold text-sky-300">Tại mốc thời gian: {sitrep.stage_id}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Trường học */}
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sky-300 text-xs">Trường Học Trong Vùng Nguy Hiểm</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/20 text-amber-300">
                      {riskData.schools.length} cơ sở
                    </span>
                  </div>
                  <div className="space-y-2">
                    {riskData.schools.map((s) => (
                      <div key={s.id} className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs flex justify-between items-center">
                        <div>
                          <div className="font-semibold text-slate-200">{s.name}</div>
                          <div className="text-[11px] text-slate-400">{s.district} • Độ sâu: <span className="text-red-400 font-bold">{s.max_depth_m}m</span></div>
                        </div>
                        {onFlyToCoords && (
                          <button
                            onClick={() => onFlyToCoords(s.coords)}
                            className="p-1.5 rounded-lg bg-sky-900/60 hover:bg-sky-800 text-sky-300"
                            title="Bay đến vị trí"
                          >
                            <Compass className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tuyến đường bị chia cắt */}
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-red-400 text-xs">Tuyến Đường Bị Chia Cắt (Cấm Xe)</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-red-500/20 text-red-300">
                      {riskData.severed_roads.length} đoạn
                    </span>
                  </div>
                  <div className="space-y-2">
                    {riskData.severed_roads.map((r) => (
                      <div key={r.id} className="p-2.5 rounded-xl bg-red-950/30 border border-red-900/50 text-xs flex justify-between items-center">
                        <div>
                          <div className="font-semibold text-red-200">{r.name}</div>
                          <div className="text-[11px] text-slate-400">{r.hazard_status} (Độ sâu: {r.max_depth_m}m)</div>
                        </div>
                        {onFlyToCoords && (
                          <button
                            onClick={() => onFlyToCoords(r.coords)}
                            className="p-1.5 rounded-lg bg-red-900/60 hover:bg-red-800 text-red-300"
                            title="Bay đến vị trí chia cắt"
                          >
                            <Compass className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ĐIỂM SƠ TÁN & TÌM NƠI AN TOÀN */}
          {activeTab === 'shelters' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-900/60 space-y-3">
                <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs uppercase">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Thuật Toán Tìm Điểm Trú Ẩn Tham Khảo Gần Nhất (A* Evacuation Router)</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={testCoords}
                    onChange={(e) => setTestCoords(e.target.value)}
                    placeholder="Nhập tọa độ [lon, lat] ví dụ: 109.155, 12.285"
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                  <button
                    onClick={handleFindShelter}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white transition flex items-center justify-center gap-2"
                  >
                    <Compass className="w-4 h-4" />
                    <span>Tìm Nơi Trú Ẩn Gần Nhất</span>
                  </button>
                </div>
              </div>

              {nearestResult && (
                <div className="p-4 rounded-2xl bg-slate-900/90 border border-emerald-500/40 space-y-3 animate-in fade-in duration-200">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-xs text-emerald-400 font-bold uppercase tracking-wider">Điểm Trú Ẩn Đề Xuất</div>
                      <div className="text-base font-bold text-white">{nearestResult.shelter.name}</div>
                      <div className="text-xs text-slate-400">{nearestResult.shelter.address}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-base font-bold text-emerald-300">{nearestResult.distance_km} km</div>
                      <div className="text-[11px] text-slate-400">Khoảng cách đường chim bay</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-2">
                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <span className="text-slate-400">Cao trình tham khảo:</span>
                      <div className="font-bold text-emerald-400">{nearestResult.shelter.safe_elevation_m}m AMSL</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <span className="text-slate-400">Sức chứa:</span>
                      <div className="font-bold text-sky-400">{nearestResult.shelter.capacity_people.toLocaleString()} người</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <span className="text-slate-400">Thời gian đi bộ:</span>
                      <div className="font-bold text-amber-400">~{nearestResult.estimated_walk_min} phút</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
                      <span className="text-slate-400">Điện thoại khẩn:</span>
                      <div className="font-bold text-slate-200">{nearestResult.shelter.contact_phone}</div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-900/50 text-xs text-emerald-200">
                    💡 <strong>Chỉ dẫn tham khảo theo mô hình:</strong> {nearestResult.evacuation_advice} (Chỉ dùng tham khảo nghiên cứu, luôn tuân theo lệnh sơ tán của chính quyền địa phương.)
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: BÁO CÁO SITREP */}
          {activeTab === 'sitrep' && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 font-mono text-xs space-y-3">
                <div className="text-center font-bold text-sky-300 border-b border-slate-800 pb-2">
                  BÁO CÁO TÁC CHIẾN TÌNH HÌNH LŨ LỤT (EMERGENCY SITREP SUMMARY)
                  <br />
                  <span className="text-[10px] text-slate-400 font-normal">Hệ Thống Mô Phỏng 3D FVM • Khánh Hòa - Ninh Thuận</span>
                </div>
                <div className="space-y-1 text-slate-300">
                  <div>• Mốc dự báo thời gian : <strong>{sitrep.stage_id} (+{sitrep.hour}h)</strong></div>
                  <div>• Tổng diện tích ngập : <strong>{sitrep.total_inundated_area_km2} km² ({sitrep.total_inundated_area_ha} ha)</strong></div>
                  <div>• Số hộ dân chịu tác động : <strong>{sitrep.total_affected_households.toLocaleString()} hộ ({sitrep.total_affected_population.toLocaleString()} người)</strong></div>
                  <div>• Độ sâu ngập tối đa : <strong>{sitrep.max_water_depth_m} mét</strong></div>
                  <div>• Tuyến đường bị chia cắt : <strong>{sitrep.severed_roads_count} tuyến (Bắc Nam &amp; Tỉnh lộ)</strong></div>
                  <div>• Cơ sở giáo dục/y tế nguy cấp: <strong>{sitrep.schools_submerged_count + sitrep.hospitals_at_risk_count} cơ sở</strong></div>
                  <div>• Diễn biến thủy văn : <strong>{sitrep.river_level_status}</strong></div>
                </div>

                <div className="flex gap-2 justify-end pt-3 border-t border-slate-800">
                  <button
                    onClick={() => {
                      const text = `BÁO CÁO MÔ PHỎNG TÌNH HUỐNG LŨ LỤT (FVM 3D - THAM KHẢO)
Mốc mô phỏng: ${sitrep.stage_id} (+${sitrep.hour}h)
Diện tích ngập: ${sitrep.total_inundated_area_km2} km² (${sitrep.total_inundated_area_ha} ha)
Hộ dân ảnh hưởng: ${sitrep.total_affected_households.toLocaleString()} hộ (${sitrep.total_affected_population.toLocaleString()} người)
Độ sâu cực đại: ${sitrep.max_water_depth_m}m
Đường bị chia cắt: ${sitrep.severed_roads_count} tuyến
Cơ sở giáo dục/y tế nguy cấp: ${sitrep.schools_submerged_count + sitrep.hospitals_at_risk_count} cơ sở
Thủy văn: ${sitrep.river_level_status}
${SIMULATION_SAFETY_NOTICE}`;
                      navigator.clipboard.writeText(text);
                      setCopiedSitrep(true);
                      setTimeout(() => setCopiedSitrep(false), 2000);
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
                  >
                    {copiedSitrep ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <FileText className="w-3.5 h-3.5" />}
                    <span>{copiedSitrep ? 'Đã Sao Chép!' : 'Sao Chép Báo Cáo'}</span>
                  </button>

                  <button
                    onClick={() => window.print()}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition shadow-md"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>In Báo Cáo A4</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: ĐỐI CHIẾU VỆ TINH SENTINEL-1 SAR (REQ-EXT-04) */}
          {activeTab === 'satellite' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-cyan-950/40 border border-cyan-900/60 space-y-1">
                <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs uppercase">
                  <Satellite className="w-4 h-4" />
                  <span>Đối Chiếu Vết Lũ Vệ Tinh Radar Sentinel-1 SAR (Copernicus GEE)</span>
                </div>
                <p className="text-xs text-slate-400">
                  So sánh diện tích ngập dự báo của mô hình với vết lũ thực tế ghi nhận từ ảnh viễn thám Radar khẩu độ tổng hợp Sentinel-1 C-Band (phân cực kép VV+VH, bước sóng 5.6 cm xuyên mây bão).
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Diện tích Radar thực tế</div>
                  <div className="text-lg font-bold text-cyan-300">{satMetrics.observed_extent_km2} km²</div>
                  <div className="text-[10px] text-slate-500">Sentinel-1 SAR Ground Truth</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Mô hình Dự báo (+{sitrep.hour}h)</div>
                  <div className="text-lg font-bold text-sky-400">{satMetrics.predicted_extent_km2} km²</div>
                  <div className="text-[10px] text-slate-500">HAND on DEM 3D</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Tỷ số diện tích (Sơ bộ)</div>
                  <div className="text-lg font-bold text-amber-300">{satMetrics.intersection_over_union_pct}%</div>
                  <div className="text-[10px] text-slate-500">Area Ratio min/max (IoU hình học: ~23.9%)</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-[11px] text-slate-400">Độ Tương Đồng Không Gian</div>
                  <div className="text-lg font-bold text-emerald-400">{satMetrics.spatial_concordance_pct}%</div>
                  <div className="text-[10px] text-slate-500">Spatial Concordance</div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2 text-xs">
                <div className="font-bold text-slate-200">Thông Số Kỹ Thuật Viễn Thám:</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-300 text-[11px]">
                  <div>• Vệ tinh: <span className="text-slate-400">{satMetrics.satellite_source}</span></div>
                  <div>• Cảm biến: <span className="text-slate-400">{satMetrics.sensor}</span></div>
                  <div>• Tỷ lệ báo động giả (FAR): <span className="text-slate-400">{satMetrics.false_alarm_rate_pct}%</span></div>
                  <div>• Tỷ lệ bỏ sót (MDR): <span className="text-slate-400">{satMetrics.missed_detection_rate_pct}%</span></div>
                </div>
                <div className="mt-2 p-2.5 rounded-xl bg-cyan-950/30 border border-cyan-900/50 text-cyan-200 text-[11px]">
                  📡 <strong>Đánh giá của hệ thống:</strong> {satMetrics.assessment}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-sky-900/60 bg-sky-950/40 text-xs text-slate-400">
          <div>Lưới DEM 123,7 m • Lưới thủy lực HAND 92,8 m • Mô phỏng tham khảo</div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 font-bold text-white transition"
          >
            Đóng Bảng Điều Khiển
          </button>
        </div>
      </div>
    </div>
  );
};
