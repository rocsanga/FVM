import React from 'react';
import {
  Mountain,
  Sun,
  Radio,
  Brain,
  Layers,
  Activity,
  Satellite,
  TrendingDown,
  FileText,
  Waves,
  Sparkles,
  Moon,
  Clock,
  History,
  GraduationCap
} from 'lucide-react';
import {
  type BasemapMode,
  type SatelliteProviderId,
  SATELLITE_PROVIDERS,
  getSatelliteProviderById,
} from '../map/controllers/basemapController';
import { ENABLE_FLOOD_SIMULATION_FEATURE, ENABLE_HYDRO_6_LAYERS_FEATURE } from '../types/flood.types';

export type ActiveToolType =
  | null
  | 'terrain'
  | 'hillshade'
  | 'symbols'
  | 'strahler_rivers'
  | 'river_editor'
  | 'historical_flood'
  | 'timeline'
  | 'whatif'
  | 'forecast'
  | 'hazard'
  | 'geoai'
  | 'physics_scenario'
  | 'basemap'
  | 'cross_section'
  | 'sitrep'
  | 'education';

interface RightToolstripDockProps {
  activeTool: ActiveToolType;
  onToggleTool: (tool: ActiveToolType) => void;
  // Trạng thái độc lập
  showHUD: boolean;
  onToggleHUD: () => void;
  basemapType: BasemapMode;
  onChangeBasemap: (type: BasemapMode) => void;
  satelliteProvider?: SatelliteProviderId;
  onChangeSatelliteProvider?: (providerId: SatelliteProviderId) => void;
  autoRotateSatellite?: boolean;
  onToggleAutoRotateSatellite?: () => void;
  nextSatelliteSwitchAt?: number;
  showBasemapSubmenu?: boolean;
  onToggleBasemapSubmenu?: (show: boolean) => void;
}

export const RightToolstripDock: React.FC<RightToolstripDockProps> = React.memo(({
  activeTool,
  onToggleTool,
  showHUD,
  onToggleHUD,
  basemapType,
  onChangeBasemap,
  satelliteProvider = 'esri_imagery',
  onChangeSatelliteProvider,
  autoRotateSatellite = true,
  onToggleAutoRotateSatellite,
  nextSatelliteSwitchAt,
  showBasemapSubmenu: controlledBasemapSubmenu,
  onToggleBasemapSubmenu,
}) => {
  const [internalBasemapSubmenu, setInternalBasemapSubmenu] = React.useState(false);
  const showBasemapSubmenu =
    controlledBasemapSubmenu !== undefined ? controlledBasemapSubmenu : internalBasemapSubmenu;
  const setShowBasemapSubmenu = React.useCallback(
    (next: boolean) => {
      if (controlledBasemapSubmenu === undefined) {
        setInternalBasemapSubmenu(next);
      }
      onToggleBasemapSubmenu?.(next);
    },
    [controlledBasemapSubmenu, onToggleBasemapSubmenu]
  );

  const tools = [
    {
      id: 'terrain' as const,
      icon: Mountain,
      label: 'Phóng Đại Địa Hình 3D',
      shortcut: '1.0x - 3.0x',
      badge: '3D'
    },
    {
      id: 'hillshade' as const,
      icon: Sun,
      label: 'Đổ Bóng & Ánh Sáng Địa Hình',
      shortcut: 'Hillshade'
    },
    {
      id: 'symbols' as const,
      icon: Radio,
      label: 'Trạm Thủy Văn & Hồ Chứa',
      shortcut: 'Telemetry'
    },
    {
      id: 'historical_flood' as const,
      icon: History,
      label: 'Tái Hiện Lũ Lịch Sử (2017•2018•2025)',
      shortcut: 'Dâng • Đỉnh • Co Rút',
      badge: 'Lịch Sử'
    },
    ...(ENABLE_HYDRO_6_LAYERS_FEATURE
      ? [
          {
            id: 'strahler_rivers' as const,
            icon: Waves,
            label: 'Mạng Sông & Thủy Văn 6 Tầng',
            shortcut: 'GRASS • RAS 2D',
            badge: 'Thủy Văn'
          }
        ]
      : []),
    {
      id: 'geoai' as const,
      icon: Brain,
      label: 'Trí Tuệ Nhân Tạo GeoAI & Bộ 3 ML v0_2',
      shortcut: 'RF • LightGBM • Platt',
      badge: 'AI'
    },
    {
      id: 'physics_scenario' as const,
      icon: Activity,
      label: 'Mô Phỏng Kịch Bản Ngập Vật Lý (+1h..+6h)',
      shortcut: 'SCS-CN • ECMWF/GFS/ICON',
      badge: 'Kịch Bản'
    },
    ...(ENABLE_FLOOD_SIMULATION_FEATURE
      ? [
          {
            id: 'whatif' as const,
            icon: Sparkles,
            label: 'Sa Bàn AI What-If (Giả Lập Bão Lũ)',
            shortcut: '4D Scenario',
            badge: '4D AI'
          }
        ]
      : []),
    {
      id: 'cross_section' as const,
      icon: TrendingDown,
      label: 'Mặt Cắt Địa Hình 3D & Mực Lũ',
      shortcut: 'Cross Section',
      badge: 'Mặt Cắt'
    },
    {
      id: 'sitrep' as const,
      icon: FileText,
      label: 'Báo Cáo Tình Huống SitRep',
      shortcut: 'SitRep Export',
      badge: 'Báo Cáo'
    },
    {
      id: 'education' as const,
      icon: GraduationCap,
      label: 'Giáo Dục, Thí Nghiệm Ảo & An Toàn',
      shortcut: 'Học tập • Quiz • An toàn',
      badge: 'Học Tập'
    }
  ];

  const basemapOptions: Array<{
    id: BasemapMode;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    activeClass: string;
  }> = [
    {
      id: 'satellite',
      label: 'Vệ Tinh 3D',
      subtitle: getSatelliteProviderById(satelliteProvider).name,
      icon: Satellite,
      activeClass: 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30',
    },
    {
      id: 'hypsometric',
      label: 'Địa Hình Cao Độ',
      subtitle: 'Phân tầng màu & đổ bóng',
      icon: Mountain,
      activeClass: 'bg-amber-600 text-white shadow-md shadow-amber-600/30',
    },
    {
      id: 'dark_urban',
      label: 'Đô Thị Nền Tối',
      subtitle: 'Đơn sắc nổi bật mặt lũ',
      icon: Moon,
      activeClass: 'bg-sky-600 text-white shadow-md shadow-sky-600/30',
    },
  ];

  const activeBasemapOption = basemapOptions.find((b) => b.id === basemapType) || basemapOptions[0];

  return (
    <div className={`absolute top-[56px] sm:top-16 right-2.5 sm:right-4 ${showBasemapSubmenu ? 'z-40' : 'z-30'} flex flex-col items-end gap-1.5 pointer-events-none select-none`}>
      {/* ── Submenu Bản Đồ Nền (3 Chế Độ Không Tải Lại Map, không backdrop-blur đè WebGL2) ── */}
      {showBasemapSubmenu && (
        <div
          role="menu"
          aria-label="Tùy chọn bản đồ nền 3D và nguồn ảnh vệ tinh"
          className="pointer-events-auto absolute right-11 top-0 p-2 bg-slate-900/97 border border-sky-500/40 rounded-2xl shadow-2xl flex flex-col gap-1.5 animate-in fade-in slide-in-from-right-3 duration-200 w-56 max-w-[calc(100vw-4.5rem)] max-h-[calc(100dvh-10rem)] overflow-y-auto z-40"
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 pt-1 pb-0.5 border-b border-slate-800">
            Bản Đồ Nền 3D (Mượt)
          </div>
          {basemapOptions.map((opt) => {
            const Icon = opt.icon;
            const isActive = basemapType === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => {
                  onChangeBasemap(opt.id);
                  setShowBasemapSubmenu(false);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-between transition ${
                  isActive
                    ? `${opt.activeClass} font-bold`
                    : 'text-slate-300 hover:bg-slate-800/90 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 text-left">
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <div>
                    <div className="leading-tight">{opt.label}</div>
                    <div className={`text-[10px] font-normal ${isActive ? 'text-white/80' : 'text-slate-400'}`}>
                      {opt.subtitle}
                    </div>
                  </div>
                </div>
                {isActive && <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />}
              </button>
            );
          })}
          {onChangeSatelliteProvider && (
            <div className="mt-1 pt-1.5 border-t border-slate-800 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                Nguồn Ảnh Vệ Tinh
              </div>
              <div className="grid grid-cols-2 gap-1 px-0.5">
                {SATELLITE_PROVIDERS.map((p) => {
                  const active = satelliteProvider === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => onChangeSatelliteProvider(p.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-medium text-left truncate transition border ${
                        active
                          ? 'bg-emerald-600/25 border-emerald-400/60 text-emerald-200 font-semibold'
                          : 'bg-slate-800/70 border-slate-700/70 text-slate-300 hover:text-white'
                      }`}
                      title={p.name}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {onToggleAutoRotateSatellite && (
            <div className="mt-1 pt-1.5 border-t border-slate-800 px-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10px] text-slate-300">
                <Clock className="w-3 h-3 text-cyan-400 shrink-0" />
                <div>
                  <div className="font-semibold leading-tight">Đổi ảnh vệ tinh mỗi 5h</div>
                  {autoRotateSatellite && nextSatelliteSwitchAt && (
                    <div className="text-[9px] text-slate-400">
                      Đổi lúc{' '}
                      {new Date(nextSatelliteSwitchAt).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  )}
                </div>
              </div>
              <button
                onClick={onToggleAutoRotateSatellite}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition ${
                  autoRotateSatellite
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {autoRotateSatellite ? 'BẬT' : 'TẮT'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Dock Cạnh Phải Chứa Các Icon (tối ưu compositor không blur đè WebGL2) ── */}
      <aside
        aria-label="Thanh công cụ phân tích bản đồ 3D"
        className="pointer-events-auto glass-hud-fast p-1 rounded-xl border border-white/12 shadow-xl flex flex-col items-center gap-0.5 sm:gap-1 max-h-[calc(100dvh-285px)] sm:max-h-[calc(100dvh-250px)] overflow-y-auto no-scrollbar"
      >
        {/* Nút Bản Đồ Nền */}
        <div className="relative group shrink-0">
          <button
            type="button"
            onClick={() => setShowBasemapSubmenu(!showBasemapSubmenu)}
            aria-label={`Chọn bản đồ nền 3D, hiện tại: ${activeBasemapOption.label}`}
            aria-expanded={showBasemapSubmenu}
            aria-haspopup="menu"
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
              showBasemapSubmenu
                ? 'bg-sky-600 text-white shadow-lg shadow-sky-600/40 ring-2 ring-sky-400'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/90'
            }`}
            title={`Bản Đồ Nền: ${activeBasemapOption.label}`}
          >
            <Layers className="w-4 h-4" aria-hidden="true" />
          </button>
          {/* Tooltip */}
          <div className="hidden md:block absolute right-11 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900/95 border border-slate-700 text-xs text-white whitespace-nowrap shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-40">
            Bản Đồ Nền: <span className="text-emerald-400 font-bold">{activeBasemapOption.label}</span>
          </div>
        </div>

        <div className="w-5 h-px bg-slate-800/80 my-0.5 shrink-0" aria-hidden="true" />

        {/* Danh sách các Công Cụ Chính (Single-Active Accordion) */}
        {tools.map((t) => {
          const isActive = activeTool === t.id;
          const Icon = t.icon;
          return (
            <div key={t.id} className="relative group shrink-0">
              <button
                type="button"
                onClick={() => onToggleTool(isActive ? null : t.id)}
                aria-label={t.label}
                aria-pressed={isActive}
                title={t.label}
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                  isActive
                    ? 'bg-gradient-to-br from-cyan-500 to-blue-600 text-white font-bold shadow-md shadow-cyan-500/30 ring-1 ring-cyan-400'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </button>

              {/* Tooltip Hover tinh tế */}
              <div className="hidden md:flex absolute right-11 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-slate-900/95 border border-slate-700/80 text-xs text-slate-100 whitespace-nowrap shadow-2xl opacity-0 pointer-events-none group-hover:opacity-100 transition-all z-40 items-center gap-2">
                <span>{t.label}</span>
                {t.badge && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-cyan-950 text-cyan-300 border border-cyan-800 font-mono font-semibold">
                    {t.badge}
                  </span>
                )}
              </div>
            </div>
          );
        })}

        <div className="w-5 h-px bg-slate-800/80 my-0.5 shrink-0" aria-hidden="true" />

        {/* Nút Bật/Tắt Thanh HUD */}
        <div className="relative group shrink-0">
          <button
            type="button"
            onClick={onToggleHUD}
            aria-label={showHUD ? 'Ẩn thanh HUD cao độ và tọa độ' : 'Hiện thanh HUD cao độ và tọa độ'}
            aria-pressed={showHUD}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
              showHUD
                ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30'
                : 'text-slate-400 hover:text-cyan-300 hover:bg-slate-800/80'
            }`}
            title="Bật/Tắt Thanh HUD Cao Độ & Tọa Độ"
          >
            <Activity className="w-4 h-4" aria-hidden="true" />
          </button>
          <div className="hidden md:block absolute right-11 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900/95 border border-slate-700 text-xs text-slate-100 whitespace-nowrap shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-40">
            Thanh HUD Cao Độ: <span className={showHUD ? 'text-cyan-300 font-bold' : 'text-slate-400'}>{showHUD ? 'Bật' : 'Tắt'}</span>
          </div>
        </div>
      </aside>
    </div>
  );
});
